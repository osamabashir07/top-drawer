import { ref } from 'vue'
import { api } from './api.js'

// One shared list: the drawer shows it and the sheet changes it.
// The note that was edited last always comes first.
const notes = ref([])
const status = ref('loading') // 'loading', 'ready' or 'error'

async function loadNotes() {
  status.value = 'loading'
  try {
    notes.value = await api.list()
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
}

function putFirst(note) {
  notes.value = [note, ...notes.value.filter((other) => other.id !== note.id)]
}

function takeOut(id) {
  notes.value = notes.value.filter((note) => note.id !== id)
}

// A note without an id is new, so it gets created. Otherwise it gets updated.
async function saveNote({ id, ...note }) {
  try {
    const saved = id ? await api.update(id, note) : await api.create(note)
    putFirst(saved)
    return saved
  } catch (error) {
    // Somebody else saved this note first. The server sends their version along,
    // so the drawer shows it, and saving once more keeps ours.
    if (error.note) putFirst(error.note)
    throw error
  }
}

async function deleteNote(id) {
  try {
    await api.remove(id)
  } catch (error) {
    if (error.status !== 404) throw error // 404: already deleted in another tab, which is fine
  }
  takeOut(id)
}

export function useNotes() {
  return { notes, status, loadNotes, saveNote, deleteNote, takeOut }
}
