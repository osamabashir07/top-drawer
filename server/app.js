import express from 'express'

const MAX_TITLE = 120
const MAX_CONTENT = 20_000
const TOO_LONG = `A note can have up to ${MAX_CONTENT.toLocaleString('en')} characters.`

export function createApp(store, { webFolder } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '200kb' }))

  app.get('/api/health', (req, res) => {
    res.json({ ok: true })
  })

  app.get('/api/notes', (req, res) => {
    res.json(store.all())
  })

  app.get('/api/notes/:id', (req, res) => {
    const note = store.find(req.params.id)
    if (!note) throw noteNotFound()
    res.json(note)
  })

  app.post('/api/notes', (req, res) => {
    const note = store.create(checkNote(req.body))
    res.status(201).location(`/api/notes/${note.id}`).json(note)
  })

  app.put('/api/notes/:id', (req, res) => {
    const changes = checkNote(req.body)
    const note = store.find(req.params.id)
    if (!note) throw noteNotFound()

    // The form sends the time of the version it opened. If that isn't the latest version
    // any more, somebody else saved this note first, so nothing is overwritten yet.
    const { updatedAt } = req.body
    if (updatedAt && updatedAt !== note.updatedAt) {
      res.status(409).json({
        error: 'This note was changed somewhere else. Save again to keep your version.',
        note,
      })
      return
    }

    res.json(store.update(note.id, changes))
  })

  app.delete('/api/notes/:id', (req, res) => {
    if (!store.remove(req.params.id)) throw noteNotFound()
    res.status(204).end()
  })

  app.use('/api', () => {
    throw new HttpError(404, 'There is nothing at this address.')
  })

  // Outside /api this server hands out the built Vue app.
  // Unknown paths get index.html too, because Vue Router handles links like /notes/3.
  if (webFolder) {
    app.use(express.static(webFolder))
    app.get('/{*path}', (req, res) => {
      res.sendFile('index.html', { root: webFolder })
    })
  }

  // Every error ends up here, so the front end always gets { error: "one sentence" }.
  app.use((error, req, res, next) => {
    // Express itself refuses very large requests, before checkNote gets to see them.
    if (error.type === 'entity.too.large') error = new HttpError(413, TOO_LONG)

    const status = error.status ?? 500
    if (status >= 500) console.error(error)
    res.status(status).json({
      error: error.expose ? error.message : 'Something went wrong on the server.',
    })
  })

  return app
}

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
    this.expose = true // safe to show to the user
  }
}

const noteNotFound = () => new HttpError(404, 'This note no longer exists.')

// The form checks the title as well, but the API can be called without the form.
function checkNote(body) {
  // Line breaks in a pasted title become spaces, so a title is always one line.
  const title = typeof body?.title === 'string' ? body.title.trim().replace(/\s+/g, ' ') : ''
  const content = typeof body?.content === 'string' ? body.content : ''

  if (!title) throw new HttpError(400, 'Give the note a title.')
  if (title.length > MAX_TITLE) {
    throw new HttpError(400, `The title can have up to ${MAX_TITLE} characters.`)
  }
  if (content.length > MAX_CONTENT) throw new HttpError(400, TOO_LONG)
  return { title, content }
}
