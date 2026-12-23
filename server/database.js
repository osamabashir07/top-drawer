import { DatabaseSync } from 'node:sqlite'
import { sampleNotes } from './sampleNotes.js'

// Opens the SQLite file. A new file gets the notes table and a few sample notes.
export function openDatabase(file) {
  const db = new DatabaseSync(file)

  // SQLite keeps this number inside the file. It stays 0 until we change it.
  const { user_version: version } = db.prepare('PRAGMA user_version').get()

  if (version === 0) {
    db.exec('BEGIN') // all of this or nothing, in case the server is stopped halfway
    db.exec(`
      CREATE TABLE notes (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        title      TEXT NOT NULL,
        content    TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `)

    const insert = db.prepare(
      'INSERT INTO notes (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)',
    )
    for (const { title, content, hoursAgo } of sampleNotes) {
      const time = new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString()
      insert.run(title, content, time, time)
    }

    db.exec('PRAGMA user_version = 1')
    db.exec('COMMIT')
  }

  return db
}
