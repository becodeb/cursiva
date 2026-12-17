// ZooMap SSR tests (zoo-map spec: "Image-to-ViewBox Transform and
// Background", "Layer Order", "HUD Captioning", "Sector Debug Overlay",
// "Fog Fade Motion", "No url(#…) References"). Node environment, no DOM —
// `renderToString` plus string assertions, the same convention
// `HomeScreen.test.tsx`/`CaptionedArt.test.tsx` already use.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import ZooMap, { FOG_OPACITY, fogClassFor, playBadgePlacement, spotlightHolePath } from './ZooMap'
import { auditCaptions } from '../detective/captionAudit'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { hitCentre, MAP_STAGE_BOX, pxToViewBoxUnits, SECTORS, type Records } from '../zoo/sectors'
import { nextJourneyStep } from '../zoo/journey'
import { ADVENTURES } from '../zoo/adventures'
import { totalStars } from '../zoo/stars'
import { notebookEntries } from '../zoo/notebook'
import { fitContentWithInsets } from '../canvas/TraceCanvas'
import { forgetSessionWritings, recordWriting } from '../zoo/notebookWriting'

function filed(...ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  // `attempts: 1` alongside `approvals: 1` — a filed level was necessarily
  // attempted at least once (the real store never files a level with zero
  // attempts). `recentlyDiscovered`'s untouched-sector preference
  // (design.md §7.2) reads `attempts`, not `approvals`, so a fixture that
  // only sets the latter would leave `entrada` reading as "never touched"
  // forever, whatever else gets filed.
  for (const id of ids) out[id] = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
  return out
}

// No `window` mocking anywhere in this file (this harness is node-env, no
// DOM, no `window` at all) — `debug` is passed as an explicit prop instead,
// the same reason `GameScreen` accepts an `initial` prop rather than making
// every caller fake a `window.location.search`.
const render = (records: Records = {}, debug?: boolean) =>
  renderToString(<ZooMap records={records} onEnter={() => {}} debug={debug} />)

/**
 * React 19's `renderToString` hoists `<link rel="preload" as="image">` hints
 * to the very front of the output for every plain `<img>` it renders (the
 * HUD's backpack/recovered-animal thumbnails) — a real SSR behaviour, not a
 * test artefact, but one that defeats a naive `indexOf` comparison between
 * an href that ALSO appears as an `<img>` elsewhere on the same page and one
 * that only ever appears as an SVG `<image>`. Stripped here the same way
 * every screen's own `visibleText` helper already strips the `<style>`
 * block: neither is part of the logical document order a layer-order
 * assertion cares about.
 */
function withoutPreloadLinks(html: string): string {
  return html.replace(/<link rel="preload"[^>]*\/>/g, '')
}

const estanque = SECTORS.find((s) => s.id === 'estanque')!

describe('ZooMap (zoo-map spec "Image-to-ViewBox Transform and Background")', () => {
  it('draws the map in stage units as a paper diorama over the grown window, with no picture', () => {
    const html = render()
    expect(html).toContain('data-art="/art/zoo-map.png"')
    expect(html).not.toContain('href="/art/zoo-map.png"')
    expect(html).not.toContain('href="/art/zoo-fog-')
    expect(html).not.toContain('href="/art/zoo-octopus-print.png"')
  })

  it('the outer background is the measured green, never white', () => {
    const html = render()
    // Scoped to the background rect itself (design.md §7's letterbox-fill
    // decision) rather than a blanket ban on white anywhere on the screen:
    // the spotlight's own play badge (T4, `docs/18` D5) is legitimately
    // white (its ring stroke and triangle), the same way the HUD's own
    // white lettering elsewhere was already never in scope for this claim.
    const backgroundRect = html.match(/<rect x="0" y="0" width="1000" height="600" fill="[^"]*"/)?.[0]
    expect(backgroundRect).toContain('fill="#76B56A"')
    expect(backgroundRect).not.toContain('fill="#fff')
    expect(backgroundRect).not.toContain('fill="white"')
  })
})

