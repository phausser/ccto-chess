<script setup lang="ts">
defineProps<{ name: keyof typeof paths }>()

const paths = {
  new: 'M12 7.5v9m-4.5-4.5h9M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  undo: 'm8 4-5 5 5 5M3 9h11a6 6 0 1 1 0 12h-2',
  flag: 'M5 21V4m0 1h14l-3.5 4 3.5 4H5',
  hint: 'M9 17h6m-5 4h4m-5-4v-1.6a5.5 5.5 0 1 1 6 0V17M3 10H1m22 0h-2M5.5 4.5 4 3m14.5 1.5L20 3',
  scan: 'M3 14.5 5.5 7h3l1.5 4h4l1.5-4h3l2.5 7.5M10 15h4M10 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm12 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  swap: 'M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4',
  settings:
    'm10 3-.8 2.4-2 .9-2.3-.9-2 3.5 1.7 1.6v3l-1.7 1.6 2 3.5 2.3-.9 2 .9.8 2.4h4l.8-2.4 2-.9 2.3.9 2-3.5-1.7-1.6v-3L21.1 9l-2-3.5-2.3.9-2-.9L14 3zm5 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  previous: 'm12 6-6 6 6 6m-6-6h13',
  next: 'm12 6 6 6-6 6m6-6H5',
  close: 'M7 7l10 10M17 7 7 17',
} as const
</script>

<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
