/* FINOVA BRAIN v3 — local financial analytics and forecasting engine.
   Transparent rule-based JavaScript. No external AI API or trained LLM. */
(function () {
  "use strict";
  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  const money = value => "₹" + Math.round(Number(value)||0).toLocaleString("en-IN");
  let lastIntent = null;
  const typoWords = [
    ["expence","expense"],["expences","expenses"],["spnd","spend"],["spendingg","spending"],
    ["savng","saving"],["savigns","savings"],["budjet","budget"],["catagory","category"],
    ["catagories","categories"],["transction","transaction"],["transctions","transactions"],
    ["balence","balance"],["incom","income"],["mony","money"],["bigest","biggest"],
    ["higest","highest"],["recnt","recent"]
  ];
  function normalise(input) {
    let q=String(input||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[^a-z0-9₹.,!?\s-]/g," ").replace(/\s+/g," ").trim();
    typoWords.forEach(([a,b])=>{q=q.replace(new RegExp("\\b"+a+"\\b","g"),b);});
    return q;
  }
  const has=(q,phrases)=>phrases.some(p=>q.includes(p));
  function getIntent(question) {
    const q=normalise(question);
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) return "greeting";
    if (has(q,["predict","forecast","future expense","next month spend","expected spending","estimate my expenses"])) return "forecast";
    if (has(q,["financial health score","money health","financial health","health score"])) return "health";
    if (has(q,["budget utilisation","budget utilization","budget usage","how much of my budget","budget breakdown","category budget"])) return "budget_analysis";
    if (has(q,["daily spending","today spending","weekly spending","this week spend","monthly spending","this month spend","spending trend","expense trend"])) return "period_analysis";
    if (has(q,["where do i spend","where does my money go","where is my money going","where does my money go","where is my money","where does most","biggest spending","highest spending","biggest expense","spend the most","top spending","largest category","which category","what do i spend most on","what takes most of my money","what am i spending on"])) return "top_category";
    if (has(q,["how much did i spend","how much have i spent","total expense","total expenses","my expenses","total spending","how much money went out","expense total"])) return "expenses";
    if (has(q,["recent transaction","latest transaction","show transactions","list transactions","my transactions"])) return "transactions";
    if (has(q,["save","savings","saving goal","reduce spending","cut expenses","save money"])) return "savings";
    if (has(q,["budget","allocate","monthly plan","plan my money","spending plan"])) return "budget";
    if (has(q,["overspend","spending too much","am i spending","over budget","exceeded my budget"])) return "overspending";
    if (has(q,["credit score","cibil","improve my score"])) return "credit_score";
    if (has(q,["debit card","credit card","difference between"])) return "card_difference";
    if (has(q,["transaction","income","balance","financial summary","money summary","my finances","account summary"])) return "summary";
    if (has(q,["why","explain that","tell me more","what about it","how can i reduce it","how do i reduce it"])&&lastIntent) return lastIntent;
    return "help";
  }
  function parseDate(value) {
    if (!value) return null;
    const s=String(value).trim();
    let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(m){const d=new Date(Number(m[3]),Number(m[2])-1,Number(m[1]));return isNaN(d)?null:d;}
    m=s.match(/^(\d{1,2})\s+([a-z]{3,})/i);
    if(m){const months=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];const ix=months.indexOf(m[2].slice(0,3).toLowerCase());if(ix>=0){const now=new Date();return new Date(now.getFullYear(),ix,Number(m[1]));}}
    if(/^(today|just now)$/i.test(s))return new Date();
    if(/^yesterday$/i.test(s)){const d=new Date();d.setDate(d.getDate()-1);return d;}
    const d=new Date(s);return isNaN(d)?null:d;
  }
  function reply(question, financeData) {
    const d=financeData||{}, tx=Array.isArray(d.transactions)?d.transactions:[];
    const budgets=Array.isArray(d.budgets)?d.budgets:[];
    const expenses=tx.filter(t=>String(t.type).toLowerCase()==="expense");
    const incomes=tx.filter(t=>String(t.type).toLowerCase()==="income");
    const sum=list=>list.reduce((n,t)=>n+(Number(t.amount)||0),0);
    const totalExpenses=expenses.length?sum(expenses):(Number(d.expense)||0);
    const totalIncome=incomes.length?sum(incomes):(Number(d.income)||0);
    const balance=Number.isFinite(Number(d.balance))?Number(d.balance):totalIncome-totalExpenses;
    const q=normalise(question), intent=getIntent(question);
    const match=q.match(/(?:₹|rs\.?\s*)([0-9,]+)/i), requested=match?Number(match[1].replace(/,/g,"")):0;
    const categoryTotals={};
    expenses.forEach(t=>{const name=String(t.category||"Other").trim()||"Other",key=name.toLowerCase();if(!categoryTotals[key])categoryTotals[key]={name,amount:0,count:0};categoryTotals[key].amount+=Number(t.amount)||0;categoryTotals[key].count++;});
    const categories=Object.values(categoryTotals).sort((a,b)=>b.amount-a.amount);
    const over=budgets.filter(b=>Number(b.spent)>Number(b.limit));
    let title="",body="";
    switch(intent){
      case "greeting": title="Hello! I'm FINOVA.";body="I can analyse your recorded transactions, budgets, spending patterns and savings. Ask me about your money.";break;
      case "expenses": title="Your recorded expenses";body="Your loaded expense transactions total <b>"+money(totalExpenses)+"</b> across "+expenses.length+" transaction(s).";break;
      case "top_category": title="Your biggest spending category";body=categories.length?"<b>"+escapeHtml(categories[0].name)+"</b> is your largest recorded expense category at <b>"+money(categories[0].amount)+"</b> ("+categories[0].count+" transaction(s)).":"No expense transactions are currently loaded, so I can't identify a leading category.";break;
      case "transactions": title="Your recent transactions";body=tx.length?tx.slice(0,5).map(t=>escapeHtml(t.name||t.description||"Transaction")+" — "+escapeHtml(t.category||"Other")+": <b>"+money(t.amount)+"</b> ("+escapeHtml(t.type||"unknown")+")").join("<br>"):"No transactions are currently loaded.";break;
      case "budget_analysis": {
        title="Your budget utilisation";
        body=budgets.length?budgets.map(b=>{const limit=Number(b.limit)||0,spent=Number(b.spent)||0,pct=limit>0?spent/limit*100:0;return "<b>"+escapeHtml(b.name)+"</b>: "+money(spent)+" of "+money(limit)+" used ("+(limit?Math.round(pct)+"%":"no limit set")+")"+(limit&&spent>limit?" — over limit by "+money(spent-limit):"");}).join("<br>"):"No budget categories are loaded. Add monthly category limits to enable this analysis.";
        break;
      }
      case "overspending":
        title="Your budget check";body=over.length?"Above their listed limits: <b>"+over.map(b=>escapeHtml(b.name)).join(", ")+"</b>. Review upcoming bills before reducing flexible spending.":"No listed category is currently above its limit. This does not guarantee affordability; consider upcoming bills and savings goals too.";break;
      case "forecast": {
        title="Expense forecast";
        const dated=expenses.map(t=>({date:parseDate(t.date),amount:Number(t.amount)||0})).filter(x=>x.date);
        if(dated.length>=2){const times=dated.map(x=>x.date.getTime()),days=Math.max(1,(Math.max(...times)-Math.min(...times))/86400000+1),daily=sum(expenses)/days;body="Based on "+expenses.length+" recorded expense transaction(s) spanning about "+Math.ceil(days)+" day(s), your simple average-based estimate is <b>"+money(daily*30)+" over 30 days</b>. This is a rough projection, not a machine-learning prediction; irregular bills or missing records can change it.";}
        else body="I need at least two expense transactions with usable dates to estimate a trend. Add more dated transactions and ask again. I won't invent a forecast from insufficient data.";
        break;
      }
      case "period_analysis": {
        title="Spending period analysis";
        const now=new Date(),key=q.includes("daily")||q.includes("today")?"day":q.includes("weekly")||q.includes("week")?"week":"month";
        const dated=expenses.map(t=>({t,date:parseDate(t.date)})).filter(x=>x.date);
        const selected=dated.filter(x=>{const age=(now-x.date)/86400000;if(key==="day")return age>=0&&age<1;if(key==="week")return age>=0&&age<7;return x.date.getMonth()===now.getMonth()&&x.date.getFullYear()===now.getFullYear();});
        body=dated.length?"Recorded "+key+"-to-date expenses: <b>"+money(sum(selected.map(x=>x.t)))+"</b> from "+selected.length+" transaction(s). Only transactions with recognisable dates are included.":"Your transactions do not contain usable dates for period analysis yet.";
        break;
      }
      case "health": {
        title="Your financial health indicator";
        const savingsRate=totalIncome>0?Math.max(0,(totalIncome-totalExpenses)/totalIncome):0;
        const budgetScore=budgets.length?Math.max(0,1-over.length/budgets.length):0.5;
        const score=Math.round(Math.min(100,Math.max(0,(Math.min(savingsRate,0.3)/0.3*50)+(budgetScore*50))));
        body="Your prototype financial health indicator is <b>"+score+"/100</b>. It uses recorded savings rate and whether listed budgets are exceeded. It is an educational app metric, not a credit score or professional financial assessment. "+(totalIncome>0?"Recorded savings rate: "+(savingsRate*100).toFixed(1)+"%.":"Add income records to calculate a savings rate.");
        break;
      }
      case "savings": {
        const goal=d.goal||{},gap=Math.max(0,(Number(goal.target)||0)-(Number(goal.saved)||0));title="A practical savings approach";
        body=requested>0?"To save <b>"+money(requested)+"</b>, you could set aside <b>"+money(requested/10)+" per week for 10 weeks</b>, or "+money(requested/5)+" per month for 5 months. Check affordability after essential bills.":"Set an automatic transfer after income arrives, review recurring costs and choose a weekly flexible-spending limit. "+(goal.target?"Your goal has "+money(gap)+" remaining.":"Create a savings goal to track progress.");break;
      }
      case "budget": title="Your budget starting point";body="Recorded income: <b>"+money(totalIncome)+"</b>. Expenses: <b>"+money(totalExpenses)+"</b>. Difference: <b>"+money(totalIncome-totalExpenses)+"</b>. Prioritise essentials, then savings, then flexible spending.";break;
      case "credit_score": title="Understanding your credit score";body="A CIBIL score in India generally ranges from 300 to 900. Paying on time, keeping credit utilisation modest and checking reports for errors can support a healthy credit history.";break;
      case "card_difference": title="Debit card vs credit card";body="<b>Debit card:</b> purchases usually draw from your bank balance. <b>Credit card:</b> the issuer provides a credit limit that you repay later; interest and fees may apply.";break;
      case "summary": title="Your FINOVA money snapshot";body="Recorded income: <b>"+money(totalIncome)+"</b><br>Recorded expenses: <b>"+money(totalExpenses)+"</b><br>Income minus expenses: <b>"+money(totalIncome-totalExpenses)+"</b><br>Dashboard balance: <b>"+money(balance)+"</b>.";break;
      default: title="Let's work that out";body="Try: <b>Where does my money go?</b>, <b>Show my budget utilisation</b>, <b>Predict my expenses</b>, <b>Show my monthly spending</b> or <b>What is my financial health score?</b>";
    }
    if(intent!=="help")lastIntent=intent;
    return "<strong>"+title+"</strong><p>"+body+"</p><span class='sample-tag'>FINOVA BRAIN V3 · LOCAL ANALYTICS ENGINE</span>";
  }
  window.FINOVA_BRAIN={reply,getIntent,normalise,version:"3.0.0"};
})();