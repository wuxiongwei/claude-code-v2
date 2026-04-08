import { describe, test, expect, mock, beforeEach } from 'bun:test'
import { runAutonomousLoop } from '../autonomousLoop.js'
import type { QueryEngine } from '../../../QueryEngine.js'
import type { Message } from '../../../types/message.js'
import type { SDKMessage } from '../../../entrypoints/agentSdkTypes.js'

function makeEngine(responses: SDKMessage[][]): QueryEngine {
  let callIndex = 0
  return {
    submitMessage: mock(async function* () {
      const msgs = responses[callIndex++] ?? []
      for (const msg of msgs) {
        yield msg
      }
    }),
  } as unknown as QueryEngine
}

function makeResultMessage(isError = false, content = 'Done'): SDKMessage {
  return {
    type: 'result',
    subtype: 'success',
    is_error: isError,
    result: content,
    errors: isError ? [content] : undefined,
    session_id: 'test',
    total_cost_usd: 0,
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  } as unknown as SDKMessage
}

function makeAssistantMessage(text: string): Message {
  return {
    type: 'assistant',
    message: {
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      content: [{ type: 'text', text }],
      model: 'claude-test',
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    },
    uuid: 'uuid-test',
    requestId: undefined,
  } as unknown as Message
}

async function drainLoop(gen: ReturnType<typeof runAutonomousLoop>) {
  let result = await gen.next()
  while (!result.done) {
    result = await gen.next()
  }
  return result.value
}

describe('runAutonomousLoop', () => {
  let messages: Message[]

  beforeEach(() => {
    messages = []
  })

  test('completes successfully when task is done', async () => {
    messages = [makeAssistantMessage('Task complete. I have finished the work.')]
    const engine = makeEngine([[makeResultMessage()]])

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 5,
        maxRetries: 3,
      }),
    )

    expect(result.success).toBe(true)
    expect(result.turnCount).toBe(1)
  })

  test('stops at max turns when task never completes', async () => {
    messages = [makeAssistantMessage('Still working on it.')]
    const engine = makeEngine([
      [makeResultMessage()],
      [makeResultMessage()],
      [makeResultMessage()],
    ])

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 3,
        maxRetries: 5,
      }),
    )

    expect(result.success).toBe(false)
    expect(result.reason).toContain('max turns')
    expect(result.turnCount).toBe(3)
  })

  test('aborts when signal is triggered', async () => {
    const controller = new AbortController()
    controller.abort()

    const engine = makeEngine([[makeResultMessage()]])

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 5,
        maxRetries: 3,
        abortSignal: controller.signal,
      }),
    )

    expect(result.success).toBe(false)
    expect(result.reason).toContain('Aborted')
  })

  test('calls onProgress callback', async () => {
    messages = [makeAssistantMessage('Task complete. Done.')]
    const engine = makeEngine([[makeResultMessage()]])
    const calls: string[] = []

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 5,
        maxRetries: 3,
        onProgress: msg => calls.push(msg),
      }),
    )

    expect(calls.length).toBeGreaterThan(0)
    expect(result.success).toBe(true)
  })

  test('handles retryable error and increments retryCount', async () => {
    messages = [makeAssistantMessage('Task complete. Done.')]
    const engine = makeEngine([
      [makeResultMessage(true, 'timeout connecting to server')],
      [makeResultMessage()],
    ])

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 5,
        maxRetries: 3,
        errorRecovery: { initialBackoffMs: 0 },
      }),
    )

    expect(result.retryCount).toBeGreaterThan(0)
  })

  test('stops at max retries on repeated retryable errors', async () => {
    const engine = makeEngine([
      [makeResultMessage(true, 'timeout error 1')],
      [makeResultMessage(true, 'timeout error 2')],
      [makeResultMessage(true, 'timeout error 3')],
    ])

    const result = await drainLoop(
      runAutonomousLoop(engine, () => messages, {
        taskGoal: 'do something',
        maxTurns: 10,
        maxRetries: 3,
        errorRecovery: { initialBackoffMs: 0 },
      }),
    )

    expect(result.success).toBe(false)
    expect(result.retryCount).toBeGreaterThanOrEqual(3)
  })
})
