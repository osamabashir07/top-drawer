import { ref } from 'vue'

// The question ConfirmDialog.vue is showing, or null when it is closed.
export const question = ref(null)

// Usage: if (await confirm({ title, text, yes, no })) { ... }
export function confirm({ title, text, yes, no }) {
  question.value?.answer(false)
  return new Promise((resolve) => {
    question.value = {
      title,
      text,
      yes,
      no,
      answer(value) {
        question.value = null
        resolve(value)
      },
    }
  })
}
