const INITIAL_DATA = {
  balance: 85450,
  income: 120000,
  expense: 34550,
  transactions: [
    {id:"t1",name:"Monthly salary",category:"Salary",type:"income",amount:40000,date:"Today",icon:"↙"},
    {id:"t2",name:"Food & dining",category:"Food & dining",type:"expense",amount:450,date:"Today",icon:"⌂"},
    {id:"t3",name:"Shopping",category:"Shopping",type:"expense",amount:1500,date:"Yesterday",icon:"◇"},
    {id:"t4",name:"Transport",category:"Transport",type:"expense",amount:250,date:"Yesterday",icon:"↗"},
    {id:"t5",name:"Freelance project",category:"Other",type:"income",amount:8500,date:"12 Dec",icon:"✧"}
  ],
  budgets:[
    {name:"Food & dining",spent:8000,limit:12000},
    {name:"Transport",spent:3000,limit:5000},
    {name:"Shopping",spent:4500,limit:10000},
    {name:"Entertainment",spent:2000,limit:5000}
  ],
  goal:{name:"New laptop",saved:35000,target:60000}
};
const STORAGE_KEY = "finova-v4-demo";
let data = loadData();
const money = value => "₹" + Number(value).toLocaleString("en-IN",{maximumFractionDigits:2});
function loadData(){
  try { const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)); if(saved && Array.isArray(saved.transactions)) return saved; } catch(error) { console.warn("FINOVA demo data could not be loaded.",error); }
  return structuredClone(INITIAL_DATA);
}
function saveData(){ try { localStorage.setItem(STORAGE_KEY,JSON.stringify(data)); } catch(error) { console.warn("FINOVA demo data could not be saved.",error); } }
function renderMetrics(){
  document.getElementById("balance").textContent=money(data.balance);
  document.getElementById("income").textContent=money(data.income);
  document.getElementById("expense").textContent=money(data.expense);
  const rate=data.income>0?Math.max(0,(data.income-data.expense)/data.income*100):0;
  document.getElementById("savingsRate").textContent=rate.toFixed(1)+"%";
}
function renderTransactions(){
  const query=document.getElementById("transactionSearch").value.trim().toLowerCase();
  const filter=document.getElementById("transactionFilter").value;
  const items=data.transactions.filter(item=>(filter==="all"||item.type===filter)&&[item.name,item.category].join(" ").toLowerCase().includes(query));
  const list=document.getElementById("transactionList");
  list.replaceChildren();
  items.slice(0,8).forEach(item=>{
    const row=document.createElement("div");row.className="transaction-row";
    const symbol=document.createElement("div");symbol.className="transaction-symbol";symbol.textContent=item.icon||"•";
    const details=document.createElement("div");details.className="transaction-details";
    const title=document.createElement("strong");title.textContent=item.name;
    const meta=document.createElement("span");meta.textContent=item.date+" · "+item.category;
    details.append(title,meta);
    const amount=document.createElement("strong");amount.className="transaction-amount "+(item.type==="income"?"amount-income":"amount-expense");
    amount.textContent=(item.type==="income"?"+ ":"− ")+money(item.amount);
    row.append(symbol,details,amount);list.append(row);
  });
  document.getElementById("emptyTransactions").hidden=items.length!==0;
}
function renderBudgets(){
  const list=document.getElementById("budgetList");list.replaceChildren();
  data.budgets.forEach(item=>{
    const pct=item.limit>0?Math.min(100,item.spent/item.limit*100):0;
    const wrapper=document.createElement("div");wrapper.className="budget-item";
    const label=document.createElement("div");label.className="budget-label";
    const name=document.createElement("span");name.textContent=item.name;
    const amount=document.createElement("span");amount.textContent=money(item.spent)+" / "+money(item.limit);
    label.append(name,amount);
    const track=document.createElement("div");track.className="budget-track";
    const fill=document.createElement("div");fill.className="budget-fill"+(pct>=90?" warn":"");fill.style.width=pct+"%";
    track.append(fill);wrapper.append(label,track);list.append(wrapper);
  });
}
function renderGoal(){
  const pct=data.goal.target>0?Math.min(100,data.goal.saved/data.goal.target*100):0;
  document.getElementById("goalPercent").textContent=Math.round(pct)+"%";
  document.getElementById("goalProgress").style.width=pct+"%";
  document.getElementById("goalSaved").textContent=money(data.goal.saved)+" saved";
}
function render(){renderMetrics();renderTransactions();renderBudgets();renderGoal();}
function showToast(message){
  const toast=document.getElementById("toast");toast.textContent=message;toast.classList.add("show");
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2600);
}
const dialog=document.getElementById("transactionDialog");
function openDialog(){if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");document.getElementById("transactionName").focus();}
function closeDialog(){dialog.close();}
document.getElementById("openTransaction").addEventListener("click",openDialog);
document.getElementById("closeDialog").addEventListener("click",closeDialog);
document.getElementById("cancelDialog").addEventListener("click",closeDialog);
dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog();});
document.getElementById("transactionForm").addEventListener("submit",event=>{
  event.preventDefault();
  const form=event.currentTarget;const name=form.elements.name.value.trim();const amount=Number(form.elements.amount.value);
  if(!name||!Number.isFinite(amount)||amount<=0){showToast("Enter a description and a valid amount.");return;}
  const type=form.elements.type.value;const category=form.elements.category.value;
  data.transactions.unshift({id:"t"+Date.now(),name,category,type,amount,date:"Just now",icon:type==="income"?"↙":"•"});
  if(type==="income"){data.income+=amount;data.balance+=amount;}else{data.expense+=amount;data.balance-=amount;const budget=data.budgets.find(item=>item.name.toLowerCase()===category.toLowerCase());if(budget)budget.spent+=amount;}
  saveData();render();form.reset();closeDialog();showToast("Transaction added to this demo.");
});
document.getElementById("transactionSearch").addEventListener("input",renderTransactions);
document.getElementById("transactionFilter").addEventListener("change",renderTransactions);
document.getElementById("viewAllTransactions").addEventListener("click",()=>{document.getElementById("transactionFilter").value="all";document.getElementById("transactionSearch").value="";renderTransactions();showToast("Showing all demo transactions.");});
document.getElementById("askAI").addEventListener("click",()=>{
  const totalBudget=data.budgets.reduce((sum,item)=>sum+item.limit,0);
  const totalSpent=data.budgets.reduce((sum,item)=>sum+item.spent,0);
  const remaining=totalBudget-totalSpent;
  const message=remaining>=0?("Across the listed demo budgets, "+money(remaining)+" remains from "+money(totalBudget)+" in category limits. Review each category before making new spending decisions."):("The listed demo budgets are over their combined limits by "+money(Math.abs(remaining))+". Consider reviewing the categories that are above plan.");
  document.getElementById("insightResult").textContent=message;showToast("Sample insight refreshed.");
});
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach(link=>link.addEventListener("click",()=>{document.querySelectorAll(".nav-link").forEach(item=>item.classList.remove("active"));link.classList.add("active");document.getElementById("sidebar").classList.remove("open");}));
render();

