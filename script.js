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