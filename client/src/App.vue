<script setup>
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isWide } from './browser.js'
import ConfirmDialog from './components/ConfirmDialog.vue'
import FileDrawer from './components/FileDrawer.vue'
import { useNotes } from './useNotes.js'

const route = useRoute()
const router = useRouter()
const { notes, status, loadNotes } = useNotes()

onMounted(loadNotes)

// A wide screen has room for both sides, so it opens the latest note by itself.
watch([() => route.name, status, isWide], () => {
  if (route.name === 'home' && isWide.value && status.value === 'ready' && notes.value.length) {
    const [latest] = notes.value
    router.replace({ name: 'note', params: { id: latest.id } })
  }
})
</script>

<template>
  <!-- On a phone an open note covers the drawer, so the drawer can't be used until it closes. -->
  <FileDrawer :inert="!isWide && route.name !== 'home'" />

  <main>
    <RouterView v-slot="{ Component }">
      <Transition name="sheet">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>

  <ConfirmDialog />
</template>

<style>
#app {
  height: 100dvh;
}

main {
  position: relative;
}

@media (min-width: 900px) {
  #app {
    display: grid;
    grid-template-columns: clamp(400px, 34vw, 500px) 1fr;
  }

  main {
    min-width: 0;
    padding: 28px 32px 0 12px;
  }

  .sheet-leave-active {
    display: none;
  }
}

/* On a phone the note slides over the drawer from below, and back down again. */
@media (max-width: 899px) {
  .sheet-enter-active {
    transition: transform 320ms var(--ease);
  }

  .sheet-leave-active {
    transition: transform 220ms ease-in;
  }

  .sheet-enter-from,
  .sheet-leave-to {
    transform: translateY(100%);
  }
}
</style>
