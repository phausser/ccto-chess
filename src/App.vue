<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'
import { BORDER_TYPE, Chessboard, COLOR, INPUT_EVENT_TYPE } from 'cm-chessboard'
import { Markers } from 'cm-chessboard/src/extensions/markers/Markers.js'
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
  evaluateForRating,
  moveQualityLabels,
  rateMove,
} from './lib/move-rating'
import type { RatingPosition } from './lib/move-rating'
import {
  getCaptures,
  getChecks,
  getOptimizations,
  getThreats,
} from './lib/game'
import 'cm-chessboard/assets/chessboard.css'
import 'cm-chessboard/assets/extensions/markers/markers.css'
import 'cm-chessboard/assets/extensions/arrows/arrows.css'
import cburnettPieces from './assets/cburnett-pieces.svg?raw'
import markersUrl from './assets/ccto-markers.svg?no-inline'
import customPiecesUrl from './assets/ccto-pieces.svg?url'
import chibiPiecesUrl from './assets/chibi-pieces.svg?url'

const iconUrl = `${import.meta.env.BASE_URL}icon.svg`
const pieceSpriteUrl = computed(
  () =>
    ({
      standard: '',
      custom: customPiecesUrl,
      chibi: chibiPiecesUrl,
    })[pieceSet.value],
)
const arrowsUrl = `${import.meta.env.BASE_URL}ccto-arrows.svg`
const boardElement = ref<HTMLElement | null>(null)
const pieceDefinitions = ref<HTMLElement | null>(null)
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
let engineRun = 0
const hintEngine = new StockfishEngine()
const hint = ref<{ from: Square; to: Square } | null>(null)
let hintRun = 0
const hintBusy = ref(false)
const hintError = ref('')
const browsingPly = ref<number | null>(null)
const clipboardStatus = ref('')
const display = ref({
  evaluation: true,
  captures: true,
  history: true,
  ratings: false,
})
const displayOptions = {
  evaluation: 'Evaluation bar',
  captures: 'Captured pieces',
  history: 'Move history',
  ratings: 'Move ratings',
} as const
const lastMoveMarker = { class: 'marker-last-move', slice: 'markerSquare' }
const lastDestinationMarker = {
  class: 'marker-last-move marker-last-destination',
  slice: 'markerSquare',
}
const selectionMarker = { class: 'marker-selection', slice: 'markerSquare' }
const hoverMarker = { class: 'marker-legal-hover', slice: 'markerSquare' }
let legalTargets = new Set<string>()
let hoveredTarget: string | undefined
const hintArrow = { class: 'arrow-best-move' }

type CctoTag = 'checks' | 'captures' | 'threats' | 'optimizations'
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
  boardTheme: BoardTheme
  pieceSet: PieceSet
  hapticsEnabled: boolean
  resigned: boolean
  undoStack: UndoSnapshot[]
  display?: typeof display.value
}

const STORAGE_KEY = 'chessbar-web-state'
const LEGACY_STORAGE_KEY = 'ccto-chess-state'
const moves = ref<MoveEntry[]>([])
const ratingPositions = reactive(new Map<string, RatingPosition>())
const ratingError = ref('')
const ratedMoves = computed(() =>
  moves.value.map((entry, index) => {
    const { move } = entry
    const before = display.value.ratings
      ? ratingPositions.get(move.before)
      : undefined
    const after = display.value.ratings
      ? ratingPositions.get(move.after)
      : undefined
    const quality =
      before && after
        ? rateMove(move, before, after, moves.value[index - 1]?.move)
        : undefined
    return {
      ...entry,
      rating: quality ? { quality, ...moveQualityLabels[quality] } : undefined,
    }
  }),
)

