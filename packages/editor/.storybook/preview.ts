import { setup, type Preview } from '@storybook/vue3-vite'
import { configure } from 'storybook/test'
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

// Stories read the overlay's pixels back. On the Linux runner an accelerated 2D canvas handed back
// an older picture than the one just drawn, so here every 2D canvas is drawn on the CPU.
const getContext = HTMLCanvasElement.prototype.getContext
Reflect.set(
  HTMLCanvasElement.prototype,
  'getContext',
  function (this: HTMLCanvasElement, kind: string, options?: object) {
    return Reflect.apply(getContext, this, [
      kind,
      kind === '2d' ? { ...options, willReadFrequently: true } : options
    ])
  }
)

// A CI runner draws slower than a laptop: a dialog can take more than the default second to leave.
configure({ asyncUtilTimeout: 5000 })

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
