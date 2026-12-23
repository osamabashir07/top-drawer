import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.js'
import { openDatabase } from './database.js'
import { createNoteStore } from './noteStore.js'

const port = process.env.PORT ?? 3000
const databaseFile = resolve(process.env.DB_FILE ?? 'data/notes.db')

mkdirSync(dirname(databaseFile), { recursive: true })

const store = createNoteStore(openDatabase(databaseFile))
const app = createApp(store, { webFolder: resolve('dist') })

app.listen(port, (error) => {
  if (error) throw error
  console.log(`Top Drawer is running at http://localhost:${port}`)
})
