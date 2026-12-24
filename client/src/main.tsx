import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installPaperButtons } from './puppet/PaperButton'
import { consumeTeacherParam } from './canvas/teacherMode'
import { startActivityLog } from './telemetry'
import { watchErrors } from './telemetry/errors'
import RescueBoundary from './screen/RescueBoundary'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Missing #root element in index.html')
}

// Before the first render: `?docente=pulpito` / `?docente=off` set the teacher flag
// and leave the URL.
consumeTeacherParam()

installPaperButtons(document)

// After the teacher flag is settled: every event carries it. Best effort, never blocks the first render.
startActivityLog()
watchErrors(window)

createRoot(root).render(
  <StrictMode>
    {/* The last net, for what breaks outside the game (the profile picker). Inside it,
        `App.tsx` has its own, which goes back to the map without asking who is playing. */}
    <RescueBoundary>{() => <App />}</RescueBoundary>
  </StrictMode>,
)
// Offline support: production only, after the page has loaded, and silent on any
// failure (private mode, old browsers, http). A new worker takes over on the next
// open; the page in use is never reloaded.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
