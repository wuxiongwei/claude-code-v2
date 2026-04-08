/**
 * Autonomous mode state management
 *
 * Tracks the state of autonomous mode execution including:
 * - Whether autonomous mode is currently active
 * - The task goal being pursued
 * - Retry attempts and turn counts
 */

interface AutonomousModeState {
  isActive: boolean
  taskGoal: string | null
  retryCount: number
  turnCount: number
}

let autonomousModeState: AutonomousModeState = {
  isActive: false,
  taskGoal: null,
  retryCount: 0,
  turnCount: 0,
}

/**
 * Set whether autonomous mode is currently active
 */
export function setAutonomousModeActive(active: boolean): void {
  autonomousModeState.isActive = active
  if (!active) {
    // Reset state when deactivating
    autonomousModeState.taskGoal = null
    autonomousModeState.retryCount = 0
    autonomousModeState.turnCount = 0
  }
}

/**
 * Check if autonomous mode is currently active
 */
export function isAutonomousModeActive(): boolean {
  return autonomousModeState.isActive
}

/**
 * Set the task goal for autonomous mode
 */
export function setAutonomousTaskGoal(goal: string): void {
  autonomousModeState.taskGoal = goal
}

/**
 * Get the current task goal
 */
export function getAutonomousTaskGoal(): string | null {
  return autonomousModeState.taskGoal
}

/**
 * Increment the retry counter
 */
export function incrementAutonomousRetry(): void {
  autonomousModeState.retryCount++
}

/**
 * Get the current retry count
 */
export function getAutonomousRetryCount(): number {
  return autonomousModeState.retryCount
}

/**
 * Reset the retry counter
 */
export function resetAutonomousRetry(): void {
  autonomousModeState.retryCount = 0
}

/**
 * Increment the turn counter
 */
export function incrementAutonomousTurn(): void {
  autonomousModeState.turnCount++
}

/**
 * Get the current turn count
 */
export function getAutonomousTurnCount(): number {
  return autonomousModeState.turnCount
}

/**
 * Check if autonomous mode should continue based on retry and turn limits
 */
export function shouldContinueAutonomous(
  maxRetries: number,
  maxTurns: number,
): boolean {
  if (!autonomousModeState.isActive) {
    return false
  }

  if (autonomousModeState.retryCount >= maxRetries) {
    return false
  }

  if (autonomousModeState.turnCount >= maxTurns) {
    return false
  }

  return true
}

/**
 * Get the full autonomous mode state (for debugging/testing)
 */
export function getAutonomousModeState(): Readonly<AutonomousModeState> {
  return { ...autonomousModeState }
}

/**
 * Reset all autonomous mode state (for testing)
 */
export function resetAutonomousModeState(): void {
  autonomousModeState = {
    isActive: false,
    taskGoal: null,
    retryCount: 0,
    turnCount: 0,
  }
}
