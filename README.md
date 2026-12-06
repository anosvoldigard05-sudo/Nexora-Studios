# Nexora Studios — React website

A React + Vite website for Nexora Studios with a black-and-gold design, Supabase authentication, client portal, admin workspace and secure enquiry email notifications.

## What's included

- Responsive home, services and project-process pages
- Contact form that saves project enquiries in Supabase
- Supabase email/password registration, sign-in, saved sessions and password recovery
- Client portal for viewing account-linked enquiries and messaging the studio
- Admin workspace for viewing enquiries, updating project status and replying
- Row Level Security database policies
- Realtime message refresh
- Server-side enquiry email notifications through a Supabase Edge Function and Resend
- Central contact details in `src/contact.js`

## 1. Run the site in VS Code

Install Node.js LTS from https://nodejs.org/.

Open the Nexora Studios folder in VS Code. Choose **Terminal → New Terminal**, then run:

```bash
npm install
npm run dev
```

Open the local address Vite prints, usually `http://localhost:5173`.

## 2. Connect Supabase

1. Create a Supabase project.
2. Open its **SQL Editor**.
3. Run all of `supabase/schema.sql`.
4. Then run all of `supabase/notifications.sql`. This second script creates private email-delivery records and server-only rate-limit functions.
5. In Supabase **Project Settings → API**, copy the Project URL and the publishable/anon client key.
6. Copy `.env.example` to `.env.local` in the project root.
7. Set the two public client values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

8. Save the file, stop Vite with `Ctrl+C`, and restart with `npm run dev`.

Never put a Supabase service-role or secret key in `.env.local`, React code, GitHub or the public website.

## 3. Configure sign-up, sign-in and password recovery

In Supabase, open **Authentication → URL Configuration**.

- Set the Site URL to your deployed website address when you are ready to publish.
- Add `http://localhost:5173` to the allowed Redirect URLs while testing locally.
- Add your exact production domain to Redirect URLs after you deploy.
- Ensure the Email provider is enabled.

The app uses Supabase's browser session persistence. After someone signs in, Supabase saves the session in that browser and refreshes it when needed. Closing and reopening the site on the same browser normally keeps them signed in. They can also sign out and later sign in again using the same email and password. A different browser or device has its own session, so the visitor signs in there separately.

If email confirmation is enabled, a new user must confirm their email before the first sign-in. The sign-in page also includes a password-reset link. The visitor receives a recovery email, follows its link back to the site, then chooses a new password.

For reliable sign-in, use a valid email inbox and a strong password. Do not share account passwords.

## 4. Make your account the studio administrator

1. Create your own account through the site's Client login page.
2. Confirm your email if confirmation is enabled, then sign in once.
3. In Supabase **Authentication → Users**, copy your account UUID.
4. In **SQL Editor**, run this after replacing the placeholder:

```sql
update public.profiles
set role = 'admin'
where id = 'PASTE-YOUR-USER-UUID-HERE';
```

5. Sign out and sign in again. The Admin link should appear.

Only the studio owner should be an admin. Do not make client accounts administrators.

## 5. Configure automatic enquiry emails

The website saves each enquiry first. A Supabase Edge Function then asks Resend to send an email to the studio's primary Gmail address. The Resend key and Supabase server key stay on the server, never in React or browser environment variables.

Email delivery needs a Resend account and a sender domain verified with Resend. The recipient can be your Gmail inbox, but the sender address must use a domain you control and have verified with the provider. Supabase's email example also lists a Resend API key and verified domain as prerequisites: https://supabase.com/docs/guides/functions/examples/send-emails

After a domain has been verified, open Supabase **Edge Functions → Secrets** and add:

| Secret name | Value |
|---|---|
| `RESEND_API_KEY` | Your private Resend API key |
| `ENQUIRY_TO_EMAIL` | `prosperakachukwuejah@gmail.com` |
| `ENQUIRY_FROM_EMAIL` | A sender address on your verified domain, for example `Nexora Studios <enquiries@yourdomain.com>` |

Do not send your Resend API key or Supabase secret key in chat or put them in GitHub. Have a parent or guardian help with provider accounts and domain setup.

### Deploy the Edge Function

From the VS Code terminal, in the Nexora Studios project folder:

```bash
npm install supabase --save-dev
npx supabase login
npx supabase link --project-ref YOUR_SUPABASE_PROJECT_ID
npx supabase functions deploy send-enquiry-email
```

Replace the project ID placeholder with your Supabase project reference. The CLI login opens a browser for authorization. The Supabase CLI documentation describes the npm install, login, project linking and function deployment steps: https://supabase.com/docs/guides/local-development/cli/getting-started and https://supabase.com/docs/guides/functions/deploy

After deployment, send a test enquiry using an email address you can access. Confirm that the enquiry appears in Supabase's `enquiries` table and the notification arrives at the primary Gmail inbox. Check spam/junk if it does not appear. If the enquiry saves but email fails, the site will tell the visitor that the enquiry was saved and that the email alert was not confirmed.

The notification function records delivery status, avoids sending the same enquiry notification twice, and applies basic per-IP and per-email daily limits. This is not a substitute for a CAPTCHA or a managed anti-abuse service before a high-traffic public launch.

## 6. How enquiries and client messages work

- Anyone can send a project enquiry without creating an account.
- If the visitor is signed in while submitting the form, the enquiry is linked to that account automatically and appears in their Client portal.
- Guest enquiries are visible to the studio admin. They do not automatically appear in a later-created client account; the admin should verify the person's identity before linking a guest enquiry to an account.
- Clients can message the studio about account-linked enquiries.
- The admin can view enquiries, update their status and reply.
- Messages are stored in Supabase and refreshed using Realtime.

## 7. Contact details

Change public email addresses in one place: `src/contact.js`. The primary email is used for the site contact link and as the recipient configured in Supabase Edge Function Secrets.

A personal phone number is not published in the repository. Use a separate business contact number only after it has been approved by a parent or guardian.

## 8. Build and deploy the website

Test the production build:

```bash
npm run build
npm run preview
```

Vite writes production files into `dist/`. Deploy that folder to Netlify or Vercel, and set the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values in the hosting provider's environment settings.

Before accepting real client work, add a privacy notice, test client/admin permissions with separate accounts, review backups and usage limits, and enable additional spam protection. Do not collect card details in the site's contact form or chat.
