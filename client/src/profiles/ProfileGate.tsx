// Wraps the game: nobody plays before a profile is chosen. The picker shows at
// every app open (a shared tablet cannot assume the same child), which also makes
// it the one-tap "continue" button of a child who has played before.
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { noteScreen } from '../telemetry'
import { setActiveProfile, getActiveProfile } from './active'
import { GrownUpArea, GrownUpCorner } from './GrownUp'
import type { PictureKey } from './pictureKey'
import { PROFILE_CSS } from './ProfileUi'
import { progressSign } from './progressSign'
import {
  addProfile,
  loadProfiles,
  migrateLegacyProgress,
  removeProfile,
  suggestLook,
  MAX_PROFILES,
  type Profile,
} from './registry'
import type { KeyOutcome } from './sync'
import { KeyEntry, ProfileCreator, ProfilePicker, type KeyNotice } from './screens'
import { deviceStorage, type StorageLike } from './storage'

type Screen = { at: 'pick' } | { at: 'new' } | { at: 'key' } | { at: 'play'; profile: Profile }

export type { KeyOutcome }

export interface ProfileGateProps {
  /** The game, mounted once per chosen profile. */
  children: (profile: Profile) => ReactNode
  /** Called after a profile is chosen (sync hooks in here); never awaited. */
  onEnter?: (profile: Profile) => void
  /** Looks the key up elsewhere and, if found, creates the profile with its progress. */
  onKey?: (key: PictureKey) => Promise<KeyOutcome>
  /** Tests inject a fake; the app uses the device storage. */
  storage?: StorageLike
  rng?: () => number
}

/** `?nivel=` and `?dev` links are for adults reviewing the game: they skip the picker. */
export function bypassesPicker(search: string): boolean {
  const params = new URLSearchParams(search)
  return params.has('nivel') || params.has('dev')
}

export default function ProfileGate({ children, onEnter, onKey, storage, rng = Math.random }: ProfileGateProps) {
  const [raw] = useState<StorageLike>(() => storage ?? deviceStorage())
  const [profiles, setProfiles] = useState<Profile[]>(() => {
    migrateLegacyProgress(raw, rng)
    return loadProfiles(raw)
  })
  const [screen, setScreen] = useState<Screen>({ at: 'pick' })
  const [grownUp, setGrownUp] = useState(false)
  // The game's own screens report themselves; the picker and its sub-screens do it here.
  useEffect(() => {
    if (screen.at !== 'play') noteScreen(`profiles-${screen.at}`)
  }, [screen.at])

  const enter = (profile: Profile) => {
    setActiveProfile(profile, raw)
    onEnter?.(profile)
    setScreen({ at: 'play', profile })
  }

  const remove = (id: string) => {
    const wasActive = getActiveProfile()?.id === id
    setProfiles(removeProfile(raw, id))
    if (wasActive) window.location.reload()
  }

  const goToPicker = () => {
    // A reload, not a state change: modules keep per-session caches (the pulpito look,
    // the session strokes) that belong to the child who is leaving.
    if (getActiveProfile()) window.location.reload()
    else setScreen({ at: 'pick' })
  }

  let body: ReactNode
  if (screen.at === 'play') {
    body = <Fragment key={screen.profile.id}>{children(screen.profile)}</Fragment>
  } else if (screen.at === 'new') {
    body = (
      <ProfileCreator
        initial={suggestLook(profiles, rng)}
        onBack={() => setScreen({ at: 'pick' })}
        onDone={(look) => {
          const { profiles: next, profile } = addProfile(raw, look, rng)
          setProfiles(next)
          enter(profile)
        }}
      />
    )
  } else if (screen.at === 'key') {
    body = (
      <KeyEntry
        onBack={() => setScreen({ at: 'pick' })}
        onSubmit={async (key): Promise<KeyNotice> => {
          const outcome = onKey ? await onKey(key) : ({ status: 'offline' } as const)
          if (outcome.status === 'ok') {
            setProfiles(loadProfiles(raw))
            enter(outcome.profile)
            return null
          }
          return outcome.status
        }}
      />
    )
  } else {
    body = (
      <ProfilePicker
        profiles={profiles}
        progress={Object.fromEntries(profiles.map((p) => [p.id, progressSign(raw, p.id)]))}
        onPick={enter}
        onNew={() => (profiles.length >= MAX_PROFILES ? setGrownUp(true) : setScreen({ at: 'new' }))}
        onKey={() => setScreen({ at: 'key' })}
      />
    )
  }

  return (
    <>
      <style>{PROFILE_CSS}</style>
      {body}
      {/* Only on the picker: over the game the lock covered trees and the Pulpito. */}
      {screen.at === 'pick' && <GrownUpCorner onOpen={() => setGrownUp(true)} />}
      {grownUp && (
        <GrownUpArea
          profiles={profiles}
          activeId={getActiveProfile()?.id ?? null}
          onDelete={remove}
          onSwitch={screen.at === 'play' ? goToPicker : undefined}
          onClose={() => setGrownUp(false)}
        />
      )}
    </>
  )
}
