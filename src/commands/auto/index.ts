import type { Command } from '../../commands.js'

const auto = {
  type: 'local',
  name: 'auto',
  description: 'Run a task autonomously with automatic tool use and error recovery',
  argumentHint: '<task description>',
  supportsNonInteractive: true,
  load: () => import('./auto.js'),
} satisfies Command

export default auto
