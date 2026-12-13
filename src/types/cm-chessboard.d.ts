declare module 'cm-chessboard' {
  export const BORDER_TYPE: {
    none: string
    thin: string
    frame: string
  }
  export const COLOR: {
    white: string
    black: string
  }
  export const MARKER_TYPE: {
    frame: { class: string; slice: string }
    frameDanger: { class: string; slice: string }
    circle: { class: string; slice: string }
    circleDangerFilled: { class: string; slice: string }
    circleWarning: { class: string; slice: string }
    dot: { class: string; slice: string; position: string }
  }
  export const INPUT_EVENT_TYPE: {
    moveInputStarted: string
    validateMoveInput: string
    moveInputCanceled: string
    moveInputFinished: string
    movingOverSquare: string
  }

  export class Chessboard {
    constructor(element: HTMLElement, props?: Record<string, unknown>)
    enableMoveInput(
      handler: (event: {
        type: string
        squareFrom?: string
        squareTo?: string
        chessboard: Chessboard
      }) => boolean | void,
      color?: string,
    ): void
    disableMoveInput(): void
    setPosition(fen: string, animated?: boolean): Promise<void>
    setOrientation(color: string, animated?: boolean): Promise<void>
    addLegalMovesMarkers(moves: Array<{ to: string; promotion?: string }>): void
    removeLegalMovesMarkers(): void
    addMarker(
      type: { class: string; slice: string; position?: string },
      square: string,
    ): void
    addArrow(type: { class: string }, from: string, to: string): void
    removeArrows(type?: { class: string }, from?: string, to?: string): void
    removeMarkers(
      type?: { class: string; slice: string; position?: string },
      square?: string,
    ): void
    showPromotionDialog(
      square: string,
      color: string,
      callback: (result: { type: string; piece?: string }) => void,
    ): void
    destroy(): void
  }
}

declare module 'cm-chessboard/src/extensions/markers/Markers.js' {
  export const MARKER_TYPE: {
    frame: { class: string; slice: string }
    frameDanger: { class: string; slice: string }
    circleDangerFilled: { class: string; slice: string }
    circleWarning: { class: string; slice: string }
    dot: { class: string; slice: string; position: string }
  }
  export class Markers {}
}

declare module 'cm-chessboard/src/extensions/arrows/Arrows.js' {
  export const ARROW_TYPE: {
    default: { class: string }
    success: { class: string }
    secondary: { class: string }
    warning: { class: string }
    info: { class: string }
    danger: { class: string }
  }
  export class Arrows {}
}

declare module 'cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js' {
  export const PROMOTION_DIALOG_RESULT_TYPE: {
    pieceSelected: string
    canceled: string
  }
  export class PromotionDialog {}
}

declare module '*.js?url' {
  const url: string
  export default url
}

declare module '*.wasm?url' {
  const url: string
  export default url
}
