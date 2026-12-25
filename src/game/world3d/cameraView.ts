import {
  CAMERA_MODES,
  clampZoom,
  DEFAULT_VIEW,
  nextMode,
  type CameraMode,
  type CameraView,
} from '@/game/world3d/camera';

const KEY = 'dinoworld.camera';

function load(): CameraView {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_VIEW };
    const v = JSON.parse(raw) as Partial<CameraView>;
    const mode = CAMERA_MODES.find((m) => m === v.mode) ?? DEFAULT_VIEW.mode;
    const zoom = typeof v.zoom === 'number' && Number.isFinite(v.zoom) ? clampZoom(v.zoom) : 1;
    return { mode, zoom };
  } catch {
    return { ...DEFAULT_VIEW };
  }
}

/** The camera view the child chose: read every frame by the 3D loop, kept between visits. */
export const cameraView: CameraView = load();

type Listener = (view: CameraView) => void;
const listeners = new Set<Listener>();

function changed() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cameraView));
  } catch {
    // Private mode: the view is simply not remembered.
  }
  for (const l of listeners) l({ ...cameraView });
}

export function setCameraMode(mode: CameraMode) {
  cameraView.mode = mode;
  changed();
}

/** V or the right stick button: the next view. */
export function cycleCamera() {
  setCameraMode(nextMode(cameraView.mode));
}

/** Mouse wheel or the right stick: farther (positive) or nearer (negative). */
export function zoomCamera(step: number) {
  const next = clampZoom(cameraView.zoom * Math.exp(step));
  if (next === cameraView.zoom) return;
  cameraView.zoom = next;
  changed();
}

export function onCameraChange(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
