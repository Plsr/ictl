# ictl

**ictl** ("I'll check that later") is a personal read-it-later app. Save a link, read a clean copy, and keep what mattered.

Live app: [https://ictl.vercel.app](https://ictl.vercel.app)

## What it is

ictl combines Instapaper-style reading with Pinboard-style personal archiving.

- **Read.** A calm, typeset reader with Paper and Evening themes, reading progress, and auto-resume. Select a passage to save a highlight, with an optional note.
- **Keep.** Personal notes and summaries, `#tag` organization and filtering, search, and Markdown export.
- **Save.** Paste a URL in the Queue, confirm a save on `/save`, drag the browser bookmarklet, or share a link to the installed PWA through the Web Share Target.

## Tech stack

- Next.js (App Router), React, TypeScript, and Tailwind CSS
- Supabase Auth and Postgres with Row Level Security
- Mozilla Readability for article extraction, and sanitize-html for the stored copy
- Node.js test runner (`npm test`)

## Local development

You need Node.js and a Supabase project.

1. Copy `.env.example` to `.env.local` and fill in values from the Supabase project API settings:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

2. Enable GitHub as an Auth provider in the Supabase project. Create a GitHub OAuth App whose callback URL is `https://<project-ref>.supabase.co/auth/v1/callback`, then paste the client ID and secret into Authentication → Providers → GitHub. Add `http://localhost:3000/auth/callback` and your production `/auth/callback` URL to the Auth redirect allow list.

3. Apply the SQL files in [`supabase/migrations/`](supabase/migrations/) to that project, in filename order. With the Supabase CLI linked to the project:

   ```bash
   npx supabase db push
   ```

   You can also run each file in the Supabase SQL editor.

4. Install dependencies and start the app:

   ```bash
   npm install
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000). Sign in with GitHub from `/login`.

Useful checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deployment

Production runs on Vercel (Hobby / free tier) with Supabase (Free tier). Keep both services on those free plans.

Product direction is in [`docs/SPEC.md`](docs/SPEC.md). Contributor and merge rules are in [`AGENTS.md`](AGENTS.md).
