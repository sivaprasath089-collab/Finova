/* FINOVA starts with an empty account state. Financial records come from Supabase only. */
const EMPTY_DATA = {balance:0,income:0,expense:0,transactions:[],budgets:[],goal:{name:"Your first goal",saved:0,target:0}};
let data = structuredClone(EMPTY_DATA);
const money = value => "₹" + Number(value||0).toLocaleString("en-IN",{maximumFractionDigits:2});
function localMonthKey(value){
  const date=value instanceof Date?value:new Date(value);
  return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
}
function recalculateTotals(){
  const monthKey=localMonthKey(new Date());
  const totals=data.transactions.reduce((result,item)=>{
    const amount=Number(item.amount)||0;
    if(item.type==="income")result.allIncome+=amount;
    else if(item.type==="expense")result.allExpense+=amount;
    if(localMonthKey(item.occurredAt)===monthKey){
      if(item.type==="income")result.monthIncome+=amount;
      else if(item.type==="expense")result.monthExpense+=amount;
    }
    return result;
  },{allIncome:0,allExpense:0,monthIncome:0,monthExpense:0});
  data.balance=totals.allIncome-totals.allExpense;
  data.income=totals.monthIncome;
  data.expense=totals.monthExpense;
}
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
  items.forEach(item=>{
    const row=document.createElement("div");row.className="transaction-row";row.dataset.transactionId=String(item.id);
    const symbol=document.createElement("div");symbol.className="transaction-symbol";symbol.textContent=item.icon||"•";
    const details=document.createElement("div");details.className="transaction-details";
    const title=document.createElement("strong");title.textContent=item.name;
    const meta=document.createElement("span");meta.textContent=item.date+" · "+item.category;
    const amount=document.createElement("strong");amount.className="transaction-amount "+(item.type==="income"?"amount-income":"amount-expense");
    amount.textContent=(item.type==="income"?"+ ":"− ")+money(item.amount);
    const actions=document.createElement("div");actions.className="transaction-actions";actions.setAttribute("role","group");actions.setAttribute("aria-label","Actions for "+item.name);
    const edit=document.createElement("button");edit.type="button";edit.className="transaction-action edit";edit.textContent="Edit";edit.style.display="inline-flex";edit.style.visibility="visible";edit.style.opacity="1";edit.setAttribute("aria-label","Edit "+item.name);edit.addEventListener("click",()=>openEditTransaction(item.id));
    const remove=document.createElement("button");remove.type="button";remove.className="transaction-action delete";remove.textContent="Delete";remove.style.display="inline-flex";remove.style.visibility="visible";remove.style.opacity="1";remove.setAttribute("aria-label","Delete "+item.name);remove.addEventListener("click",()=>deleteTransaction(item.id));
    actions.append(edit,remove);
    details.append(title,meta,actions);
    row.append(symbol,details,amount);list.append(row);
  });
  const emptyState=document.getElementById("emptyTransactions");
  emptyState.hidden=items.length!==0;
  if(items.length===0)emptyState.textContent=query||filter!=="all"?"No transactions match your search or filter.":"No transactions yet. Add your first transaction to get started.";
}
function renderBudgets(){
  const list=document.getElementById("budgetList");list.replaceChildren();
  data.budgets.forEach(item=>{
    const pct=item.limit>0?Math.max(0,item.spent/item.limit*100):0;
    const wrapper=document.createElement("div");wrapper.className="budget-item";
    const label=document.createElement("div");label.className="budget-label";
    const name=document.createElement("span");name.textContent=item.name;
    const amount=document.createElement("span");amount.textContent=money(item.spent)+" / "+money(item.limit);
    label.append(name,amount);
    const track=document.createElement("div");track.className="budget-track";
    const fill=document.createElement("div");fill.className="budget-fill"+(pct>=80?" warn":"");fill.style.width=Math.min(100,pct)+"%";
    track.append(fill);wrapper.append(label,track);
    if(pct>=100){const status=document.createElement("p");status.className="budget-status over";status.textContent="Budget exceeded by "+money(item.spent-item.limit)+".";wrapper.append(status);}
    else if(pct>=80){const status=document.createElement("p");status.className="budget-status warning";status.textContent=Math.round(pct)+"% used · "+money(item.limit-item.spent)+" remaining.";wrapper.append(status);}
    list.append(wrapper);
  });
  const alerts=document.getElementById("budgetAlerts");
  if(alerts){
    alerts.replaceChildren();
    const critical=data.budgets.filter(item=>item.limit>0&&item.spent>=item.limit);
    const warning=data.budgets.filter(item=>item.limit>0&&item.spent>=item.limit*.8&&item.spent<item.limit);
    if(critical.length||warning.length){
      alerts.hidden=false;
      critical.forEach(item=>{const p=document.createElement("p");p.className="budget-alert-item over";p.textContent="🔴 "+item.name+": budget exceeded by "+money(item.spent-item.limit)+".";alerts.append(p);});
      warning.forEach(item=>{const p=document.createElement("p");p.className="budget-alert-item warning";p.textContent="🟡 "+item.name+": "+Math.round(item.spent/item.limit*100)+"% used. "+money(item.limit-item.spent)+" left.";alerts.append(p);});
    }else{
      alerts.hidden=true;
    }
  }
}
function renderGoal(){
  const goal=data.goal||{name:"Your first goal",saved:0,target:0};
  const pct=goal.target>0?Math.min(100,goal.saved/goal.target*100):0;
  const name=document.getElementById("goalName");
  const target=document.getElementById("goalTarget");
  const count=document.getElementById("goalCount");
  if(name)name.textContent=goal.name||"Your first goal";
  if(target)target.textContent="Target "+money(goal.target);
  if(count)count.textContent=goal.target>0?"1 active goal":"No active goals";
  document.getElementById("goalPercent").textContent=Math.round(pct)+"%";
  document.getElementById("goalProgress").style.width=pct+"%";
  document.getElementById("goalSaved").textContent=money(goal.saved)+" saved";
}
function renderCategoryControls(){
  const categories=data.categories||[];
  const typeSelect=document.getElementById("transactionType");
  const categorySelect=document.getElementById("transactionCategory");
  const budgetSelect=document.getElementById("budgetCategory");
  const selected=categorySelect.value;
  const type=typeSelect.value;
  const options=categories.filter(item=>item.type===type);
  categorySelect.replaceChildren(...options.map(item=>{const option=document.createElement("option");option.value=item.name;option.textContent=item.name;return option;}));
  if(options.some(item=>item.name===selected))categorySelect.value=selected;
  const expenses=categories.filter(item=>item.type==="expense");
  budgetSelect.replaceChildren(...expenses.map(item=>{const option=document.createElement("option");option.value=item.name;option.textContent=item.name;return option;}));
  if(expenses.some(item=>item.name===budgetSelect.dataset.selected))budgetSelect.value=budgetSelect.dataset.selected;
  renderCategoryManagement();
}
let renamingCategoryId=null;
function openRenameCategoryDialog(id,currentName){
  const dialog=document.getElementById("renameCategoryDialog");
  const form=document.getElementById("renameCategoryForm");
  renamingCategoryId=id;
  form.elements.name.value=currentName;
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  form.elements.name.focus();form.elements.name.select();
}
document.getElementById("closeRenameCategory").addEventListener("click",()=>{
  document.getElementById("renameCategoryDialog").close();renamingCategoryId=null;
});
document.getElementById("renameCategoryForm").addEventListener("submit",async event=>{
  event.preventDefault();
  if(!renamingCategoryId)return;
  const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  try{
    await window.FINOVA_DB.renameCategory(renamingCategoryId,form.elements.name.value);
    await window.FINOVA_DB.refreshAccountData();
    document.getElementById("renameCategoryDialog").close();renamingCategoryId=null;
    showToast("Category renamed. Existing records were updated.");
  }catch(error){showToast("Could not rename category: "+(error.message||"Please try again."));}
  finally{button.disabled=false;}
});
function renderCategoryManagement(){
  const categories=data.categories||[];
  [["expense","expenseCategoryList"],["income","incomeCategoryList"]].forEach(([type,id])=>{
    const list=document.getElementById(id);if(!list)return;list.replaceChildren();
    categories.filter(item=>item.type===type).forEach(item=>{
      const row=document.createElement("div");row.className="category-row";
      const label=document.createElement("span");label.textContent=item.name+(item.is_default?" · Default":"");
      const actions=document.createElement("div");actions.className="category-row-actions";
      if(!item.is_default){
        const rename=document.createElement("button");rename.type="button";rename.textContent="Rename";rename.addEventListener("click",()=>{
          openRenameCategoryDialog(item.id,item.name);
        });
        const remove=document.createElement("button");remove.type="button";remove.className="category-delete";remove.textContent="Delete";remove.addEventListener("click",async()=>{
          if(!window.confirm("Delete the custom category "+item.name+"? This is allowed only when no transaction or budget uses it."))return;
          try{await window.FINOVA_DB.deleteCategory(item.id);await window.FINOVA_DB.refreshAccountData();showToast("Category deleted.");}
          catch(error){showToast("Could not delete category: "+(error.message||"Please try again."));}
        });
        actions.append(rename,remove);
      }
      row.append(label,actions);list.append(row);
    });
  });
}
function render(){renderMetrics();renderTransactions();renderBudgets();renderGoal();renderCategoryControls();}
function showToast(message){
  const toast=document.getElementById("toast");toast.textContent=message;toast.classList.add("show");
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2600);
}
const dialog=document.getElementById("transactionDialog");
let editingTransactionId=null;
function openDialog(){
  editingTransactionId=null;
  document.querySelector("#transactionForm .dialog-heading h2").textContent="Add transaction";
  document.querySelector('#transactionForm button[type="submit"]').textContent="Save transaction";
  document.getElementById("transactionForm").reset();
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  document.getElementById("transactionName").focus();
}
function openEditTransaction(id){
  const item=data.transactions.find(transaction=>transaction.id===id);
  if(!item){showToast("This transaction is no longer available. Refresh and try again.");return;}
  editingTransactionId=id;
  const form=document.getElementById("transactionForm");
  form.elements.name.value=item.name;
  form.elements.amount.value=item.amount;
  form.elements.type.value=item.type;
  form.elements.category.value=item.category;
  document.querySelector("#transactionForm .dialog-heading h2").textContent="Edit transaction";
  form.querySelector('button[type="submit"]').textContent="Save changes";
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  document.getElementById("transactionName").focus();
}
async function deleteTransaction(id){
  const item=data.transactions.find(transaction=>transaction.id===id);
  if(!item)return;
  if(!window.confirm('Delete "'+item.name+'" ('+money(item.amount)+')? This cannot be undone.'))return;
  try{
    await window.FINOVA_DB.deleteTransaction(id);
    await window.FINOVA_DB.refreshAccountData();
    showToast("Transaction deleted.");
  }catch(error){
    console.error("FINOVA transaction delete:",error);
    showToast("Could not delete transaction: "+(error.message||"Please try again."));
  }
}
function closeDialog(){dialog.close();editingTransactionId=null;}
document.getElementById("openTransaction").addEventListener("click",openDialog);
document.getElementById("closeDialog").addEventListener("click",closeDialog);
document.getElementById("cancelDialog").addEventListener("click",closeDialog);
dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog();});
document.getElementById("transactionForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const name=form.elements.name.value.trim();
  const amount=Number(form.elements.amount.value);
  const type=form.elements.type.value;
  const category=form.elements.category.value;
  if(!name||name.length>50||!Number.isFinite(amount)||amount<=0){showToast("Enter a description (up to 50 characters) and a valid amount.");return;}
  const saveButton=form.querySelector('button[type="submit"]');
  saveButton.disabled=true;
  try{
    if(editingTransactionId){
      await window.FINOVA_DB.updateTransaction(editingTransactionId,{name,category,type,amount});
      await window.FINOVA_DB.refreshAccountData();
      closeDialog();
      form.reset();
      showToast("Transaction updated successfully.");
    }else{
      if(!window.FINOVA_DB?.insertTransaction)throw new Error("Your secure database connection is not ready. Please sign in again.");
      const saved=await window.FINOVA_DB.insertTransaction({name,category,type,amount});
      const occurredAt=saved.occurred_at||new Date().toISOString();
      data.transactions.unshift({id:saved.id,name:saved.description||name,category:saved.category||category,type:saved.type||type,amount:Number(saved.amount||amount),date:new Date(occurredAt).toLocaleDateString("en-IN"),occurredAt,icon:type==="income"?"↙":"•"});
      recalculateTotals();
      const month=localMonthKey(new Date());
      const budget=data.budgets.find(item=>item.name.toLowerCase()===category.toLowerCase());
      if(budget&&type==="expense")budget.spent=data.transactions.filter(item=>item.type==="expense"&&item.category===category&&localMonthKey(item.occurredAt)===month).reduce((sum,item)=>sum+Number(item.amount||0),0);
      render();
      form.reset();
      closeDialog();
      showToast("Transaction saved securely.");
      document.dispatchEvent(new CustomEvent("finova:data-changed"));
    }
  }catch(error){
    console.error("FINOVA transaction save:",error);
    showToast((editingTransactionId?"Update":"Save")+" failed: "+(error.message||"Please try again."));
  }finally{saveButton.disabled=false;}
});
const budgetDialog=document.getElementById("budgetDialog");
function openBudgetDialog(){
  const select=document.getElementById("budgetCategory");
  const limit=document.getElementById("budgetLimit");
  const form=document.getElementById("budgetForm");
  form.reset();
  if(typeof budgetDialog.showModal==="function")budgetDialog.showModal();else budgetDialog.setAttribute("open","");
  limit.focus();
}
function closeBudgetDialog(){budgetDialog.close();}
document.getElementById("openBudgetDialog").addEventListener("click",openBudgetDialog);
document.getElementById("closeBudgetDialog").addEventListener("click",closeBudgetDialog);
document.getElementById("cancelBudgetDialog").addEventListener("click",closeBudgetDialog);
budgetDialog.addEventListener("click",event=>{if(event.target===budgetDialog)closeBudgetDialog();});
document.getElementById("budgetForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const category=document.getElementById("budgetCategory").value;
  const limit=Number(document.getElementById("budgetLimit").value);
  if(!category||!Number.isFinite(limit)||limit<=0){showToast("Enter a valid monthly budget.");return;}
  const saveButton=event.currentTarget.querySelector('button[type="submit"]');
  saveButton.disabled=true;
  try{
    const existing=data.budgets.find(item=>item.name.toLowerCase()===category.toLowerCase());
    let saved;
    if(!window.FINOVA_DB?.saveBudget)throw new Error("Your secure database connection is not ready. Please sign in again.");
    saved=await window.FINOVA_DB.saveBudget({category,limit});
    const index=data.budgets.findIndex(item=>item.name.toLowerCase()===category.toLowerCase());
    const next={name:category,limit:Number(saved.limit??limit),spent:Number(saved.spent??existing?.spent??0)};
    if(index>=0)data.budgets[index]=next;else data.budgets.push(next);
    renderBudgets();closeBudgetDialog();showToast("Monthly budget saved for "+category+".");
  }catch(error){console.error("FINOVA budget save:",error);showToast("Could not save budget: "+(error.message||"Please try again."));}
  finally{saveButton.disabled=false;}
});
document.getElementById("transactionType").addEventListener("change",renderCategoryControls);
document.getElementById("budgetCategory").addEventListener("change",event=>{event.target.dataset.selected=event.target.value;});
document.getElementById("categoryForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  try{
    await window.FINOVA_DB.addCategory({name:form.elements.name.value,type:form.elements.type.value});
    form.reset();await window.FINOVA_DB.refreshAccountData();showToast("Category added successfully.");
  }catch(error){showToast("Could not add category: "+(error.message||"Please try again."));}
  finally{button.disabled=false;}
});
document.getElementById("transactionSearch").addEventListener("input",renderTransactions);
document.getElementById("transactionFilter").addEventListener("change",renderTransactions);
document.getElementById("viewAllTransactions").addEventListener("click",()=>{document.getElementById("transactionFilter").value="all";document.getElementById("transactionSearch").value="";renderTransactions();showToast("Showing all transactions.");});
document.getElementById("askAI").addEventListener("click",()=>{
  const totalBudget=data.budgets.reduce((sum,item)=>sum+item.limit,0);
  const totalSpent=data.budgets.reduce((sum,item)=>sum+item.spent,0);
  const remaining=totalBudget-totalSpent;
  const message=remaining>=0?("Across your listed category budgets, "+money(remaining)+" remains from "+money(totalBudget)+" in limits. Review each category before making new spending decisions."):("Your listed category budgets are over their combined limits by "+money(Math.abs(remaining))+". Consider reviewing the categories that are above plan.");
  document.getElementById("insightResult").textContent=message;showToast("Sample insight refreshed.");
});
const menuToggle=document.getElementById("menuToggle");
const sidebar=document.getElementById("sidebar");
const sidebarBackdrop=document.getElementById("sidebarBackdrop");
function setMobileMenu(open){
  sidebar.classList.toggle("open",open);
  document.body.classList.toggle("menu-open",open);
  menuToggle.setAttribute("aria-expanded",String(open));
  sidebarBackdrop?.setAttribute("aria-hidden",String(!open));
}
menuToggle.setAttribute("aria-expanded","false");
sidebarBackdrop?.setAttribute("aria-hidden","true");
menuToggle.addEventListener("click",()=>setMobileMenu(!sidebar.classList.contains("open")));
sidebarBackdrop?.addEventListener("click",()=>setMobileMenu(false));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&sidebar.classList.contains("open"))setMobileMenu(false);});
/* Reliable sidebar navigation: resolve each section, close the drawer, then scroll to it. */
document.querySelectorAll(".nav-link").forEach(link=>{
  link.addEventListener("click",event=>{
    const hash=link.getAttribute("href");
    const target=hash&&hash.startsWith("#")?document.getElementById(hash.slice(1)):null;
    if(!target){
      console.warn("FINOVA navigation target is missing:",hash);
      showToast("This section is temporarily unavailable.");
      return;
    }
    event.preventDefault();
    document.querySelectorAll(".nav-link").forEach(item=>{
      item.classList.remove("active");
      item.removeAttribute("aria-current");
    });
    link.classList.add("active");
    link.setAttribute("aria-current","page");
    setMobileMenu(false);
    if(location.hash!==hash) history.replaceState(null,"",hash);
    requestAnimationFrame(()=>target.scrollIntoView({behavior:"smooth",block:"start"}));
  });
});
window.FINOVA_APP={setData(next){data={...EMPTY_DATA,...next};recalculateTotals();render();document.dispatchEvent(new CustomEvent("finova:data-loaded"));},getData(){return data;},openEditTransaction,deleteTransaction};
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
  let brainLoadStarted=false;
  function loadBrain(){
    if(window.FINOVA_BRAIN||brainLoadStarted)return;
    brainLoadStarted=true;
    const brainScript=document.createElement("script");
    brainScript.src=new URL("finova-brain.js",document.baseURI).href;
    brainScript.async=true;
    brainScript.onerror=()=>{brainLoadStarted=false;brainScript.remove();};
    document.head.append(brainScript);
  }
  function open(){panel.classList.add("open");panel.setAttribute("aria-hidden","false");loadBrain();input.focus();}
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
    return "<strong>Your recorded spending snapshot</strong><div class='chat-result-card'><div class='compare-line'><span>Income this month</span><b>"+moneySafe(income)+"</b></div><div class='compare-line'><span>Expenses this month</span><b>"+moneySafe(expense)+"</b></div><div class='compare-line'><span>Income minus expenses</span><b>"+moneySafe(remain)+"</b></div><div class='compare-line'><span>Listed budget remaining</span><b>"+moneySafe(budget-spent)+"</b></div></div><p>Try a weekly spending limit, separate needs from wants, and review subscriptions. These figures come from your signed-in account data.</p>";
  }
  function helpReply(text){
    const q=text.toLowerCase();
    if(/predict|forecast|month.?end|projection/.test(q))return "<strong>Expense prediction</strong><p>Your dashboard has a simple month-end run-rate estimate. Open AI money lab and choose “Predict month-end spend”. It uses recorded expenses and calendar days, not a trained forecasting model.</p>";
    if(/saving assistant|save more|savings tip|save money|savings goal/.test(q))return "<strong>Smart savings assistant</strong><p>I'll review your biggest largest spending category and your savings-goal gap. Open AI money lab and choose “Find savings opportunities” for the breakdown.</p>";
    if(/track expenses|expense tracking|expense breakdown|where.*money|spending categor/.test(q))return "<strong>Smart expense tracking</strong><p>FINOVA groups recorded transactions by category and highlights the largest spend area. Open AI money lab and choose “Analyse my expenses”.</p>";
    if(/budget plan|plan my budget|create.*budget|allocate.*income/.test(q))return "<strong>AI budget planner</strong><p>Open AI money lab, enter your monthly take-home income, fixed costs and savings target, then choose “Create my budget plan”. FINOVA will calculate a suggested flexible-spending split.</p>";
    if(/credit|card|annual fee|apr|interest|reward/.test(q))return cardsReply();
    if(/offer|discount|coupon|cashback|deal/.test(q))return offersReply();
    if(/shop|cheap|low budget|under|below|budget of|₹\s*\d/.test(q))return budgetReply(text);
    if(/spend|expense|save|saving|monthly|budget|overspend/.test(q))return spendingReply();
    if(/bank|deposit|fd|fixed deposit|recurring|account|loan|product compare/.test(q))return productsReply();
    if(/hello|hi|hey/.test(q))return "<strong>Hello! Welcome to FINOVA.</strong><p>Ask me to compare credit cards, explore offer tips, find budget shopping ideas, review bank products or plan your spending.</p>";
    return "<strong>I can help with that.</strong><p>Try asking: “Compare credit cards”, “Show card offers”, “Shopping under ₹3000”, “Compare bank savings products” or “Help me plan monthly spending”.</p><p>Live bank rates, eligibility checks and merchant offers are not connected yet, so I won't invent them.</p>";
  }
  async function send(text){
    const clean=text.trim();if(!clean)return;
    addMessage(clean,"user");input.value="";
    // FINOVA BRAIN mode: use our own local rule-based engine.
    // No Supabase Edge Function or external AI API is called from this chat flow.
    const response=window.FINOVA_BRAIN ? window.FINOVA_BRAIN.reply(clean,data) : helpReply(clean);window.setTimeout(()=>addMessage("", "bot",response),180);
  }
  form.addEventListener("submit",event=>{event.preventDefault();send(input.value);});
  document.getElementById("chatQuickPrompts").addEventListener("click",event=>{const button=event.target.closest("button[data-prompt]");if(button)send(button.dataset.prompt);});
})();


