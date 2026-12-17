// FINOVA authenticated finance data API.
// Uses the caller's Supabase JWT with the publishable/anon key. Never use
// the service-role key here: database RLS must remain in force.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const validDate = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));

function monthStartIso() {
  // FINOVA reports calendar months in India Standard Time (UTC+05:30).
  const indiaNow = new Date(Date.now() + 330 * 60 * 1000);
  const localMonthStartUtc = Date.UTC(indiaNow.getUTCFullYear(), indiaNow.getUTCMonth(), 1) - 330 * 60 * 1000;
  return new Date(localMonthStartUtc).toISOString();
}

function requiredText(value: unknown, field: string, max: number): string {
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const result = value.trim();
  if (!result || result.length > max) throw new Error(`${field} must contain 1–${max} characters.`);
  return result;
}

function positiveAmount(value: unknown, field: string, allowZero = false): number {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || (allowZero ? amount < 0 : amount <= 0)) {
    throw new Error(`${field} must be a valid ${allowZero ? "non-negative" : "positive"} number.`);
  }
  return amount;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) return json({ error: "Please sign in to FINOVA first." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !anonKey) {
      return json({ error: "FINOVA data service is not configured." }, 503);
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${tokenMatch[1]}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser(tokenMatch[1]);
    if (authError || !authData.user) return json({ error: "Your session is invalid or expired. Please sign in again." }, 401);
    const userId = authData.user.id;

    const rawBody = await req.text();
    if (rawBody.length > 10_000) return json({ error: "Request is too large." }, 413);
    let body: unknown;
    try { body = JSON.parse(rawBody); } catch { return json({ error: "Request must contain valid JSON." }, 400); }
    if (!isRecord(body) || typeof body.action !== "string") {
      return json({ error: "A valid action is required." }, 400);
    }

    const action = body.action;

    if (action === "get_financial_summary") {
      const [txResult, budgetResult, goalResult] = await Promise.all([
        supabase.from("transactions")
          .select("amount,type,category,occurred_at")
          .eq("user_id", userId).gte("occurred_at", monthStartIso())
          .order("occurred_at", { ascending: false }).limit(1000),
        supabase.from("budgets").select("category,monthly_limit,spent")
          .eq("user_id", userId).order("category"),
        supabase.from("savings_goals").select("name,saved_amount,target_amount")
          .eq("user_id", userId).order("created_at", { ascending: false }),
      ]);
      if (txResult.error || budgetResult.error || goalResult.error) {
        console.error("FINOVA summary query failed", txResult.error, budgetResult.error, goalResult.error);
        return json({ error: "Unable to load your financial summary right now." }, 502);
      }
      const transactions = txResult.data ?? [];
      const income = transactions.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
      const expenses = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
      return json({
        period: "current_month",
        income: round2(income),
        expenses: round2(expenses),
        net: round2(income - expenses),
        transaction_count: transactions.length,
        transaction_limit_reached: transactions.length === 1000,
        budgets: budgetResult.data ?? [],
        savings_goals: goalResult.data ?? [],
      });
    }

    if (action === "get_transactions") {
      const limit = body.limit === undefined ? 50 : Number(body.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return json({ error: "limit must be an integer from 1 to 100." }, 400);
      }
      let query = supabase.from("transactions")
        .select("id,description,category,type,amount,occurred_at,created_at")
        .eq("user_id", userId).order("occurred_at", { ascending: false }).limit(limit);
      if (body.type !== undefined) {
        if (body.type !== "income" && body.type !== "expense") return json({ error: "type must be income or expense." }, 400);
        query = query.eq("type", body.type);
      }
      if (body.category !== undefined) query = query.eq("category", requiredText(body.category, "category", 80));
      if (body.from !== undefined) {
        if (!validDate(body.from)) return json({ error: "from must be a valid date." }, 400);
        query = query.gte("occurred_at", body.from);
      }
      if (body.to !== undefined) {
        if (!validDate(body.to)) return json({ error: "to must be a valid date." }, 400);
        query = query.lte("occurred_at", body.to);
      }
      const { data, error } = await query;
      if (error) {
        console.error("FINOVA transactions query failed", error);
        return json({ error: "Unable to load transactions right now." }, 502);
      }
      return json({ transactions: data ?? [] });
    }

    if (action === "analyze_spending") {
      const days = body.days === undefined ? 30 : Number(body.days);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return json({ error: "days must be an integer from 1 to 365." }, 400);
      }
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const { data, error } = await supabase.from("transactions")
        .select("category,type,amount,occurred_at").eq("user_id", userId)
        .gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(1000);
      if (error) {
        console.error("FINOVA spending analysis query failed", error);
        return json({ error: "Unable to analyze spending right now." }, 502);
      }
      const totals = new Map<string, number>();
      for (const row of data ?? []) {
        if (row.type === "expense") totals.set(row.category || "Other", (totals.get(row.category || "Other") ?? 0) + Number(row.amount));
      }
      const categories = [...totals.entries()]
        .map(([category, amount]) => ({ category, amount: round2(amount) }))
        .sort((a, b) => b.amount - a.amount);
      return json({
        period_days: days,
        total_expenses: round2(categories.reduce((sum, item) => sum + item.amount, 0)),
        categories,
        transaction_limit_reached: (data ?? []).length === 1000,
      });
    }

    if (action === "get_budget_status") {
      const [budgetResult, txResult] = await Promise.all([
        supabase.from("budgets").select("id,category,monthly_limit,spent")
          .eq("user_id", userId).order("category"),
        supabase.from("transactions").select("category,amount,type")
          .eq("user_id", userId).eq("type", "expense")
          .gte("occurred_at", monthStartIso()).limit(1000),
      ]);
      if (budgetResult.error || txResult.error) {
        console.error("FINOVA budget query failed", budgetResult.error, txResult.error);
        return json({ error: "Unable to load budget status right now." }, 502);
      }
      const actualByCategory = new Map<string, number>();
      for (const row of txResult.data ?? []) {
        actualByCategory.set(row.category || "Other", (actualByCategory.get(row.category || "Other") ?? 0) + Number(row.amount));
      }
      const budgets = (budgetResult.data ?? []).map((budget) => {
        const actualSpent = round2(actualByCategory.get(budget.category) ?? 0);
        const limit = Number(budget.monthly_limit);
        return {
          ...budget,
          actual_spent_this_month: actualSpent,
          remaining: round2(limit - actualSpent),
          percent_used: limit > 0 ? round2((actualSpent / limit) * 100) : null,
        };
      });
      return json({ period: "current_month", budgets, transaction_limit_reached: (txResult.data ?? []).length === 1000 });
    }

    if (action === "get_categories") {
      const { data, error } = await supabase.from("categories")
        .select("id,name,type,is_default,created_at")
        .eq("user_id", userId).order("name");
      if (error) {
        console.error("FINOVA categories query failed", error);
        return json({ error: "Unable to load categories right now." }, 502);
      }
      return json({ categories: data ?? [] });
    }

    if (action === "get_savings_goals") {
      const { data, error } = await supabase.from("savings_goals")
        .select("id,name,saved_amount,target_amount,created_at")
        .eq("user_id", userId).order("created_at", { ascending: false });
      if (error) {
        console.error("FINOVA savings goals query failed", error);
        return json({ error: "Unable to load savings goals right now." }, 502);
      }
      return json({ savings_goals: (data ?? []).map((goal) => ({
        ...goal,
        progress_percent: round2((Number(goal.saved_amount) / Number(goal.target_amount)) * 100),
        remaining: round2(Math.max(0, Number(goal.target_amount) - Number(goal.saved_amount))),
      })) });
    }

    // Every write requires a separate explicit confirmation from the user.
    if (["add_transaction", "create_budget", "create_savings_goal"].includes(action)) {
      if (body.confirmed !== true) {
        return json({ error: "Confirmation is required before changing financial records.", confirmation_required: true }, 409);
      }

      if (action === "add_transaction") {
        const description = requiredText(body.description, "description", 100);
        const category = body.category === undefined ? "Other" : requiredText(body.category, "category", 80);
        if (body.type !== "income" && body.type !== "expense") return json({ error: "type must be income or expense." }, 400);
        const amount = positiveAmount(body.amount, "amount");
        const occurredAt = body.occurred_at === undefined ? new Date().toISOString() : body.occurred_at;
        if (!validDate(occurredAt)) return json({ error: "occurred_at must be a valid date." }, 400);
        const { data, error } = await supabase.from("transactions").insert({
          user_id: userId, description, category, type: body.type, amount, occurred_at: occurredAt,
        }).select("id,description,category,type,amount,occurred_at,created_at").single();
        if (error) {
          console.error("FINOVA transaction insert failed", error);
          return json({ error: "Transaction could not be saved. Please check the details and try again." }, 502);
        }
        return json({ success: true, transaction: data }, 201);
      }

      if (action === "create_budget") {
        const category = requiredText(body.category, "category", 80);
        const monthlyLimit = positiveAmount(body.monthly_limit, "monthly_limit", true);
        const existing = await supabase.from("budgets").select("id")
          .eq("user_id", userId).eq("category", category).maybeSingle();
        if (existing.error) {
          console.error("FINOVA budget lookup failed", existing.error);
          return json({ error: "Unable to check the existing budget right now." }, 502);
        }
        let saved;
        if (existing.data) {
          // Update only the limit; preserve the existing spent value.
          saved = await supabase.from("budgets").update({ monthly_limit: monthlyLimit })
            .eq("user_id", userId).eq("category", category)
            .select("id,category,monthly_limit,spent,created_at").single();
        } else {
          saved = await supabase.from("budgets").insert({
            user_id: userId, category, monthly_limit: monthlyLimit,
          }).select("id,category,monthly_limit,spent,created_at").single();
          // Handle two simultaneous first-time creates for the same category.
          if (saved.error?.code === "23505") {
            saved = await supabase.from("budgets").update({ monthly_limit: monthlyLimit })
              .eq("user_id", userId).eq("category", category)
              .select("id,category,monthly_limit,spent,created_at").single();
          }
        }
        if (saved.error) {
          console.error("FINOVA budget save failed", saved.error);
          return json({ error: "Budget could not be saved. Please check the details and try again." }, 502);
        }
        return json({ success: true, budget: saved.data }, 200);
      }

      const name = requiredText(body.name, "name", 80);
      const targetAmount = positiveAmount(body.target_amount, "target_amount");
      const savedAmount = body.saved_amount === undefined ? 0 : positiveAmount(body.saved_amount, "saved_amount", true);
      const { data, error } = await supabase.from("savings_goals").insert({
        user_id: userId, name, target_amount: targetAmount, saved_amount: savedAmount,
      }).select("id,name,saved_amount,target_amount,created_at").single();
      if (error) {
        console.error("FINOVA savings goal insert failed", error);
        return json({ error: "Savings goal could not be saved. Please check the details and try again." }, 502);
      }
      return json({ success: true, savings_goal: data }, 201);
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request.";
    return json({ error: message }, 400);
  }
});
