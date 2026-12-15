# Connect your Android family tracker

The integration is prepared locally; it is not deployed or connected yet. These steps use a new Supabase project dedicated to this app. Keep your existing private backup before starting.

## 1. Open the prepared project on your Mac

In Terminal:

```sh
cd "/Users/chanduprasad/Documents/Codex/2026-12-15/there-is-trade-related-data-in/mounika-tracker"
npm ci
npm test
```

This is a separate clone of your GitHub repository containing the new cloud integration. Do not clone over it. Your original app folder also has a copy of the updated app files.

## 2. Create Supabase

1. Open https://supabase.com/dashboard and sign in.
2. Create a project named `mounika-tracker`. Choose an India region if available, select the plan you want, and save the database password in your password manager.
3. Wait for the database to be ready.
4. From the project's Connect dialog / API settings, copy the **Project URL** and **publishable key** (or legacy `anon` key). Copy the **project reference ID** from project settings or the dashboard URL.
5. Edit `cloud-config.js` in this folder:

```js
window.FAMILY_CLOUD_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  publishableKey: 'YOUR_PUBLISHABLE_KEY',
  appUrl: 'https://chanduprasad007.github.io/mounika-tracker/'
};
```

These two client values are public by design. Never put a secret key, service-role key, database password or private push key in this file or GitHub.

## 3. Configure email sign-in

In Supabase Authentication:

- Enable the Email provider and new-user sign-up.
- Under URL Configuration, set **Site URL** to `https://chanduprasad007.github.io/mounika-tracker/`.
- Add that exact URL to **Redirect URLs** too. If you use a custom domain later, configure its URL explicitly.
- Keep the standard magic-link email template containing `{{ .ConfirmationURL }}`.
- Configure **custom SMTP** using your chosen email provider, its verified sender and SMTP credentials. Enter those credentials in Supabase, never in the app.

Supabase's default sender only delivers to project team email addresses. It is for testing, so it will not support normal family sign-in without custom SMTP. Do not grant Mouni project administrator access just to receive email.

Reference: https://supabase.com/docs/guides/auth/auth-smtp

## 4. Apply the private database setup

In the same Terminal folder:

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --dry-run
npx supabase db push
```

Enter the database password when prompted. Confirm the target is your new project. The migrations create private family tables, membership rules, one-use invitations, version checks, realtime updates and the scheduled notification job. The job makes no requests until its Vault settings are added below.

Do not disable Row Level Security. Do not place clinical records in public tables or GitHub files. Existing records are uploaded only after you choose the first-upload button in the app.

## 5. Create and deploy Android push notifications

Generate keys once:

```sh
node scripts/create-push-secrets.cjs
npx supabase secrets set --env-file .env.push
npx supabase functions deploy family-push --no-verify-jwt
```

This creates an ignored, private `.env.push` file with the VAPID key pair and a random scheduler secret. Keep this file secure; keep the same keys when updating the app. The function validates signed-in users itself, and checks a separate secret for scheduler calls. `--no-verify-jwt` allows the scheduler to reach that explicit authentication logic; it does not allow anonymous record access.

Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the hosted function. Never copy its service-role key into the browser.

In Supabase **Vault**, create two secrets:

| Secret name | Value |
|---|---|
| `family_project_url` | `https://YOUR_PROJECT_REF.supabase.co` (no trailing slash) |
| `family_cron_secret` | The value of `FAMILY_CRON_SECRET` in your local `.env.push` |

If using SQL Editor instead of the Vault UI, replace the placeholders and run once:

```sql
select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'family_project_url');
select vault.create_secret('PASTE_FAMILY_CRON_SECRET_HERE', 'family_cron_secret');
```

Keep these in Supabase only; never commit the SQL containing the real secret. Do not create duplicate named Vault secrets. To change an existing secret, edit it in Vault.

In Supabase Cron, check that `vedansh-family-reminders` is active. It runs every minute and sends due reminders within a 30-minute window, using India time. Successfully sent events are deduplicated per phone. Delivery is best effort, not an exact alarm; an interrupted send may rarely duplicate. No vaccination or medication status is changed by notification delivery.

Reference: https://supabase.com/docs/guides/functions/secrets and https://supabase.com/docs/guides/functions/schedule-functions

## 6. Publish the prepared app on GitHub Pages

Run the tests after your config edit, then review and push:

```sh
npm test
git status --short
git diff --stat
git add .
git diff --cached --stat
git commit -m "Add private family sync and Android reminder setup"
git push origin HEAD
```

Check staged files before committing: `.env.push`, `node_modules`, passwords and private care-record backups must NOT appear. `.gitignore` already excludes them. Authenticate to GitHub if prompted. If your default branch has changed since this clone, update/review the branch before pushing; never force-push over other work.

On GitHub, open the repository's **Settings → Pages**. Keep the existing publishing branch/folder (normally the default branch and `/root`). Wait for the Pages build under Actions to succeed, then open the HTTPS site and reload. New service-worker assets use version 49. If the old screen remains, close/reopen the app or refresh the Chrome tab. Do not clear site storage before exporting your existing records.

## 7. Connect Chandu, then Mouni

On your Android phone with the latest existing records:

1. Open the published HTTPS app in Chrome → **Records** → **One family, one care record**.
2. Export a private backup before the first upload.
3. Enter your email, request a sign-in link, and open the link on this same phone/browser.
4. Select **Create our family record**.
5. Select **Share this phone’s existing records** once. Wait for the shared status to show up to date.
6. Select **Create Mouni’s invite** and share the code privately. It works once and expires after seven days.

On Mouni's Android:

1. Open the same website in Chrome and sign in with her own email.
2. Choose **Joining an existing family?**, enter your invite code, and join.
3. Do NOT create a second family or upload this phone's defaults. Her phone loads your shared records.

Records created on localhost or a `file://` page live in different browser storage. If those are your latest records, export their private backup and import it into the HTTPS app **before** the initial upload. After joining a family, importing records is a shared edit.

## 8. Enable and check each phone

On each phone, under **Records → Reminders on this Android**:

1. Enter a phone name and tap **Enable notifications**.
2. Accept Chrome's notification permission.
3. Tap **Send a test** and check the Android notification panel. Test messages go to that signed-in user's subscribed phones.
4. Save your shared reminder plan. Vitamin reminders stay disabled until you enter and confirm the current prescribed product and dose. Choose the outdoor routine time yourself; no direct-sun treatment is prescribed by the app.
5. Optionally use Chrome's **Install app / Add to Home screen**. Both Androids keep the same smooth visual animations; iOS hardware is unnecessary.
6. Close the app and verify the next configured reminder arrives. If not, check Chrome/site notifications, Do Not Disturb, battery/background settings, function logs and Cron runs.

To verify sync, save a harmless journey memory on one phone and check the other. Mark a vaccine administered only when it was actually administered; enter the real date and details. An offline update uploads when that phone next opens the app with connectivity. If both phones edit the same record, choose which version to keep in the conflict panel.

Only private database records sync. Exported files, original scan/report attachments, theme, phone permission and installation do not sync. Sign-out leaves an offline copy on that phone. No future doctor check-up date has been invented.

## Current validation

Local checks cover the scheduling engine, row-level merging, notification windows, completed-dose exclusion and PostgreSQL access rules. The hosted migration, SMTP delivery, Edge Function, scheduler and two physical Android phones still require the setup and live checks above.
