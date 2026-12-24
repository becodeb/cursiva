// The one seam between the PNG registry and the puppets: a surface hands over the
// registry art it always used, and gets a puppet when that art has one and the PNG
// otherwise. The puppet stands in the PNG's exact box, so every placement measured
// against that box keeps working, and characters migrate one registry entry at a
// time just by adding a row to `PUPPET_FIGURES`.
import type { CSSProperties, ReactNode, Ref } from 'react'
import {
  ANIMAL_ART,
  ANIMAL_SILHOUETTE_ART,
  CARRIER_LENS_ART,
  DUCKLING_ART,
  GOAL_MEDUSA_ART,
  HEDGEHOG_ART,
  MONKEY_FAMILY_ART,
  OCTOPUS_ART,
  OCTOPUS_EMPTY_HANDED_ART,
  PROMISED_ANIMAL_ART,
  PULPITO_POSE_ART,
  SECTOR_ADVENTURE_ART,
  TRANSITION_LENS_ART,
  ZOO_ANIMAL_ART,
  ZOO_ANIMAL_SILHOUETTE_ART,
  ZOO_CARETAKER_ART,
  ZOO_OCTOPUS_BACKPACK_ART,
  type ZooAnimalId,
} from '../detective/assets'
import type { TracePaper } from '../canvas/TraceCanvas'
import type { ActName, RigState } from './actor'
import { markReach, markSizeIn, markTransform, MARK_EDGE_PAPER, MARK_EDGE_WIDTH, paperMarkFor } from './marks'
import { paperPropFor } from './props'
import { silhouetteAspect } from './silhouette'
import { SceneLayers, sceneFor } from './scene/Scene'
import type { CutScene } from './scene/engine'
import type { PuppetName } from './characters'
import Puppet, { type PuppetAccessories, type PuppetHandle } from './Puppet'
import { lookAccessories, lookColours, type PulpitoLook } from '../zoo/pulpitoLook'
import { usePulpitoLook } from './useLook'
import type { Resident } from '../zoo/residents'

export interface PuppetFigure {
  readonly name: PuppetName
  readonly accessories?: PuppetAccessories
  readonly state?: RigState
}

/** The lens comes out only where the registry's own drawing holds it. */
const PUPPET_FIGURES: ReadonlyMap<string, PuppetFigure> = new Map<string, PuppetFigure>([
  [OCTOPUS_ART.href, { name: 'pulpo', accessories: { lens: true } }],
  [OCTOPUS_EMPTY_HANDED_ART.href, { name: 'pulpo' }],
  [PULPITO_POSE_ART.points.href, { name: 'pulpo' }],
  [PULPITO_POSE_ART.cheers.href, { name: 'pulpo' }],
  [PULPITO_POSE_ART.thinks.href, { name: 'pulpo' }],
  // No backpack on the engine yet: the map's figure wears what the others wear.
  [ZOO_OCTOPUS_BACKPACK_ART.href, { name: 'pulpo' }],
  [ZOO_CARETAKER_ART.href, { name: 'pulpo' }],
  [ANIMAL_ART.pato.href, { name: 'pato' }],
  [SECTOR_ADVENTURE_ART.sheep.href, { name: 'oveja' }],
  [SECTOR_ADVENTURE_ART.llama.href, { name: 'llama' }],
  [PROMISED_ANIMAL_ART.pez.href, { name: 'pez' }],
  [GOAL_MEDUSA_ART.href, { name: 'medusa' }],
  [PROMISED_ANIMAL_ART.tortuga.href, { name: 'tortuga' }],
  [MONKEY_FAMILY_ART[0].href, { name: 'mono', state: { pose: 0 } }],
  [MONKEY_FAMILY_ART[1].href, { name: 'mono', state: { pose: 1 } }],
  [MONKEY_FAMILY_ART[2].href, { name: 'mono', state: { pose: 2 } }],
  // One rig: the spine-drawing poses are the same body with its quills down.
  [HEDGEHOG_ART.profile.href, { name: 'erizo', state: { curl: 0, quills: 0 } }],
  [HEDGEHOG_ART.curled.href, { name: 'erizo', state: { curl: 1, quills: 0 } }],
  [HEDGEHOG_ART.uncurling.href, { name: 'erizo', state: { curl: 0.85, quills: 1 } }],
  [SECTOR_ADVENTURE_ART.snakeSmall.href, { name: 'vibora', state: { length: 0 } }],
  [SECTOR_ADVENTURE_ART.snakeMedium.href, { name: 'vibora', state: { length: 1 } }],
  [SECTOR_ADVENTURE_ART.snakeLarge.href, { name: 'vibora', state: { length: 2 } }],
  [SECTOR_ADVENTURE_ART.bee.href, { name: 'abeja' }],
  [SECTOR_ADVENTURE_ART.dolphin.href, { name: 'delfin' }],
  [SECTOR_ADVENTURE_ART.snail.href, { name: 'caracol' }],
  [ANIMAL_ART.gallina.href, { name: 'gallina' }],
  [ANIMAL_ART.vaca.href, { name: 'vaca' }],
  [ANIMAL_ART.gato.href, { name: 'gato' }],
  [DUCKLING_ART[0].href, { name: 'patito', state: { pose: 0 } }],
  [DUCKLING_ART[1].href, { name: 'patito', state: { pose: 1 } }],
  [DUCKLING_ART[2].href, { name: 'patito', state: { pose: 2 } }],
  // See-through: whatever is under the fingertip stays visible through the glass.
  [CARRIER_LENS_ART.href, { name: 'lupa' }],
  // The big glass of a screen change: its ring lands on the hole `lupaWipe` measured.
  [TRANSITION_LENS_ART.href, { name: 'lupa', accessories: { glass: false } }],
])

