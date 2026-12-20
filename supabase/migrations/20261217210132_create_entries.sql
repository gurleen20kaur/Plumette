-- entries: one row per journal entry, private to its author.
-- See ARCHITECTURE.md §3 (entries, security, indexes, triggers).

-- 1. Table ------------------------------------------------------------------

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  -- Defaults to the signed-in user, so the browser never sends user_id.
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Optional. A null title passes the check (null is not "false").
  title text
    constraint entries_title_max_length check (char_length(title) <= 200),
  -- Cap on what can be SAVED (~3,000 words), so nobody can store a huge
  -- entry through the API. The 30-1000 word rule is for CHECKING and
  -- lives in the check-entry function (Story 2), not here.
  content text not null
    constraint entries_content_max_length check (char_length(content) <= 20000),
  -- Computed by Postgres from content on every write; nobody can set it.
  -- Splits on spaces, tabs, newlines and the three spaces French typography
  -- uses (U+00A0 no-break, U+202F narrow no-break, U+2009 thin), and counts
  -- only pieces containing at least one letter or digit (so standalone
  -- punctuation like "!", "?", "«", "»" is not counted). Both character
  -- lists are explicit instead of \s or [[:alnum:]] so the result never
  -- depends on server locale and matches countWords() in
  -- src/features/entries/wordCount.ts.
  --
  -- Speed: not measured. A very long run of punctuation with no letter in
  -- it (e.g. thousands of "!" in a row) may be slow to scan. Kept as is
  -- because real journal entries don't contain that.
  --
  -- Pattern breakdown (matches each whitespace-separated word token
  -- exactly once):
  --   prefix: zero or more non-whitespace, non-letter/digit chars (e.g. "«")
  --   core:   the first letter or digit in the token
  --   suffix: the rest of the token up to whitespace (e.g. "'homme", "!")
  word_count integer generated always as (
    regexp_count(
      content,
      '[^ \t\n\r\f\v\u00a0\u202f\u20090-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]*[0-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f][^ \t\n\r\f\v\u00a0\u202f\u2009]*'
    )
  ) stored,
  -- Incremented by handle_entry_edit() only on real content edits.
  -- Comparing integer versions instead of timestamps avoids clock ties,
  -- clock skew, and the edit-during-a-check race.
  content_version integer not null default 1,
  -- Version of content that the last check ran on, set only by the check
  -- RPC (Story 2). null = never checked.
  checked_version integer,
  -- Time of the last check, set only by the check RPC (Story 2).
  -- null = never checked. Used for display (e.g. "checked 2 h ago").
  checked_at timestamptz,
  -- Official staleness flag computed by Postgres so the browser never
  -- compares timestamps (JS Date truncates microseconds to milliseconds
  -- and turns null into 1970). false when never checked; check
  -- checked_version is null (or checked_at is null) for "never checked".
  is_stale boolean generated always as (
    checked_version is not null and content_version > checked_version
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Defense in depth: stops a future check-RPC bug from writing a
  -- checked_version ahead of content_version, which would make stale text
  -- look fresh.
  constraint entries_checked_version_lte_content_version
    check (checked_version is null or checked_version <= content_version)
);

-- 2. Row Level Security: which ROWS a user can touch --------------------------

alter table public.entries enable row level security;

create policy "Users can read their own entries"
  on public.entries for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own entries"
  on public.entries for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own entries"
  on public.entries for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own entries"
  on public.entries for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Column privileges: which COLUMNS a user can write ------------------------
-- RLS limits rows, not columns. Users may write only title and content:
-- not user_id (can't move an entry to someone else), not content_version,
-- checked_version, or checked_at (can't fake or suppress a check), not the
-- timestamps. word_count and is_stale are generated, so nobody can write
-- them.

revoke all on public.entries from anon;
revoke insert, update, truncate on public.entries from authenticated;
grant insert (title, content) on public.entries to authenticated;
grant update (title, content) on public.entries to authenticated;

-- 4. Index: the entry list is "my entries, newest first" ----------------------

create index entries_user_id_updated_at_idx
  on public.entries (user_id, updated_at desc);

-- 5. Trigger: track real CONTENT edits only (ARCHITECTURE.md §3) ------------
-- content changed (ignoring extra whitespace)
--   -> updated_at := clock_timestamp(), content_version := old.content_version + 1
-- Anything else (an identical save, a whitespace-only edit, a title-only
-- change including "" vs null, or the check RPC setting checked_at /
-- checked_version) leaves updated_at and content_version alone.
--
-- Using clock_timestamp() instead of now() ensures updated_at still advances
-- when multiple updates run inside a single transaction (e.g. SQL tests or
-- batched queries). Staleness itself uses integer versions (content_version >
-- checked_version) inside the generated is_stale column, so even clock ties,
-- clock skew, and edit-during-a-check races cannot make a stale check look
-- fresh.
--
-- "Ignoring extra whitespace": both versions are compared after turning
-- every run of whitespace (spaces, tabs, line breaks, and the three French
-- spaces U+00A0, U+202F, U+2009) into one space and trimming both ends.
-- Same character list as word_count above. Examples:
--   "Je suis  allé."  vs "Je suis allé."  -> same, no change
--   "Je suis" + Enter + "allé." vs "Je suis allé." -> same, no change
--   "Je suisallé."    vs "Je suis allé."  -> different, a change
-- The browser's Save button must use the identical rule.
-- Safe only because underline positions are never stored (ARCHITECTURE.md
-- §4): stored whitespace may change while the check stays fresh.
-- Title changes never bump updated_at or content_version (so renaming does
-- not mark a check stale, and does not move the entry to the top of the list).
--
-- Replaces moddatetime here, which bumps updated_at on EVERY update.
-- Not security definer: it only edits NEW, the row the user is already
-- allowed to update.
create function public.handle_entry_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  whitespace_run constant text := '[ \t\n\r\f\v\u00a0\u202f\u2009]+';
begin
  if btrim(regexp_replace(new.content, whitespace_run, ' ', 'g'))
       is distinct from btrim(regexp_replace(old.content, whitespace_run, ' ', 'g')) then
    new.updated_at := clock_timestamp();
    new.content_version := old.content_version + 1;
  end if;

  return new;
end;
$$;

-- Only the trigger should ever run this.
revoke execute on function public.handle_entry_edit() from public, anon, authenticated;

create trigger entries_handle_edit
  before update on public.entries
  for each row execute function public.handle_entry_edit();
