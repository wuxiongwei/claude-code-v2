import type { LocalCommandCall } from '../../types/command.js'
import {
  setAutonomousModeActive,
  setAutonomousTaskGoal,
} from '../../utils/permissions/autonomousModeState.js'
import { getAutonomousModeConfig } from '../../utils/settings/settings.js'

export const call: LocalCommandCall = async (args, context) => {
  const taskGoal = args.trim()

  if (!taskGoal) {
    return {
      type: 'text',
      value:
        'Usage: /auto <task description>\n\nExample: /auto fix all TypeScript errors in the project',
    }
  }

  const config = getAutonomousModeConfig()

  // Activate autonomous mode state
  setAutonomousTaskGoal(taskGoal)
  setAutonomousModeActive(true)

  // Set permission mode to acceptEdits so tools run without prompting
  context.setAppState(prev => ({
    ...prev,
    toolPermissionContext: {
      ...prev.toolPermissionContext,
      mode: 'acceptEdits',
    },
  }))

  const lines = [
    `🤖 Starting autonomous mode`,
    `Task: ${taskGoal}`,
    `Max turns: ${config.maxTurns} | Max retries: ${config.maxRetries}`,
  ]

  if (config.maxBudgetUsd) {
    lines.push(`Budget: $${config.maxBudgetUsd}`)
  }

  return {
    type: 'text',
    value: lines.join('\n'),
  }
}
