import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { canonicalAddress } from './editing/fileLinks.ts'
import './style.css'

// Older links and the bare root are moved to their path before anything reads the address.
const canonical = canonicalAddress(window.location.href)
if (canonical) window.history.replaceState(null, '', canonical)

createApp(App).use(createPinia()).mount('#app')
