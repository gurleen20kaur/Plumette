# Plumette: DESIGN.md

Handoff for Claude Code. Plumette is a French journaling app for learners: write in French, run **Check writing**, get colour-coded corrections.

**Source of truth.** `Plumette UI design.pdf` (in this `Design/` folder, one board per screen/state) wins for anything visual (spacing, copy, layout); this file gives the exact tokens a picture can't. `CLAUDE.md` wins for behaviour and correction categories. If they disagree, stop and ask Gurleen. Build from the drafts; do not restyle.

**Stack.** React + TypeScript + Vite + Supabase, TipTap editor, Tailwind, shadcn/Radix, Lucide icons. The project uses **Tailwind v4**, which has no `tailwind.config`: implement the tokens below in an `@theme` block in `src/index.css`. Each `@theme` variable becomes both a CSS variable and a utility class (see §8). Keep simple features simple, change only what each task names.

---

## 1. Vibe

Cozy, tactile, literary. A paper notebook on a desk: crumpled-paper background on every view, a cream "sheet" with stacked-page edges, coloured index tabs down the left, hard-offset button shadows like pressed keys.

## 2. Tokens

### Colour

| Token | Value | Use |
|---|---|---|
| desk | `#FFF3DE` × texture | page background (multiply blend) |
| sheet | `#FCF8EF` (95% opacity `rgba(252,248,239,.95)`) | main surface |
| surface-raised | `#FFFDF8` | inputs, secondary buttons, modals |
| panel | `rgba(247,239,223,.92)` / `#F7EFDF` | Assistant panel |
| ink | `#2A1F17` | text, borders |
| muted | `#5A4A3A` (small text), `#6B5A4A` (dates) | secondary text |
| primary (oxblood) | `#7B2D26`, hard shadow `#4F1B17` | primary buttons, wordmark, "Parfait !" |
| destructive | `#8A1C1C`, shadow `#4F0F0F` | delete buttons |
| switch-on | `#3F6B45` | toggles |
| disabled bg | `#E6DCC8` | disabled buttons |
| segmented track | `#EADFCB` | tab switcher background |
| input disabled | `#EFE4CE`-ish tan, read-only email field | read-only fields |

**Tab colours (sidebar):** Entries `#EFE4CE`, Corrections `#E9B7A5`, Vocab `#BFCFAE`, Profile `#EDD28A`, Settings `#C3CFDA`, Assistant (soon) `#D8D0C2` with dashed border. The active tab takes the sheet colour.

**Correction colours (from CLAUDE.md semantics, not negotiable):**

| Category | Underline / dot | Tint | CLAUDE.md meaning |
|---|---|---|---|
| Grammar | `#A52A2A` | `#FCE8E6` | grammar (red). Gender is a Grammar subtype |
| Spelling | `#2F6DB5` | `#E0E7FF` | accent, typo (blue) |
| Phrasing | `#B45309` | `#FEF3C7` | unnatural, English text (yellow family, rendered amber because true yellow fails contrast) |

Subtypes shown in the correction pop-up (full list in `ARCHITECTURE.md` §4): Gender, Conjugation, Agreement, Preposition, Article, Tense, Word order (Grammar); Accent, Typo (Spelling); Unnatural, English text (Phrasing).

### Typography (Google Fonts)

- **Lora** (400, 500, 400 italic): headings, journal text, French in correction pop-ups, "Parfait !".
- **DM Sans** (400, 500, 700): all UI. (Chosen by us; Gurleen only specified Lora. Confirm if she wants another.)
- **Journal text:** `font-size:1.125rem` (18px), `line-height:1.75` (31.5px), `max-width:65ch`.
- Page title (h1) Lora 500 28px; modal title Lora 500 24px; card title Lora 500 20px; labels 12px/700/uppercase/0.08em tracking; body UI 14-15px; helper text 12.5-13.5px.

### Shape, shadow, spacing

