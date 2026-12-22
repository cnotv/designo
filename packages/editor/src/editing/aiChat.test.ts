import { describe, expect, it } from 'vitest'
import { SYSTEM_PROMPT, buildChatRequestBody } from './aiChatRequest.ts'
import { applyOperations, createDocument, readLibraryComponent } from '@designo/core'
import { designoSkillFiles } from '../lib/designoSkills.ts'
import { createBrandDocument } from '../samples/brandDocument.ts'
import {
  answerSkillTool,
  applyChatOperations,
  changedFileIdOf,
  createPlaceComponentOperations,
  describeToolCall,
  canTryAnotherModel,
  describeModelSwitch,
  describeChatStop,
  isFailedRound,
  nextModel,
  rankFreeModels,
  readChatModels,
  searchChatModels,
  buildChatTranscript,
  readChatCompletion,
  readToolInput
} from './aiChat.ts'
import type { ChatMessage } from './aiChatTypes.ts'
import { z } from 'zod'

describe('buildChatRequestBody', () => {
  it('starts with the system prompt and sends tool results with their call id', () => {
    const body = buildChatRequestBody('model-x', [
      { role: 'user', content: 'a poster' },
      {
        role: 'assistant',
        content: '',
        toolCalls: [{ id: 'call-1', name: 'create_file', argumentsJson: '{"name":"Poster"}' }]
      },
      { role: 'tool', toolCallId: 'call-1', content: '{"fileId":"f"}' }
    ])
    expect(body.model).toBe('model-x')
    expect(body.max_tokens).toBe(8192)
    expect(body.messages).toMatchObject([
      { role: 'system' },
      { role: 'user', content: 'a poster' },
      {
        role: 'assistant',
        tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'create_file' } }]
      },
      { role: 'tool', tool_call_id: 'call-1' }
    ])
  })
  it('sends the rules of the designo-rules skill with every request, a correction included', () => {
    const correction = buildChatRequestBody('model-x', [
      { role: 'user', content: 'a poster' },
      { role: 'assistant', content: 'Done.', toolCalls: [] },
      { role: 'user', content: 'fix the PDF export' }
    ])
    const [system] = correction.messages as { content: string }[]
    expect(system?.content).toContain('Never write a character no font has')
    expect(system?.content).toContain('Never put two posters, sheets or screens on one design page')
    expect(system?.content).toContain('never call create_file for it')
    expect(system?.content).not.toContain('name: designo-rules')
  })
})

describe('readChatCompletion', () => {
  it('reads text and tool calls', () => {
    const body = {
      choices: [
        {
          message: {
            content: null,
            tool_calls: [{ id: 'c', function: { name: 'create_file', arguments: '{}' } }]
          }
        }
      ]
    }
    expect(readChatCompletion(200, body)).toEqual({
      kind: 'reply',
      content: '',
      toolCalls: [{ id: 'c', name: 'create_file', argumentsJson: '{}' }]
    })
  })

  it("shows OpenRouter's own message, such as a rejected key", () => {
    expect(readChatCompletion(401, { error: { message: 'No auth credentials found' } })).toEqual({
      kind: 'error',
      status: 401,
      message: 'No auth credentials found'
    })
  })

  it('points a key out of credit at cheaper and free models', () => {
    const answer = readChatCompletion(402, {
      error: { message: 'This request requires more credits' }
    })
    expect(answer).toMatchObject({ kind: 'error' })
    expect(answer.kind === 'error' && answer.message).toMatch(
      /^This request requires more credits Choose a cheaper model.*free/
    )
  })

  it('counts a reply with neither words nor a tool call as a failure, saying why', () => {
    const cut = { choices: [{ finish_reason: 'length', message: { content: '' } }] }
    expect(readChatCompletion(200, cut)).toEqual({
      kind: 'error',
      status: 200,
      message: 'The reply was cut at the limit of 8192 tokens.'
    })
    const empty = { choices: [{ finish_reason: 'stop', message: { content: null } }] }
    expect(readChatCompletion(200, empty)).toMatchObject({
      message: 'The model returned an empty reply (stop).'
    })
  })

  it("adds the provider's own reason to OpenRouter's generic one", () => {
    const body = {
      error: { message: 'Provider returned error', metadata: { raw: 'context length exceeded' } }
    }
    expect(readChatCompletion(400, body)).toMatchObject({
      message: 'Provider returned error: context length exceeded'
    })
  })

  it('names the status when the answer is not a completion', () => {
    expect(readChatCompletion(502, undefined)).toEqual({
      kind: 'error',
      status: 502,
      message: 'OpenRouter answered with status 502.'
    })
  })
})

