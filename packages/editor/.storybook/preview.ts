import { setup, type Preview } from '@storybook/vue3-vite'
import { configure } from 'storybook/test'
import { h } from 'vue'
import { TooltipProvider } from '../src/components/ui/tooltip'
import {
  installStoryApp,
  prepareStoryEnvironment,
  useStoryDisposal
} from '../src/testing/storyHarness.ts'
import { startPace } from '../src/testing/pace.ts'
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

setup((app, context) =>
  installStoryApp(app, context?.parameters.sample, context?.parameters.mergedSample === true)
)

const preview: Preview = {
  // How fast a story plays for whoever watches it. The checks ignore it and run at once.
  globalTypes: {
    speed: {
      description: 'How fast a story plays',
      toolbar: {
        title: 'Speed',
        icon: 'timer',
        dynamicTitle: true,
        items: [
          { value: 'slow', title: 'Slow' },
          { value: 'normal', title: 'Normal' },
          { value: 'instant', title: 'Instant' }
        ]
      }
    }
  },
  initialGlobals: { speed: 'slow' },
  parameters: {
    layout: 'fullscreen',
    options: { storySort: { order: ['Welcome'] } },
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
  beforeEach: ({ parameters, globals, abortSignal }) => {
    startPace(globals.speed, abortSignal)
    return prepareStoryEnvironment(parameters.server, parameters.leftTab)
  }
}

export default preview
