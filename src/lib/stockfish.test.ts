import { describe, expect, it, vi } from 'vitest'

import { StockfishEngine } from './stockfish'

class FakeWorker {
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onerror: (() => void) | null = null
  readonly postMessage = vi.fn((command: string) => {
    queueMicrotask(() => {
      const response =
        command === 'uci'
          ? 'uciok'
          : command === 'isready'
            ? 'readyok'
            : command.startsWith('go ')
              ? 'bestmove e2e4'
              : null
      if (response) {
        this.onmessage?.({ data: response } as MessageEvent<string>)
      }
    })
  })
  readonly terminate = vi.fn()
}

describe('StockfishEngine', () => {
  it('initializes the engine and returns a best move', async () => {
    const worker = new FakeWorker()
    const engine = new StockfishEngine({
      workerFactory: () => worker as unknown as Worker,
    })

    await expect(
      engine.getBestMove(
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        1400,
        100,
      ),
    ).resolves.toBe('e2e4')

    expect(worker.postMessage).toHaveBeenCalledWith(
      'setoption name UCI_Elo value 1400',
    )
    expect(worker.postMessage).toHaveBeenCalledWith(
      'position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    )
    expect(worker.postMessage).toHaveBeenCalledWith('go movetime 100')
  })

  it('reports the latest evaluation while searching', async () => {
    const worker = new FakeWorker()
    worker.postMessage.mockImplementation((command: string) => {
      queueMicrotask(() => {
        const response = command.startsWith('go ')
          ? 'info depth 8 score cp 34 pv e2e4'
          : command === 'uci'
            ? 'uciok'
            : command === 'isready'
              ? 'readyok'
              : null
        if (response) {
          worker.onmessage?.({ data: response } as MessageEvent<string>)
        }
        if (command.startsWith('go ')) {
          worker.onmessage?.({ data: 'bestmove e2e4' } as MessageEvent<string>)
        }
      })
    })
    const engine = new StockfishEngine({
      workerFactory: () => worker as unknown as Worker,
    })
    const evaluations: number[] = []

    await engine.getBestMove(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      1400,
      100,
      (evaluation) => {
        if (evaluation.centipawns !== undefined) {
          evaluations.push(evaluation.centipawns)
        }
      },
    )

    expect(evaluations).toEqual([34])
  })

  it('returns the best move and final position evaluation', async () => {
    const worker = new FakeWorker()
    worker.postMessage.mockImplementation((command: string) => {
      queueMicrotask(() => {
        const response = command.startsWith('go ')
          ? 'info depth 8 score cp 22 pv e2e4'
          : command === 'uci'
            ? 'uciok'
            : command === 'isready'
              ? 'readyok'
              : null
        if (response) {
          worker.onmessage?.({ data: response } as MessageEvent<string>)
        }
        if (command.startsWith('go ')) {
          worker.onmessage?.({ data: 'bestmove e2e4' } as MessageEvent<string>)
        }
      })
    })
    const engine = new StockfishEngine({
      workerFactory: () => worker as unknown as Worker,
    })

    await expect(
      engine.analyzePosition(
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        1400,
        100,
      ),
    ).resolves.toEqual({
      bestMove: 'e2e4',
      evaluation: { centipawns: 22 },
    })
  })

  it('terminates the worker when stopped', async () => {
    const worker = new FakeWorker()
    const engine = new StockfishEngine({
      workerFactory: () => worker as unknown as Worker,
    })

    await engine.start()
    engine.stop()

    expect(worker.terminate).toHaveBeenCalledOnce()
  })
})
