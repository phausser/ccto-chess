<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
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
import { StockfishEngine } from './lib/stockfish'
import type { EngineEvaluation } from './lib/stockfish'
import {
  getCaptures,
  getChecks,
  getOptimizations,
  getThreats,
} from './lib/game'
import 'cm-chessboard/assets/chessboard.css'
import 'cm-chessboard/assets/extensions/markers/markers.css'
import standardPiecesUrl from 'cm-chessboard/assets/pieces/standard.svg?url'
import markersUrl from 'cm-chessboard/assets/extensions/markers/markers.svg?url'

const boardElement = ref<HTMLElement | null>(null)
const game = new Chess()
const fen = ref(game.fen())
const orientation = ref<'w' | 'b'>('w')
const humanColor = ref<'w' | 'b'>('w')
const elo = ref(1400)
const moves = ref<Move[]>([])
const status = ref('Your move')
const gameOver = ref(false)
const gameResult = ref('')
const engineState = ref<'idle' | 'thinking' | 'error'>('idle')
const engineError = ref('')
const evaluation = ref<EngineEvaluation | null>(null)
const isEngineThinking = ref(false)
const controlsOpen = ref(false)
const resigned = ref(false)
const engine = new StockfishEngine()
let board: Chessboard | null = null
const activeCct = ref<
  'checks' | 'captures' | 'threats' | 'optimizations' | null
