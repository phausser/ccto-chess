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
import { buildGameReview } from './lib/review'
import type { GameReview, ReviewMoveInput } from './lib/review'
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
import customPiecesUrl from './assets/ccto-pieces.svg?url'
import chibiPiecesUrl from './assets/chibi-pieces.svg?url'

const boardElement = ref<HTMLElement | null>(null)
const boardReady = ref(false)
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
const pendingAction = ref<'new' | 'resign' | null>(null)
const reviewState = ref<'idle' | 'analyzing' | 'ready' | 'error'>('idle')
const reviewProgress = ref(0)
const reviewError = ref('')
const gameReview = ref<GameReview | null>(null)
const reviewToken = ref(0)
const resigned = ref(false)
const engine = new StockfishEngine()
let board: Chessboard | null = null
type CctoTag = 'checks' | 'captures' | 'threats' | 'optimizations'
type CctType = CctoTag
type MarkerStyle = 'circles' | 'arrows'
type BoardTheme = 'default' | 'green' | 'blue' | 'chess-club'
type PieceSet = 'standard' | 'custom' | 'chibi'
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
  markerStyle: MarkerStyle
  boardTheme: BoardTheme
  pieceSet: PieceSet
  hapticsEnabled: boolean
  resigned: boolean
  undoStack: UndoSnapshot[]
}

