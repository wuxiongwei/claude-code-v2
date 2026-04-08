/**
 * Autonomous mode utilities
 *
 * Central export point for all autonomous mode utility modules
 */

export {
  detectCompletion,
  detectFailure,
  type CompletionDetectorConfig,
  type CompletionResult,
} from './completionDetector.js'

export {
  determineRecoveryStrategy,
  createRecoveryMessage,
  extractErrorInfo,
  isToolResultError,
  waitForBackoff,
  type ErrorRecoveryConfig,
  type ErrorContext,
  type RecoveryStrategy,
} from './errorRecovery.js'

export {
  generateTurnProgressMessage,
  generateCompletionMessage,
  generateRecoveryMessage,
  generateStartMessage,
  generateStopMessage,
  generateSummaryMessage,
  type ProgressMessageConfig,
  type ProgressContext,
} from './progressMessages.js'

export {
  requestPlan,
  validatePlan,
  formatPlan,
  createPlanProgress,
  markStepCompleted,
  markStepFailed,
  isPlanComplete,
  getPlanCompletionPercentage,
  type PlanningConfig,
  type PlanStep,
  type ExecutionPlan,
  type PlanningResult,
  type PlanProgress,
} from './planningPhase.js'

export {
  runAutonomousLoop,
  type AutonomousLoopConfig,
  type AutonomousLoopResult,
} from './autonomousLoop.js'