- Spacing scale 4/8px. Sheet padding `34px 48px 28px`.
- Buttons: height 44px, radius 10px, 15px/700. Primary: oxblood bg, `#FFF8EE` text, border 1.5px oxblood, `box-shadow:0 3px 0 #4F1B17`. Secondary: `#FFFDF8` bg, 1.5px ink border, `0 3px 0 rgba(42,31,23,.28)`. Destructive: same as primary in `#8A1C1C`.
- **Disabled button:** bg `#E6DCC8`, text `#5A4A3A`, 1.5px border `rgba(42,31,23,.3)`, no shadow, `cursor:not-allowed`.
- Sheet radius `3px 18px 18px 3px`; stacked-page shadow: `4px 4px 0 #F3EBDA, 4px 4px 0 1px rgba(42,31,23,.16), 8px 8px 0 #EBE1CC, 8px 8px 0 1px rgba(42,31,23,.12), 0 18px 30px rgba(60,40,20,.14)`.
- Assistant panel radius 16px, border `1px rgba(42,31,23,.22)`. Cards and the correction pop-up radius 12px, bg `rgba(255,253,248,.55)`, border `1px rgba(42,31,23,.2)`.
- Accent keys: 40px, radius 8px, bg `#FFFDF8`, 1px border, `0 2px 0` shadow, Lora 18px. 9-column grid, gap 6px. Keys: `à â æ ç é è ê ë î ï ô œ ù û ü ÿ « »`.
- Switch: 48×30, knob 22, on = `#3F6B45`, 1.5px border.
- Filter chips: pill, selected = ink bg with cream text.
- Ruled lines behind journal text: `repeating-linear-gradient(to bottom, transparent 0, transparent 30.5px, rgba(107,79,50,.13) 30.5px, rgba(107,79,50,.13) 31.5px)`.

### Paper texture

A crumpled-paper photo downloaded from the web: **seamless/tileable**, grayscale (or desaturate it), about 1024px, JPEG, with a licence that allows use in an app (e.g. CC0). It lives at `public/Paper-crumble.jpg` (served as `/Paper-crumble.jpg`) and is applied to `body` in `src/index.css`:

```css
.paper {
  /* grayscale photo (texturelabs.org) multiplied by a solid beige */
  background-color: #f0dfc0;
  background-image: url('/Paper-crumble.jpg');
  background-blend-mode: multiply;
  background-size: cover; /* not seamless: one copy, no tiling */
  background-attachment: fixed;
}
```

Apply to the app root on every view (including auth).

## 3. Layout and navigation

**Desktop (≥ 1024px).** Page = texture background, top header (Plumette wordmark with a quill icon on the left, avatar + display name linking to Profile on the right), then a row: **vertical tab sidebar on the left** + content.

- Tabs are real links with vertical text: Entries, Vocab, Profile, Settings, Assistant · soon (disabled, dashed border). The **Corrections** tab is not in v1 (see below).
- Active tab: sheet colour, 61px wide, overlaps the sheet edge; inactive 52px wide, own colour, slight offset shadow.
- Editor page: the sheet (journal) **fills the width**. **No right-hand panel in v1 (decided).** Showing each correction in the text, in a side panel and on a Corrections page was redundant, so corrections live only in the pop-up. The panel (360-400px) comes back only when the Assistant is built (after v1), and holds only the Assistant.
- **Corrections are read in a pop-up** on the underline itself (see Editor, §4).

**Phone (390 × 844).** Vertical tabs **stay on the left**, narrower (32-38px wide). Tapping an underline opens the correction pop-up. Accent keys become a horizontal scroll row. Save entry / Check writing sit side by side. Tablet falls between: keep the sidebar left. Where the Assistant panel lives on phone and tablet is decided when the Assistant is built.

**Decided: one place for saved corrections.** There is no separate "starred corrections" list and no all-entries Corrections page in v1. Saving a correction from the pop-up puts it in **Vocab**, which is the learner's saved list (vocab copies its data, so it survives re-checks). Saving arbitrary words that aren't corrections stays out of v1.

## 4. Screens (see `Plumette UI design.pdf`)

