// The reviewer's tour (`docs/33`): a slim bar over the real game, one stop at a time. The game
// runs in a frame of its own, so every stop starts clean and the bar never covers a control.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ProfilePlace } from '../profiles/ProfileUi'
import { deviceStorage } from '../profiles/storage'
import {
  MAX_COMMENT,
  VERDICTS,
  asText,
  byStop,
  fetchComments,
  loadPlace,
  mergeComments,
  savePlace,
  sendComments,
  verdictLabel,
  type KeptComment,
  type Verdict,
} from './comments'
import { STOP_DONE, type StopContext } from './route'
import { TOUR_STOPS, skippedLine } from './stops'
import { TOUR_CSS } from './tourCss'

type Screen = 'welcome' | 'card' | 'play' | 'comments'
/** Over the game: writing halfway, writing at the end of a stop, or the list of stops. */
type Sheet = 'comment' | 'done' | 'stops' | null

export interface TourProps {
  code: string | null
  /** The link of whoever reads the comments. */
  reading: boolean
}

export default function Tour({ code, reading }: TourProps) {
  return (
    <>
      <style>{TOUR_CSS}</style>
      {code ? <TourOf code={code} reading={reading} /> : <BrokenLink />}
    </>
  )
}

function BrokenLink() {
  return (
    <Paper>
      <h1>Al link le falta una parte</h1>
      <p>Copialo entero del mensaje que te mandaron y volvé a abrirlo.</p>
    </Paper>
  )
}

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function TourOf({ code, reading }: { code: string; reading: boolean }) {
  const [place] = useState(() => loadPlace(deviceStorage(), code))
  const [comments, setComments] = useState<readonly KeptComment[]>(place.comments)
  const [screen, setScreen] = useState<Screen>(reading ? 'comments' : 'welcome')
  const [sheet, setSheet] = useState<Sheet>(null)
  const [index, setIndex] = useState(() => Math.max(0, TOUR_STOPS.findIndex((s) => s.id === place.stop)))
  const [started, setStarted] = useState(place.stop !== null)
  /** Bumped to open the same stop again from the start. */
  const [run, setRun] = useState(0)
  const [loaded, setLoaded] = useState<'loading' | 'ok' | 'failed'>('loading')
  const frame = useRef<HTMLIFrameElement>(null)
  const stop = TOUR_STOPS[index]
  const last = index === TOUR_STOPS.length - 1

  useEffect(() => {
    savePlace(deviceStorage(), code, { comments, stop: started ? stop.id : null })
  }, [code, comments, started, stop.id])

  const refresh = useCallback(async () => {
    const server = await fetchComments(code)
    setLoaded(server ? 'ok' : 'failed')
    if (server) setComments((kept) => mergeComments(kept, server))
  }, [code])
  useEffect(() => void refresh(), [refresh])

  // Whatever is still here goes out now, again when the connection comes back, and every so often.
  const pending = useMemo(() => comments.filter((c) => c.pending), [comments])
  const sending = useRef(false)
  useEffect(() => {
    if (pending.length === 0) return
    const push = async (): Promise<void> => {
      if (sending.current) return
      sending.current = true
      const arrived = await sendComments(code, pending)
      sending.current = false
      if (arrived.length > 0) setComments((all) => all.map(({ pending: p, ...c }) => (p && !arrived.includes(c.id) ? { ...c, pending: p } : c)))
    }
    void push()
    const again = (): void => void push()
    const timer = window.setInterval(again, 15_000)
    window.addEventListener('online', again)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', again)
    }
  }, [code, pending])

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data === STOP_DONE) setSheet('done')
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const goTo = (next: number): void => {
    setSheet(null)
    setStarted(true)
    if (next >= TOUR_STOPS.length) {
      setScreen('comments')
      return
    }
    setIndex(next)
    setScreen('card')
  }
  const play = (): void => {
    setSheet(null)
    setRun((n) => n + 1)
    setScreen('play')
  }
  const keep = (verdict: Verdict | null, text: string): void => {
    if (!verdict && !text.trim()) return
    let context: StopContext = { levelId: null, attempts: 0, approved: 0 }
    try {
      context = frame.current?.contentWindow?.cursivaStop?.() ?? context
    } catch {
      // the comment matters more than where it was written
    }
    setComments((all) => [
      ...all,
      { id: newId(), stop: stop.id, verdict, text: text.trim(), at: new Date().toISOString(), ...context, pending: true },
    ])
  }

  if (screen === 'welcome') {
    return (
      <Paper>
        <h1>Recorrido por Cursiva</h1>
        <p>
          Cursiva es un juego para aprender a escribir en cursiva. Completo lleva muchas horas, así que acá están sus{' '}
          {TOUR_STOPS.length} partes más importantes, una detrás de la otra.
        </p>
        <ul>
          <li>Jugá cada parte como lo haría un chico, con el dedo o con un lápiz para tablet.</li>
          <li>Si ya viste suficiente, tocá <b>Siguiente</b>. No hace falta terminarla.</li>
          <li>Tocá <b>Comentar</b> cuando quieras. También te preguntamos al final de cada parte.</li>
          <li>Podés cortar y seguir otro día desde este mismo dispositivo.</li>
        </ul>
        <div className="cv-tour-row">
          {started && (
            <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => goTo(0)}>
              Desde el principio
            </button>
          )}
          <button type="button" data-paper-card="" className="cv-paper-btn cv-paper-btn--go" onClick={() => goTo(started ? index : 0)}>
            {started ? `Seguir en la parte ${index + 1}` : 'Empezar'}
          </button>
        </div>
      </Paper>
    )
  }

  if (screen === 'comments') {
    return (
      <Paper wide>
        <CommentList
          comments={comments}
          reading={reading}
          loaded={loaded}
          pending={pending.length}
          onRefresh={() => void refresh()}
          onTour={() => (reading ? setScreen('welcome') : goTo(index))}
        />
      </Paper>
    )
  }

  const skipped = skippedLine(stop)
  return (
    <div className="cv-tour">
      <header className="cv-tour-bar">
        <button type="button" className="cv-tour-where" onClick={() => setSheet('stops')} aria-label={`Parte ${index + 1} de ${TOUR_STOPS.length}: ${stop.title}. Ver todas`}>
          <span className="cv-tour-count">{index + 1} de {TOUR_STOPS.length}</span>
          <span className="cv-tour-name">{stop.title}</span>
        </button>
        <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => setSheet('comment')}>
          Comentar
        </button>
        <button type="button" data-paper-card="" className="cv-paper-btn cv-paper-btn--go" onClick={() => goTo(index + 1)}>
          {last ? 'Terminar' : 'Siguiente'}
        </button>
      </header>
      <div className="cv-tour-stage">
        {screen === 'play' ? (
          <iframe key={`${stop.id}:${run}`} ref={frame} src={`/?parada=${stop.id}`} title={stop.title} allow="autoplay" />
        ) : (
          <>
            <ProfilePlace />
            <section className="cv-tour-card" key={stop.id}>
              <h1>{stop.title}</h1>
              <p>{stop.about}</p>
              <p className="cv-tour-ask">{stop.ask}</p>
              {skipped && <p className="cv-tour-note">{skipped}</p>}
              <div className="cv-tour-row">
                {index > 0 && (
                  <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => goTo(index - 1)}>
                    Anterior
                  </button>
                )}
                <button type="button" data-paper-card="" className="cv-paper-btn cv-paper-btn--go" onClick={play}>
                  Probar esta parte
                </button>
              </div>
            </section>
          </>
        )}
      </div>
      {(sheet === 'comment' || sheet === 'done') && (
        <CommentSheet
          key={`${sheet}:${stop.id}:${run}`}
          done={sheet === 'done'}
          last={last}
          ask={stop.ask}
          onCancel={() => setSheet(null)}
          onAgain={play}
          onSave={(verdict, text) => {
            keep(verdict, text)
            if (sheet === 'done') goTo(index + 1)
            else setSheet(null)
          }}
        />
      )}
      {sheet === 'stops' && (
        <Dialog label="Partes del recorrido" onClose={() => setSheet(null)}>
          <h2>Partes del recorrido</h2>
          <ol className="cv-tour-stops">
            {TOUR_STOPS.map((s, i) => {
              const own = comments.filter((c) => c.stop === s.id).length
              return (
                <li key={s.id}>
                  <button type="button" aria-current={i === index ? 'step' : undefined} onClick={() => goTo(i)}>
                    <span className="cv-tour-num">{i + 1}</span>
                    <span>{s.title}</span>
                    {own > 0 && <span className="cv-tour-own">{own === 1 ? '1 comentario' : `${own} comentarios`}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="cv-tour-row">
            <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => goTo(TOUR_STOPS.length)}>
              Ver los comentarios
            </button>
            <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => setSheet(null)}>
              Cerrar
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

function Paper({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="cv-tour-page">
      <ProfilePlace />
      <section className={wide ? 'cv-tour-card cv-tour-card--wide' : 'cv-tour-card'}>{children}</section>
    </main>
  )
}

function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  // The keyboard comes out of the game and into the paper, and Escape puts it away.
  useEffect(() => {
    if (!box.current?.contains(document.activeElement)) box.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="cv-tour-over">
      <div ref={box} className="cv-tour-card" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {children}
      </div>
    </div>
  )
}

interface CommentSheetProps {
  done: boolean
  last: boolean
  ask: string
  onCancel: () => void
  onAgain: () => void
  onSave: (verdict: Verdict | null, text: string) => void
}

function CommentSheet({ done, last, ask, onCancel, onAgain, onSave }: CommentSheetProps) {
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [text, setText] = useState('')
  const empty = !verdict && !text.trim()
  const onward = last ? 'terminar' : 'seguir'
  return (
    <Dialog label="Tu comentario" onClose={onCancel}>
      <h2>¿Qué te pareció esta parte?</h2>
      <div className="cv-tour-verdicts">
        {VERDICTS.map((v) => (
          <button
            key={v.id}
            type="button"
            data-paper-card=""
            className="cv-paper-btn"
            aria-pressed={verdict === v.id}
            onClick={() => setVerdict(verdict === v.id ? null : v.id)}
          >
            {v.label}
          </button>
        ))}
      </div>
      <label htmlFor="cv-tour-text">{ask}</label>
      <textarea id="cv-tour-text" value={text} maxLength={MAX_COMMENT} rows={4} onChange={(event) => setText(event.target.value)} />
      <div className="cv-tour-row">
        <button type="button" data-paper-card="" className="cv-paper-btn" onClick={done ? onAgain : onCancel}>
          {done ? 'Probar de nuevo' : 'Cancelar'}
        </button>
        <button
          type="button"
          data-paper-card=""
          className="cv-paper-btn cv-paper-btn--go"
          disabled={!done && empty}
          onClick={() => onSave(verdict, text)}
        >
          {!done ? 'Guardar' : empty ? `${onward[0].toUpperCase()}${onward.slice(1)} sin comentar` : `Guardar y ${onward}`}
        </button>
      </div>
    </Dialog>
  )
}

interface CommentListProps {
  comments: readonly KeptComment[]
  reading: boolean
  loaded: 'loading' | 'ok' | 'failed'
  pending: number
  onRefresh: () => void
  onTour: () => void
}

function CommentList({ comments, reading, loaded, pending, onRefresh, onTour }: CommentListProps) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const groups = byStop(comments)
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(asText(comments))
      setCopied('yes')
    } catch {
      setCopied('no')
    }
  }
  return (
    <>
      <h1>{reading ? 'Comentarios del recorrido' : '¡Gracias por el recorrido!'}</h1>
      {!reading && pending === 0 && groups.length > 0 && <p>Tus comentarios ya quedaron guardados. No tenés que mandar nada.</p>}
      {pending > 0 && (
        <p className="cv-tour-warn" role="status">
          {pending === 1 ? 'Falta enviar 1 comentario.' : `Falta enviar ${pending} comentarios.`} Se mandan solos cuando haya conexión. Si no
          se mandan, copialos y pasalos por mensaje.
        </p>
      )}
      {loaded === 'failed' && pending === 0 && (
        <p className="cv-tour-warn" role="status">
          No se pudieron traer los comentarios guardados. Revisá la conexión y tocá Actualizar.
        </p>
      )}
      {groups.length === 0 && loaded !== 'failed' && <p>{loaded === 'loading' ? 'Buscando comentarios…' : 'Todavía no hay comentarios.'}</p>}
      {groups.map((g) => (
        <section key={g.number} className="cv-tour-group">
          <h2>
            {g.number}. {g.title}
          </h2>
          <ul>
            {g.comments.map((c) => (
              <li key={c.id}>
                {c.verdict && <span className={`cv-tour-chip cv-tour-chip--${c.verdict}`}>{verdictLabel(c.verdict)}</span>}
                {c.text && <p>{c.text}</p>}
                {reading && c.attempts > 0 && (
                  <small>
                    Antes de comentar: {c.approved} de {c.attempts} {c.attempts === 1 ? 'intento aprobado' : 'intentos aprobados'}
                  </small>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="cv-tour-row">
        <button type="button" data-paper-card="" className="cv-paper-btn" onClick={onTour}>
          {reading ? 'Ver el recorrido' : 'Volver al recorrido'}
        </button>
        {(reading || loaded === 'failed') && (
          <button type="button" data-paper-card="" className="cv-paper-btn" onClick={onRefresh}>
            Actualizar
          </button>
        )}
        {groups.length > 0 && (
          <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => void copy()}>
            {copied === 'yes' ? 'Copiado' : 'Copiar todo'}
          </button>
        )}
      </div>
      {copied === 'no' && (
        <textarea className="cv-tour-copy" aria-label="Comentarios para copiar" readOnly rows={6} value={asText(comments)} onFocus={(e) => e.target.select()} />
      )}
    </>
  )
}
