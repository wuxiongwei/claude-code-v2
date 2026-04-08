/**
 * Completion detection for autonomous mode
 *
 * Detects when a task is complete using heuristics:
 * - Model output contains completion markers
 * - Consecutive turns without tool calls
 * - Explicit completion signals
 */

import type { Message } from 'src/types/message.js'
import type { ContentBlock } from '@anthropic-ai/sdk/resources/index.mjs'

export interface CompletionDetectorConfig {
  /** Maximum consecutive turns without tool calls before considering complete */
  maxIdleTurns?: number
  /** Completion marker phrases to look for in model output */
  completionMarkers?: string[]
  /** Whether to enable strict completion detection (requires explicit markers) */
  strictMode?: boolean
}

export interface CompletionResult {
  /** Whether the task is considered complete */
  isComplete: boolean
  /** Reason for completion (or why not complete) */
  reason: string
  /** Confidence level (0-1) */
  confidence: number
}

const DEFAULT_COMPLETION_MARKERS = [
  'task complete',
  'task completed',
  'finished',
  'done',
  'completed successfully',
  'all set',
  'ready to go',
  'implementation complete',
  'work is complete',
  'everything is done',
]

const DEFAULT_MAX_IDLE_TURNS = 2

/**
 * Check if a message contains tool calls
 */
function hasToolCalls(message: Message): boolean {
  if (message.type !== 'assistant') {
    return false
  }

  const content = message.message?.content
  if (!content || typeof content === 'string') {
    return false
  }

  return content.some(
    (block: ContentBlock) => block.type === 'tool_use',
  )
}

/**
 * Extract text content from a message
 */
function extractTextContent(message: Message): string {
  if (message.type !== 'assistant') {
    return ''
  }

  const content = message.message?.content
  if (!content) {
    return ''
  }

  if (typeof content === 'string') {
    return content
  }

  return content
    .filter((block: ContentBlock) => block.type === 'text')
    .map((block: ContentBlock) => (block as { text: string }).text)
    .join(' ')
}

/**
 * Check if text contains completion markers
 */
function containsCompletionMarkers(
  text: string,
  markers: string[],
): { found: boolean; marker?: string } {
  const lowerText = text.toLowerCase()

  for (const marker of markers) {
    if (lowerText.includes(marker.toLowerCase())) {
      return { found: true, marker }
    }
  }

  return { found: false }
}

/**
 * Count consecutive turns without tool calls from the end of message history
 */
function countIdleTurns(messages: Message[]): number {
  let count = 0

  // Iterate backwards through messages
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (message.type !== 'assistant') {
      continue
    }

    if (hasToolCalls(message)) {
      break
    }

    count++
  }

  return count
}

/**
 * Detect if the task is complete based on message history
 */
export function detectCompletion(
  messages: Message[],
  config: CompletionDetectorConfig = {},
): CompletionResult {
  const {
    maxIdleTurns = DEFAULT_MAX_IDLE_TURNS,
    completionMarkers = DEFAULT_COMPLETION_MARKERS,
    strictMode = false,
  } = config

  if (messages.length === 0) {
    return {
      isComplete: false,
      reason: 'No messages yet',
      confidence: 1.0,
    }
  }

  // Get the last assistant message
  const lastAssistantMessage = [...messages]
    .reverse()
    .find(m => m.type === 'assistant')

  if (!lastAssistantMessage) {
    return {
      isComplete: false,
      reason: 'No assistant messages found',
      confidence: 1.0,
    }
  }

  const textContent = extractTextContent(lastAssistantMessage)

  // Check for explicit completion markers
  const markerCheck = containsCompletionMarkers(textContent, completionMarkers)

  if (markerCheck.found) {
    return {
      isComplete: true,
      reason: `Found completion marker: "${markerCheck.marker}"`,
      confidence: 0.95,
    }
  }

  // In strict mode, require explicit markers
  if (strictMode) {
    return {
      isComplete: false,
      reason: 'Strict mode: no completion marker found',
      confidence: 0.9,
    }
  }

  // Check for idle turns (no tool calls)
  const idleTurns = countIdleTurns(messages)

  if (idleTurns >= maxIdleTurns) {
    return {
      isComplete: true,
      reason: `${idleTurns} consecutive turns without tool calls`,
      confidence: 0.7,
    }
  }

  return {
    isComplete: false,
    reason: `Still active (${idleTurns}/${maxIdleTurns} idle turns)`,
    confidence: 0.8,
  }
}

/**
 * Check if the last message indicates an error or failure
 */
export function detectFailure(messages: Message[]): {
  isFailed: boolean
  reason?: string
} {
  if (messages.length === 0) {
    return { isFailed: false }
  }

  const lastMessage = messages[messages.length - 1]

  // Check for system error messages
  if (lastMessage.type === 'system') {
    const content = lastMessage.message?.content
    if (typeof content === 'string' && content.toLowerCase().includes('error')) {
      return {
        isFailed: true,
        reason: 'System error detected',
      }
    }
  }

  // Check for assistant messages indicating failure
  if (lastMessage.type === 'assistant') {
    const textContent = extractTextContent(lastMessage).toLowerCase()

    const failureIndicators = [
      'cannot complete',
      'unable to',
      'failed to',
      'error occurred',
      'something went wrong',
      'not possible',
    ]

    for (const indicator of failureIndicators) {
      if (textContent.includes(indicator)) {
        return {
          isFailed: true,
          reason: `Failure indicator: "${indicator}"`,
        }
      }
    }
  }

  return { isFailed: false }
}