const STORAGE_KEY = 'ccto-chess-state'
const moves = ref<MoveEntry[]>([])
const activeCct = ref<Set<CctType>>(new Set())
const markerStyle = ref<MarkerStyle>('circles')
const boardTheme = ref<BoardTheme>('default')
const pieceSet = ref<PieceSet>('standard')
const hapticsEnabled = ref(false)
const undoStack = ref<UndoSnapshot[]>([])
const pieceSpritePreloads: Record<PieceSet, Promise<void> | null> = {
  standard: null,
  custom: null,
  chibi: null,
}
let boardGeneration = 0
const playerMoveCount = computed(
  () =>
    moves.value.filter(({ move }) => move.color === humanColor.value).length,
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
    markerStyle: markerStyle.value,
    boardTheme: boardTheme.value,
    pieceSet: pieceSet.value,
    hapticsEnabled: hapticsEnabled.value,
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
    if (saved.markerStyle === 'circles' || saved.markerStyle === 'arrows') {
      markerStyle.value = saved.markerStyle
    }
    if (
      saved.boardTheme === 'default' ||
      saved.boardTheme === 'green' ||
      saved.boardTheme === 'blue' ||
      saved.boardTheme === 'chess-club'
    ) {
      boardTheme.value = saved.boardTheme
    }
    if (
      saved.pieceSet === 'standard' ||
      saved.pieceSet === 'custom' ||
      saved.pieceSet === 'chibi'
    ) {
      pieceSet.value = saved.pieceSet
    }
    if (typeof saved.hapticsEnabled === 'boolean') {
      hapticsEnabled.value = saved.hapticsEnabled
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
  if (!board) return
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

function setMarkerStyle(style: MarkerStyle) {
  markerStyle.value = style
  redrawActiveCct()
  persistState()
}

function setPieceSet(nextPieceSet: PieceSet) {
  pieceSet.value = nextPieceSet
  persistState()
  void recreateBoard()
}

function setBoardTheme(theme: BoardTheme) {
  boardTheme.value = theme
  const boardRoot = boardElement.value?.querySelector('.cm-chessboard')
  if (boardRoot) {
    boardRoot.classList.remove('default', 'green', 'blue', 'chess-club')
    boardRoot.classList.add(theme)
  }
  persistState()
}

function triggerHapticFeedback() {
  if (hapticsEnabled.value && typeof navigator !== 'undefined') {
    navigator.vibrate?.(12)
  }
}

function exportPgn() {
  const exportGame = new Chess()
  for (const entry of moves.value) {
    exportGame.move({
      from: entry.move.from,
      to: entry.move.to,
      promotion: entry.move.promotion,
    })
  }
  const blob = new Blob([exportGame.pgn()], {
    type: 'application/x-chess-pgn',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'ccto-chess-game.pgn'
  link.click()
  URL.revokeObjectURL(url)
}

function resetReview() {
  reviewToken.value += 1
  reviewState.value = 'idle'
  reviewProgress.value = 0
  reviewError.value = ''
  gameReview.value = null
}

function evaluationInCentipawns(evaluation: EngineEvaluation | null) {
  if (!evaluation) return null
  if (evaluation.centipawns !== undefined) return evaluation.centipawns
  if (evaluation.mate !== undefined) {
    return evaluation.mate > 0 ? 10000 : -10000
  }
  return null
}

async function requestGameReview() {
  if (!gameOver.value || reviewState.value === 'analyzing') return

  const playerMoves = moves.value.filter(
    ({ move }) => move.color === humanColor.value,
  )
  const reviewRun = ++reviewToken.value
  reviewProgress.value = 0
  reviewState.value = 'analyzing'
  reviewError.value = ''
  gameReview.value = null

  try {
    const inputs: ReviewMoveInput[] = []
    for (const [index, entry] of playerMoves.entries()) {
      const before = await engine.analyzePosition(
        entry.move.before,
        elo.value,
        250,
      )
      const after = await engine.analyzePosition(
        entry.move.after,
        elo.value,
        250,
      )
      if (reviewToken.value !== reviewRun) return

      const bestScore = evaluationInCentipawns(before.evaluation)
      const resultingScore = evaluationInCentipawns(after.evaluation)
      const centipawnLoss =
        bestScore === null || resultingScore === null
          ? 0
          : Math.max(0, bestScore + resultingScore)
      inputs.push({
        move: entry.move,
        bestMove: before.bestMove,
        centipawnLoss,
      })
      reviewProgress.value = index + 1
    }

    gameReview.value = buildGameReview(inputs, humanColor.value)
    reviewState.value = 'ready'
  } catch (error) {
    if (reviewToken.value !== reviewRun) return
    reviewState.value = 'error'
    reviewError.value =
      error instanceof Error ? error.message : 'Review unavailable'
  }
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
  triggerHapticFeedback()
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
  resetReview()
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

function requestNewGame() {
  if (isFinished()) {
    resetGame()
    return
  }
  pendingAction.value = 'new'
}

function requestResign() {
  if (isFinished() || isEngineThinking.value) return
  pendingAction.value = 'resign'
}

function confirmPendingAction() {
  const action = pendingAction.value
  pendingAction.value = null
  if (action === 'new') resetGame()
  if (action === 'resign') resignGame()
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

  resetReview()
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

function createBoard() {
  if (!boardElement.value) return

  board = new Chessboard(boardElement.value, {
    position: game.fen(),
    orientation: orientation.value === 'w' ? COLOR.white : COLOR.black,
    assetsUrl: '',
    assetsCache: false,
    style: {
      cssClass: boardTheme.value,
      borderType: BORDER_TYPE.none,
      pieces: {
        file:
          pieceSet.value === 'custom'
            ? customPiecesUrl
            : pieceSet.value === 'chibi'
              ? chibiPiecesUrl
              : standardPiecesUrl,
        tileSize: pieceSet.value === 'standard' ? 40 : 100,
      },
      animationDuration: 0,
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
}

function preloadPieceSprite() {
  const spriteType = pieceSet.value
  const spriteUrl =
    spriteType === 'standard'
      ? standardPiecesUrl
      : spriteType === 'custom'
        ? customPiecesUrl
        : chibiPiecesUrl
  if (!pieceSpritePreloads[spriteType]) {
    pieceSpritePreloads[spriteType] = fetch(spriteUrl, { cache: 'force-cache' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            `Could not load ${spriteType} pieces (${response.status}).`,
          )
        }
        await response.text()
      })
      .catch((error) => {
        pieceSpritePreloads[spriteType] = null
        throw error
      })
  }
  return pieceSpritePreloads[spriteType]
}

async function recreateBoard() {
  const generation = ++boardGeneration
  boardReady.value = false
  board?.destroy()
  board = null

  try {
    await preloadPieceSprite()
  } catch (error) {
    console.error('Could not preload the piece sprite.', error)
  }

  if (generation !== boardGeneration) return
  createBoard()
  boardReady.value = true
  redrawActiveCct()
}

onMounted(() => {
  restoreSavedState()
  void recreateBoard().then(() => {
    if (!isFinished() && game.turn() !== humanColor.value) {
      void requestEngineMove()
    }
  })
})

onBeforeUnmount(() => {
  resetReview()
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
          <div
            class="mb-3 flex items-center justify-between gap-3"
            data-testid="top-actions"
          >
            <div class="flex items-center gap-2">
              <button
                class="min-h-11 rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
                type="button"
                @click="requestNewGame"
              >
                New
              </button>
              <button
                class="min-h-11 rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
                :disabled="isEngineThinking || undoStack.length === 0"
                @click="undoGame"
              >
                Undo
              </button>
              <button
                v-if="!gameOver"
                class="min-h-11 rounded-xl border border-red-900 px-3 py-2 text-sm font-semibold text-red-200 transition hover:bg-red-950/60 disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
                :disabled="isEngineThinking"
                @click="requestResign"
              >
                Resign
              </button>
            </div>
            <button
              class="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold transition hover:bg-slate-700"
              type="button"
              aria-label="Open settings"
              :aria-expanded="menuOpen"
              @click="menuOpen = true"
            >
              <svg
                aria-hidden="true"
                class="size-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="1.8"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M10.3 2.8h3.4l.6 2.1a7.8 7.8 0 0 1 1.7 1l2.1-.6 1.7 3-1.6 1.5a8 8 0 0 1 0 2.1l1.6 1.5-1.7 3-2.1-.6a7.8 7.8 0 0 1-1.7 1l-.6 2.1h-3.4l-.6-2.1a7.8 7.8 0 0 1-1.7-1l-2.1.6-1.7-3 1.6-1.5a8 8 0 0 1 0-2.1L4.2 8.3l1.7-3 2.1.6a7.8 7.8 0 0 1 1.7-1l.6-2.1Z"
                />
                <circle cx="12" cy="10.9" r="2.7" />
              </svg>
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
            class="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-stretch lg:gap-4"
            data-testid="desktop-game-layout"
          >
            <div class="min-w-0">
              <div
                ref="boardElement"
                :class="{ 'opacity-0': !boardReady }"
                class="chessboard w-full"
                data-testid="chessboard"
                :aria-busy="!boardReady"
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
                  :disabled="gameOver"
                  @click="showCct(type)"
                >
                  {{ option.shortLabel }}
                </button>
              </div>
            </div>
            <section
              class="mt-4 border-t border-slate-700/80 pt-4 lg:mt-0 lg:min-h-full lg:self-stretch lg:rounded-2xl lg:bg-slate-900/30 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-4 lg:pr-3 lg:pb-4"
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
              <div
                v-if="gameOver"
                class="mt-4 rounded-2xl border border-sky-900/70 bg-sky-950/30 p-3"
                data-testid="post-game-review"
              >
                <button
                  v-if="reviewState === 'idle'"
                  class="min-h-11 w-full rounded-xl bg-sky-400 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
                  type="button"
                  @click="requestGameReview"
                >
                  Review game
                </button>
                <p
                  v-else-if="reviewState === 'analyzing'"
                  class="text-sm text-sky-100"
                  role="status"
                >
                  Analyzing player moves
                  {{ reviewProgress }}/{{ playerMoveCount }}…
                </p>
                <p
                  v-else-if="reviewState === 'error'"
                  class="text-sm text-red-200"
                  role="alert"
                >
                  {{ reviewError }}
                </p>
                <div v-else-if="gameReview" class="grid gap-3 text-sm">
                  <div class="grid grid-cols-2 gap-2">
                    <div class="rounded-xl bg-slate-900/70 p-2">
                      <span class="block text-xs text-slate-400"
                        >Estimated Elo</span
                      >
                      <strong class="text-lg text-sky-200">{{
                        gameReview.estimatedElo
                      }}</strong>
                    </div>
                    <div class="rounded-xl bg-slate-900/70 p-2">
                      <span class="block text-xs text-slate-400">Style</span>
                      <strong class="text-lg text-sky-200">{{
                        gameReview.style
                      }}</strong>
                    </div>
                  </div>
                  <p class="text-slate-300">
                    Average loss: {{ gameReview.averageCentipawnLoss }} cp
                  </p>
                  <p class="text-slate-300">
                    Inaccuracies: {{ gameReview.inaccuracies }} · Mistakes:
                    {{ gameReview.mistakes }} · Blunders:
                    {{ gameReview.blunders }}
                  </p>
                  <ol
                    v-if="gameReview.moves.length > 0"
                    class="max-h-32 space-y-1 overflow-auto border-t border-sky-900/60 pt-2 text-slate-300"
                  >
                    <li
                      v-for="(reviewMove, index) in gameReview.moves"
                      :key="`${reviewMove.actualMove}-${index}`"
                    >
                      {{ reviewMove.san }}:
                      <span class="font-semibold">{{ reviewMove.tag }}</span>
                    </li>
                  </ol>
                  <p v-else class="text-slate-400">
                    No player moves to analyze.
                  </p>
                </div>
              </div>
              <ol
                class="mt-3 max-h-40 space-y-1 overflow-auto text-sm text-slate-300 lg:max-h-none lg:overflow-visible"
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
            <button
              class="min-h-11 rounded-xl border border-slate-700 px-3 py-2 text-sm font-semibold"
              type="button"
              aria-label="Close menu"
              @click="menuOpen = false"
            >
              Close
            </button>
          </div>

          <div class="mt-5 border-t border-slate-800 pt-4">
            <button
              class="min-h-12 w-full rounded-xl border border-slate-700 px-4 py-3 text-left font-semibold transition hover:bg-slate-800"
              type="button"
              @click="flipBoard"
            >
              Flip board
            </button>
            <button
              class="mt-3 min-h-12 w-full rounded-xl border border-slate-700 px-4 py-3 text-left font-semibold transition hover:bg-slate-800"
              type="button"
              @click="exportPgn"
            >
              Export PGN
            </button>
            <label class="grid gap-2 text-sm text-slate-300">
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
            <label class="mt-4 grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">Board theme</span>
              <select
                :value="boardTheme"
                aria-label="Board theme"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                @change="
                  setBoardTheme(
                    ($event.target as HTMLSelectElement).value as BoardTheme,
                  )
                "
              >
                <option value="default">Default</option>
                <option value="green">Green</option>
                <option value="blue">Blue</option>
                <option value="chess-club">Chess club</option>
              </select>
            </label>
            <label class="mt-4 grid gap-2 text-sm text-slate-300">
              <span class="font-semibold">Piece set</span>
              <select
                :value="pieceSet"
                aria-label="Piece set"
                class="min-h-12 rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-100"
                @change="
                  setPieceSet(
                    ($event.target as HTMLSelectElement).value as PieceSet,
                  )
                "
              >
                <option value="standard">Standard</option>
                <option value="custom">CCTO custom pieces</option>
                <option value="chibi">Chibi family pieces</option>
              </select>
            </label>
            <label
              class="mt-4 flex min-h-12 items-center gap-3 text-sm text-slate-300"
            >
              <input
                v-model="hapticsEnabled"
                class="size-4 accent-sky-400"
                type="checkbox"
                @change="persistState"
              />
              <span class="font-semibold">Haptic feedback</span>
            </label>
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
        <div
          v-if="pendingAction"
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          data-testid="confirmation-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirmation-title"
        >
          <div class="w-full max-w-sm rounded-3xl bg-slate-900 p-5 shadow-2xl">
            <h2 id="confirmation-title" class="text-xl font-semibold">
              {{
                pendingAction === 'new'
                  ? 'Start a new game?'
                  : 'Resign the game?'
              }}
            </h2>
            <p class="mt-2 text-sm text-slate-300">
              {{
                pendingAction === 'new'
                  ? 'The current game and its moves will be replaced.'
                  : 'The engine will win by resignation.'
              }}
            </p>
            <div class="mt-5 grid grid-cols-2 gap-3">
              <button
                class="min-h-12 rounded-xl border border-slate-700 px-4 py-3 font-semibold transition hover:bg-slate-800"
                type="button"
                @click="pendingAction = null"
              >
                Cancel
              </button>
              <button
                class="min-h-12 rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-sky-400"
                type="button"
                @click="confirmPendingAction"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>
