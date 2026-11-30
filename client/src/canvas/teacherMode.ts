// Teacher unlock for the dev surfaces. Children get the plain game; a teacher
// opens `?docente=pulpito` once on a device and `?dev` / `?nivel=` work again
// there. `?docente=off` turns it back off. All decisions are pure functions over
// explicit arguments (search string, storage); only the thin wrappers at the
// bottom touch `window`.

export const TEACHER_KEY = 'cursiva.teacher.v1'
export const TEACHER_CODE = 'pulpito'

export type TeacherParam = 'unlock' | 'lock' | null

/** Minimal slice of `Storage`, so tests need no DOM. */
export interface FlagStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function teacherParam(search: string): TeacherParam {
  try {
    const v = new URLSearchParams(search).get('docente')
    if (v === TEACHER_CODE) return 'unlock'
    if (v === 'off') return 'lock'
  } catch {
    // malformed query string: no teacher action
  }
  return null
}

/** The query string without `docente` (and `?` only when something is left). */
export function stripParam(search: string, name: string): string {
  try {
    const params = new URLSearchParams(search)
    params.delete(name)
    const rest = params.toString()
    return rest ? `?${rest}` : ''
  } catch {
    return ''
  }
}

export function readTeacherFlag(storage: FlagStorage | null): boolean {
  try {
    return storage?.getItem(TEACHER_KEY) === '1'
  } catch {
    return false
  }
}

/** Applies `?docente=` to storage. Returns the flag now in force and whether the
 *  URL carried a `docente` param that should be stripped. */
export function applyTeacherParam(
  search: string,
  storage: FlagStorage | null,
): { teacher: boolean; strip: boolean } {
  const action = teacherParam(search)
  let hasParam = false
  try {
    hasParam = new URLSearchParams(search).has('docente')
  } catch {
    // ignore
  }
  try {
    if (action === 'unlock') storage?.setItem(TEACHER_KEY, '1')
    else if (action === 'lock') storage?.removeItem(TEACHER_KEY)
  } catch {
    // storage unavailable: the unlock simply does not stick
  }
  return { teacher: readTeacherFlag(storage), strip: hasParam }
}

/** Dev surfaces (reset button, score overlay, `?nivel=mapa`): the dev build, or a
 *  teacher who also asked for them with `?dev`. */
export function devModeOn(search: string, teacher: boolean, devBuild: boolean): boolean {
  if (devBuild) return true
  if (!teacher) return false
  try {
    return new URLSearchParams(search).has('dev')
  } catch {
    return false
  }
}

/** `?nivel=` deep links: the dev build or an unlocked teacher. Otherwise the
 *  `nivel` and `dev` params are removed so the child gets the normal game. */
export function gateDeepLinks(search: string, teacher: boolean, devBuild: boolean): string {
  if (devBuild || teacher) return search
  return stripParam(stripParam(search, 'nivel'), 'dev')
}

function storageOrNull(): FlagStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function isTeacher(): boolean {
  return readTeacherFlag(storageOrNull())
}

/** Call once before the first render: honours `?docente=` and removes it from the URL. */
export function consumeTeacherParam(): void {
  if (typeof window === 'undefined') return
  const { strip } = applyTeacherParam(window.location.search, storageOrNull())
  if (!strip) return
  try {
    const next = stripParam(window.location.search, 'docente')
    window.history.replaceState(null, '', `${window.location.pathname}${next}${window.location.hash}`)
  } catch {
    // cosmetic only
  }
}
