<script setup>
import { useNotes } from '../useNotes.js'

const { notes, status } = useNotes()
</script>

<template>
  <div class="blank">
    <p v-if="status === 'ready' && !notes.length">Your first note will open here.</p>
  </div>
</template>

<style scoped>
.blank {
  display: none;
}

@media (min-width: 900px) {
  .blank {
    display: grid;
    place-items: center;
    height: 100%;
    max-width: 880px;
    margin-inline: auto;
    border: 2px dashed var(--line);
    border-bottom: 0;
    border-radius: var(--radius) var(--radius) 0 0;
    color: var(--ink-soft);
  }
}
</style>
