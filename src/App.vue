<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'
import { BORDER_TYPE, Chessboard, COLOR, INPUT_EVENT_TYPE } from 'cm-chessboard'
import {
  Markers,
  MARKER_TYPE,
} from 'cm-chessboard/src/extensions/markers/Markers.js'
import { Arrows } from 'cm-chessboard/src/extensions/arrows/Arrows.js'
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
import 'cm-chessboard/assets/extensions/arrows/arrows.css'
import standardPiecesUrl from 'cm-chessboard/assets/pieces/standard.svg?url'
import markersUrl from './assets/ccto-markers.svg?url'
import arrowsUrl from 'cm-chessboard/assets/extensions/arrows/arrows.svg?url'

const boardElement = ref<HTMLElement | null>(null)
const game = new Chess()
const fen = ref(game.fen())
const orientation = ref<'w' | 'b'>('w')
const humanColor = ref<'w' | 'b'>('w')
const elo = ref(1400)
const status = ref('Your move')
const gameOver = ref(false)
const gameResult = ref('')
const engineState = ref<'idle' | 'thinking' | 'error'>('idle')
const engineError = ref('')
const evaluation = ref<EngineEvaluation | null>(null)
const isEngineThinking = ref(false)
const menuOpen = ref(false)
const resigned = ref(false)
const engine = new StockfishEngine()
let board: Chessboard | null = null
type CctoMode = 'off' | 'hints' | 'training'
type CctoTag = 'checks' | 'captures' | 'threats' | 'optimizations'
type CctType = CctoTag
type MarkerStyle = 'circles' | 'arrows'
type MoveEntry = {
  move: Move
  ccto?: CctoTag
}
type UndoSnapshot = {
  fen: string
  moves: MoveEntry[]
  orientation: 'w' | 'b'
}
type PersistedState = {
  fen: string
  moves: MoveEntry[]
  orientation: 'w' | 'b'
  humanColor: 'w' | 'b'
  elo: number
  cctoMode: CctoMode
  markerStyle: MarkerStyle
  resigned: boolean
  undoStack: UndoSnapshot[]
}

const STORAGE_KEY = 'ccto-chess-state'
const moves = ref<MoveEntry[]>([])
const activeCct = ref<Set<CctType>>(new Set())
const cctoMode = ref<CctoMode>('hints')
const markerStyle = ref<MarkerStyle>('circles')
const undoStack = ref<UndoSnapshot[]>([])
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

const markerTypes = {
  checks: {
    class: 'marker-dot-ccto-checks',
    slice: 'markerDotBottomRight',
    position: 'above',
  },
  captures: {
    class: 'marker-dot-ccto-captures',
    slice: 'markerDotBottomRight',
    position: 'above',
  },
  threats: {
    class: 'marker-dot-ccto-threats',
    slice: 'markerDotBottomRight',
    position: 'above',
  },
  optimizations: {
    class: 'marker-dot-ccto-optimizations',
    slice: 'markerDotBottomRight',
    position: 'above',
  },
} as const
const arrowTypes = {
  checks: { class: 'arrow-ccto-checks' },
  captures: { class: 'arrow-ccto-captures' },
  threats: { class: 'arrow-ccto-threats' },
  optimizations: { class: 'arrow-ccto-optimizations' },
} as const

const cctOptions = {
  checks: {
    shortLabel: 'C',
    label: 'Checks',
  },
  captures: {
    shortLabel: 'C',
    label: 'Captures',
  },
  threats: {
    shortLabel: 'T',
    label: 'Threats',
  },
  optimizations: {
    shortLabel: 'O',
    label: 'Optimize',
  },
} as const

function moveKey(move: Pick<Move, 'from' | 'to'>) {
  return `${move.from}-${move.to}`
}

function movesForCctOnPosition(position: Chess, type: CctoTag) {
  return type === 'checks'
    ? getChecks(position)
    : type === 'captures'
      ? getCaptures(position)
      : type === 'threats'
        ? getThreats(position).map(({ move }) => move)
        : getOptimizations(position).map(({ move }) => move)
}

function classifyMove(position: Chess, move: Move): CctoTag | undefined {
  for (const category of [
    'checks',
    'captures',
    'threats',
    'optimizations',
  ] as const) {
    if (
      movesForCctOnPosition(position, category).some(
        (candidate) => moveKey(candidate) === moveKey(move),
      )
    ) {
      return category
    }
  }
  return undefined
}