describe('ZooMap (layer order)', () => {
  it('map precedes fog, which precedes recovered-animal images', () => {
    const html = withoutPreloadLinks(render(filed('duck-trail4')))
    const mapAt = html.indexOf('/art/zoo-map.png')
    const fogAt = html.indexOf('/art/zoo-fog-')
    const animalAt = html.indexOf('/art/animal-pato.png')
    expect(mapAt).toBeGreaterThan(-1)
    expect(fogAt).toBeGreaterThan(mapAt)
    expect(animalAt).toBeGreaterThan(fogAt)
  })

  it('each closed sector fades its fog once as a group, so overlapping patches never stack darker (video findings T7)', () => {
    const html = render()
    const groups = [...html.matchAll(/<g[^>]*data-fog-group="([^"]+)"[^>]*opacity="([\d.]+)"/g)]
    expect(groups.length).toBeGreaterThan(0)
    for (const [, , opacity] of groups) expect(Number(opacity)).toBe(FOG_OPACITY)
    // Light enough that the map reads, heavy enough that it still looks hidden.
    expect(FOG_OPACITY).toBeGreaterThanOrEqual(0.5)
    expect(FOG_OPACITY).toBeLessThanOrEqual(0.8)
    // The patches themselves carry no opacity of their own.
    expect(html).not.toMatch(/<g[^>]*data-fog-sector="[^"]+"[^>]*opacity=/)
  })

  it('the sectors closed on a fresh install carry fog; entrada, open from the start, does not (row D)', () => {
    // Row D re-shuffles which sector is the open one (design.md §7.1,
    // amendment A4): `entrada` is now `alwaysOpen` (there is nowhere else
    // to start) and the estanque moves OFF `alwaysOpen` onto
    // `isFiled(records, 'sand4')` — so on a FRESH install the closed set is
    // `bosque`/`montanas`/`arena`/`nocturna`/`estanque`, not `entrada`.
    // Computed from the registry itself, rather than a hand-counted
    // literal, so this cannot silently drift from `sectors.ts`'s own data —
    // the per-sector patch count and its junction-patch construction are
    // already proven in `sectors.test.ts`; this only pins that the screen
    // draws every patch the registry declares for the sectors actually
    // closed right now.
    const html = render()
    const sectorsWithFog = new Set(
      [...html.matchAll(/data-fog-sector="([^"]+)"/g)].map((m) => m[1]),
    )
    const closedOnFreshInstall = SECTORS.filter((s) => s.hit && !s.unlockedWhen({}))
    expect([...sectorsWithFog].sort()).toEqual(closedOnFreshInstall.map((s) => s.id).sort())
    expect(sectorsWithFog.has('entrada')).toBe(false)
    expect(sectorsWithFog.has('estanque')).toBe(true)
    const declared = closedOnFreshInstall.reduce((n, sector) => n + sector.fog.length, 0)
    expect([...html.matchAll(/data-fog-sector="/g)]).toHaveLength(declared)
  })

  /* Row C regression, found by reading `capturas/pasoC/`. The fog layer used
   * to filter on `fog.length > 0` alone, which agreed with openness only
   * because every sector was either always-open (the estanque, whose `fog` is
   * `[]` for exactly that reason) or always-closed. Montañas is the first
   * sector with a CONDITIONAL unlock, so the old filter left its cloud
   * painted over a sector whose hit was already live and tappable — the map
   * said "not yet" about something the child had just earned. */
  it("montañas' fog lifts once duck-trail4 is filed, because its unlock is conditional", () => {
    const closed = new Set(
      [...render().matchAll(/data-fog-sector="([^"]+)"/g)].map((m) => m[1]),
    )
    expect(closed.has('montanas')).toBe(true)

    const opened = new Set(
      [...render(filed('duck-trail4')).matchAll(/data-fog-sector="([^"]+)"/g)].map((m) => m[1]),
    )
    expect(opened.has('montanas')).toBe(false)
    // Only montañas moves — every other fogged sector is still closed.
    expect([...opened].sort()).toEqual([...closed].filter((id) => id !== 'montanas').sort())
  })

  it('every fogged sector is exactly a closed one, for both inputs', () => {
    for (const records of [{}, filed('duck-trail4')]) {
      const html = render(records)
      const fogged = new Set(
        [...html.matchAll(/data-fog-sector="([^"]+)"/g)].map((m) => m[1]),
      )
      for (const sector of SECTORS) {
        if (sector.fog.length === 0) continue
        expect(fogged.has(sector.id), `${sector.id} fog vs open`).toBe(
          !sector.unlockedWhen(records),
        )
      }
    }
  })

  it('the duck appears only once duck-trail4 is filed', () => {
    expect(render()).not.toContain('/art/animal-pato.png')
    expect(render(filed('duck-trail4'))).toContain('/art/animal-pato.png')
  })

  // The prologue's promise, kept (`promised-animals` P2-P4): all three
  // rescued animals stand at the ENTRANCE, not at the sector their own
  // adventure plays in — `sectors.test.ts`'s own "Recovered Animal
  // Placement" describe block proves the underlying `animalPlacements`
  // logic in full; this only proves the map actually renders it.
  it('the fish, turtle and monkey each appear only once their own last level is filed, all at the entrance', () => {
    expect(render()).not.toContain('/art/animal-pez.png')
    expect(render(filed('f2-agua4'))).toContain('/art/animal-pez.png')
    expect(render()).not.toContain('/art/animal-tortuga.png')
    expect(render(filed('turtle4'))).toContain('/art/animal-tortuga.png')
    // [T49, `docs/23` D4] The monkey is real art now (it used to stand as a
    // drawn paw badge in place of its placeholder sign block).
    expect(render()).not.toContain('/art/animal-mono.png')
    expect(render(filed('monkey4'))).toContain('/art/animal-mono.png')
  })
})

describe('ZooMap (the way back to the picker)', () => {
  const withChild = () =>
    renderToString(
      <ZooMap records={{}} onEnter={() => {}} child={{ animal: 'gato', colour: 'azul' }} onChangeChild={() => {}} />,
    )
  it('shows a change-child button with the child animal when a profile is playing', () => {
    const html = withChild()
    expect(html).toContain('data-change-child')
    expect(html).toContain('aria-label="Cambiar de niño o niña"')
  })
  it('shows no button on a review link (no profile)', () => {
    expect(render()).not.toContain('data-change-child')
  })
  it('the button sits in the HUD, not over the map art', () => {
    const html = withChild()
    expect(html.indexOf('data-change-child')).toBeGreaterThan(html.indexOf('class="cv-zoo-hud"'))
  })
})

describe('ZooMap (HUD is DOM, outside the svg)', () => {
  it('HUD nodes are siblings of, not children of, the svg', () => {
    const html = render()
    const svgClose = html.indexOf('</svg>')
    // The exact CLASS ATTRIBUTE, not the bare substring — `.cv-zoo-hud { }`
    // also appears inside the scoped `<style>` block, well before `</svg>`.
    const hudAt = html.indexOf('class="cv-zoo-hud"')
    expect(svgClose).toBeGreaterThan(-1)
    expect(hudAt).toBeGreaterThan(svgClose)
  })

  it('auditCaptions reports zero uncaptioned words and zero imageless containers', () => {
    const html = render()
    const audit = auditCaptions(html)
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })

  it('a hand-built bare word outside any licensed container fails the same assertion (falsifiability)', () => {
    const bare = '<main><div>12</div></main>'
    const audit = auditCaptions(bare)
    expect(audit.uncaptioned).not.toEqual([])
  })

  // [T23, `odd/tasks/prewriting-stage-completion.md`, `docs/19` §5.2
  // decision 2(a)] The star pill is hidden in this stage —
  // `STARS_VISIBLE_IN_HUD` (`zoo/stars.ts`) gates it off — even though
  // `totalStars` above still computes a real, non-zero number for these
  // very same filed records (`zoo/stars.test.ts` proves the derivation
  // itself is untouched).
  it('never renders the star pill while STARS_VISIBLE_IN_HUD is off, though stars are still being earned', () => {
    const records = filed(...estanque.adventureIds)
    expect(totalStars(records)).toBeGreaterThan(0)
    const html = render(records)
    expect(html).not.toContain('/art/zoo-star.png')
    expect(html).not.toContain('cv-zoo-hud-right"')
  })

  // T23: the backpack pill is now a real button that opens the notebook —
  // closed by default (no `DetectiveNotebook` markup on a fresh mount), and
  // no "recovered animals" row duplicating what the map itself already
  // draws (`docs/19` §5.3: "el mapa y la libreta ya lo dicen").
  it('renders the backpack as an openable button, with no notebook open and no recovered-animals HUD row by default', () => {
    const html = render(filed('duck-trail4'))
    expect(html).toContain('aria-label="Abrir la libreta del detective"')
    // T31 (notebook discoverability): under `renderToString` there is no
    // `window`/`localStorage` (`screen/notebookDiscovery.ts`'s own
    // `hasOpenedNotebookOnce` reads `false` for a null storage), so a fresh
    // render with at least one rescued animal always shows the PERSISTENT
    // pulse — the exact "nobody has discovered the notebook yet" state a
    // real first visit is in. The dedicated `describe` block below covers
    // every other discoverability case.
    expect(html).toContain('class="cv-zoo-hud-left cv-zoo-hud-left--pulse"')
    expect(html).not.toContain('class="cv-notebook"')
    expect(html).not.toContain('class="cv-zoo-hud-mid"')
  })

  // T7 (docs/18 D1/§3 "Todo se escucha"): the persisted mute switch. There is
  // no `window`/`localStorage` in this harness, so `VoiceToggle`'s own lazy
  // `useState` initializer reads the DEFAULT settings (`{ muted: false }`,
  // `voice/narrator.ts`'s own `loadVoiceSettings`) — the same aria-label a
  // real first visit (nothing persisted yet) would show.
  it('renders the voice toggle beside the star pill, unmuted by default', () => {
    const html = render()
    expect(html).toContain('aria-label="Silenciar la voz"')
    // Beside the star pill's own slot, not inside `.cv-zoo-hud-left`/`-mid`.
    expect(html.indexOf('aria-label="Silenciar la voz"')).toBeGreaterThan(
      html.indexOf('class="cv-zoo-hud-right-group"'),
    )
  })
})

describe('ZooMap (debug overlay, zoo-map spec "Sector Debug Overlay")', () => {
  it('paints nothing red when the flag is off', () => {
    expect(render({}, false)).not.toContain('#ff0000')
  })

  it('paints every hit and animalSpot in translucent red when the flag is on, and adds no caption word', () => {
    const html = render({}, true)
    expect(html).toContain('#ff0000')
    // Six hits (five closed + the estanque) plus the plaza reference rect.
    expect(html.match(/<rect[^>]*fill="#ff0000"/g)?.length).toBe(7)
    // One translucent marker per sector WITH a hit (the six that have one).
    expect(html.match(/<circle[^>]*fill="#ff0000"/g)?.length).toBe(6)
    const audit = auditCaptions(html)
    expect(audit.uncaptioned).toEqual([])
  })
})

describe('ZooMap (fog fade class, zoo-map spec "Fog Fade Motion")', () => {
  // Under the CURRENT registry the estanque never carries fog (it starts
  // open, D4), so this scenario cannot be observed via a full render today
  // — see `fogClassFor`'s own comment. Tested directly against the pure
  // function instead, which is the exact logic the render loop calls.
  it('applies the fade class only to the discovered sector', () => {
    const bosque = SECTORS.find((s) => s.id === 'bosque')!
    expect(fogClassFor('bosque', bosque)).toContain('cv-zoo-fog-lift')
    expect(fogClassFor('arena', bosque)).not.toContain('cv-zoo-fog-lift')
    expect(fogClassFor('bosque', null)).not.toContain('cv-zoo-fog-lift')
  })

  it('the reduced-motion rule disables the animation', () => {
    const html = render()
    expect(html).toContain('prefers-reduced-motion: reduce')
    expect(html).toContain('animation: none')
  })
})

describe('ZooMap (D6: no url(#…) anywhere)', () => {
  it('renders zero url(# occurrences and no defs/mask/clipPath/pattern', () => {
    const html = render(filed(...estanque.adventureIds), true)
    expect(html).not.toContain('url(#')
    expect(html).not.toContain('<defs')
    expect(html).not.toContain('<mask')
    expect(html).not.toContain('<clipPath')
    expect(html).not.toContain('<pattern')
  })
})

describe('ZooMap bubble (zoo-map spec "Octopus Phrase Reads as a Closing")', () => {
  it('reads the onward phrase and the print art before duck-trail4 is filed', () => {
    const html = render()
    expect(html).toContain('¡Mirá! Las huellas van hacia allá. ¿Vamos?')
    expect(html).toContain('/art/zoo-octopus-print.png')
    expect(html).not.toContain('¡Encontramos al pato!')
  })

  // [Superseded by T8, docs/18 §4.7 item 1] Before T8, this exact fixture
  // (duck-trail4 filed without 1-3, e.g. by the dev seed) surfaced the
  // duck's own rescue LINE on the map bubble via `mapBubble`'s
  // most-recently-recovered-animal lookup, because `recentlyDiscovered`
  // landed back on the estanque (duck-trail1..3 still unfiled). T8 moves
  // every rescue onto its own closing screen and makes the ongoing bubble
  // say ONWARD whenever a journey step exists — and one does here (the
  // duck's own trail is not finished) — so the bubble no longer echoes the
  // rescue at all, regardless of which sector it is about.
  it('reads onward, never the duck rescue line, while duck-trail4 is filed but the duck row is not yet finished', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const records: Records = {
      ...filed(...entrada.adventureIds, 'duck-trail4'),
      'sheep-hill1': { ...EMPTY_RECORD, attempts: 1 },
    }
    const html = render(records)
    expect(html).not.toContain('¡Encontramos al pato! Ya está en su laguna.')
    expect(html).toContain('¡Mirá! Las huellas van hacia allá. ¿Vamos?')
  })

  it('keeps auditCaptions green before and after the duck is recovered', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const records: Records = {
      ...filed(...entrada.adventureIds, 'duck-trail4'),
      'sheep-hill1': { ...EMPTY_RECORD, attempts: 1 },
    }
    expect(auditCaptions(render()).uncaptioned).toEqual([])
    expect(auditCaptions(render(records)).uncaptioned).toEqual([])
  })

  // The documented defect (adventure-flow-and-map-guidance T4,
  // `odd/tasks/adventure-flow-and-map-guidance.md` "2026-09-23"): once the
  // sheep is done, the pre-T4 bubble (fed `recentlyDiscovered`) kept saying
  // "¡Encontramos al pato!" because the estanque still had unfinished work
  // of its own (the medusa/dolphin blocks), ahead of montañas in registry
  // order. T4 fixed WHICH SECTOR the bubble talks about (the spotlight
  // target); T8 (docs/18 §4.7 item 1) goes further and stops the ongoing
  // bubble from repeating ANY rescue at all while a journey step remains —
  // the sheep's own rescue is now told once, by its own closing screen, the
  // instant sheep-hill4 is filed, so the map bubble reads onward toward the
  // llama instead of re-announcing the sheep every time the child looks at
  // the map afterward.
  it('after the sheep is done, the bubble reads onward toward the llama — it repeats neither the duck nor the sheep rescue', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const records: Records = filed(
      ...entrada.adventureIds,
      'duck-trail1',
      'duck-trail5',
      'duck-trail2',
      'duck-trail6',
      'duck-trail3',
      'duck-trail4',
      'sheep-hill1',
      'sheep-hill2',
      'sheep-hill3',
      'sheep-hill4',
    )
    const html = render(records)
    expect(html).not.toContain('¡Encontramos al pato!')
    expect(html).not.toContain('¡Juntamos las ovejas!')
    expect(html).toContain('¡Mirá! Las huellas van hacia allá. ¿Vamos?')
  })

  // The orchestrator's own literal repro (T8 brief): after the bee, the
  // spotlight sits back on the estanque for its medusa block — a sector
  // holding the duck's own long-finished rescue — and the pre-T8 bubble
  // announced that old rescue again ("stale news"). `isSpotlightTarget`
  // makes the bubble onward-only whenever a journey step remains, so the
  // estanque's own medusa/dolphin work still ahead never resurrects the
  // duck's rescue line.
  it('after the bee is done, the bubble reads onward for the estanque — not the long-ago duck rescue', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const montanas = SECTORS.find((s) => s.id === 'montanas')!
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    const arena = SECTORS.find((s) => s.id === 'arena')!
    const bosque = SECTORS.find((s) => s.id === 'bosque')!
    const records: Records = filed(
      ...entrada.adventureIds,
      'duck-trail1',
      'duck-trail5',
      'duck-trail2',
      'duck-trail6',
      'duck-trail3',
      'duck-trail4',
      ...montanas.adventureIds,
      ...nocturna.adventureIds,
      ...arena.adventureIds,
      ...bosque.adventureIds,
    )
    const html = render(records)
    expect(html).not.toContain('¡Encontramos al pato!')
    expect(html).toContain('¡Mirá! Las huellas van hacia allá. ¿Vamos?')
  })
})

