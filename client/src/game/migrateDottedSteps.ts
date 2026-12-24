// The second letter of each sitting used to skip its dotted step; now every letter is met over
// the line, over the dots and beside its model (`docs/32`). A child who had already copied one
// of those letters must not be sent back to it, nor see its chapter open again: the dotted step
// is filed for them from the copy they did. Copy-forward only, like `migrateNewClueLevels.ts`.
import { letterLevelIds } from '../levels/notebookLevels'
import { TEACHING_ORDER } from '../levels/curriculum'
import { EMPTY_RECORD, type LevelRecord } from './types'

export function migrateDottedSteps(records: Readonly<Record<string, LevelRecord>>): Record<string, LevelRecord> {
  const changed: Record<string, LevelRecord> = {}
  for (const char of TEACHING_ORDER) {
    const [, dotted, copy, memory] = letterLevelIds(char)
    if ((records[dotted]?.approvals ?? 0) > 0) continue
    const source = [records[copy], records[memory]].find((r) => r && r.approvals > 0)
    if (!source) continue
    changed[dotted] = { ...EMPTY_RECORD, ...records[dotted], approvals: 1, attempts: Math.max(1, records[dotted]?.attempts ?? 0), bestAccuracy: source.bestAccuracy }
  }
  return changed
}
