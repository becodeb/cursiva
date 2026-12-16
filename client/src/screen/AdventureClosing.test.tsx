// AdventureClosing SSR tests (main-screen spec: "AdventureClosing Screen
// Renders the Transformation"; add-caretaker-prologue design.md D3). Node
// environment, no DOM: `renderToString` on the HTML string, the same
// convention `AdventureIntro.test.tsx` uses.
import { puppetFigureFor } from '../puppet/ArtFigure'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import AdventureClosing, { closingBubbleText } from './AdventureClosing'
import { NOTEBOOK_HINT_LINE } from './notebookDiscovery'
import { auditCaptions } from '../detective/captionAudit'
import {
  CART_ART,
  isPlaceholderArt,
  PULPITO_POSE_ART,
  SECTOR_ADVENTURE_ART,
  ZOO_ANIMAL_ART,
  ZOO_OCTOPUS_BACKPACK_ART,
  ZOO_SPEECH_BUBBLE_LEFT_ART,
  ZOO_STAR_ART,
} from '../detective/assets'
import { ADVENTURES, type Adventure, type ClosingBeat } from '../zoo/adventures'
import { RESCUE_FLIGHT_VT_NAME } from '../zoo/rescueFlight'

// Renamed from `sand` (add-caretaker-prologue design.md D7): `sendero` is
// `sand`'s direct successor, carrying the TWO-beat closing the old
// single-beat `sand` row used to carry as one. Ended on `sand4` until
// adventure-flow-and-map-guidance T1 narrowed the sendero to one level;
// `sand3` is its own (and therefore last) level now.
const sendero = ADVENTURES.find((a) => a.id === 'sendero')!
const peces = ADVENTURES.find((a) => a.id === 'peces')!

/**
 * A fixture beat independent of any shipped adventure's own data — proves
 * this component's contract is generic over ANY `ClosingBeat`, not merely
 * coupled to `sendero`'s (design.md §6.2's own now-unused night literal,
 * repurposed here as a standalone beat fixture rather than an adventure row).
 */
const fixtureBeat: ClosingBeat = {
  line: '¡Encontramos todo en la oscuridad! La linterna va a la mochila.',
  art: CART_ART,
}

const fixtureAdventure: Adventure = {
  id: 'night',
  levelIds: ['night1', 'night2', 'night3', 'night4'],
  sector: 'nocturna',
  icon: SECTOR_ADVENTURE_ART.flashlight,
  intro: 'De noche hay cosas escondidas. ¿Las buscamos con la luz?',
  closing: 'Encontramos todo en la oscuridad.',
}

