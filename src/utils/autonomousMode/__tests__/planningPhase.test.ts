import { describe, test, expect } from 'bun:test'
import {
  validatePlan,
  formatPlanForDisplay,
  extractCurrentStep,
  type ExecutionPlan,
  type PlanStep,
} from '../planningPhase.js'

describe('validatePlan', () => {
  test('validates a correct plan', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Create file' },
        { stepNumber: 2, description: 'Write code' },
        { stepNumber: 3, description: 'Test code' },
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  test('detects empty plan', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(false)
    expect(result.issues).toContain('Plan has no steps')
  })

  test('detects duplicate step numbers', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        { stepNumber: 1, description: 'Duplicate step 1' },
        { stepNumber: 2, description: 'Step 2' },
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(false)
    expect(result.issues).toContain('Plan has duplicate step numbers')
  })

  test('detects missing descriptions', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        { stepNumber: 2, description: '' },
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(false)
    expect(result.issues.some(issue => issue.includes('no description'))).toBe(true)
  })

  test('detects invalid dependencies', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1', dependencies: [2] }, // Depends on later step
        { stepNumber: 2, description: 'Step 2' },
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(false)
    expect(result.issues.some(issue => issue.includes('invalid dependency'))).toBe(true)
  })

  test('detects non-existent dependencies', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        { stepNumber: 2, description: 'Step 2', dependencies: [99] }, // Non-existent step
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(false)
    expect(result.issues.some(issue => issue.includes('invalid dependency'))).toBe(true)
  })

  test('allows valid dependencies', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        { stepNumber: 2, description: 'Step 2', dependencies: [1] },
        { stepNumber: 3, description: 'Step 3', dependencies: [1, 2] },
      ],
      createdAt: new Date(),
    }

    const result = validatePlan(plan)

    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })
})

describe('formatPlanForDisplay', () => {
  test('formats a simple plan', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Create file' },
        { stepNumber: 2, description: 'Write code' },
      ],
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Goal: Build a feature')
    expect(formatted).toContain('1. Create file')
    expect(formatted).toContain('2. Write code')
  })

  test('includes estimated turns', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
      ],
      estimatedTurns: 5,
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Estimated turns: 5')
  })

  test('includes risk level', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
      ],
      riskLevel: 'high',
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Risk level: high')
  })

  test('includes expected tools', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        {
          stepNumber: 1,
          description: 'Create file',
          expectedTools: ['bash', 'edit'],
        },
      ],
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Tools: bash, edit')
  })

  test('includes complexity', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        {
          stepNumber: 1,
          description: 'Complex step',
          complexity: 4,
        },
      ],
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Complexity: 4/5')
  })

  test('includes dependencies', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        {
          stepNumber: 2,
          description: 'Step 2',
          dependencies: [1],
        },
      ],
      createdAt: new Date(),
    }

    const formatted = formatPlanForDisplay(plan)

    expect(formatted).toContain('Depends on: 1')
  })
})

describe('extractCurrentStep', () => {
  test('extracts current step from plan', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
        { stepNumber: 2, description: 'Step 2' },
        { stepNumber: 3, description: 'Step 3' },
      ],
      createdAt: new Date(),
    }

    const step = extractCurrentStep(plan, 2)

    expect(step).not.toBeNull()
    expect(step?.stepNumber).toBe(2)
    expect(step?.description).toBe('Step 2')
  })

  test('returns null for invalid turn number', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
      ],
      createdAt: new Date(),
    }

    const step = extractCurrentStep(plan, 5)

    expect(step).toBeNull()
  })

  test('returns null for turn 0', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [
        { stepNumber: 1, description: 'Step 1' },
      ],
      createdAt: new Date(),
    }

    const step = extractCurrentStep(plan, 0)

    expect(step).toBeNull()
  })

  test('handles empty plan', () => {
    const plan: ExecutionPlan = {
      goal: 'Build a feature',
      steps: [],
      createdAt: new Date(),
    }

    const step = extractCurrentStep(plan, 1)

    expect(step).toBeNull()
  })
})