watch(
  [() => display.value.ratings, moves],
  async ([enabled, entries], _, onCleanup) => {
    ratingError.value = ''
    if (!enabled || entries.length === 0) return

    const analysisEngine = new StockfishEngine({ lines: 2 })
    let cancelled = false
    onCleanup(() => {
      cancelled = true
      analysisEngine.stop()
    })

    try {
      const positions = new Set(
        entries.flatMap(({ move }) => [move.before, move.after]),
      )
      for (const position of positions) {
        if (!position || ratingPositions.has(position)) continue
        const result = await evaluateForRating(analysisEngine, position)
        if (cancelled) return
        if (result) ratingPositions.set(position, result)
      }
    } catch {
      if (!cancelled) ratingError.value = 'Move ratings are unavailable.'
    } finally {
      analysisEngine.stop()
    }
  },
)

const shownPly = computed(() => browsingPly.value ?? moves.value.length)
const notation = ref<HTMLElement | null>(null)
watch(
  shownPly,
  () => {
    const strip = notation.value
    const current = strip?.querySelector<HTMLElement>('[aria-current="step"]')
    if (strip && current) {
      strip.scrollTo({
        left:
          current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2,
        top:
          current.offsetTop - (strip.clientHeight - current.offsetHeight) / 2,
      })
    }
  },
  { flush: 'post' },
)
const shownMoves = computed(() => moves.value.slice(0, shownPly.value))
const shownFen = computed(() =>
  browsingPly.value === null
    ? fen.value
    : (shownMoves.value.at(-1)?.move.after ??
      moves.value[0]?.move.before ??
      fen.value),
)
const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const capturedGroups = computed(() => {
  const groups = (['w', 'b'] as const).map((color) => {
    const pieces = shownMoves.value.flatMap(({ move }) =>
      move.color === color && move.captured ? [move.captured] : [],
    )
    return {
      color,
      pieces,
      value: pieces.reduce((sum, piece) => sum + pieceValues[piece], 0),
    }
  })
  return groups.map((group, index) => ({
    ...group,
    advantage: group.value - groups[1 - index]!.value,
  }))
})
const showCandidates = ref(false)
const boardTheme = ref<BoardTheme>('default')
const pieceSet = ref<PieceSet>('standard')
const hapticsEnabled = ref(false)
const undoStack = ref<UndoSnapshot[]>([])
const pieceSpritePreloads: Record<
  Exclude<PieceSet, 'standard'>,
  Promise<void> | null
> = {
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
  const centipawns = evaluationInCentipawns(evaluation.value) ?? 0
  return Math.max(5, Math.min(95, 50 + centipawns / 10))
})

const arrowTypes = {
  checks: { class: 'arrow-ccto-checks' },
  captures: { class: 'arrow-ccto-captures' },
  threats: { class: 'arrow-ccto-threats' },
  optimizations: { class: 'arrow-ccto-optimizations' },
} as const

const cctLabels = {
  checks: 'Checks',
  captures: 'Captures',
  threats: 'Threats',
  optimizations: 'Optimize',
} as const
const cctCategories = Object.keys(cctLabels) as CctoTag[]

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
    boardTheme: boardTheme.value,
    pieceSet: pieceSet.value,
    hapticsEnabled: hapticsEnabled.value,
    resigned: resigned.value,
    undoStack: undoStack.value,
    display: display.value,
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
    rawState =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY)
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
    for (const key of Object.keys(
      displayOptions,
    ) as (keyof typeof displayOptions)[]) {
      const value = saved.display?.[key]
      if (typeof value === 'boolean') display.value[key] = value
    }
    loadHistory(saved.fen, moves.value)
    resigned.value = saved.resigned === true
    if (Array.isArray(saved.undoStack)) undoStack.value = saved.undoStack
  } catch (error) {
    console.error('Could not restore the saved game state.', error)
    window.localStorage.removeItem(STORAGE_KEY)
  }
}

function loadHistory(position: string, entries: MoveEntry[]) {
  try {
    game.load(entries[0]?.move.before ?? position)
    for (const { move } of entries) game.move(move)
    if (game.fen() === position) return
  } catch {
    // Older saves can contain an incomplete history. The saved position takes precedence.
  }
  game.load(position)
}

