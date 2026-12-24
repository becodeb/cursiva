// The thing each written word names, one paper picture per word, so a child who writes
// "pan" sees bread. Every picture stands on the props' 200-unit sheet, says one thing at a
// glance and keeps to a few big pieces (`docs/09` §0.1). The animals that already are
// puppets (gato, vaca, pato...) are not here: they come from the registry.
import { ell, smoothClosed, tubePath, type Vec } from './geometry'
import { cutScene, poly, type CutScene, type SceneLayer, type ScenePiece } from './scene/engine'

const SHEET = 200
const INK = '#1a2226'
const WHITE = '#fffdf5'
const BLUSH = '#f0957f'

const up = (...pieces: readonly ScenePiece[]): SceneLayer => ({ pieces })
const flat = (...pieces: readonly ScenePiece[]): SceneLayer => ({ pieces, flat: true })
const blob = (c: string, ...points: readonly Vec[]): ScenePiece => ({ d: smoothClosed(points), c })
const oval = (c: string, x: number, y: number, rx: number, ry = rx): ScenePiece => ({ d: ell(x, y, rx, ry), c })
const cut = (c: string, ...points: readonly Vec[]): ScenePiece => ({ d: poly(...points), c })
const strip = (c: string, w: number, ...points: readonly Vec[]): ScenePiece => ({ d: tubePath(points, () => w), c })

/** A smile or any soft arc, `w` half as thick, sagging by `sag`. */
const arc = (c: string, x: number, y: number, half: number, sag: number, w = 2.6): ScenePiece =>
  strip(c, w, ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((u): Vec => [x + half * u, y + sag * (1 - u * u)]))

/** The cast's own eyes: white, a big pupil and one spark. */
const eyes = (x: number, y: number, gap: number, r: number): ScenePiece[] =>
  [-1, 1].flatMap((s) => [
    oval(WHITE, x + gap * s, y, r, r * 1.12),
    oval(INK, x + gap * s, y + r * 0.1, r * 0.6, r * 0.7),
    oval(WHITE, x + gap * s - r * 0.2, y - r * 0.2, r * 0.2),
  ])

const face = (x: number, y: number, k = 1): SceneLayer =>
  flat(...eyes(x, y, 19 * k, 11 * k), oval(BLUSH, x - 31 * k, y + 19 * k, 8 * k, 5.5 * k), oval(BLUSH, x + 31 * k, y + 19 * k, 8 * k, 5.5 * k), arc(INK, x, y + 20 * k, 11 * k, 7 * k, 2.6 * k))

const ola = [
  up(blob('#3f94b8', [6, 150], [16, 86], [66, 34], [126, 30], [166, 62], [160, 92], [138, 76], [112, 84], [108, 116], [134, 142], [194, 150], [192, 184], [100, 190], [10, 184])),
  flat(blob('#6bbcd6', [22, 158], [36, 100], [74, 60], [104, 52], [82, 88], [80, 124], [108, 158], [70, 172])),
  up(oval('#d9eef4', 128, 38, 18, 14), oval('#d9eef4', 152, 52, 17, 14), oval('#d9eef4', 164, 74, 14, 13), oval('#d9eef4', 150, 90, 10)),
  up(blob('#2f7fa3', [2, 172], [50, 160], [100, 174], [150, 160], [198, 172], [196, 194], [100, 196], [4, 194])),
]

const luna = [
  up({ d: 'M122 12C66 14 26 54 26 102C26 152 68 190 118 188C140 187 158 180 172 166C124 168 90 140 88 100C86 62 100 32 122 12Z', c: '#f7dd7a' }),
  flat(oval('#e8c65a', 54, 84, 9), oval('#e8c65a', 66, 134, 12), oval('#e8c65a', 104, 168, 8, 6)),
  up(cut('#ffeeb0', [154, 46], [160, 62], [176, 68], [160, 74], [154, 90], [148, 74], [132, 68], [148, 62])),
]