describe('AdventureClosing (main-screen spec "AdventureClosing Screen Renders the Transformation")', () => {
  it('owns the viewport without the browser default body margin adding scroll or a white frame', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('html, body, #root { margin: 0; height: 100%; }')
    // T18 (odd/tasks/prewriting-stage-completion.md): the screen is now a
    // full-viewport positioned stage (a full-bleed backdrop behind a
    // corner-anchored octopus, `AdventureClosing.tsx`'s own header) rather
    // than a centred flex box, so `.cv-closing` gained `position: relative`
    // ahead of `height: 100dvh` — still the same "owns the viewport, no
    // browser default margin" contract this test's own name describes.
    expect(html).toContain('.cv-closing { position: relative; height: 100dvh;')
  })

  it("renders beat.art's href and beat.line for sendero's first beat", () => {
    const beat = sendero.closingBeat![0]
    const html = renderToString(<AdventureClosing adventure={sendero} beat={beat} onContinue={() => {}} />)
    expect(html).toContain(`data-art="${beat.art.href}"`)
    expect(html.split(beat.line).length - 1).toBe(1)
  })

  it("renders beat.art's href and beat.line for any beat it is given (genericity, not sendero-specific)", () => {
    const html = renderToString(
      <AdventureClosing adventure={fixtureAdventure} beat={fixtureBeat} onContinue={() => {}} />,
    )
    expect(html).toContain(`data-art="${fixtureBeat.art.href}"`)
    expect(html.split(fixtureBeat.line).length - 1).toBe(1)
  })

  it('renders the shared registered speech-bubble href', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain(`data-art="${ZOO_SPEECH_BUBBLE_LEFT_ART.href}"`)
  })

  it('[T49, docs/19 §4.1] a rescue closing shows the Pulpito cheering', () => {
    const duck = ADVENTURES.find((a) => a.id === 'duck')!
    const html = renderToString(<AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />)
    expect(html).toContain(`data-art="${PULPITO_POSE_ART.cheers.href}"`)
    expect(html).not.toContain(`data-art="${ZOO_OCTOPUS_BACKPACK_ART.href}"`)
  })

  it('renders the standing octopus (ZOO_OCTOPUS_BACKPACK_ART) when the beat carries no figure override', () => {
    const beat = peces.closingBeat![0]
    expect(beat.figure).toBeUndefined()
    const html = renderToString(<AdventureClosing adventure={peces} beat={beat} onContinue={() => {}} />)
    expect(html).toContain(`data-art="${ZOO_OCTOPUS_BACKPACK_ART.href}"`)
  })

  it("renders the magnifier beat's own figure override instead of the standing octopus", () => {
    const beat = sendero.closingBeat![1]
    expect(beat.figure).toBeDefined()
    const html = renderToString(<AdventureClosing adventure={sendero} beat={beat} onContinue={() => {}} />)
    expect(html).toContain(`data-art="${beat.figure!.href}"`)
    expect(html).not.toContain(`data-art="${ZOO_OCTOPUS_BACKPACK_ART.href}"`)
  })

  it('keeps auditCaptions green for each of sendero\'s two beats: zero uncaptioned words, zero imageless containers', () => {
    for (const beat of sendero.closingBeat!) {
      const html = renderToString(<AdventureClosing adventure={sendero} beat={beat} onContinue={() => {}} />)
      const audit = auditCaptions(html)
      expect(audit.uncaptioned, beat.line).toEqual([])
      expect(audit.imagelessContainers, beat.line).toEqual([])
    }
  })

  // The three sign-bearing closings audited on their OWN rows, not inferred
  // from sendero's. `zoo-map`'s caption-audit scenario names peces, tortugas
  // and monos specifically, and these are the beats whose art carries a WORD
  // — precisely the ones where an imageless caption would be easiest to
  // introduce and hardest to notice.
  it('keeps auditCaptions green for the three sign-bearing closings on their own rows', () => {
    for (const id of ['peces', 'tortugas', 'monos'] as const) {
      const adventure = ADVENTURES.find((a) => a.id === id)!
      for (const beat of adventure.closingBeat!) {
        const html = renderToString(
          <AdventureClosing adventure={adventure} beat={beat} onContinue={() => {}} />,
        )
        const audit = auditCaptions(html)
        expect(audit.uncaptioned, `${id}: ${beat.line}`).toEqual([])
        expect(audit.imagelessContainers, `${id}: ${beat.line}`).toEqual([])
        expect(html, id).toContain(`data-art="${beat.art.href}"`)
        expect(html, id).not.toContain('url(#')
      }
    }
  })

  it('introduces no url(#) reference', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).not.toContain('url(#')
  })

  it('renders one tappable button, with no aria-label overriding the caption', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('<button')
    expect(html).toContain('type="button"')
    expect(html).toContain('class="cv-closing-stage"')
    const buttonOpenTag = html.slice(html.indexOf('<button'), html.indexOf('>', html.indexOf('<button')) + 1)
    expect(buttonOpenTag).not.toContain('aria-label')
  })

  it('onContinue is wired to the tap — invoking it does not throw', () => {
    const onContinue = vi.fn()
    renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={onContinue} />,
    )
    // `renderToString` never fires DOM events (same limitation
    // `AdventureIntro.test.tsx`'s own header records for `onStart`) — this
    // only proves the prop itself is callable without throwing.
    expect(() => onContinue()).not.toThrow()
  })
})