describe('ZooMap bubble interactivity (T4: dismissible, re-openable)', () => {
  it('the bubble is a dismiss button, and the Pulpito is a keyboard-accessible re-open control', () => {
    const html = render()
    expect(html).toContain('aria-label="Cerrar el mensaje del Pulpito"')
    expect(html).toContain('aria-label="Pulpito: escuchar de nuevo"')
    // The octopus control carries its own role/tabIndex, the same pattern
    // the sector hits use — asserted narrowly against ITS OWN class so this
    // cannot pass merely because a sector control happens to exist too.
    const octopusControlAt = html.indexOf('class="cv-zoo-octopus-control"')
    expect(octopusControlAt).toBeGreaterThan(-1)
    const octopusTag = html.slice(html.lastIndexOf('<g', octopusControlAt), octopusControlAt + 200)
    expect(octopusTag).toContain('role="button"')
    expect(octopusTag).toContain('tabindex="0"')
  })
})

describe('spotlightHolePath (T4, D5)', () => {
  const hit = { x: 100, y: 50, w: 200, h: 120 }

  it('starts with the outer 1000x600 rect and follows with an ellipse hole centred on the hit', () => {
    const d = spotlightHolePath(hit)
    expect(d.startsWith('M 0 0 H 1000 V 600 H 0 Z')).toBe(true)
    // Two arcs draw the closed ellipse (design: "one path, two A commands").
    expect(d.match(/A /g)).toHaveLength(2)
    const { x: cx, y: cy } = hitCentre(hit)
    expect(d).toContain(`${cx - (hit.w / 2 + 30)} ${cy}`)
  })

  it('the hole grows with a wider pad, and shrinks with a narrower one', () => {
    const wide = spotlightHolePath(hit, 60)
    const narrow = spotlightHolePath(hit, 5)
    const { x: cx } = hitCentre(hit)
    // The ellipse's own leftmost x (`cx - rx`) moves further from the
    // centre as the pad grows.
    expect(wide).toContain(`${cx - (hit.w / 2 + 60)}`)
    expect(narrow).toContain(`${cx - (hit.w / 2 + 5)}`)
  })
})