/** An open hand, palm to the child. */
const hand = (skin: string, line: string): SceneLayer[] => [
  up(
    strip(skin, 12.5, [66, 108], [52, 66], [45, 42]),
    strip(skin, 13, [88, 100], [84, 50], [82, 22]),
    strip(skin, 13, [112, 100], [118, 50], [121, 26]),
    strip(skin, 12, [132, 110], [148, 70], [156, 50]),
    strip(skin, 13.5, [70, 156], [38, 130], [20, 112]),
    ...[[45, 42, 12.5], [82, 22, 13], [121, 26, 13], [156, 50, 12], [20, 112, 13.5]].map(([x, y, r]) => oval(skin, x, y, r)),
    blob(skin, [58, 104], [98, 86], [142, 104], [144, 148], [126, 184], [80, 184], [58, 152]),
  ),
  flat(arc(line, 104, 122, 26, 9, 2), arc(line, 98, 146, 24, 10, 2)),
]

const pan = [
  up(blob('#c98440', [10, 124], [26, 78], [78, 54], [142, 58], [186, 92], [190, 132], [160, 156], [100, 162], [36, 156])),
  flat(blob('#e0a45c', [26, 116], [44, 84], [86, 68], [138, 72], [170, 96], [120, 104], [70, 112])),
  flat(...[58, 96, 134].map((x) => blob('#fbe6bd', [x - 14, 118], [x - 4, 84], [x + 10, 74], [x + 14, 82], [x + 4, 114], [x - 8, 126]))),
]

// A pot with its lid lifted: the lid is the one thing in colour.
const tapa = [
  up(cut('#9aa7ad', [34, 118], [166, 118], [156, 188], [44, 188]), blob('#9aa7ad', [16, 126], [36, 122], [36, 142], [18, 140]), blob('#9aa7ad', [184, 126], [164, 122], [164, 142], [182, 140])),
  flat(cut('#b9c4c8', [48, 128], [66, 128], [70, 180], [56, 180])),
  up(oval('#c0442f', 104, 26, 13)),
  up({ d: 'M24 88C30 50 66 36 102 36C140 36 174 52 180 88Z', c: '#e2583f' }),
  up(cut('#c0442f', [16, 84], [188, 84], [186, 98], [18, 98])),
  flat(blob('#f4836c', [46, 78], [60, 56], [86, 48], [74, 66], [62, 80])),
]

const pino = [
  up(cut('#8b6a45', [88, 150], [112, 150], [116, 194], [84, 194])),
  up(cut('#3f8a50', [100, 74], [172, 160], [136, 154], [100, 164], [64, 154], [28, 160])),
  up(cut('#4f9d5b', [100, 42], [158, 118], [130, 112], [100, 122], [70, 112], [42, 118])),
  up(cut('#62b06a', [100, 6], [142, 76], [120, 72], [100, 80], [80, 72], [58, 76])),
]

const dedo = [
  up(
    strip('#eab088', 17, [88, 124], [86, 70], [86, 32]),
    oval('#eab088', 86, 30, 17),
    blob('#eab088', [60, 116], [100, 100], [150, 110], [160, 150], [144, 192], [80, 192], [58, 158]),
  ),
  flat(blob('#fbe0cc', [76, 24], [86, 15], [96, 24], [94, 42], [78, 42])),
  up(strip('#e2a176', 13, [152, 122], [126, 124], [112, 126]), strip('#e2a176', 13, [152, 146], [126, 148], [112, 150]), strip('#e2a176', 12, [146, 169], [126, 171], [114, 172])),
  up(strip('#eab088', 13, [66, 164], [88, 150], [106, 138])),
]

