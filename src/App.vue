<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'
import { BORDER_TYPE, Chessboard, COLOR, INPUT_EVENT_TYPE } from 'cm-chessboard'
import {
  Markers,
  MARKER_TYPE,
} from 'cm-chessboard/src/extensions/markers/Markers.js'
import {
  PromotionDialog,
  PROMOTION_DIALOG_RESULT_TYPE,
} from 'cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js'
import 'cm-chessboard/assets/chessboard.css'
import standardPiecesUrl from 'cm-chessboard/assets/pieces/standard.svg?url'
import markersUrl from 'cm-chessboard/assets/extensions/markers/markers.svg?url'

const boardElement = ref<HTMLElement | null>(null)
const game = new Chess()
const fen = ref(game.fen())
const orientation = ref<'w' | 'b'>('w')
const moves = ref<Move[]>([])
const status = ref('Your move')
let board: Chessboard | null = null

function updatePosition() {
  fen.value = game.fen()
  moves.value = game.history({ verbose: true })
  status.value = game.isGameOver()
    ? game.isCheckmate()
      ? `${game.turn() === 'w' ? 'Black' : 'White'} wins by checkmate`
      : 'Game over'
    : game.inCheck()
      ? `${game.turn() === 'w' ? 'White' : 'Black'} is in check`
      : `${game.turn() === 'w' ? 'White' : 'Black'} to move`
}

function handleMoveInput(event: {
  type: string
  squareFrom?: string
  squareTo?: string
  moveInputCallbackResult?: boolean
  legalMove?: boolean
  chessboard: Chessboard
}) {
  if (event.type === INPUT_EVENT_TYPE.movingOverSquare) return

  if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
    const legalMoves = game.moves({
      square: event.squareFrom as Square,
      verbose: true,
    })
    event.chessboard.addLegalMovesMarkers(legalMoves)
    return legalMoves.length > 0
  }

  if (event.type !== INPUT_EVENT_TYPE.validateMoveInput) return

  const move = game.move({
    from: event.squareFrom as Square,
    to: event.squareTo as Square,
  })

  if (move) {
    updatePosition()
    void event.chessboard.setPosition(game.fen(), true)
    return true
  }

  const promotion = game
    .moves({ square: event.squareFrom as Square, verbose: true })
    .find(
      (candidate) =>
        candidate.to === event.squareTo && candidate.promotion !== undefined,
    )

  if (!promotion) return false

  event.chessboard.showPromotionDialog(
    event.squareTo as Square,
    game.turn() === 'w' ? COLOR.white : COLOR.black,
    (result: { type: string; piece?: string }) => {
      if (result.type !== PROMOTION_DIALOG_RESULT_TYPE.pieceSelected) return
      game.move({
        from: event.squareFrom as Square,
        to: event.squareTo as Square,
        promotion: result.piece?.charAt(1),
      })
      updatePosition()
      void event.chessboard.setPosition(game.fen(), true)
    },
  )
  return true
}

function resetGame() {
  game.reset()
  orientation.value = 'w'
  updatePosition()
  board?.disableMoveInput()
  void board?.setOrientation(COLOR.white, true)
  void board?.setPosition(game.fen(), true)
  board?.enableMoveInput(handleMoveInput, COLOR.white)
}

function flipBoard() {
  orientation.value = orientation.value === 'w' ? 'b' : 'w'
  void board?.setOrientation(
    orientation.value === 'w' ? COLOR.white : COLOR.black,
    true,
  )
}

onMounted(() => {
  if (!boardElement.value) return

  board = new Chessboard(boardElement.value, {
    position: game.fen(),
    orientation: COLOR.white,
    assetsUrl: '',
    style: {
      borderType: BORDER_TYPE.none,
      pieces: { file: standardPiecesUrl },
      animationDuration: 220,
    },
    extensions: [
      {
        class: Markers,
        props: { sprite: markersUrl, autoMarkers: MARKER_TYPE.frame },
      },
      { class: PromotionDialog, props: { language: 'en' } },
    ],
  })
  board.enableMoveInput(handleMoveInput, COLOR.white)
})

onBeforeUnmount(() => {
  board?.destroy()
  board = null
})
</script>

<template>
  <main class="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-8">
    <section class="mx-auto flex max-w-6xl flex-col gap-6">
      <header class="max-w-2xl">
        <p
          class="mb-2 text-sm font-semibold uppercase tracking-[0.3em] text-sky-400"
        >
          CCTO Chess Trainer
        </p>
        <h1 class="text-3xl font-bold tracking-tight sm:text-5xl">
          Train your chess thinking
        </h1>
        <p class="mt-3 text-base leading-7 text-slate-300">
          Scan Checks, Captures, Threats, and Optimize before you move.
        </p>
      </header>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,42rem)_18rem]">
        <div class="rounded-3xl bg-slate-800 p-3 shadow-2xl sm:p-5">
          <div ref="boardElement" class="chessboard w-full" />
        </div>

        <aside class="rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <p
                class="text-sm font-semibold uppercase tracking-wider text-sky-400"
              >
                Local game
              </p>
              <h2 class="mt-1 text-xl font-semibold">{{ status }}</h2>
            </div>
            <span
              class="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300"
            >
              {{ orientation === 'w' ? 'White' : 'Black' }} side
            </span>
          </div>

          <div class="mt-5 grid grid-cols-2 gap-3">
            <button
              class="min-h-12 rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-sky-400"
              type="button"
              @click="resetGame"
            >
              New game
            </button>
            <button
              class="min-h-12 rounded-xl border border-slate-700 px-4 py-3 font-semibold transition hover:bg-slate-800"
              type="button"
              @click="flipBoard"
            >
              Flip board
            </button>
          </div>

          <div class="mt-6 border-t border-slate-800 pt-5">
            <h3 class="font-semibold">Moves</h3>
            <ol
              class="mt-3 max-h-52 space-y-2 overflow-auto text-sm text-slate-300"
            >
              <li v-if="moves.length === 0" class="text-slate-500">
                No moves yet
              </li>
              <li
                v-for="(move, index) in moves"
                :key="`${move.from}-${move.to}-${index}`"
              >
                <span class="mr-2 text-slate-500"
                  >{{ Math.floor(index / 2) + 1
                  }}{{ index % 2 ? '...' : '.' }}</span
                >
                {{ move.san }}
              </li>
            </ol>
          </div>

          <p class="mt-6 text-sm leading-6 text-slate-400">
            Select a piece to see legal moves, then tap a destination. Promotion
            uses a touch-friendly dialog.
          </p>
        </aside>
      </div>
    </section>
  </main>
</template>