describe('ZooMap spotlight (T4, D5: exactly one place highlighted)', () => {
  it('on a fresh install, the entrance alone carries the spotlight and the next-sector hook', () => {
    const html = render()
    expect(html).toContain('data-spotlight="true"')
    expect(html).toContain('data-next-sector="true"')
    const marked = [...html.matchAll(/data-sector-control="([^"]+)"[^>]*data-next-sector="true"/g)]
    // `data-next-sector` sits right after `data-sector-control` in source
    // order (`ZooMap.tsx`), so this also pins WHICH sector carries it.
    expect(marked).toHaveLength(1)
    expect(marked[0][1]).toBe('entrada')
  })

  // The same fixture and claim as the bubble regression above, checked at
  // the QA-hook level: the spotlight — not just the bubble's words — must
  // move on to montañas rather than lingering on the estanque.
  it('after the sheep is done, the spotlight (and its next-sector hook) moves to montañas', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const records: Records = filed(
      ...entrada.adventureIds,
      'duck-trail1',
      'duck-trail5',
      'duck-trail2',
      'duck-trail6',
      'duck-trail3',
      'duck-trail4',
      // [`docs/25` 4.6] The duck's letters come before the mountains on the story.
      ...ADVENTURES.find((row) => row.id === 'letters-mn')!.levelIds,
      'sheep-hill1',
      'sheep-hill2',
      'sheep-hill3',
      'sheep-hill4',
    )
    const html = render(records)
    const marked = [...html.matchAll(/data-sector-control="([^"]+)"[^>]*data-next-sector="true"/g)]
    expect(marked).toHaveLength(1)
    expect(marked[0][1]).toBe('montanas')
  })

  it('once every sector the ladder reaches is fully filed, there is nothing left to spotlight', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const estanque = SECTORS.find((s) => s.id === 'estanque')!
    const montanas = SECTORS.find((s) => s.id === 'montanas')!
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    const arena = SECTORS.find((s) => s.id === 'arena')!
    const bosque = SECTORS.find((s) => s.id === 'bosque')!
    const html = render(
      filed(
        ...entrada.adventureIds,
        ...estanque.adventureIds,
        ...montanas.adventureIds,
        ...nocturna.adventureIds,
        ...arena.adventureIds,
        ...bosque.adventureIds,
      ),
    )
    expect(html).not.toContain('data-spotlight')
    expect(html).not.toContain('data-next-sector')
  })
})

