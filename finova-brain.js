/* FINOVA BRAIN v1 — rule-based conversational engine.
   No external AI API. Uses transparent intents, finance knowledge and dashboard data.
   This is a prototype engine, not a trained language model. */
(function () {
  "use strict";

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
  const money = value => "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");
  const includes = (text, words) => words.some(word => text.includes(word));

  function getIntent(question) {
    const q = question.toLowerCase();
    if (/\\b(hi|hello|hey|good morning|good evening)\\b/.test(q)) return "greeting";
    if (includes(q, ["how much did i spend", "total expense", "total expenses", "my expenses", "how much have i spent"])) return "expenses";
    if (includes(q, ["where does most", "highest spending", "biggest expense", "spend the most", "top spending"])) return "top_category";
    if (includes(q, ["save", "savings", "saving goal", "reduce spending"])) return "savings";
    if (includes(q, ["budget", "allocate", "monthly plan", "plan my money"])) return "budget";
    if (includes(q, ["overspend", "spending too much", "am i spending", "over budget"])) return "overspending";
    if (includes(q, ["credit score", "cibil"])) return "credit_score";
    if (includes(q, ["debit card", "credit card", "difference between"])) return "card_difference";
    if (includes(q, ["transaction", "income", "balance", "financial summary", "money summary"])) return "summary";
    return "help";
  }

  function reply(question, financeData) {
    const d = financeData || {};
    const transactions = Array.isArray(d.transactions) ? d.transactions : [];
    const budgets = Array.isArray(d.budgets) ? d.budgets : [];
    const expenses = transactions.filter(t => t.type === "expense");
    const totalExpenses = Number(d.expense) || expenses.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const totalIncome = Number(d.income) || transactions.filter(t => t.type === "income").reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const balance = Number(d.balance) || (totalIncome - totalExpenses);
    const q = question.toLowerCase();
    const intent = getIntent(question);
    let title = "FINOVA BRAIN";
    let body = "";

    switch (intent) {
      case "greeting":
        title = "Hello! I'm FINOVA.";
        body = "I'm your personal finance assistant. I can analyse your recorded spending, help plan a budget, explain financial concepts and suggest practical savings habits. What would you like to explore?";
        break;
      case "expenses":
        title = "Your recorded expenses";
        body = "Your dashboard currently records <b>" + money(totalExpenses) + "</b> in expenses. This figure is based on the transactions available in your FINOVA workspace. Ask me which category takes the largest share.";
        break;
      case "top_category": {
        const totals = {};
        expenses.forEach(t => {
          const category = t.category || "Other";
          totals[category] = (totals[category] || 0) + (Number(t.amount) || 0);
        });
        const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
        title = "Your biggest spending category";
        body = top
          ? "<b>" + escapeHtml(top[0]) + "</b> is currently the largest recorded expense category at <b>" + money(top[1]) + "</b>. Review the transactions in this category and decide whether any flexible spending can be reduced."
          : "I don't have enough recorded expense transactions to identify a leading category yet. Add a few expenses and ask me again.";
        break;
      }
      case "savings": {
        const goal = d.goal || {};
        const gap = Math.max(0, (Number(goal.target) || 0) - (Number(goal.saved) || 0));
        const match = q.match(/(?:₹|rs\\.?\\s*)([0-9,]+)/i);
        const target = match ? Number(match[1].replace(/,/g, "")) : 0;
        title = "A practical savings approach";
        body = target
          ? "To save " + money(target) + ", try dividing it into manageable weekly amounts. Over 10 weeks that is <b>" + money(target / 10) + " per week</b>. First review non-essential spending and protect essential bills and emergency savings."
          : "Start with a realistic automatic transfer after income arrives, review recurring subscriptions, and set a weekly limit for flexible spending. " + (goal.target ? "Your current goal, <b>" + escapeHtml(goal.name || "savings goal") + "</b>, has " + money(gap) + " remaining." : "Create a savings goal in FINOVA to track progress.");
        break;
      }
      case "budget": {
        const remaining = totalIncome - totalExpenses;
        title = "Your monthly budget starting point";
        body = "Recorded income: <b>" + money(totalIncome) + "</b>. Recorded expenses: <b>" + money(totalExpenses) + "</b>. Difference: <b>" + money(remaining) + "</b>. Cover fixed needs first, choose a realistic savings amount, then divide the remainder across flexible categories. " + (budgets.length ? "You currently have " + budgets.length + " budget categories listed." : "Add budget categories to make this plan more specific.");
        break;
      }
      case "overspending": {
        const over = budgets.filter(b => Number(b.spent) > Number(b.limit));
        title = "Spending check";
        body = over.length
          ? "These listed categories are above their limits: <b>" + over.map(b => escapeHtml(b.name)).join(", ") + "</b>. Review upcoming needs before making further purchases."
          : "I don't see a listed category above its budget limit in the data currently available. That doesn't automatically mean spending is affordable; check upcoming bills, debt payments and your savings target too.";
        break;
      }
      case "credit_score":
        title = "Understanding your credit score";
        body = "A credit score summarises aspects of your credit history. In India, CIBIL scores commonly range from 300 to 900. Paying EMIs and card bills on time, keeping credit utilisation modest, and checking your credit report for errors can help maintain a healthy profile. Avoid applying for credit you don't need.";
        break;
      case "card_difference":
        title = "Debit card vs credit card";
        body = "<b>Debit card:</b> purchases usually draw from money in your bank account. <b>Credit card:</b> the issuer lends you a spending limit and you repay the bill later. Credit cards can involve interest and fees if balances aren't repaid as required. Choose based on your repayment discipline and actual needs.";
        break;
      case "summary":
        title = "Your FINOVA money snapshot";
        body = "Recorded income: <b>" + money(totalIncome) + "</b><br>Recorded expenses: <b>" + money(totalExpenses) + "</b><br>Income minus expenses: <b>" + money(totalIncome - totalExpenses) + "</b><br>Dashboard balance: <b>" + money(balance) + "</b>. Please check that all figures are up to date before making decisions.";
        break;
      default:
        title = "Let's work that out";
        body = "I can currently help with your expenses, biggest spending category, savings ideas, monthly budgeting, overspending checks, credit scores and debit-versus-credit cards. Try asking: <b>“Where do I spend the most?”</b> or <b>“How can I save ₹5,000?”</b>";
    }

    return "<strong>" + title + "</strong><p>" + body + "</p><span class='sample-tag'>FINOVA BRAIN V1 · RULE-BASED RESPONSE</span>";
  }

  window.FINOVA_BRAIN = { reply, getIntent, version: "1.0.0" };
})();