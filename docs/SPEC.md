# ictl product specification

**ictl** ("I'll check that later") is a calm, personal read-it-later app. It combines **Instapaper's reader and highlights** with **Pinboard's archive and notes**.

This document is the v1 source of truth for Christian and coding agents. Build from the sections below. Implementation work is tracked in the linked GitHub issues.

## 1. Product vision

ictl is a private place to save articles, read them well, and keep what mattered.

- Saving a URL takes one action.
- Reading happens in a typeset in-app view, with the original page one click away.
- Highlights and a short personal note turn a finished article into something you can find later.
- The Archive is a scannable personal record: titles, notes, and highlights visible without opening each item.

The product stays small. v1 is three screens, two tables, and one core loop.

## 2. Core loop (v1)

1. **Save.** Paste a URL at the top of the Queue and press Enter.
2. **Extract.** The server fetches the page and extracts clean article content with Mozilla Readability plus HTML sanitization. Store title, author, site name, excerpt, word count, and auto-calculated reading time.
3. **Read.** Open the article at `/articles/[id]` in a distraction-free reader.
4. **Highlight.** Select text in the reader to save a highlight, with an optional short note. Highlights render inline in the article and appear with the article's notes.
5. **Archive.** Mark the article read/archived. Write a personal summary or note. Browse the Archive with notes and highlights inline, and search titles, notes, and highlights.

### Save and extract

- The only required input is a URL.
- Fetch and parse on the server. Suggested libraries: `@mozilla/readability` and `isomorphic-dompurify` (or equivalent DOMPurify).
- Persist:
  - `title`, `author`, `site_name`
  - sanitized `content_html`
  - `excerpt`
  - `word_count`
  - `reading_time_minutes`, derived from word count