// The finale (promised-animals task B, docs/18 §4 "cumplir la promesa del
// prólogo"): before this, the exact fixture below rendered NO bubble at all
// — `bubbleSector` fell through to `discovered` (`recentlyDiscovered`), which
// is ALSO `null` once nothing is untouched and nothing has unfiled work left
// (the same state the spotlight test above already proves has no journey
// step). `allLevelIds` is derived from `ADVENTURES` itself, never a second
// hardcoded id list — `everyAdventureFiled`'s own discipline, restated here.
describe('ZooMap finale (promised-animals task B: the story has an ending)', () => {
  const allLevelIds = ADVENTURES.flatMap((a) => a.levelIds)

  it('shows the caretaker\'s own closing line once every adventure is filed', () => {
    const html = render(filed(...allLevelIds))
    expect(html).toContain('¡Ya escribiste los carteles! Pronto encontramos más letras.')
  })

  // T36 follow-up (docs/18 D3, again): the finale bubble used to carry
  // ZOO_CARETAKER_ART — the SAME caretaker already standing full-body at
  // PLAZA_CENTRE right below the bubble (as OCTOPUS_ART, T36's own earlier
  // fix) — the exact duplicate D3 already removed from the prologue.
  it('never repeats the caretaker inside the finale bubble (docs/18 D3)', () => {
    const html = render(filed(...allLevelIds))
    expect(html).not.toContain('/art/zoo-octopus-caretaker.png')
    // The one standing figure is the detective (his own lens), not the
    // mochila-only figure — proven already by the dedicated test below, but
    // restated here so this test alone documents "one octopus picture, not
    // two" for the finale as a whole.
    expect(html).toContain('/art/carrier-octopus.png')
    expect(html).not.toContain('/art/zoo-octopus-backpack.png')
  })

  it('does not show the finale merely because a single level anywhere is still missing', () => {
    const lastLevel = ADVENTURES[ADVENTURES.length - 1].levelIds.at(-1)!
    const almostEverything = allLevelIds.filter((id) => id !== lastLevel)
    const html = render(filed(...almostEverything))
    expect(html).not.toContain('¡Ya escribiste los carteles!')
    expect(html).not.toContain('/art/zoo-octopus-caretaker.png')
  })

  it('carries no spotlight or next-sector hook in the finale state', () => {
    const html = render(filed(...allLevelIds))
    expect(html).not.toContain('data-spotlight')
    expect(html).not.toContain('data-next-sector')
  })

  it('still shows a short star burst — the finale reuses RescueCelebration, not a bespoke flourish', () => {
    const html = render(filed(...allLevelIds))
    expect(html).toContain('cv-rescue-celebration')
    const starCount = html.match(/data-art="\/art\/zoo-star\.png"/g)?.length ?? 0
    expect(starCount).toBeGreaterThan(0)
  })

  it('the finale bubble stays dismissible, exactly like every other bubble state', () => {
    const html = render(filed(...allLevelIds))
    expect(html).toContain('aria-label="Cerrar el mensaje del Pulpito"')
  })

  it('keeps auditCaptions green at the finale', () => {
    expect(auditCaptions(render(filed(...allLevelIds))).uncaptioned).toEqual([])
  })

  it('introduces no url(#…) reference of its own', () => {
    const html = render(filed(...allLevelIds), true)
    expect(html).not.toContain('url(#')
  })

  // T36 (odd/tasks/prewriting-stage-completion.md, "the ending in the new
  // style"): the plaza's own standing Pulpito — already centre-stage by
  // construction, PLAZA_CENTRE sits within a few units of the 1000×600
  // stage's own centre (sectors.ts) — becomes the detective with his own
  // lens (OCTOPUS_ART, "carrier-octopus.png", already shipped for
  // LevelPlay's own carrier) once the finale is reached, instead of the
  // mochila-only figure he wears during ordinary play.
  it('stands in the plaza as the detective with his own lens once the finale is reached', () => {
    const html = render(filed(...allLevelIds))
    expect(html).toContain('/art/carrier-octopus.png')
    expect(html).not.toContain('/art/zoo-octopus-backpack.png')
  })

  it('keeps the ordinary mochila octopus in the plaza during any non-finale state', () => {
    const html = render(filed('duck-trail4'))
    expect(html).toContain('/art/zoo-octopus-backpack.png')
    expect(html).not.toContain('/art/carrier-octopus.png')
  })

  // "the notebook shown complete if cheap": the notebook needs no special
  // finale-only code path — `notebookEntries` is derived straight from
  // `records`, so once every adventure is filed, opening it (unchanged,
  // via the backpack pill) already shows every animal rescued, with no
  // silhouette or placeholder card left. Checked directly against the pure
  // function rather than by forcing `notebookOpen` open in this SSR-only
  // render, which never runs the effects that state depends on.
  it('the notebook is already complete at the finale — no code path needed to force it open', () => {
    const entries = notebookEntries(filed(...allLevelIds))
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every((entry) => entry.rescued)).toBe(true)
  })
})

