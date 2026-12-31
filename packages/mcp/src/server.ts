import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import {
  FONT_STYLES,
  LIST_STYLES,
  MAX_FONT_WEIGHT,
  MAX_LETTER_SPACING,
  MAX_LIST_INDENT,
  MIN_FONT_WEIGHT,
  MIN_LETTER_SPACING,
  MIN_LIST_INDENT,
  TEXT_ALIGNMENTS
} from '@designo/core'
import { z } from 'zod'
import {
  creatableNodeTypeSchema,
  fileIdSchema,
  MAX_FOLDER_SEGMENT_LENGTH,
  nodeIdSchema,
  styledNodePatchSchema,
  operationBatchSchema,
  pageSetupSchema,
  textSpansSchema
} from '@designo/storage'
import { addImageTool, describeImageUpload } from './addImage.ts'
import { createGithubAppTool } from './githubAppTool.ts'
import { fetchFontFamilyNames, importPdfTool } from './importPdfTool.ts'
import { addCommentTool, getCommentsTool, getSelectionTool } from './liveTools.ts'
import {
  getLibraryUpdatesTool,
  importComponentTool,
  listLibrariesTool,
  updateComponentTool
} from './libraryTools.ts'
import { copyPagesTool, listPagesTool } from './pageTools.ts'
import {
  applyOperationsTool,
  checkAtsTool,
  combineNodesTool,
  createFileTool,
  exportCodeTool,
  exportPdfTool,
  exportSvgTool,
  getDocumentTreeTool,
  getNodeTool,
  getScreenshotTool,
  getStylesTool,
  listFilesTool,
  listFontsTool,
  measureTextTool,
  setPageSetupTool
} from './tools.ts'
import { BUNDLED_SKILLS_FOLDER, getSkillTool, listSkillsTool } from './skills.ts'
import { MAX_SCREENSHOT_SCALE, MIN_SCREENSHOT_SCALE } from './rasterize.ts'
import type { DesignoToolContext, PdfFile, ScreenshotImage } from './types.ts'

const themeSchema = z
  .enum(['light', 'dark'])
  .optional()
  .describe('Draws every page in this theme without changing the file. Left out: as stored.')

const SERVER_VERSION = '0.0.0'
// Designo carries its own skills so an agent needs no outside skill pack to build with it.
const SERVER_INSTRUCTIONS =
  'Designo is a design tool. Before building or changing any design, a correction included, call get_skill with the name designo-rules and follow it: it lists what must never go in a design. Before building, changing or reviewing a design (a template, picture book, zine, card, stationery set, poster, flowchart, diagram, cheat sheet or infographic), call get_skill with no arguments to list the skills, then get_skill with the matching name and follow it. The skill states what this version of the tools supports. When changing an existing design, edit its file in place: never delete it or make a new file in its place, and delete only what the owner asks you to. Before designing an app screen, a website or anything that should look current, load designo-research, then designo-style-kit, then designo-ui-screen. Read designo-components for how a design fills the Pages and Components sections: each printed page, poster or screen is its own design page with one artboard frame, never two on one design page, and a part that repeats is a component on a component page.'
const ADD_IMAGE_DESCRIPTION =
  'Store a picture (PNG, JPEG, WebP or GIF, at most 20 MB) and place it as an image node under a page, frame or group. Give the picture as exactly one of: data (base64), path (a file on the machine the server runs on), url (http or https), or assetId (a picture already stored, no bytes needed). Bytes that do not decode as a picture are refused. It is stretched to the node box by default, so give the width or the height alone to keep its proportions; with neither it takes its own size in pixels. Set the imageFit property to fit (all of it, in proportion, inside the box) or fill (covers the box in proportion, cropped) with update_node. Coordinates are absolute on the page. Returns assetId, which another image node can use as its imageAsset, the new nodeId, and its size. Screenshots, SVG and PDF include the picture, but get_screenshot and export_pdf leave a WebP blank: convert it to JPEG or PNG first.'
// Only where the server is on another machine than the agent, which `path` cannot reach.
const LOCAL_PICTURE_HINT =
  'When the picture is a file on your own machine, path cannot reach it: call create_image_upload, run the curl command it returns, and pass the assetId it prints here. Never type out a picture as data.'
