# ictl

**ictl** ("I'll check that later") is a calm read-it-later app.

Product direction lives in [`docs/SPEC.md`](docs/SPEC.md).

## Local development

1. Copy `.env.example` to `.env.local` and fill in values from your Supabase project:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

2. Install dependencies and start the app:

   ```bash
   npm install
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000).

## Database

Schema and Row Level Security policies live in [`supabase/migrations`](supabase/migrations). The live project is `ictl-v2`.

Regenerate TypeScript types after a schema change:

```bash
npx supabase gen types typescript --project-id lstujvlcosqlsjcgfuzk --schema public > types/supabase.ts
```

Domain aliases for generated rows live in [`types/database.ts`](types/database.ts).