describe('readToolInput', () => {
  it('accepts a named file and a batch', () => {
    expect(readToolInput('create_file', '{"name":" Poster "}')).toEqual({
      ok: true,
      input: { name: 'create_file', fileName: 'Poster' }
    })
    expect(
      readToolInput('apply_operations', '{"fileId":"f","operations":[{"kind":"delete","id":"a"}]}')
    ).toMatchObject({ ok: true, input: { name: 'apply_operations', fileId: 'f' } })
  })

  it.each([
    ['create_file', 'not json'],
    ['create_file', '{"name":""}'],
    ['apply_operations', '{"fileId":"f","operations":[]}'],
    ['delete_everything', '{}']
  ])('refuses %s with %s', (name, text) => {
    expect(readToolInput(name, text).ok).toBe(false)
  })
})

describe('buildChatTranscript', () => {
  const create = { id: 'c1', name: 'create_file', argumentsJson: '{"name":"Poster"}' }
  const apply = {
    id: 'c2',
    name: 'apply_operations',
    argumentsJson:
      '{"fileId":"f","operations":[{"kind":"delete","id":"a"},{"kind":"delete","id":"b"}]}'
  }
  const conversation: readonly ChatMessage[] = [
    { role: 'user', content: 'a poster' },
    {
      role: 'assistant',
      content: 'I will make the file.',
      reasoning: 'A poster needs a frame.',
      toolCalls: [create]
    },
    { role: 'tool', toolCallId: 'c1', content: '{"fileId":"f","pageId":"p"}' },
    { role: 'assistant', content: '', toolCalls: [apply] },
    { role: 'tool', toolCallId: 'c2', content: 'Failed: Unknown node a' },
    { role: 'assistant', content: 'Done.', toolCalls: [] }
  ]

  it('folds results into steps and keeps the words of a working turn as thinking', () => {
    const transcript = buildChatTranscript(conversation, { c2: 'data:image/svg+xml,x' })
    expect(transcript).toEqual([
      { kind: 'user', text: 'a poster' },
      {
        kind: 'assistant',
        thinking: ['A poster needs a frame.', 'I will make the file.'],
        steps: [{ id: 'c1', label: 'Create the file "Poster"', status: 'done', fileId: 'f' }],
        answer: ''
      },
      {
        kind: 'assistant',
        thinking: [],
        steps: [
          {
            id: 'c2',
            label: 'Apply 2 operations',
            status: 'failed',
            previewUrl: 'data:image/svg+xml,x'
          }
        ],
        answer: ''
      },
      { kind: 'assistant', thinking: [], steps: [], answer: 'Done.' }
    ])
  })

  it('shows a step as running until its result arrives', () => {
    const [, working] = buildChatTranscript(conversation.slice(0, 2), {})
    expect(working).toMatchObject({ steps: [{ status: 'running' }] })
  })
})

describe('applyChatOperations', () => {
  const empty = createDocument('file-1', 'Poster', 'page-1')
  let counter = 0
  const generateId = (prefix: string): string => `${prefix}-${(counter += 1)}`

  it('applies a batch, giving ids to nodes that came without one', () => {
    const applied = applyChatOperations(
      empty,
      [
        {
          kind: 'create',
          id: 'hero',
          type: 'frame',
          parentId: 'page-1',
          properties: { width: 100 }
        },
        { kind: 'create', type: 'rectangle', parentId: 'hero' }
      ],
      generateId
    )
    expect(applied).toMatchObject({ ok: true, createdNodeIds: ['hero', 'rectangle-1'] })
    expect(applied.ok && applied.document.nodes.hero?.width).toBe(100)
  })

  it('refuses an operation the schema rejects, and one the document cannot take', () => {
    expect(applyChatOperations(empty, [{ kind: 'explode' }], generateId).ok).toBe(false)
    expect(
      applyChatOperations(empty, [{ kind: 'delete', id: 'missing' }], generateId)
    ).toMatchObject({ ok: false })
  })

  it('refuses a second printed page beside another on one page', () => {
    const spread = (id: string, parentId: string, pdfPage: number): Record<string, unknown> => ({
      kind: 'create',
      id,
      type: 'frame',
      parentId,
      properties: { pdfPage }
    })
    const crowded = applyChatOperations(
      empty,
      [spread('one', 'page-1', 1), spread('two', 'page-1', 2)],
      generateId
    )
    expect(crowded).toMatchObject({ ok: false, message: expect.stringContaining('createPage') })
    const tidy = applyChatOperations(
      empty,
      [
        spread('one', 'page-1', 1),
        { kind: 'createPage', id: 'page-2' },
        spread('two', 'page-2', 2)
      ],
      generateId
    )
    expect(tidy.ok).toBe(true)
  })
})

