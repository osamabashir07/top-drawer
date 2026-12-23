import '@fontsource-variable/atkinson-hyperlegible-next'
import './styles.css'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router.js'

createApp(App).use(router).mount('#app')
