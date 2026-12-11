import { GestureCommand } from './types';
import { SceneController } from '../viewer/sceneController';

let activeController: SceneController | null = null;
let cursorEl: HTMLDivElement | null = null;

export function registerSceneController(controller: SceneController | null): void {
  activeController = controller;
}

export function registerGestureCursorElement(el: HTMLDivElement | null): void {
  cursorEl = el;
}

export function clearGestureCursor(): void {
  if (cursorEl) {
    cursorEl.style.opacity = '0';
  }
}

export function dispatchGestureCommand(cmd: GestureCommand): void {
  if (cursorEl) {
    if (cmd.aimCursor && !cmd.paused) {
      cursorEl.style.opacity = '1';
      cursorEl.style.left = `${(cmd.aimCursor.x * 100).toFixed(2)}%`;
      cursorEl.style.top = `${(cmd.aimCursor.y * 100).toFixed(2)}%`;
      cursorEl.dataset.pinch =
        cmd.gesture === 'pinch_select' || cmd.gesture === 'pinch_zoom'
          ? 'true'
          : 'false';
    } else {
      cursorEl.style.opacity = '0';
    }
  }

  activeController?.applyGestureCommand(cmd);
}