const rana = [
  up(blob('#4f9d45', [10, 150], [30, 112], [62, 120], [66, 170], [40, 186], [14, 180]), blob('#4f9d45', [190, 150], [170, 112], [138, 120], [134, 170], [160, 186], [186, 180])),
  up(blob('#6cbb55', [44, 150], [58, 104], [100, 90], [142, 104], [156, 150], [134, 182], [66, 182])),
  flat(blob('#d6ec9c', [68, 150], [80, 124], [100, 118], [120, 124], [132, 150], [118, 176], [82, 176])),
  up(oval('#6cbb55', 60, 42, 24), oval('#6cbb55', 140, 42, 24), blob('#6cbb55', [28, 82], [52, 48], [100, 44], [148, 48], [172, 82], [146, 112], [100, 120], [54, 112])),
  flat(...eyes(100, 42, 40, 16), oval(BLUSH, 52, 88, 9, 6), oval(BLUSH, 148, 88, 9, 6), arc(INK, 100, 84, 34, 14, 2.8)),
  up(...[[62, 184], [138, 184]].flatMap(([x, y]) => [-1, 0, 1].map((s) => oval('#4f9d45', x + s * 13, y, 9, 7)))),
]

const loro = [
  up(cut('#8b6a45', [18, 166], [184, 158], [184, 172], [18, 180])),
  up(blob('#2f7fb8', [104, 136], [128, 130], [138, 168], [132, 198], [116, 196])),
  up(blob('#d9452f', [54, 74], [74, 24], [118, 18], [144, 54], [146, 110], [124, 158], [86, 160], [60, 122])),
  up(blob('#f2c23f', [104, 82], [140, 76], [152, 116], [136, 154], [112, 132]), blob('#2f7fb8', [118, 112], [150, 104], [150, 138], [132, 164], [118, 142])),
  flat(blob(WHITE, [62, 62], [78, 40], [100, 46], [98, 70], [78, 80]), oval(INK, 84, 58, 9, 10), oval(WHITE, 81, 54, 3)),
  up(blob('#f0b04a', [68, 62], [48, 58], [32, 74], [38, 98], [50, 86], [68, 84])),
  up(oval('#c98f2a', 88, 166, 9, 8), oval('#c98f2a', 108, 165, 9, 8)),
]

interface Person {
  readonly skin: string
  readonly hair: string
  readonly shirt: string
  readonly behind?: readonly ScenePiece[]
  readonly over?: readonly ScenePiece[]
  /** What the face wears on top: a beard, glasses, a dummy. */
  readonly wears?: readonly SceneLayer[]
  /** Behind the head, on its own sheet: a raised arm. */
  readonly back?: readonly SceneLayer[]
}

const person = ({ skin, hair, shirt, behind = [], over = [], wears = [], back = [] }: Person): SceneLayer[] => [
  ...back,
  ...(behind.length > 0 ? [up(...behind)] : []),
  up(blob(shirt, [30, 198], [40, 160], [74, 144], [126, 144], [160, 160], [170, 198]), cut(skin, [86, 124], [114, 124], [116, 152], [100, 160], [84, 152])),
  up(oval(skin, 48, 90, 10, 13), oval(skin, 152, 90, 10, 13), blob(skin, [50, 84], [62, 42], [100, 28], [138, 42], [150, 84], [136, 124], [100, 142], [64, 124])),
  up(blob(hair, [48, 78], [50, 38], [84, 14], [126, 16], [152, 44], [152, 78], [138, 58], [110, 48], [78, 54], [60, 62]), ...over),
  face(100, 88),
  ...wears,
]

const papa = person({
  skin: '#e2a67c',
  hair: '#4a3324',
  shirt: '#3f7fae',
  wears: [
    up(blob('#4a3324', [54, 100], [66, 112], [84, 104], [100, 110], [116, 104], [134, 112], [146, 100], [138, 132], [100, 152], [62, 132])),
    flat(oval('#e2a67c', 100, 118, 17, 9), arc(INK, 100, 116, 11, 6)),
  ],
})
const mama = person({
  skin: '#e8b48c',
  hair: '#8a4a2a',
  shirt: '#d9604f',
  behind: [blob('#743c20', [38, 92], [46, 34], [100, 8], [154, 34], [162, 92], [168, 150], [140, 164], [60, 164], [32, 150])],
  wears: [flat(oval('#f2c64a', 48, 108, 5), oval('#f2c64a', 152, 108, 5))],
})
const nino = person({ skin: '#d99a6c', hair: '#2f2620', shirt: '#4fa36b', over: [cut('#2f2620', [92, 24], [102, 2], [112, 20], [128, 8], [126, 30])] })
const hola = person({
  skin: '#f0bd98',
  hair: '#c8772f',
  shirt: '#f2b73f',
  behind: [oval('#c8772f', 40, 60, 19, 22), oval('#c8772f', 158, 60, 19, 22)],
  back: [
    up(strip('#f0bd98', 11, [150, 176], [174, 146], [180, 116]), oval('#f0bd98', 180, 104, 15, 16), ...[[166, 88, 158, 72], [177, 84, 175, 66], [188, 86, 192, 70]].map(([a, b, c, d]) => strip('#f0bd98', 5.5, [a, b], [(a + c) / 2, (b + d) / 2], [c, d]))),
  ],
})

