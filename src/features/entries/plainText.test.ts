import { describe, expect, it } from 'vitest'
import { docToText, textToDoc } from './plainText.ts'

// The editor holds paragraphs, the database holds one string with "\n".
// If these two functions disagree, a save could silently change the learner's
// text (drop blank lines, merge lines, add a trailing newline) and the edit
// trigger would count it as a real change.
// Special spaces are written as escapes so they stay visible in the code.
const NBSP = ' ' // no-break space, French puts it before ? : ; and inside « »
const NNBSP = ' ' // narrow no-break space, French puts it before !

describe('textToDoc and docToText round trip', () => {
  it.each([
    ['an empty string', ''],
    ['one line', 'Je suis allé au marché.'],
    ['several lines', 'Ligne un.\nLigne deux.\nLigne trois.'],
    ['blank lines between paragraphs', 'Un.\n\nDeux.\n\n\nTrois.'],
    ['a leading newline', '\nBonjour.'],
    ['a trailing newline', 'Bonjour.\n'],
    ['leading and trailing newlines', '\n\nBonjour.\n\n'],
    ['only newlines', '\n\n'],
    [
      'French text with accents, guillemets and special spaces',
      `Il m'a dit :${NBSP}« Où es-tu allée${NNBSP}? »\nJ'ai répondu${NNBSP}! Çà et là, œuvre, naïve.`,
    ],
  ])('gives back the same text for %s', (_label, text) => {
    // Arrange: the text as it is stored in the database
    const original = text

    // Act: into the editor shape and back out
    const result = docToText(textToDoc(original))

    // Assert: not one character changed
    expect(result).toBe(original)
  })
})

describe('textToDoc', () => {
  it('treats \\r\\n as a single line break', () => {
    // Arrange: Windows line endings, e.g. from pasted text
    const text = 'Un.\r\nDeux.'

    // Act
    const result = docToText(textToDoc(text))

    // Assert: one "\n", not an extra blank line
    expect(result).toBe('Un.\nDeux.')
  })

  it('treats a lone \\r as a line break', () => {
    // Arrange: old-style line ending
    const text = 'Un.\rDeux.'

    // Act
    const result = docToText(textToDoc(text))

    // Assert
    expect(result).toBe('Un.\nDeux.')
  })

  it('turns an empty line into a paragraph with no content', () => {
    // Arrange: a blank line between two lines
    const text = 'Un.\n\nDeux.'

    // Act
    const doc = textToDoc(text)

    // Assert: TipTap rejects empty text nodes, so the blank paragraph has no content key
    expect(doc).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Un.' }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: 'Deux.' }] },
      ],
    })
    expect(doc.content?.[1]).not.toHaveProperty('content')
  })

  it('turns an empty string into one empty paragraph', () => {
    // Arrange
    const text = ''

    // Act
    const doc = textToDoc(text)

    // Assert: the editor always needs at least one paragraph
    expect(doc).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] })
  })
})

describe('docToText', () => {
  it('returns an empty string for a doc with no content', () => {
    // Arrange: a doc node with no children at all
    const doc = { type: 'doc' }

    // Act
    const text = docToText(doc)

    // Assert
    expect(text).toBe('')
  })

  it('treats a paragraph with no content as an empty line', () => {
    // Arrange: text, an empty paragraph, text
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Un.' }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: 'Deux.' }] },
      ],
    }

    // Act
    const text = docToText(doc)

    // Assert: the empty paragraph stays as a blank line
    expect(text).toBe('Un.\n\nDeux.')
  })
})
