/**
 * Error recovery and retry logic for autonomous mode
 *
 * Handles:
 * - Tool execution failures
 * - API errors
 * - Permission denials
 * - Retry strategies with exponential backoff
 */

import type { Message } from 'src/types/message.js'
import type { PermissionResult } from 'src/types/permissions.js'

export interface ErrorRecoveryConfig {
  /** Maximum number of retries for a single error */
  maxRetries?: number
  /** Initial backoff delay in milliseconds */
  initialBackoffMs?: number
  /** Maximum backoff delay in milliseconds */
  maxBackoffMs?: number
  /** Backoff multiplier */
  backoffMultiplier?: number
  /** Whether to retry on permission denials */
  retryOnPermissionDenial?: boolean
  /** Whether to retry on API errors */
  retryOnApiError?: boolean
}

export interface ErrorContext {
  /** The error that occurred */
  error: Error | string
  /** The tool that failed (if applicable) */
  toolName?: string
  /** The tool input that caused the error */
  toolInput?: unknown
  /** Number of previous retry attempts */
  attemptNumber: number
  /** Permission result (if permission-related) */
  permissionResult?: PermissionResult
}

export interface RecoveryStrategy {
  /** Whether to retry the operation */
  shouldRetry: boolean
  /** Delay before retry in milliseconds */
  delayMs?: number
  /** Recovery message to add to conversation */
  recoveryMessage?: string
  /** Whether this is a fatal error (stop autonomous mode) */
  isFatal?: boolean
}

const DEFAULT_MAX_RETRIES = 3
const DEFAULT_INITIAL_BACKOFF_MS = 1000
const DEFAULT_MAX_BACKOFF_MS = 30000
const DEFAULT_BACKOFF_MULTIPLIER = 2

/**
 * Calculate exponential backoff delay
 */
function calculateBackoff(
  attemptNumber: number,
  initialMs: number,
  maxMs: number,
  multiplier: number,
): number {
  const delay = initialMs * Math.pow(multiplier, attemptNumber)
  return Math.min(delay, maxMs)
}

/**
 * Check if an error is retryable
 */
function isRetryableError(error: Error | string): boolean {
  const errorMessage = typeof error === 'string' ? error : error.message
  const lowerMessage = errorMessage.toLowerCase()

  // Network/API errors that are typically transient
  const retryablePatterns = [
    'timeout',
    'econnreset',
    'econnrefused',
    'network',
    'rate limit',
    'too many requests',
    '429',
    '500',
    '502',
    '503',
    '504',
    'overloaded',
  ]

  return retryablePatterns.some(pattern => lowerMessage.includes(pattern))
}

/**
 * Check if an error is fatal (should stop autonomous mode)
 */
function isFatalError(error: Error | string): boolean {
  const errorMessage = typeof error === 'string' ? error : error.message
  const lowerMessage = errorMessage.toLowerCase()

  const fatalPatterns = [
    'authentication failed',
    'invalid api key',
    'unauthorized',
    '401',
    '403',
    'forbidden',
    'quota exceeded',
    'insufficient credits',
  ]

  return fatalPatterns.some(pattern => lowerMessage.includes(pattern))
}

/**
 * Determine recovery strategy for an error
 */
