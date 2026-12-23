import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { test as base, expect } from '@playwright/test'
import { createApp } from '../server/app.js'
import { openDatabase } from '../server/database.js'
import { createNoteStore } from '../server/noteStore.js'

// Every test gets a server and a database of its own, with the same two notes in it.
// That way they can all run at the same time without getting in each other's way.
const test = base.extend({
  store: async ({}, use) => {
    const db = openDatabase(':memory:')
    db.exec('DELETE FROM notes') // the sample notes
    const store = createNoteStore(db)
    store.create({ title: 'Groceries', content: 'Eggs\nJasmine rice' })
    store.create({ title: 'Supplier call', content: 'Order by Friday' })
    await use(store)
  },
  baseURL: async ({ store }, use) => {
    const server = createApp(store, { webFolder: resolve('dist') }).listen(0)
    await once(server, 'listening')
    await use(`http://localhost:${server.address().port}`)
    server.close()
    server.closeAllConnections()
  },
})

const file = (page, title) => page.getByRole('navigation').getByRole('link', { name: title })
const titleBox = (page) => page.getByLabel('Title', { exact: true })
const textBox = (page) => page.getByLabel('Text', { exact: true })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const question = (page) => page.getByRole('alertdialog')

const savedNote = (store, title) => store.all().find((note) => note.title === title)

// The page only says "Edited just now" again when the server has really saved the note.
async function save(page) {
  await button(page, 'Save').click()
  await expect(page.getByText('Edited just now')).toBeVisible()
}

test.beforeEach(({ page }) => page.goto('/'))

test('creates a note that is still there after a refresh', async ({ page }) => {
  await page.getByRole('link', { name: 'New note' }).click()
  await titleBox(page).fill('Call the bank')
  await textBox(page).fill('Ask about the new card')
  await save(page)

  await page.reload()
  await expect(titleBox(page)).toHaveValue('Call the bank')
  await expect(textBox(page)).toHaveValue('Ask about the new card')
})

test('asks for a title when there is none', async ({ page, store }) => {
  await page.getByRole('link', { name: 'New note' }).click()
  await textBox(page).fill('Text without a title')
  await button(page, 'Save').click()

  await expect(page.getByRole('alert')).toHaveText('Give the note a title first.')
  await expect(titleBox(page)).toBeFocused()
  expect(store.all()).toHaveLength(2)
})

test('edits a note', async ({ page, store }) => {
  await file(page, 'Groceries').click()
  await textBox(page).fill('Eggs\nBread')
  await save(page)

  expect(savedNote(store, 'Groceries').content).toBe('Eggs\nBread')
})

test('asks before it deletes a note', async ({ page, store }) => {
  await file(page, 'Groceries').click()
  await button(page, 'Delete').click()
  await question(page).getByRole('button', { name: 'Keep it' }).click()
  await expect(question(page)).toBeHidden()
  expect(store.all()).toHaveLength(2)

  await button(page, 'Delete').click()
  await question(page).getByRole('button', { name: 'Delete' }).click()
  await expect(file(page, 'Groceries')).toHaveCount(0)
  await expect(file(page, 'Supplier call')).toBeVisible()
  expect(store.all()).toHaveLength(1)
})

test('finds notes by their text', async ({ page }) => {
  await page.getByLabel('Search notes').fill('jasmine')
  await expect(file(page, 'Groceries')).toBeVisible()
  await expect(file(page, 'Supplier call')).toHaveCount(0)

  await page.getByLabel('Search notes').fill('something else')
  await button(page, 'Clear search').click()
  await expect(file(page, 'Supplier call')).toBeVisible()
})

test('asks before it loses changes that are not saved', async ({ page }) => {
  await file(page, 'Groceries').click()
  await textBox(page).fill('Half a sentence')
  await page.goBack()
  await question(page).getByRole('button', { name: 'Keep editing' }).click()

  await expect(textBox(page)).toHaveValue('Half a sentence')
})

