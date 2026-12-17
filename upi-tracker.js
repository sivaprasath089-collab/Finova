/* FINOVA UPI Tracker — local CSV preview, explicit import, account-scoped persistence. */
(() => {
  const $ = id => document.getElementById(id);
  const fileInput = $("upiCsvFile");
  if (!fileInput) return;
  let previewRows = [];
  const status = message => { $("upiStatus").textContent = message; };
  function parseCSV(text) {
    const rows=[]; let row=[], field="", quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i], next=text[i+1];
      if(ch === '"' && quoted && next === '"'){field+='"';i++;}
      else if(ch === '"'){quoted=!quoted;}
      else if(ch === "," && !quoted){row.push(field);field="";}
      else if((ch === "\n" || ch === "\r") && !quoted){
        if(ch === "\r" && next === "\n")i++;
        row.push(field);if(row.some(v=>String(v).trim()))rows.push(row);
        row=[];field="";
      } else field+=ch;
    }
    row.push(field);if(row.some(v=>String(v).trim()))rows.push(row);
    return rows;
  }
  function parseDate(value){
    const raw=String(value||"").trim();if(!raw)return null;
    let m=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if(m){let year=Number(m[3]);if(year<100)year+=2000;const d=new Date(year,Number(m[2])-1,Number(m[1]),12);return Number.isNaN(d.getTime())?null:d;}
    m=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if(m){const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12);return Number.isNaN(d.getTime())?null:d;}
    const d=new Date(raw);return Number.isNaN(d.getTime())?null:d;
  }
  const amountValue=value=>{const n=Number(String(value||"").replace(/[₹,\s]/g,"").replace(/[()]/g,""));return Number.isFinite(n)?Math.abs(n):0;};
  const headerIndex=(headers,patterns)=>headers.findIndex(h=>patterns.some(p=>p.test(h)));
  function mapRows(matrix, forcedType){
    const headers=matrix[0].map(v=>String(v||"").trim().toLowerCase().replace(/\s+/g," "));
    const dateI=headerIndex(headers,[/^date$/, /txn date/, /transaction date/, /value date/]);
    const descI=headerIndex(headers,[/description/,/narration/,/particulars/,/remarks/,/transaction details/,/merchant/]);
    const debitI=headerIndex(headers,[/^debit$/, /withdrawal/, /dr amount/, /debit amount/]);
    const creditI=headerIndex(headers,[/^credit$/, /deposit/, /cr amount/, /credit amount/]);
    const amountI=headerIndex(headers,[/^amount$/, /txn amount/, /transaction amount/]);
    const typeI=headerIndex(headers,[/^type$/, /dr\/cr/, /transaction type/]);
    if(dateI<0||descI<0||((debitI<0||creditI<0)&&amountI<0))throw new Error("Couldn't identify columns. Include Date, Description/Narration and Amount or Debit/Credit.");
    const out=[];
    for(let i=1;i<matrix.length;i++){
      const cells=matrix[i],description=String(cells[descI]||"").trim(),date=parseDate(cells[dateI]);if(!date||!description)continue;
      const debit=debitI>=0?amountValue(cells[debitI]):0,credit=creditI>=0?amountValue(cells[creditI]):0;
      let amount=debit||credit,type=debit>0?"expense":credit>0?"income":"";
      if(!amount&&amountI>=0){
        amount=amountValue(cells[amountI]);const hint=String(typeI>=0?cells[typeI]:"").toLowerCase();
        if(/credit|\bcr\b|received|deposit/.test(hint)||/\bcr\b|\bcredit\b/i.test(description))type="income";
        else if(/debit|\bdr\b|paid|withdraw/.test(hint)||/\bdr\b|\bdebit\b/i.test(description))type="expense";
        else if(forcedType!=="auto")type=forcedType;
      }
      if(!amount||!type||!/\bupi\b|vpa|gpay|google pay|phonepe|paytm|bhim/i.test(description))continue;
      const iso=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12).toISOString();
      out.push({name:description.slice(0,180),category:$("upiCategory").value,type,amount,occurred_at:iso});
    }
    return out;
  }
  const norm=v=>String(v||"").trim().toLowerCase().replace(/\s+/g," ");
  const key=r=>[norm(r.name),r.type,Number(r.amount).toFixed(2),new Date(r.occurred_at).toISOString().slice(0,10)].join("|");
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function renderPreview(){
    const current=window.FINOVA_APP?.getData?.().transactions||[],known=new Set(current.map(t=>key({name:t.name,type:t.type,amount:t.amount,occurred_at:t.occurredAt})));
    let fresh=0,duplicates=0;
    $("upiPreviewRows").innerHTML=previewRows.map(row=>{
      const duplicate=known.has(key(row));if(duplicate)duplicates++;else{fresh++;known.add(key(row));}
      return '<tr class="'+(duplicate?'upi-row-duplicate':'')+'"><td>'+esc(new Date(row.occurred_at).toLocaleDateString("en-IN"))+'</td><td>'+esc(row.name)+'</td><td>'+esc(row.type)+'</td><td>₹'+Number(row.amount).toLocaleString("en-IN",{maximumFractionDigits:2})+'</td><td class="'+(duplicate?'upi-status-duplicate':'upi-status-new')+'">'+(duplicate?'Possible duplicate':'Ready')+'</td></tr>';
    }).join("");
    $("upiPreviewCount").textContent=previewRows.length+" UPI rows · "+fresh+" ready · "+duplicates+" possible duplicates";
    $("upiImportBtn").disabled=fresh===0;$("upiPreviewWrap").hidden=false;status("Preview only. Nothing has been saved yet.");
  }
  fileInput.addEventListener("change",()=>{const file=fileInput.files?.[0];previewRows=[];$("upiPreviewWrap").hidden=true;$("upiPreviewBtn").disabled=!file;$("upiFileName").textContent=file?file.name+" · "+Math.ceil(file.size/1024)+" KB":"No file selected · CSV only";status(file?"Ready to read this CSV locally.":"Choose a CSV statement to begin.");});
  $("upiPreviewBtn").addEventListener("click",async()=>{
    const file=fileInput.files?.[0];if(!file)return;if(file.size>5*1024*1024){status("Please choose a CSV smaller than 5 MB.");return;}
    try{const matrix=parseCSV((await file.text()).replace(/^\uFEFF/,""));if(matrix.length<2)throw new Error("The CSV has no transaction rows.");const forced=$("upiType").value;previewRows=mapRows(matrix,forced).map(r=>({...r,type:forced==="auto"?r.type:forced,category:$("upiCategory").value}));if(previewRows.length>500)throw new Error("This statement contains more than 500 UPI rows. Split it into smaller CSV files.");if(!previewRows.length)throw new Error("No UPI transactions recognised. Check descriptions and CSV headers.");renderPreview();}
    catch(error){previewRows=[];$("upiPreviewWrap").hidden=true;status(error.message||"Unable to read this CSV.");}
  });
  $("upiImportBtn").addEventListener("click",async()=>{
    const button=$("upiImportBtn");if(button.disabled||!previewRows.length)return;
    if(!window.confirm("Import the valid UPI rows into this signed-in FINOVA account? Existing records will not be deleted. Possible duplicates will be skipped."))return;
    button.disabled=true;status("Checking existing records and importing…");
    try{
      if(!window.FINOVA_DB?.importTransactions)throw new Error("Secure import unavailable. Refresh FINOVA and try again.");
      const result=await window.FINOVA_DB.importTransactions(previewRows);await window.FINOVA_DB.refreshAccountData();
      status("Import complete: "+result.imported+" added, "+result.duplicates+" possible duplicates skipped.");previewRows=[];$("upiPreviewCount").textContent="Import complete";
      document.dispatchEvent(new CustomEvent("finova:transaction-added"));
    }catch(error){status("Import failed: "+(error.message||"Please try again."));button.disabled=false;}
  });
})();
