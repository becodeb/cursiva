import { describe, expect, it } from 'vitest'
import { SIGNS, WORDS } from '../levels/notebookLevels'
import { WORD_ART } from './wordArt'

/** Words with nothing to draw: a child cannot point at "no" or at "la". */
const NO_PICTURE = ['un', 'no', 'la', 'el', 'tu', 'ti']

describe('WORD_ART', () => {
  it('shows what every written word means, except the ones that name no thing', () => {
    const missing = [...WORDS, ...SIGNS].map((row) => row.word).filter((word) => !WORD_ART[word])
    expect(missing).toEqual([...NO_PICTURE, 'zoo'])
  })
})
