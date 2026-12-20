-- Database half of the word-count parity tests (mirrors
-- src/features/entries/wordCount.test.ts and ARCHITECTURE.md §3).
--
-- Read-only: does not insert or modify any rows, so it can be pasted directly
-- into the Supabase SQL Editor before or after pushing the migration.
-- Every row should return pass = true.
--
-- Note: keep the pattern below verbatim with entries.word_count in
-- supabase/migrations/20261217210132_create_entries.sql.
-- Test strings use E'...' so Postgres interprets \t, \n, and \uXXXX escapes
-- into the actual characters (standard '...' literals leave them literal).

with pattern as (
  select
    '[^ \t\n\r\f\v\u00a0\u202f\u20090-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]*[0-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f][^ \t\n\r\f\v\u00a0\u202f\u2009]*'::text as re
),
cases (name, input, expected) as (
  values
    ('empty string', '', 0),
    ('whitespace-only text', E'  \t\n  ', 0),
    ('trailing newline', E'bonjour\n', 1),
    ('leading whitespace', E'   \n bonjour le monde', 3),
    ('tabs and runs of spaces', E'un\tdeux   trois \t \n quatre', 4),
    ('NBSP (U+00A0) before ?', E'Comment\u00a0?', 1),
    ('NNBSP (U+202F) before !', E'Bonjour\u202f!', 1),
    ('thin space (U+2009)', E'un\u2009deux', 2),
    ('standalone punctuation and symbols', E'! ? : ; « » — … \u00a0?\u202f!\u2009:', 0),
    ('French guillemets and spaced punctuation', E'«\u00a0Bonjour\u202f!\u00a0» Comment vas-tu\u2009?', 3),
    ('accented French letters and ligatures', 'À été ça cœur œuf où', 6),
    ('numbers and standalone %', E'En 2026, 100\u2009% prêt', 4),
    ('elision l''homme', 'l''homme', 1),
    ('hyphenated and glued punctuation', 'c''est-à-dire (oui)!', 2),
    ('29 words (one below minimum)', repeat('mot ', 28) || 'mot', 29),
    ('30 words (exact minimum)', repeat('mot ', 29) || 'mot', 30),
    ('29 words + trailing space and newline', repeat('mot ', 28) || E'mot \n', 29),
    ('29 words + spaced punctuation', repeat('mot ', 28) || E'mot\u00a0?\u202f!\u2009: ; « »', 29)
),
results as (
  select
    c.name,
    c.expected,
    regexp_count(c.input, p.re) as actual
  from cases c
  cross join pattern p
)
select
  name,
  expected,
  actual,
  (actual = expected) as pass
from results
order by pass asc, name asc;
