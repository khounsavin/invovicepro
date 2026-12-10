# Invoice Pro

React, TypeScript and Vite workspace for invoices, quotations, customers and products. Cloud mode uses Supabase Auth and PostgreSQL so the same account and workspace work across browsers and devices.

## Cloud setup

1. Use Supabase project `ehxyuohdlcpeoulabjhs`: [project dashboard](https://supabase.com/dashboard/project/ehxyuohdlcpeoulabjhs). Its API URL is `https://ehxyuohdlcpeoulabjhs.supabase.co`.
2. Run `supabase/migrations/202612100001_shared_workspace.sql` in that project's SQL Editor. It creates the workspace table, owner-only read policy, authenticator enforcement and atomic save function. Anonymous reads and writes are denied.
3. In **Authentication > Users**, create the administrator account using your email address and a password you choose. The app has no public registration screen. For this private workspace, disable new user signups in the project's Auth settings after provisioning the administrator.
4. In **Authentication > URL Configuration**, set the production Site URL and allow these password-reset redirect URLs:
   - `https://YOUR-APP.vercel.app/reset-password`
   - `http://localhost:3000/reset-password` if testing locally
   Add your custom domain separately when using one. Configure the project's email delivery before relying on email password recovery.
5. Copy `.env.example` to `.env.local` and replace the URL and publishable key with the project's public connection values. Only a publishable key (or legacy anon key) belongs in this file. Never put a service-role key, secret key or database password in a browser environment variable.
6. Set the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` values in Vercel, then redeploy. Environment values are included at build time.

The database uses one workspace per authenticated user ID. Sign in with the **same email account** in each browser to see the same data. Different accounts cannot see one another's records. This does not create team memberships or multiple users sharing a workspace.

## Move existing records

Before switching, export a JSON backup from the browser where your current records live: **Settings > Backups > Download JSON**.

The first cloud sign-in offers three options:

- **Import This Browser's Data**: copies existing local records, settings, logo, product categories and archive to the account. It requires the previous local password and local authenticator code when configured.
- **Import an exported JSON backup**: choose your saved backup file.
- **Start with an Empty Workspace**: initializes a new blank workspace.

The migration does not delete or alter the old browser records. It can only initialize an account with no existing cloud workspace; it cannot silently overwrite a workspace initialized in another browser. Afterward, **Settings > Backups** continues to export and restore cloud records. Restore replaces the corresponding collections after confirmation.

Local passwords, local recovery codes and local authenticator secrets are not migrated. Use the cloud account password, email password reset, and authenticator setup under **Settings > Security**.

## Saving and synchronization

Cloud changes are grouped and saved atomically. List/dashboard pages check for remote changes about every 3 seconds and refresh when you return to the tab or navigate. Editors, open forms and Settings show a cloud-update notice instead of discarding unsaved work; save any edits and use **Load Latest Data** to refresh them.

Every save includes its previously loaded revision. If another browser already updated the workspace, the stale save is rejected. Download the pending backup and reload the latest data before reconciling those edits. Network failures show **Retry Save**; the browser keeps an account-specific pending snapshot for recovery. Signing out waits for pending saves. Download backups regularly, especially before changing deployment URLs or devices.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open http://localhost:3000/dashboard. With Supabase values configured, this uses cloud mode. Without them, only the local development server retains the previous browser-only mode, so existing records can still be exported. A production build with no cloud configuration displays a connection-required screen and never creates a browser-local administrator account.

```sh
npm run lint
npm run test:auth
npm run test:cloud
npm run build
npm run preview
```

`test:auth` covers legacy local recovery; `test:cloud` covers atomic saving, retries, conflict protection and pending changes.

## Deploy to Vercel

Import this Git repository into Vercel and select the folder containing `package.json` as the Root Directory. The committed configuration selects Vite, Node.js 24, `npm ci`, `npm run build` and the `dist` output directory. Add the two Supabase environment values before deploying.

The SPA rewrite serves `index.html` for direct links such as `/settings`, `/invoices/INV-1001`, `/quotations/QUO-1001` and `/reset-password`. See [Vercel SPA routing](https://vercel.com/docs/project-configuration/vercel-json#rewrites).

Private files in `.recovery/`, `private-imports/` and `src/cadsolution-import.json` remain excluded. The optional recovery seed is used only by the local development server and is never included in a production build.

## Security and integrations

Supabase verifies cloud identities and stores credentials. PostgreSQL enforces account ownership and requires an AAL2 session when the account has a verified authenticator. The public connection key does not grant anonymous access to workspace data. The app's local session flag is ignored in cloud mode.

Cloud password recovery sends a reset link to the account email. Authenticator verification is still required when enabled. Existing local recovery codes apply only to local development accounts.

Telegram credentials entered in Settings are stored with the protected workspace. Do not configure bot tokens or private API keys as `VITE_*` variables; these would be exposed in public JavaScript.

## Production workflow

Pushes to `main` automatically deploy to the linked Vercel project, `invovicepro`.
Vercel runs `npm ci` followed by `npm run check` (TypeScript, auth recovery tests,
cloud sync tests, and the production build). A failed check prevents publication.
Other branches receive preview deployments through the Git integration.
GitHub Actions runs the same checks on pull requests and pushes to `main`.
No Vercel token is stored in this repository or required by the workflow.

Use `npm run check` before pushing. Production exports load PDF and spreadsheet
libraries only when needed. Local validation artifacts, private recovery files,
and environment files are excluded from Git and deployment uploads.

Workspace deletion is not implemented; the previous simulated deletion control
has been removed. Export backups from Settings before making data changes.
