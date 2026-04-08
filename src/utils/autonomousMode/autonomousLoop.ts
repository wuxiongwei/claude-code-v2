/**
 * Autonomous loop - drives the QueryEngine in a multi-turn loop
 * with completion detection and error recovery.
 */

import type { SDKMessage } from '../../entrypoints/agentSdkTypes.js'
import type { QueryEngine } from '../../QueryEngine.js'
import type { Message } from '../../types/message.js'
import { detectCompletion, detectFailure } from './completionDetector.js'
import {
  determineRecoveryStrategy,
  waitForBackoff,
  type ErrorRecoveryConfig,
} from './errorRecovery.js'
import {
  generateCompletionMessage,
  generateRecoveryMessage,
  generateStartMessage,
  generateStopMessage,
  generateSummaryMessage,
  generateTurnProgressMessage,
  type ProgressContext,
  type ProgressMessageConfig,
} from './progressMessages.js'
import { getAutonomousModeConfig } from '../settings/settings.js'

export interface AutonomousLoopConfig {
  taskGoal: string
  maxTurns?: number
  maxRetries?: number
  errorRecovery?: ErrorRecoveryConfig
  progressConfig?: ProgressMessageConfig
  onProgress?: (message: string) => void
  abortSignal?: AbortSignal
}

export interface AutonomousLoopResult {
  success: boolean
  reason: string
  turnCount: number
  retryCount: number
  messages: Message[]
}

/**
 * Run the autonomous loop using the provided QueryEngine.
 * Yields SDKMessages from each turn, then returns a final result.
 */
export async function* runAutonomousLoop(
  engine: QueryEngine,
  getMessages: () => Message[],
  config: AutonomousLoopConfig,
): AsyncGenerator<SDKMessage, AutonomousLoopResult, unknown> {
  const globalConfig = getAutonomousModeConfig()
  const {
    taskGoal,
    maxTurns = globalConfig.maxTurns,
    maxRetries = globalConfig.maxRetries,
    errorRecovery = {},
    progressConfig = {},
    onProgress,
    abortSignal,
  } = config

  let turnCount = 0
  let retryCount = 0
  const startTime = Date.now()

  const notify = (msg: string) => onProgress?.(msg)
  const makeContext = (): ProgressContext => ({
    turnNumber: turnCount,
    maxTurns,
    retryCount,
    maxRetries,
    taskGoal,
    elapsedMs: Date.now() - startTime,
  })

  notify(generateStartMessage(taskGoal, maxTurns, progressConfig))

  while (turnCount < maxTurns && retryCount < maxRetries) {
    if (abortSignal?.aborted) {
      notify(generateStopMessage('Aborted by user', makeContext(), progressConfig))
      return {
        success: false,
        reason: 'Aborted by user',
        turnCount,
        retryCount,
        messages: getMessages(),
      }
    }

    const prompt =
      turnCount === 0
        ? buildAutonomousPrompt(taskGoal)
        : buildContinuationPrompt(taskGoal, turnCount)

    notify(generateTurnProgressMessage(makeContext(), progressConfig))

    try {
      for await (const message of engine.submitMessage(prompt)) {
        yield message

        if (message.type === 'result' && message.is_error) {
          const errorMsg = message.errors?.[0] ?? 'Unknown error'
          const errorContext = { error: new Error(String(errorMsg)), attemptNumber: retryCount }
          const strategy = determineRecoveryStrategy(errorContext, errorRecovery)

          if (!strategy.shouldRetry || strategy.isFatal) {
            notify(generateStopMessage(strategy.recoveryMessage ?? 'Fatal error', makeContext(), progressConfig))
            return {
              success: false,
              reason: strategy.recoveryMessage ?? 'Fatal error',
              turnCount,
              retryCount,
              messages: getMessages(),
            }
          }

          notify(generateRecoveryMessage({ ...makeContext(), recoveryStrategy: strategy }, progressConfig))

          if (strategy.delayMs) {
            await waitForBackoff(strategy.delayMs)
          }

          retryCount++
        }
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      const strategy = determineRecoveryStrategy({ error, attemptNumber: retryCount }, errorRecovery)

      if (!strategy.shouldRetry || strategy.isFatal) {
        return { success: false, reason: error.message, turnCount, retryCount, messages: getMessages() }
      }

      notify(generateRecoveryMessage({ ...makeContext(), recoveryStrategy: strategy }, progressConfig))

      if (strategy.delayMs) {
        await waitForBackoff(strategy.delayMs)
      }

      retryCount++
      continue
    }

    turnCount++

    const messages = getMessages()

    const failureResult = detectFailure(messages)
    if (failureResult.isFailed) {
      return { success: false, reason: failureResult.reason ?? 'Task failed', turnCount, retryCount, messages }
    }

    const completionResult = detectCompletion(messages, { maxIdleTurns: 2 })
    if (completionResult.isComplete) {
      notify(generateCompletionMessage({ ...makeContext(), completionResult }, progressConfig))
      notify(generateSummaryMessage({ ...makeContext(), completionResult }, progressConfig))
      return { success: true, reason: completionResult.reason, turnCount, retryCount, messages }
    }
  }

  const limitReason =
    turnCount >= maxTurns ? `Reached max turns (${maxTurns})` : `Reached max retries (${maxRetries})`
  notify(generateSummaryMessage(makeContext(), progressConfig))

  return { success: false, reason: limitReason, turnCount, retryCount, messages: getMessages() }
}

function buildAutonomousPrompt(taskGoal: string): string {
  return [
    'You are operating in autonomous mode. Your task is:',
    '',
    taskGoal,
    '',
    'Work through this task step by step using available tools. When you have completed the task, clearly state that you are done.',
  ].join('\n')
}

function buildContinuationPrompt(taskGoal: string, turn: number): string {
  return `Continue working on the task (turn ${turn + 1}): ${taskGoal}`
}