describe('ZooMap accessibility (finish-mvp-roadmap U5)', () => {
  it('replaces the miniaturized map with rotate guidance on narrow portrait screens', () => {
    const html = render()
    expect(html).toContain('@media (max-width: 559px) and (orientation: portrait)')
    expect(html).toContain('.cv-zoo-stage { display: none; }')
    expect(html).toContain('class="cv-zoo-portrait-guidance"')
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-label="Girá el dispositivo.')
  })

  it('exposes open sectors as named keyboard-focusable controls with status', () => {
    const html = renderToString(<ZooMap records={filed('sand4')} onEnter={() => {}} freeRoam />)
    expect(html).toContain('role="button"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain('aria-label="Entrar a Estanque')
    expect(html).toContain('aria-describedby="cv-zoo-status"')
    expect(html).toContain('id="cv-zoo-status"')
  })

  it('linear journey: only the next stop is announced as a button, the others are hidden from assistive tech', () => {
    const records = filed('sand4')
    const next = nextJourneyStep(records)!.sector.id
    const html = renderToString(<ZooMap records={records} onEnter={() => {}} freeRoam={false} />)
    const controls = [...html.matchAll(/<g [^>]*data-sector-control="([^"]+)"[^>]*>/g)]
    expect(controls.length).toBeGreaterThan(1)
    for (const [tag, id] of controls) {
      if (id === next) {
        expect(tag).toContain('role="button"')
        expect(tag).toContain('aria-label="Entrar a ')
      } else {
        expect(tag).not.toContain('role="button"')
        expect(tag).not.toContain('tabindex')
        expect(tag).toContain('aria-hidden="true"')
      }
    }
  })

  it('keeps closed and scenery sectors out of the tab order', () => {
    const html = render()
    const focusableSectors = [...html.matchAll(/data-sector-control="([^"]+)"/g)].map((m) => m[1])
    expect(focusableSectors).toEqual(['entrada'])
    expect(focusableSectors).not.toContain('sendero')
  })
})

// T8 items 2-3 (odd/tasks/prewriting-stage-completion.md): the Pulpito
// bubble's own pop-in, and the star pill's pop+sparkle. `renderToString`
// never runs `useEffect` (this file's own header repeats the limitation
// every other describe block above already states), so the session memory
// `starsIncreased` compares against (`zoo/stars.ts`) is never written from
// an SSR-only test — every render in THIS file therefore sees "no earlier
// total", the documented never-flash-on-first-paint case.
describe('ZooMap bubble pop-in and star sparkle (prewriting-stage-completion T8)', () => {
  it('the bubble dismiss button pops in, disabled under reduced motion', () => {
    const html = render(filed(...estanque.adventureIds))
    expect(html).toContain('class="cv-zoo-bubble-dismiss cv-bubble-pop"')
    expect(html).toContain('cv-bubble-pop-in')
    expect(html).toContain('@media (prefers-reduced-motion: reduce) { .cv-bubble-pop')
  })

  it('the star pop/sparkle CSS exists, and is disabled under reduced motion', () => {
    const html = render()
    expect(html).toContain('cv-zoo-star-pop-scale')
    expect(html).toContain('cv-zoo-star-spark-flash')
    expect(html).toContain('.cv-zoo-star-pop > svg { animation: none; }')
    expect(html).toContain('.cv-zoo-star-spark { display: none; }')
  })

  it('never pops or sparkles the star on an ordinary render (no earlier total to compare against yet)', () => {
    const html = render(filed(...estanque.adventureIds))
    expect(html).not.toContain('cv-zoo-star-pop"')
    expect(html).not.toContain('class="cv-zoo-star-spark"')
  })
})

// The rescue flight's receiving half (prewriting-stage-completion T24,
// docs/19 section 6). `renderToString` never runs an effect (this file's
// own header repeats the limitation every describe block above already
// states), and `takeDeparture`/the flight state only ever populate from
// inside one — the pure math and the departure handoff itself are covered
// directly (`zoo/rescueFlight.test.ts`). These SSR-only tests assert the two
// things that ARE visible without a browser: the overlay never renders on
// an ordinary SSR pass (nothing pending, exactly as a real fresh mount with
// no prior departure would render), and the static stylesheet carries the
// view-transition timing override with no url(#…)/mask of its own.
describe('ZooMap rescue flight (T24)', () => {
  it('renders no flight overlay ELEMENT on an ordinary render (no departure ever recorded in this SSR-only harness) — the bare class name still appears in the static stylesheet either way, the same distinction this file\'s own star-pop tests draw', () => {
    const html = render(filed(...estanque.adventureIds))
    expect(html).not.toContain('<img class="cv-zoo-rescue-flight"')
  })

  it('carries the view-transition timing override in its own static stylesheet, scoped to the shared flight name', () => {
    const html = render()
    expect(html).toContain('::view-transition-group(cv-rescue-flight)')
    expect(html).toContain('::view-transition-old(cv-rescue-flight)')
    expect(html).toContain('::view-transition-new(cv-rescue-flight)')
    expect(html).toContain(
      '@media (prefers-reduced-motion: reduce) {\n  ::view-transition-group(cv-rescue-flight) { animation: none !important; }\n}',
    )
  })

  it('introduces no url(#…) or mask reference of its own (this file\'s own D6 ban, above)', () => {
    const html = render()
    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/)
    expect(styleMatch).not.toBeNull()
    const rescueBlock = styleMatch![1].slice(styleMatch![1].indexOf('.cv-zoo-rescue-flight'))
    expect(rescueBlock).not.toContain('url(#')
    expect(rescueBlock).not.toContain('<mask')
  })

  it('the overlay class is pointer-events: none, so a mid-flight tap always reaches the map underneath it', () => {
    const html = render()
    expect(html).toContain('.cv-zoo-rescue-flight { position: fixed; pointer-events: none;')
  })
})

// T31 (`odd/tasks/prewriting-stage-completion.md`, notebook discoverability).
// `renderToString` never runs effects (this file's own header, repeated
// throughout), so the one-shot receive bounce/badge (only ever set from the
// rescue-flight-consuming effect) never appears here — that half is exercised
// by browser QA instead. The PERSISTENT pulse, though, is a plain function of
// `recovered.length` and `notebookDiscovered`'s own lazy initializer (`false`
// under a null `window`, `screen/notebookDiscovery.ts`), both fully decided
// before the first paint — directly testable here.
// The BODY markup only (after the `<style>` block closes) — the stylesheet
// itself always mentions every one of these bare class SELECTORS (twice,
// counting each reduced-motion override), so a raw whole-HTML substring
// check can never tell "no element carries the class" apart from "some
// element does" (the same trap `DetectiveNotebook.test.tsx`'s own
// `bodyOf` helper exists for).
function bodyOf(html: string): string {
  const closeStyle = html.indexOf('</style>')
  return closeStyle >= 0 ? html.slice(closeStyle + '</style>'.length) : html
}

