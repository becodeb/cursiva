import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installPaperButtons } from './puppet/PaperButton'
import { consumeTeacherParam } from './canvas/teacherMode'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Missing #root element in index.html')
}

// Before the first render: `?docente=pulpito` / `?docente=off` set the teacher flag
// and leave the URL.
consumeTeacherParam()

installPaperButtons(document)

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)