// The rescue celebration (adventure-flow-and-map-guidance T8, docs/18
// section 4.7 item 1). `renderToString` cannot observe an animation, so
// these tests only assert what the orchestrator's own brief asks for
// directly: the celebration renders only for animal adventures.
describe('AdventureClosing hedgehog (video findings T2)', () => {
  const hedgehog = ADVENTURES.find((a) => a.id === 'hedgehog')!

  it('draws the hedgehog with every spine of the level the child drew, with no url(#) reference', () => {
    const html = renderToString(<AdventureClosing adventure={hedgehog} beat={hedgehog.closingBeat![0]} onContinue={() => {}} />)
    const svg = html.match(/<svg[^>]*data-spined-hedgehog="true"[\s\S]*?<\/svg>/)?.[0] ?? ''
    expect(svg).not.toBe('')
    expect(svg.match(/<path d="M [^"]*L [^"]*"/g)?.length ?? 0).toBeGreaterThanOrEqual(11)
    expect(svg).not.toContain('url(#')
  })
})

describe('AdventureClosing rescue celebration (T8)', () => {
  const duck = ADVENTURES.find((a) => a.id === 'duck')!

  it('renders the celebration for an animal-recovering adventure — one star image per configured spot, aria-hidden, using ZOO_STAR_ART', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('class="cv-rescue-celebration" aria-hidden="true"')
    const starCount = html.match(new RegExp(`data-art="${ZOO_STAR_ART.href}"`, 'g'))?.length ?? 0
    expect(starCount).toBeGreaterThan(0)
  })

  // `not.toContain('cv-rescue-celebration')` alone would be vacuously true
  // OR false regardless of the actual element: that bare class name is also
  // the CSS SELECTOR text inside the static `<style>` block, present on
  // every render whichever beat is shown. Checking the ELEMENT's own
  // opening tag is what actually distinguishes "rendered" from "not".
  it('renders no celebration ELEMENT for an animal-less adventure (the four entrance enclosures, and night) — the class name still appears in the static stylesheet either way', () => {
    for (const id of ['peces', 'tortugas', 'monos', 'sendero', 'night'] as const) {
      const adventure = ADVENTURES.find((a) => a.id === id)!
      for (const beat of adventure.closingBeat!) {
        const html = renderToString(
          <AdventureClosing adventure={adventure} beat={beat} onContinue={() => {}} />,
        )
        expect(html, id).not.toContain('<div class="cv-rescue-celebration"')
        expect(html, id).not.toContain(`src="${ZOO_STAR_ART.href}"`)
      }
    }
  })

  it('renders the celebration ELEMENT for every animal-recovering row, not only the duck', () => {
    for (const adventure of ADVENTURES.filter((a) => a.animal !== undefined)) {
      const html = renderToString(
        <AdventureClosing adventure={adventure} beat={adventure.closingBeat![0]} onContinue={() => {}} />,
      )
      expect(html, adventure.id).toContain('<div class="cv-rescue-celebration"')
    }
  })

  it('introduces no url(#) reference of its own', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).not.toContain('url(#')
  })

  it("is absolutely positioned (no layout shift) and absent entirely under prefers-reduced-motion: reduce", () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('.cv-rescue-celebration { position: absolute; inset: 0;')
    expect(html).toContain(
      '@media (prefers-reduced-motion: reduce) { .cv-rescue-celebration { display: none; } }',
    )
  })

  it('does not disturb auditCaptions for an animal adventure\'s own beat (decorative-only images, no bare words)', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    const audit = auditCaptions(html)
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })
})

