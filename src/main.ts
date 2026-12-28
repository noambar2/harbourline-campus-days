import { createApp } from 'vue'
import App from './App.vue'
import { initHashRoute } from './lib/hashRoute'
import './styles/main.css'

createApp(App).mount('#app')
initHashRoute()
