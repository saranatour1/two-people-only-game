// Types for the HTML-in-Canvas API (https://github.com/WICG/html-in-canvas),
// on by default in Chrome 157+. TypeScript's DOM types don't include it yet.
// Feature-detect before using it: other browsers don't have it.

interface CanvasRenderingContext2D {
  drawElementImage(element: Element, dx: number, dy: number): void;
  drawElementImage(
    element: Element,
    dx: number,
    dy: number,
    dwidth: number,
    dheight: number,
  ): void;
}

interface HTMLCanvasElement {
  /** Fires the `paint` event at the next rendering opportunity. */
  requestPaint(): void;
}
