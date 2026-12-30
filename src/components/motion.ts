import { getSettings, subscribeSettings, type AnimationSpeed } from "../persistence/settings";

const PLAYBACK_RATES: Record<AnimationSpeed, number> = { normal: 1, fast: 2, off: 0 };

function rate(): number {
  return PLAYBACK_RATES[getSettings().animationSpeed];
}

/** Duración de un temporizador ligado a una animación, ajustada a la velocidad elegida. */
export function motionMs(ms: number): number {
  const value = rate();
  return value === 0 ? 0 : ms / value;
}

/** Acelera cada animación y transición CSS al empezar; sin animaciones, los estilos de :root[data-motion="off"] las anulan. */
function speedUp(event: Event): void {
  const value = rate();
  if (value <= 1 || !(event.target instanceof Element)) return;
  event.target.getAnimations?.().forEach((animation) => { animation.playbackRate = value; });
}

function applyMotion(): void {
  document.documentElement.dataset.motion = getSettings().animationSpeed;
}

/** Aplica la velocidad de animación de los ajustes a toda la página. */
export function installMotion(): void {
  applyMotion();
  subscribeSettings(applyMotion);
  document.addEventListener("animationstart", speedUp, true);
  document.addEventListener("transitionrun", speedUp, true);
}
