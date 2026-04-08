/**
 * Progress message generation for autonomous mode
 *
 * Generates user-friendly progress updates for display during autonomous execution:
 * - Turn progress
 * - Tool execution status
 * - Completion status
 * - Error recovery status
 */

import type { Message } from 'src/types/message.js'
import type { CompletionResult } from './completionDetector.js'
import type { RecoveryStrategy } from './errorRecovery.js'

export interface ProgressMessageConfig {
  /** Whether to show detailed progress */
  verbose?: boolean
  /** Whether to show tool execution details */
  showToolDetails?: boolean
  /** Whether to show timing information */
  showTiming?: boolean
}

export interface ProgressContext {
  /** Current turn number */
  turnNumber: number
  /** Maximum turns allowed */
  maxTurns: number
  /** Current retry count */
  retryCount: number
  /** Maximum retries allowed */
  maxRetries: number
  /** Task goal description */
  taskGoal?: string
  /** Last tool executed */
  lastTool?: string
  /** Completion detection result */
  completionResult?: CompletionResult
  /** Recovery strategy (if recovering from error) */
  recoveryStrategy?: RecoveryStrategy
  /** Elapsed time in milliseconds */
  elapsedMs?: number
}

/**
 * Format elapsed time in human-readable format
 */
function formatElapsedTime(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`
  }

  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) {
    return `${seconds}s`
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}m ${remainingSeconds}s`
}

/**
 * Generate a progress message for the current turn
 */
export function generateTurnProgressMessage(
  context: ProgressContext,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false, showToolDetails = true, showTiming = false } = config
  const {
    turnNumber,
    maxTurns,
    retryCount,
    maxRetries,
    taskGoal,
    lastTool,
    elapsedMs,
  } = context

  const parts: string[] = []

  // Turn progress
  const turnProgress = `Turn ${turnNumber}/${maxTurns}`
  parts.push(turnProgress)

  // Task goal (if provided)
  if (taskGoal && verbose) {
    parts.push(`Goal: ${taskGoal}`)
  }

  // Last tool executed
  if (lastTool && showToolDetails) {
    parts.push(`Last action: ${lastTool}`)
  }

  // Retry count (if any)
  if (retryCount > 0) {
    parts.push(`Retries: ${retryCount}/${maxRetries}`)
  }

  // Elapsed time
  if (elapsedMs !== undefined && showTiming) {
    parts.push(`Elapsed: ${formatElapsedTime(elapsedMs)}`)
  }

  return parts.join(' | ')
}

/**
 * Generate a completion message
 */
export function generateCompletionMessage(
  context: ProgressContext,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false, showTiming = false } = config
  const { completionResult, turnNumber, elapsedMs } = context

  if (!completionResult) {
    return 'Task completed'
  }

  const parts: string[] = []

  if (completionResult.isComplete) {
    parts.push('✓ Task completed successfully')

    if (verbose && completionResult.reason) {
      parts.push(`Reason: ${completionResult.reason}`)
    }

    if (completionResult.confidence < 0.9 && verbose) {
      parts.push(
        `Confidence: ${Math.round(completionResult.confidence * 100)}%`,
      )
    }
  } else {
    parts.push('Task incomplete')

    if (verbose && completionResult.reason) {
      parts.push(`Reason: ${completionResult.reason}`)
    }
  }

  // Add turn count
  parts.push(`Turns: ${turnNumber}`)

  // Add elapsed time
  if (elapsedMs !== undefined && showTiming) {
    parts.push(`Time: ${formatElapsedTime(elapsedMs)}`)
  }

  return parts.join(' | ')
}

/**
 * Generate an error recovery message
 */
export function generateRecoveryMessage(
  context: ProgressContext,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false } = config
  const { recoveryStrategy, retryCount, maxRetries } = context

  if (!recoveryStrategy) {
    return 'Recovering from error...'
  }

  const parts: string[] = []

  if (recoveryStrategy.shouldRetry) {
    parts.push('⟳ Retrying...')

    if (recoveryStrategy.delayMs && verbose) {
      const delaySec = Math.round(recoveryStrategy.delayMs / 1000)
      parts.push(`Waiting ${delaySec}s`)
    }

    parts.push(`Attempt ${retryCount + 1}/${maxRetries}`)
  } else if (recoveryStrategy.isFatal) {
    parts.push('✗ Fatal error - stopping')
  } else {
    parts.push('⚠ Error - trying alternative approach')
  }

  if (verbose && recoveryStrategy.recoveryMessage) {
    parts.push(recoveryStrategy.recoveryMessage)
  }

  return parts.join(' | ')
}

/**
 * Generate a starting message for autonomous mode
 */
export function generateStartMessage(
  taskGoal: string,
  maxTurns: number,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false } = config

  const parts: string[] = []

  parts.push('🤖 Starting autonomous mode')

  if (verbose) {
    parts.push(`Goal: ${taskGoal}`)
    parts.push(`Max turns: ${maxTurns}`)
  }

  return parts.join(' | ')
}

/**
 * Generate a stopping message for autonomous mode
 */
export function generateStopMessage(
  reason: string,
  context: ProgressContext,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false, showTiming = false } = config
  const { turnNumber, elapsedMs } = context

  const parts: string[] = []

  parts.push('🛑 Autonomous mode stopped')
  parts.push(`Reason: ${reason}`)

  if (verbose) {
    parts.push(`Turns completed: ${turnNumber}`)
  }

  if (elapsedMs !== undefined && showTiming) {
    parts.push(`Total time: ${formatElapsedTime(elapsedMs)}`)
  }

  return parts.join(' | ')
}

/**
 * Generate a summary message for the autonomous session
 */
export function generateSummaryMessage(
  context: ProgressContext,
  config: ProgressMessageConfig = {},
): string {
  const { verbose = false, showTiming = false } = config
  const {
    turnNumber,
    maxTurns,
    retryCount,
    completionResult,
    elapsedMs,
    taskGoal,
  } = context

  const parts: string[] = []

  parts.push('=== Autonomous Mode Summary ===')

  if (taskGoal) {
    parts.push(`Task: ${taskGoal}`)
  }

  if (completionResult) {
    const status = completionResult.isComplete ? 'Completed' : 'Incomplete'
    parts.push(`Status: ${status}`)

    if (verbose && completionResult.reason) {
      parts.push(`  ${completionResult.reason}`)
    }
  }

  parts.push(`Turns: ${turnNumber}/${maxTurns}`)

  if (retryCount > 0) {
    parts.push(`Retries: ${retryCount}`)
  }

  if (elapsedMs !== undefined && showTiming) {
    parts.push(`Duration: ${formatElapsedTime(elapsedMs)}`)
  }

  return parts.join('\n')
}

/**
 * Extract the last tool name from messages
 */
export function extractLastToolName(messages: Message[]): string | undefined {
  // Iterate backwards to find the last tool use
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (message.type !== 'assistant') {
      continue
    }

    const content = message.message?.content
    if (!content || typeof content === 'string') {
      continue
    }

    // Find tool_use blocks
    for (const block of content) {
      if (block.type === 'tool_use') {
        return (block as { name: string }).name
      }
    }
  }

  return undefined
}