test('puts the cursor back after "Keep editing"', async ({ page, isMobile }) => {
  await file(page, 'Groceries').click()
  await textBox(page).fill('Half a')
  const wayOut = isMobile ? page.getByRole('link', { name: 'Back to your notes' }) : file(page, 'Supplier call')
  await wayOut.click()
  await question(page).getByRole('button', { name: 'Keep editing' }).click()

  await page.keyboard.type(' sentence')
  await expect(textBox(page)).toHaveValue('Half a sentence')
})

test('keeps the text when the server cannot be reached', async ({ page, context, store }) => {
  await file(page, 'Groceries').click()
  await textBox(page).fill('Eggs and bread')
  await context.setOffline(true)
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toContainText("Can't reach the server")
  await expect(textBox(page)).toHaveValue('Eggs and bread')

  await context.setOffline(false)
  await save(page)
  expect(savedNote(store, 'Groceries').content).toBe('Eggs and bread')
})

test('warns when somebody else changed the note first', async ({ page, store }) => {
  await file(page, 'Groceries').click()
  await textBox(page).fill('My version')
  const { id } = savedNote(store, 'Groceries')
  store.update(id, { title: 'Groceries', content: 'Their version' })

  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toContainText('changed somewhere else')
  expect(savedNote(store, 'Groceries').content).toBe('Their version')

  await save(page)
  expect(savedNote(store, 'Groceries').content).toBe('My version')
})

test('keeps the text when somebody else deleted the note', async ({ page, store }) => {
  const labels = page.locator('nav .label')
  await file(page, 'Groceries').click()
  await textBox(page).fill('My version')
  store.remove(savedNote(store, 'Groceries').id)

  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toContainText('deleted somewhere else')
  await expect(textBox(page)).toHaveValue('My version')
  await expect(labels).toHaveText(['Supplier call'])

  await save(page)
  await expect(labels).toHaveText(['Groceries', 'Supplier call'])
  await page.reload()
  await expect(textBox(page)).toHaveValue('My version')
  expect(store.all()).toHaveLength(2)
})

test('shows Arabic from right to left', async ({ page, store }) => {
  store.create({ title: 'قهوة الصباح', content: 'التطبيق يستخدم SQLite.' })
  await page.reload()
  await file(page, 'قهوة الصباح').click()

  for (const arabic of [titleBox(page), textBox(page), page.locator('.label').first(), page.locator('.preview').first()]) {
    await expect(arabic).toHaveCSS('direction', 'rtl')
  }
  await expect(page.locator('.label', { hasText: 'Groceries' })).toHaveCSS('direction', 'ltr')
})

test('keeps the times right while the page stays open', async ({ page }) => {
  await page.clock.install()
  await page.reload()
  const time = page.locator('time').first()
  await expect(time).toHaveText('just now')

  await page.clock.fastForward('10:00')
  await expect(time).toHaveText('10 minutes ago')
})

test('turns a text file into a note, and a note into a text file', async ({ page, store }) => {
  await page.getByLabel('Add text files').setInputFiles({
    name: 'Packing list.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Passport\r\nCharger'),
  })
  await expect(titleBox(page)).toHaveValue('Packing list')
  expect(savedNote(store, 'Packing list').content).toBe('Passport\nCharger')

  const downloading = page.waitForEvent('download')
  await button(page, 'Download').click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('Packing list.txt')
  expect(await readFile(await download.path(), 'utf8')).toBe('Passport\nCharger')
})

test('adds a text file that is dropped on the page', async ({ page }) => {
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['Passport'], 'Packing list.txt'))
    return data
  })
  await page.dispatchEvent('body', 'drop', { dataTransfer })

  await expect(titleBox(page)).toHaveValue('Packing list')
  await expect(textBox(page)).toHaveValue('Passport')
})

test('refuses a file that is not text', async ({ page, store }) => {
  await page.getByLabel('Add text files').setInputFiles({
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  })
  await expect(page.getByRole('alert')).toHaveText("photo.jpg: This can't be read as text.")
  expect(store.all()).toHaveLength(2)
})

test('never needs sideways scrolling', async ({ page }) => {
  const isTooWide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(await isTooWide()).toBe(false)

  await file(page, 'Groceries').click()
  await titleBox(page).fill('A very long title '.repeat(6))
  await textBox(page).fill('x'.repeat(500))
  expect(await isTooWide()).toBe(false)
})
