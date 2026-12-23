// Every call to the server goes through here. When something fails it throws
// an error with a sentence that can be shown to the user as it is.
async function request(method, path, body) {
  let response
  try {
    response = await fetch(`/api/notes${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.")
  }

  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error ?? "The server isn't answering. Try again in a moment.")
    error.status = response.status
    error.note = data?.note // only there when somebody else changed the note first
    throw error
  }
  return data
}

export const api = {
  list: () => request('GET', ''),
  create: (note) => request('POST', '', note),
  update: (id, note) => request('PUT', `/${id}`, note),
  remove: (id) => request('DELETE', `/${id}`),
}