function createSnapshot(): UndoSnapshot {
  return {
    fen: game.fen(),
    moves: moves.value.map((entry) => ({
      move: { ...entry.move },
      ccto: entry.ccto,
    })),
    orientation: orientation.value,
  }
}

function persistState() {
  if (typeof window === 'undefined') return

  const state: PersistedState = {
    fen: game.fen(),
    moves: moves.value,
    orientation: orientation.value,
    humanColor: humanColor.value,
    elo: elo.value,
    cctoMode: cctoMode.value,
    markerStyle: markerStyle.value,
    resigned: resigned.value,
    undoStack: undoStack.value,
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    console.error('Could not save the game state.', error)
  }
}

function restoreSavedState() {
  if (typeof window === 'undefined') return

  let rawState: string | null
  try {
    rawState = window.localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('Could not read the saved game state.', error)
    return
  }
  if (!rawState) return

  try {
    const saved = JSON.parse(rawState) as Partial<PersistedState>
    if (typeof saved.fen !== 'string') throw new Error('Invalid saved FEN.')

    game.load(saved.fen)
    if (Array.isArray(saved.moves)) {
      moves.value = saved.moves.map((entry) =>
        'move' in entry ? entry : { move: entry as unknown as Move },
      )
    }
    if (saved.orientation === 'w' || saved.orientation === 'b') {
      orientation.value = saved.orientation
    }
    if (saved.humanColor === 'w' || saved.humanColor === 'b') {
      humanColor.value = saved.humanColor
    }
    if (typeof saved.elo === 'number') elo.value = saved.elo
    if (
      saved.cctoMode === 'off' ||
      saved.cctoMode === 'hints' ||
      saved.cctoMode === 'training'
    ) {
      cctoMode.value = saved.cctoMode
    }
    if (saved.markerStyle === 'circles' || saved.markerStyle === 'arrows') {
      markerStyle.value = saved.markerStyle
    }
    resigned.value = saved.resigned === true
    if (Array.isArray(saved.undoStack)) undoStack.value = saved.undoStack
  } catch (error) {
    console.error('Could not restore the saved game state.', error)
    window.localStorage.removeItem(STORAGE_KEY)
  }
}

function clearCctMarkers() {
  board?.removeMarkers()
  board?.removeArrows()
}

function movesForCct(type: CctType) {
  return movesForCctOnPosition(game, type)
}

function redrawActiveCct() {
  if (!board || cctoMode.value === 'off') return
  clearCctMarkers()
  for (const candidateType of activeCct.value) {
    for (const move of movesForCct(candidateType)) {
      if (markerStyle.value === 'circles') {
        board.addMarker(markerTypes[candidateType], move.to)
      } else {
        board.addArrow(arrowTypes[candidateType], move.from, move.to)
      }
    }
  }
}

function showCct(type: CctType) {
  const nextActive = new Set(activeCct.value)
  if (nextActive.has(type)) {
    nextActive.delete(type)
  } else {
    nextActive.add(type)
  }
  activeCct.value = nextActive
  redrawActiveCct()
}

function clearCct() {
  activeCct.value = new Set()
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
  persistState()
}

function setMarkerStyle(style: MarkerStyle) {
  markerStyle.value = style
  redrawActiveCct()
  persistState()
}

function cctButtonClass(type: CctoTag) {
  const active = activeCct.value.has(type)
  if (type === 'checks') {
    return active
      ? 'border-red-400 bg-red-500 text-white'
      : 'border-red-500/70 text-red-300 hover:bg-red-950/40'
  }
  if (type === 'captures') {
    return active
      ? 'border-orange-300 bg-orange-500 text-white'
      : 'border-orange-500/70 text-orange-300 hover:bg-orange-950/40'
  }
  if (type === 'threats') {
    return active
      ? 'border-yellow-200 bg-yellow-400 text-slate-950'
      : 'border-yellow-400/70 text-yellow-200 hover:bg-yellow-950/40'
  }
  if (type === 'optimizations') {
    return active
      ? 'border-green-300 bg-green-500 text-white'
      : 'border-green-500/70 text-green-300 hover:bg-green-950/40'
  }
  return active
    ? 'border-white bg-white text-slate-950'
    : 'border-slate-300/70 text-slate-100 hover:bg-slate-700'
}

function isFinished() {
  return resigned.value || game.isGameOver()
}

