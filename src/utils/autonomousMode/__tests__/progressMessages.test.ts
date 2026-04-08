import { describe, test, expect } from 'bun:test'
import {
  generateTurnProgressMessage,
  generateCompletionMessage,
  generateRecoveryMessage,
  generateStartMessage,
  generateStopMessage,
  generateSummaryMessage,
  type ProgressContext,
  type ProgressMessageConfig,
} from '../progressMessages.js'

describe('generateTurnProgressMessage', () => {
  test('generates basic turn progress', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
    }

    const message = generateTurnProgressMessage(context)

    expect(message).toContain('Turn 3/10')
  })

  test('includes task goal in verbose mode', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      taskGoal: 'Build a feature',
    }

    const message = generateTurnProgressMessage(context, { verbose: true })

    expect(message).toContain('Goal: Build a feature')
  })

  test('includes last tool when enabled', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      lastTool: 'bash',
    }

    const message = generateTurnProgressMessage(context, {
      showToolDetails: true,
    })

    expect(message).toContain('Last action: bash')
  })

  test('shows retry count when present', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 2,
      maxRetries: 3,
    }

    const message = generateTurnProgressMessage(context)

    expect(message).toContain('Retries: 2/3')
  })

  test('shows elapsed time when enabled', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 5000,
    }

    const message = generateTurnProgressMessage(context, { showTiming: true })

    expect(message).toContain('Elapsed: 5s')
  })

  test('formats elapsed time correctly for milliseconds', () => {
    const context: ProgressContext = {
      turnNumber: 1,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 500,
    }

    const message = generateTurnProgressMessage(context, { showTiming: true })

    expect(message).toContain('500ms')
  })

  test('formats elapsed time correctly for minutes', () => {
    const context: ProgressContext = {
      turnNumber: 1,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 125000, // 2m 5s
    }

    const message = generateTurnProgressMessage(context, { showTiming: true })

    expect(message).toContain('2m 5s')
  })
})

describe('generateCompletionMessage', () => {
  test('generates success message', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      completionResult: {
        isComplete: true,
        reason: 'Task completed successfully',
        confidence: 0.95,
      },
    }

    const message = generateCompletionMessage(context)

    expect(message).toContain('✓ Task completed successfully')
    expect(message).toContain('Turns: 5')
  })

  test('includes reason in verbose mode', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      completionResult: {
        isComplete: true,
        reason: 'Found completion marker',
        confidence: 0.95,
      },
    }

    const message = generateCompletionMessage(context, { verbose: true })

    expect(message).toContain('Reason: Found completion marker')
  })

  test('shows confidence when low', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      completionResult: {
        isComplete: true,
        reason: 'Idle turns',
        confidence: 0.7,
      },
    }

    const message = generateCompletionMessage(context, { verbose: true })

    expect(message).toContain('Confidence: 70%')
  })

  test('generates incomplete message', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      completionResult: {
        isComplete: false,
        reason: 'Still working',
        confidence: 0.8,
      },
    }

    const message = generateCompletionMessage(context)

    expect(message).toContain('Task incomplete')
  })

  test('includes elapsed time when enabled', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 30000,
      completionResult: {
        isComplete: true,
        reason: 'Done',
        confidence: 0.95,
      },
    }

    const message = generateCompletionMessage(context, { showTiming: true })

    expect(message).toContain('Time: 30s')
  })
})

describe('generateRecoveryMessage', () => {
  test('generates retry message', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 1,
      maxRetries: 3,
      recoveryStrategy: {
        shouldRetry: true,
        delayMs: 2000,
        recoveryMessage: 'Retrying operation',
      },
    }

    const message = generateRecoveryMessage(context)

    expect(message).toContain('⟳ Retrying')
    expect(message).toContain('Attempt 2/3')
  })

  test('includes delay in verbose mode', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 1,
      maxRetries: 3,
      recoveryStrategy: {
        shouldRetry: true,
        delayMs: 5000,
        recoveryMessage: 'Retrying',
      },
    }

    const message = generateRecoveryMessage(context, { verbose: true })

    expect(message).toContain('Waiting 5s')
  })

  test('generates fatal error message', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 3,
      maxRetries: 3,
      recoveryStrategy: {
        shouldRetry: false,
        isFatal: true,
        recoveryMessage: 'Maximum retries exceeded',
      },
    }

    const message = generateRecoveryMessage(context)

    expect(message).toContain('✗ Fatal error - stopping')
  })

  test('generates alternative approach message', () => {
    const context: ProgressContext = {
      turnNumber: 3,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      recoveryStrategy: {
        shouldRetry: false,
        isFatal: false,
        recoveryMessage: 'Trying different method',
      },
    }

    const message = generateRecoveryMessage(context)

    expect(message).toContain('⚠ Error - trying alternative approach')
  })
})

describe('generateStartMessage', () => {
  test('generates basic start message', () => {
    const message = generateStartMessage('Build a feature', 10)

    expect(message).toContain('🤖 Starting autonomous mode')
  })

  test('includes goal and max turns in verbose mode', () => {
    const message = generateStartMessage('Build a feature', 10, {
      verbose: true,
    })

    expect(message).toContain('Goal: Build a feature')
    expect(message).toContain('Max turns: 10')
  })
})

describe('generateStopMessage', () => {
  test('generates stop message with reason', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
    }

    const message = generateStopMessage('User requested', context)

    expect(message).toContain('🛑 Autonomous mode stopped')
    expect(message).toContain('Reason: User requested')
  })

  test('includes turn count in verbose mode', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
    }

    const message = generateStopMessage('Completed', context, { verbose: true })

    expect(message).toContain('Turns completed: 5')
  })

  test('includes elapsed time when enabled', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 45000,
    }

    const message = generateStopMessage('Completed', context, {
      showTiming: true,
    })

    expect(message).toContain('Total time: 45s')
  })
})

describe('generateSummaryMessage', () => {
  test('generates basic summary', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 1,
      maxRetries: 3,
    }

    const message = generateSummaryMessage(context)

    expect(message).toContain('=== Autonomous Mode Summary ===')
    expect(message).toContain('Turns: 5/10')
  })

  test('includes retry count when present', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 2,
      maxRetries: 3,
    }

    const message = generateSummaryMessage(context, { verbose: true })

    expect(message).toContain('Retries: 2')
  })

  test('includes completion result when present', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      completionResult: {
        isComplete: true,
        reason: 'Task completed',
        confidence: 0.95,
      },
    }

    const message = generateSummaryMessage(context, { verbose: true })

    expect(message).toContain('Status: Complete')
  })

  test('includes elapsed time when enabled', () => {
    const context: ProgressContext = {
      turnNumber: 5,
      maxTurns: 10,
      retryCount: 0,
      maxRetries: 3,
      elapsedMs: 60000,
    }

    const message = generateSummaryMessage(context, { showTiming: true })

    expect(message).toContain('Duration: 1m 0s')
  })
})
