import { ref } from 'vue'

// One clock for the whole page. Because it is a ref, every "5 minutes ago" on the page
// is worked out again each time it moves.
const now = ref(Date.now())
setInterval(() => (now.value = Date.now()), 30_000)

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const dayAndMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

// "just now", "5 minutes ago", "yesterday", and a plain date after a week.
export function timeAgo(isoDate) {
  const date = new Date(isoDate)
  const minutes = Math.round((date - now.value) / 60_000)
  const hours = Math.round(minutes / 60)
  const days = Math.round(hours / 24)

  if (minutes > -1) return 'just now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (hours > -24) return relative.format(hours, 'hour')
  if (days > -7) return relative.format(days, 'day')
  return dayAndMonth.format(date)
}
