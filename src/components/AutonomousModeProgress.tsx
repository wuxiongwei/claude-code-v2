import * as React from 'react'
import { Box, Text } from '../ink.js'
import { ProgressBar } from './design-system/ProgressBar.js'

type Props = {
  taskGoal: string
  turnCount: number
  maxTurns: number
  retryCount: number
  maxRetries: number
  isComplete?: boolean
  isFailed?: boolean
  lastAction?: string
}

export function AutonomousModeProgress({
  taskGoal,
  turnCount,
  maxTurns,
  retryCount,
  maxRetries,
  isComplete = false,
  isFailed = false,
  lastAction,
}: Props): React.ReactNode {
  const turnRatio = Math.min(1, turnCount / maxTurns)
  const statusIcon = isComplete ? '✓' : isFailed ? '✗' : '⟳'
  const statusColor: 'success' | 'error' | 'warning' = isComplete
    ? 'success'
    : isFailed
      ? 'error'
      : 'warning'

  return (
    <Box flexDirection="column" marginY={1}>
      <Box flexDirection="row" gap={1}>
        <Text color={statusColor} bold>
          {statusIcon} Auto
        </Text>
        <Text dimColor>·</Text>
        <Text>{taskGoal.length > 60 ? taskGoal.slice(0, 57) + '…' : taskGoal}</Text>
      </Box>
      <Box flexDirection="row" gap={1} paddingLeft={2}>
        <ProgressBar ratio={turnRatio} width={20} fillColor="cyan_FOR_SUBAGENTS_ONLY" />
        <Text dimColor>
          turn {turnCount}/{maxTurns}
          {retryCount > 0 && ` · ${retryCount}/${maxRetries} retries`}
        </Text>
      </Box>
      {lastAction && (
        <Box paddingLeft={2}>
          <Text dimColor>{lastAction}</Text>
        </Box>
      )}
    </Box>
  )
}
