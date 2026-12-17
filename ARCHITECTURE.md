# Plumette — Architecture

## 1. Version 1 scope

A **private** French journal with an AI writing checker.

**v0: Walking skeleton (before any user story)**
Set up the repo (Vite + React + TS, ESLint, Prettier, Vitest), create the Supabase project, get sign up / sign in working, and **deploy to Vercel**. Every feature after this ships in small deploys, so when something breaks we know which change broke it.

Order: scaffold → deploy the **empty** app to Vercel → Supabase staging project + `profiles` migration → auth → deploy again. Deploying before auth means a broken deploy can only be the build or the Vercel config.

v0 known gotchas (handle these, don't rediscover them):
- **Auth redirect URLs:** in Supabase → Auth → URL Configuration, set the Site URL to the Vercel staging URL and add `http://localhost:5173/**` and the Vercel preview pattern to the redirect URLs. Otherwise confirmation and reset emails link to the wrong place.
- **Email limits:** Supabase's built-in email has a very low hourly limit and only reliably delivers to project team members. Fine for staging with one user; custom SMTP (e.g. Resend) is required before anyone else signs up. **Decision: email confirmation stays ON in staging** so the real signup flow (confirm email → redirect back to the app) is tested from day one.
- **SPA routing on Vercel:** add `vercel.json` with a rewrite of all paths to `/index.html`, or refreshing a deep link (e.g. `/entries/123`) returns 404.
- **Profile trigger:** the `on auth.users insert` function must be `security definer` with `set search_path = ''` and fully qualified names (`public.profiles`). If it fails, signup fails with the vague "Database error saving new user".
- **Timezone at signup:** send it with `supabase.auth.signUp({ email, password, options: { data: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } } })`; the trigger reads `new.raw_user_meta_data->>'timezone'`.
- **Free projects pause** after ~7 days without activity. An unused staging project will be asleep; restore it from the dashboard.
- **Node version:** Node 22 LTS. `.nvmrc` sets it locally (fnm). Vercel does **not** read `.nvmrc`; it uses `engines.node` in `package.json`. Keep the two in step.

v0 is done when: the staging URL loads, I can sign up on my phone, confirm my email and land back in the app, sign in, sign out, my `profiles` row exists with my timezone, and updating `plan` through the API is rejected.

**User stories (one feature branch each)**
1. As a learner, I want to write and save journal entries so I can practice daily.
2. As a learner, I want to check my entry so I can see where my mistakes are.
3. As a learner, I want to open an underlined mistake so I can see the correction and its category.
4. As a learner, I want to save corrections to my vocab bank so I can review them later.

**In v1**
- Auth: email + password sign up, sign in, sign out, password reset
- Profile: display name, timezone (auto-set from the browser at signup)
- Delete account: confirmation step, then all data cascades away
- Entries: create, edit, autosave, list, view, delete. All private.
- Check Writing: on demand, 30–1000 words, colour-coded underlines, pop-up with correction
- Vocab: save a correction once (duplicates show "Already saved"), view as a list
- UI in English
- Plans: `free` (explanations on the first 5 corrections per check) and `pro` (all explanations). In v1, `plan` is set by hand in Supabase. No payments yet.

**Out of v1 (later versions)**
Streaks, public feed, live as-you-type checking, vocab quiz, phrase helper, CEFR scoring, "Apply fix", saving arbitrary words from entries to vocab, French explanations setting, paid tier (see §7).

## 2. System overview

```
Browser (React)
   │  supabase-js (JWT on every request)
   ▼
Supabase
   ├── Auth ──────────── issues JWT
   ├── PostgREST ─────── tables → REST API, RLS enforced in Postgres
   └── Edge Functions
         ├── check-entry ──► Claude API (key stored as a secret)
         └── delete-account (uses service-role key)
```

The frontend is untrusted. Privacy is enforced by **Row Level Security**, not the UI.

### Environments
```
local     npm run dev ─────────────┐
preview   Vercel, every PR ────────┼──► Supabase "plumette-staging"
staging   Vercel, main branch ─────┘
local DB  Supabase CLI + Docker (optional now, needed to test edge functions from Story 2)
prod      later: a NEW Supabase project + custom domain, built from the same migrations
```
- The schema lives **only** in `supabase/migrations/` (in git). Never change the schema by clicking in the dashboard: prod is rebuilt by replaying these files, so anything not in a migration is lost.
- Workflow: `supabase migration new <name>` → write SQL → review → `supabase db push` to staging.
- Staging data is mine and can be exported with SQL. It is not migrated to prod automatically.
- Env vars: the frontend gets only `VITE_SUPABASE_URL` and the anon/publishable key (set in `.env.local` and in Vercel). The service-role key and `ANTHROPIC_API_KEY` exist only as Supabase secrets.

## 3. Data model

```
auth.users
   │ 1:1 (on delete cascade)
   ▼
profiles ───────────────┐
   │ 1:many             │ 1:many
   ▼                    ▼
entries                vocab
   │ 1:many             ▲
   ▼                    │ source_correction_id (on delete set null)
corrections ────────────┘
```

### profiles
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | references auth.users.id **on delete cascade** |
| display_name | text | |
| timezone | text | set from browser at signup; kept for future streaks |
| plan | text | check: `free` \| `pro`, default `free`. Users can't update it: protected by **column privileges**, not RLS (see Security) |
| created_at | timestamptz | default now() |
| updated_at | timestamptz | kept current by trigger |

Created automatically by a **trigger on auth.users insert**.

### entries
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | default gen_random_uuid() |
| user_id | uuid | references profiles.id on delete cascade |
| title | text | nullable |
| content | text | not null |
| word_count | integer | for the entry list; split on whitespace |
| checked_at | timestamptz | nullable. Set after a check; **cleared by any save (Save button or autosave) that changes content** |
| created_at | timestamptz | default now() |
| updated_at | timestamptz | kept current by trigger |

No `status` column: `checked_at` set = corrections match the text (show underlines); null = show "Text changed, check again". Any edit clears all underlines.

### corrections
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| entry_id | uuid | references entries.id on delete cascade |
| user_id | uuid | references profiles.id on delete cascade (kept for simpler RLS and future stats) |
| category | text | check: `grammar` \| `spelling` \| `phrasing` |
| subtype | text | check: fixed list (see §4) |
| original_text | text | not null |
| suggested_text | text | not null |
| explanation | text | nullable, one sentence, English |
| start_offset | integer | computed by our code, not the AI |
| end_offset | integer | computed by our code, not the AI |
| created_at | timestamptz | |

Re-checking replaces all corrections for an entry **in one transaction** (Postgres function called via RPC).

### vocab
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid | references profiles.id on delete cascade |
| source_entry_id | uuid | references entries.id on delete set null |
| source_correction_id | uuid | references corrections.id on delete set null |
| original_text | text | copied from correction |
| suggested_text | text | copied from correction |
| category | text | copied |
| subtype | text | copied |
| created_at | timestamptz | |

Unique `(user_id, original_text, suggested_text)` blocks double saves. Vocab copies its data so it survives re-checks. Only corrections can be saved in v1.

### Security, indexes, triggers
- RLS on **every** table, scoped to `auth.uid() = user_id` (or `= id` for profiles). Each table only gets the operations it needs:

| Table | Users can | Why |
|---|---|---|
| profiles | select, update own row | Created by the signup trigger, deleted by cascade. Update limited to some columns (below) |
| entries | select, insert, update, delete own rows | Users own their writing |
| corrections | **select only** | Only `check-entry` writes them (through the RPC). Otherwise users could insert fake corrections or add back explanations the free plan hides |
| vocab | select, insert, delete own rows | Save and remove. No update needed in v1 |

- **RLS limits rows, not columns.** An update policy on profiles lets a user change *any* column of their own row, including `plan`. Column privileges close that gap (Supabase grants everything to `authenticated` by default, so revoke first):
  ```sql
  revoke insert, update on public.profiles from authenticated;
  grant update (display_name, timezone) on public.profiles to authenticated;
  ```
  Only the service role (edge functions, later the Stripe webhook) can change `plan`. Any new profile column is **not** user-editable until it's added to that grant.
- Testable criteria: a user cannot read or change another user's rows, cannot set their own `plan`, and cannot insert corrections, even by calling the API directly.
- Indexes: `entries(user_id, updated_at desc)`, `corrections(entry_id)`, `vocab(user_id)`
- Triggers: create profile on signup; `moddatetime` for `updated_at`

## 4. AI contract

### Request
The `check-entry` edge function:
1. Verifies the user's JWT and that they own the entry
2. **Rechecks 30–1000 words** (never trust the disabled button)
3. Calls Claude with structured output / tool use so the response must be valid JSON

### Prompt rules
- Act as a French teacher for learners
- Flag only real errors and clearly unnatural phrasing, not style preferences
- Use only the allowed categories and subtypes
- English text → category `phrasing`, subtype `english_text`, suggestion = French translation
- Mark the **smallest** wrong span, not whole sentences
- Two errors in one phrase = two separate corrections
- **Ignore typography:** apostrophe style (`'` vs `’`) and spacing around punctuation (`!`, `?`, `:`, `;`, `« »`) are **never** errors
- Explanation: one short sentence, in English
- No errors → empty list

### Subtypes (fixed list)
| Category | Underline | Subtypes |
|---|---|---|
| grammar | red | gender, conjugation, agreement, preposition, article, tense, word_order |
| spelling | blue | accent, typo |
| phrasing | yellow | unnatural, english_text |

Gender is a **grammar** subtype and is named in the pop-up.

### Response shape
```json
{
  "corrections": [
    {
      "original_text": "le maison",
      "context": "J'ai visité le maison de ma tante",
      "suggested_text": "la maison",
      "category": "grammar",
      "subtype": "gender",
      "explanation": "Maison is feminine, so it takes la."
    }
  ]
}
```

**No character offsets from the AI** (models count characters badly). Our code finds `context` in the entry, then `original_text` inside it, and stores `start_offset`/`end_offset`. `context` is not stored.

### Matching: normalize French text first
Before comparing the AI's text with the entry, normalize **both** strings the same way:
- Curly apostrophes `’` and straight `'` → one form
- Non-breaking / narrow spaces (French puts them before `! ? : ;` and inside `« »`) → a normal space
- Repeated whitespace → a single space

Offsets must still point into the **original** entry text, so keep a map from normalized positions back to original positions. Without this step, corrections silently fail to underline for real users.

### Overlapping spans
Two errors can share text (rule: they're separate corrections). If a click or hover lands where two underlines overlap, the pop-up lists both.

### Validation (server)
Skip, don't crash on, any item that:
- has an unknown category/subtype
- has text that isn't found in the entry
- **is typography-only:** `original_text` and `suggested_text` are identical after normalization (safety net in case the model flags apostrophes or spacing anyway)

### Explanations by plan
| Plan | Explanations |
|---|---|
| free | only the first 5 corrections (in text order) per check |
| pro | all corrections |

Enforced **in the edge function, before saving**: for free users, `explanation` is set to null on every correction after the 5th. It must never reach the database, because RLS lets users read their own corrections through the API, so anything stored is visible to them.

## 5. Check flow

```
Click "Check Writing" (enabled at 30+ words)
  → button disabled + spinner
  → edge function: auth → word limit → Claude → validate → normalize + compute offsets
  → RPC: replace corrections + set checked_at (one transaction)
  → render underlines
        ├── zero corrections → "Parfait !"
        └── error/timeout → error message, entry is NOT lost
```

## 6. Open questions (grouped by what they block)

**Story 1 (entries)**
- **Decided:** Story 1 ships in two parts. **1a:** TipTap editor (straight away, no plain-textarea step) + **Save button** (no autosave). **1b (next session):** autosave replaces the button.
- Still open for 1b: debounce length (~1.5s after typing stops?), create the entry row on "New entry" or on first keystroke, how to flush unsaved text when the tab closes, and the "Saving… / Saved / Couldn't save" indicator
- **Decided:** editor library is **TipTap**. Underlines are **decorations**, not a saved mark: built from the entry's `corrections` rows (each with its text position) whenever the entry opens, and removed when an edit makes the check stale. The `corrections` table is the only source of truth (see `Design/DESIGN.md` §8).

**Blocks Story 2 (check)**
- Where matching runs: in the `check-entry` edge function (offsets saved straight to the DB) or in React (plain text search)
- AI contract tested on ~10 real sample entries in the Claude Console (eval set in `samples/`)
- Anthropic monthly spend limit set **before the first API call**

**Blocks Story 3 (pop-ups)**
- **Decided: corrections open in a pop-up**, not in a side panel: hover on desktop, tap on phone, and reachable from the keyboard. The pop-up shows the category label, original → suggestion, explanation and **Save to vocab**. The right-hand panel holds only the Assistant (placeholder in v1), collapsed by default; collapsing it widens the editor. See `Design/DESIGN.md` §3-4.
- **Decided: one saved list.** Saving a correction puts it in **vocab**; there is no separate starred-corrections list and no all-entries Corrections page in v1. Saving arbitrary words stays out of v1 (§1).
- **Decided:** the check messages (word-limit hint, "Reading your entry…", "Parfait !", error card, legend counts, free-plan footnote) live in a **status strip under the editor**, inside the sheet (see `Design/DESIGN.md` §4).
- Still open: where the collapsed Assistant lives on phone.
- **Decided: underline accessibility.** One 2px solid underline in the category colour (5px offset), and every correction card carries a text label (Grammar / Spelling / Phrasing), so colour is never the only signal. Phrasing uses amber `#B45309` instead of yellow to pass contrast. See `Design/DESIGN.md` §2 and §7.

**Blocks other users signing up**
- Per-user daily check limit, custom SMTP, short privacy note, delete account working
- Name/domain check for "Plumette" before buying a domain

**UI and styling**
- **Decided:** design tokens are **in scope now**. The mood board is done: `Design/DESIGN.md` and `Design/Plumette UI design.pdf`. Tokens go in an `@theme` block in `src/index.css` (Tailwind v4, installed in v0). Further UI components (shadcn/ui, Lucide) are added one at a time, when a story first needs them.

## 7. Later: payments (not v1)
- Stripe checkout and webhooks set `profiles.plan` automatically instead of by hand.
- Possible pro extras: example sentences with each explanation.
- Gating always stays **in the edge function**, never by hiding things in the UI.
