<script setup>
import { ref, watch } from 'vue'
import { question } from '../confirm.js'

const dialog = ref(null)

// showModal keeps the keyboard inside the dialog and closes it with Esc.
watch(
  question,
  (asked) => (asked ? dialog.value.showModal() : dialog.value.close()),
  { flush: 'post' },
)
</script>

<template>
  <dialog
    ref="dialog"
    role="alertdialog"
    aria-labelledby="question-title"
    aria-describedby="question-text"
    @cancel.prevent="question.answer(false)"
    @click.self="question.answer(false)"
  >
    <div v-if="question" class="box">
      <h2 id="question-title">{{ question.title }}</h2>
      <p id="question-text">{{ question.text }}</p>
      <div class="answers">
        <button type="button" class="button" autofocus @click="question.answer(false)">
          {{ question.no }}
        </button>
        <button type="button" class="button danger" @click="question.answer(true)">
          {{ question.yes }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(400px, calc(100vw - 32px));
  padding: 0;
  border: 0;
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 24px 60px -16px rgb(10 35 26 / 0.45);
}

dialog[open] {
  animation: arrive 200ms var(--ease);
}

dialog::backdrop {
  background: rgb(12 33 26 / 0.45);
}

.box {
  padding: 24px;
}

h2 {
  font-size: 1.25rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

p {
  margin-top: 8px;
  color: var(--ink-soft);
}

.answers {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
</style>