function browseTo(ply: number) {
  browsingPly.value = ply === moves.value.length ? null : ply
  cancelHint()
  syncMoveInput()
  void board?.setPosition(shownFen.value)
  redrawActiveCct()
}

function saveDisplay() {
  if (!display.value.history && browsingPly.value !== null)
    browseTo(moves.value.length)
  persistState()
}

function toggleAllCandidates() {
  showCandidates.value = !showCandidates.value
  redrawActiveCct()
}

function cancelHint() {
  ++hintRun
  hint.value = null
  hintError.value = ''
  hintEngine.stop()
  hintBusy.value = false
}

async function requestHint() {
  if (hintBusy.value || browsingPly.value !== null || isFinished()) return
  if (hint.value) {
    cancelHint()
    redrawActiveCct()
    return
  }
  const run = ++hintRun
  hintBusy.value = true
  hintError.value = ''
  const position = game.fen()
  try {
    const best = await hintEngine.getBestMove(position, null)
    if (run !== hintRun || game.fen() !== position) return
    hint.value = {
      from: best.slice(0, 2) as Square,
      to: best.slice(2, 4) as Square,
    }
    redrawActiveCct()
  } catch {
    if (run === hintRun)
      hintError.value = 'Stockfish could not calculate a hint.'
  } finally {
    if (run === hintRun) hintBusy.value = false
  }
}

async function copyFen() {
  try {
    await navigator.clipboard.writeText(shownFen.value)
    clipboardStatus.value = 'FEN copied'
  } catch {
    clipboardStatus.value = 'Could not copy FEN'
  }
}

function switchSides() {
  if (isFinished() || isEngineThinking.value) return
  humanColor.value = humanColor.value === 'w' ? 'b' : 'w'
  undoStack.value = []
  if (orientation.value !== humanColor.value) flipBoard()
  persistState()
  syncMoveInput()
  void requestEngineMove()
}

function redrawActiveCct() {
  if (!board) return
  board.removeArrows()
  board.removeMarkers(lastMoveMarker)
  board.removeMarkers(lastDestinationMarker)
  const last = shownMoves.value.at(-1)?.move
  if (last) {
    board.addMarker(lastMoveMarker, last.from)
    board.addMarker(lastDestinationMarker, last.to)
  }
  if (browsingPly.value !== null || isFinished()) return
  if (hint.value) board.addArrow(hintArrow, hint.value.from, hint.value.to)
  if (!showCandidates.value) return
  const drawnPaths = new Set<string>()
  for (const category of [...cctCategories].reverse()) {
    const pathsInCategory = new Set<string>()
    for (const move of movesForCctOnPosition(game, category)) {
      const path = moveKey(move)
      if (pathsInCategory.has(path)) continue
      pathsInCategory.add(path)
      const arrow = arrowTypes[category]
      board.addArrow(
        drawnPaths.has(path)
          ? { class: `${arrow.class} arrow-overlap` }
          : arrow,
        move.from,
        move.to,
      )
      drawnPaths.add(path)
    }
  }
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
  const exportGame = new Chess(moves.value[0]?.move.before ?? game.fen())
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
  link.download = 'chessbar-web-game.pgn'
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
      if (reviewToken.value !== reviewRun) return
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

function isFinished() {
  return resigned.value || game.isGameOver()
}

function updatePosition(preserveMoves = false, moveTag?: CctoTag) {
  fen.value = game.fen()
  if (!preserveMoves) {
    const move = game.history({ verbose: true }).at(-1)
    if (move) moves.value = [...moves.value, { move, ccto: moveTag }]
    cancelHint()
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
  redrawActiveCct()
}

function clearMoveSelection(chessboard: Chessboard) {
  legalTargets.clear()
  hoveredTarget = undefined
  chessboard.removeMarkers(selectionMarker)
  chessboard.removeMarkers(hoverMarker)
  chessboard.removeLegalMovesMarkers()
}

function syncMoveInput() {
  if (board) {
    clearMoveSelection(board)
    board.disableMoveInput()
  }
  if (
    browsingPly.value === null &&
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
  if (event.type === INPUT_EVENT_TYPE.movingOverSquare) {
    const target =
      event.squareTo && legalTargets.has(event.squareTo)
        ? event.squareTo
        : undefined
    if (target !== hoveredTarget) {
      event.chessboard.removeMarkers(hoverMarker)
      if (target) event.chessboard.addMarker(hoverMarker, target)
      hoveredTarget = target
    }
    return
  }
  clearMoveSelection(event.chessboard)

  if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
    if (game.turn() !== humanColor.value || isEngineThinking.value) return false
    const legalMoves = game.moves({
      square: event.squareFrom as Square,
      verbose: true,
    })
    if (legalMoves.length === 0 || !event.squareFrom) return false
    legalTargets = new Set(legalMoves.map(({ to }) => to))
    event.chessboard.addMarker(selectionMarker, event.squareFrom)
    event.chessboard.addLegalMovesMarkers(legalMoves)
    return true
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

  const run = ++engineRun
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
        if (run !== engineRun) return
        const perspective = sideToMove === 'w' ? 1 : -1
        evaluation.value =
          score.centipawns !== undefined
            ? { centipawns: score.centipawns * perspective }
            : { mate: (score.mate ?? 0) * perspective }
      },
    )
    if (run !== engineRun) return

    const from = bestMove.slice(0, 2) as Square
    const to = bestMove.slice(2, 4) as Square
    const promotion = bestMove.slice(4, 5) || undefined
    game.move({ from, to, promotion })
    updatePosition()
    if (browsingPly.value === null) await board?.setPosition(game.fen(), true)
    if (run !== engineRun) return
    engineState.value = 'idle'
  } catch (error) {
    if (run !== engineRun) return
    engineState.value = 'error'
    engineError.value = error instanceof Error ? error.message : 'Engine error'
    status.value = 'Engine unavailable'
  } finally {
    if (run === engineRun) {
      if (engineState.value === 'thinking') engineState.value = 'idle'
      isEngineThinking.value = false
      syncMoveInput()
    }
  }
}

