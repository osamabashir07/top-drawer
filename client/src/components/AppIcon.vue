<script setup>
defineProps({ name: String })

// From Tabler Icons by Paweł Kuna, MIT licence, https://tabler.io/icons
// The package has thousands of icons, so only the ones this app uses are copied here.
const icons = {
  plus: ['M12 5v14', 'M5 12h14'],
  search: ['M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0', 'M21 21l-6 -6'],
  download: ['M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2', 'M7 11l5 5l5 -5', 'M12 4v12'],
  back: ['M5 12h14', 'M5 12l6 6', 'M5 12l6 -6'],
  bin: [
    'M4 7h16',
    'M10 11v6',
    'M14 11v6',
    'M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12',
    'M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3',
  ],
}
</script>

<template>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="line in icons[name]" :key="line" :d="line" />
  </svg>
</template>
