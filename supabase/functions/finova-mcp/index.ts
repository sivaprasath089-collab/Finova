import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createMcpHandler, McpServer } from "npm:@modelcontextprotocol/server@^2.0.0";
import { pipeline } from "npm:@supabase/middleware@1";
import { withOAuthProtectedResource, withSupabase } from "npm:@supabase/server@1";
import { z } from "npm:zod@^4.3.6";

const jsonResult = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const stop = (message: string): never => { throw new Error(message); };
const confirmChange = (confirm: true) => { if (confirm !== true) stop("No change was made. Explicit confirmation is required."); };

async function one<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>, label: string): Promise<T> {
  const { data, error } = await query;
  if (error) stop(label + ": " + error.message);
  if (data === null) stop(label + ": record not found or not accessible for this account.");
  return data;
}

function monthRange() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  return {
    month: String(y) + "-" + String(m).padStart(2, "0"),
    start: new Date(Date.UTC(y, m - 1, 1) - 330 * 60000).toISOString(),
    end: new Date(Date.UTC(y, m, 1) - 330 * 60000).toISOString(),
  };
}

function buildServer(supabase: any) {
  const server = new McpServer({ name: "FINOVA", version: "1.0.0" });

  server.registerTool("get_my_profile", {
    title: "Get my FINOVA profile",
    description: "Return the currently authenticated FINOVA account identity. Use this to confirm which account is connected.",
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) stop("The FINOVA session could not be verified.");
    return jsonResult({ email: data.user.email ?? null, displayName: data.user.user_metadata?.display_name ?? data.user.user_metadata?.full_name ?? null, accountCreatedAt: data.user.created_at });
  });

  server.registerTool("get_financial_overview", {
    title: "Get monthly financial overview",
    description: "Read this authenticated user's current India-timezone month income, expenses, cash flow, category spending, budgets, savings goals and budget progress.",
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, async () => {
    const range = monthRange();
    const [tx, budgets, goals] = await Promise.all([
      supabase.from("transactions").select("description,category,type,amount,occurred_at").gte("occurred_at", range.start).lt("occurred_at", range.end).order("occurred_at", { ascending: false }).limit(5000),
      supabase.from("budgets").select("id,category,monthly_limit,spent").order("category"),
      supabase.from("savings_goals").select("id,name,saved_amount,target_amount,created_at").order("created_at", { ascending: false }),
    ]);
    for (const r of [tx, budgets, goals]) if (r.error) stop(r.error.message);
    let income = 0, expenses = 0;
    const byCategory: Record<string, number> = {};
    for (const row of tx.data ?? []) {
      const amount = Number(row.amount) || 0;
      if (row.type === "income") income += amount;
      if (row.type === "expense") {
        expenses += amount;
        const key = String(row.category || "Other");
        byCategory[key] = (byCategory[key] || 0) + amount;
      }
    }
    return jsonResult({
      month: range.month, timezone: "Asia/Kolkata", currency: "INR",
      income, expenses, netCashFlow: income - expenses, transactionCount: tx.data?.length ?? 0,
      categorySpend: byCategory,
      budgets: (budgets.data ?? []).map((b: any) => {
        const actual = byCategory[b.category] || 0, limit = Number(b.monthly_limit) || 0;
        return { id: b.id, category: b.category, monthlyLimit: limit, actualExpenseThisMonth: actual, remaining: limit - actual, percentUsed: limit > 0 ? Math.round(actual / limit * 100) : null };
      }),
      savingsGoals: (goals.data ?? []).map((g: any) => ({
        id: g.id, name: g.name, savedAmount: Number(g.saved_amount), targetAmount: Number(g.target_amount),
        remaining: Number(g.target_amount) - Number(g.saved_amount),
        progressPercent: Number(g.target_amount) > 0 ? Math.round(Number(g.saved_amount) / Number(g.target_amount) * 100) : 0,
      })),
      note: "Calculated from this authenticated account's FINOVA records for the current India-timezone month. The transaction query is capped at 5,000 rows.",
    });
  });

  server.registerTool("list_transactions", {
    title: "List transactions",
    description: "List the authenticated user's transactions with optional type, category and date filters. Maximum 100 rows.",
    inputSchema: z.object({
      type: z.enum(["income", "expense"]).optional(),
      category: z.string().trim().min(1).max(80).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }),
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, async ({ type, category, startDate, endDate, limit }) => {
    let q = supabase.from("transactions").select("id,description,category,type,amount,occurred_at,created_at").order("occurred_at", { ascending: false }).limit(limit);
    if (type) q = q.eq("type", type);
    if (category) q = q.eq("category", category);
    if (startDate) q = q.gte("occurred_at", startDate);
    if (endDate) q = q.lte("occurred_at", endDate);
    const { data, error } = await q;
    if (error) stop(error.message);
    return jsonResult({ count: data?.length ?? 0, transactions: data ?? [] });
  });

  server.registerTool("add_transaction", {
    title: "Add transaction",
    description: "Create a transaction for the authenticated user. Only call after the user explicitly asks and confirms the exact details. Set confirm=true only after confirmation.",
    inputSchema: z.object({ description: z.string().trim().min(1).max(100), category: z.string().trim().min(1).max(80).default("Other"), type: z.enum(["income", "expense"]), amount: z.number().positive().max(999999999999), occurredAt: z.string().optional(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ description, category, type, amount, occurredAt, confirm }) => {
    confirmChange(confirm);
    const payload: Record<string, unknown> = { description, category, type, amount };
    if (occurredAt) payload.occurred_at = occurredAt;
    const row = await one(supabase.from("transactions").insert(payload).select("id,description,category,type,amount,occurred_at").single(), "Could not add transaction");
    return jsonResult({ message: "Transaction added.", transaction: row });
  });

  server.registerTool("update_transaction", {
    title: "Update transaction",
    description: "Edit one of the authenticated user's transactions by ID. Only call after the user explicitly confirms the exact changes. Set confirm=true after confirmation.",
    inputSchema: z.object({ id: z.string().uuid(), description: z.string().trim().min(1).max(100).optional(), category: z.string().trim().min(1).max(80).optional(), type: z.enum(["income", "expense"]).optional(), amount: z.number().positive().max(999999999999).optional(), occurredAt: z.string().optional(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ id, confirm, ...input }) => {
    confirmChange(confirm);
    const patch: Record<string, unknown> = {};
    if (input.description !== undefined) patch.description = input.description;
    if (input.category !== undefined) patch.category = input.category;
    if (input.type !== undefined) patch.type = input.type;
    if (input.amount !== undefined) patch.amount = input.amount;
    if (input.occurredAt !== undefined) patch.occurred_at = input.occurredAt;
    if (!Object.keys(patch).length) stop("Provide at least one field to update.");
    const row = await one(supabase.from("transactions").update(patch).eq("id", id).select("id,description,category,type,amount,occurred_at").maybeSingle(), "Could not update transaction");
    return jsonResult({ message: "Transaction updated.", transaction: row });
  });

  server.registerTool("delete_transaction", {
    title: "Delete transaction",
    description: "Permanently delete a transaction belonging to the authenticated user. This cannot be undone. Only call after the user explicitly confirms the exact transaction and deletion.",
    inputSchema: z.object({ id: z.string().uuid(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, async ({ id, confirm }) => {
    confirmChange(confirm);
    const row = await one(supabase.from("transactions").delete().eq("id", id).select("id,description,amount,type").maybeSingle(), "Could not delete transaction");
    return jsonResult({ message: "Transaction deleted.", deleted: row });
  });

  server.registerTool("list_budgets", {
    title: "List budgets",
    description: "List the authenticated user's budget limits and stored spent values.",
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, async () => {
    const { data, error } = await supabase.from("budgets").select("id,category,monthly_limit,spent,created_at").order("category");
    if (error) stop(error.message);
    return jsonResult({ budgets: data ?? [] });
  });

  server.registerTool("create_budget", {
    title: "Create budget",
    description: "Create a monthly budget for the authenticated user. Only call after the user confirms the category and limit. Set confirm=true after confirmation.",
    inputSchema: z.object({ category: z.string().trim().min(1).max(80), monthlyLimit: z.number().min(0).max(999999999999), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ category, monthlyLimit, confirm }) => {
    confirmChange(confirm);
    const row = await one(supabase.from("budgets").insert({ category, monthly_limit: monthlyLimit }).select("id,category,monthly_limit,spent").single(), "Could not create budget (category may already exist)");
    return jsonResult({ message: "Budget created.", budget: row });
  });

  server.registerTool("update_budget", {
    title: "Update budget",
    description: "Change a budget category or monthly limit for the authenticated user. Only call after the user confirms the exact changes. Set confirm=true after confirmation.",
    inputSchema: z.object({ id: z.string().uuid(), category: z.string().trim().min(1).max(80).optional(), monthlyLimit: z.number().min(0).max(999999999999).optional(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ id, category, monthlyLimit, confirm }) => {
    confirmChange(confirm);
    const patch: Record<string, unknown> = {};
    if (category !== undefined) patch.category = category;
    if (monthlyLimit !== undefined) patch.monthly_limit = monthlyLimit;
    if (!Object.keys(patch).length) stop("Provide category or monthlyLimit to update.");
    const row = await one(supabase.from("budgets").update(patch).eq("id", id).select("id,category,monthly_limit,spent").maybeSingle(), "Could not update budget");
    return jsonResult({ message: "Budget updated.", budget: row });
  });

  server.registerTool("delete_budget", {
    title: "Delete budget",
    description: "Permanently delete a budget belonging to the authenticated user. This cannot be undone. Only call after the user explicitly confirms the exact budget and deletion.",
    inputSchema: z.object({ id: z.string().uuid(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, async ({ id, confirm }) => {
    confirmChange(confirm);
    const row = await one(supabase.from("budgets").delete().eq("id", id).select("id,category,monthly_limit").maybeSingle(), "Could not delete budget");
    return jsonResult({ message: "Budget deleted.", deleted: row });
  });

  server.registerTool("list_savings_goals", {
    title: "List savings goals",
    description: "List the authenticated user's savings goals and progress.",
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, async () => {
    const { data, error } = await supabase.from("savings_goals").select("id,name,saved_amount,target_amount,created_at").order("created_at", { ascending: false });
    if (error) stop(error.message);
    return jsonResult({ savingsGoals: (data ?? []).map((g: any) => ({
      ...g, remaining: Number(g.target_amount) - Number(g.saved_amount),
      progressPercent: Number(g.target_amount) > 0 ? Math.round(Number(g.saved_amount) / Number(g.target_amount) * 100) : 0,
    })) });
  });

  server.registerTool("create_savings_goal", {
    title: "Create savings goal",
    description: "Create a savings goal for the authenticated user. Only call after the user confirms the name and target. Set confirm=true after confirmation.",
    inputSchema: z.object({ name: z.string().trim().min(1).max(100), targetAmount: z.number().positive().max(999999999999), savedAmount: z.number().min(0).max(999999999999).default(0), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ name, targetAmount, savedAmount, confirm }) => {
    confirmChange(confirm);
    if (savedAmount > targetAmount) stop("Saved amount cannot exceed the target amount.");
    const row = await one(supabase.from("savings_goals").insert({ name, target_amount: targetAmount, saved_amount: savedAmount }).select("id,name,saved_amount,target_amount,created_at").single(), "Could not create savings goal");
    return jsonResult({ message: "Savings goal created.", savingsGoal: row });
  });

  server.registerTool("update_savings_goal", {
    title: "Update savings goal",
    description: "Update a savings goal name, saved amount, or target amount. Only call after the user confirms the exact changes. Set confirm=true after confirmation.",
    inputSchema: z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(100).optional(), savedAmount: z.number().min(0).max(999999999999).optional(), targetAmount: z.number().positive().max(999999999999).optional(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ id, name, savedAmount, targetAmount, confirm }) => {
    confirmChange(confirm);
    const patch: Record<string, unknown> = {};
    if (name !== undefined) patch.name = name;
    if (savedAmount !== undefined) patch.saved_amount = savedAmount;
    if (targetAmount !== undefined) patch.target_amount = targetAmount;
    if (!Object.keys(patch).length) stop("Provide at least one field to update.");
    const current = await one(supabase.from("savings_goals").select("saved_amount,target_amount").eq("id", id).maybeSingle(), "Could not find savings goal");
    const nextSaved = savedAmount ?? Number((current as any).saved_amount);
    const nextTarget = targetAmount ?? Number((current as any).target_amount);
    if (nextSaved > nextTarget) stop("Saved amount cannot exceed the target amount.");
    const row = await one(supabase.from("savings_goals").update(patch).eq("id", id).select("id,name,saved_amount,target_amount,created_at").maybeSingle(), "Could not update savings goal");
    return jsonResult({ message: "Savings goal updated.", savingsGoal: row });
  });

  server.registerTool("delete_savings_goal", {
    title: "Delete savings goal",
    description: "Permanently delete a savings goal belonging to the authenticated user. This cannot be undone. Only call after the user explicitly confirms the exact goal and deletion.",
    inputSchema: z.object({ id: z.string().uuid(), confirm: z.literal(true) }),
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, async ({ id, confirm }) => {
    confirmChange(confirm);
    const row = await one(supabase.from("savings_goals").delete().eq("id", id).select("id,name,target_amount,saved_amount").maybeSingle(), "Could not delete savings goal");
    return jsonResult({ message: "Savings goal deleted.", deleted: row });
  });

  return server;
}

Deno.serve(pipeline(
  [withOAuthProtectedResource(), withSupabase({ auth: "user" })],
  async (req, { supabase }) => createMcpHandler(() => buildServer(supabase)).fetch(req),
));
