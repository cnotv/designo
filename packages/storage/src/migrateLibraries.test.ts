import { applyOperations, createDocument, readLibraryComponent } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { parseStoredDocument } from './migrations.ts'
import { fileOperationSchema, operationInputSchema } from './schemas.ts'

const built = applyOperations(createDocument('source', 'Source', 'page'), [
  { kind: 'create', id: 'card', type: 'frame', parentId: 'page' },
  { kind: 'update', id: 'card', patch: { isComponent: true } },
  { kind: 'setSharedLibrary', shared: true }
])
if (!built.ok) throw new Error(built.error)
const component = readLibraryComponent(built.document, { fileId: 'source', componentId: 'card' })

describe('library data in files', () => {
  it('upgrades a version 11 file', () => {
    const old = { ...createDocument('file-f', 'Book', 'page-f'), formatVersion: 11 }
    expect(parseStoredDocument(old)).toEqual(createDocument('file-f', 'Book', 'page-f'))
  })

  it('keeps the sharing flag and the links of a stored file', () => {
    const imported = applyOperations(createDocument('target', 'Target', 'sheet'), [
      { kind: 'putLibraryComponent', component: component!, pageId: 'library' }
    ])
    if (!imported.ok) throw new Error(imported.error)
    expect(parseStoredDocument(imported.document)).toEqual(imported.document)
    expect(parseStoredDocument(built.document).sharedLibrary).toBe(true)
  })

  it('takes a library copy from the editor but not from apply_ops', () => {
    const operation = { kind: 'putLibraryComponent', component, pageId: 'library' }
    expect(fileOperationSchema.safeParse(operation).success).toBe(true)
    expect(operationInputSchema.safeParse(operation).success).toBe(false)
  })
})
