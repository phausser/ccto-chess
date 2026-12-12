<script setup lang="ts">
import { ref } from 'vue'

const trainingEnabled = ref(false)
</script>

<template>
  <main class="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
    <section
      class="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center gap-8"
    >
      <header class="max-w-2xl">
        <p
          class="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-sky-400"
        >
          CCTO Chess Trainer
        </p>
        <h1 class="text-4xl font-bold tracking-tight sm:text-6xl">
          Train your chess thinking.
        </h1>
        <p class="mt-4 text-lg leading-8 text-slate-300">
          A mobile-first chess trainer for Checks, Captures, Threats, and
          Optimize. The playable board is the next implementation step.
        </p>
      </header>

      <div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div
          class="grid aspect-square place-items-center rounded-3xl bg-slate-800 p-6 shadow-2xl"
        >
          <div
            class="grid aspect-square w-full max-w-md grid-cols-8 overflow-hidden rounded-xl border-4 border-slate-700"
          >
            <template v-for="square in 64" :key="square">
              <div
                :class="
                  (Math.floor((square - 1) / 8) + (square - 1)) % 2 === 0
                    ? 'bg-amber-100'
                    : 'bg-emerald-700'
                "
              />
            </template>
          </div>
        </div>

        <aside class="rounded-3xl border border-slate-800 bg-slate-900 p-6">
          <h2 class="text-xl font-semibold">Training mode</h2>
          <p class="mt-2 text-sm leading-6 text-slate-400">
            The full CCTO scan will show all available candidates for the
            current position, with each category visually distinguishable.
          </p>
          <button
            class="mt-6 min-h-12 w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-sky-400"
            type="button"
            @click="trainingEnabled = !trainingEnabled"
          >
            {{ trainingEnabled ? 'Training enabled' : 'Enable training' }}
          </button>
        </aside>
      </div>
    </section>
  </main>
</template>
