import { describe, expect, test, beforeEach } from 'bun:test'
import {
  getAutonomousModeState,
  getAutonomousRetryCount,
  getAutonomousTaskGoal,
  getAutonomousTurnCount,
  incrementAutonomousRetry,
  incrementAutonomousTurn,
  isAutonomousModeActive,
  resetAutonomousModeState,
  resetAutonomousRetry,
  setAutonomousModeActive,
  setAutonomousTaskGoal,
  shouldContinueAutonomous,
} from '../autonomousModeState.js'

describe('autonomousModeState', () => {
  beforeEach(() => {
    resetAutonomousModeState()
  })

  test('initial state is inactive', () => {
    expect(isAutonomousModeActive()).toBe(false)
    expect(getAutonomousTaskGoal()).toBe(null)
    expect(getAutonomousRetryCount()).toBe(0)
    expect(getAutonomousTurnCount()).toBe(0)
  })

  test('setAutonomousModeActive activates mode', () => {
    setAutonomousModeActive(true)
    expect(isAutonomousModeActive()).toBe(true)
  })

  test('setAutonomousModeActive(false) resets state', () => {
    setAutonomousModeActive(true)
    setAutonomousTaskGoal('test goal')
    incrementAutonomousRetry()
    incrementAutonomousTurn()

    setAutonomousModeActive(false)

    expect(isAutonomousModeActive()).toBe(false)
    expect(getAutonomousTaskGoal()).toBe(null)
    expect(getAutonomousRetryCount()).toBe(0)
    expect(getAutonomousTurnCount()).toBe(0)
  })

  test('setAutonomousTaskGoal sets goal', () => {
    const goal = 'Build a web server'
    setAutonomousTaskGoal(goal)
    expect(getAutonomousTaskGoal()).toBe(goal)
  })

  test('incrementAutonomousRetry increments counter', () => {
    expect(getAutonomousRetryCount()).toBe(0)
    incrementAutonomousRetry()
    expect(getAutonomousRetryCount()).toBe(1)
    incrementAutonomousRetry()
    expect(getAutonomousRetryCount()).toBe(2)
  })

  test('resetAutonomousRetry resets counter', () => {
    incrementAutonomousRetry()
    incrementAutonomousRetry()
    expect(getAutonomousRetryCount()).toBe(2)
    resetAutonomousRetry()
    expect(getAutonomousRetryCount()).toBe(0)
  })

  test('incrementAutonomousTurn increments counter', () => {
    expect(getAutonomousTurnCount()).toBe(0)
    incrementAutonomousTurn()
    expect(getAutonomousTurnCount()).toBe(1)
    incrementAutonomousTurn()
    expect(getAutonomousTurnCount()).toBe(2)
  })

  test('shouldContinueAutonomous returns false when inactive', () => {
    expect(shouldContinueAutonomous(3, 50)).toBe(false)
  })

  test('shouldContinueAutonomous returns true when active and under limits', () => {
    setAutonomousModeActive(true)
    expect(shouldContinueAutonomous(3, 50)).toBe(true)
  })

  test('shouldContinueAutonomous returns false when retry limit reached', () => {
    setAutonomousModeActive(true)
    incrementAutonomousRetry()
    incrementAutonomousRetry()
    incrementAutonomousRetry()
    expect(shouldContinueAutonomous(3, 50)).toBe(false)
  })

  test('shouldContinueAutonomous returns false when turn limit reached', () => {
    setAutonomousModeActive(true)
    for (let i = 0; i < 50; i++) {
      incrementAutonomousTurn()
    }
    expect(shouldContinueAutonomous(3, 50)).toBe(false)
  })

  test('getAutonomousModeState returns full state', () => {
    setAutonomousModeActive(true)
    setAutonomousTaskGoal('test goal')
    incrementAutonomousRetry()
    incrementAutonomousTurn()

    const state = getAutonomousModeState()
    expect(state.isActive).toBe(true)
    expect(state.taskGoal).toBe('test goal')
    expect(state.retryCount).toBe(1)
    expect(state.turnCount).toBe(1)
  })

  test('resetAutonomousModeState resets all state', () => {
    setAutonomousModeActive(true)
    setAutonomousTaskGoal('test goal')
    incrementAutonomousRetry()
    incrementAutonomousTurn()

    resetAutonomousModeState()

    expect(isAutonomousModeActive()).toBe(false)
    expect(getAutonomousTaskGoal()).toBe(null)
    expect(getAutonomousRetryCount()).toBe(0)
    expect(getAutonomousTurnCount()).toBe(0)
  })
})