describe('ZooMap backpack discoverability (T31)', () => {
  it('shows no pulse on a fresh install with nothing rescued yet (nothing to discover)', () => {
    const html = render()
    expect(bodyOf(html)).toContain('class="cv-zoo-hud-left"')
    expect(bodyOf(html)).not.toContain('cv-zoo-hud-left--pulse')
  })

  it('shows the persistent pulse once at least one animal has been rescued (renderToString: notebook always reads as undiscovered)', () => {
    const html = render(filed(...estanque.adventureIds))
    expect(bodyOf(html)).toContain('class="cv-zoo-hud-left cv-zoo-hud-left--pulse"')
  })

  it('never renders the one-shot receive class or its badge on an ordinary render (no departure consumed, effects never run under renderToString)', () => {
    const html = render(filed(...estanque.adventureIds))
    expect(bodyOf(html)).not.toContain('cv-zoo-backpack-receive')
    expect(bodyOf(html)).not.toContain('cv-zoo-backpack-badge')
  })

  it('carries reduced-motion overrides for the pulse, the receive bounce, and the badge — none of them loop forever once reduced', () => {
    const html = render()
    expect(html).toContain(
      '@media (prefers-reduced-motion: reduce) {\n  .cv-zoo-hud-left--pulse { animation: none; box-shadow: 0 0 0 4px rgba(242, 211, 119, 0.9); }\n}',
    )
    expect(html).toContain('@media (prefers-reduced-motion: reduce) { .cv-zoo-backpack-receive { animation: none; } }')
    expect(html).toContain('@media (prefers-reduced-motion: reduce) { .cv-zoo-backpack-badge { animation: none; } }')
  })

  it('introduces no url(#…) or mask reference of its own', () => {
    const html = render(filed(...estanque.adventureIds))
    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/)
    expect(styleMatch).not.toBeNull()
    const block = styleMatch![1].slice(styleMatch![1].indexOf('.cv-zoo-hud-left--pulse'))
    expect(block).not.toContain('url(#')
    expect(block).not.toContain('<mask')
  })
})

describe('ZooMap full-bleed viewBox (T32, prewriting-stage-completion.md): SSR baseline', () => {
  it('renders the plain 1000x600 stage server-side — no container size is ever measurable under renderToString, so displayBounds falls back to MAP_STAGE_BOX byte-identically to before T32', () => {
    const html = render()
    expect(html).toContain('viewBox="0 0 1000 600"')
    // The background rect and the map image are sized to the SAME box.
    expect(html).toContain('<rect x="0" y="0" width="1000" height="600"')
  })
})

describe('spotlightHolePath outer param (T32): the dim layer covers whatever box is actually drawn', () => {
  const hit = { x: 100, y: 50, w: 200, h: 120 }

  it('defaults to MAP_STAGE_BOX — byte-identical to the pre-T32 fixed 1000x600 outer rect', () => {
    expect(spotlightHolePath(hit)).toBe(spotlightHolePath(hit, 30, { x: 0, y: 0, width: 1000, height: 600 }))
    expect(spotlightHolePath(hit).startsWith('M 0 0 H 1000 V 600 H 0 Z')).toBe(true)
  })

  it('grows the outer rect to a wider/taller/off-origin displayBounds, keeping the SAME hole', () => {
    const grown = spotlightHolePath(hit, 30, { x: 0, y: -75, width: 1000, height: 750 })
    expect(grown.startsWith('M 0 -75 H 1000 V 675 H 0 Z')).toBe(true)
    // The hole itself (everything after the outer rect's own "Z") is
    // unaffected by the outer box growing — only the dimmed AREA changes.
    const plain = spotlightHolePath(hit)
    const plainHole = plain.slice(plain.indexOf('Z') + 1)
    const grownHole = grown.slice(grown.indexOf('Z') + 1)
    expect(grownHole).toBe(plainHole)
  })
})

