/**
 * Planning phase integration for autonomous mode
 */

export interface PlanningConfig {
  enabled?: boolean
  maxPlanningTimeMs?: number
  requireApproval?: boolean
  planningModel?: string
}

export interface PlanStep {
  stepNumber: number
  description: string
  expectedTools?: string[]
  complexity?: number
  dependencies?: number[]
}

export interface ExecutionPlan {
  goal: string
  steps: PlanStep[]
  estimatedTurns?: number
  riskLevel?: 'low' | 'medium' | 'high'
  createdAt: Date
}

export interface PlanningResult {
  success: boolean
  plan?: ExecutionPlan
  error?: string
  planningTimeMs: number
}

export interface PlanProgress {
  plan: ExecutionPlan
  currentStep: number
  completedSteps: Set<number>
  failedSteps: Set<number>
  startTime: Date
}

export async function requestPlan(
  _taskGoal: string,
  _config: PlanningConfig = {},
): Promise<PlanningResult> {
  const startTime = Date.now()
  return {
    success: false,
    error: 'Planning phase not yet implemented - will be integrated with QueryEngine',
    planningTimeMs: Date.now() - startTime,
  }
}

export function validatePlan(plan: ExecutionPlan): { valid: boolean; issues: string[] } {
  const issues: string[] = []

  if (plan.steps.length === 0) {
    issues.push('Plan has no steps')
  }

  const stepNumbers = plan.steps.map(s => s.stepNumber)
  if (stepNumbers.length !== new Set(stepNumbers).size) {
    issues.push('Plan has duplicate step numbers')
  }

  for (const step of plan.steps) {
    if (!step.description || step.description.trim().length === 0) {
      issues.push(`Step ${step.stepNumber} has no description`)
    }
    if (step.dependencies) {
      for (const dep of step.dependencies) {
        if (dep >= step.stepNumber || !stepNumbers.includes(dep)) {
          issues.push(`Step ${step.stepNumber} has invalid dependency on step ${dep}`)
        }
      }
    }
  }

  return { valid: issues.length === 0, issues }
}

export function formatPlan(plan: ExecutionPlan): string {
  const lines: string[] = [`Goal: ${plan.goal}`, '']

  if (plan.estimatedTurns) lines.push(`Estimated turns: ${plan.estimatedTurns}`)
  if (plan.riskLevel) lines.push(`Risk level: ${plan.riskLevel}`)

  lines.push('', 'Steps:')

  for (const step of plan.steps) {
    lines.push(`${step.stepNumber}. ${step.description}`)
    if (step.expectedTools?.length) lines.push(`   Tools: ${step.expectedTools.join(', ')}`)
    if (step.complexity) lines.push(`   Complexity: ${step.complexity}/5`)
    if (step.dependencies?.length) lines.push(`   Depends on: ${step.dependencies.join(', ')}`)
    lines.push('')
  }

  return lines.join('\n')
}

export function formatPlanForDisplay(plan: ExecutionPlan): string {
  return formatPlan(plan)
}

export function extractCurrentStep(plan: ExecutionPlan, turnNumber: number): PlanStep | null {
  if (turnNumber <= 0 || plan.steps.length === 0) return null
  return plan.steps.find(s => s.stepNumber === turnNumber) ?? null
}

export function createPlanProgress(plan: ExecutionPlan): PlanProgress {
  return {
    plan,
    currentStep: 1,
    completedSteps: new Set(),
    failedSteps: new Set(),
    startTime: new Date(),
  }
}

export function markStepCompleted(progress: PlanProgress, stepNumber: number): void {
  progress.completedSteps.add(stepNumber)
  const nextStep = progress.plan.steps.find(
    s => s.stepNumber > stepNumber && !progress.completedSteps.has(s.stepNumber),
  )
  if (nextStep) progress.currentStep = nextStep.stepNumber
}

export function markStepFailed(progress: PlanProgress, stepNumber: number): void {
  progress.failedSteps.add(stepNumber)
}

export function isPlanComplete(progress: PlanProgress): boolean {
  return progress.completedSteps.size === progress.plan.steps.length
}

export function getPlanCompletionPercentage(progress: PlanProgress): number {
  const total = progress.plan.steps.length
  if (total === 0) return 0
  return Math.round((progress.completedSteps.size / total) * 100)
}
