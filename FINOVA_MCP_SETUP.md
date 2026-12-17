# FINOVA MCP Server

A remote MCP server for ChatGPT, hosted as a Supabase Edge Function.

## Security

- Supabase Auth is the OAuth 2.1 authorization server.
- MCP uses OAuth authorization code + PKCE.
- \`withOAuthProtectedResource()\` publishes MCP OAuth metadata and challenges.
- \`withSupabase({ auth: "user" })\` validates every bearer token and gives tools a user-scoped Supabase client.
- Existing RLS policies scope all reads and writes to the authenticated user's own rows.
- The MCP server never uses the service-role key.
- Mutating tools require \`confirm: true\`; configure ChatGPT to ask before every write action.

## Tools

Identity and analytics: \`get_my_profile\`, \`get_financial_overview\`, \`list_transactions\`.

Transactions: \`add_transaction\`, \`update_transaction\`, \`delete_transaction\`.

Budgets: \`list_budgets\`, \`create_budget\`, \`update_budget\`, \`delete_budget\`.

Savings goals: \`list_savings_goals\`, \`create_savings_goal\`, \`update_savings_goal\`, \`delete_savings_goal\`.

## Deployment prerequisites

1. Node.js 20+ and Supabase CLI 2.117.0+.
2. Enable OAuth 2.1 server in Supabase Dashboard → Authentication → OAuth Server.
3. Enable dynamic client registration if ChatGPT uses DCR; require user approval and review registered clients.
4. Use an asymmetric JWT signing key (ES256 or RS256). Check existing integrations before rotating a production signing key.
5. Host \`oauth/consent/index.html\` on the FINOVA website's HTTPS origin.
6. Set Auth Site URL to that HTTPS origin and authorization path to \`/oauth/consent\`.
7. Keep \`verify_jwt = false\` for this function only. The gateway must allow unauthenticated OAuth discovery; \`withSupabase({ auth: "user" })\` then validates protected MCP requests.
8. Test OAuth, user isolation, reads, writes, and grant revocation before connecting real accounts.

## Deploy from PowerShell

\`\`\`powershell
npm install -g supabase
supabase login
supabase link --project-ref kofsvbivhxwqgojnprqf
supabase functions deploy finova-mcp
\`\`\`

MCP endpoint:

\`\`\`
https://kofsvbivhxwqgojnprqf.supabase.co/functions/v1/finova-mcp
\`\`\`

## Dashboard settings

- Authentication → OAuth Server: enable OAuth 2.1.
- Authorization path: \`/oauth/consent\`.
- Enable dynamic client registration only if needed by ChatGPT; require user approval.
- Authentication → URL Configuration: Site URL must be the HTTPS origin hosting the consent page.
- JWT Signing Keys: use ES256 or RS256; review other integrations before changing signing keys.
- Keep RLS enabled on \`transactions\`, \`budgets\`, and \`savings_goals\`.


## GitHub Pages hosting for this repository

This repository is a project site, so the expected Pages origin includes the repository path:

- Pages site base URL: `https://sivaprasath089-collab.github.io/Finova`
- Consent page URL: `https://sivaprasath089-collab.github.io/Finova/oauth/consent/`
- Supabase Auth Site URL: `https://sivaprasath089-collab.github.io/Finova`
- Supabase OAuth Authorization Path: `/oauth/consent/`

After this PR is reviewed and merged, open GitHub repository Settings → Pages. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/(root)`, then Save. GitHub Pages publishes the repository's static site publicly; the consent page loads the existing root `config.js`, which contains only the Supabase project URL and publishable key. Do not put service-role keys, OAuth client secrets, JWT signing secrets, or user data in this repository.

Wait for the Pages deployment to finish, then open the consent URL above and verify it loads over HTTPS before configuring Supabase Auth. The URL above is the expected project-site URL; it is not live until Pages is enabled and the deployment succeeds.

## ChatGPT

In ChatGPT web, open Settings → Connectors (or Plugins in the current UI) → Add custom MCP server. Enter the MCP endpoint, choose OAuth, and complete FINOVA sign-in and consent. Keep approval required for write tools.

GitHub changes do not deploy the function or enable OAuth dashboard settings. Never share passwords, access tokens, JWT secrets, or service-role keys in chat.
