// Places that belong to the interface and stand in for no registry picture: the zoo's
// gate behind the profile screens and the Pulpito's dressing room. Same paper, same
// engine as `scenes.ts`; no corridor ever runs over them, so the luma law does not apply.
// The middle stays quiet, because cards stand on it.
import { ell } from '../geometry'
import { cutScene, lump, poly, rise, SCENE_H, SCENE_W, tuft, type SceneLayer, type ScenePiece } from './engine'

const tree = (x: number, y: number, h: number, crown: string, light: string): SceneLayer[] => [
  { pieces: [{ d: poly([x - 24, y], [x - 14, y - h * 0.6], [x + 14, y - h * 0.6], [x + 24, y]), c: '#94633a' }] },
  { pieces: [{ d: lump(x, y - h * 0.72, h * 0.36, h * 0.34), c: crown }] },
  { pieces: [{ d: ell(x - h * 0.12, y - h * 0.84, h * 0.12, h * 0.08), c: light }], flat: true },
]

const daisy = (x: number, y: number, r: number, petal: string): ScenePiece[] => [
  ...[0, 72, 144, 216, 288].map((deg): ScenePiece => {
    const a = (deg * Math.PI) / 180
    return { d: ell(x + Math.sin(a) * r, y - Math.cos(a) * r, r * 0.7, r * 0.7), c: petal }
  }),
  { d: ell(x, y, r * 0.6, r * 0.6), c: '#f6c23a' },
]

const pickets = (from: number, to: number, y: number): ScenePiece[] => {
  const out: ScenePiece[] = [
    { d: poly([from, y - 92], [to, y - 94], [to, y - 74], [from, y - 72]), c: '#ecd2a0' },
    { d: poly([from, y - 44], [to, y - 46], [to, y - 26], [from, y - 24]), c: '#ecd2a0' },
  ]
  for (let x = from + 26; x < to; x += 62) out.push({ d: poly([x - 13, y], [x - 13, y - 108], [x, y - 128], [x + 13, y - 108], [x + 13, y]), c: '#f6e3ba' })
  return out
}

const paw = (x: number, y: number, r: number, c: string): ScenePiece[] => [
  { d: ell(x, y + r * 0.36, r * 0.58, r * 0.46), c },
  ...([[-0.68, -0.16], [-0.25, -0.56], [0.25, -0.56], [0.68, -0.16]] as const).map(([dx, dy]): ScenePiece => ({ d: ell(x + dx * r, y + dy * r, r * 0.23, r * 0.28), c })),
]

/** The zoo's gate: two posts and a painted beam, the path going in, trees at the sides. */
export const WELCOME_PLACE = cutScene(
  {
    w: SCENE_W,
    h: SCENE_H,
    base: '#bfe6ee',
    layers: [
      { pieces: [{ d: lump(720, 230, 120, 44), c: '#e9f7fa' }, { d: lump(1300, 300, 140, 48), c: '#e9f7fa' }, { d: lump(180, 170, 130, 46), c: '#e9f7fa' }, { d: lump(1840, 190, 130, 46), c: '#e9f7fa' }] },
      { pieces: [{ d: rise([[-60, 560], [380, 500], [860, 548], [1340, 496], [2060, 552]]), c: '#b7dda0' }] },
      { pieces: [{ d: rise([[-60, 676], [500, 640], [1000, 660], [1520, 636], [2060, 672]]), c: '#a3d083' }] },
      { pieces: [{ d: 'M900 652L1100 652C1130 760 1250 880 1330 1100L670 1100C750 880 870 760 900 652Z', c: '#f1dfb2' }], flat: true },
      ...tree(250, 740, 380, '#5da250', '#7bbb66'),
      ...tree(1750, 740, 400, '#5da250', '#7bbb66'),
      ...tree(60, 800, 440, '#4c9147', '#6aad5a'),
      ...tree(1940, 800, 440, '#4c9147', '#6aad5a'),
      { pieces: pickets(-40, 452, 800) },
      { pieces: pickets(1548, 2040, 800) },
      { pieces: [{ d: poly([450, 840], [454, 100], [522, 100], [526, 840]), c: '#c9744f' }, { d: poly([1474, 840], [1478, 100], [1546, 100], [1550, 840]), c: '#c9744f' }] },
      { pieces: [{ d: poly([434, 846], [438, 800], [538, 800], [542, 846]), c: '#a95a3b' }, { d: poly([1458, 846], [1462, 800], [1562, 800], [1566, 846]), c: '#a95a3b' }] },
      { pieces: [{ d: 'M396 150C700 26 1300 26 1604 150L1596 60C1300 -60 700 -60 404 60Z', c: '#e68a5e' }] },
      { pieces: [...paw(700, 32, 34, '#fbe3c0'), ...paw(1000, 14, 38, '#fbe3c0'), ...paw(1300, 32, 34, '#fbe3c0')], flat: true },
      { pieces: [...tuft(360, 930, 60, '#6fb055'), ...tuft(620, 966, 50, '#6fb055'), ...tuft(1390, 960, 56, '#6fb055'), ...tuft(1660, 926, 60, '#6fb055')] },
      { pieces: [...daisy(470, 936, 17, '#ffffff'), ...daisy(1540, 944, 17, '#f7a3b8'), ...daisy(180, 910, 17, '#f7a3b8'), ...daisy(1830, 912, 17, '#ffffff')] },
    ],
  },
  131,
)

/** The dressing room: a striped wall, bunting along the top and a skirting board. */
export const DRESSING_ROOM = cutScene(
  {
    w: SCENE_W,
    h: SCENE_H,
    base: '#f7e3bd',
    layers: [
      { pieces: Array.from({ length: 13 }, (_, i): ScenePiece => ({ d: poly([i * 170 - 60, -20], [i * 170 + 25, -20], [i * 170 + 25, 1020], [i * 170 - 60, 1020]), c: '#f2d9aa' })), flat: true },
      {
        pieces: Array.from({ length: 21 }, (_, i): ScenePiece => {
          const x = i * 100 - 40
          const sag = 14 * Math.sin((i / 3) * Math.PI)
          return { d: poly([x, 10 + sag], [x + 78, 10 + sag], [x + 39, 82 + sag]), c: ['#e68a5e', '#3e9a7f', '#5cb2cc', '#e2a53a'][i % 4] }
        }),
      },
      { pieces: [{ d: poly([-40, -20], [2040, -20], [2040, 16], [-40, 16]), c: '#c98a4a' }] },
      { pieces: [{ d: rise([[-60, 900], [2060, 896]]), c: '#d9a35e' }] },
      { pieces: [{ d: poly([-60, 926], [2060, 922], [2060, 930], [-60, 934]), c: '#c08a48' }], flat: true },
    ],
  },
  137,
)

/** The round rug the Pulpito stands on in there. */
export const RUG = cutScene(
  {
    w: 400,
    h: 110,
    base: 'none',
    grain: 0.3,
    layers: [
      { pieces: [{ d: ell(200, 55, 192, 48), c: '#3e9a7f' }] },
      { pieces: [{ d: ell(200, 55, 158, 37), c: '#fbe3c0' }], flat: true },
      { pieces: [{ d: ell(200, 55, 122, 27), c: '#66b79c' }], flat: true },
    ],
  },
  139,
)
