/** Empties a frame copy at once. The browser can otherwise keep its pixels for a long time. */
export function freeCanvas(canvas: HTMLCanvasElement): void {
    canvas.width = 0;
    canvas.height = 0;
}
