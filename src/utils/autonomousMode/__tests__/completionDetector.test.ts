import { describe, test, expect } from 'bun:test'
import { randomUUID } from 'crypto'
import type { Message } from 'src/types/message.js'
import type { TextBlockParam, ToolUseBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import {
  detectCompletion,
  detectFailure,
} from '../completionDetector.js'

function createMessage(
  type: 'user' | 'assistant' | 'system',
  content: string | Array<TextBlockParam | ToolUseBlockParam>,
): Message {
  return {
    type,
    uuid: randomUUID(),
    message: {
      role: type === 'user' ? 'user' : 'assistant',
      content,
    },
  }
}

describe('detectCompletion', () => {
  test('returns not complete for empty message history', () => {
    const result = detectCompletion([])

    expect(result.isComplete).toBe(false)
    expect(result.reason).toContain('No messages')
  })

  test('detects completion with explicit marker', () => {
    const messages = [
      createMessage('user', 'Do the task'),
      createMessage('assistant', 'I will complete the task now.'),
      createMessage('assistant', 'Task completed successfully!'),
    ]

    const result = detectCompletion(messages)

    expect(result.isComplete).toBe(true)
    expect(result.reason).toContain('completion marker')
    expect(result.confidence).toBeGreaterThan(0.9)
  })

  test('detects completion with "done" marker', () => {
    const messages = [
      createMessage('user', 'Build the feature'),
      createMessage('assistant', 'All done! The feature is ready.'),
    ]

    const result = detectCompletion(messages)

    expect(result.isComplete).toBe(true)
    expect(result.reason).toContain('done')
  })

  test('detects completion with "finished" marker', () => {
    const messages = [
      createMessage('user', 'Fix the bug'),
      createMessage('assistant', 'The bug is finished being fixed.'),
    ]

    const result = detectCompletion(messages)

    expect(result.isComplete).toBe(true)
    expect(result.reason).toContain('finished')
  })

  test('detects completion after idle turns', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', [
        { type: 'text', text: 'Working on it' },
        { type: 'tool_use', id: 'tool_1', name: 'bash', input: { command: 'ls' } },
      ]),
      createMessage('assistant', 'First step processed'),
      createMessage('assistant', 'Second step processed'),
    ]

    const result = detectCompletion(messages, { maxIdleTurns: 2 })

    expect(result.isComplete).toBe(true)
    expect(result.reason).toContain('consecutive turns without tool calls')
  })

  test('does not detect completion with recent tool calls', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', [
        { type: 'text', text: 'Working on it' },
        { type: 'tool_use', id: 'tool_1', name: 'bash', input: { command: 'ls' } },
      ]),
    ]

    const result = detectCompletion(messages, { maxIdleTurns: 2 })

    expect(result.isComplete).toBe(false)
    expect(result.reason).toContain('Still active')
  })

  test('strict mode requires explicit markers', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'Working on it'),
      createMessage('assistant', 'Still working'),
    ]

    const result = detectCompletion(messages, {
      strictMode: true,
      maxIdleTurns: 2,
    })

    expect(result.isComplete).toBe(false)
    expect(result.reason).toContain('Strict mode')
  })

  test('strict mode allows explicit markers', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'Task complete!'),
    ]

    const result = detectCompletion(messages, { strictMode: true })

    expect(result.isComplete).toBe(true)
  })

  test('uses custom completion markers', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'All systems go!'),
    ]

    const result = detectCompletion(messages, {
      completionMarkers: ['all systems go'],
    })

    expect(result.isComplete).toBe(true)
    expect(result.reason).toContain('all systems go')
  })

  test('handles messages with no assistant messages', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('system', 'System message'),
    ]

    const result = detectCompletion(messages)

    expect(result.isComplete).toBe(false)
    expect(result.reason).toContain('No assistant messages')
  })
})

describe('detectFailure', () => {
  test('returns not failed for empty messages', () => {
    const result = detectFailure([])

    expect(result.isFailed).toBe(false)
  })

  test('detects system error messages', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('system', 'Error: Operation failed'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(true)
    expect(result.reason).toContain('System error')
  })

  test('detects failure indicators in assistant messages', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'I cannot complete this task due to permissions.'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(true)
    expect(result.reason).toContain('cannot complete')
  })

  test('detects "unable to" failure indicator', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'I am unable to proceed with this operation.'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(true)
    expect(result.reason).toContain('unable to')
  })

  test('detects "failed to" failure indicator', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'The operation failed to execute properly.'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(true)
    expect(result.reason).toContain('failed to')
  })

  test('does not detect failure in normal messages', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'Working on it successfully.'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(false)
  })

  test('does not detect failure with "fail" in different context', () => {
    const messages = [
      createMessage('user', 'Do something'),
      createMessage('assistant', 'This will not fail, it will succeed.'),
    ]

    const result = detectFailure(messages)

    expect(result.isFailed).toBe(false)
  })
})