describe('models', () => {
  const free = { prompt: '0', completion: '0' }
  const paid = { prompt: '0.000003', completion: '0.000015' }
  const tools = ['tools', 'temperature']
  const list = {
    data: [
      {
        id: 'google/gemini-flash-4.1:free',
        created: 5,
        pricing: free,
        supported_parameters: tools
      },
      { id: 'meta/llama:free', created: 6, pricing: free, supported_parameters: tools },
      {
        id: 'anthropic/claude-sonnet',
        name: 'Claude Sonnet',
        created: 9,
        pricing: paid,
        supported_parameters: tools
      },
      { id: 'deepseek/deepseek-chat:free', created: 3, pricing: free, supported_parameters: tools },
      {
        id: 'deepseek/deepseek-r1:free',
        created: 8,
        pricing: free,
        supported_parameters: ['temperature']
      },
      {
        id: 'vendor/x',
        name: 'Sonnet free mirror',
        created: 1,
        pricing: free,
        supported_parameters: tools
      }
    ]
  }
  const models = readChatModels(list)

  it('lists the models that call tools, newest first, marking the free ones', () => {
    expect(models.map((model) => model.id)).toEqual([
      'anthropic/claude-sonnet',
      'meta/llama:free',
      'google/gemini-flash-4.1:free',
      'deepseek/deepseek-chat:free',
      'vendor/x'
    ])
    expect(models[0]).toEqual({
      id: 'anthropic/claude-sonnet',
      name: 'Claude Sonnet',
      isFree: false
    })
    expect(readChatModels({ nope: true })).toEqual([])
  })

  it('falls back on free models, deepseek first, then sonnet, then flash, then the rest', () => {
    expect(rankFreeModels(models)).toEqual([
      'deepseek/deepseek-chat:free',
      'vendor/x',
      'google/gemini-flash-4.1:free',
      'meta/llama:free'
    ])
  })

  it('searches ids and names', () => {
    expect(searchChatModels(models, 'SONNET').map((model) => model.id)).toEqual([
      'anthropic/claude-sonnet',
      'vendor/x'
    ])
    expect(searchChatModels(models, '')).toHaveLength(5)
  })

  it('moves to the first model not tried yet', () => {
    expect(nextModel(['a', 'b', 'c'], ['a', 'b'])).toBe('c')
    expect(nextModel(['a'], ['a'])).toBeUndefined()
  })

  it('tries another model unless the key itself was refused or ran out of free requests', () => {
    expect(canTryAnotherModel({ status: 402, message: 'more credits' })).toBe(true)
    expect(canTryAnotherModel({ status: 429, message: 'busy upstream' })).toBe(true)
    expect(canTryAnotherModel({ status: 401, message: 'no key' })).toBe(false)
    expect(canTryAnotherModel({ status: 0, message: 'offline' })).toBe(false)
    const daily = 'Rate limit exceeded: free-models-per-day. Add 10 credits to unlock more.'
    expect(canTryAnotherModel({ status: 429, message: daily })).toBe(false)
  })
})

describe('describeModelSwitch', () => {
  it('names the status of a refusal, and the words of an empty reply', () => {
    expect(describeModelSwitch('a', 'b:free', { status: 402, message: 'Pay up. Choose…' })).toBe(
      'a could not answer (status 402), so the chat switched to the free model b:free.'
    )
    expect(
      describeModelSwitch('a', 'b:free', {
        status: 200,
        message: 'The model returned an empty reply.'
      })
    ).toBe(
      'a could not answer (The model returned an empty reply.), so the chat switched to the free model b:free.'
    )
  })
})