const MAX_TREE_DEPTH = 50
const MAX_COMBINED_NODES = 100
const MAX_MEASURED_TEXT_LENGTH = 100_000
const MAX_FONT_FAMILY_LENGTH = 200
// A 20 MB picture is about 28 million characters of base64.
const MAX_LOCATION_LENGTH = 4096
const MAX_IMAGE_BASE64_LENGTH = 28_000_000
const MAX_PDF_BASE64_LENGTH = 28_000_000
const MAX_COMMENT_LENGTH = 10_000

const toToolResult = async (work: () => Promise<unknown>): Promise<CallToolResult> => {
  try {
    const value = await work()
    return { content: [{ type: 'text', text: JSON.stringify(value, undefined, 2) }] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { isError: true, content: [{ type: 'text', text: message }] }
  }
}

const toImageResult = async (work: () => Promise<ScreenshotImage>): Promise<CallToolResult> => {
  try {
    const { data, mimeType } = await work()
    return { content: [{ type: 'image', data, mimeType }] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { isError: true, content: [{ type: 'text', text: message }] }
  }
}

const toPdfResult = async (work: () => Promise<PdfFile>): Promise<CallToolResult> => {
  try {
    const { data, mimeType } = await work()
    return {
      content: [
        { type: 'resource', resource: { uri: 'designo://export.pdf', mimeType, blob: data } }
      ]
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { isError: true, content: [{ type: 'text', text: message }] }
  }
}

const READ_ONLY = { readOnlyHint: true } as const

const registerReadTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'list_files',
    {
      description:
        'List the Designo files with their ids and names. Pass folder to list one folder, as in the editor address /folders/<folder>; folder "-" lists the files in no folder, and a folder named only with dashes takes one more dash (the folder "-" is "--").',
      inputSchema: { folder: z.string().min(1).max(MAX_FOLDER_SEGMENT_LENGTH).optional() },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => listFilesTool(context, input))
  )
  server.registerTool(
    'get_document_tree',
    {
      description:
        'Read the node tree of a file. Starts at the root page unless nodeId is given; depth limits how many levels of children are returned (default 3).',
      inputSchema: {
        fileId: fileIdSchema,
        nodeId: nodeIdSchema.optional(),
        depth: z.number().int().min(0).max(MAX_TREE_DEPTH).optional()
      },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getDocumentTreeTool(context, input))
  )
  server.registerTool(
    'get_node',
    {
      description: 'Read one node with all its properties.',
      inputSchema: { fileId: fileIdSchema, nodeId: nodeIdSchema },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getNodeTool(context, input))
  )
  server.registerTool(
    'get_screenshot',
    {
      description:
        "Render the page, or one node, to a PNG image so you can see the design. Text is shaped by the editor's layout engine and drawn as glyph outlines, so it wraps, aligns and spaces as on the canvas, and a line that mixes scripts draws each glyph from the font that has it. scale is pixels per design unit (default 1).",
      inputSchema: {
        fileId: fileIdSchema,
        nodeId: nodeIdSchema.optional(),
        scale: z.number().min(MIN_SCREENSHOT_SCALE).max(MAX_SCREENSHOT_SCALE).optional(),
        theme: themeSchema
      },
      annotations: READ_ONLY
    },
    (input) => toImageResult(() => getScreenshotTool(context, input))
  )
  server.registerTool(
    'measure_text',
    {
      description:
        'Measure a text the way the editor lays it out, to size a panel before drawing it. Give the font and size you will use; omitted ones are a new text node defaults. width wraps the text like a fixed-width node; without it the text runs on one line per line break. Returns the width and height of the box, and the text of each line.',
      inputSchema: {
        text: z.string().max(MAX_MEASURED_TEXT_LENGTH),
        fontFamily: z.string().max(MAX_FONT_FAMILY_LENGTH).optional(),
        fontWeight: z.number().min(MIN_FONT_WEIGHT).max(MAX_FONT_WEIGHT).optional(),
        fontStyle: z.enum(FONT_STYLES).optional(),
        letterSpacing: z.number().min(MIN_LETTER_SPACING).max(MAX_LETTER_SPACING).optional(),
        fontSize: z.number().positive().optional(),
        lineHeight: z.number().positive().optional(),
        textAlign: z.enum(TEXT_ALIGNMENTS).optional(),
        width: z.number().positive().optional(),
        spans: textSpansSchema.optional(),
        listStyle: z.enum(LIST_STYLES).optional(),
        listIndent: z.number().min(MIN_LIST_INDENT).max(MAX_LIST_INDENT).optional()
      },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => measureTextTool(context, input))
  )
}

const registerExportTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'export_svg',
    {
      description:
        'Export the page, or one node, as standalone SVG text. Fixed-width text is broken into lines where the editor wraps it. Coordinates are absolute on the page and the viewBox is the node bounds. Text stays selectable SVG text unless textAsPaths is true, which draws each text as the outlines of its shaped glyphs, as get_screenshot does, so it looks the same without the fonts.',
      inputSchema: {
        fileId: fileIdSchema,
        nodeId: nodeIdSchema.optional(),
        textAsPaths: z.boolean().optional(),
        theme: themeSchema
      },
      annotations: READ_ONLY
    },
    async (input) => {
      try {
        return { content: [{ type: 'text', text: await exportSvgTool(context, input) }] }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return { isError: true, content: [{ type: 'text', text: message }] }
      }
    }
  )
  server.registerTool(
    'export_pdf',
    {
      description:
        'Export the file as one PDF. Frames given a pdfPage (a whole number from 1) are its pages, in that order, each as large as the frame and clipped to it, and everything outside those frames is left out; each printed page or spread is an artboard on a design page of its own (createPage), never several side by side on one page. With no such frame, it has a page for each page, in order, each as large as its content. One design unit is a point. Shapes, clipping frames, gradients, opacity and blend modes are vector; text is selectable and set in its embedded fonts, broken into lines where the editor breaks it; a node with blur or a shadow is an image. A frame with bleed (set_page_setup) makes a page that is the trim plus the bleed on every side, with a BleedBox and a TrimBox, its fill and clip reaching the bleed edge; trimMarks true adds crop marks in a slug beyond the bleed. colorSpace cmyk writes fills, strokes, gradients and text as DeviceCMYK for a print shop, converted from sRGB by the device formula with no colour profile (rgb, the default, keeps them as designed); images stay as they are. Layout guides are never drawn. The title, author, subject and language (a tag such as en or de-DE) come from an updateMetadata operation of apply_ops (the title falls back to the file name); text nodes with a pdfTag (h1 to h6, p, li) make it a tagged PDF whose reading order is the order of the children of the frame. Returns the PDF as an embedded resource.',
      inputSchema: {
        fileId: fileIdSchema,
        trimMarks: z.boolean().optional(),
        colorSpace: z.enum(['rgb', 'cmyk']).optional(),
        theme: themeSchema
      },
      annotations: READ_ONLY
    },
    (input) => toPdfResult(() => exportPdfTool(context, input))
  )
}

const registerFontTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'list_fonts',
    {
      description:
        "List the fonts this account uploaded in the editor (Font picker, Upload a font), with each file's family, fontWeight and fontStyle. Name the family in a text's fontFamily to use one: it is drawn with the uploaded file in the editor, get_screenshot and export_pdf, ahead of any font API family of the same name. Families not listed here come from the Fontsource API.",
      annotations: READ_ONLY
    },
    () => toToolResult(() => listFontsTool(context))
  )
}

const registerAtsTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'check_ats',
    {
      description:
        'Report what an applicant tracking system (ATS) could read from a PDF, for a resume or any document sent to a parser. Give exactly one of fileId (the file is exported, then checked against its document) and pdfBase64 (a PDF made elsewhere, base64, checked on its own: selectable-text, text-extraction and text over a picture need the document, so they come back in notChecked with the reason, never as passes, and text-layer fails a page with no text, such as a scan). Each finding is pass, warn or fail with a rule name and, when it concerns one thing, the node id or page: selectable-text (every text is text in the PDF, none an image), text-extraction (a pdf.js reader gets the words back without lost spaces or reordering), fonts (embedded with a Unicode map), reading-order (columns and tables a single-column reader interleaves), contact-details (a name, an email and a phone number in the first lines), section-headings (experience, education and skills as plain text lines), layout-traps (text in the header or footer strip, over a picture, or an icon in place of a word), metadata (title, author, language) and links (each link is an annotation with visible text). The report also lists the text in reading order, page by page. It names the reader and rules that produced it and is not a real ATS.',
      inputSchema: {
        fileId: fileIdSchema.optional(),
        pdfBase64: z.string().max(MAX_PDF_BASE64_LENGTH).optional()
      },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => checkAtsTool(context, input))
  )
}

const registerImportTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'import_pdf',
    {
      description:
        "Turn a PDF into an editable design: a design page for each PDF page (so the file has as many pages as the PDF, not frames on one page), each holding a frame the size of the PDF page, numbered as that page, with the page's shapes, then its pictures, then its text on top. Give the PDF as pdfBase64 and either fileId (the pages are added after that file's pages, or into its first page when that is empty) or name (a new file is made). Text becomes text nodes, one for each run of words that share a font, size and colour, with the family, weight, style and colour read from the PDF; a family the editor cannot load is drawn in its fallback. Axis aligned rectangles become rectangle nodes and other filled or stroked paths become path nodes; a rectangle that covers the page becomes the frame's fill. Pictures are stored as assets. Returns fileId, pageIds and a report with the counts and notImported, a list of what was left out and why (clipping paths, gradients, masks, rotated text, pictures that could not be decoded), so what you see is never taken for the whole PDF. Check the result with get_screenshot.",
      inputSchema: {
        pdfBase64: z.string().min(1).max(MAX_PDF_BASE64_LENGTH),
        fileId: fileIdSchema.optional(),
        name: z.string().min(1).max(200).optional(),
        firstPage: z.number().int().min(1).optional(),
        lastPage: z.number().int().min(1).optional()
      }
    },
    (input) => toToolResult(() => importPdfTool(context, input))
  )
}

const registerStyleTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'get_styles',
    {
      description:
        'List the variables and text styles of a file. Variables are named colours and numbers (a colour may have a darkValue, drawn on pages whose theme is dark); a node references one through `bindings` (property to variable id) and follows it. Text styles are named bundles of font, size, weight, style, line height and letter spacing; a text references one through `textStyleId`. Create, change and delete them with the setVariable, deleteVariable, setTextStyle and deleteTextStyle operations of apply_ops; changing one updates every node that uses it, in the editor, screenshots, SVG and PDF.',
      inputSchema: { fileId: fileIdSchema },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getStylesTool(context, input))
  )
}

const registerShapeTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'combine_nodes',
    {
      description:
        'Combine two or more rectangles, ellipses or paths that share a parent into one path node: union (everything they cover), subtract (the first, back-most shape with every later one cut from it), intersect (where they all overlap) or exclude (everything but where they overlap). The shapes are replaced; the path takes the paint of the back-most one and its place in the layers, and keeps its curves. A path node has pathData (SVG path data with M, L, H, V, C, S, Q, T, A and Z, with 0,0 at the top left of the node box), so create_node with type path and pathData draws any outline directly. Returns the new nodeId.',
      inputSchema: {
        fileId: fileIdSchema,
        operation: z.enum(['union', 'subtract', 'intersect', 'exclude']),
        nodeIds: z.array(nodeIdSchema).min(2).max(MAX_COMBINED_NODES)
      },
      annotations: { destructiveHint: true }
    },
    (input) => toToolResult(() => combineNodesTool(context, input))
  )
}

const registerUploadTools = (server: McpServer, context: DesignoToolContext): void => {
  const { createImageUpload } = context
  if (!createImageUpload) return
  server.registerTool(
    'create_image_upload',
    {
      description:
        'Get a command that uploads one picture (PNG, JPEG, WebP or GIF, at most 20 MB) from your own machine, so its bytes never pass through you. Put the path of the file in the curl command and run it: it prints an assetId, which add_image takes and an image node can hold as its imageAsset. Convert a WebP to JPEG or PNG first, because get_screenshot and export_pdf leave a WebP blank. The command works once and for five minutes; call this again for each picture. Treat the command as a secret: it lets whoever has it store one picture in this account.'
    },
    () => toToolResult(() => Promise.resolve(describeImageUpload(createImageUpload())))
  )
}

const registerWriteTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'create_file',
    {
      description: 'Create an empty file with one page. Returns its fileId and pageId.',
      inputSchema: { name: z.string().min(1).max(200) }
    },
    (input) => toToolResult(() => createFileTool(context, input))
  )
  server.registerTool(
    'create_node',
    {
      description:
        'Create one node under a page, frame or group. Coordinates are absolute on the page, not relative to the parent frame. Text nodes are sized to their words, as the editor does. Returns the new id, and a warning if the node lies outside its parent frame, where it would not show.',
      inputSchema: {
        fileId: fileIdSchema,
        type: creatableNodeTypeSchema,
        parentId: nodeIdSchema,
        properties: styledNodePatchSchema.optional()
      }
    },
    ({ fileId, ...operation }) =>
      toToolResult(() =>
        applyOperationsTool(context, { fileId, operations: [{ kind: 'create', ...operation }] })
      )
  )
  server.registerTool(
    'add_image',
    {
      description: context.createImageUpload
        ? `${ADD_IMAGE_DESCRIPTION} ${LOCAL_PICTURE_HINT}`
        : ADD_IMAGE_DESCRIPTION,
      inputSchema: {
        fileId: fileIdSchema,
        parentId: nodeIdSchema,
        data: z.string().min(1).max(MAX_IMAGE_BASE64_LENGTH).optional(),
        path: z.string().min(1).max(MAX_LOCATION_LENGTH).optional(),
        url: z.string().min(1).max(MAX_LOCATION_LENGTH).optional(),
        assetId: z.string().min(1).max(200).optional(),
        name: z.string().max(200).optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        width: z.number().positive().optional(),
        height: z.number().positive().optional()
      }
    },
    (input) => toToolResult(() => addImageTool(context, input))
  )
  server.registerTool(
    'update_node',
    {
      description: 'Change some properties of one node; the rest stay as they are.',
      inputSchema: { fileId: fileIdSchema, nodeId: nodeIdSchema, patch: styledNodePatchSchema }
    },
    ({ fileId, nodeId, patch }) =>
      toToolResult(() =>
        applyOperationsTool(context, {
          fileId,
          operations: [{ kind: 'update', id: nodeId, patch }]
        })
      )
  )
  server.registerTool(
    'delete_node',
    {
      description: 'Delete a node and everything inside it.',
      inputSchema: { fileId: fileIdSchema, nodeId: nodeIdSchema },
      annotations: { destructiveHint: true }
    },
    ({ fileId, nodeId }) =>
      toToolResult(() =>
        applyOperationsTool(context, { fileId, operations: [{ kind: 'delete', id: nodeId }] })
      )
  )
  server.registerTool(
    'set_page_setup',
    {
      description:
        'Set a frame as a printed page: its size, bleed, facing and layout guides, written in millimetres (unit mm) or points (pt); the file stores points. The frame box is the trim and the bleed lies outside it. facing is single, left or right (one of a facing pair, with the inner margin along the spine) or spread (two pages in one frame). margins, columns, gutter and fold are layout guides: kept on the page, drawn under the content in the editor, never exported. Fields left out keep their value; guides: null removes the guides. Give the frame a pdfPage to print it.',
      inputSchema: { fileId: fileIdSchema, nodeId: nodeIdSchema, setup: pageSetupSchema }
    },
    (input) => toToolResult(() => setPageSetupTool(context, input))
  )
  server.registerTool(
    'apply_ops',
    {
      description:
        'Apply a batch of create, createPage, reorderPage, update, setVariable (variable with id, name, kind color or number, a value, and for a colour an optional darkValue for dark pages), deleteVariable, setTextStyle (style with id, name, fontFamily, fontSize, fontWeight, fontStyle, lineHeight, letterSpacing), deleteTextStyle, updateMetadata (patch with title, author, subject, language for the PDF; an empty string clears one), renameDocument (name, the file name the file list shows), setDocumentFolder (folder, the folder the file list groups the file under, empty for none), delete, move, createInstance, detachInstance, resetOverrides, unlinkLibraryComponent (id of a component copied from another file, making it an ordinary editable one), setSharedLibrary (shared true lets other accounts import the components of this file), setComment (comment with id, nodeId or null, x, y, text, author, createdAt, resolved) and deleteComment operations as one change: if one fails, nothing is saved. Themes: never copy a page to make its dark version; give the colour variables a darkValue, then pass theme dark to get_screenshot or an export, or update the page with patch theme dark. Variables and text styles: bind a property by setting `bindings` on create or update, for example {"fill": "ink"}; set `textStyleId` on a text; a property set directly on a node ends its binding, or stays the text own against its style. Components: update a frame or group with patch isComponent true to make it a component; createInstance (componentId, parentId, x, y) places a copy that follows the component, named `<instance id>:<component node id>` for each node inside it; editing a property of an instance node keeps it as an override; resetOverrides drops them; detachInstance turns the instance into plain nodes. Design components on pages made by createPage with properties isComponentPage true, which are never printed; the designo-components skill from get_skill holds the workflow. createPage adds a page after the others (or at order), reorderPage gives a page a new order, and nodes can then be created inside it by its id; export_pdf prints each page, or the frames given a pdfPage. Master pages: update a frame with isMaster true to make it a master; update a page frame with masterId set to the id of the master and the children of the master are drawn on it, behind its own nodes, in screenshots, SVG and PDF; a text with {page} shows the number of its page (its pdfPage, else its place among the frames that use a master); masterHidden lists master child ids a page leaves out. Give create operations your own ids to nest nodes inside each other in the same batch. An artboard (a frame with pdfPage, bleed, facing, guides, isMaster or masterId) cannot sit inside another artboard, and a design page holds one artboard besides its masters: a batch that sets a second one beside another on a page is refused. Give each printed page its own page with createPage. The order of a move puts the node in front of a sibling that holds the same order (that sibling and the ones above it shift up by one), so order 0 inserts at the front. Coordinates are absolute on the page. The result warns about each node left outside its parent frame. Prefer this over single-node tools when building a layout.',
      inputSchema: {
        fileId: fileIdSchema,
        operations: operationBatchSchema
      },
      annotations: { destructiveHint: true }
    },
    (input) => toToolResult(() => applyOperationsTool(context, input))
  )
}

const registerCodeTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'export_code',
    {
      description:
        'Export the page, or one node, as code. target html gives index.html and styles.css; vue a single-file component with scoped styles; react a function component and its CSS file; js a function that builds the same elements with the DOM, and its CSS file. Auto-layout frames become flex boxes (gap, padding, alignment, hug and fill sizing); every other child is positioned absolutely in its parent, as on the canvas. Text keeps its spans as span elements, a list becomes ul or ol, a pdfTag of h1 to h6 becomes that heading, a path is inline SVG, an image points at assets/<asset id>, and a link wraps the node in an a. Hidden layers are left out; class names come from layer names. Returns JSON: { files: [{ path, content }] }.',
      inputSchema: {
        fileId: fileIdSchema,
        nodeId: nodeIdSchema.optional(),
        target: z.enum(['html', 'vue', 'react', 'js']),
        theme: themeSchema
      },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => exportCodeTool(context, input))
  )
}

const registerGithubAppTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'create_github_app',
    {
      description:
        'Build a fully fledged app from a design: one component for every frame on a design page, an app that switches between them, a test that renders each, lint, type check (not for plain JS), a build, and the GitHub Actions workflows that run them and deploy the site to GitHub Pages. framework is vue (Vue 3), react or js (plain JavaScript with Vite). destination kind folder writes the project to an empty folderPath on this machine, with no account and no hosting (local stdio server only); kind github creates the repository repositoryName, private unless isPrivate is false, and pushes the project in one commit, using the token in DESIGNO_GITHUB_TOKEN. Pictures are not copied; the result warns when the design has some. Returns { files, folderPath or repositoryUrl and pagesUrl, warnings }.',
      inputSchema: {
        fileId: fileIdSchema,
        framework: z.enum(['vue', 'react', 'js']),
        appName: z.string().min(1).optional(),
        destination: z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('folder'), folderPath: z.string().min(1) }),
          z.object({
            kind: z.literal('github'),
            repositoryName: z.string().min(1),
            isPrivate: z.boolean().default(true)
          })
        ])
      },
      annotations: { destructiveHint: false }
    },
    (input) => toToolResult(() => createGithubAppTool(context, input))
  )
}

const registerLibraryTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'list_libraries',
    {
      description:
        'List the files whose components can be copied into another file, with each component: your own files, and files other accounts on this server share (those carry accountId and ownerName).',
      annotations: READ_ONLY
    },
    () => toToolResult(() => listLibrariesTool(context))
  )
  server.registerTool(
    'list_pages',
    {
      description:
        "List the pages of a file in print order with each one's id, name and node count. get_document_tree starts at the first page only, so use this to find the others.",
      inputSchema: { fileId: fileIdSchema },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => listPagesTool(context, input))
  )
  server.registerTool(
    'copy_pages',
    {
      description:
        'Copy whole pages of sourceFileId into fileId, after the pages it has, as one change: every node under a new id, with the variables, text styles and comments they use, and pictures shared by the account. Leave pageIds out to copy every page. A page that holds an instance, mask or master of a node on a page you did not name is refused. The source stays as it is. Returns the new page ids in order; check them with get_screenshot.',
      inputSchema: {
        fileId: fileIdSchema,
        sourceFileId: fileIdSchema,
        pageIds: z.array(nodeIdSchema).min(1).optional()
      }
    },
    (input) => toToolResult(() => copyPagesTool(context, input))
  )
  server.registerTool(
    'import_component',
    {
      description:
        'Copy a component of another file (from list_libraries) into fileId, with the variables, text styles, pictures and fonts it uses. The copy sits read only on a library page and records where it came from. Returns componentId: place it with apply_ops createInstance. Importing the same component again updates the copy.',
      inputSchema: {
        fileId: fileIdSchema,
        sourceFileId: fileIdSchema,
        componentId: nodeIdSchema,
        accountId: fileIdSchema.optional()
      }
    },
    (input) => toToolResult(() => importComponentTool(context, input))
  )
  server.registerTool(
    'get_library_updates',
    {
      description:
        'For every component copied into a file, say whether it is current, has an update in its source, or the source is missing (deleted or no longer shared; the copy keeps working).',
      inputSchema: { fileId: fileIdSchema },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getLibraryUpdatesTool(context, input))
  )
  server.registerTool(
    'update_component',
    {
      description:
        'Accept the latest version of a copied component (componentId of the local copy). Its instances follow and keep their overrides; overrides on removed layers are dropped. Only do this when asked: nothing changes until it is accepted.',
      inputSchema: { fileId: fileIdSchema, componentId: nodeIdSchema }
    },
    (input) => toToolResult(() => updateComponentTool(context, input))
  )
}

const registerSkillTools = (server: McpServer): void => {
  server.registerTool(
    'get_skill',
    {
      description:
        "Designo's own agent skills: how to build with Designo, for example an artist template. With no arguments it lists the skills and what each is for. With name it returns that skill's SKILL.md; with file as well, one of the reference files the skill lists. Load the matching skill before building.",
      inputSchema: {
        name: z.string().min(1).max(200).optional(),
        file: z.string().max(500).optional()
      },
      annotations: READ_ONLY
    },
    ({ name, file }) =>
      toToolResult(() =>
        name === undefined
          ? listSkillsTool(BUNDLED_SKILLS_FOLDER)
          : getSkillTool(BUNDLED_SKILLS_FOLDER, { name, file })
      )
  )
}

const registerLiveTools = (server: McpServer, context: DesignoToolContext): void => {
  server.registerTool(
    'get_selection',
    {
      description:
        'Tell who has the file open in the editor and what each person has selected, with the node names and types, and where their pointer is on the page. Use it to act on "this" or "the selected" when a person asks. Empty when nobody has the file open.',
      inputSchema: { fileId: fileIdSchema },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getSelectionTool(context, input))
  )
  server.registerTool(
    'get_comments',
    {
      description:
        'List the comments people and agents left on a file, oldest first. Resolved comments are left out unless includeResolved is true.',
      inputSchema: { fileId: fileIdSchema, includeResolved: z.boolean().optional() },
      annotations: READ_ONLY
    },
    (input) => toToolResult(() => getCommentsTool(context, input))
  )
  server.registerTool(
    'add_comment',
    {
      description:
        "Leave a comment on the design. With nodeId the pin follows that node, x and y measured from its top left; without it x and y are on the page. Resolve or delete a comment with apply_ops setComment (resolved true) or deleteComment. Returns the comment's id.",
      inputSchema: {
        fileId: fileIdSchema,
        text: z.string().min(1).max(MAX_COMMENT_LENGTH),
        nodeId: nodeIdSchema.optional(),
        x: z.number().optional(),
        y: z.number().optional()
      }
    },
    (input) => toToolResult(() => addCommentTool(context, input))
  )
}

/**
 * Builds the Designo MCP server with every tool registered.
 * @param context - Where files live and how ids are made.
 * @returns The server, ready to connect to a transport.
 */
export const createDesignoServer = (context: DesignoToolContext): McpServer => {
  const server = new McpServer(
    { name: 'designo', version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS }
  )
  registerReadTools(server, context)
  registerExportTools(server, context)
  registerFontTools(server, context)
  registerStyleTools(server, context)
  registerAtsTools(server, context)
  registerImportTools(server, { loadFontFamilies: fetchFontFamilyNames, ...context })
  registerWriteTools(server, context)
  registerUploadTools(server, context)
  registerShapeTools(server, context)
  registerCodeTools(server, context)
  registerGithubAppTools(server, context)
  registerSkillTools(server)
  registerLiveTools(server, context)
  registerLibraryTools(server, context)
  return server
}