export function determineRecoveryStrategy(
  context: ErrorContext,
  config: ErrorRecoveryConfig = {},
): RecoveryStrategy {
  const {
    maxRetries = DEFAULT_MAX_RETRIES,
    initialBackoffMs = DEFAULT_INITIAL_BACKOFF_MS,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    backoffMultiplier = DEFAULT_BACKOFF_MULTIPLIER,
    retryOnPermissionDenial = false,
    retryOnApiError = true,
  } = config

  const { error, attemptNumber, permissionResult, toolName } = context

  // Check if we've exceeded max retries
  if (attemptNumber >= maxRetries) {
    return {
      shouldRetry: false,
      isFatal: true,
      recoveryMessage: `Maximum retry attempts (${maxRetries}) exceeded`,
    }
  }

  // Check for fatal errors
  if (isFatalError(error)) {
    return {
      shouldRetry: false,
      isFatal: true,
      recoveryMessage: `Fatal error: ${typeof error === 'string' ? error : error.message}`,
    }
  }

  // Handle permission denials
  if (permissionResult && permissionResult.behavior === 'deny') {
    if (!retryOnPermissionDenial) {
      return {
        shouldRetry: false,
        isFatal: false,
        recoveryMessage: `Permission denied for ${toolName || 'tool'}. Trying alternative approach.`,
      }
    }

    return {
      shouldRetry: true,
      delayMs: calculateBackoff(
        attemptNumber,
        initialBackoffMs,
        maxBackoffMs,
        backoffMultiplier,
      ),
      recoveryMessage: `Permission denied. Retrying with different approach (attempt ${attemptNumber + 1}/${maxRetries})`,
    }
  }

  // Handle retryable errors
  if (isRetryableError(error)) {
    if (!retryOnApiError) {
      return {
        shouldRetry: false,
        isFatal: false,
        recoveryMessage: 'Transient error occurred. Continuing with alternative approach.',
      }
    }

    const delayMs = calculateBackoff(
      attemptNumber,
      initialBackoffMs,
      maxBackoffMs,
      backoffMultiplier,
    )

    return {
      shouldRetry: true,
      delayMs,
      recoveryMessage: `Retrying after ${Math.round(delayMs / 1000)}s (attempt ${attemptNumber + 1}/${maxRetries})`,
    }
  }

  // Non-retryable error, but not fatal
  return {
    shouldRetry: false,
    isFatal: false,
    recoveryMessage: `Error: ${typeof error === 'string' ? error : error.message}. Trying different approach.`,
  }
}

/**
 * Create a recovery message to add to the conversation
 */
export function createRecoveryMessage(
  strategy: RecoveryStrategy,
  context: ErrorContext,
): Message | null {
  if (!strategy.recoveryMessage) {
    return null
  }

  const { error, toolName, attemptNumber } = context

  const errorDetails = typeof error === 'string' ? error : error.message
  const toolInfo = toolName ? ` (${toolName})` : ''

  const fullMessage = [
    strategy.recoveryMessage,
    `\nError details${toolInfo}: ${errorDetails}`,
    attemptNumber > 0 ? `\nAttempt: ${attemptNumber + 1}` : '',
  ]
    .filter(Boolean)
    .join('')

  // Create a system message with the recovery information
  return {
    type: 'system',
    uuid: crypto.randomUUID(),
    message: {
      role: 'system',
      content: fullMessage,
    },
  } as Message
}

/**
 * Wait for the specified delay (for backoff)
 */
export async function waitForBackoff(delayMs: number): Promise<void> {
  if (delayMs <= 0) {
    return
  }

  return new Promise(resolve => setTimeout(resolve, delayMs))
}

/**
 * Extract error information from various error types
 */
export function extractErrorInfo(error: unknown): {
  message: string
  isRetryable: boolean
  isFatal: boolean
} {
  let message: string

  if (error instanceof Error) {
    message = error.message
  } else if (typeof error === 'string') {
    message = error
  } else if (error && typeof error === 'object' && 'message' in error) {
    message = String((error as { message: unknown }).message)
  } else {
    message = 'Unknown error'
  }

  return {
    message,
    isRetryable: isRetryableError(message),
    isFatal: isFatalError(message),
  }
}

/**
 * Check if a tool result indicates an error
 */
export function isToolResultError(result: unknown): boolean {
  if (!result || typeof result !== 'object') {
    return false
  }

  const resultObj = result as Record<string, unknown>

  // Check for common error indicators
  if ('error' in resultObj && resultObj.error) {
    return true
  }

  if ('success' in resultObj && resultObj.success === false) {
    return true
  }

  if ('status' in resultObj && resultObj.status === 'error') {
    return true
  }

  return false
}
