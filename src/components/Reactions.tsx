import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { openCookieConsent } from '../lib/cookies'
import {
  REACTION_TYPES,
  fetchMyReaction,
  fetchReactionCounts,
  getIdentifier,
  toggleReaction,
  type TargetType,
} from '../lib/reactions'
import type { ReactionCount, ReactionType } from '../lib/types'

const HOVER_DELAY_MS = 400
const LONG_PRESS_MS = 500

/** Facebook-style reactions on an article, comment, or announcement.
 *  One per person per item, changeable/removable.
 *
 *  Interaction (like Facebook): a quick tap/click on Like adds (or
 *  removes) a Like. Hovering the Like button on desktop, or
 *  long-pressing it on mobile, pops the seven reactions up above it
 *  — there is no separate "choose a reaction" button.
 *
 *  Public visitors are identified by their device cookie — if they
 *  have not accepted cookies, the cookie banner re-opens instead of
 *  recording a reaction. */
export default function Reactions({
  targetType,
  targetId,
}: {
  targetType: TargetType
  targetId: string
}) {
  const { user } = useAuth()
  const [counts, setCounts] = useState<ReactionCount[]>([])
  const [mine, setMine] = useState<ReactionType | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressed = useRef(false)
  // Mobile browsers also fire an emulated mouseenter after a tap — ignore
  // hover-open right after a touch so a tap doesn't pop the picker up.
  const lastTouchAt = useRef(0)

  async function reload(identifier: string | null) {
    const { counts: c } = await fetchReactionCounts(targetType, targetId)
    setCounts(c)
    if (identifier) setMine(await fetchMyReaction(targetType, targetId, identifier))
  }

  useEffect(() => {
    reload(getIdentifier(user?.id ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetType, targetId, user])

  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current)
      if (hideTimer.current) clearTimeout(hideTimer.current)
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
    },
    [],
  )

  function total(): number {
    return counts.reduce((sum, c) => sum + c.count, 0)
  }

  async function onPick(type: ReactionType) {
    setNotice('')
    const identifier = getIdentifier(user?.id ?? null)
    if (!identifier) {
      // No consent yet — show the cookie window again instead of reacting.
      openCookieConsent()
      setNotice('Accept cookies first to react — the cookie window is open below.')
      return
    }
    const result = await toggleReaction(targetType, targetId, identifier, type, mine)
    if (!result.ok) {
      setNotice(result.message ?? 'Could not save your reaction.')
      return
    }
    setPickerOpen(false)
    await reload(identifier)
  }

  function onQuickLike() {
    // A long press also fires a click when the finger lifts — ignore it,
    // the picker is already open.
    if (longPressed.current) {
      longPressed.current = false
      return
    }
    if (mine) {
      void onPick(mine) // Tapping your own reaction again removes it.
    } else {
      void onPick('like')
    }
  }

  // Desktop: hovering the Like button opens the picker after a short
  // delay; moving off the whole reaction area closes it.
  function onHoverStart() {
    if (Date.now() - lastTouchAt.current < 1000) return
    if (hideTimer.current) clearTimeout(hideTimer.current)
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setPickerOpen(true), HOVER_DELAY_MS)
  }

  function onHoverEnd() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setPickerOpen(false), 200)
  }

  // Mobile: holding the Like button opens the picker; a quick tap
  // stays a Like because the timer never fires.
  function onTouchStart() {
    lastTouchAt.current = Date.now()
    longPressed.current = false
    if (longPressTimer.current) clearTimeout(longPressTimer.current)
    longPressTimer.current = setTimeout(() => {
      longPressed.current = true
      setPickerOpen(true)
    }, LONG_PRESS_MS)
  }

  function onTouchEnd() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current)
  }

  const top = [...counts].sort((a, b) => b.count - a.count).slice(0, 3)
  const myEmoji = REACTION_TYPES.find((r) => r.type === mine)?.emoji

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="relative"
          onMouseEnter={onHoverStart}
          onMouseLeave={onHoverEnd}
        >
          {pickerOpen ? (
            <div className="absolute bottom-full left-0 z-20 mb-2 flex gap-1 rounded-full border border-gray-300 bg-white p-1.5 shadow-lg">
              {REACTION_TYPES.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  onClick={() => void onPick(r.type)}
                  title={r.label}
                  aria-label={r.label}
                  className={`rounded-full px-1.5 py-0.5 text-2xl transition-transform hover:scale-125 ${
                    mine === r.type ? 'bg-[#f6f4f2] ring-2 ring-[#6e1124]' : ''
                  }`}
                >
                  {r.emoji}
                </button>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            onClick={onQuickLike}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onTouchMove={onTouchEnd}
            onContextMenu={(e) => e.preventDefault()}
            className={`touch-none select-none rounded-full border px-3 py-1.5 text-sm font-semibold ${
              mine ? 'border-[#6e1124] bg-[#6e1124] text-white' : 'border-gray-300 bg-white text-black'
            }`}
          >
            {mine ? `${myEmoji} ${REACTION_TYPES.find((r) => r.type === mine)?.label}` : '👍 Like'}
          </button>
        </div>
        {total() > 0 ? (
          <span className="text-sm text-black/70">
            {top.map((c) => `${REACTION_TYPES.find((r) => r.type === c.reaction_type)?.emoji} ${c.count}`).join(' · ')}{' '}
            ({total()} total)
          </span>
        ) : (
          <span className="text-sm text-black/70">Be the first to react.</span>
        )}
      </div>
      {notice ? <p className="mt-2 text-sm text-red-800">{notice}</p> : null}
    </div>
  )
}