| Route | Board | What it shows |
|---|---|---|
| `/auth` | `Auth` | Card over a blurred editor. Toggle Sign up / Sign in. Email, password (hint "At least 8 characters."), primary CTA "Create account" / "Sign in". Privacy note: "Your entries are private. Only the text you choose to check is sent to the AI, and you can delete your account at any time." Terms and Privacy links. |
| `/entries` | `Entries` | Title, "New entry" button, search, chips All / Checked / Needs a check, rows with title, date, word count, excerpt, status pill, trash icon. Footer: "Checked entries keep their corrections until you check them again. Check writing needs 30 to 1,000 words." |
| `/entries/:id` | `Main` | The editor (below). |
| `/corrections` | `Corrections` | **Not in v1.** All-entries corrections (board kept for later). |
| `/vocab` | `Vocab` | Table: Mistake → Correction, Type pill, From entry link, Saved date, remove. Empty state "Aucun mot ici pour l’instant." |
| `/profile` | `Profile` | Avatar initial, display name (editable), email (read-only), timezone select, Free plan card + "Upgrade to Pro", Save changes. |
| `/settings` | `Settings` | Writing (autosave default, text size, accent keyboard), Account (email, password reset link), Privacy, Sign out, Delete account (confirm dialog). |
| (reference) | `Style` | Type, palette, underline legend. |

### Editor (`Main`)

- Title (Lora 28px) + date "mardi 15 décembre 2026" aligned right, hairline below.
- TipTap body, Lora 1.125rem/1.75, 65ch, on ruled lines, caret in oxblood.
- Correction underlines (TipTap decorations, see §8): 2px underline in category colour, 5px offset; while its pop-up is open, tinted background.
- **Correction pop-up:** opens on **hover on desktop**, **tap on phone**. It stays open while the pointer moves from the underline into the pop-up (so its buttons can be clicked), and keyboard users can open it too (§7). Contents (styled like the old selected card: 2px category-colour border, cream surface, radius 12px): category + subtype label (e.g. "Grammar · Agreement"), original → suggestion, explanation, italic example *(not in v1 `corrections` table — possible pro extra, `ARCHITECTURE.md` §7)*, **Save to vocab** (turns into "Already saved" when it is in vocab). Where two underlines overlap, the pop-up lists both.
- Footer: word count ("**65** words"), status ("Saved just now" / "Unsaved changes"), **Autosave** switch; Accents grid; **Save entry** (secondary) and **Check writing** (primary) stacked, 176px wide.
- **No Assistant panel in v1** (see §3). The board's right panel (segmented tabs, legend chips, "Five things to look at" heading, correction cards) is not built.
- **Check status strip (decided):** the check messages that used to live in the right panel now sit in a **status strip under the editor**, inside the sheet, just above the footer (word count, Save entry, Check writing). It shows one state at a time: the §5 "Panel: …" messages (too short, checking, "Parfait !", check failed), and after a successful check the legend counts (Grammar 2, Spelling 1, Phrasing 2) plus the free-plan footnote ("Free plan · explanations for the first 5 corrections per check. Go Pro for unlimited."). It is a live region (`role=status aria-live=polite`; `role=alert` for the error). Exact spacing and sizes aren't drawn yet: reuse the card tokens (§2) and keep it compact so it doesn't push the text down much.
- **No "Apply fix" button in v1.**

Sample correction data used in the drafts (use as seed/fixtures):
`ma amie → mon amie` (Grammar, Agreement) · `pomes → pommes` (Spelling, Typo) · `nous avons réalisé que → nous nous sommes rendu compte que` (Phrasing, Unnatural) · `le cœur léger et en même temps les jambes lourdes → à la fois le cœur léger et les jambes lourdes` (Phrasing) · `marché beaucoup → beaucoup marché` (Grammar, Word order).

## 5. States (every one is drawn)

The boards draw some of these messages in the old right panel ("Panel: …"). The copy stands; it now appears in the **check status strip under the editor** (see §4 Editor). The 3 skeleton cards in Checking become a smaller shimmer inside the strip.