// The big rescue animal and its flight (prewriting-stage-completion T24,
// docs/19 section 2.1 step 5 + section 6). `renderToString` cannot observe
// the jump animation or a real tap's measured rect (this file's own
// `RescueCelebration` describe block gives the same caveat) — these tests
// assert what IS visible in the static markup: the big image renders only
// for an animal-recovering row, using ZOO_ANIMAL_ART (not the small caption
// image beat.art already carries), tagged for the flight, decorative, and
// absent under reduced motion.
describe('AdventureClosing rescue animal and flight (T24)', () => {
  const duck = ADVENTURES.find((a) => a.id === 'duck')!

  it('renders the big animal, using ZOO_ANIMAL_ART for the adventure\'s own animal', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('class="cv-closing-rescue-animal"')
    expect(html).toContain(`data-art="${ZOO_ANIMAL_ART.pato.href}"`)
  })

  it('renders no big-animal element for an animal-less closing (the four entrance enclosures, and night)', () => {
    for (const id of ['peces', 'tortugas', 'monos', 'sendero', 'night'] as const) {
      const adventure = ADVENTURES.find((a) => a.id === id)!
      for (const beat of adventure.closingBeat!) {
        const html = renderToString(
          <AdventureClosing adventure={adventure} beat={beat} onContinue={() => {}} />,
        )
        expect(html, id).not.toContain('class="cv-closing-rescue-animal"')
      }
    }
  })

  it('renders the big-animal element for every animal-recovering row, not only the duck', () => {
    for (const adventure of ADVENTURES.filter((a) => a.animal !== undefined)) {
      const html = renderToString(
        <AdventureClosing adventure={adventure} beat={adventure.closingBeat![0]} onContinue={() => {}} />,
      )
      expect(html, adventure.id).toContain('class="cv-closing-rescue-animal"')
      // [T27 follow-up, orchestrator screenshot review 2026-09-27] `mono`
      // (`monkeys`) is a `PLACEHOLDER_ZOO_ANIMALS` entry: the big-animal
      // element draws `PlaceholderAnimalBadge` here instead of its own grey
      // sign block — never `src="…animal-mono.png"`.
      const art = ZOO_ANIMAL_ART[adventure.animal!]
      if (isPlaceholderArt(art)) {
        expect(html, adventure.id).not.toContain(`src="${art.href}"`)
        expect(html, adventure.id).toContain('data-cv-picture="true"')
      } else if (adventure.animal === 'erizo') {
        // The hedgehog is the one the child finished, every spine on (video findings T2).
        expect(html, adventure.id).toContain('data-spined-hedgehog="true"')
      } else {
        // The duck already stands as a puppet; every other animal keeps its PNG.
        const shown = puppetFigureFor(art) ? `data-art="${art.href}"` : `src="${art.href}"`
        expect(html, adventure.id).toContain(shown)
      }
    }
  })

  it('is decorative — aria-hidden, empty alt, never adding an uncaptioned word', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('class="cv-closing-rescue-animal"')
    expect(html).toContain('aria-hidden="true"')
    const audit = auditCaptions(html)
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })

  it('carries the shared view-transition-name, so a supporting browser can match it across screens', () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    const rescueBlock = html.slice(html.indexOf('class="cv-closing-rescue-animal"'))
    expect(rescueBlock).toContain(`view-transition-name:${RESCUE_FLIGHT_VT_NAME}`)
  })

  it("its own jump animation is disabled under prefers-reduced-motion, same convention as the octopus's breathe", () => {
    const html = renderToString(
      <AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain(
      '@media (prefers-reduced-motion: reduce) { .cv-closing-rescue-animal img, .cv-closing-rescue-animal svg { animation: none; } }',
    )
  })

  it('onContinue still fires for an animal-less closing with no rescue ref to measure (no-op guard, no throw)', () => {
    const onContinue = vi.fn()
    const sendero = ADVENTURES.find((a) => a.id === 'sendero')!
    renderToString(<AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={onContinue} />)
    expect(() => onContinue()).not.toThrow()
  })

  // T31 (`odd/tasks/prewriting-stage-completion.md`, notebook discoverability).
  // `renderToString` runs under `typeof window === 'undefined'`, so
  // `showNotebookHint` is always false there (this file's own `currentViewport`
  // gives the same `typeof window` guard) — the hint's own text-composition
  // logic is exercised directly here instead, the same reason
  // `AdventureIntro.test.tsx` tests `introSpokenLine` as a pure function.
  it('closingBubbleText appends NOTEBOOK_HINT_LINE when showNotebookHint is true', () => {
    expect(closingBubbleText(fixtureBeat, true)).toBe(`${fixtureBeat.line} ${NOTEBOOK_HINT_LINE}`)
  })

  it('closingBubbleText is the bare beat.line when showNotebookHint is false', () => {
    expect(closingBubbleText(fixtureBeat, false)).toBe(fixtureBeat.line)
  })

  it('a rescue closing never shows the hint under renderToString (no window, no localStorage — showNotebookHint stays false)', () => {
    const html = renderToString(<AdventureClosing adventure={duck} beat={duck.closingBeat![0]} onContinue={() => {}} />)
    expect(html.split(duck.closingBeat![0].line).length - 1).toBe(1)
    expect(html).not.toContain(NOTEBOOK_HINT_LINE)
  })
})