export function puppetFigureFor(art: { readonly href: string }): PuppetFigure | undefined {
  return PUPPET_FIGURES.get(art.href)
}

/** The ink of an animal not found yet where it stands in a line-up: one dark flat colour
 *  for every animal, so no suspect looks more or less likely than another. */
export const LINEUP_SILHOUETTE = '#27313c'

/** Each flat silhouette picture of the registry, mapped to the puppet that is the same
 *  animal: the puppet's own outline, in one colour, replaces the PNG. Built from the
 *  coloured art each silhouette was cut from, so the two can never name different animals. */
const SILHOUETTE_FIGURES: ReadonlyMap<string, PuppetFigure> = (() => {
  const out = new Map<string, PuppetFigure>()
  for (const id of Object.keys(ZOO_ANIMAL_ART) as ZooAnimalId[]) {
    const flat = ANIMAL_SILHOUETTE_ART[id] ?? ZOO_ANIMAL_SILHOUETTE_ART[id]
    const figure = PUPPET_FIGURES.get(ZOO_ANIMAL_ART[id].href)
    if (flat && figure) out.set(flat.href, figure)
  }
  return out
})()

/** The puppet that stands in a registry silhouette, if there is one. */
export function puppetSilhouetteFor(art: { readonly href: string }): PuppetFigure | undefined {
  return SILHOUETTE_FIGURES.get(art.href)
}

/** A registry picture as it must be boxed to stand in a line-up: a silhouette that is a
 *  puppet is boxed to the aspect of what the puppet really paints, so each animal fills
 *  its card by its own longer side instead of standing small in a PNG's old box. */
export function lineupArt<T extends { readonly href: string; readonly w: number; readonly h: number }>(art: T): T {
  const flat = puppetSilhouetteFor(art)
  if (!flat) return art
  return { ...art, w: Math.round(1000 * silhouetteAspect(flat.name, flat.state)), h: 1000 }
}

/** The Pulpito wears what the child chose wherever he appears. What a picture's own
 *  story has him hold (the lens) goes on top of that choice. */
function dressed(
  figure: PuppetFigure,
  look: PulpitoLook,
  extra?: PuppetAccessories,
): { accessories?: PuppetAccessories; colors?: Readonly<Record<string, string>> } {
  if (figure.name !== 'pulpo') return { accessories: figure.accessories }
  return { accessories: { ...lookAccessories(look), ...figure.accessories, ...extra }, colors: lookColours(look) }
}

interface ArtPicture {
  readonly href: string
  readonly w: number
  readonly h: number
}

/** How a figure behaves. `still` is the default: only a caller that knows it is
 *  not on a trace screen asks for life. */
export interface FigureLife {
  readonly still?: boolean
  readonly entrance?: { act: ActName; seconds?: number }
  readonly holding?: ActName
  readonly followPointer?: boolean
  /** Reaches a puppet's acts and eyes. Stays empty while the art is still a PNG,
   *  so a caller's reaction simply does nothing until its puppet arrives. */
  readonly puppetRef?: Ref<PuppetHandle>
}

