export interface VinylScrollState {
  targetX: number;
  targetY: number;
  targetScale: number;
  targetFlipX: number;
  targetTiltZ: number;
  scrollSpin: number;
  opacity: number;
}

export const vinylScrollStore: VinylScrollState = {
  targetX: 1.48,
  targetY: 0.08,
  targetScale: 0.72,
  targetFlipX: 0,
  targetTiltZ: -0.1,
  scrollSpin: 0,
  opacity: 1,
};

type OpacityListener = (opacity: number) => void;
const opacityListeners = new Set<OpacityListener>();

export function subscribeVinylOpacity(listener: OpacityListener): () => void {
  opacityListeners.add(listener);
  return () => {
    opacityListeners.delete(listener);
  };
}

export function setVinylPhase(
  phase: 'hero' | 'about' | 'services' | 'projects' | 'hidden'
) {
  const prevOpacity = vinylScrollStore.opacity;

  switch (phase) {
    case 'hero':
      vinylScrollStore.targetX = 1.48;
      vinylScrollStore.targetY = 0.08;
      vinylScrollStore.targetScale = 0.72;
      vinylScrollStore.targetFlipX = 0;
      vinylScrollStore.targetTiltZ = -0.1;
      vinylScrollStore.opacity = 1;
      break;
    case 'about':
      vinylScrollStore.targetX = 1.72;
      vinylScrollStore.targetY = -0.15;
      vinylScrollStore.targetScale = 0.65;
      vinylScrollStore.targetFlipX = 0.4;
      vinylScrollStore.targetTiltZ = -0.06;
      vinylScrollStore.opacity = 0.35;
      break;
    case 'services':
      vinylScrollStore.targetX = 1.65;
      vinylScrollStore.targetY = 0.05;
      vinylScrollStore.targetScale = 0.74;
      vinylScrollStore.targetFlipX = Math.PI;
      vinylScrollStore.targetTiltZ = 0.08;
      vinylScrollStore.opacity = 0.25;
      break;
    case 'projects':
      vinylScrollStore.targetX = -1.7;
      vinylScrollStore.targetY = -0.15;
      vinylScrollStore.targetScale = 0.64;
      vinylScrollStore.targetFlipX = Math.PI;
      vinylScrollStore.targetTiltZ = -0.08;
      vinylScrollStore.opacity = 0.22;
      break;
    case 'hidden':
      vinylScrollStore.opacity = 0;
      break;
  }

  if (vinylScrollStore.opacity !== prevOpacity) {
    opacityListeners.forEach((fn) => fn(vinylScrollStore.opacity));
  }
}