>(null)
type CctoMode = 'off' | 'hints' | 'training'
const cctoMode = ref<CctoMode>('hints')
const trainingChecklist = ref({
  checks: false,
  captures: false,
  threats: false,
  optimizations: false,
})
const trainingComplete = computed(() =>
  Object.values(trainingChecklist.value).every(Boolean),
)
const evaluationLabel = computed(() => {
  if (!evaluation.value) return '—'
  if (evaluation.value.mate !== undefined) {
    return `${evaluation.value.mate > 0 ? '+' : '-'}#${Math.abs(
      evaluation.value.mate,
    )}`
  }

  const pawns = (evaluation.value.centipawns ?? 0) / 100
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`
})
const evaluationPercent = computed(() => {
  const centipawns = evaluation.value?.centipawns ?? 0
  return Math.max(5, Math.min(95, 50 + centipawns / 10))
})

const cctOptions = {
  checks: {
    label: 'Checks',
    marker: MARKER_TYPE.frameDanger,
  },
  captures: {
    label: 'Captures',
    marker: MARKER_TYPE.circleDangerFilled,
  },
  threats: {
    label: 'Threats',
    marker: MARKER_TYPE.circleWarning,
  },
  optimizations: {
    label: 'Optimize',
    marker: MARKER_TYPE.frame,
  },
} as const

function clearCctMarkers() {
  board?.removeMarkers()
}

function showCct(type: keyof typeof cctOptions) {
  if (!board || cctoMode.value === 'off') return

  if (activeCct.value === type) {
    activeCct.value = null
    clearCctMarkers()
    return
  }

  activeCct.value = type
  clearCctMarkers()
  const option = cctOptions[type]
  const moves =
    type === 'checks'
      ? getChecks(game)
      : type === 'captures'
        ? getCaptures(game)
        : type === 'threats'
          ? getThreats(game).map(({ move }) => move)
          : getOptimizations(game).map(({ move }) => move)

  for (const move of moves) {
    board.addMarker(option.marker, move.to)
  }
}

function clearCct() {
  activeCct.value = null
  clearCctMarkers()
}

function resetTrainingChecklist() {
  trainingChecklist.value = {
    checks: false,
    captures: false,
    threats: false,
    optimizations: false,
  }
}

function setCctoMode(mode: CctoMode) {
  cctoMode.value = mode
  clearCct()
  resetTrainingChecklist()
}

function isFinished() {
  return resigned.value || game.isGameOver()
}

function updatePosition() {
  fen.value = game.fen()
  moves.value = game.history({ verbose: true })
  resetTrainingChecklist()
  gameOver.value = isFinished()
  gameResult.value = resigned.value
    ? 'Engine wins by resignation'
    : game.isCheckmate()
      ? `${game.turn() === 'w' ? 'Black' : 'White'} wins by checkmate`
      : game.isStalemate()
        ? 'Draw by stalemate'
        : game.isInsufficientMaterial()
          ? 'Draw by insufficient material'
          : game.isThreefoldRepetition()
            ? 'Draw by repetition'
            : game.isDrawByFiftyMoves()
              ? 'Draw by the fifty-move rule'
              : ''
  status.value = gameOver.value
    ? gameResult.value
    : game.inCheck()
      ? `${game.turn() === 'w' ? 'White' : 'Black'} is in check`
      : `${game.turn() === 'w' ? 'White' : 'Black'} to move`
  if (activeCct.value) showCct(activeCct.value)
}

function syncMoveInput() {
  board?.disableMoveInput()
  if (
    !isFinished() &&
    game.turn() === humanColor.value &&
    !isEngineThinking.value
  ) {
    board?.enableMoveInput(
      handleMoveInput,
      humanColor.value === 'w' ? COLOR.white : COLOR.black,
    )
  }
}

function finishHumanMove() {
  updatePosition()
  void board?.setPosition(game.fen(), true)
  syncMoveInput()

  if (!isFinished() && game.turn() !== humanColor.value) {
    void requestEngineMove()
  }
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
  if (event.type !== INPUT_EVENT_TYPE.moveInputFinished) {
    event.chessboard.removeLegalMovesMarkers()
  }

  if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
    if (game.turn() !== humanColor.value || isEngineThinking.value) return false
    const legalMoves = game.moves({
      square: event.squareFrom as Square,
      verbose: true,
    })
    event.chessboard.addLegalMovesMarkers(legalMoves)
    return legalMoves.length > 0
  }

  if (event.type !== INPUT_EVENT_TYPE.validateMoveInput) return

  if (cctoMode.value === 'training' && !trainingComplete.value) {
    status.value = 'Complete the CCT scan before moving'
    return false
  }

  const move = game.move({
    from: event.squareFrom as Square,
    to: event.squareTo as Square,
  })

  if (move) {
    finishHumanMove()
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
      if (!result.piece) return
      game.move({
        from: event.squareFrom as Square,
        to: event.squareTo as Square,
        promotion: result.piece.charAt(1),
      })
      finishHumanMove()
    },
  )
  return true
}

async function requestEngineMove() {
  if (
    isFinished() ||
    game.turn() === humanColor.value ||
    isEngineThinking.value
  ) {
    return
  }

  isEngineThinking.value = true
  engineState.value = 'thinking'
  engineError.value = ''
  evaluation.value = null
  status.value = 'Engine is thinking…'
  syncMoveInput()

  try {
    const sideToMove = game.turn()
    const bestMove = await engine.getBestMove(
      game.fen(),
      elo.value,
      500,
      (score) => {
        const perspective = sideToMove === 'w' ? 1 : -1
        evaluation.value =
          score.centipawns !== undefined
            ? { centipawns: score.centipawns * perspective }
            : { mate: (score.mate ?? 0) * perspective }
      },
    )
    if (game.turn() === humanColor.value) return

    const from = bestMove.slice(0, 2) as Square
    const to = bestMove.slice(2, 4) as Square
    const promotion = bestMove.slice(4, 5) || undefined
    game.move({ from, to, promotion })
    updatePosition()
    await board?.setPosition(game.fen(), true)
    engineState.value = 'idle'
  } catch (error) {
    engineState.value = 'error'
    engineError.value = error instanceof Error ? error.message : 'Engine error'
    status.value = 'Engine unavailable'
  } finally {
    if (engineState.value === 'thinking') engineState.value = 'idle'
    isEngineThinking.value = false
    syncMoveInput()
  }
}

function resetGame() {
  engine.stop()
  isEngineThinking.value = false
  engineState.value = 'idle'
  engineError.value = ''
  evaluation.value = null
  resigned.value = false
  game.reset()
  activeCct.value = null
  clearCctMarkers()
  orientation.value = humanColor.value
  updatePosition()
  void board?.setOrientation(
    humanColor.value === 'w' ? COLOR.white : COLOR.black,
    true,
  )
  void board?.setPosition(game.fen(), true)
  syncMoveInput()
  if (humanColor.value === 'b') void requestEngineMove()
}

function resignGame() {
  if (isFinished() || isEngineThinking.value) return

  resigned.value = true
  clearCct()
  updatePosition()
  syncMoveInput()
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
  updatePosition()
  syncMoveInput()
})

onBeforeUnmount(() => {
  engine.stop()
  board?.destroy()
  board = null
})
</script>

<template>
  <main class="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-8">
    <section class="mx-auto flex max-w-6xl flex-col gap-6">
      <div class="grid items-start gap-6 md:grid-cols-[minmax(0,42rem)_18rem]">
        <div class="rounded-3xl bg-slate-800 p-3 shadow-2xl sm:p-5">
          <div
            class="mb-3 flex items-center gap-3 text-xs font-semibold text-slate-300"
            data-testid="evaluation-bar"
            role="progressbar"
            aria-label="Position evaluation"
            :aria-valuenow="evaluationPercent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span class="shrink-0 uppercase tracking-wider text-slate-400">
              Eval
            </span>
            <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-950">
              <div
                class="h-full rounded-full bg-sky-400 transition-[width] duration-300"
                :style="{ width: `${evaluationPercent}%` }"
              />
            </div>
            <span class="w-10 text-right text-slate-200">{{
              evaluationLabel
            }}</span>
          </div>
          <div
            ref="boardElement"
            class="chessboard w-full"
            data-testid="chessboard"
          />
        </div>

        <aside
          class="fixed inset-x-0 bottom-0 z-30 max-h-[92vh] overflow-y-auto rounded-b-none rounded-t-3xl border border-slate-800 bg-slate-900 p-4 shadow-2xl transition-transform sm:p-5 md:static md:max-h-none md:translate-y-0 md:overflow-visible md:rounded-3xl md:shadow-none"
          :class="
            controlsOpen ? 'translate-y-0' : 'translate-y-[calc(100%-4.75rem)]'
          "
          data-testid="controls-panel"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2 class="mt-1 text-xl font-semibold">{{ status }}</h2>
            </div>
            <span
              class="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300"
            >
              {{ orientation === 'w' ? 'White' : 'Black' }} side
            </span>
            <button
              class="min-h-11 rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold md:hidden"
              type="button"
              :aria-expanded="controlsOpen"
              @click="controlsOpen = !controlsOpen"
            >
              {{ controlsOpen ? 'Close' : 'Open' }}
            </button>
          </div>

          <div
            v-if="gameOver"
            class="mt-5 rounded-2xl border border-emerald-800 bg-emerald-950/40 p-4"
            data-testid="game-result"
            role="status"
          >
            <p
              class="text-sm font-semibold uppercase tracking-wider text-emerald-300"
            >
              Game finished
            </p>
            <p class="mt-1 text-lg font-semibold text-emerald-100">
              {{ gameResult }}
            </p>
            <button
              class="mt-4 min-h-12 w-full rounded-xl bg-emerald-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300"
              type="button"
              @click="resetGame"
            >
              Start new game
            </button>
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
          <button
            v-if="!gameOver"
            class="mt-3 min-h-10 w-full rounded-xl border border-red-900 px-4 py-2 text-sm font-semibold text-red-200 transition hover:bg-red-950/60"
            type="button"
            :disabled="isEngineThinking"
            @click="resignGame"
          >
            Resign
          </button>

          <div
            v-if="cctoMode !== 'off'"
            class="mt-5 border-t border-slate-800 pt-4"
          >
            <div class="flex items-center justify-between gap-3">
              <h3 class="font-semibold">CCTO scan</h3>
              <button
                v-if="activeCct"
                class="text-sm text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline"
                type="button"
                @click="clearCct"
              >
                Clear
              </button>
            </div>
            <div class="mt-2 grid grid-cols-4 gap-2">
              <button
                v-for="(option, type) in cctOptions"
                :key="type"
                class="min-h-11 rounded-xl border px-1 py-2 text-[0.75rem] font-semibold leading-tight transition sm:px-2"
                :class="
                  activeCct === type
                    ? 'border-sky-400 bg-sky-400/15 text-sky-200'
                    : 'border-slate-700 hover:bg-slate-800'
                "
                type="button"
                :aria-pressed="activeCct === type"
                @click="showCct(type)"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <div class="mt-5 border-t border-slate-800 pt-4">
            <label class="grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">CCTO mode</span>
              <select
                :value="cctoMode"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                @change="
                  setCctoMode(
                    ($event.target as HTMLSelectElement).value as CctoMode,
                  )
                "
              >
                <option value="off">Off</option>
                <option value="hints">Hints</option>
                <option value="training">Training</option>
              </select>
            </label>
          </div>

          <div
            v-if="cctoMode === 'training'"
            class="mt-5 rounded-2xl border border-sky-900/70 bg-sky-950/30 p-4"
          >
            <div class="flex items-start justify-between gap-3">
              <h3 class="font-semibold">Before you move</h3>
              <span
                class="rounded-full bg-sky-400/15 px-2 py-1 text-xs font-semibold text-sky-200"
              >
                {{ trainingComplete ? 'Ready' : 'In progress' }}
              </span>
            </div>
            <div class="mt-3 grid gap-2 text-sm">
              <label
                v-for="item in [
                  { key: 'checks', label: 'Checks' },
                  { key: 'captures', label: 'Captures' },
                  { key: 'threats', label: 'Threats' },
                  { key: 'optimizations', label: 'Optimize' },
                ]"
                :key="item.key"
                class="flex min-h-11 items-center gap-3 rounded-xl border border-slate-800 px-3 py-2"
              >
                <input
                  v-model="trainingChecklist[item.key]"
                  class="size-4 accent-sky-400"
                  type="checkbox"
                />
                <span>{{ item.label }}</span>
              </label>
            </div>
          </div>

          <div class="mt-6 grid gap-3 border-t border-slate-800 pt-5">
            <label class="grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">Play as</span>
              <select
                v-model="humanColor"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                :disabled="isEngineThinking"
                @change="resetGame"
              >
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>
            <label class="grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">Engine Elo: {{ elo }}</span>
              <select
                v-model.number="elo"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                :disabled="isEngineThinking"
              >
                <option :value="1200">1200</option>
                <option :value="1400">1400</option>
                <option :value="1600">1600</option>
                <option :value="1800">1800</option>
                <option :value="2000">2000</option>
                <option :value="2200">2200+</option>
              </select>
            </label>
          </div>

          <p
            v-if="engineError"
            class="mt-4 rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-200"
          >
            {{ engineError }}
          </p>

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
        </aside>
      </div>
    </section>
  </main>
</template>
