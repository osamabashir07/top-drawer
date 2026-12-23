<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { isWide, prefersLessMotion, useWindowEvent } from '../browser.js'
import { confirm } from '../confirm.js'
import { downloadNote } from '../textFiles.js'
import { timeAgo } from '../timeAgo.js'
import { useNotes } from '../useNotes.js'
import AppIcon from './AppIcon.vue'

const props = defineProps({ id: String }) // no id: this is a new note
const router = useRouter()
const { notes, status, loadNotes, saveNote, deleteNote, takeOut } = useNotes()

const note = computed(() => notes.value.find((one) => String(one.id) === props.id))

const draft = reactive({ title: '', content: '' }) // what is in the boxes now
const saved = reactive({ title: '', content: '' }) // what is in the database
const hasChanges = computed(
  () => draft.title !== saved.title || draft.content !== saved.content,
)

const isSaving = ref(false)
const isGone = ref(false) // somebody else deleted this note while it was open here
const problem = ref('')
const sheet = ref(null)
const titleBox = ref(null)
const textBox = ref(null)
let lastBox = null // the box the cursor was in

function fillSheet({ title = '', content = '' } = {}) {
  Object.assign(saved, { title, content })
  Object.assign(draft, { title, content })
  problem.value = ''
}

// Fill the sheet when another note is opened, and when that note arrives from the server.
// A note that somebody else deleted leaves the drawer too, but then its text has to stay.
watch([() => props.id, () => Boolean(note.value)], ([id], [previousId]) => {
  if (isGone.value && id === previousId) return
  isGone.value = false
  fillSheet(note.value)
}, { immediate: true })

// A new note starts with the cursor in the title.
function startNewNote() {
  if (!props.id) titleBox.value.focus()
}
onMounted(startNewNote)

// Vue keeps this component when you switch from one note to another, so onMounted
// doesn't run again. The page slides out of the drawer, except after saving a new note.
watch(() => props.id, (id, previousId) => {
  startNewNote()
  if (!previousId || isSaving.value || !isWide.value || prefersLessMotion.matches) return
  sheet.value?.animate(
    [{ opacity: 0.4, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }],
    { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  )
}, { flush: 'post' })

async function save() {
  if (isSaving.value || !hasChanges.value) return

  if (!draft.title.trim()) {
    problem.value = 'Give the note a title first.'
    titleBox.value.focus()
    return
  }

  isSaving.value = true
  problem.value = ''
  const { id, updatedAt } = note.value ?? {} // no id: this will be a new note
  try {
    const result = await saveNote({ id, updatedAt, ...draft })
    fillSheet(result)
    if (!id) await router.replace({ name: 'note', params: { id: result.id } })
  } catch (error) {
    if (id && error.status === 404) keepAsNewNote(id)
    else problem.value = error.message
  } finally {
    isSaving.value = false
  }
}

// Somebody else deleted this note. It leaves the drawer, but the text stays on the sheet.
// Nothing of it is in the database any more, so the next save makes a new note.
function keepAsNewNote(id) {
  isGone.value = true
  Object.assign(saved, { title: '', content: '' })
  takeOut(id)
  problem.value = 'This note was deleted somewhere else. Save again to keep it as a new note.'
}

async function askToDelete() {
  const sure = await confirm({
    title: `Delete “${note.value.title}”?`,
    text: 'The note will be gone for good.',
    yes: 'Delete',
    no: 'Keep it',
  })
  if (!sure) return

  try {
    await deleteNote(note.value.id)
    fillSheet(draft) // nothing left to save
    router.replace({ name: 'home' })
  } catch (error) {
    problem.value = error.message
  }
}

// Before any move to another page: ask first when there are changes that aren't saved.
const stopAsking = router.beforeEach(async () => {
  if (!hasChanges.value) return true
  const leave = await confirm({
    title: 'Leave without saving?',
    text: `Your changes to “${draft.title.trim() || 'this note'}” will be lost.`,
    yes: 'Leave',
    no: 'Keep editing',
  })
  if (!leave) lastBox?.focus() // so you can just keep typing
  return leave
})
onBeforeUnmount(stopAsking)

useWindowEvent('beforeunload', (event) => {
  if (hasChanges.value) event.preventDefault()
})

useWindowEvent('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    save()
  }
})
</script>

