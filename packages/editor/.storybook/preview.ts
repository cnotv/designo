import { setup, type Preview } from '@storybook/vue3-vite'
import { h } from 'vue'
import { TooltipProvider } from '../src/components/ui/tooltip'
import {
  installStoryApp,
  prepareStoryEnvironment,
  useStoryDisposal
} from '../src/testing/storyHarness.ts'
import '../src/style.css'

// A synthetic pointer is not one the browser can capture.
Reflect.set(HTMLCanvasElement.prototype, 'setPointerCapture', () => undefined)

setup((app, context) => installStoryApp(app, context?.parameters.sample))

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' }
  },
  decorators: [
    (story) => ({
      setup: () => {
        useStoryDisposal()
        return () => h(TooltipProvider, { delayDuration: 400 }, { default: () => h(story()) })
      }
    })
  ],
  beforeEach: ({ parameters }) => prepareStoryEnvironment(parameters.server)
}

export default preview
