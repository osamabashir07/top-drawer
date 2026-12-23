const TOO_BIG = 100_000 // bytes, more than the longest note
const decoder = new TextDecoder('utf-8', { fatal: true }) // fatal: stop when it isn't text

// Turns "Packing list.txt" into a note called "Packing list".
export async function readTextFile(file) {
  if (file.size > TOO_BIG) throw new Error('This file is too big for a note.')

  const bytes = await file.arrayBuffer()
  let content
  try {
    content = decoder.decode(bytes)
  } catch {
    throw new Error("This can't be read as text.")
  }

  const name = file.name.replace(/\.[^.]+$/, '') || file.name
  return { title: name.slice(0, 120), content: content.replaceAll('\r\n', '\n') }
}

// Saves a note on the user's own device, as a file with the title as its name.
export function downloadNote({ title, content }) {
  const name = title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Note' // signs that file names can't have
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }))
  link.download = `${name}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href)) // the browser has the file now
}
