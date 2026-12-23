import { onBeforeUnmount, onMounted, ref } from 'vue'

// Listens to a window event for as long as the component is on the page.
export function useWindowEvent(name, handler) {
  onMounted(() => window.addEventListener(name, handler))
  onBeforeUnmount(() => window.removeEventListener(name, handler))
}

// True while the screen is wide enough to show the drawer and a note side by side.
// The same width is used in the CSS.
const wideScreen = window.matchMedia('(min-width: 900px)')
export const isWide = ref(wideScreen.matches)
wideScreen.addEventListener('change', () => (isWide.value = wideScreen.matches))

export const prefersLessMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