<template>
  <article v-if="id && !note && !isGone" class="sheet missing" :aria-busy="status === 'loading'">
    <template v-if="status === 'ready'">
      <h2>This note isn't in the drawer</h2>
      <p>It may have been deleted.</p>
      <RouterLink class="button" :to="{ name: 'home' }">Back to your notes</RouterLink>
    </template>
    <!-- On a wide screen the drawer next to it already says this. -->
    <template v-else-if="status === 'error' && !isWide">
      <h2>This note didn't load</h2>
      <p>The server isn't answering. The note is safe, it just can't be shown right now.</p>
      <button type="button" class="button" @click="loadNotes">Try again</button>
    </template>
  </article>

  <form v-else ref="sheet" class="sheet" novalidate @submit.prevent="save">
    <div class="toolbar">
      <RouterLink class="back" :to="{ name: 'home' }" aria-label="Back to your notes">
        <AppIcon name="back" width="24" height="24" />
      </RouterLink>

      <p v-if="problem" class="state problem" role="alert">{{ problem }}</p>
      <p v-else class="state" aria-live="polite">
        <template v-if="isSaving">Saving…</template>
        <template v-else-if="hasChanges">Not saved yet</template>
        <template v-else-if="note"><span class="edited">Edited </span>{{ timeAgo(note.updatedAt) }}</template>
        <template v-else>New note</template>
      </p>

      <template v-if="note">
        <button type="button" class="quiet" @click="downloadNote(draft)">
          <AppIcon name="download" />
          <span>Download</span>
        </button>
        <button type="button" class="quiet delete" @click="askToDelete">
          <AppIcon name="bin" />
          <span>Delete</span>
        </button>
      </template>
      <button type="submit" class="button primary" :aria-disabled="!hasChanges || isSaving">
        Save
      </button>
    </div>

    <label class="for-screen-readers" for="title">Title</label>
    <!-- A text area, so a long title wraps instead of being cut off. -->
    <textarea
      id="title"
      ref="titleBox"
      v-model="draft.title"
      class="title"
      placeholder="Title"
      rows="1"
      maxlength="120"
      dir="auto"
      :readonly="isSaving"
      @focus="lastBox = titleBox"
      @keydown.enter.prevent="textBox.focus()"
    ></textarea>

    <label class="for-screen-readers" for="content">Text</label>
    <textarea
      id="content"
      ref="textBox"
      v-model="draft.content"
      class="content"
      placeholder="Write your note here"
      dir="auto"
      :readonly="isSaving"
      @focus="lastBox = textBox"
    ></textarea>
  </form>
</template>

<style scoped>
.sheet {
  /* Keeps every line of the sheet in one column that is comfortable to read. */
  --side: max(24px, (100% - 640px) / 2);

  display: flex;
  flex-direction: column;
  background: var(--paper);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px var(--side) 12px;
}

.back {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: -10px;
  border-radius: var(--radius);
}

.state {
  flex: 1;
  min-width: 0;
  color: var(--ink-soft);
  font-size: 0.9375rem;
  line-height: 1.35;
}

.problem {
  color: var(--danger);
  font-weight: 600;
}

.quiet {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--ink-soft);
  cursor: pointer;
  transition: background-color 150ms, color 150ms;
}

.quiet:hover {
  background: #eef3f0;
  color: var(--ink);
}

.delete:hover {
  background: #fbebe8;
  color: var(--danger);
}

.title,
.content {
  width: 100%;
  border: 0;
  border-radius: 0;
  outline: 0;
  background: transparent;
  caret-color: var(--file);
  resize: none;
}

.title {
  flex-shrink: 0;
  padding: 16px var(--side) 6px;
  field-sizing: content;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.content {
  flex: 1;
  min-height: 0;
  padding: 10px var(--side) 48px;
  font-size: 1.125rem;
  line-height: 1.65;
  scrollbar-color: #c4d2cb transparent;
  scrollbar-width: thin;
}

.title::placeholder,
.content::placeholder {
  color: #63746c;
  opacity: 1;
}

.missing {
  align-items: flex-start;
  padding: 64px var(--side);
}

.missing h2 {
  font-size: 1.5rem;
}

.missing p {
  margin: 6px 0 20px;
  color: var(--ink-soft);
}

@media (min-width: 900px) {
  .sheet {
    height: 100%;
    max-width: 880px;
    margin-inline: auto;
    border-radius: var(--radius) var(--radius) 0 0;
    box-shadow:
      0 1px 2px rgb(10 35 26 / 0.08),
      0 24px 48px -20px rgb(10 35 26 / 0.3);
  }

  .back {
    display: none;
  }
}

@media (max-width: 899px) {
  .sheet {
    position: fixed;
    inset: 0;
    z-index: 1;
  }

  .toolbar {
    flex-wrap: wrap;
    border-bottom: 1px solid var(--line);
    padding-block: 10px;
  }

  .state {
    font-size: 0.875rem;
  }

  /* A message gets a line of its own under the buttons. */
  .problem {
    order: 1;
    flex: 0 0 100%;
    padding-bottom: 6px;
    font-size: 1rem;
  }

  .toolbar:has(.problem) .back {
    margin-right: auto;
  }

  /* Only the icons on small screens. The words are still there for screen readers. */
  .quiet {
    width: 44px;
    height: 44px;
    justify-content: center;
    padding: 0;
  }

  .quiet + .quiet {
    margin-left: -8px;
  }

  .quiet span,
  .edited {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .title {
    font-size: 1.625rem;
  }
}
</style>
