// Keeps widget windows glued to the desktop:
//  - owned by the shell's desktop window (Progman), so "Show desktop" (Win+D) doesn't hide them
//  - kept at the bottom of the z-order, so they never cover your apps
// Uses koffi to call user32 directly (prebuilt binaries, nothing to compile).
let api = null;

function loadApi() {
  if (api !== null) return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    api = {
      FindWindowW: user32.func('__stdcall', 'FindWindowW', 'intptr_t', ['str16', 'str16']),
      IsWindow: user32.func('__stdcall', 'IsWindow', 'bool', ['intptr_t']),
      GetWindowLongPtrW: user32.func('__stdcall', 'GetWindowLongPtrW', 'intptr_t', ['intptr_t', 'int']),
      SetWindowLongPtrW: user32.func('__stdcall', 'SetWindowLongPtrW', 'intptr_t', ['intptr_t', 'int', 'intptr_t']),
      SetWindowPos: user32.func('__stdcall', 'SetWindowPos', 'bool',
        ['intptr_t', 'intptr_t', 'int', 'int', 'int', 'int', 'uint32']),
    };
  } catch (err) {
    console.warn('[desktop] native pinning unavailable:', err.message);
    api = false;
  }
  return api;
}

const GWLP_HWNDPARENT = -8;
const HWND_BOTTOM = 1;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOACTIVATE = 0x0010;

function hwndOf(win) {
  const buf = win.getNativeWindowHandle();
  return buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
}

function progman() {
  const a = loadApi();
  return a ? Number(a.FindWindowW('Progman', null)) : 0;
}

/** Attach a window to the desktop and drop it to the bottom of the z-order. */
function pin(win) {
  const a = loadApi();
  if (!a || win.isDestroyed()) return;
  const hwnd = hwndOf(win);
  const desk = progman();
  if (desk && Number(a.GetWindowLongPtrW(hwnd, GWLP_HWNDPARENT)) !== desk) {
    a.SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, desk);
  }
  sendToBack(win);
}

function sendToBack(win) {
  const a = loadApi();
  if (!a || win.isDestroyed()) return;
  a.SetWindowPos(hwndOf(win), HWND_BOTTOM, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
}

/** True if the window is still owned by a live desktop window (Explorer may have restarted). */
function isPinned(win) {
  const a = loadApi();
  if (!a || win.isDestroyed()) return true;
  const owner = Number(a.GetWindowLongPtrW(hwndOf(win), GWLP_HWNDPARENT));
  return owner !== 0 && a.IsWindow(owner) && owner === progman();
}

module.exports = { pin, sendToBack, isPinned, available: () => !!loadApi() };