const bebe = [
  up(blob('#8cc9e0', [24, 198], [36, 162], [74, 148], [126, 148], [164, 162], [176, 198])),
  up(oval('#f3c4a2', 38, 92, 11, 13), oval('#f3c4a2', 162, 92, 11, 13), blob('#f3c4a2', [36, 88], [52, 38], [100, 20], [148, 38], [164, 88], [146, 130], [100, 148], [54, 130])),
  up(cut('#a8683a', [84, 28], [92, 6], [100, 20], [112, 4], [114, 28])),
  flat(...eyes(100, 82, 25, 13), oval(BLUSH, 56, 104, 10, 7), oval(BLUSH, 144, 104, 10, 7)),
  up(oval('#f2c64a', 100, 116, 21, 15)),
  up(oval('#e2583f', 100, 116, 9)),
]

const casa = [
  up(cut('#a8583f', [132, 26], [154, 26], [154, 74], [132, 58])),
  up(cut('#f6e2b4', [34, 92], [166, 92], [166, 188], [34, 188])),
  up(cut('#d9583f', [100, 14], [192, 98], [174, 108], [100, 42], [26, 108], [8, 98]), cut('#d9583f', [100, 30], [172, 96], [28, 96])),
  up(cut('#3e9a7f', [84, 124], [118, 124], [118, 188], [84, 188]), cut('#7cc4dc', [46, 116], [72, 116], [72, 144], [46, 144]), cut('#7cc4dc', [130, 116], [156, 116], [156, 144], [130, 144])),
  flat(oval('#f2c64a', 110, 158, 4), cut(WHITE, [57, 116], [61, 116], [61, 144], [57, 144]), cut(WHITE, [46, 128], [72, 128], [72, 132], [46, 132]), cut(WHITE, [141, 116], [145, 116], [145, 144], [141, 144]), cut(WHITE, [130, 128], [156, 128], [156, 132], [130, 132])),
]

const sol = [
  up(
    ...Array.from({ length: 10 }, (_, i): ScenePiece => {
      const a = (Math.PI * 2 * i) / 10 - Math.PI / 2
      const at = (r: number, off: number): Vec => [100 + Math.cos(a + off) * r, 100 + Math.sin(a + off) * r]
      return cut('#f5a93a', at(58, -0.24), at(94, 0), at(58, 0.24))
    }),
  ),
  up(oval('#ffd04a', 100, 100, 58)),
  face(100, 92, 1.05),
]

const foca = [
  up(blob('#6f8496', [120, 158], [160, 148], [194, 124], [190, 152], [198, 174], [166, 174], [130, 184])),
  up(blob('#8299ab', [34, 72], [52, 26], [92, 16], [122, 44], [130, 98], [160, 146], [150, 180], [80, 190], [46, 176], [44, 120])),
  flat(blob('#c3d1da', [56, 112], [84, 106], [102, 134], [106, 174], [78, 182], [56, 168])),
  up(blob('#6f8496', [92, 136], [114, 148], [124, 184], [100, 194], [86, 172])),
  flat(...eyes(76, 56, 20, 11)),
  up(oval('#c3d1da', 62, 80, 15, 12), oval('#c3d1da', 86, 80, 15, 12), oval(INK, 74, 70, 9, 6.5)),
  flat(...[-1, 1].flatMap((s) => [78, 86].map((y) => strip(INK, 1.2, [74 + s * 20, y], [74 + s * 31, y - 1], [74 + s * 42, y + (y - 82) * 0.8])))),
]

