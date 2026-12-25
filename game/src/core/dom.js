
let _canvasFactory = null;

export function setCanvasFactory(f) { _canvasFactory = f; }

export function makeCanvas(w, h) { if (_canvasFactory) return _canvasFactory(w, h); return document.createElement('canvas');
}