/* FINOVA Assistant: transparent prototype data; replace with verified live feeds + secure AI backend later. */
(function initFinovaAssistant(){
  const launcher=document.getElementById("chatLauncher"),panel=document.getElementById("chatPanel"),close=document.getElementById("chatClose");
  const form=document.getElementById("chatForm"),input=document.getElementById("chatInput"),messages=document.getElementById("chatMessages");
  if(!launcher||!panel||!form||!input||!messages)return;
  const sampleCards=[
    {name:"Everyday Rewards Card",bank:"Sample Bank A",fee:"₹499/year",rewards:"Illustrative 2% rewards on selected spends",best:"Everyday purchases"},
    {name:"Travel Saver Card",bank:"Sample Bank B",fee:"₹999/year",rewards:"Illustrative travel points on eligible bookings",best:"Frequent travel"},
    {name:"Simple Starter Card",bank:"Sample Bank C",fee:"₹0 annual fee (sample)",rewards:"Basic purchase tracking; limited perks",best:"Low-fee preference"}
  ];
  const sampleProducts=[
    {name:"Recurring deposit",bank:"Sample Bank A",detail:"Illustrative fixed monthly saving; rate and tenure not supplied."},
    {name:"Savings account",bank:"Sample Bank B",detail:"Compare minimum balance, service fees and published interest rate."},
    {name:"Fixed deposit",bank:"Sample Bank C",detail:"Compare tenure, premature-withdrawal rules and current rate."}
  ];
  const offers=[
    {title:"Grocery savings checklist",detail:"Compare unit prices, use store loyalty discounts only when useful, and plan meals before shopping.",tag:"LOW-COST SHOPPING"},
    {title:"Card-linked merchant deals",detail:"Some banks publish merchant-specific discounts. Verify eligibility, minimum spend, caps and expiry with the issuer before paying.",tag:"VERIFY WITH ISSUER"},
    {title:"No-cost EMI caution",detail:"Check processing fees, total payable, foregone cash discounts and late-payment charges. 'No-cost' may not mean zero total cost.",tag:"READ THE TERMS"}
  ];
  const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function open(){panel.classList.add("open");panel.setAttribute("aria-hidden","false");input.focus();}
  function shut(){panel.classList.remove("open");panel.setAttribute("aria-hidden","true");}
  launcher.addEventListener("click",()=>panel.classList.contains("open")?shut():open());close.addEventListener("click",shut);
  function addMessage(text,who="bot",html=""){
    const row=document.createElement("div");row.className="chat-message "+(who==="user"?"user-message":"bot-message");
    const avatar=document.createElement("div");avatar.className="message-avatar";avatar.textContent=who==="user"?"S":"F";
    const bubble=document.createElement("div");bubble.className="message-bubble";
    if(html){bubble.innerHTML=html;}else{const p=document.createElement("p");p.textContent=text;bubble.append(p);}
    row.append(avatar,bubble);messages.append(row);messages.scrollTop=messages.scrollHeight;
  }
  function cardHtml(item){return '<div class="chat-result-card"><h4>'+esc(item.name)+'</h4><p><b>'+esc(item.bank)+'</b></p><p>'+esc(item.detail||("Annual fee: "+item.fee+" · "+item.rewards))+'</p><p class="result-meta">'+esc(item.best||"Compare official terms before applying")+'</p><span class="sample-tag">ILLUSTRATIVE SAMPLE · NOT A LIVE OFFER</span></div>';}
  function cardsReply(){
    return "<strong>Credit card comparison — sample profiles</strong><p>Use this as a comparison checklist, not as a current bank recommendation.</p>"+sampleCards.map(cardHtml).join("")+"<p>Before applying, compare joining/annual fees, interest/APR, reward exclusions, caps, foreign markup, late fees, eligibility and your ability to pay the full statement.</p>";
  }
  function offersReply(){
    return "<strong>Offers and smart-shopping tips</strong>"+offers.map(o=>'<div class="chat-result-card"><h4>'+esc(o.title)+'</h4><p>'+esc(o.detail)+'</p><span class="sample-tag">'+esc(o.tag)+'</span></div>').join("")+"<p>There are no live merchant or bank promotions connected yet. Check the issuer or retailer's official terms and expiry date.</p>";
  }
  function productsReply(){
    return "<strong>Bank product comparison checklist</strong>"+sampleProducts.map(p=>'<div class="chat-result-card"><h4>'+esc(p.name)+'</h4><p><b>'+esc(p.bank)+'</b></p><p>'+esc(p.detail)+'</p><span class="sample-tag">SAMPLE CATEGORY</span></div>').join("")+"<p>Compare effective returns after tax where relevant, fees, lock-in, deposit insurance eligibility and withdrawal conditions. Rates are intentionally not invented.</p>";
  }
  function budgetReply(text){
    const match=text.match(/(?:under|below|within|budget of|₹|rs\.?\s*)(\d{2,7})/i);const cap=match?Number(match[1]):2000;
    return "<strong>Budget-friendly shopping plan</strong><p>Illustrative budget: <b>"+moneySafe(cap)+"</b></p><div class='chat-result-card'><h4>Try this simple split</h4><div class='compare-line'><span>Must-have item(s) · 60%</span><b>"+moneySafe(cap*.6)+"</b></div><div class='compare-line'><span>Compare alternatives · 25%</span><b>"+moneySafe(cap*.25)+"</b></div><div class='compare-line'><span>Keep unspent · 15%</span><b>"+moneySafe(cap*.15)+"</b></div></div><p>Tell me the product category (for example, groceries, college essentials, clothing or electronics) and I can help build a more relevant shortlist. Check delivery fees, warranty and return policy too.</p>";
  }
  function moneySafe(n){return "₹"+Math.round(n).toLocaleString("en-IN");}
  function spendingReply(){
    const income=Number(data.income)||0,expense=Number(data.expense)||0,budget=data.budgets.reduce((s,b)=>s+b.limit,0),spent=data.budgets.reduce((s,b)=>s+b.spent,0);
    const remain=income-expense;
    return "<strong>Your demo spending snapshot</strong><div class='chat-result-card'><div class='compare-line'><span>Demo income</span><b>"+moneySafe(income)+"</b></div><div class='compare-line'><span>Demo expenses</span><b>"+moneySafe(expense)+"</b></div><div class='compare-line'><span>Income minus expenses</span><b>"+moneySafe(remain)+"</b></div><div class='compare-line'><span>Listed budget remaining</span><b>"+moneySafe(budget-spent)+"</b></div></div><p>Try a weekly spending limit, separate needs from wants, and review subscriptions. These figures come only from this browser's sample dashboard data.</p>";
  }
  function helpReply(text){
    const q=text.toLowerCase();
    if(/credit|card|annual fee|apr|interest|reward/.test(q))return cardsReply();
    if(/offer|discount|coupon|cashback|deal/.test(q))return offersReply();
    if(/shop|cheap|low budget|under|below|budget of|₹\s*\d/.test(q))return budgetReply(text);
    if(/spend|expense|save|saving|monthly|budget|overspend/.test(q))return spendingReply();
    if(/bank|deposit|fd|fixed deposit|recurring|account|loan|product compare/.test(q))return productsReply();
    if(/hello|hi|hey/.test(q))return "<strong>Hello! Welcome to FINOVA.</strong><p>Ask me to compare credit cards, explore offer tips, find budget shopping ideas, review bank products or plan your spending.</p>";
    return "<strong>I can help with that.</strong><p>Try asking: “Compare credit cards”, “Show card offers”, “Shopping under ₹3000”, “Compare bank savings products” or “Help me plan monthly spending”.</p><p>Live bank rates, eligibility checks and merchant offers are not connected yet, so I won't invent them.</p>";
  }
  function send(text){
    const clean=text.trim();if(!clean)return;addMessage(clean,"user");input.value="";
    const response=helpReply(clean);window.setTimeout(()=>addMessage("", "bot",response),180);
  }
  form.addEventListener("submit",event=>{event.preventDefault();send(input.value);});
  document.getElementById("chatQuickPrompts").addEventListener("click",event=>{const button=event.target.closest("button[data-prompt]");if(button)send(button.dataset.prompt);});
})();
