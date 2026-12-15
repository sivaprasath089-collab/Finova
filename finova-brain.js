/* FINOVA BRAIN v2 — transparent, local conversational finance engine.
   Adds phrase normalisation, synonym matching, light typo tolerance and session context.
   No external AI API; this is rule-based JavaScript, not a trained language model. */
(function () {
  "use strict";

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
  const money = value => "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");
  let lastIntent = null;
  let lastCategory = null;

  const typoWords = [
    ["expence", "expense"], ["expences", "expenses"], ["spnd", "spend"],
    ["spendingg", "spending"], ["savng", "saving"], ["savigns", "savings"],
    ["budjet", "budget"], ["catagory", "category"], ["catagories", "categories"],
    ["transction", "transaction"], ["transctions", "transactions"],
    ["balence", "balance"], ["incom", "income"], ["mony", "money"],
    ["credti", "credit"], ["debitcard", "debit card"], ["credicard", "credit card"],
    ["bigest", "biggest"], ["higest", "highest"], ["recnt", "recent"]
  ];

  function normalise(input) {
    let text = String(input || "").toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9₹.,!?\s-]/g, " ")
      .replace(/\s+/g, " ").trim();
    typoWords.forEach(([wrong, right]) => {
      text = text.replace(new RegExp("\\b" + wrong + "\\b", "g"), right);
    });
    return text;
  }

  function has(text, phrases) {
    return phrases.some(phrase => text.includes(phrase));
  }

  function getIntent(question) {
    const q = normalise(question);
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) return "greeting";
    if (has(q, ["where do i spend", "where does my money go", "where is my money going", "where does my money go", "where is my money", "where does most", "biggest spending", "highest spending", "biggest expense", "spend the most", "top spending", "largest category", "which category", "what do i spend most on", "what takes most of my money", "what am i spending on"])) return "top_category";
    if (has(q, ["how much did i spend", "how much have i spent", "total expense", "total expenses", "my expenses", "total spending", "how much money went out", "expense total"])) return "expenses";
    if (has(q, ["recent transaction", "latest transaction", "show transactions", "list transactions", "my transactions"])) return "transactions";
    if (has(q, ["save", "savings", "saving goal", "reduce spending", "cut expenses", "save money"])) return "savings";
    if (has(q, ["budget", "allocate", "monthly plan", "plan my money", "spending plan"])) return "budget";
    if (has(q, ["overspend", "spending too much", "am i spending", "over budget", "exceeded my budget"])) return "overspending";
    if (has(q, ["credit score", "cibil", "improve my score"])) return "credit_score";
    if (has(q, ["debit card", "credit card", "difference between"])) return "card_difference";
    if (has(q, ["transaction", "income", "balance", "financial summary", "money summary", "my finances", "account summary"])) return "summary";
    if (has(q, ["why", "explain that", "tell me more", "what about it", "how can i reduce it", "how do i reduce it"]) && lastIntent) return lastIntent;
    return "help";
  }

  function reply(question, financeData) {
    const d = financeData || {};
    const transactions = Array.isArray(d.transactions) ? d.transactions : [];
    const budgets = Array.isArray(d.budgets) ? d.budgets : [];
    const expenses = transactions.filter(t => String(t.type).toLowerCase() === "expense");
    const incomes = transactions.filter(t => String(t.type).toLowerCase() === "income");
    const sum = list => list.reduce((total, t) => total + (Number(t.amount) || 0), 0);
    const totalExpenses = expenses.length ? sum(expenses) : (Number(d.expense) || 0);
    const totalIncome = incomes.length ? sum(incomes) : (Number(d.income) || 0);
    const balance = Number.isFinite(Number(d.balance)) ? Number(d.balance) : totalIncome - totalExpenses;
    const q = normalise(question);
    const intent = getIntent(question);
    const moneyMatch = q.match(/(?:₹|rs\.?\s*)([0-9,]+)/i);
    const requestedAmount = moneyMatch ? Number(moneyMatch[1].replace(/,/g, "")) : 0;
    let title = "FINOVA BRAIN";
    let body = "";

    switch (intent) {
      case "greeting":
        title = "Hello! I'm FINOVA.";
        body = "I can understand more ways of asking about your spending, budgets, savings and transactions. Ask naturally — for example, “Where does my money go?”";
        break;

      case "expenses":
        title = "Your recorded expenses";
        body = "Your recorded expense transactions add up to <b>" + money(totalExpenses) + "</b> across " + expenses.length + " expense transaction(s). This is based on the data currently loaded in your FINOVA account.";
        break;

      case "top_category": {
        const totals = {};
        expenses.forEach(t => {
          const raw = String(t.category || "Other").trim() || "Other";
          const key = raw.toLowerCase();
          if (!totals[key]) totals[key] = { name: raw, amount: 0 };
          totals[key].amount += Number(t.amount) || 0;
        });
        const top = Object.values(totals).sort((a, b) => b.amount - a.amount)[0];
        title = "Your biggest spending category";
        if (top) {
          lastCategory = top.name;
          body = "<b>" + escapeHtml(top.name) + "</b> is your largest recorded expense category at <b>" + money(top.amount) + "</b>. You have " + expenses.filter(t => String(t.category || "Other").toLowerCase() === top.name.toLowerCase()).length + " transaction(s) in this category. Review flexible purchases first; don't cut essentials just to lower the number.";
        } else {
          body = "I can't identify a leading category because no expense transactions are currently loaded. Add an expense and try again.";
        }
        break;
      }

      case "transactions": {
        const recent = transactions.slice(0, 5);
        title = "Your recent transactions";
        body = recent.length
          ? recent.map(t => escapeHtml(t.name || t.description || "Transaction") + " — " + escapeHtml(t.category || "Other") + ": <b>" + money(t.amount) + "</b> (" + escapeHtml(t.type || "unknown") + ")").join("<br>")
          : "There are no transactions in the currently loaded account data.";
        break;
      }

      case "savings": {
        const goal = d.goal || {};
        const gap = Math.max(0, (Number(goal.target) || 0) - (Number(goal.saved) || 0));
        title = "A practical savings approach";
        if (requestedAmount > 0) {
          body = "To save <b>" + money(requestedAmount) + "</b>, you could set aside <b>" + money(requestedAmount / 10) + " per week for 10 weeks</b>, or " + money(requestedAmount / 5) + " per month for 5 months. Check that this fits after essential bills and emergency savings.";
        } else {
          body = "Start with a realistic automatic transfer after income arrives, review recurring subscriptions and set a weekly limit for flexible spending. " + (goal.target ? "Your goal <b>" + escapeHtml(goal.name || "savings goal") + "</b> has <b>" + money(gap) + "</b> remaining." : "Create a savings goal in FINOVA to track progress.");
        }
        break;
      }

      case "budget": {
        const remaining = totalIncome - totalExpenses;
        title = "Your budget starting point";
        body = "Recorded income: <b>" + money(totalIncome) + "</b>. Recorded expenses: <b>" + money(totalExpenses) + "</b>. Difference: <b>" + money(remaining) + "</b>. Cover essential bills first, choose a sustainable savings target, then plan flexible spending. " + (budgets.length ? "There are " + budgets.length + " budget categories in your dashboard." : "Add budget categories to make the plan more specific.");
        break;
      }

      case "overspending": {
        const over = budgets.filter(b => Number(b.spent) > Number(b.limit));
        title = "Your budget check";
        body = over.length
          ? "These categories are above their listed limits: <b>" + over.map(b => escapeHtml(b.name)).join(", ") + "</b>. Review upcoming bills and remaining days before making more non-essential purchases."
          : "No listed category is currently above its budget limit. This doesn't guarantee affordability; also consider upcoming bills, debt payments and your savings target.";
        break;
      }

      case "credit_score":
        title = "Understanding your credit score";
        body = "A CIBIL score in India generally ranges from 300 to 900. Paying bills on time, keeping credit utilisation modest and checking your report for errors can support a healthy credit history. Avoid applying for credit you don't need.";
        break;

      case "card_difference":
        title = "Debit card vs credit card";
        body = "<b>Debit card:</b> purchases usually draw from your bank balance. <b>Credit card:</b> the issuer provides a credit limit that you repay later. Interest and fees may apply if you don't repay as required. Choose based on your needs and repayment discipline.";
        break;

      case "summary":
        title = "Your FINOVA money snapshot";
        body = "Recorded income: <b>" + money(totalIncome) + "</b><br>Recorded expenses: <b>" + money(totalExpenses) + "</b><br>Income minus expenses: <b>" + money(totalIncome - totalExpenses) + "</b><br>Dashboard balance: <b>" + money(balance) + "</b>. Confirm that your transactions are up to date before relying on these figures.";
        break;

      default:
        title = "Let's work that out";
        body = "Try asking in your own words: <b>“Where does my money go?”</b>, <b>“Show my latest transactions”</b>, <b>“Am I over budget?”</b> or <b>“How can I save ₹5,000?”</b> I can analyse the account data loaded in this session.";
    }

    if (intent !== "help") lastIntent = intent;
    return "<strong>" + title + "</strong><p>" + body + "</p><span class='sample-tag'>FINOVA BRAIN V2 · LOCAL RULE-BASED ENGINE</span>";
  }

  window.FINOVA_BRAIN = { reply, getIntent, normalise, version: "2.0.0" };
})();