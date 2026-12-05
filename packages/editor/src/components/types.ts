import type { Component } from 'vue'
import type { Tool } from '../editing/types.ts'

export interface ToolEntry {
  tool: Tool
  label: string
  shortcut: string
  icon: Component
}