describe('playBadgePlacement (T32, N4: the play badge must never sit on top of a rescued animal)', () => {
  it('stays at the hit centre when nothing occupies it (the pre-T32 placement, unchanged)', () => {
    const hit = { x: 100, y: 50, w: 200, h: 120 }
    expect(playBadgePlacement(hit, [])).toEqual(hitCentre(hit))
  })

  it('moves off-centre when an animal box sits on the hit centre, landing clear of it', () => {
    const hit = { x: 660, y: 68, w: 280, h: 200 } // ESTANQUE_HIT
    const centre = hitCentre(hit)
    const animalBox = { x: centre.x - 40, y: centre.y - 40, w: 80, h: 80 }
    const placed = playBadgePlacement(hit, [animalBox])
    expect(placed).not.toEqual(centre)
    const overlapX = Math.min(placed.x + 30, animalBox.x + animalBox.w) - Math.max(placed.x - 30, animalBox.x)
    const overlapY = Math.min(placed.y + 30, animalBox.y + animalBox.h) - Math.max(placed.y - 30, animalBox.y)
    expect(Math.max(0, overlapX) * Math.max(0, overlapY)).toBe(0)
  })

  it("N4's own named example: the estanque's hit centre and the duck's own box (`animalPlacements`) genuinely overlap before this fix, and playBadgePlacement resolves it", () => {
    const hit = estanque.hit!
    const duck = { id: 'pato' as const, dx: 0, dy: 0, size: 96, appearsWhen: [] }
    const duckArt = { w: 368, h: 448 } // ZOO_ANIMAL_ART.pato, STANDING_GRIP
    const centre = hitCentre(hit)
    const spot = estanque.animalSpot
    const width = (duck.size * duckArt.w) / duckArt.h
    const duckBox = { x: spot.x + duck.dx - width / 2, y: spot.y + duck.dy - duck.size, w: width, h: duck.size }
    // Confirms the bug this task fixes: the OLD placement (bare hit centre)
    // really did overlap the duck's own box.
    const oldOverlapX = Math.min(centre.x + 30, duckBox.x + duckBox.w) - Math.max(centre.x - 30, duckBox.x)
    const oldOverlapY = Math.min(centre.y + 30, duckBox.y + duckBox.h) - Math.max(centre.y - 30, duckBox.y)
    expect(Math.max(0, oldOverlapX) * Math.max(0, oldOverlapY)).toBeGreaterThan(0)
    const placed = playBadgePlacement(hit, [duckBox])
    const newOverlapX = Math.min(placed.x + 30, duckBox.x + duckBox.w) - Math.max(placed.x - 30, duckBox.x)
    const newOverlapY = Math.min(placed.y + 30, duckBox.y + duckBox.h) - Math.max(placed.y - 30, duckBox.y)
    expect(Math.max(0, newOverlapX) * Math.max(0, newOverlapY)).toBe(0)
  })

  it('still resolves to a real point when every ring candidate and the centre overlap something (least-overlap fallback, never undefined)', () => {
    const hit = { x: 0, y: 0, w: 100, h: 100 }
    // A single huge obstacle covering the whole ring's own bounding box —
    // every candidate, including the centre, overlaps it.
    const everywhere = { x: -1000, y: -1000, w: 3000, h: 3000 }
    const placed = playBadgePlacement(hit, [everywhere])
    expect(Number.isFinite(placed.x)).toBe(true)
    expect(Number.isFinite(placed.y)).toBe(true)
  })

  // T36 (odd/tasks/prewriting-stage-completion.md): "the badge's right side
  // at the screen's right border" — measured at 1024×768 on the lagoon
  // (estanque). Reproduces the defect with the OLD two-argument call (no
  // `outer`/`edgeMargin`, this function's own byte-identical default), then
  // proves the NEW call (the exact `displayBounds`/`pxToViewBoxUnits` pair
  // `screen/ZooMap.tsx`'s own render now passes) keeps a real 12px margin at
  // all four required viewports.
  describe('never touches the viewport edge, at a real 12px margin (T36)', () => {
    const REQUIRED_VIEWPORTS: ReadonlyArray<readonly [number, number]> = [
      [1024, 768],
      [1180, 820],
      [768, 1024],
      [844, 390],
    ]
    const hit = estanque.hit!
    // A small obstacle sitting exactly on the hit's own centre — the same
    // "something occupies the centre" trigger `playBadgePlacement`'s own
    // existing tests above use — forces the ring's FIRST candidate (0°,
    // straight along +x, `BADGE_RING_ANGLES_DEG`'s own order): this is
    // EXACTLY the case that reproduced the reported defect, not the
    // untouched-centre case (which was always in-bounds).
    const centreOccupied = () => {
      const c = hitCentre(hit)
      return [{ x: c.x - 10, y: c.y - 10, w: 20, h: 20 }]
    }

    it('the OLD call (no outer/margin) really does spill past a real viewport at 1024x768 — the bug this task fixes', () => {
      const [vw] = [1024, 768]
      const displayBounds = fitContentWithInsets(MAP_STAGE_BOX, vw, 768)
      // The size the badge had when the defect was reported: this fixes that call in place.
      const placed = playBadgePlacement(hit, centreOccupied(), 30)
      // Real px position of the badge's own right edge, against the SAME
      // scale ZooMap.tsx's own svg viewBox draws at.
      const scale = vw / displayBounds.width
      const rightEdgePx = (placed.x + 30 - displayBounds.x) * scale
      // Measured: exactly 1024 — the badge's own right edge lands precisely
      // on the viewport's own right border, the reported defect verbatim.
      expect(rightEdgePx).toBeGreaterThan(vw - 1)
    })

    const BADGE_RADIUS = 40

    for (const [vw, vh] of REQUIRED_VIEWPORTS) {
      it(`viewport=${vw}x${vh}: the badge's own drawn edge clears every side by at least 12px`, () => {
        const displayBounds = fitContentWithInsets(MAP_STAGE_BOX, vw, vh)
        const edgeMargin = pxToViewBoxUnits(12, vw, displayBounds)
        const placed = playBadgePlacement(hit, centreOccupied(), undefined, undefined, displayBounds, edgeMargin)
        const scale = vw / displayBounds.width
        const leftPx = (placed.x - BADGE_RADIUS - displayBounds.x) * scale
        const rightPx = vw - (placed.x + BADGE_RADIUS - displayBounds.x) * scale
        const topPx = (placed.y - BADGE_RADIUS - displayBounds.y) * scale
        const bottomPx = vh - (placed.y + BADGE_RADIUS - displayBounds.y) * scale
        expect(leftPx, 'left').toBeGreaterThanOrEqual(12 - 1e-6)
        expect(rightPx, 'right').toBeGreaterThanOrEqual(12 - 1e-6)
        expect(topPx, 'top').toBeGreaterThanOrEqual(12 - 1e-6)
        expect(bottomPx, 'bottom').toBeGreaterThanOrEqual(12 - 1e-6)
      })
    }

    it('a real animal obstacle still gets avoided while staying in-bounds', () => {
      const [vw, vh] = [1024, 768]
      const displayBounds = fitContentWithInsets(MAP_STAGE_BOX, vw, vh)
      const edgeMargin = pxToViewBoxUnits(12, vw, displayBounds)
      const centre = hitCentre(hit)
      const animalBox = { x: centre.x - 40, y: centre.y - 40, w: 80, h: 80 }
      const placed = playBadgePlacement(hit, [animalBox], undefined, undefined, displayBounds, edgeMargin)
      const overlapX = Math.min(placed.x + BADGE_RADIUS, animalBox.x + animalBox.w) - Math.max(placed.x - BADGE_RADIUS, animalBox.x)
      const overlapY = Math.min(placed.y + BADGE_RADIUS, animalBox.y + animalBox.h) - Math.max(placed.y - BADGE_RADIUS, animalBox.y)
      expect(Math.max(0, overlapX) * Math.max(0, overlapY)).toBe(0)
      expect(placed.x - BADGE_RADIUS).toBeGreaterThanOrEqual(displayBounds.x + edgeMargin - 1e-6)
    })
  })
})

// Part 2: the rain erased the enclosure signs (`zoo/signs.ts`).
describe('ZooMap enclosure signs (part 2)', () => {
  const partOneIds = ADVENTURES.filter((a) => !a.levelIds.some((id) => id.startsWith('cartel-'))).flatMap((a) => a.levelIds)

  it('has no sign while part 1 is still going', () => {
    expect(render(filed('glass1', 'sand1'))).not.toContain('data-map-sign')
    expect(render({})).not.toContain('data-map-sign')
  })

  it('stands a blank board by the llama and the monkey when part 2 starts, and Pulpito tells the story', () => {
    const html = render(filed(...partOneIds))
    expect(html).toContain('data-map-sign="llama"')
    expect(html).toContain('data-map-sign="mono"')
    expect(html).not.toContain('data-sign-state="written"')
    expect(html).toContain('la lluvia borró los carteles')
    expect(html).not.toContain('¡Ya escribiste los carteles!')
  })

  it('shows the child ink on a sign once its level is filed and its writing is kept', () => {
    recordWriting('llama', [[{ x: 10, y: 300 }, { x: 60, y: 260 }, { x: 120, y: 330 }, { x: 200, y: 290 }]], null)
    const html = render(filed(...partOneIds, 'cartel-llama'))
    expect(html).toMatch(/data-map-sign="llama" data-sign-state="written"/)
    expect(html).toMatch(/data-map-sign="mono" data-sign-state="blank"/)
    forgetSessionWritings()
  })

  it('draws no url(#...) reference for a sign', () => {
    expect(render(filed(...partOneIds, 'cartel-llama'))).not.toMatch(/url\(#/)
  })
})
