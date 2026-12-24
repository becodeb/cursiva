// What a child sees when a screen breaks. Without it React unmounts everything and leaves a
// blank page that only a reload by an adult gets out of. Here Pulpito says it in one line and
// one big button goes on: back to the map, and if the map breaks too, the app opens again.
// Nothing is lost on the way: every approved level is saved the moment it is approved.
import { Component, Fragment, type ReactNode } from 'react'
import { ZOO_CARETAKER_ART } from '../detective/assets'
import { ContinueIcon } from '../detective/icons'
import { ArtImg } from '../puppet/ArtFigure'
import { PAPER_CARD_SHADOW, PAPER_EDGE } from '../puppet/rig'
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { logError } from '../telemetry/errors'
import SpeakButton from '../voice/SpeakButton'
import { useNarration } from '../voice/useNarration'

export const RESCUE_LINE = '¡Uy, se me enredaron los tentáculos! Tocá la flecha y seguimos.'

/** A second break this soon after a rescue means going on did not help: open the app again. */
export const RETRY_WINDOW_MS = 20_000

/** Pure: whether the button goes on in place or reloads the page. */
export function rescueAction(lastRescueAt: number | null, now: number): 'continue' | 'reload' {
  return lastRescueAt !== null && now - lastRescueAt < RETRY_WINDOW_MS ? 'reload' : 'continue'
}

const RESCUE_CSS = `
.cv-rescue { position: fixed; inset: 0; z-index: 50; box-sizing: border-box; padding: 3dvh 5%; display: flex; flex-wrap: wrap; align-items: center; align-content: center; justify-content: center; gap: 3dvh 5vw; background: #bfe6ee; color: #22303a; }
.cv-rescue-octopus { flex: none; height: min(46dvh, 46vw); width: auto; display: block; }
.cv-rescue-side { display: flex; flex-direction: column; align-items: center; gap: 3dvh; max-width: 440px; }
.cv-rescue-card { display: flex; align-items: center; gap: 12px; box-sizing: border-box; padding: 16px 20px; border: 3px solid ${PAPER_EDGE}; border-radius: 22px; background: ${SHEET_PAPER}; box-shadow: ${PAPER_CARD_SHADOW}; }
.cv-rescue-card h1 { margin: 0; font-size: clamp(20px, 3.6dvmin, 30px); font-weight: 800; line-height: 1.25; text-wrap: balance; }
.cv-rescue-card button { flex: none; }
.cv-rescue-go { width: 104px; height: 104px; padding: 0; border: none; background: none; cursor: pointer; }
`

/** Pulpito is alive here as everywhere, so he can be the very thing that breaks. Then the
 *  screen goes on without him: an error inside a rescue would only call for another rescue. */
class OnlyIfItDraws extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError(): { broken: boolean } {
    return { broken: true }
  }
  componentDidCatch(error: unknown): void {
    logError('render', error)
  }
  render(): ReactNode {
    return this.state.broken ? null : this.props.children
  }
}

export function RescueScreen({ onGo }: { onGo: () => void }) {
  useNarration(RESCUE_LINE)
  return (
    <main className="cv-rescue">
      <style>{RESCUE_CSS}</style>
      <OnlyIfItDraws>
        <ArtImg art={ZOO_CARETAKER_ART} className="cv-rescue-octopus" />
      </OnlyIfItDraws>
      <div className="cv-rescue-side">
        <div className="cv-rescue-card">
          <h1>{RESCUE_LINE}</h1>
          <SpeakButton line={RESCUE_LINE} />
        </div>
        <button type="button" className="cv-rescue-go" aria-label="Seguir" onClick={onGo}>
          <ContinueIcon />
        </button>
      </div>
    </main>
  )
}

export interface RescueBoundaryProps {
  /** Rendered with how many times the child was rescued: past zero, start from a safe screen. */
  children: (rescues: number) => ReactNode
}

interface RescueState {
  broken: boolean
  rescues: number
}

export default class RescueBoundary extends Component<RescueBoundaryProps, RescueState> {
  state: RescueState = { broken: false, rescues: 0 }
  private lastRescueAt: number | null = null

  static getDerivedStateFromError(): Partial<RescueState> {
    return { broken: true }
  }

  componentDidCatch(error: unknown): void {
    logError('render', error)
  }

  private go = (): void => {
    const now = Date.now()
    if (rescueAction(this.lastRescueAt, now) === 'reload') {
      window.location.reload()
      return
    }
    this.lastRescueAt = now
    this.setState((s) => ({ broken: false, rescues: s.rescues + 1 }))
  }

  render(): ReactNode {
    if (this.state.broken) return <RescueScreen onGo={this.go} />
    return <Fragment key={this.state.rescues}>{this.props.children(this.state.rescues)}</Fragment>
  }
}
