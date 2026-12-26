import type { InjectionKey } from 'vue'

// A panel shown inside the left panel's tabs: the tab already names it, so its section has no
// fold and no height cap of its own.
export const isInSidebarTabsKey: InjectionKey<boolean> = Symbol('isInSidebarTabs')

export const LEFT_PANEL_TAB_STORAGE_KEY = 'designo.left-panel-tab'