const ojo = [
  up({ d: 'M8 106C44 52 156 52 192 106C156 158 44 158 8 106Z', c: '#e3ecef' }),
  up(oval('#3f8fb0', 100, 104, 38)),
  flat(oval(INK, 100, 104, 20), oval(WHITE, 90, 92, 8)),
  up({ d: 'M4 106C40 44 160 44 196 106C158 66 42 66 4 106Z', c: '#8a4a2a' }),
  up(...[[40, 64, 26, 42], [70, 48, 62, 22], [100, 44, 100, 16], [130, 48, 138, 22], [160, 64, 174, 42]].map(([a, b, c, d]) => strip('#8a4a2a', 4.5, [a, b + 6], [(a + c) / 2, (b + d) / 2], [c, d]))),
]

// "Yo": the one who looks into the glass.
const yo = [
  up(cut('#c98a4a', [88, 150], [112, 150], [116, 196], [84, 196])),
  up(oval('#e0a85e', 100, 86, 78, 80)),
  up(oval('#cfeaf2', 100, 86, 64, 66)),
  up(blob('#4fa36b', [54, 134], [76, 122], [124, 122], [146, 134], [124, 148], [100, 152], [76, 148])),
  up(blob('#e2a67c', [60, 82], [68, 50], [100, 38], [132, 50], [140, 82], [128, 112], [100, 126], [72, 112])),
  up(blob('#5a3a24', [58, 78], [62, 42], [96, 26], [134, 38], [142, 76], [128, 60], [100, 54], [74, 62])),
  face(100, 84, 0.82),
]

const taza = [
  up(...[70, 104].map((x) => strip('#c9d6da', 4.5, [x, 52], [x - 5, 46], [x - 6, 39], [x - 1, 33], [x + 3, 27], [x + 2, 20], [x - 3, 14]))),
  up({ d: 'M136 88C176 78 192 104 180 130C172 150 150 156 132 152L134 134C150 138 160 132 164 120C168 106 156 98 138 104Z', c: '#d9604f' }),
  up({ d: 'M30 72L146 72C146 120 140 160 118 178L58 178C36 160 30 120 30 72Z', c: '#e8705c' }),
  flat(oval('#7a4a2a', 88, 74, 54, 10), ...[62, 90, 118].map((x) => oval(WHITE, x, 124, 9))),
  up(blob('#f6e2b4', [14, 180], [90, 174], [164, 180], [140, 194], [90, 196], [38, 194])),
]

const zapato = [
  up(cut('#e4d8bb', [12, 154], [190, 154], [188, 178], [16, 178])),
  up(blob('#3f7fae', [16, 156], [18, 74], [38, 54], [74, 58], [96, 92], [142, 108], [184, 128], [190, 158], [100, 160])),
  up(blob('#e2583f', [146, 112], [180, 124], [190, 156], [150, 157], [138, 138])),
  up(...[[80, 82, 104, 66], [96, 98, 120, 82], [114, 108, 136, 92]].map(([a, b, c, d]) => strip('#e4d8bb', 4.5, [a, b], [(a + c) / 2, (b + d) / 2], [c, d]))),
  flat(cut('#2f6690', [20, 74], [34, 66], [38, 152], [18, 152])),
]

const queso = [
  up(cut('#f0b93a', [12, 112], [188, 112], [188, 172], [12, 172])),
  up(cut('#ffd75e', [12, 112], [126, 42], [178, 62], [188, 112])),
  flat(oval('#d99a24', 46, 146, 14, 13), oval('#d99a24', 104, 134, 10, 9), oval('#d99a24', 150, 152, 16, 14), oval('#e8b23a', 118, 74, 13, 8), oval('#e8b23a', 150, 94, 10, 6), oval('#e8b23a', 78, 96, 11, 6)),
]