export interface ArtImgProps extends FigureLife {
  art: ArtPicture
  /** A puppet's outline in this one colour, for an animal not found yet. */
  silhouette?: string
  /** Something the figure holds for this moment only, on top of what its picture shows
   *  (Pulpito's lens while he looks closer). Changes nothing about its size. */
  holds?: PuppetAccessories
  className?: string
  style?: CSSProperties
}

/** For HTML surfaces: a puppet `<svg>`, or the `<img>` it replaces. */
export function ArtImg({ art, className, style, still = true, entrance, holding, followPointer, puppetRef, silhouette, holds }: ArtImgProps) {
  const look = usePulpitoLook()
  const figure = puppetFigureFor(art)
  if (!figure) {
    const flat = puppetSilhouetteFor(art)
    if (flat) {
      return <Puppet name={flat.name} state={flat.state} aspect={art.w / art.h} artHref={art.href} silhouette={LINEUP_SILHOUETTE} className={className} style={style} still />
    }
    const thing = paperPropFor(art)
    if (thing) {
      return (
        <svg viewBox={`0 0 ${thing.w} ${thing.h}`} className={className} style={{ overflow: 'visible', ...style }} data-art={art.href} aria-hidden="true" focusable="false">
          <SceneLayers scene={thing} still />
        </svg>
      )
    }
    const mark = paperMarkFor(art)
    if (mark) {
      const r = Math.max(60, ...markReach(mark))
      return (
        <svg viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} className={className} style={style} data-art={art.href} aria-hidden="true" focusable="false">
          <path d={mark.d} fill={mark.fill} stroke={MARK_EDGE_PAPER} strokeWidth={MARK_EDGE_WIDTH} strokeLinejoin="round" paintOrder="stroke" />
        </svg>
      )
    }
    return <img src={art.href} alt="" className={className} style={style} />
  }
  return (
    <Puppet
      ref={puppetRef}
      name={figure.name}
      {...dressed(figure, look, holds)}
      state={figure.state}
      aspect={art.w / art.h}
      artHref={silhouette ? undefined : art.href}
      silhouette={silhouette}
      className={className}
      style={style}
      still={still}
      entrance={entrance}
      holding={holding}
      followPointer={followPointer}
    />
  )
}

export interface ArtBox {
  x: number
  y: number
  width: number
  height: number
}

export interface ArtInSvgProps extends FigureLife {
  art: ArtPicture
  box: ArtBox
  /** Lay a mark on what it lies on: for a picture standing by itself on paper. */
  ground?: boolean
  /** Shrink a mark wider than its picture's box until it shows whole: for a picture alone
   *  in a frame that cuts what overflows. A row of marks keeps its one height instead. */
  fit?: boolean
}

function PropInSvg({ art, thing, box }: { art: ArtPicture; thing: CutScene; box: ArtBox }) {
  return (
    <svg x={box.x} y={box.y} width={box.width} height={box.height} viewBox={`0 0 ${thing.w} ${thing.h}`} overflow="visible" data-art={art.href} aria-hidden="true" focusable="false">
      <SceneLayers scene={thing} still />
    </svg>
  )
}