| State | Board | Spec |
|---|---|---|
| **Too short** | `Editor_Short` | Under 30 words: Check writing disabled (disabled style), helper under it: "Check writing needs at least 30 words. N to go." Word count reads "13 words · 30 needed to check". Panel: "Écris encore un peu…" (Lora italic) + "Check writing works on entries of 30 to 1,000 words. You have N so far." |
| **Checking** | `Editor_Checking` | Check button shows spinner + "Checking…" (disabled, `aria-busy`), Save entry disabled, text read-only with note "Read-only while we check your entry.", accent keys disabled. Panel: spinner + "Reading your entry…", "This can take a few seconds. Your text is read-only until it’s done.", 3 shimmering skeleton cards. `role=status aria-live=polite`. Respect `prefers-reduced-motion`. |
| **No mistakes** | `Editor_Perfect` | Green check circle, "Parfait !" Lora 40px oxblood, "No mistakes found in this entry.", "Edit it and check again whenever you like." |
| **Check failed** | `Editor_Error` | Dashed-border card, `role=alert`: "We couldn’t check your entry", "Something went wrong on our side. Your entry is saved and nothing was lost.", **Try again** primary button. Text stays editable and intact. Note under the sheet: "Your entry is safe. Nothing was lost." |
| **Delete entry** | `Entries` (trash icon) | Modal, `role=dialog`: "Delete this entry?", "“{title}” and its corrections will be removed. Words you saved to your vocab stay.", **Keep entry** (secondary) / **Delete entry** (destructive). |
| **Stale checks** (not in v1, belongs to the Corrections page) | `Corrections` | Yellow banner: "**{title}** was edited after its last check, so its corrections are hidden." + **Check it again**. |
| **Entry status pills** | `Entries` | Checked (with category counts as dots), Edited since check, Not checked yet, Too short to check. |
| **Delete account** | `Settings` | Confirm dialog before anything is removed. |
| **Phone** | `Phone_Editor` (`Phone_Corrections` shows the old bottom sheet, replaced by the pop-up) | See section 3. |

## 6. Behaviour rules (from CLAUDE.md and our decisions)

- Check writing: **30 to 1,000 words**, counted with the shared rule in `ARCHITECTURE.md` §3 (split on spaces, tabs, newlines, and French spaces `U+00A0` / `U+202F` / `U+2009`; count only pieces with at least one letter or digit). The browser shows a live preview; the database `entries.word_count` column is official. Disabled outside that range.
- The **latest check replaces the previous one** for that entry. Editing an entry makes its check **stale** (`is_stale = true`), but `corrections` rows stay until the next check replaces them. Underlines whose `context` sentence is still in the text stay in place; any underline whose sentence was edited disappears. Show a "Text changed, check again" note. (See `ARCHITECTURE.md` §3.)
- A check error **never loses the entry**; save before sending to the model.
- "Parfait !" when there are no mistakes.
- Free plan: explanations for the first **5 corrections per check**; others show the correction without the explanation.
- Vocab dedupe: saving a correction already in vocab shows "Already saved".
- Deleting an entry sets `vocab.source_entry_id` to null so saved vocab survives.
- Autosave is on by default and can be toggled per editor. It saves **5 seconds after typing stops** (decided). **Save entry** stays, for saving right away. Remembering the on/off choice belongs to Settings (later). See `ARCHITECTURE.md` §6.
- UI language is English; journal content is French.
- **Out of v1 (do not build):** Apply fix, streaks, public feed, phrase helper, CEFR scoring, the Assistant chatbot (only the disabled "Assistant · soon" tab), the all-entries Corrections page, a separate starred-corrections list, saving words that aren't corrections to vocab.
- **Drawn but beyond v1 scope. Confirm with Gurleen before building:** entries search, text size and accent-keyboard settings, change email, Upgrade to Pro.

## 7. Accessibility

