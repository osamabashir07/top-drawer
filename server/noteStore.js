const COLUMNS = 'id, title, content, created_at AS createdAt, updated_at AS updatedAt'

// All the SQL lives here. The ? marks are filled in by SQLite itself,
// so text typed by a user can never change the query (no SQL injection).
export function createNoteStore(db) {
  const selectAll = db.prepare(`SELECT ${COLUMNS} FROM notes ORDER BY updated_at DESC, id DESC`)
  const selectOne = db.prepare(`SELECT ${COLUMNS} FROM notes WHERE id = ?`)
  const insert = db.prepare(`
    INSERT INTO notes (title, content, created_at, updated_at)
    VALUES (?, ?, ?, ?) RETURNING ${COLUMNS}
  `)
  const change = db.prepare(`
    UPDATE notes SET title = ?, content = ?, updated_at = ?
    WHERE id = ? RETURNING ${COLUMNS}
  `)
  const erase = db.prepare('DELETE FROM notes WHERE id = ?')

  return {
    all: () => selectAll.all(),

    find: (id) => selectOne.get(id),

    create({ title, content }) {
      const now = new Date().toISOString()
      return insert.get(title, content, now, now)
    },

    // Gives back the changed note, or undefined when there is no note with this id.
    update(id, { title, content }) {
      return change.get(title, content, new Date().toISOString(), id)
    },

    // True when a note was really deleted.
    remove: (id) => erase.run(id).changes > 0,
  }
}
