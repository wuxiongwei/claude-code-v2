import * as React from 'react'
import { Box, Text } from '../../ink.js'
import { env } from '../../utils/env.js'

export type ClawdPose =
  | 'default'
  | 'arms-up' // both arms raised (used during jump)
  | 'look-left' // both pupils shifted left
  | 'look-right' // both pupils shifted right

type Props = {
  pose?: ClawdPose
}

// Standard-terminal pose fragments. Each row is split into segments so we can
// vary only the parts that change (eyes, arms) while keeping the body/bg spans
// stable. All poses end up 9 cols wide.
//
// arms-up: the row-2 arm shapes (▝▜ / ▛▘) move to row 1 as their
// bottom-heavy mirrors (▗▟ / ▙▖) — same silhouette, one row higher.
//
// look-* use top-quadrant eye chars (▙/▟) so both eyes change from the
// default (▛/▜, bottom pupils) — otherwise only one eye would appear to move.
type Segments = {
  /** row 1 left (no bg): optional raised arm + side */
  r1L: string
  /** row 1 eyes (with bg): left-eye, forehead, right-eye */
  r1E: string
  /** row 1 right (no bg): side + optional raised arm */
  r1R: string
  /** row 2 left (no bg): arm + body curve */
  r2L: string
  /** row 2 right (no bg): body curve + arm */
  r2R: string
}

// Cat poses — same 9-col budget as the original robot.
// Row 0: ears  (/\ /\)
// Row 1: face with eyes (bg-filled)
// Row 2: paws
const POSES: Record<ClawdPose, Segments> = {
  default:     { r1L: '▟▙', r1E: '▛███▜', r1R: '▟▙', r2L: '▝▜', r2R: '▛▘' },
  'look-left': { r1L: '▟▙', r1E: '▟███▟', r1R: '▟▙', r2L: '▝▜', r2R: '▛▘' },
  'look-right':{ r1L: '▟▙', r1E: '▙███▙', r1R: '▟▙', r2L: '▝▜', r2R: '▛▘' },
  'arms-up':   { r1L: '▟▙', r1E: '▛███▜', r1R: '▟▙', r2L: ' ▜', r2R: '▛ ' },
}

// Apple Terminal cat eyes
const APPLE_EYES: Record<ClawdPose, string> = {
  default:      ' ▗   ▖ ',
  'look-left':  ' ▘   ▘ ',
  'look-right': ' ▝   ▝ ',
  'arms-up':    ' ▗   ▖ ',
}

export function Clawd({ pose = 'default' }: Props = {}): React.ReactNode {
  if (env.terminal === 'Apple_Terminal') {
    return <AppleTerminalClawd pose={pose} />
  }
  const p = POSES[pose]
  return (
    <Box flexDirection="column">
      {/* ears row */}
      <Text color="clawd_body">{p.r1L}     {p.r1R}</Text>
      {/* face row */}
      <Text>
        <Text color="clawd_body" backgroundColor="clawd_background">
          {p.r1E}
        </Text>
      </Text>
      {/* body row */}
      <Text>
        <Text color="clawd_body">{p.r2L}</Text>
        <Text color="clawd_body" backgroundColor="clawd_background">
          █████
        </Text>
        <Text color="clawd_body">{p.r2R}</Text>
      </Text>
      {/* paws */}
      <Text color="clawd_body">
        {'  '}▘▘ ▝▝{'  '}
      </Text>
    </Box>
  )
}

function AppleTerminalClawd({ pose }: { pose: ClawdPose }): React.ReactNode {
  // Apple's Terminal: use background-color fills for the body shape.
  return (
    <Box flexDirection="column" alignItems="center">
      <Text color="clawd_body">▟▙   ▟▙</Text>
      <Text>
        <Text color="clawd_body">▗</Text>
        <Text color="clawd_background" backgroundColor="clawd_body">
          {APPLE_EYES[pose]}
        </Text>
        <Text color="clawd_body">▖</Text>
      </Text>
      <Text backgroundColor="clawd_body">{' '.repeat(7)}</Text>
      <Text color="clawd_body">▘▘ ▝▝</Text>
    </Box>
  )
}
