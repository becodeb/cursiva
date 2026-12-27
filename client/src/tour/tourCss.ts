import { PAPER_CARD_SHADOW, PAPER_EDGE, SHEET_PAPER, WOOD_BOARD, WOOD_EDGE } from '../puppet/rig'

/** Adults read here, so there are words: the game's own paper, wood and buttons. NO BACKTICKS inside. */
export const TOUR_CSS = `
.cv-tour, .cv-tour-page { color: #22303a; font-weight: 600; }
.cv-tour { position: fixed; inset: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); background: #bfe6ee; }
.cv-tour-bar { display: flex; align-items: center; gap: 10px; padding: 8px max(12px, env(safe-area-inset-right)) 8px max(12px, env(safe-area-inset-left)); padding-top: max(8px, env(safe-area-inset-top)); background: ${WOOD_BOARD}; border-bottom: 3px solid ${WOOD_EDGE}; }
.cv-tour-where { flex: 1; min-width: 0; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 0 4px; border: none; background: none; color: inherit; font-size: 18px; font-weight: 800; text-align: left; cursor: pointer; }
.cv-tour-count { flex: none; padding: 4px 10px; border-radius: 10px; background: ${SHEET_PAPER}; font-variant-numeric: tabular-nums; }
.cv-tour-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: underline; text-underline-offset: 4px; }
.cv-tour-stage { position: relative; min-height: 0; display: flex; align-items: center; justify-content: center; }
.cv-tour-stage > iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
.cv-tour-page { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: #bfe6ee; }
.cv-tour .cv-prof-place, .cv-tour-page .cv-prof-place { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cv-tour-card { position: relative; box-sizing: border-box; width: min(600px, calc(100vw - 32px)); max-height: calc(100% - 32px); overflow-y: auto; padding: 26px 28px; border: 3px solid ${PAPER_EDGE}; border-radius: 22px; background: ${SHEET_PAPER}; box-shadow: ${PAPER_CARD_SHADOW}; font-size: 18px; line-height: 1.45; outline: none; }
.cv-tour-card--wide { width: min(760px, calc(100vw - 32px)); }
.cv-tour-card h1 { margin: 0 0 12px; font-size: 28px; line-height: 1.15; font-weight: 900; text-wrap: balance; }
.cv-tour-card h2 { margin: 0 0 14px; font-size: 22px; line-height: 1.2; font-weight: 900; }
.cv-tour-card p { margin: 0 0 12px; }
.cv-tour-card > ul { margin: 0 0 6px; padding-left: 22px; }
.cv-tour-card > ul > li { margin-bottom: 8px; }
.cv-tour-card .cv-tour-ask { font-weight: 800; }
.cv-tour-card .cv-tour-note { font-size: 16px; color: #5f5a4c; }
.cv-tour-card .cv-tour-warn { padding: 10px 14px; border-radius: 14px; background: #ffe39a; }
.cv-tour-row { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-top: 20px; }
.cv-tour-over { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: rgba(20,30,28,0.55); }
.cv-tour-over > .cv-tour-card { max-height: calc(100dvh - 24px); }
.cv-tour-verdicts { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.cv-tour-card label { display: block; margin-bottom: 8px; font-weight: 800; }
.cv-tour-card textarea { box-sizing: border-box; display: block; width: 100%; padding: 12px; border: 3px solid ${PAPER_EDGE}; border-radius: 16px; background: #ffffff; color: inherit; font-size: 18px; font-weight: 600; resize: vertical; outline-color: #3e9a7f; }
.cv-tour-copy { margin-top: 16px; }
.cv-tour-stops { margin: 0; padding: 0; list-style: none; }
.cv-tour-stops button { width: 100%; min-height: 48px; display: flex; align-items: center; gap: 12px; padding: 6px 10px; border: none; border-radius: 12px; background: none; color: inherit; font-size: 17px; font-weight: 700; text-align: left; cursor: pointer; }
.cv-tour-stops button:hover { background: #fff4d8; }
.cv-tour-stops button[aria-current] { background: #ffe39a; }
.cv-tour-num { flex: none; width: 26px; text-align: right; font-variant-numeric: tabular-nums; }
.cv-tour-own { margin-left: auto; flex: none; font-size: 15px; color: #5f5a4c; }
.cv-tour-group { margin-top: 20px; }
.cv-tour-group h2 { margin-bottom: 8px; font-size: 19px; }
.cv-tour-group ul { margin: 0; padding: 0; list-style: none; }
.cv-tour-group li { padding: 10px 0; border-top: 2px solid ${PAPER_EDGE}; overflow-wrap: anywhere; }
.cv-tour-group li p { margin: 6px 0 0; white-space: pre-wrap; }
.cv-tour-group small { display: block; margin-top: 6px; font-size: 15px; color: #5f5a4c; }
.cv-tour-chip { display: inline-block; padding: 2px 10px; border-radius: 10px; font-size: 16px; font-weight: 800; }
.cv-tour-chip--bien { background: #cfe8bf; }
.cv-tour-chip--ajustar { background: #ffe39a; }
.cv-tour-chip--cambiar { background: #f4c3b2; }
/* A phone: the game needs the height more than the bar does. */
@media (max-height: 520px) {
  .cv-tour-bar { padding-top: max(3px, env(safe-area-inset-top)); padding-bottom: 3px; }
  .cv-tour-bar .cv-paper-btn { min-height: 40px; padding: 2px 14px; font-size: 16px; }
  .cv-tour-where { min-height: 40px; font-size: 16px; }
  .cv-tour-card { padding: 16px 20px; font-size: 16px; }
  .cv-tour-card h1 { font-size: 23px; margin-bottom: 8px; }
  .cv-tour-card p { margin-bottom: 8px; }
  .cv-tour-row { margin-top: 12px; }
}
@media (max-width: 560px) {
  .cv-tour-bar { gap: 8px; }
  .cv-tour-name { display: none; }
  .cv-tour-bar .cv-paper-btn { padding: 6px 12px; font-size: 16px; }
  .cv-tour-card { padding: 20px; }
}
`