describe('describeChatStop', () => {
  const failure = (model: string, status: number, message: string) => ({ model, status, message })

  it('says the credit or the free requests ran out when any model was refused for it', () => {
    const message = describeChatStop([
      failure('a', 402, 'This request requires more credits'),
      failure('b:free', 400, 'Provider returned error')
    ])
    expect(message).toMatch(/^Your OpenRouter credit or today's free requests have run out/)
    expect(message).toContain('https://openrouter.ai/settings/credits')
    expect(describeChatStop([failure('a', 429, 'free-models-per-day')])).toMatch(/run out/)
  })

  it('asks for a new chat when the conversation is too long for the models', () => {
    const tooLong = failure('a', 400, "This endpoint's maximum context length is 32768 tokens")
    expect(describeChatStop([tooLong])).toMatch(/^The conversation is too long.*new chat/)
  })

  it('names the last model and its reason otherwise, and keeps a refused key as it is', () => {
    expect(
      describeChatStop([
        failure('a', 503, 'busy'),
        failure('b:free', 400, 'Provider returned error')
      ])
    ).toBe('No model could answer. The last one tried, b:free, said: Provider returned error')
    expect(describeChatStop([failure('a', 401, 'No auth credentials found')])).toBe(
      'No auth credentials found'
    )
  })
})

describe('isFailedRound', () => {
  it('is true only when every call of the round failed', () => {
    expect(isFailedRound(['Failed: no parent', 'Failed: no parent'])).toBe(true)
    expect(isFailedRound(['Failed: no parent', '{"createdNodeIds":[]}'])).toBe(false)
    expect(isFailedRound([])).toBe(false)
  })
})

describe('skill tools', () => {
  it('lists the skills the MCP server ships, with what each is for', () => {
    const skills = z
      .array(z.object({ name: z.string(), description: z.string() }))
      .parse(JSON.parse(answerSkillTool(designoSkillFiles, { name: 'list_skills' })))
    expect(skills.map((skill) => skill.name)).toEqual(
      expect.arrayContaining(['designo-components', 'designo-template'])
    )
    expect(skills.every((skill) => skill.description.length > 0)).toBe(true)
  })

  it('reads a skill and its references, and refuses a file it does not list', () => {
    const skill = answerSkillTool(designoSkillFiles, {
      name: 'get_skill',
      skillName: 'designo-template',
      file: 'references/formats.md'
    })
    expect(JSON.parse(skill)).toMatchObject({ name: 'designo-template' })
    const refused = answerSkillTool(designoSkillFiles, {
      name: 'get_skill',
      skillName: 'designo-template',
      file: '../../package.json'
    })
    expect(refused).toMatch(/^Failed: Skill designo-template has no file/)
  })

  it('tells the model to read a skill and prefer library components', () => {
    expect(SYSTEM_PROMPT).toContain('get_skill')
    expect(SYSTEM_PROMPT).toContain('place_component')
  })
})

describe('library tools', () => {
  const placeCall = {
    id: 'c',
    name: 'place_component',
    argumentsJson: JSON.stringify({
      fileId: 'file-1',
      sourceFileId: 'brand',
      componentId: 'tag',
      accountId: 'other',
      parentId: 'page-1',
      x: 40,
      y: 60
    })
  }

  it('reads a placement with its source, and labels it', () => {
    expect(readToolInput(placeCall.name, placeCall.argumentsJson)).toEqual({
      ok: true,
      input: {
        name: 'place_component',
        fileId: 'file-1',
        source: { fileId: 'brand', componentId: 'tag', accountId: 'other' },
        parentId: 'page-1',
        x: 40,
        y: 60
      }
    })
    expect(describeToolCall(placeCall)).toBe('Place the component tag')
    const read = readToolInput(placeCall.name, placeCall.argumentsJson)
    expect(read.ok && changedFileIdOf(read.input)).toBe('file-1')
  })

  it('takes tools with no arguments whatever the model sent', () => {
    expect(readToolInput('list_libraries', '')).toEqual({
      ok: true,
      input: { name: 'list_libraries' }
    })
  })

  it('copies the component in and places an instance with its corner where asked', () => {
    const brand = createBrandDocument()
    const component = readLibraryComponent(brand, { fileId: brand.id, componentId: 'tag' })
    if (!component) throw new Error('The brand sample has no tag')
    const document = createDocument('file-1', 'Poster', 'page-1')
    const placed = createPlaceComponentOperations(document, component, {
      parentId: 'page-1',
      x: 40,
      y: 60,
      instanceId: 'tag-1',
      libraryPageId: 'library'
    })
    if (!placed.ok) throw new Error(placed.message)
    const applied = applyOperations(document, placed.operations)
    if (!applied.ok) throw new Error(applied.error)
    expect(applied.document.nodes['tag-1']).toMatchObject({ parentId: 'page-1', x: 40, y: 60 })
    expect(Object.keys(applied.document.libraries ?? {})).toHaveLength(1)
  })

  it('refuses a parent the file does not have', () => {
    const brand = createBrandDocument()
    const component = readLibraryComponent(brand, { fileId: brand.id, componentId: 'tag' })
    if (!component) throw new Error('The brand sample has no tag')
    const placed = createPlaceComponentOperations(
      createDocument('file-1', 'Poster', 'page-1'),
      component,
      { parentId: 'nowhere', x: 0, y: 0, instanceId: 'tag-1', libraryPageId: 'library' }
    )
    expect(placed).toEqual({ ok: false, message: 'There is no node nowhere to place it in.' })
  })
})
