// One figurita: a picture on a piece of coloured paper with a white cut edge, stuck a little
// crooked. The same card on the page that wins it and in the album.
import { ArtImg } from '../puppet/ArtFigure'
import type { Sticker } from '../zoo/stickers'

export const STICKER_CSS = `
.cv-sticker { height: 100%; aspect-ratio: 1 / 1; box-sizing: border-box; display: block; padding: 9%; border-radius: 18%; border: solid #fffdf5; border-width: clamp(4px, 0.9dvh, 9px); box-shadow: 0 0 0 2px #d9cba6, 3px 5px 0 rgba(16,28,24,.24); }
.cv-sticker > * { display: block; width: 100%; height: 100%; object-fit: contain; }
.cv-sticker--fresh { animation: cv-sticker-stick .7s cubic-bezier(.3,1.5,.5,1) .35s backwards; }
@keyframes cv-sticker-stick { from { transform: scale(1.7) rotate(16deg); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .cv-sticker--fresh { animation: none; } }
`

export default function StickerCard({ sticker, fresh = false, tilt = -3 }: { sticker: Sticker; fresh?: boolean; tilt?: number }) {
  return (
    <span className={fresh ? 'cv-sticker cv-sticker--fresh' : 'cv-sticker'} style={{ background: sticker.paper, transform: `rotate(${tilt}deg)` }}>
      <ArtImg art={sticker.art} still />
    </span>
  )
}
