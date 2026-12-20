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
| title | text | nullable, at most 200 characters (check constraint) |
| content | text | not null, 0–20,000 characters (check constraint, ~3,000 words) |
| word_count | integer | **generated column**, computed by Postgres from `content` on every write; nobody can set it. Rule below |
| content_version | integer | not null, default 1. Incremented by trigger **only when `content` really changes** (ignoring extra whitespace). Protected by column privileges |
| checked_version | integer | nullable. **Version of `content` that the last check read**, set only by the check RPC. null = never checked. Check constraint: `checked_version is null or checked_version <= content_version` |
| checked_at | timestamptz | nullable. **Time of the last check**, set only by the check RPC (for display, e.g. "checked 2 h ago"). null = never checked |
| is_stale | boolean | **generated column**: `checked_version is not null and content_version > checked_version`. `false` when never checked; the browser never compares timestamps |
| created_at | timestamptz | default now() |
| updated_at | timestamptz | "last edited": bumped by trigger using `clock_timestamp()` **only when `content` really changes** (not by identical saves, not by the check, not by extra spaces or line breaks, not by title changes; see "What counts as a change") |

No `status` column. The state comes straight from the database columns (never from comparing timestamps in JavaScript, which truncates microseconds to milliseconds and turns `null` into 1970):
| State | Rule | Screen |
|---|---|---|
| Never checked | `checked_version` is null (`is_stale` is `false`) | No underlines |
| Fresh | `checked_version` is not null and `is_stale` is `false` | Show underlines |
| Stale | `is_stale` is `true` (`content_version > checked_version`) | Keep the underlines still found in the text (see below), "Text changed, check again" |

**Underlines after an edit (decided):** they stay until the next check. Every time the entry is shown (and while typing), the browser looks for each correction's `context` sentence in the current text (§4):
- sentence still there → its underline stays, on the right letters, because positions are recomputed
- sentence changed (e.g. `le maison` fixed to `la maison`, or any other word in that sentence edited) → that underline disappears

*Known limit:* a correction can depend on a **different** sentence. In `J'ai acheté une voiture. Je l'ai lavé.`, "lavé → lavée" depends on "une voiture". If the learner changes that to "un vélo", the underline on "lavé" stays (its sentence didn't change) but the advice is now out of date. It's on the right word, but the AI saw the old text. The "Text changed, check again" note covers this.

**How edits are detected (decided):** one `before update` trigger on `entries` (`handle_entry_edit`) compares the new `content` with the old one (ignoring extra whitespace, see below):
- `content` changed → `updated_at := clock_timestamp()` and `content_version := old.content_version + 1`
- nothing changed (identical save, only extra whitespace, or a title-only change including `""` vs `null`) → `updated_at` and `content_version` stay as they were
- the check RPC sets only `checked_at` and `checked_version` → `updated_at` and `content_version` stay as they were

It replaces `moddatetime` for `entries`, which would bump `updated_at` on every update. It lives in the database, so every save path (Save button, autosave, a direct API call) follows the rule. The `corrections` rows are **not** deleted by an edit: they stay until the next check replaces them.

- *Why integer versions + `is_stale` instead of comparing timestamps:* `clock_timestamp()` fixes Postgres's frozen transaction clock (`now()`) so `updated_at` advances even inside a single transaction or SQL test. Still, timestamps alone can tie within the same microsecond, drift under clock jumps, or lose precision in JavaScript (`Date` only has milliseconds, and `new Date(null)` is 1970). Comparing `content_version > checked_version` in a generated `is_stale` column removes all clock issues and also fixes the edit-during-a-check race.
- *Rejected:* setting `checked_at` to null on every edit. It works, but loses the time of the last check.
- **UI:** **Save** is disabled until the first real change (see below) and again once saved. The button is for the user; the trigger is what protects autosave, retries and direct API calls.
- *Must hold (test once the trigger exists):*
  1. Save, then check → fresh (`is_stale` is `false`, `checked_version = content_version`).
  2. Change one word and save → stale (`is_stale` is `true`, `updated_at` advances even in the same transaction, `content_version` increments).
  3. Save the identical text again (e.g. autosave) → `updated_at` and `content_version` don't move, stays fresh.
  4. Change only the title (including `null` ↔ `""`) → `updated_at` and `content_version` don't move, stays fresh (and renaming doesn't reorder the entry list).
  5. Add only extra spaces or line breaks (including `U+00A0`, `U+202F`, `U+2009`) and save → `updated_at` and `content_version` don't move, stays fresh.
  6. Edit while a check is running (check RPC writes the older `content_version` it read) → `is_stale` is `true`.

**What counts as a change (decided):**
| Edit, starting from `Je suis allé.` | Counts? |
|---|---|
| A space at the start: ` Je suis allé.` | No |
| Spaces at the end: `Je suis allé.  ` | No |
| A doubled space: `Je suis  allé.` | No |
| Type a character, then delete it | No (the text is back to the saved one) |
| Remove the space between two words: `Je suisallé.` | **Yes** |
| Any added, removed or changed letter or punctuation | **Yes** |
| A line break (Enter) between words or at the start/end: `Je suis` ↵ `allé.` | No |
| A line break inside a word: `al` ↵ `lé` | **Yes** (it splits a word, the way removing a space joins two) |