function resetGame() {
  resetReview()
  ++engineRun
  engine.stop()
  cancelHint()
  browsingPly.value = null
  isEngineThinking.value = false
  engineState.value = 'idle'
  engineError.value = ''
  evaluation.value = null
  resigned.value = false
  undoStack.value = []
  game.reset()
  moves.value = []
  ratingPositions.clear()
  showCandidates.value = false
  orientation.value = humanColor.value
  updatePosition(true)
  void board?.setOrientation(
    humanColor.value === 'w' ? COLOR.white : COLOR.black,
    true,
  )
  void board?.setPosition(game.fen(), true)
  syncMoveInput()
  if (humanColor.value === 'b') void requestEngineMove()
}

function requestNewGame() {
  if (isFinished() || moves.value.length === 0) {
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
  showCandidates.value = false
  cancelHint()
  updatePosition(true)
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
  ++engineRun
  engine.stop()
  cancelHint()
  browsingPly.value = null
  isEngineThinking.value = false
  engineState.value = 'idle'
  engineError.value = ''
  evaluation.value = null
  resigned.value = false

  const snapshot = undoStack.value.pop()
  if (!snapshot) return

  loadHistory(snapshot.fen, snapshot.moves)
  moves.value = snapshot.moves
  orientation.value = snapshot.orientation
  showCandidates.value = false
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
    position: shownFen.value,
    orientation: orientation.value === 'w' ? COLOR.white : COLOR.black,
    assetsUrl: '',
    assetsCache: false,
    style: {
      cssClass: boardTheme.value,
      borderType: BORDER_TYPE.none,
      showCoordinates: true,
      pieces: {
        file: pieceSpriteUrl.value,
        tileSize: pieceSet.value === 'standard' ? 40 : 100,
      },
      animationDuration: 0,
    },
    extensions: [
      {
        class: Markers,
        props: { sprite: markersUrl, autoMarkers: null },
      },
      { class: Arrows, props: { sprite: arrowsUrl } },
      { class: PromotionDialog, props: { language: 'en' } },
    ],
  })
  syncMoveInput()
}

