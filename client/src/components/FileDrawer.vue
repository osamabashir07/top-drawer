<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWindowEvent } from '../browser.js'
import { readTextFile } from '../textFiles.js'
import { timeAgo } from '../timeAgo.js'
import { useNotes } from '../useNotes.js'
import AppIcon from './AppIcon.vue'

const route = useRoute()
const router = useRouter()
const { notes, status, loadNotes, saveNote } = useNotes()

const search = ref('')
const sortBy = ref('edited')
const searchBox = ref(null)

// Runs again by itself whenever the notes, the search or the sorting change.
const shownNotes = computed(() => {
  const wanted = search.value.trim().toLowerCase()
  const found = notes.value.filter((note) =>
    `${note.title}\n${note.content}`.toLowerCase().includes(wanted),
  )
  // The list already has the last edited note first.
  return sortBy.value === 'title'
    ? found.sort((a, b) => a.title.localeCompare(b.title))
    : found
})

const plural = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`

const count = computed(() => {
  const total = plural(notes.value.length, 'note')
  return search.value.trim() ? `${shownNotes.value.length} of ${total}` : total
})

const firstLine = (note) => note.content.trim().split('\n')[0] || 'No text yet'

function clearSearch() {
  search.value = ''
  searchBox.value.focus()
}

// Text files become notes. They come from the button, or are dropped anywhere on the page.
const isDragging = ref(false)
const fileMessage = ref('')
watch(() => route.fullPath, () => (fileMessage.value = ''))

async function addFiles(files) {
  const added = []
  const problems = []
  for (const file of files) {
    try {
      added.push(await saveNote(await readTextFile(file)))
    } catch (error) {
      problems.push(`${file.name}: ${error.message}`)
    }
  }

  // A single file opens right away. Otherwise the drawer says what happened.
  if (added.length === 1 && !problems.length) {
    router.push({ name: 'note', params: { id: added[0].id } })
    return
  }
  if (added.length) problems.unshift(`${plural(added.length, 'file')} added.`)
  fileMessage.value = problems.join(' ')
}

async function pickFiles(event) {
  await addFiles([...event.target.files])
  event.target.value = '' // so the same file can be picked again
}

const hasFiles = (event) => event.dataTransfer?.types.includes('Files')

useWindowEvent('dragover', (event) => {
  if (!hasFiles(event)) return
  event.preventDefault() // otherwise the browser leaves the app to show the file
  isDragging.value = true
})
useWindowEvent('dragleave', (event) => {
  if (!event.relatedTarget) isDragging.value = false // the mouse left the window
})
useWindowEvent('drop', (event) => {
  if (!hasFiles(event)) return
  event.preventDefault()
  isDragging.value = false
  addFiles([...event.dataTransfer.files])
})

useWindowEvent('keydown', (event) => {
  const busy = event.target.closest?.('input, textarea, select, dialog')
  if (busy || event.ctrlKey || event.metaKey || event.altKey) return

  if (event.key === '/') {
    event.preventDefault()
    searchBox.value.focus()
  }
  if (event.key.toLowerCase() === 'n') {
    event.preventDefault()
    router.push({ name: 'new' })
  }
})
</script>

<template>
  <aside class="drawer">
    <header>
      <div class="row">
        <h1>Top Drawer</h1>
        <RouterLink class="button primary" :to="{ name: 'new' }">
          <AppIcon name="plus" />
          New note
        </RouterLink>
      </div>

      <label class="search">
        <span class="for-screen-readers">Search notes</span>
        <AppIcon name="search" />
        <input
          ref="searchBox"
          v-model="search"
          type="search"
          placeholder="Search notes"
          dir="auto"
          @keydown.esc="search = ''"
        />
      </label>

      <div v-if="status === 'ready'" class="row small">
        <p class="count" aria-live="polite">{{ count }}</p>
        <label class="add">
          <input
            class="for-screen-readers"
            type="file"
            accept=".txt,.md,text/plain"
            multiple
            @change="pickFiles"
          />
          Add text files
        </label>
        <label v-if="notes.length">
          <span class="for-screen-readers">Sort by</span>
          <select v-model="sortBy">
            <option value="edited">Last edited</option>
            <option value="title">Title, A to Z</option>
          </select>
        </label>
      </div>
      <p v-if="fileMessage" class="file-message" role="alert">{{ fileMessage }}</p>
    </header>

    <!-- While a file is held over the page, everything below makes room for it. -->
    <div class="inside" :class="{ 'making-room': isDragging }">
      <p class="gap" aria-hidden="true">Drop it to add it as a note</p>

      <div v-if="status === 'error'" class="message" role="alert">
        <h2>Your notes didn't load</h2>
        <p>The server isn't answering. Your notes are safe, they just can't be shown right now.</p>
        <button type="button" class="button" @click="loadNotes">Try again</button>
      </div>

      <div v-else-if="status === 'ready' && !notes.length" class="message">
        <h2>The drawer is empty</h2>
        <p>Write your first note, or drop a text file here.</p>
        <RouterLink class="button" :to="{ name: 'new' }">Write a note</RouterLink>
      </div>

      <div v-else-if="status === 'ready' && !shownNotes.length" class="message">
        <h2>No notes match “{{ search.trim() }}”</h2>
        <p>Search looks through titles and text.</p>
        <button type="button" class="button" @click="clearSearch">Clear search</button>
      </div>

      <ul v-else-if="status === 'loading'" class="files loading" aria-label="Loading your notes">
        <li v-for="n in 5" :key="n" class="file" :style="{ '--place': n % 3 }">
          <div class="link">
            <span class="label"></span>
            <span class="front"></span>
          </div>
        </li>
      </ul>

      <nav v-else class="scroller" aria-label="Notes">
        <!-- Each file is drawn over the one before it, like files standing in a drawer. -->
        <TransitionGroup tag="ul" name="file" class="files">
          <li
            v-for="(note, index) in shownNotes"
            :key="note.id"
            class="file"
            :style="{ zIndex: index + 1, '--place': note.id % 3 }"
          >
            <!-- dir="auto": Arabic and other right-to-left text starts on the right. -->
            <RouterLink class="link" :to="{ name: 'note', params: { id: note.id } }">
              <span class="label" dir="auto">{{ note.title }}</span>
              <span class="front">
                <span class="preview" dir="auto">{{ firstLine(note) }}</span>
                <time :datetime="note.updatedAt">{{ timeAgo(note.updatedAt) }}</time>
              </span>
            </RouterLink>
          </li>
        </TransitionGroup>
      </nav>
    </div>
  </aside>
</template>

<style scoped>
.drawer {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-width: 0;
  isolation: isolate; /* keeps the stacking of the files inside the drawer */
}

header {
  padding: 22px 24px 0;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

h1 {
  font-size: 1.5rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.search {
  position: relative;
  display: block;
  margin-top: 18px;
}

.search svg {
  position: absolute;
  top: 12px;
  left: 14px;
  color: var(--ink-soft);
  pointer-events: none;
}

.search input {
  width: 100%;
  height: 44px;
  padding: 0 14px 0 44px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper);
}

.search input::placeholder {
  color: var(--ink-soft);
  opacity: 1;
}

.search input:focus-visible {
  border-color: var(--file);
  outline-width: 2px;
  outline-offset: 0;
}

.small {
  gap: 8px;
  margin-top: 10px;
  color: var(--ink-soft);
  font-size: 0.9375rem;
}

.count {
  margin-right: auto;
  white-space: nowrap;
}

.add {
  position: relative;
  padding: 6px 8px;
  border-radius: var(--radius);
  white-space: nowrap;
  cursor: pointer;
}

.add:hover,
select:hover {
  color: var(--ink);
}

.add:has(:focus-visible) {
  outline: 3px solid var(--file);
}

.file-message {
  margin-top: 8px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.inside {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: clip;
}

.gap {
  position: absolute;
  inset: 14px 24px auto;
  display: grid;
  place-items: center;
  height: 56px;
  border: 2px dashed var(--file);
  border-radius: var(--radius);
  color: var(--file);
  font-weight: 650;
  opacity: 0;
  transition: opacity 160ms;
}

.inside > :not(.gap) {
  transition: transform 260ms var(--ease);
}

.making-room > .gap {
  opacity: 1;
}

.making-room > :not(.gap) {
  transform: translateY(66px);
}

select {
  height: 36px;
  margin-right: -2px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  cursor: pointer;
}

/* iPhones zoom in on boxes with text smaller than this. */
@media (max-width: 899px) {
  select {
    font-size: 1rem;
  }
}

.message {
  padding: 48px 24px;
}

.message h2 {
  font-size: 1.25rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.message p {
  max-width: 40ch;
  margin: 6px 0 20px;
  color: var(--ink-soft);
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: #9db5ab transparent;
  scrollbar-width: thin;
}

.files {
  position: relative;
  min-height: 100%;
  padding: 18px 24px 72px;
  overflow: clip;
  list-style: none;
}

.file {
  position: relative;
  height: 80px;
}

/* Only the parts you can see react to the mouse, so the green next to a label
   still belongs to the file it is drawn on. */
.link {
  position: absolute;
  inset: 0;
  color: var(--file-text);
  text-decoration: none;
  pointer-events: none;
  outline: 0;
  transition: transform 220ms var(--ease);
}

.label,
.front {
  position: absolute;
  pointer-events: auto;
}

.label {
  top: 0;
  left: calc(14px + var(--place) * (46% - 28px) / 2);
  width: 54%;
  height: 37px;
  padding: 0 14px;
  border-radius: var(--radius) var(--radius) 0 0;
  background: var(--paper);
  color: var(--ink);
  font-weight: 650;
  line-height: 37px;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  transition: background-color 220ms, color 220ms;
}

.front {
  top: 36px;
  right: 0;
  left: 0;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  height: 130px;
  padding: 10px 16px;
  border-radius: var(--radius) var(--radius) 0 0;
  background: linear-gradient(var(--file-top), var(--file) 44px);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.28),
    0 -1px 5px rgb(6 34 25 / 0.32);
}

/* The front file fills the drawer down to the bottom.
   (The last two, so there is no gap while the last one is being removed.) */
.file:nth-last-child(-n + 2) .front {
  height: 100dvh;
}

.preview {
  flex: 1;
  min-width: 0;
  font-size: 0.9375rem;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

time {
  color: var(--file-text-soft);
  font-size: 0.875rem;
  line-height: 1.6;
  white-space: nowrap;
}

/* The page inside the file. It sticks out when the file is open. */
.link::before {
  content: '';
  position: absolute;
  top: 40px;
  right: 10px;
  left: 10px;
  height: 40px;
  border-radius: 3px;
  background: var(--paper);
  box-shadow: 0 -1px 4px rgb(6 34 25 / 0.22);
  transition: transform 260ms var(--ease);
}

@media (hover: hover) {
  .link:hover {
    transform: translateY(-5px);
  }
}

.link[aria-current='page'] {
  transform: translateY(-9px);
}

.link[aria-current='page']::before {
  transform: translateY(-19px);
}

.link[aria-current='page'] .label {
  background: #123c2e;
  color: #fff;
}

.link:focus-visible .front {
  outline: 3px solid var(--focus);
  outline-offset: -5px;
}

/* A new file rises into place, a deleted one is pulled out, the others close the gap. */
.file-move,
.file-enter-active {
  transition: transform 300ms var(--ease), opacity 200ms;
}

.file-leave-active {
  position: absolute;
  right: 24px;
  left: 24px;
  transition: transform 200ms ease-in, opacity 200ms ease-in;
}

.file-enter-from {
  opacity: 0;
  transform: translateY(36px);
}

.file-leave-to {
  opacity: 0;
  transform: translateY(-28px);
}

.loading {
  flex: 1;
  min-height: 0;
  opacity: 0;
  animation: wait 1.4s 200ms ease-in-out infinite alternate;
}

@keyframes wait {
  from {
    opacity: 0.25;
  }
  to {
    opacity: 0.5;
  }
}
</style>
