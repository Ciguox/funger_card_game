import { useEffect, useRef } from "react";

/**
 * Tiempo de juego acumulado, sin contar el que la página pasa oculta. `onPause` se llama al ocultarla, al cerrarla o al
 * salir de la pantalla, para guardarlo.
 */
export function usePlayTime(initialMs: number, onPause: (playedMs: number) => void): () => number {
  const clock = useRef({ total: initialMs, since: performance.now() as number | null });
  const pause = useRef(onPause);
  pause.current = onPause;
  const getPlayedMs = () => clock.current.total + (clock.current.since === null ? 0 : performance.now() - clock.current.since);

  useEffect(() => {
    clock.current.since ??= performance.now();
    function stop() {
      clock.current = { total: getPlayedMs(), since: null };
      pause.current(clock.current.total);
    }
    function onVisibilityChange() {
      if (document.hidden) stop();
      else clock.current.since ??= performance.now();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);

  return getPlayedMs;
}
