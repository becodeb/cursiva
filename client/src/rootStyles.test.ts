import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

describe('the document root stylesheet', () => {
  it('sets Nunito on the root, where every screen inherits it', () => {
    expect(html).toMatch(/:root,\s*body\s*\{[^}]*font-family:\s*'Nunito'/)
  })

  it('makes form controls inherit the family, so a caption inside a button is Nunito too', () => {
    const rule = html.match(/button,\s*input,\s*select,\s*textarea\s*\{([^}]*)\}/)
    expect(rule, 'a rule for the controls').not.toBeNull()
    expect(rule![1]).toMatch(/font-family:\s*inherit/)
  })

  it('does not use the font shorthand on controls, which would also reset their size and weight', () => {
    const rule = html.match(/button,\s*input,\s*select,\s*textarea\s*\{([^}]*)\}/)
    expect(rule![1]).not.toMatch(/font\s*:/)
  })
})
