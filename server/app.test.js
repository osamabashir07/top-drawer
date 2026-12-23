import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from './app.js'
import { openDatabase } from './database.js'
import { createNoteStore } from './noteStore.js'

let server
let url
let db

// The tests use a database in memory, so they never touch the real notes.
before(async () => {
  db = openDatabase(':memory:')
  server = createApp(createNoteStore(db)).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  url = `http://localhost:${server.address().port}/api/notes`
})

beforeEach(() => db.exec('DELETE FROM notes'))

after(() => server.close())

async function send(method, path = '', body) {
  const res = await fetch(url + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  return { status: res.status, data: res.status === 204 ? null : await res.json() }
}

test('creates a note and reads it back', async () => {
  const created = await send('POST', '', { title: '  Weekly \n groceries ', content: 'Eggs\nRice' })
  assert.equal(created.status, 201)
  assert.equal(created.data.title, 'Weekly groceries')
  assert.equal(created.data.content, 'Eggs\nRice')

  const read = await send('GET', `/${created.data.id}`)
  assert.equal(read.status, 200)
  assert.deepEqual(read.data, created.data)
})

test('lists the last edited note first', async () => {
  const first = await send('POST', '', { title: 'First' })
  await send('POST', '', { title: 'Second' })
  await new Promise((resolve) => setTimeout(resolve, 5))
  await send('PUT', `/${first.data.id}`, { title: 'First, edited' })

  const { data } = await send('GET')
  assert.deepEqual(data.map((note) => note.title), ['First, edited', 'Second'])
})

test('updates a note and keeps its creation date', async () => {
  const { data: note } = await send('POST', '', { title: 'Old', content: 'Old text' })
  await new Promise((resolve) => setTimeout(resolve, 5))
  const { status, data } = await send('PUT', `/${note.id}`, { title: 'New', content: 'New text' })

  assert.equal(status, 200)
  assert.equal(data.title, 'New')
  assert.equal(data.content, 'New text')
  assert.equal(data.createdAt, note.createdAt)
  assert.ok(data.updatedAt > note.updatedAt)
})

test('does not overwrite a note that was changed somewhere else', async () => {
  const { data: opened } = await send('POST', '', { title: 'Shared', content: 'First' })
  await new Promise((resolve) => setTimeout(resolve, 5))
  const { data: theirs } = await send('PUT', `/${opened.id}`, { title: 'Shared', content: 'Theirs' })

  const mine = { title: 'Shared', content: 'Mine' }
  const refused = await send('PUT', `/${opened.id}`, { ...mine, updatedAt: opened.updatedAt })
  assert.equal(refused.status, 409)
  assert.deepEqual(refused.data.note, theirs)

  const secondTry = await send('PUT', `/${opened.id}`, { ...mine, updatedAt: theirs.updatedAt })
  assert.equal(secondTry.status, 200)
  assert.equal(secondTry.data.content, 'Mine')
})

test('deletes a note', async () => {
  const { data: note } = await send('POST', '', { title: 'Remove me' })
  assert.equal((await send('DELETE', `/${note.id}`)).status, 204)
  assert.equal((await send('GET', `/${note.id}`)).status, 404)
  assert.deepEqual((await send('GET')).data, [])
})

test('answers 404 for a note that is not there', async () => {
  for (const [method, path] of [['GET', '/999'], ['PUT', '/999'], ['DELETE', '/999'], ['GET', '/abc']]) {
    const { status, data } = await send(method, path, method === 'PUT' ? { title: 'x' } : undefined)
    assert.equal(status, 404, `${method} ${path}`)
    assert.equal(data.error, 'This note no longer exists.')
  }
})

test('refuses a note without a title, or one that is too long', async () => {
  for (const body of [{}, { title: '   ' }, { title: 42 }, { title: 'x'.repeat(121) }, { title: 'x', content: 'x'.repeat(20_001) }]) {
    const { status, data } = await send('POST', '', body)
    assert.equal(status, 400)
    assert.ok(data.error)
  }
  assert.deepEqual((await send('GET')).data, [])
})

test('says so when the text is far too long', async () => {
  const { status, data } = await send('POST', '', { title: 'x', content: 'x'.repeat(300_000) })
  assert.equal(status, 413)
  assert.equal(data.error, 'A note can have up to 20,000 characters.')
})

test('answers 400 when the request is not valid JSON', async () => {
  assert.equal((await send('POST', '', '{ "title": ')).status, 400)
})

test('stores quotes, SQL and HTML as plain text', async () => {
  const text = `Robert'); DROP TABLE notes;-- <img src=x onerror=alert(1)> قهوة ☕`
  const { data } = await send('POST', '', { title: text, content: text })
  assert.equal(data.title, text)
  assert.equal((await send('GET')).data.length, 1)
})

test('puts sample notes in a new database only', () => {
  const folder = mkdtempSync(join(tmpdir(), 'top-drawer-'))
  const file = join(folder, 'notes.db')

  const fresh = openDatabase(file)
  assert.ok(createNoteStore(fresh).all().length > 0)
  fresh.exec('DELETE FROM notes')
  fresh.close()

  const reopened = openDatabase(file)
  assert.deepEqual(createNoteStore(reopened).all(), [])
  reopened.close()
  rmSync(folder, { recursive: true })
})
