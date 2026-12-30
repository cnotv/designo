import { getChildren, getDesignPages, type DesignDocument } from '@designo/core'
import type { CodeFile } from '../types.ts'
import { toPascalCase } from '../code/codeTree.ts'
import { exportNodeToCode } from '../code/exportCode.ts'
import { buildPipelineFiles, buildProjectFiles } from './appTemplates.ts'
import { JS_KIT } from './jsKit.ts'
import { REACT_KIT } from './reactKit.ts'
import type {
  FrameworkKit,
  GithubAppFramework,
  GithubAppOptions,
  GithubAppScreen
} from './types.ts'
import { VUE_KIT } from './vueKit.ts'

const KITS: Record<GithubAppFramework, FrameworkKit> = {
  vue: VUE_KIT,
  react: REACT_KIT,
  js: JS_KIT
}

const getFrames = (document: DesignDocument) =>
  getDesignPages(document).flatMap((page) =>
    getChildren(document, page.id).filter((node) => node.type === 'frame')
  )

// A second frame with the same name gets a number, so two components never share a file.
const getScreens = (document: DesignDocument): GithubAppScreen[] =>
  getFrames(document).reduce<GithubAppScreen[]>((screens, frame) => {
    const base = toPascalCase(frame.name || 'Screen')
    const taken = screens.filter((screen) => screen.componentName.replace(/\d+$/, '') === base)
    const componentName = taken.length === 0 ? base : `${base}${taken.length + 1}`
    return [...screens, { nodeId: frame.id, componentName, title: frame.name || 'Screen' }]
  }, [])

/**
 * Turns a design into a Vite project in Vue 3, React or plain JavaScript: a component for every
 * frame on a design page, an app that switches between them, a test that renders each, and the
 * GitHub Actions workflows that check and deploy it.
 * @param document - The document, with masters resolved.
 * @param options - The app's name and where its site is served from.
 * @returns The project's files, ready to push.
 * @throws {Error} When the document has no frames.
 */
export const exportGithubApp = (
  document: DesignDocument,
  options: GithubAppOptions
): CodeFile[] => {
  const kit = KITS[options.framework ?? 'vue']
  const screens = getScreens(document)
  if (screens.length === 0) throw new Error('The file has no frames to build an app from')
  const components = screens.flatMap((screen) =>
    exportNodeToCode(document, screen.nodeId, kit.codeTarget, {
      componentName: screen.componentName
    }).map((file) => ({ path: `src/components/${file.path}`, content: file.content }))
  )
  return [
    ...buildProjectFiles(options.appName, options.basePath ?? '/', kit),
    ...buildPipelineFiles(kit),
    ...kit.buildScreenFiles(screens),
    ...components
  ]
}
