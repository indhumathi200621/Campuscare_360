# CampusCare 360

The existing React/Vite frontend connects directly to Supabase for Authentication, PostgreSQL data (through Supabase Data API), and Storage. The separate `backend/` Express/PostgreSQL server is not used by the Vite app.

## 1. Configure the Vite app

Copy the environment template:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Set:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Use the project URL and **publishable** key from Supabase Project Settings → API Keys. Never put a `service_role` or secret key in frontend code or a `VITE_` variable. `.env.local` is ignored by git.

## 2. Create the database tables and security policies

In the Supabase Dashboard, open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the profiles, posts, comments, messages, and announcements tables; the signup profile trigger; Row Level Security policies; and the public `post-images` Storage bucket. Rerun the schema after updating the app so the profile trigger saves the selected `student` or `staff` role.

The SQL is safe to run again after an interrupted setup. Review it before applying it to an existing project. It does not erase existing data.

## 3. Create and promote an administrator

In Supabase Dashboard → **Authentication → Users**, add the administrator account and confirm it. The database trigger creates a `student` profile by default unless signup metadata selects `staff`; public signup cannot assign the `admin` role.

Then in SQL Editor, promote that exact account:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = (
  SELECT id FROM auth.users
  WHERE email = 'the-admin-email@example.com'
);
```

Change the email to the account you created. Do not share its password or access tokens. The login page can create student and staff accounts automatically; admin accounts must be created and promoted separately as described above.

## 4. Start and test

From the project root:

```powershell
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). Restart the Vite process after changing `.env.local` so the variables are loaded.

Admin post photos upload to Supabase Storage. Database Row Level Security—not hidden UI controls—enforces roles and published-post visibility.

## Notes

- This app uses `@supabase/supabase-js`. `@supabase/ssr` is intended for server-rendered frameworks such as Next.js and is not required for this Vite SPA.
- Login uses Supabase Auth email/password. Student and staff sign-ins create an account when credentials do not match an existing account; the SQL trigger creates the matching profile. Admin sign-in never creates an account and requires an existing profile assigned the `admin` role.
- If login says the profile is missing, run the schema SQL and check that the auth account has a matching `public.profiles` row.
- `backend/` contains the separate Express/PostgreSQL API from the earlier architecture. Its local `.env`, JWT secret, and PostgreSQL role are not used by the Supabase-connected frontend.