/** For SVG surfaces: a puppet `<g>` filling `box`, or the `<image>` it replaces. */
export function ArtInSvg({ art, box, still = true, entrance, holding, followPointer, puppetRef, ground = false, fit = false }: ArtInSvgProps) {
  const look = usePulpitoLook()
  const figure = puppetFigureFor(art)
  if (!figure) {
    const flat = puppetSilhouetteFor(art)
    if (flat) return <Puppet name={flat.name} state={flat.state} box={box} artHref={art.href} silhouette={LINEUP_SILHOUETTE} still />
    const thing = paperPropFor(art)
    if (thing) return <PropInSvg art={art} thing={thing} box={box} />
    const scene = sceneFor(art)
    if (scene) {
      // A whole place as a small picture: still, and cropped to the box it was given.
      return (
        <svg x={box.x} y={box.y} width={box.width} height={box.height} viewBox={`0 0 ${scene.w} ${scene.h}`} preserveAspectRatio="xMidYMid slice" data-art={art.href} aria-hidden="true" focusable="false">
          <rect width={scene.w} height={scene.h} fill={scene.base} />
          <SceneLayers scene={scene} still />
        </svg>
      )
    }
    const mark = paperMarkFor(art)
    if (mark) {
      const grounded = ground && mark.ground !== undefined
      const transform = markTransform(mark, box.x + box.width / 2, box.y + box.height / 2, 0, grounded ? box.height * 0.64 : fit ? markSizeIn(mark, box.width, box.height) : box.height, 0)
      const path = (
        <path
          d={mark.d}
          fill={mark.fill}
          stroke={grounded ? 'none' : MARK_EDGE_PAPER}
          strokeWidth={MARK_EDGE_WIDTH}
          strokeLinejoin="round"
          paintOrder="stroke"
          data-art={art.href}
          transform={transform}
        />
      )
      if (!grounded) return path
      const under = markTransform(mark, box.x + box.width / 2, box.y + box.height / 2, 0, box.height * 0.82, 0)
      return (
        <>
          {mark.ground?.map((layer, i) => (
            <path key={i} d={layer.d} fill={layer.fill} data-ground="" transform={under} />
          ))}
          {path}
        </>
      )
    }
    return <image href={art.href} {...box} preserveAspectRatio="xMidYMid meet" />
  }
  return (
    <Puppet
      ref={puppetRef}
      name={figure.name}
      {...dressed(figure, look)}
      state={figure.state}
      box={box}
      artHref={art.href}
      still={still}
      entrance={entrance}
      holding={holding}
      followPointer={followPointer}
    />
  )
}

/** Who stands on a place, in the scene's own units (`zoo/residents.ts`). Always a still
 *  puppet, which costs nothing on the ticker however many fish there are; a fish in water
 *  gets the scene's own `bob`, a CSS keyframe, only where the place may breathe. */
export function PlaceResidents({ residents, still = false }: { residents: readonly Resident[]; still?: boolean }) {
  return (
    <>
      {residents.map((r, i) => {
        const w = (r.h * r.art.w) / r.art.h
        const box = { x: r.x - w / 2, y: r.y - r.h, width: w, height: r.h }
        const figure = <ArtInSvg art={r.art} box={box} still />
        const facing = r.flip ? <g transform={`translate(${2 * r.x} 0) scale(-1 1)`}>{figure}</g> : figure
        return (
          <g key={i} data-resident={r.animal} className={!still && r.bob !== undefined ? 'cv-scene-bob' : undefined} style={!still && r.bob ? { animationDelay: `${-r.bob}s` } : undefined}>
            {facing}
          </g>
        )
      })}
    </>
  )
}

/** For `TraceCanvas`, which holds no registry: the drawing a standing figure
 *  renders in its box, or `undefined` to keep the canvas's own `<image>`. One
 *  function per picture, so its identity is stable across renders. */
const standingRenderers = new Map<string, (box: ArtBox) => ReactNode>()

export function standingFigure(art: ArtPicture, puppetRef?: Ref<PuppetHandle>): ((box: ArtBox) => ReactNode) | undefined {
  if (!puppetFigureFor(art)) return undefined
  // A caller that wants to reach the figure keeps its own function stable.
  if (puppetRef) return (box) => <ArtInSvg art={art} box={box} still puppetRef={puppetRef} />
  let render = standingRenderers.get(art.href)
  if (!render) {
    render = (box) => <ArtInSvg art={art} box={box} still />
    standingRenderers.set(art.href, render)
  }
  return render
}

/** What a level screen hands `TraceCanvas`, so the sheet draws its art in paper. */
export const TRACE_PAPER: TracePaper = {
  // A prop wins over a puppet here: on the sheet a snake is the corridor itself, and
  // it has to lie on the measured spine rather than on the puppet's own wave.
  art: (art, box) => {
    const thing = paperPropFor(art)
    return thing ? <PropInSvg art={art} thing={thing} box={box} /> : <ArtInSvg art={art} box={box} />
  },
  mark: (mark, index) => {
    const paper = paperMarkFor(mark)
    if (!paper) return null
    return (
      <path
        d={paper.d}
        fill={paper.fill}
        stroke={MARK_EDGE_PAPER}
        strokeWidth={MARK_EDGE_WIDTH}
        strokeLinejoin="round"
        paintOrder="stroke"
        data-art={mark.href}
        transform={markTransform(paper, mark.x, mark.y, mark.angle, mark.size, index)}
      />
    )
  },
}
