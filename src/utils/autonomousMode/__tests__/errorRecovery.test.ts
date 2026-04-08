import { describe, test, expect } from 'bun:test'
import {
  determineRecoveryStrategy,
  createRecoveryMessage,
  extractErrorInfo,
  isToolResultError,
  type ErrorContext,
} from '../errorRecovery.js'

describe('determineRecoveryStrategy', () => {
  test('retries on transient network errors', () => {
    const context: ErrorContext = {
      error: new Error('Network timeout'),
      attemptNumber: 0,
    }
    const strategy = determineRecoveryStrategy(context)
    expect(strategy.shouldRetry).toBe(true)
    expect(strategy.delayMs).toBeGreaterThan(0)
    expect(strategy.isFatal).toBeFalsy()
  })

  test('does not retry after max attempts', () => {
    const context: ErrorContext = {
      error: new Error('Network timeout'),
      attemptNumber: 3,
    }
    const strategy = determineRecoveryStrategy(context, { maxRetries: 3 })
    expect(strategy.shouldRetry).toBe(false)
    expect(strategy.isFatal).toBe(true)
    expect(strategy.recoveryMessage).toContain('Maximum retry')
  })

  test('marks authentication errors as fatal', () => {
    const context: ErrorContext = {
      error: new Error('Authentication failed'),
      attemptNumber: 0,
    }
    const strategy = determineRecoveryStrategy(context)
    expect(strategy.shouldRetry).toBe(false)
    expect(strategy.isFatal).toBe(true)
    expect(strategy.recoveryMessage).toContain('Fatal error')
  })

  test('handles permission denials without retry by default', () => {
    const context: ErrorContext = {
      error: 'Permission denied',
      toolName: 'bash',
      attemptNumber: 0,
      permissionResult: { behavior: 'deny', message: 'denied', decisionReason: { type: 'mode', mode: 'default' } },
    }
    const strategy = determineRecoveryStrategy(context)
    expect(strategy.shouldRetry).toBe(false)
    expect(strategy.isFatal).toBe(false)
    expect(strategy.recoveryMessage).toContain('Permission denied')
  })

  test('retries permission denials when configured', () => {
    const context: ErrorContext = {
      error: 'Permission denied',
      toolName: 'bash',
      attemptNumber: 0,
      permissionResult: { behavior: 'deny', message: 'denied', decisionReason: { type: 'mode', mode: 'default' } },
    }
    const strategy = determineRecoveryStrategy(context, { retryOnPermissionDenial: true })
    expect(strategy.shouldRetry).toBe(true)
    expect(strategy.delayMs).toBeGreaterThan(0)
  })

  test('applies exponential backoff', () => {
    const ctx1: ErrorContext = { error: new Error('Rate limit exceeded'), attemptNumber: 0 }
    const ctx2: ErrorContext = { error: new Error('Rate limit exceeded'), attemptNumber: 1 }
    const s1 = determineRecoveryStrategy(ctx1, { initialBackoffMs: 1000, backoffMultiplier: 2 })
    const s2 = determineRecoveryStrategy(ctx2, { initialBackoffMs: 1000, backoffMultiplier: 2 })
    expect(s2.delayMs!).toBeGreaterThan(s1.delayMs!)
  })

  test('respects max backoff delay', () => {
    const context: ErrorContext = { error: new Error('Rate limit exceeded'), attemptNumber: 2 }
    const strategy = determineRecoveryStrategy(context, {
      maxRetries: 10,
      initialBackoffMs: 1000,
      maxBackoffMs: 5000,
      backoffMultiplier: 2,
    })
    expect(strategy.delayMs).toBeLessThanOrEqual(5000)
  })

  test('handles non-retryable errors gracefully', () => {
    const context: ErrorContext = { error: new Error('Invalid input format'), attemptNumber: 0 }
    const strategy = determineRecoveryStrategy(context)
    expect(strategy.shouldRetry).toBe(false)
    expect(strategy.isFatal).toBe(false)
    expect(strategy.recoveryMessage).toContain('different approach')
  })
})

describe('createRecoveryMessage', () => {
  test('creates message for retry strategy', () => {
    const context: ErrorContext = {
      error: new Error('Network timeout'),
      toolName: 'bash',
      attemptNumber: 1,
    }
    const strategy = { shouldRetry: true, delayMs: 2000, recoveryMessage: 'Retrying after delay' }
    const message = createRecoveryMessage(strategy, context)
    expect(message).not.toBeNull()
    expect(message?.type).toBe('system')
    expect(message?.message?.content).toContain('Retrying')
    expect(message?.message?.content).toContain('bash')
  })

  test('returns null when no recovery message', () => {
    const context: ErrorContext = { error: new Error('Some error'), attemptNumber: 0 }
    const strategy = { shouldRetry: false, isFatal: false }
    const message = createRecoveryMessage(strategy, context)
    expect(message).toBeNull()
  })

  test('includes attempt number in message', () => {
    const context: ErrorContext = { error: new Error('Network timeout'), attemptNumber: 2 }
    const strategy = { shouldRetry: true, recoveryMessage: 'Retrying' }
    const message = createRecoveryMessage(strategy, context)
    expect(message?.message?.content).toContain('Attempt: 3')
  })
})

describe('extractErrorInfo', () => {
  test('extracts error message from Error object', () => {
    const info = extractErrorInfo(new Error('Something went wrong'))
    expect(info.message).toBe('Something went wrong')
    expect(info.isRetryable).toBeDefined()
    expect(info.isFatal).toBeDefined()
  })

  test('extracts error message from string', () => {
    const info = extractErrorInfo('Operation failed')
    expect(info.message).toBe('Operation failed')
  })

  test('handles unknown error types', () => {
    const info = extractErrorInfo({ code: 500, text: 'Server error' })
    expect(info.message).toContain('Unknown error')
  })

  test('handles null', () => {
    const info = extractErrorInfo(null)
    expect(info.message).toContain('Unknown error')
  })
})

describe('isToolResultError', () => {
  test('detects error in tool result', () => {
    expect(isToolResultError({ data: null, error: 'Tool execution failed' })).toBe(true)
  })

  test('returns false for successful result', () => {
    expect(isToolResultError({ data: { success: true } })).toBe(false)
  })

  test('returns false for non-object', () => {
    expect(isToolResultError('not an object')).toBe(false)
    expect(isToolResultError(null)).toBe(false)
    expect(isToolResultError(undefined)).toBe(false)
  })
})