const koala = [
  up(blob('#8d9aa5', [44, 196], [54, 152], [100, 138], [146, 152], [156, 196])),
  flat(blob('#e6ebee', [72, 196], [80, 164], [100, 156], [120, 164], [128, 196])),
  up(oval('#8d9aa5', 38, 56, 33, 31), oval('#8d9aa5', 162, 56, 33, 31)),
  flat(oval('#f0c8c0', 38, 58, 18, 17), oval('#f0c8c0', 162, 58, 18, 17)),
  up(blob('#a3b0ba', [36, 92], [54, 44], [100, 30], [146, 44], [164, 92], [142, 136], [100, 148], [58, 136])),
  flat(...eyes(100, 82, 34, 12), oval(BLUSH, 58, 108, 9, 6), oval(BLUSH, 142, 108, 9, 6), arc(INK, 100, 122, 13, 6)),
  up(blob('#3a4248', [86, 82], [100, 70], [114, 82], [114, 106], [100, 114], [86, 106])),
]

const taxi = [
  up(cut('#3a4248', [84, 26], [118, 26], [118, 48], [84, 48])),
  up(blob('#f7c52f', [40, 104], [58, 52], [100, 44], [140, 52], [164, 104])),
  up(blob('#f7c52f', [6, 144], [14, 106], [60, 96], [140, 96], [186, 106], [194, 144], [184, 160], [16, 160])),
  flat(cut('#bfe3ee', [56, 98], [66, 62], [96, 60], [96, 98]), cut('#bfe3ee', [104, 98], [104, 60], [132, 62], [148, 98]), ...Array.from({ length: 9 }, (_, i) => cut(i % 2 ? WHITE : INK, [32 + i * 15, 116], [47 + i * 15, 116], [47 + i * 15, 128], [32 + i * 15, 128])), oval(WHITE, 184, 126, 6, 8)),
  up(oval('#3a4248', 50, 160, 22), oval('#3a4248', 150, 160, 22)),
  flat(oval('#c9d3d6', 50, 160, 10), oval('#c9d3d6', 150, 160, 10)),
]

const kiwi = [
  up(blob('#7d5a36', [80, 60], [130, 24], [178, 46], [190, 98], [160, 142], [110, 138])),
  up(oval('#8f6a42', 84, 118, 74, 70)),
  flat(oval('#a3cf4f', 84, 118, 62, 58), oval('#c3e07a', 84, 118, 40, 37), oval('#f4f6d8', 84, 118, 18, 16)),
  flat(
    ...Array.from({ length: 12 }, (_, i): ScenePiece => {
      const a = (Math.PI * 2 * i) / 12
      return oval(INK, 84 + Math.cos(a) * 30, 118 + Math.sin(a) * 28, 3.6, 4.6)
    }),
  ),
]

const PICTURES = {
  ola,
  luna,
  mano: hand('#eab088', '#cf8f64'),
  pan,
  tapa,
  pino,
  dedo,
  rana,
  loro,
  papá: papa,
  mamá: mama,
  casa,
  sol,
  foca,
  bebé: bebe,
  ojo,
  yo,
  hola,
  taza,
  zapato,
  niño: nino,
  queso,
  koala,
  taxi,
  kiwi,
} as const satisfies Readonly<Record<string, readonly SceneLayer[]>>

export type PicturedWord = keyof typeof PICTURES

const hrefOf = (word: string): string => `paper:word-${word}`

/** The picture of each word, as any registry art: hand it to `ArtImg` or `ArtInSvg`. */
export const WORD_PICTURE_ART = Object.fromEntries(
  Object.keys(PICTURES).map((word) => [word, { href: hrefOf(word), w: SHEET, h: SHEET }]),
) as Readonly<Record<PicturedWord, { readonly href: string; readonly w: number; readonly h: number }>>

export const WORD_PROPS: readonly (readonly [string, CutScene])[] = Object.entries(PICTURES).map(([word, layers], i) => [
  hrefOf(word),
  cutScene({ w: SHEET, h: SHEET, base: 'none', layers, grain: 0.14, shadow: 0.55 }, 120 + i * 7),
])