function preloadPieceSprite() {
  const spriteType = pieceSet.value
  if (spriteType === 'standard') return
  const spriteUrl = pieceSpriteUrl.value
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
  // Same-document references keep Safari from adapting the SVG as an external image.
  const sprite = new DOMParser().parseFromString(
    cburnettPieces,
    'image/svg+xml',
  )
  pieceDefinitions.value?.append(
    document.importNode(sprite.documentElement, true),
  )

  restoreSavedState()
  updatePosition(true)
  void recreateBoard().then(() => {
    if (!isFinished() && game.turn() !== humanColor.value) {
      void requestEngineMove()
    }
  })
})

onBeforeUnmount(() => {
  resetReview()
  ++engineRun
  engine.stop()
  cancelHint()
  browsingPly.value = null
  board?.destroy()
  board = null
})
</script>

<template>
  <main class="app-shell">
    <div ref="pieceDefinitions" class="piece-definitions" aria-hidden="true" />
    <article
      class="game-layout"
      :class="{
        'has-history': display.history,
        'has-evaluation': display.evaluation,
        'has-captures': display.captures,
      }"
    >
      <div class="board-column">
        <header class="game-header">
          <div class="game-brand">
            <img :src="iconUrl" alt="" width="34" height="34" />
            <h1>ChessBar Web</h1>
          </div>
          <span class="engine-level">Stockfish · {{ elo }}</span>
        </header>

        <div class="game-status" aria-live="polite">
          <span v-if="gameOver" data-testid="game-result">{{
            gameResult
          }}</span>
          <span v-else-if="browsingPly !== null"
            >{{ shownPly ? 'Ply ' + shownPly : 'Starting position' }} ·
            History</span
          >
          <span v-else>{{ status }}</span>
          <button
            v-if="browsingPly !== null"
            class="inline-action"
            type="button"
            @click="browseTo(moves.length)"
          >
            Back to game
          </button>
        </div>
        <div v-if="engineError" class="engine-error" role="alert">
          <p>{{ engineError }}</p>
          <button
            class="inline-action"
            type="button"
            @click="requestEngineMove"
          >
            Try again
          </button>
        </div>

        <div
          v-if="display.evaluation"
          class="evaluation"
          data-testid="evaluation-bar"
          role="progressbar"
          aria-label="Position evaluation"
          :aria-valuenow="evaluationPercent"
          :aria-valuetext="evaluationLabel"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div class="evaluation-track" data-testid="evaluation-track">
            <div
              class="evaluation-fill"
              data-testid="evaluation-fill"
              :style="{ width: evaluationPercent + '%' }"
            />
          </div>
          <span>{{ evaluationLabel }}</span>
        </div>

        <div
          class="board-frame"
          :class="{ 'large-piece-tiles': pieceSet !== 'standard' }"
        >
          <div
            ref="boardElement"
            :class="{ 'opacity-0': !boardReady }"
            class="chessboard"
            data-testid="chessboard"
            :data-orientation="orientation"
            :aria-busy="!boardReady"
          />
        </div>

        <div
          v-if="display.captures"
          class="capture-tray"
          data-testid="captured-pieces"
        >
          <div
            v-for="group in capturedGroups"
            :key="group.color"
            class="capture-group"
            :aria-label="
              group.color === 'w' ? 'Captured by White' : 'Captured by Black'
            "
          >
            <span class="capture-side">{{
              group.color === 'w' ? 'White' : 'Black'
            }}</span>
            <span v-if="!group.pieces.length" aria-hidden="true">–</span>
            <svg
              v-for="(piece, index) in group.pieces"
              :key="index"
              aria-hidden="true"
              :viewBox="pieceSet === 'standard' ? '0 0 40 40' : '0 0 100 100'"
            >
              <use
                :href="
                  pieceSpriteUrl +
                  '#' +
                  (group.color === 'w' ? 'b' : 'w') +
                  piece
                "
              />
            </svg>
            <strong v-if="group.advantage > 0">+{{ group.advantage }}</strong>
          </div>
        </div>
      </div>

      <section
        v-if="display.history"
        class="history"
        data-testid="game-info"
        aria-label="Move history"
      >
        <h2 class="history-heading">Move history</h2>
        <button
          class="icon-button"
          aria-label="Previous move"
          title="Previous move"
          type="button"
          :disabled="shownPly === 0"
          @click="browseTo(shownPly - 1)"
        >
          <AppIcon name="previous" />
        </button>
        <ol ref="notation" class="notation" data-testid="move-list">
          <li v-if="moves.length === 0" class="empty-notation">No moves yet</li>
          <li v-for="(entry, index) in ratedMoves" :key="index">
            <button
              type="button"
              :aria-current="shownPly === index + 1 ? 'step' : undefined"
              @click="browseTo(index + 1)"
            >
              <span class="move-number"
                >{{ entry.move.before.split(' ')[5]
                }}{{ entry.move.color === 'w' ? '.' : '…' }}</span
              >
              {{ entry.move.san }}
              <span
                v-if="entry.rating"
                class="move-tag"
                :data-quality="entry.rating.quality"
                data-testid="move-quality-tag"
                :aria-label="entry.rating.label"
                :title="entry.rating.label"
              >
                {{ entry.rating.symbol }}
              </span>
              <span
                v-if="entry.ccto"
                class="move-tag"
                :data-category="entry.ccto"
                data-testid="move-ccto-tag"
                :title="cctLabels[entry.ccto]"
              >
                {{ cctLabels[entry.ccto] }}
              </span>
            </button>
          </li>
        </ol>
        <button
          class="icon-button"
          aria-label="Next move"
          title="Next move"
          type="button"
          :disabled="shownPly === moves.length"
          @click="browseTo(shownPly + 1)"
        >
          <AppIcon name="next" />
        </button>
      </section>

      <nav
        class="game-toolbar"
        aria-label="Game actions"
        data-testid="top-actions"
      >
        <button
          class="icon-button"
          type="button"
          aria-label="Switch sides"
          title="Switch sides"
          :disabled="gameOver || isEngineThinking"
          @click="switchSides"
        >
          <AppIcon name="swap" />
        </button>
        <button
          class="icon-button"
          type="button"
          aria-label="New game"
          title="New game"
          @click="requestNewGame"
        >
          <AppIcon name="new" />
        </button>
        <button
          v-if="!gameOver"
          class="icon-button"
          type="button"
          aria-label="Resign"
          title="Resign"
          :disabled="isEngineThinking"
          @click="requestResign"
        >
          <AppIcon name="flag" />
        </button>
        <button
          class="icon-button"
          type="button"
          aria-label="Best move hint"
          title="Best move hint"
          :aria-pressed="hint !== null"
          :aria-busy="hintBusy"
          :disabled="
            gameOver ||
            isEngineThinking ||
            browsingPly !== null ||
            hintBusy ||
            !boardReady
          "
          @click="requestHint"
        >
          <AppIcon name="hint" />
        </button>
        <button
          class="icon-button"
          type="button"
          aria-label="All candidates"
          title="CCTO"
          :aria-pressed="showCandidates"
          :disabled="gameOver || browsingPly !== null || !boardReady"
          @click="toggleAllCandidates"
        >
          <AppIcon name="scan" />
        </button>
        <button
          class="icon-button"
          type="button"
          aria-label="Undo"
          title="Undo"
          :disabled="isEngineThinking || undoStack.length === 0"
          @click="undoGame"
        >
          <AppIcon name="undo" />
        </button>
        <button
          class="icon-button"
          type="button"
          aria-label="Open settings"
          title="Settings"
          :aria-expanded="menuOpen"
          @click="menuOpen = true"
        >
          <AppIcon name="settings" />
        </button>
      </nav>
      <p v-if="hintError" class="engine-error" role="alert">{{ hintError }}</p>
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
              <span class="block text-xs text-slate-400">Estimated Elo</span>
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
          <p v-else class="text-slate-400">No player moves to analyze.</p>
        </div>
      </div>
    </article>

    <button
      v-if="menuOpen"
      class="fixed inset-0 z-30 bg-black/50"
      type="button"
      aria-label="Dismiss settings"
      @click="menuOpen = false"
    />
    <aside
      v-if="menuOpen"
      class="settings-panel"
      data-testid="controls-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      @keydown.esc="menuOpen = false"
    >
      <div class="flex items-center justify-between gap-4">
        <h2 id="settings-title" class="text-xl font-semibold">Settings</h2>
        <button
          class="icon-button"
          type="button"
          aria-label="Close menu"
          @click="menuOpen = false"
        >
          <AppIcon name="close" />
        </button>
      </div>

      <div class="mt-5 border-t border-stone-700 pt-4">
        <button
          class="min-h-12 w-full rounded-xl border border-stone-600 px-4 py-3 text-left font-semibold transition hover:bg-stone-800"
          type="button"
          @click="flipBoard"
        >
          Flip board
        </button>
        <button
          class="mt-3 min-h-12 w-full rounded-xl border border-stone-600 px-4 py-3 text-left font-semibold transition hover:bg-stone-800"
          type="button"
          @click="exportPgn"
        >
          Export PGN
        </button>
        <button
          class="mt-3 min-h-12 w-full rounded-xl border border-stone-600 px-4 py-3 text-left font-semibold"
          type="button"
          @click="copyFen"
        >
          Copy FEN
        </button>
        <p v-if="clipboardStatus" role="status" class="mt-2 text-sm">
          {{ clipboardStatus }}
        </p>
        <fieldset class="mt-5 grid gap-2 text-sm">
          <legend class="mb-2 font-semibold">Display</legend>
          <label
            v-for="(label, key) in displayOptions"
            :key="key"
            class="display-option"
          >
            <input
              v-model="display[key]"
              type="checkbox"
              @change="saveDisplay"
            />
            {{ label }}
          </label>
        </fieldset>
        <p v-if="ratingError" class="engine-error" role="alert">
          {{ ratingError }}
        </p>
        <label class="mt-4 grid gap-2 text-sm text-stone-300">
          <span class="font-semibold">Board theme</span>
          <select
            :value="boardTheme"
            aria-label="Board theme"
            class="min-h-12 rounded-xl border border-stone-600 bg-stone-800 px-3 text-stone-100"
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
        <label class="mt-4 grid gap-2 text-sm text-stone-300">
          <span class="font-semibold">Piece set</span>
          <select
            :value="pieceSet"
            aria-label="Piece set"
            class="min-h-12 rounded-xl border border-stone-600 bg-stone-800 px-3 text-stone-100"
            @change="
              setPieceSet(
                ($event.target as HTMLSelectElement).value as PieceSet,
              )
            "
          >
            <option value="standard">Cburnett</option>
            <option value="custom">GrayCrawford</option>
            <option value="chibi">Family</option>
          </select>
        </label>
        <label
          class="mt-4 flex min-h-12 items-center gap-3 text-sm text-stone-300"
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

      <div class="mt-6 grid gap-3 border-t border-stone-700 pt-5">
        <label class="grid gap-2 text-sm text-stone-300">
          <span class="font-semibold">Play as</span>
          <select
            v-model="humanColor"
            class="min-h-12 rounded-xl border border-stone-600 bg-stone-800 px-3 text-stone-100"
            :disabled="isEngineThinking"
            @change="resetGame"
          >
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        </label>
        <label class="grid gap-2 text-sm text-stone-300">
          <span class="font-semibold">Engine Elo: {{ elo }}</span>
          <select
            v-model.number="elo"
            class="min-h-12 rounded-xl border border-stone-600 bg-stone-800 px-3 text-stone-100"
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
            pendingAction === 'new' ? 'Start a new game?' : 'Resign the game?'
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
  </main>
</template>