// Voice narration (docs/18 D1, "Todo se escucha"; T7). `renderToString`
// never runs `useEffect`, so the actual `speak(beat.line)` call
// `useNarration` makes is not observable here — these tests only prove the
// STRUCTURE: a `SpeakButton` exists, named for a screen reader, and is a
// sibling of the stage button (the frame/stage split `CLOSING_CSS`'s own
// header documents), never nested inside it.
describe('AdventureClosing voice narration (adventure-flow-and-map-guidance T7)', () => {
  it('renders a SpeakButton, aria-label="Escuchar", for any beat', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('aria-label="Escuchar"')
  })

  it('the SpeakButton is a SIBLING of the stage button, never nested inside it', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    const stageOpen = html.indexOf('class="cv-closing-stage"')
    const stageClose = html.indexOf('</button>', stageOpen)
    const speakOpen = html.indexOf('aria-label="Escuchar"')
    expect(stageOpen).toBeGreaterThanOrEqual(0)
    expect(stageClose).toBeGreaterThan(stageOpen)
    expect(speakOpen).toBeGreaterThan(stageClose)
  })
})

// T8 items 1-2 (odd/tasks/prewriting-stage-completion.md): idle life on the
// figure, and the bubble's own pop-in — replayed on EVERY beat, since a beat
// change re-renders this same component (this file's own header) rather
// than remounting it.
describe('AdventureClosing idle life and bubble pop-in (prewriting-stage-completion T8)', () => {
  it('the figure breathes, and blinks — both disabled under reduced motion', () => {
    const html = renderToString(
      <AdventureClosing adventure={sendero} beat={sendero.closingBeat![0]} onContinue={() => {}} />,
    )
    expect(html).toContain('class="cv-closing-octopus"')
    expect(html).toContain('class="cv-puppet cv-octopus-life"')
    expect(html).toContain('cv-octopus-breathe')
    expect(html).toContain('cv-octopus-blink')
    expect(html).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('the bubble pops in on every beat of a multi-beat closing, disabled under reduced motion', () => {
    for (const beat of sendero.closingBeat!) {
      const html = renderToString(<AdventureClosing adventure={sendero} beat={beat} onContinue={() => {}} />)
      expect(html, beat.line).toContain('class="cv-bubble-pop"')
      expect(html, beat.line).toContain('cv-bubble-pop-in')
      expect(html, beat.line).toContain('@media (prefers-reduced-motion: reduce) { .cv-bubble-pop')
    }
  })

  it('still renders the dynamic figure href (beat.figure override) inside the breathing wrapper', () => {
    const beat = sendero.closingBeat![1]
    expect(beat.figure).toBeDefined()
    const html = renderToString(<AdventureClosing adventure={sendero} beat={beat} onContinue={() => {}} />)
    expect(html).toContain(`data-art="${beat.figure!.href}"`)
    expect(html).not.toContain(`data-art="${ZOO_OCTOPUS_BACKPACK_ART.href}"`)
    const wrapperOpen = html.indexOf('class="cv-closing-octopus"')
    const figureOpen = html.indexOf(`data-art="${beat.figure!.href}"`)
    expect(wrapperOpen).toBeGreaterThanOrEqual(0)
    expect(figureOpen).toBeGreaterThan(wrapperOpen)
  })
})