- Sidebar tabs, buttons, chips are real `<a>`/`<button>`; selected tab has `aria-current="page"`.
- Switches use `role="switch"` + `aria-checked`; modals `role="dialog" aria-modal` with focus trap (Radix Dialog).
- Never rely on colour alone: every correction pop-up carries a text label (Grammar/Spelling/Phrasing).
- Hover alone is not accessible: the correction pop-up must also open from the keyboard (underline focusable, opens on focus or Enter) and close with Escape. The Assistant panel toggle is a real `<button>` with `aria-expanded`.
- Text/background contrast ≥ 4.5:1; amber for Phrasing exists for this reason.
- Minimum tap target 44px (accent keys are 40px; keep gap 6px).
- `prefers-reduced-motion` disables spinner and shimmer.
- Icon buttons need `aria-label` (trash: "Delete entry").

## 8. Implementation mapping

- **Icons (Lucide):** quill → `Feather`; new entry / check writing → `PenLine`; save entry → `Bookmark`; delete → `Trash2`; search → `Search`; close → `X`; error → `CircleAlert`; success → `Check`; spinner → `Loader2` (spin).
- **shadcn/ui + Radix:** Button (variants primary / secondary / destructive), Input, Select, Switch, Dialog, Popover (correction pop-up), Tooltip, Badge (pills/chips), Toggle Group (text size). shadcn copies each component's code into the repo, so it is ours to edit and restyle with the tokens below.
- **tweakcn:** visual editor for the shadcn theme. Use it only to preview; the token values in §2 stay the source of truth.
- **TipTap:** correction underlines are **decorations** (a ProseMirror plugin), not a Mark, so they are never saved into the entry body. They are built from the entry's rows in `corrections` every time the entry is shown (and while typing) by matching each correction's `context` sentence in the current text — positions are recomputed, never stored (`ARCHITECTURE.md` §4). The `corrections` table is the only source of truth. When an edit makes the check stale, underlines whose `context` sentence is unchanged stay and edited sentences lose their underline, with a "Text changed, check again" note (§6).
- **Tailwind v4 (`@theme` in `src/index.css`):** the variable's namespace decides the utility it creates. Colour tokens as `--color-plumette-*` (e.g. `--color-plumette-oxblood: #7B2D26;` → `bg-plumette-oxblood`, `text-plumette-oxblood`), fonts `--font-serif` = Lora and `--font-sans` = DM Sans (→ `font-serif`, `font-sans`), shadows `--shadow-press` (3px hard) and `--shadow-sheet` (stacked pages) (→ `shadow-press`, `shadow-sheet`).
  ```css
  @import 'tailwindcss';

  @theme {
    --color-plumette-oxblood: #7b2d26;
    --font-serif: 'Lora', serif;
    --shadow-press: 0 3px 0 #4f1b17;
  }
  ```
- **Data (matches `ARCHITECTURE.md` §3 & migrations; wins over draft names):** `entries(id, user_id, title, content, word_count, content_version, checked_version, checked_at, is_stale, created_at, updated_at)`, `corrections(id, entry_id, user_id, category, subtype, original_text, suggested_text, explanation, context, created_at)` (no `example` column in v1), `vocab(id, user_id, source_entry_id, source_correction_id, original_text, suggested_text, category, subtype, created_at)`.

## 9. File map and verification

`Design/Plumette UI design.pdf` (next to this file) holds every board (named as in §4 and §5). The original canvas is still at https://claude.ai/artifact/En4ZWUxuWPsVg6SsjcoVqL. The paper texture lives at `public/Paper-crumble.jpg` (see §2).

Before calling any screen done, check it against its draft at the same width (1440 desktop, 390 phone):
1. Colours, fonts and sizes match section 2.
2. Exact copy matches (it is quoted above and in the files).
3. Correction colours are Grammar red / Spelling blue / Phrasing amber.
4. Every state in section 5 reachable.
5. Keyboard: tab order, focus rings, Escape closes modals/sheet.
6. No `Apply fix`, no features listed as out of v1.
