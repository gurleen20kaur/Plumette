// The only place the app talks to the entries table. Pages call these five
// functions and never use supabase.from('entries') themselves.
//
// The safety rules live in the database (ARCHITECTURE.md §3), not here:
// - RLS returns and changes only the signed-in user's rows, so no function
//   filters by user_id.
// - Column grants let users write only title and content.
// - The trigger sets content_version and updated_at; word_count and is_stale
//   are generated.
// So this file stays thin: send the right columns, and turn errors into
// thrown errors that the page catches and shows.
import { supabase } from '../../lib/supabase.ts'
import type { Database } from '../../lib/database.types.ts'

// One entry exactly as the database returns it (generated type).
export type Entry = Database['public']['Tables']['entries']['Row']

// What a save sends: the only two columns a user may write. The generated
// Insert type also lists checked_version etc., because types don't know
// about column grants; the database would reject them anyway.
export type EntryDraft = {
  title: string | null
  content: string
}

// Every entry of the signed-in user, last edited first (the
// entries(user_id, updated_at desc) index serves this). Full content is
// fetched so the list can cut its own excerpt (decided: no excerpt column
// in v1).
export async function listEntries(): Promise<Entry[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) throw error
  return data
}

// One entry for the editor. .single() turns "no row" into an error, which
// is also what happens for someone else's entry: RLS hides it, so it looks
// like it doesn't exist.
export async function getEntry(id: string): Promise<Entry> {
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw error
  return data
}

// First save of a new entry. user_id is left out on purpose: the database
// fills it with auth.uid(), so the browser can't create an entry for
// someone else. .select() returns the new row (id, word_count, ...).
export async function createEntry(draft: EntryDraft): Promise<Entry> {
  const { data, error } = await supabase
    .from('entries')
    // Copied field by field, so an object with extra fields can never send
    // more than these two columns.
    .insert({ title: draft.title, content: draft.content })
    .select()
    .single()

  if (error) throw error
  return data
}

// Every later save. Returns the row after the trigger ran, so the page gets
// the new content_version, is_stale, word_count and updated_at in one round
// trip. A save that only changes spaces or the title leaves content_version
// alone (decided, §3).
export async function updateEntry(
  id: string,
  draft: EntryDraft,
): Promise<Entry> {
  const { data, error } = await supabase
    .from('entries')
    .update({ title: draft.title, content: draft.content })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

// Trash icon. Deleting an entry you can't see (already deleted, or not
// yours) matches no row and is not an error: the entry is gone either way.
export async function deleteEntry(id: string): Promise<void> {
  const { error } = await supabase.from('entries').delete().eq('id', id)

  if (error) throw error
}
