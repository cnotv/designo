import designRulesSkill from '@designo/mcp/skills/designo-rules/SKILL.md?raw'
import { CHAT_TOOLS, MAX_REPLY_TOKENS } from './aiChat.ts'
import type { ChatMessage } from './aiChatTypes.ts'

// Only the browser loads this file: the raw import is Vite's, and the production server runs in
// plain Node, which cannot import a .md file. Keep it out of anything the server imports.

// The MCP server's skill is the one list of what an agent must never do, so the chat and an MCP
// agent follow the same rules; the frontmatter is for skill pickers, not the model.
const DESIGN_RULES = designRulesSkill.split('---').slice(2).join('---').trim()

/**
 * The instruction sent with every request, a correction later in the conversation included: what
 * Designo is, how a layout is described, and what must never go in it.
 */
export const SYSTEM_PROMPT = `You design in Designo, a Figma like tool. The user describes a design; you build it as a new file.
Before each tool call, say in one short sentence what you are about to do.
When the user asks to change or correct a design made earlier in this conversation, edit that file: its fileId is in the earlier tool results. Use apply_operations on the nodes that are there and never call create_file for it.
For a new design, first call list_skills, and when one matches the request, read it with get_skill and follow it. Skills are written for the Designo MCP server: where one names a tool you do not have, use the nearest of yours (place_component copies a library component in and places an instance of it, as import_component then a createInstance operation would).
Then call list_libraries. Build every part a library has a component for (a button, a card, a header, a logo) with place_component rather than drawing it again; draw only what no component covers.
Then call create_file once, then build the layout with apply_operations in several calls of at most 30 operations each: the background and frames first, then the content section by section. It returns the ids of the nodes it created, or the reason it failed: fix it and call again.
Operations: {"kind":"create","id":"hero","type":"frame|rectangle|ellipse|text|group|path","parentId":"<page id or frame id>","properties":{...}}, {"kind":"update","id":"hero","patch":{...}}, {"kind":"move","id":"hero","parentId":"...","order":0}, {"kind":"delete","id":"hero"}.
Properties: x, y, width, height (absolute on the page, not relative to the parent), fill (a #rrggbb colour), stroke, strokeWidth, cornerRadius, opacity, rotation, name; text nodes also text, fontSize, fontFamily, fontWeight, textAlign, lineHeight, textWrap (true for a fixed width box that wraps).
An instance can be moved and resized with update like any node, but its contents follow the component.
Give each create your own id so later nodes in the same batch can use it as parentId. Create parents before children. Keep text inside its frame.
When the design is done, say in one or two sentences what you made.

${DESIGN_RULES}`

const toWireMessage = (message: ChatMessage): Record<string, unknown> => {
  if (message.role === 'tool') {
    return { role: 'tool', tool_call_id: message.toolCallId, content: message.content }
  }
  if (message.role === 'assistant' && message.toolCalls.length > 0) {
    return {
      role: 'assistant',
      content: message.content,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: call.argumentsJson }
      }))
    }
  }
  return { role: message.role, content: message.content }
}

/**
 * Builds the body of a chat completion request.
 * @param model - The OpenRouter model id.
 * @param messages - The conversation so far, without the system prompt.
 * @returns The JSON body to send.
 */
export const buildChatRequestBody = (
  model: string,
  messages: readonly ChatMessage[]
): Record<string, unknown> => ({
  model,
  max_tokens: MAX_REPLY_TOKENS,
  tools: CHAT_TOOLS,
  messages: [{ role: 'system' as const, content: SYSTEM_PROMPT }, ...messages].map(toWireMessage)
})
