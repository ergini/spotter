// Starting a share, and the floating window that stays on top of it.
//
// One click does three things in this order: it starts getDisplayMedia (not
// awaited), then opens the Document Picture-in-Picture window, which uses the
// click's activation, and only then waits for the picker. CaptureController
// asks the browser to bring the shared window to the front, so the person has
// their own program in front and Spotter floating above it.
import { createRoot, type Root } from 'react-dom/client';
import { Floating } from './Floating';
import { attachStream, canShare, floatingSupported, getState, set, setFloatWin, startExample } from './store';

let root: Root | null = null;

function copyStyles(win: Window) {
  for (const el of document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')) {
    const clone = el.cloneNode(true) as HTMLElement;
    if (clone instanceof HTMLLinkElement) clone.href = new URL(el.getAttribute('href') || '', document.baseURI).href;
    win.document.head.append(clone);
  }
}

export function paintTheme() {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
  const win = floatWindow();
  if (win) win.document.documentElement.classList.toggle('dark', dark);
}

function floatWindow(): Window | null {
  return getState().floating ? floatRef : null;
}
let floatRef: Window | null = null;

// Opens the floating window. Must run inside a click, and before any await.
export function openFloating() {
  if (!floatingSupported() || floatRef) return;
  const pip = (window as any).documentPictureInPicture;
  let request: Promise<Window>;
  try {
    request = pip.requestWindow({ width: 380, height: 520 });
  } catch {
    set({ status: 'The floating window could not open. Spotter stays in this tab.' });
    return;
  }
  request.then(
    (win) => {
      copyStyles(win);
      win.document.documentElement.lang = 'en';
      win.document.documentElement.classList.toggle('dark', matchMedia('(prefers-color-scheme: dark)').matches);
      win.document.title = 'Spotter';
      const host = win.document.createElement('div');
      host.id = 'float-root';
      win.document.body.append(host);
      root = createRoot(host);
      root.render(<Floating />);
      floatRef = win;
      setFloatWin(win);
      set({ floating: true });
      win.addEventListener('pagehide', () => {
        try {
          root?.unmount();
        } catch {
          // The window is already gone.
        }
        root = null;
        floatRef = null;
        setFloatWin(null);
        set({ floating: false });
      });
    },
    () => set({ status: 'The floating window could not open. Spotter stays in this tab.' }),
  );
}

// The Share button. Without a screen picker (phones, Firefox, Safari) it runs
// the example instead.
export function shareWindow() {
  if (!canShare()) return startExample();
  let controller: CaptureController | null = null;
  try {
    if (typeof CaptureController === 'function') {
      controller = new CaptureController();
      controller.setFocusBehavior('focus-captured-surface');
    }
  } catch {
    controller = null;
  }
  let capture: Promise<MediaStream>;
  try {
    capture = navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'always' } as MediaTrackConstraints,
      audio: false,
      ...(controller ? { controller } : {}),
    } as DisplayMediaStreamOptions);
  } catch {
    set({ status: "This browser can't share a window. Use Chrome or Edge on a computer." });
    return;
  }
  // The floating window goes second: opening it uses up the click's activation.
  if (floatingSupported() && !floatRef) openFloating();
  capture.then(attachStream, () => {
    set({ status: floatingSupported() && floatRef ? 'Nothing was shared. Press Share in the floating window to try again.' : 'Nothing was shared. Press Share a window to try again.' });
  });
}

// Brings the floating window back after the person closed it. Runs from a click.
export function bringBack() {
  openFloating();
}

export function canFloat() {
  return floatingSupported();
}

export { floatWindow };
