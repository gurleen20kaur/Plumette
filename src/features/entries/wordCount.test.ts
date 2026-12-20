import { describe, expect, it } from 'vitest'
import { countWords } from './wordCount.ts'

// These cases mirror the database's generated entries.word_count column
// (ARCHITECTURE.md §3). If one of these fails, the live count under the editor
// would disagree with the official count the server enforces.
// Special spaces are written as escapes so they stay visible in the code.
const NBSP = '\u00a0' // no-break space, French puts it before ? : ; and inside « »
const NNBSP = '\u202f' // narrow no-break space, French puts it before !
const THIN_SPACE = '\u2009' // thin space, common in pasted French text

describe('countWords', () => {
  it('counts an empty string as 0 words', () => {
    // Arrange: no text at all
    const text = ''

    // Act
    const count = countWords(text)

    // Assert: "".split(...) gives [""], and the empty piece must be dropped
    expect(count).toBe(0)
  })

  it('counts whitespace-only text as 0 words', () => {
    // Arrange: spaces, a tab and a newline, but no letters
    const text = '  \t\n  '

    // Act
    const count = countWords(text)

    // Assert
    expect(count).toBe(0)
  })

  it('ignores a trailing newline', () => {
    // Arrange: the editor often ends with a newline
    const text = 'bonjour\n'

    // Act
    const count = countWords(text)

    // Assert: the empty piece after the newline is not a word
    expect(count).toBe(1)
  })

  it('ignores leading whitespace', () => {
    // Arrange
    const text = '   \n bonjour le monde'

    // Act
    const count = countWords(text)

    // Assert: the empty piece before the first word is not a word
    expect(count).toBe(3)
  })

  it('treats tabs and runs of spaces as a single separator', () => {
    // Arrange: a tab, then several spaces, then a mix
    const text = 'un\tdeux   trois \t \n quatre'

    // Act
    const count = countWords(text)

    // Assert: 4 words, not one per whitespace character
    expect(count).toBe(4)
  })

  it('splits on a no-break space (U+00A0) and ignores standalone "?"', () => {
    // Arrange: French puts a no-break space before "?" and ":"
    const withNbsp = `Comment${NBSP}?`
    const withSpace = 'Comment ?'

    // Act
    const countNbsp = countWords(withNbsp)

    // Assert: 1 word (the "?" is ignored), identical to the normal-space version
    expect(countNbsp).toBe(1)
    expect(countNbsp).toBe(countWords(withSpace))
  })

  it('splits on a narrow no-break space (U+202F) and ignores standalone "!"', () => {
    // Arrange: French typography puts a narrow no-break space before "!"
    const withNnbsp = `Bonjour${NNBSP}!`
    const withSpace = 'Bonjour !'

    // Act
    const countNnbsp = countWords(withNnbsp)

    // Assert: 1 word (the "!" is ignored), identical to the normal-space version
    expect(countNnbsp).toBe(1)
    expect(countNnbsp).toBe(countWords(withSpace))
  })

  it('splits on a thin space (U+2009) like a normal space', () => {
    // Arrange: pasted French text often uses a thin space
    const withThinSpace = `un${THIN_SPACE}deux`
    const withSpace = 'un deux'

    // Act
    const countThin = countWords(withThinSpace)

    // Assert: 2 words, identical to the normal-space version
    expect(countThin).toBe(2)
    expect(countThin).toBe(countWords(withSpace))
  })

  it('counts standalone punctuation and symbols as 0 words', () => {
    // Arrange: punctuation separated by spaces or French spaces
    const text = `! ? : ; « » — … ${NBSP}?${NNBSP}!${THIN_SPACE}:`

    // Act
    const count = countWords(text)

    // Assert
    expect(count).toBe(0)
  })

  it('ignores French guillemets and spaced punctuation around real words', () => {
    // Arrange: typical French sentence with spaced punctuation
    const text = `«${NBSP}Bonjour${NNBSP}!${NBSP}» Comment vas-tu${THIN_SPACE}?`

    // Act
    const count = countWords(text)

    // Assert: only "Bonjour", "Comment", "vas-tu"
    expect(count).toBe(3)
  })

  it('counts accented French letters, ligatures, and single-letter words', () => {
    // Arrange: common French diacritics and ligatures (À, é, ç, œ, ù)
    const text = 'À été ça cœur œuf où'

    // Act
    const count = countWords(text)

    // Assert
    expect(count).toBe(6)
  })

  it('counts numbers as words while ignoring standalone symbols', () => {
    // Arrange: digits count, "%" on its own does not
    const text = `En 2026, 100${THIN_SPACE}% prêt`

    // Act
    const count = countWords(text)

    // Assert: "En", "2026,", "100", "prêt"
    expect(count).toBe(4)
  })

  it("counts an elision like l'homme as one word", () => {
    // Arrange: the apostrophe is not a separator
    const text = "l'homme"

    // Act
    const count = countWords(text)

    // Assert
    expect(count).toBe(1)
  })

  it('keeps hyphenated words and glued punctuation as one word each', () => {
    // Arrange
    const text = "c'est-à-dire (oui)!"

    // Act
    const count = countWords(text)

    // Assert
    expect(count).toBe(2)
  })

  describe('the 30-word minimum for Check Writing', () => {
    // Build text with exactly n words, separated by single spaces.
    const words = (n: number) =>
      Array.from({ length: n }, () => 'mot').join(' ')

    it('counts 29 words as 29, one below the minimum', () => {
      // Arrange
      const text = words(29)

      // Act
      const count = countWords(text)

      // Assert: 29 must stay under the limit
      expect(count).toBe(29)
      expect(count >= 30).toBe(false)
    })

    it('counts 30 words as 30, exactly the minimum', () => {
      // Arrange
      const text = words(30)

      // Act
      const count = countWords(text)

      // Assert: 30 must reach the limit
      expect(count).toBe(30)
      expect(count >= 30).toBe(true)
    })

    it('does not let a trailing space or newline push 29 words to 30', () => {
      // Arrange: 29 real words followed by whitespace junk
      const text = `${words(29)} \n`

      // Act
      const count = countWords(text)

      // Assert: still 29, so Check Writing stays disabled
      expect(count).toBe(29)
    })

    it('does not let spaced punctuation push 29 words to 30', () => {
      // Arrange: 29 real words plus French punctuation marks
      const text = `${words(29)}${NBSP}?${NNBSP}!${THIN_SPACE}: ; « »`

      // Act
      const count = countWords(text)

      // Assert: still 29, so Check Writing stays disabled
      expect(count).toBe(29)
    })
  })
})
