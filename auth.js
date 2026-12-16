/* FINOVA authentication + Supabase data layer. Browser keys must be publishable/anon only. */
(() => {
  const config=window.FINOVA_CONFIG||{}, client=window.finovaSupabase;
  const gate=document.getElementById("authGate"), app=document.querySelector(".app-shell");
  const form=document.getElementById("authForm"), modeLabel=document.getElementById("authModeLabel");
  const submit=document.getElementById("authSubmit"), toggle=document.getElementById("authToggle"), forgot=document.getElementById("forgotPassword");
  const status=document.getElementById("authStatus"), password2=document.getElementById("authPasswordConfirm"), confirmField=document.getElementById("confirmField");
  let mode="signin";
  let recoveryMode=false;
  let registrationInProgress=false;
  const say=(message,error=false)=>{status.textContent=message;status.dataset.error=error?"true":"false";};
  const notify=(message,error=false)=>{
    const toast=document.getElementById("toast");
    if(!toast)return;
    toast.textContent=message;
    toast.dataset.error=error?"true":"false";
    toast.classList.add("show");
    clearTimeout(notify.timer);
    notify.timer=setTimeout(()=>toast.classList.remove("show"),4500);
  };
  const setMode=next=>{mode=next;recoveryMode=false;modeLabel.textContent=mode==="signin"?"Welcome back":mode==="signup"?"Create your FINOVA account":"Reset your password";submit.textContent=mode==="signin"?"Sign in":mode==="signup"?"Create account":"Update password";toggle.hidden=mode==="reset";forgot.hidden=mode!=="signin";confirmField.hidden=mode!=="signup"&&mode!=="reset";password2.required=mode==="signup"||mode==="reset";document.getElementById("authPassword").autocomplete=mode==="reset"?"new-password":"current-password";say("");};
  toggle.addEventListener("click",()=>setMode(mode==="signin"?"signup":"signin"));
  forgot.addEventListener("click",async()=>{
    const email=document.getElementById("authEmail").value.trim();
    if(!email){say("Enter your account email address first.",true);document.getElementById("authEmail").focus();return;}
    forgot.disabled=true;
    try{
      const redirectTo=window.location.origin+window.location.pathname;
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
      if(error)throw error;
      say("Password reset link sent. Check your email inbox and spam folder.");
      notify("Password reset email sent.");
    }catch(error){say(error.message||"Could not send the reset email.",true);}
    finally{forgot.disabled=false;}
  });
  if(!client){
    say("Connect Supabase first: check config.js and the project URL / publishable key.",true);
  }
  const showGate=()=>{gate.hidden=false;app.hidden=true;};
  const showApp=async user=>{
    gate.hidden=true;app.hidden=false;
    const label=document.querySelector(".side-user strong");if(label)label.textContent=user.email||"FINOVA member";const pill=document.querySelector(".demo-pill");if(pill)pill.textContent="PRIVATE ACCOUNT";
    const welcome=document.querySelector(".top-profile strong");if(welcome)welcome.textContent="Welcome back";
    await loadUserData(user.id);
  };
  async function loadUserData(userId){
    if(!window.FINOVA_APP)return;
    try{
      const [tx,budgets,goals]=await Promise.all([
        client.from("transactions").select("*").eq("user_id",userId).order("occurred_at",{ascending:false}).limit(500),
        client.from("budgets").select("*").eq("user_id",userId),
        client.from("savings_goals").select("*").eq("user_id",userId).order("created_at",{ascending:false}).limit(1)
      ]);
      for(const result of [tx,budgets,goals])if(result.error)throw result.error;
      const transactions=tx.data.map(t=>({id:t.id,name:t.description,category:t.category,type:t.type,amount:Number(t.amount),date:new Date(t.occurred_at).toLocaleDateString("en-IN"),icon:t.type==="income"?"↙":"•"}));
      const income=transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
      const expense=transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
      const goal=goals.data[0];
      const next={balance:income-expense,income,expense,transactions,
        budgets:budgets.data.map(b=>({name:b.category,spent:transactions.filter(t=>t.type==="expense"&&t.category===b.category).reduce((sum,t)=>sum+t.amount,0),limit:Number(b.monthly_limit)})),
        goal:goal?{name:goal.name,saved:Number(goal.saved_amount),target:Number(goal.target_amount)}:{name:"First savings goal",saved:0,target:0}};
      window.FINOVA_APP.setData(next);
      say("");
    }catch(error){console.error("FINOVA database load:",error);say("Signed in, but database setup is incomplete. Run supabase/schema.sql in Supabase SQL Editor. "+(error.message||""),true);}
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!client){say("Supabase is not initialized. Verify config.js.",true);return;}
    const email=document.getElementById("authEmail").value.trim();
    const password=document.getElementById("authPassword").value;
    submit.disabled=true;
    try{
      if(mode==="reset"){
        if(password!==password2.value)throw new Error("Passwords do not match.");
        const {error}=await client.auth.updateUser({password});if(error)throw error;
        recoveryMode=false;setMode("signin");form.reset();say("Password updated successfully. Please sign in with your new password.");notify("Password updated successfully.");
      }else if(mode==="signup"){
        if(password!==password2.value)throw new Error("Passwords do not match.");
        registrationInProgress=true;
        const {data,error}=await client.auth.signUp({email,password});
        if(error)throw error;
        // A successful signup may emit SIGNED_IN before this handler finishes.
        // Suppress that event so the dashboard cannot replace the login screen.
        if(data.session) await client.auth.signOut();
        setMode("signin");
        showGate();
        const successMessage=data.session
          ?"Account created successfully! Please sign in with your new account."
          :"Account created successfully! Please check your email for the confirmation link, then sign in.";
        say(successMessage);
        notify(successMessage);
        registrationInProgress=false;
      }else{
        const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
        await showApp(data.user);
      }
    }catch(error){
      registrationInProgress=false;
      const message=error.message||"Authentication failed.";
      say(message,true);
      notify(message,true);
    }
    finally{submit.disabled=false;}
  });
  document.getElementById("signOutButton").addEventListener("click",async()=>{
    const {error}=await client.auth.signOut();if(error){say(error.message,true);return;}showGate();setMode("signin");
  });
  window.FINOVA_DB={
    async saveBudget(budget){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!user)throw new Error("Please sign in first.");
      const {data:row,error}=await client.from("budgets").upsert(
        {user_id:user.id,category:budget.category,monthly_limit:Number(budget.limit)},
        {onConflict:"user_id,category"}
      ).select("category,monthly_limit").single();
      if(error)throw error;
      const transactions=window.FINOVA_APP?.getData().transactions||[];
      return {name:row.category,limit:Number(row.monthly_limit),spent:transactions.filter(t=>t.type==="expense"&&t.category===row.category).reduce((sum,t)=>sum+Number(t.amount||0),0)};
    },
    async insertTransaction(t){
      const {data:{user}}=await client.auth.getUser();if(!user)throw new Error("Please sign in first.");
      const {error}=await client.from("transactions").insert({user_id:user.id,description:t.name,category:t.category,type:t.type,amount:t.amount,occurred_at:new Date().toISOString()});
      if(error)throw error;
    }
  };
  document.addEventListener("finova:transaction-created",async e=>{
    try{await window.FINOVA_DB.insertTransaction(e.detail);say("");}
    catch(error){console.error(error);say("Could not save transaction to the database: "+error.message,true);const toast=document.getElementById("toast");if(toast){toast.textContent="Database save failed: "+error.message;toast.classList.add("show");}}
  });
  (async()=>{
    if(!client){showGate();return;}
    const {data:{session}}=await client.auth.getSession();
    const recoveryLink=new URLSearchParams(window.location.hash.replace(/^#/,"")).get("type")==="recovery";
    if(recoveryLink&&session?.user){setMode("reset");showGate();say("Choose a new password for your FINOVA account.");}
    else if(session?.user)await showApp(session.user);else showGate();
    client.auth.onAuthStateChange((event,session)=>{
      // Ignore auth events caused by signup/signout while we deliberately return
      // the user to the login form and display the registration result.
      if(registrationInProgress)return;
      if(event==="PASSWORD_RECOVERY"){recoveryMode=true;setMode("reset");showGate();say("Choose a new password for your FINOVA account.");return;}
      if(session?.user){if(event!=="SIGNED_OUT")showApp(session.user);}
      else showGate();
    });
  })();
  setMode("signin");
})();