/* AI money lab: explainable calculations over your account transactions, not a trained AI model. */
(function initFinovaMoneyLab(){
 const $=id=>document.getElementById(id), fmt=n=>"₹"+Math.round(Number(n)||0).toLocaleString("en-IN");
 const expenses=()=>data.transactions.filter(t=>t.type==="expense");
 const byCategory=()=>expenses().reduce((acc,t)=>{const key=t.category||"Other";acc[key]=(acc[key]||0)+Number(t.amount||0);return acc;},{});
 function track(){
  const groups=byCategory(),entries=Object.entries(groups).sort((a,b)=>b[1]-a[1]),total=entries.reduce((s,x)=>s+x[1],0),top=entries[0];
  $("aiExpenseBreakdown").innerHTML=entries.length?'<div class="ai-result-row"><span>Total recorded expenses</span><strong>'+fmt(total)+'</strong></div>'+entries.slice(0,4).map(([k,v])=>'<div class="ai-result-row"><span>'+k+'</span><strong>'+fmt(v)+' · '+(total?Math.round(v/total*100):0)+'%</strong></div>').join("")+(top?'<p class="ai-positive">Largest category: '+top[0]+'. Review this category first for possible savings.</p>':""):'No expense transactions recorded yet. Add a transaction to begin tracking.';
 }
 function plan(){
  const income=Math.max(0,Number($("planIncome").value)||0),fixed=Math.max(0,Number($("planFixed").value)||0),save=Math.max(0,Number($("planSavings").value)||0),left=income-fixed-save;
  if(fixed+save>income){$("aiBudgetResult").innerHTML='<span class="ai-warning">Your fixed costs and savings target exceed your income by '+fmt(-left)+'. Reduce the target or review fixed costs.</span>';return;}
  const flexible=left,needs=Math.round(flexible*.5),wants=Math.round(flexible*.3),buffer=flexible-needs-wants;
  $("aiBudgetResult").innerHTML='<div class="ai-result-row"><span>Income</span><strong>'+fmt(income)+'</strong></div><div class="ai-result-row"><span>Fixed costs</span><strong>'+fmt(fixed)+'</strong></div><div class="ai-result-row"><span>Savings target</span><strong>'+fmt(save)+'</strong></div><div class="ai-result-row"><span>Flexible essentials · 50%</span><strong>'+fmt(needs)+'</strong></div><div class="ai-result-row"><span>Wants · 30%</span><strong>'+fmt(wants)+'</strong></div><div class="ai-result-row"><span>Buffer · 20%</span><strong>'+fmt(buffer)+'</strong></div><p class="ai-positive">Suggested plan balances to '+fmt(income)+'. Adjust the split to fit your real commitments.</p>';
 }
 function forecast(){
  const now=new Date(),day=now.getDate(),days=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(),spent=Number(data.expense)||expenses().reduce((s,t)=>s+Number(t.amount||0),0),estimate=day?spent/day*days:spent;
  $("aiForecastResult").innerHTML='<div class="ai-result-row"><span>Expenses this month so far</span><strong>'+fmt(spent)+'</strong></div><div class="ai-result-row"><span>Elapsed calendar days</span><strong>'+day+' / '+days+'</strong></div><div class="ai-result-row"><span>Simple month-end estimate</span><strong>'+fmt(estimate)+'</strong></div><p>This is a straight-line run-rate estimate, not a machine-learning forecast. Irregular bills and future events can change the result.</p>';
 }
 function saveTips(){
  const groups=byCategory(),entries=Object.entries(groups).sort((a,b)=>b[1]-a[1]),top=entries[0],goal=data.goal||{name:"your savings goal",saved:0,target:0},gap=Math.max(0,Number(goal.target)-Number(goal.saved));
  const tip=top?"Review "+top[0]+" spending ("+fmt(top[1])+" recorded in your account). Try setting a weekly cap 10% lower next month.":"Start by recording a few expenses so FINOVA can identify a category to optimise.";
  $("aiSavingsResult").innerHTML='<strong>'+tip+'</strong><div class="ai-result-row"><span>Current goal</span><b>'+String(goal.name)+'</b></div><div class="ai-result-row"><span>Remaining to goal</span><strong>'+fmt(gap)+'</strong></div><p>Automate a realistic transfer after income arrives, keep an emergency buffer, and avoid cutting essential spending to meet a target.</p>';
 }
 $("refreshExpenseInsights").addEventListener("click",track);$("createBudgetPlan").addEventListener("click",plan);$("runExpenseForecast").addEventListener("click",forecast);$("getSavingsTips").addEventListener("click",saveTips);
 document.addEventListener("finova:data-loaded",()=>{track();forecast();saveTips();});
 document.addEventListener("finova:data-changed",()=>{track();forecast();saveTips();});
 track();forecast();saveTips();
})();

