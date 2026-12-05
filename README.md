# Nexora Studios — React website

A React + Vite website starter for Nexora Studios, using a black-and-gold visual style.

## Included

- Responsive agency landing page
- Services and process pages
- Project enquiry form
- Supabase email/password account registration and login
- Client portal for viewing enquiries and sending messages
- Admin dashboard for viewing enquiries, updating status and replying
- Supabase Row Level Security policies and database schema
- Real-time message refresh using Supabase Realtime

## 1. Install and run locally

Install Node.js LTS from https://nodejs.org/ first.

Open this folder in VS Code, then open Terminal > New Terminal and run:

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually http://localhost:5173.

## 2. Connect Supabase

1. Create a project at https://supabase.com/.
2. In the project dashboard, open SQL Editor.
3. Open `supabase/schema.sql` in VS Code, copy all its contents and run it in the Supabase SQL Editor.
4. In Supabase, open Project Settings > API (or API Keys).
5. Copy the Project URL and the `anon` / publishable client key.
6. Copy `.env.example` to a new file named `.env.local`.
7. Put your values in `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

8. Stop the Vite server with Ctrl+C and restart it with `npm run dev`.

Never put the Supabase `service_role` or secret key in `.env.local`, React code, GitHub or a public website.

## 3. Create your admin account

1. Run the site and open Client login.
2. Create an account using your own email address.
3. Confirm the email if Supabase email confirmation is enabled.
4. In Supabase Dashboard > Authentication > Users, copy the UUID for your account.
5. In SQL Editor, run this command after replacing the placeholder:

```sql
update public.profiles
set role = 'admin'
where id = 'PASTE-YOUR-USER-UUID-HERE';
```

6. Sign out and sign in again so the app reloads your profile role. You should now see the Admin link.

Do not make client accounts admins. Keep your admin login private.

## 4. Client enquiry and messaging flow

- A visitor can submit the contact form. With Supabase connected, the enquiry is stored in the database.
- A client creates an account and signs in to the Client portal.
- For a client portal enquiry to appear, the enquiry must have that client's `client_id`. The current public contact form intentionally accepts enquiries without requiring an account. For account-linked conversations, the admin can create/link a project after confirming the client's identity; this starter does not automatically link anonymous enquiries to accounts.
- The admin can view all enquiries, change their status and reply.
- Messages are stored in `messages` and refreshed through Supabase Realtime subscriptions.

## 5. Important production improvements before accepting real client work

This is a functional starter, not a finished commercial operations platform. Before public launch:
- Replace `hello@nexorastudios.example` with an email address you control.
- Add a privacy notice and terms that explain what client information you collect.
- Configure Supabase Auth email confirmation and sensible password/security settings.
- Test database permissions with separate client accounts and an admin account.
- Add spam protection / rate limiting to the public enquiry form.
- Set up backups and review Supabase usage limits.
- Use a domain you control and HTTPS hosting.
- Do not collect payment-card details in chat or forms. Use a reputable payment provider with appropriate adult assistance and legal/account requirements.
- Never share passwords, private keys, or Supabase service-role secrets.

## 6. Build for deployment

```bash
npm run build
```

The production website is generated in `dist/`. Deploy that folder to a static host such as Netlify or Vercel, and add the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values to the host's environment variables.

For Netlify, the build command is `npm run build` and the publish directory is `dist`.