- Reading time is calculated by the app. Use a single, documented words-per-minute constant (200 wpm is a reasonable default) and round up to at least 1 minute when there is body text.
- If extraction fails, still save the URL with a basic title (page title or the URL itself) and show a clear note in the reader that the body could not be parsed. The original URL remains available.
- Newly saved articles appear immediately in the Queue, with clear loading and error states.
- URL fetching must follow the SSRF and auth rules in [#10](https://github.com/Plsr/ictl/issues/10): authenticated session, `http`/`https` only, block private and link-local targets, and a fetch timeout.

### Reader

- Route: `/articles/[id]`.
- Typeset the stored article body: ~65ch measure, refined typography, generous line height.
- Style headings, paragraphs, blockquotes, lists, code, and images so the page is comfortable to read.
- Header shows title, author, site name, reading time, and a direct link to the original URL.
- Quick Archive / Unread toggle.
- Responsive on desktop and mobile.

### Highlights

- Selecting text in the reader opens a lightweight control to save a highlight.
- A highlight may include an optional short note.
- Saved highlights persist and re-render inline in the article on reload.
- Clicking an existing highlight lets the user view or edit its note, or remove the highlight.
- The article's highlights appear alongside the article note/summary.

### Archive, notes, and search

- Marking an article archived sets `status` to `archived` and records `read_at`.
- Moving it back to Unread sets `status` to `unread` and clears `read_at`.
- Every article can have a personal summary or note in `articles.notes`. The editor is available in the reader and from the Archive.
- The Archive lists archived articles with notes and highlights visible inline under each entry.
- Search covers article titles, notes, and highlight quotes/notes.

## 3. Views

v1 has three screens. Shared chrome is limited to auth and navigation between Queue and Archive.

### Queue (`Unread`) — `/`

- Top URL input bar. Paste a link, press Enter, done.
- Clean list of unread articles. Each row shows title, site/domain, reading time, and saved date.
- Opening a row goes to `/articles/[id]`.
- Empty state: a short prompt to paste the first URL.

### Reader — `/articles/[id]`

- Typeset article body.
- Inline text highlighting.
- Note/summary editor.
- Highlight list.
- Archive / Unread and Delete actions.
- Link to the original URL.
- If the body was not extracted, show the fallback note and the original link.

### Archive — `/archive`

- Pinboard-style scannable list of archived/read articles.
- Each entry shows title, site/domain, date, the personal note, and highlights inline.
- Search across titles, notes, and highlights.
- Opening a title goes to the reader. Notes remain editable from this view.

## 4. Data model

v1 uses two user-owned tables. They replace the current `resource` table.

Schema, migrations, and RLS are defined in [#14](https://github.com/Plsr/ictl/issues/14) and [#11](https://github.com/Plsr/ictl/issues/11). Every row is scoped to the signed-in user. RLS policies gate `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `auth.uid() = user_id`.

### `articles`

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `user_id` | FK to `auth.users(id)`, required |
| `url` | Original URL |
| `title` | Extracted or fallback title |
| `author` | Extracted author, nullable |
| `site_name` | Extracted site name, nullable |
| `content_html` | Sanitized readable HTML, nullable if extraction failed |
| `excerpt` | Short extracted summary, nullable |
| `word_count` | Integer, nullable if extraction failed |
| `reading_time_minutes` | Derived from `word_count`, nullable if extraction failed |
| `status` | `unread` or `archived` |
| `notes` | Personal summary/note, nullable |
| `created_at` | Save time |
| `read_at` | Set when archived, nullable |

Suggested constraints: unique `(user_id, url)` so the same URL is not saved twice for one user; index `(user_id, status, created_at)` for Queue and Archive lists.

### `highlights`

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `article_id` | FK to `articles(id)`, `ON DELETE CASCADE` |
| `user_id` | FK to `auth.users(id)`, required |
| `quote` | Selected text |
| `note` | Optional short note |
| Anchor/offset metadata | Enough to re-render the highlight inline after reload |
| `created_at` | Highlight time |

Store at least character offsets into the article's plain text, plus the quote for verification. Prefix/suffix context is useful if offsets need to be recovered. Keep the highlight model private to the owning user.

## 5. Out of scope for v1

Remove these from the current app as part of the v1 reshape:

- Manual resource `type` (`article` / `video`) and manual consume-time inputs. Reading time is derived from word count.
- Multi-step add modal with manual metadata entry (`CreateResourceForm`, `AddNewResourceButton`).
- Type/duration query-param filter UI (`?filterType=` and related list filters).
- Next.js/Supabase starter-kit leftovers (tutorial steps, starter logos, starter metadata, `canInitSupabaseClient`).

Non-goals for v1:

- Social or sharing features
- Complex folder hierarchies
- Browser extensions and mobile apps (possible after v1)
- Tags, deferred to post-v1 ([#6](https://github.com/Plsr/ictl/issues/6))

Keep existing auth: login, callback, and session refresh.

## 6. Build roadmap

Work in this order unless a later issue is unblocked and independent.

| Issue | Work |
| --- | --- |
| [#13](https://github.com/Plsr/ictl/issues/13) | Remove unwanted features and starter-kit leftovers |
| [#14](https://github.com/Plsr/ictl/issues/14) | Create v1 data model (`articles` and `highlights` tables) |
| [#15](https://github.com/Plsr/ictl/issues/15) | One-input article saving with Readability extraction |
| [#16](https://github.com/Plsr/ictl/issues/16) | Build Instapaper-style in-app reader view (`/articles/[id]`) |
| [#17](https://github.com/Plsr/ictl/issues/17) | Add in-reader text highlighting with optional notes |
| [#18](https://github.com/Plsr/ictl/issues/18) | Build Pinboard-style archive with inline notes, highlights, and search |

Foundations and hardening, tracked separately:

| Issue | Work |
| --- | --- |
| [#10](https://github.com/Plsr/ictl/issues/10) | App-layer security: user scoping, server validation, fetch/SSRF protections |
| [#11](https://github.com/Plsr/ictl/issues/11) | Supabase migrations and RLS in Git |
| [#12](https://github.com/Plsr/ictl/issues/12) | GitHub Actions CI for typecheck, lint, and build |

[#14](https://github.com/Plsr/ictl/issues/14) pairs with [#11](https://github.com/Plsr/ictl/issues/11). [#15](https://github.com/Plsr/ictl/issues/15) depends on the URL/SSRF protections in [#10](https://github.com/Plsr/ictl/issues/10).

## 7. Implementation notes

- Stack: Next.js App Router, React, Tailwind CSS, Supabase Auth and Postgres.
- All reads and writes are for the signed-in user. Server actions and pages verify the session and scope queries by `user_id`.
- Validate mutations on the server.
- Sanitize extracted HTML before storage and before render.
- After schema changes, regenerate `types/supabase.ts` from the database.
- Keep `typecheck`, `lint`, and `build` passing.

When a detail in an issue and this spec disagree, follow this spec and update the issue.
