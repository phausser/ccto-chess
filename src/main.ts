import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

const manifestLink = document.createElement('link')
manifestLink.rel = 'manifest'
manifestLink.href = `${import.meta.env.BASE_URL}manifest.webmanifest`
document.head.appendChild(manifestLink)

createApp(App).mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  })
}