**The rule:** two versions of the text are the same if they match after turning every run of whitespace into one space and trimming both ends. Whitespace = spaces, tabs, line breaks and the three French spaces (`U+00A0` no-break, `U+202F` narrow no-break, `U+2009` thin — the same list as the word count). It applies to **content** only; title changes never count as a content edit (and avoid `""` vs `null` false positives). Side effect: renaming an entry does not move it to the top of the `updated_at desc` list.

- **Applies in both places, with one rule:** the **Save** button stays disabled, and the trigger leaves `updated_at` alone. Like the word count, the SQL and the browser version must match, and a test keeps them in step.
- **Database: built.** `handle_entry_edit` compares the two versions this way.
- **Browser: not written yet.** The Save button needs a helper with the same rule, next to `countWords()` in `src/features/entries/`.
- *Why ignoring extra spaces is safe:* underline positions are recomputed from the current text every time the entry is shown, and matching already turns repeated whitespace into one space (§4). Extra spaces can't move an underline onto the wrong letters. If positions were stored, this rule would break them.

**Two limits, two places (decided):**
| Limit | Protects | Enforced in |
|---|---|---|
| Save: content 0–20,000 characters, title ≤ 200 | Storage (no 50 MB entries through the API) | Database check constraints |
| Check: 30–1000 words | AI cost and useful feedback | `check-entry` edge function (+ button disabled under 30) |

The minimum for **saving is 0**: a draft of any length must save, or autosave would throw away the first sentences.

**Word count lives in two places, with one rule (decided):**
- **Browser:** a live count under the editor, updated as you type (the database only sees text after a save).
- **Database:** `word_count`, the **official** count. The check limit is enforced against this one, never against a number the browser sends.
- **The rule, for both:** split on spaces, tabs, newlines and the three French spaces (`U+00A0` no-break, `U+202F` narrow no-break, `U+2009` thin), keep only pieces that contain at least one letter or digit (so standalone punctuation like `!`, `?`, `:`, `;`, `«`, `»`, `—`, `…` does not count as a word), and count what's left. Both character lists are written out explicitly — not `\s`, `\p{L}`, or `[[:alnum:]]` — because `\s` differs between JavaScript and Postgres, Postgres regexes do not support `\p{L}`, and `[[:alnum:]]` depends on server locale.
  - Whitespace: `[ \t\n\r\f\v\u00a0\u202f\u2009]`
  - Letter or digit: `[0-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]` (ASCII + Latin-1 letters + Latin Extended-A, covering French accents and `œ`/`Œ`/`Ÿ`; excludes `×` and `÷`)
  - In SQL (`regexp_count`, Postgres 15+, immutable):
    `regexp_count(content, '[^ \t\n\r\f\v\u00a0\u202f\u20090-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]*[0-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f][^ \t\n\r\f\v\u00a0\u202f\u2009]*')`
  - Browser version: `countWords()` in `src/features/entries/wordCount.ts` (not TipTap's built-in counter).
- **Keeping them in step:** a test feeds the same tricky texts to both (trailing newline, tabs, empty text, French spaces including thin space `U+2009`, standalone punctuation and guillemets as in `« Bonjour ! »`, accented letters and ligatures, numbers, elisions like `l'homme`) and checks the numbers match.
  - Browser: [src/features/entries/wordCount.test.ts](src/features/entries/wordCount.test.ts)
  - Database: [supabase/tests/word_count_test.sql](supabase/tests/word_count_test.sql) (run in the Supabase SQL Editor or local Postgres)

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
| context | text | not null. The sentence around `original_text`, as the AI returned it. Used to find the right spot in the text (§4). No positions are stored |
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
- Triggers: create profile on signup; `moddatetime` for `profiles.updated_at`; `handle_entry_edit` for `entries` (see entries above)

## 4. AI contract

### Request
The `check-entry` edge function:
1. Verifies the user's JWT and that they own the entry
2. **Rechecks 30–1000 words** using `entries.word_count` from the database (never trust the disabled button or a count sent by the browser)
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

**No character positions from the AI** (models count characters badly), **and none stored (decided)**. The AI returns `original_text` plus `context`, the sentence around it, and both are stored. Matching runs in two places, with the same code:
- **Browser, every time the entry is shown:** find `context` in the current text, then `original_text` inside it, and draw the underline there. Positions are recomputed each time, never saved.
- **Edge function, once per check:** run the same matching to drop items that aren't found (see Validation) and to put corrections in text order (needed for the free plan's first 5).

*Why recompute instead of storing positions:* stored positions only fit the exact text they were computed from. One leading space shifts every letter, so stored positions would underline the wrong letters. Recomputing finds the phrase wherever it sits now. Cost: `context` must be stored, and the matching code runs in both the browser and the edge function (how they share it: §6).

