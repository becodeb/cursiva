// One way to open the level store, so nobody opens it a second way.
//
// `LevelProgressStore` reads `localStorage` ONCE, in its constructor, and
// serves every later read from memory. That is the right shape for a screen
// that owns it for a session — and exactly the wrong thing to construct twice,
// because the second instance never sees the first one's writes. It also has
// to be handed the one-time phase-1 copy-forward migration before anyone reads
// it, or a returning child's old progress is invisible.
//
// Both rules are easy to get half-right in two places (the app shell needs
// records to render the home; the game shell needs the store itself), so they
// live here instead.
//
// `migrateDuckCase` (design.md §6), `migrateNivel3` (design.md §7),
// `migrateEntrance` (design.md §8), `migrateDuckOneCluePerLevel` (T40) and
// `migrateNewClueLevels` (T44), `migrateNewCases` (T45) and `migrateDottedSteps` run the same way,
// alongside `migratePhase1`. No two migrations write the same id.
import { LevelProgressStore } from './LevelProgressStore'
import { migratePhase1 } from './migratePhase1'
import { migrateDuckCase } from './migrateDuckCase'
import { migrateNivel3 } from './migrateNivel3'
import { migrateEntrance } from './migrateEntrance'
import { migrateDuckOneCluePerLevel } from './migrateDuckOneCluePerLevel'
import { migrateNewClueLevels } from './migrateNewClueLevels'
import { migrateNewCases } from './migrateNewCases'
import { migrateDottedSteps } from './migrateDottedSteps'

/**
 * A freshly-loaded store, migrated.
 *
 * Every migration is idempotent by construction — a destination id
 * that already carries a record is never touched again — so calling this on
 * every visit to the home costs one storage read and changes nothing on
 * later calls.
 */
export function openProgressStore(): LevelProgressStore {
  const store = new LevelProgressStore()
  // Applied one after another, each reading the store the previous one left:
  // `migrateDuckOneCluePerLevel` reads `duck-trail2`, which `migrateDuckCase`
  // may have just seeded for a child coming from the pre-duck catalog.
  for (const migrate of [
    migratePhase1,
    migrateDuckCase,
    migrateNivel3,
    migrateEntrance,
    migrateDuckOneCluePerLevel,
    // T44: the new clue levels of the night, fish and monkey cases.
    migrateNewClueLevels,
    // T45: the sheep's and the turtles' new pistas levels.
    migrateNewCases,
    migrateDottedSteps,
  ]) {
    for (const [levelId, record] of Object.entries(migrate(store.all()))) {
      store.save(levelId, record)
    }
  }
  return store
}
