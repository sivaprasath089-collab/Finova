# FINOVA V5 — AI Finance Companion

Premium charcoal-and-gold personal finance prototype with:
- Expense category insights and budget planning
- A transparent, straight-line month-end expense estimate
- Savings suggestions based on recorded demo data
- Finance offers/card/bank-product comparison guidance (sample-only, not live offers)
- Secure AI chat through a Supabase Edge Function (OpenAI key stays server-side)

## Important status
The current browser dashboard still uses demo/local data. The AI chat becomes live only after you configure Supabase Auth, the Edge Function, and an OpenAI API key. No bank connection or live offers feed is included. Never commit secrets.

## 1. Create a Supabase project
Create a project at https://supabase.com/dashboard. In Authentication > Providers, enable Email. In Authentication settings, configure your site's URL and redirect URLs.

## 2. Configure the browser client
Copy `config.example.js` to `config.js` and fill in:
- Supabase Project URL
- Supabase publishable/anon key (safe for browser only when RLS is enabled)

The publishable/anon key is not a secret. Never put a service_role key or OpenAI key in browser files.

## 3. Add Supabase Auth to your app
The AI endpoint intentionally requires a valid Supabase user session. Before calling it, initialize the Supabase JS client with your project URL and publishable key, provide sign-up/sign-in UI, and make the signed-in session available as `window.finovaSupabase`. This repository's current prototype does not yet include the complete authentication screens.

Example client initialization (after loading the Supabase JS v2 CDN):
```js
window.finovaSupabase = supabase.createClient(
  window.FINOVA_CONFIG.supabaseUrl,
  window.FINOVA_CONFIG.supabaseAnonKey
);
```

## 4. Deploy the Edge Function
Install Supabase CLI, sign in, link your project, then from this repository root run:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
supabase functions deploy finova-ai
```
The function code is at `supabase/functions/finova-ai/index.ts`. Supabase supplies `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the function. Do not disable JWT verification.

## 5. Frontend call pattern
After the user signs in:
```js
const { data: { session } } = await window.finovaSupabase.auth.getSession();
const response = await fetch(
  window.FINOVA_CONFIG.supabaseUrl + "/functions/v1/finova-ai",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": window.FINOVA_CONFIG.supabaseAnonKey,
      "Authorization": "Bearer " + session.access_token
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "Help me plan my budget." }],
      context: { monthlyIncome: 30000, monthlyExpenses: 12000 }
    })
  }
);
const result = await response.json();
```

## 6. Run locally
Open `index.html` with VS Code Live Server. Without Supabase configuration, the assistant uses its clearly labelled demo responses. For Supabase-backed AI, deploy the function and complete the authentication/client wiring above.

## Safety and data quality
- Do not enter card numbers, CVV, PIN, OTP, or banking passwords.
- Sample offers and sample bank profiles are not real promotions or product recommendations.
- Add live bank/merchant data only from authorised, reliable sources and display retrieval timestamps and official terms.
- Before storing real personal finance data, implement Row Level Security policies on every user-owned table.