function updatePosition(preserveMoves = false, moveTag?: CctoTag) {
  fen.value = game.fen()
  if (!preserveMoves) {
    const history = game.history({ verbose: true })
    moves.value = history.map((move, index) => ({
      move,
      ccto: index === history.length - 1 ? moveTag : moves.value[index]?.ccto,
    }))
  }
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
  persistState()
  if (activeCct.value.size > 0) redrawActiveCct()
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

function finishHumanMove(moveTag?: CctoTag) {
  updatePosition(false, moveTag)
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

  const snapshot = createSnapshot()
  const candidate = game
    .moves({ verbose: true })
    .find(
      (legalMove) =>
        legalMove.from === event.squareFrom && legalMove.to === event.squareTo,
    )
  if (!candidate) return false
  const moveTag = classifyMove(game, candidate)

  if (candidate.promotion !== undefined) {
    event.chessboard.showPromotionDialog(
      event.squareTo as Square,
      game.turn() === 'w' ? COLOR.white : COLOR.black,
      (result: { type: string; piece?: string }) => {
        if (result.type !== PROMOTION_DIALOG_RESULT_TYPE.pieceSelected) return
        if (!result.piece) return
        undoStack.value.push(snapshot)
        game.move({
          from: event.squareFrom as Square,
          to: event.squareTo as Square,
          promotion: result.piece.charAt(1),
        })
        finishHumanMove(moveTag)
      },
    )
    return true
  }

  game.move({
    from: event.squareFrom as Square,
    to: event.squareTo as Square,
  })
  undoStack.value.push(snapshot)
  finishHumanMove(moveTag)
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
    if (
      undoStack.value.length === 0 ||
      undoStack.value.at(-1)?.fen === game.fen()
    ) {
      undoStack.value.push(createSnapshot())
      persistState()
    }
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
  undoStack.value = []
  game.reset()
  activeCct.value = new Set()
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
  persistState()
}

function undoGame() {
  if (isEngineThinking.value || undoStack.value.length === 0) return

  engine.stop()
  isEngineThinking.value = false
  engineState.value = 'idle'
  engineError.value = ''
  evaluation.value = null
  resigned.value = false

  const snapshot = undoStack.value.pop()
  if (!snapshot) return

  game.load(snapshot.fen)
  moves.value = snapshot.moves
  orientation.value = snapshot.orientation
  activeCct.value = new Set()
  clearCctMarkers()
  updatePosition(true)
  void board?.setOrientation(
    orientation.value === 'w' ? COLOR.white : COLOR.black,
    true,
  )
  void board?.setPosition(game.fen(), true)
  syncMoveInput()
  persistState()
  if (!isFinished() && game.turn() !== humanColor.value) {
    void requestEngineMove()
  }
}

onMounted(() => {
  if (!boardElement.value) return

  restoreSavedState()
  board = new Chessboard(boardElement.value, {
    position: game.fen(),
    orientation: orientation.value === 'w' ? COLOR.white : COLOR.black,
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
      { class: Arrows, props: { sprite: arrowsUrl } },
      { class: PromotionDialog, props: { language: 'en' } },
    ],
  })
  updatePosition(true)
  syncMoveInput()
  if (!isFinished() && game.turn() !== humanColor.value) {
    void requestEngineMove()
  }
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
      <div class="grid items-start gap-6">
        <div class="rounded-3xl bg-slate-800 p-3 shadow-2xl sm:p-5">
          <div class="mb-3 flex justify-end">
            <button
              class="flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold transition hover:bg-slate-700"
              type="button"
              aria-label="Open menu"
              :aria-expanded="menuOpen"
              @click="menuOpen = true"
            >
              <span class="grid gap-1" aria-hidden="true">
                <span class="block h-0.5 w-5 bg-slate-200" />
                <span class="block h-0.5 w-5 bg-slate-200" />
                <span class="block h-0.5 w-5 bg-slate-200" />
              </span>
            </button>
          </div>
          <div
            class="mb-3 flex items-center gap-3 text-xs font-semibold text-slate-300"
            data-testid="evaluation-bar"
            role="progressbar"
            aria-label="Position evaluation"
            :aria-valuenow="evaluationPercent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="h-2 flex-1 overflow-hidden rounded-full bg-black"
              data-testid="evaluation-track"
            >
              <div
                class="h-full rounded-full bg-white transition-[width] duration-300"
                data-testid="evaluation-fill"
                :style="{ width: `${evaluationPercent}%` }"
              />
            </div>
            <span class="w-10 text-right text-slate-200">{{
              evaluationLabel
            }}</span>
          </div>
          <div
            class="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-4"
            data-testid="desktop-game-layout"
          >
            <div class="min-w-0">
              <div
                ref="boardElement"
                class="chessboard w-full"
                data-testid="chessboard"
              />
              <div
                class="mt-3 grid grid-cols-4 gap-2"
                data-testid="ccto-toolbar"
              >
                <button
                  v-for="(option, type) in cctOptions"
                  :key="type"
                  class="min-h-11 rounded-xl border px-1 py-2 text-xs font-bold leading-tight transition disabled:cursor-not-allowed disabled:opacity-40"
                  :class="cctButtonClass(type)"
                  type="button"
                  :aria-label="`${option.label} candidates`"
                  :aria-pressed="activeCct.has(type)"
                  :disabled="cctoMode === 'off' || gameOver"
                  @click="showCct(type)"
                >
                  {{ option.shortLabel }}
                </button>
              </div>
            </div>
            <section
              class="mt-4 border-t border-slate-700/80 pt-4 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0"
              data-testid="game-info"
              aria-label="Game information"
            >
              <div class="flex items-center justify-between gap-3 lg:block">
                <p class="text-sm font-semibold text-slate-200">{{ status }}</p>
                <span
                  v-if="gameOver"
                  class="rounded-full bg-emerald-400/15 px-2 py-1 text-xs font-semibold text-emerald-300"
                  data-testid="game-result"
                  role="status"
                >
                  {{ gameResult }}
                </span>
              </div>
              <ol
                class="mt-3 max-h-40 space-y-1 overflow-auto text-sm text-slate-300"
                data-testid="move-list"
              >
                <li v-if="moves.length === 0" class="text-slate-500">
                  No moves yet
                </li>
                <li
                  v-for="(move, index) in moves"
                  :key="`${move.move.from}-${move.move.to}-${index}`"
                >
                  <span class="mr-2 text-slate-500"
                    >{{ Math.floor(index / 2) + 1
                    }}{{ index % 2 ? '...' : '.' }}</span
                  >
                  <span>{{ move.move.san }}</span>
                  <span
                    v-if="move.ccto"
                    class="ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950"
                    :class="
                      move.ccto === 'checks'
                        ? 'bg-red-400'
                        : move.ccto === 'captures'
                          ? 'bg-orange-400'
                          : move.ccto === 'threats'
                            ? 'bg-yellow-300'
                            : 'bg-green-400'
                    "
                    data-testid="move-ccto-tag"
                    :title="cctOptions[move.ccto].label"
                  >
                    {{ cctOptions[move.ccto].label }}
                  </span>
                </li>
              </ol>
            </section>
          </div>
        </div>

        <button
          v-if="menuOpen"
          class="fixed inset-0 z-30 bg-black/50"
          type="button"
          aria-label="Close menu"
          @click="menuOpen = false"
        />
        <aside
          class="fixed inset-x-0 bottom-0 z-40 max-h-[92vh] overflow-y-auto rounded-b-none rounded-t-3xl border border-slate-800 bg-slate-900 p-4 shadow-2xl transition-transform sm:p-5 md:inset-y-0 md:left-auto md:right-0 md:bottom-auto md:h-full md:max-h-screen md:w-80 md:translate-y-0 md:rounded-l-3xl md:rounded-r-none"
          :class="
            menuOpen
              ? 'translate-y-0 md:translate-x-0'
              : 'pointer-events-none translate-y-full md:translate-x-full'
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
              class="min-h-11 rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold"
              type="button"
              aria-label="Close menu"
              @click="menuOpen = false"
            >
              Close
            </button>
          </div>

          <div
            v-if="gameOver"
            class="mt-5 rounded-2xl border border-emerald-800 bg-emerald-950/40 p-4"
          >
            <p
              class="text-sm font-semibold uppercase tracking-wider text-emerald-300"
            >
              Game finished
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
            <button
              class="min-h-12 rounded-xl border border-slate-700 px-4 py-3 font-semibold transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              :disabled="isEngineThinking || undoStack.length === 0"
              @click="undoGame"
            >
              Undo
            </button>
            <button
              v-if="!gameOver"
              class="min-h-12 rounded-xl border border-red-900 px-4 py-3 font-semibold text-red-200 transition hover:bg-red-950/60 disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              :disabled="isEngineThinking"
              @click="resignGame"
            >
              Resign
            </button>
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
            <label class="mt-4 grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">Candidate display</span>
              <select
                :value="markerStyle"
                aria-label="Candidate display"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                @change="
                  setMarkerStyle(
                    ($event.target as HTMLSelectElement).value as MarkerStyle,
                  )
                "
              >
                <option value="circles">Small circles</option>
                <option value="arrows">Move arrows</option>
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
                @change="persistState"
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
        </aside>
      </div>
    </section>
  </main>
</template>