### Matching: normalize French text first
Before comparing the AI's text with the entry, normalize **both** strings the same way:
- Curly apostrophes `’` and straight `'` → one form
- Non-breaking / narrow spaces (French puts them before `! ? : ;` and inside `« »`) → a normal space
- Repeated whitespace → a single space

The positions the browser draws must still point into the **original** entry text (the one on screen), so keep a map from normalized positions back to original positions. Without this step, corrections silently fail to underline for real users.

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
  → edge function: auth → read content + content_version → word limit → Claude → validate (normalize + drop items not found in the text)
  → RPC: replace corrections + set checked_version (the version read above) + checked_at (one transaction)
  → browser: read is_stale + find each correction in the current text → draw underlines
        ├── zero corrections → "Parfait !"
        └── error/timeout → error message, entry is NOT lost
```

## 6. Open questions (grouped by what they block)

**Story 1 (entries)**
- **Decided:** Story 1 builds the TipTap editor with **both** a **Save entry** button and **autosave** (this replaces the earlier "1a Save only, 1b autosave replaces the button" split). Autosave saves **5 seconds after typing stops** while the **Autosave** switch is on (on by default, per editor). Save entry saves right away. Both send only real changes (§3 "What counts as a change").
- **Decided:** the editor saves **plain text**: one TipTap paragraph per line, no bold or italic. `content` stays plain text, so the word count, the trigger and the matching keep working unchanged.
- Proposed for autosave, **confirm before the autosave timing is built**:
  - while typing without a 5-second pause, also save every 30 seconds, so a long burst is never unsaved for long
  - leaving the editor inside the app saves first; closing the tab with unsaved changes shows the browser's "Leave site?" warning (a page can't reliably finish a save while it closes)
  - status text: "Unsaved changes" → "Saving…" → "Saved just now", or "Couldn't save" (the next keystroke or Save retries)
- Built, easy to change: a **new entry is stored on its first save** (`/entries/new` becomes `/entries/:id`), so abandoned blank entries never reach the list.
- **Decided:** editor library is **TipTap**. Underlines are **decorations**, not a saved mark: built from the entry's `corrections` rows every time the entry is shown (and while typing) by matching each correction's `context` sentence in the current text — positions are recomputed, never stored (§4). The `corrections` table is the only source of truth. When an edit makes the check stale, underlines whose `context` sentence is unchanged stay and edited sentences lose their underline, with a "Text changed, check again" note (§3, `Design/DESIGN.md` §8).

**Blocks Story 2 (check)**
- **Decided:** matching runs in the browser every time the entry is shown (positions recomputed, never stored), and once in the edge function to validate (§4). Still open: how the browser (Vite) and the edge function (Deno) share one matching module, so the two can't drift apart
- AI contract tested on ~10 real sample entries in the Claude Console (eval set in `samples/`)
- Anthropic monthly spend limit set **before the first API call**
- **Edit during a check (decided):** solved by `content_version` and `checked_version` (§3). The edge function reads `content_version` before calling Claude; the RPC writes that version to `checked_version`. If the user saved a real edit in the meantime, `content_version` is higher, so the generated `is_stale` column immediately reports `true`. Needs a test once Story 2's RPC exists
- **Title edits and staleness (decided):** only real `content` changes move `updated_at` and `content_version`. Title changes (including `""` vs `null`) never make a check stale, and renaming does not move the entry to the top of the `updated_at desc` list
- **When Check my writing re-enables after a check:** proposed "more than 5 words added since the last check", to save AI cost. Problem: fixing mistakes (le → la) adds no words, so the learner couldn't recheck their fixes. Alternatives: any real change re-enables it, with a per-user daily check limit enforced in the edge function. Whatever is chosen must also be enforced in `check-entry`, not only by the button
- Check word limit per plan: idea is `free` up to 1000 words, `pro` higher. Pro still needs a ceiling (unbounded = unbounded AI cost); the 20,000-character save cap (~3,000 words) is one option. Not decided; v1 currently uses 1000 for everyone

**Blocks Story 3 (pop-ups)**
- **Decided: corrections open in a pop-up**, not in a side panel: hover on desktop, tap on phone, and reachable from the keyboard. The pop-up shows the category label, original → suggestion, explanation and **Save to vocab**. **No right-hand panel in v1 (decided):** showing each correction in the text, in a panel and on a page was redundant. The editor sheet is full width; a panel returns only with the Assistant (after v1). See `Design/DESIGN.md` §3-4.
- **Decided: one saved list.** Saving a correction puts it in **vocab**; there is no separate starred-corrections list and no all-entries Corrections page in v1. Saving arbitrary words stays out of v1 (§1).
- **Decided:** the check messages (word-limit hint, "Reading your entry…", "Parfait !", error card, legend counts, free-plan footnote) live in a **status strip under the editor**, inside the sheet (see `Design/DESIGN.md` §4).
- Where the Assistant lives on phone is decided when the Assistant is built (after v1).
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