/* FINOVA top-right options menu — reliable direct button handlers */
(function initMoreOptions(){
  const toggle=document.getElementById("moreMenuToggle");
  const menu=document.getElementById("moreMenu");
  const info=document.getElementById("moreInfoDialog");
  const title=document.getElementById("moreInfoTitle");
  const body=document.getElementById("moreInfoBody");
  if(!toggle||!menu)return;

  function closeMenu(){
    menu.hidden=true;
    toggle.setAttribute("aria-expanded","false");
  }
  function openInfo(heading,content){
    if(!info||!title||!body){window.alert(content);return;}
    title.textContent=heading;
    body.textContent=content;
    try{
      if(typeof info.showModal==="function") info.showModal();
      else info.setAttribute("open","");
    }catch(error){
      console.error("FINOVA information dialog:",error);
      window.alert(content);
    }
  }
  function feedback(message){
    const toast=document.getElementById("toast");
    if(!toast)return;
    toast.textContent=message;
    toast.classList.add("show");
    clearTimeout(feedback.timer);
    feedback.timer=setTimeout(()=>toast.classList.remove("show"),3000);
  }

  toggle.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();
    const opening=menu.hidden;
    menu.hidden=!opening;
    toggle.setAttribute("aria-expanded",String(opening));
  });
  document.addEventListener("click",event=>{
    if(!event.target.closest(".more-menu-wrap"))closeMenu();
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape")closeMenu();
  });

  menu.querySelectorAll("[data-more-action]").forEach(button=>{
    button.addEventListener("click",async event=>{
      event.preventDefault();
      event.stopPropagation();
      const action=button.dataset.moreAction;
      closeMenu();
      try{
        if(action==="account"){
          let email="No account email is currently available.";
          const client=window.finovaSupabase;
          if(client){
            const result=await client.auth.getUser();
            if(result.data?.user?.email)email=result.data.user.email;
          }
          openInfo("Account & profile",email+"\n\nYour account is managed securely through Supabase authentication.");
        }else if(action==="theme"){
          const light=document.body.classList.toggle("light-theme");
          button.querySelector("span").textContent=light?"Switch to dark mode":"Switch to light mode";
          try{localStorage.setItem("finova-theme",light?"light":"dark");}catch(error){}
          feedback(light?"Light appearance enabled.":"Dark appearance enabled.");
        }else if(action==="privacy"){
          openInfo("Privacy & security","FINOVA uses Supabase authentication for account access. Keep your password and verification codes private. Never enter your card PIN, CVV, OTP or banking password into the assistant. This prototype does not connect directly to bank accounts.");
        }else if(action==="help"){
          openInfo("Help & support","Use the left navigation to open Dashboard, Transactions, Budgets, Savings goals and AI Money Lab. Use Add transaction to record money activity. For sign-in problems, check your registered email and Supabase authentication settings.");
        }else if(action==="signout"){
          const signOut=document.getElementById("signOutButton");
          if(signOut)signOut.click();
          else if(window.finovaSupabase){
            const result=await window.finovaSupabase.auth.signOut();
            if(result.error)throw result.error;
            window.location.reload();
          }else throw new Error("Authentication is not ready. Please refresh and try again.");
        }else if(action==="exit"){
          const exitButton=document.getElementById("appExitButton");
          if(exitButton)exitButton.click();
          else{
            const exitDialog=document.getElementById("exitDialog");
            if(exitDialog){
              const note=document.getElementById("exitNote");
              if(note)note.textContent="";
              if(typeof exitDialog.showModal==="function")exitDialog.showModal();
              else exitDialog.setAttribute("open","");
            }else openInfo("Exit FINOVA","You can close this browser tab using its close button.");
          }
        }
      }catch(error){
        console.error("FINOVA menu action failed:",error);
        feedback(error.message||"This option could not be opened. Please try again.");
      }
    });
  });

  function closeInfo(){
    if(!info)return;
    if(typeof info.close==="function"&&info.open)info.close();
    else info.removeAttribute("open");
  }
  document.getElementById("closeMoreInfo")?.addEventListener("click",closeInfo);
  document.getElementById("doneMoreInfo")?.addEventListener("click",closeInfo);
  info?.addEventListener("click",event=>{if(event.target===info)closeInfo();});
  try{
    if(localStorage.getItem("finova-theme")==="light"){
      document.body.classList.add("light-theme");
      const label=menu.querySelector('[data-more-action="theme"] span');
      if(label)label.textContent="Switch to dark mode";
    }
  }catch(error){}
})();
