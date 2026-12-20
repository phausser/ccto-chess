import engineScriptUrl from 'stockfish/bin/stockfish-19-lite-single.js?url'
import engineWasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url'

export type WorkerFactory = () => Worker

export type EngineEvaluation = {
  centipawns?: number
  mate?: number
}

export type EngineAnalysis = {
  bestMove: string
  evaluation: EngineEvaluation | null
  secondEvaluation?: EngineEvaluation
}

export type StockfishEngineOptions = {
  workerFactory?: WorkerFactory
  lines?: 1 | 2
}

function createWorker(): Worker {
  const wasmUrl = encodeURIComponent(engineWasmUrl)
  return new Worker(`${engineScriptUrl}#${wasmUrl}`)
}

export class StockfishEngine {
  private readonly workerFactory: WorkerFactory
  private readonly lines: 1 | 2
  private worker: Worker | null = null
  private pending: Array<{
    match: (line: string) => boolean
    resolve: (line: string) => void
    reject: (error: Error) => void
  }> = []

  constructor(options: StockfishEngineOptions = {}) {
    this.workerFactory = options.workerFactory ?? createWorker
    this.lines = options.lines ?? 1
  }

  async start(): Promise<void> {
    if (this.worker) return

    const worker = this.workerFactory()
    this.worker = worker
    worker.onmessage = (event: MessageEvent<string>) => {
      this.handleLine(event.data)
    }
    worker.onerror = () => {
      this.rejectPending(new Error('Stockfish could not be loaded.'))
    }

    try {
      worker.postMessage('uci')
      await this.waitFor((line) => line === 'uciok')
      worker.postMessage('isready')
      await this.waitFor((line) => line === 'readyok')
    } catch (error) {
      this.stop()
      throw error
    }
  }

  async getBestMove(
    fen: string,
    elo: number | null,
    moveTimeMs = 500,
    onEvaluation?: (evaluation: EngineEvaluation) => void,
  ): Promise<string> {
    const analysis = await this.analyzePosition(
      fen,
      elo,
      moveTimeMs,
      onEvaluation,
    )
    return analysis.bestMove
  }

  async analyzePosition(
    fen: string,
    elo: number | null,
    moveTimeMs = 500,
    onEvaluation?: (evaluation: EngineEvaluation) => void,
  ): Promise<EngineAnalysis> {
    await this.start()

    const worker = this.worker
    if (!worker) {
      throw new Error('Stockfish is not available.')
    }

    if (this.lines === 2) worker.postMessage('setoption name MultiPV value 2')
    worker.postMessage(`setoption name UCI_LimitStrength value ${elo !== null}`)
    if (elo !== null) worker.postMessage(`setoption name UCI_Elo value ${elo}`)
    worker.postMessage('isready')
    await this.waitFor((line) => line === 'readyok')

    worker.postMessage(`position fen ${fen}`)
    worker.postMessage(`go movetime ${moveTimeMs}`)

    let evaluation: EngineEvaluation | null = null
    let secondEvaluation: EngineEvaluation | undefined
    let primaryDepth: string | undefined
    const bestMoveLine = await this.waitFor(
      (line) => line.startsWith('bestmove '),
      (line) => {
        const score = line.match(/\bscore (cp|mate) (-?\d+)/)
        if (!score) return

        const value = Number(score[2])
        const parsed =
          score[1] === 'cp' ? { centipawns: value } : { mate: value }
        const depth = line.match(/\bdepth (\d+)/)?.[1]
        const rank = line.match(/\bmultipv (\d+)/)?.[1] ?? '1'
        if (rank === '1') {
          evaluation = parsed
          secondEvaluation = undefined
          primaryDepth = depth
          onEvaluation?.(evaluation)
        } else if (rank === '2' && depth === primaryDepth) {
          secondEvaluation = parsed
        }
      },
    )
    const move = bestMoveLine.split(/\s+/)[1]
    if (!move || move === '(none)') {
      throw new Error('Stockfish did not return a legal move.')
    }

    return { bestMove: move, evaluation, secondEvaluation }
  }

  stop(): void {
    this.rejectPending(new Error('Stockfish was stopped.'))
    this.worker?.terminate()
    this.worker = null
  }

  private handleLine(line: string): void {
    const pending = this.pending.find((candidate) => candidate.match(line))
    if (!pending) return

    this.pending = this.pending.filter((candidate) => candidate !== pending)
    pending.resolve(line)
  }

  private waitFor(
    match: (line: string) => boolean,
    onLine?: (line: string) => void,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      this.pending.push({
        match: (line) => {
          onLine?.(line)
          return match(line)
        },
        resolve,
        reject,
      })
    })
  }

  private rejectPending(error: Error): void {
    const pending = this.pending
    this.pending = []
    pending.forEach((candidate) => candidate.reject(error))
  }
}
