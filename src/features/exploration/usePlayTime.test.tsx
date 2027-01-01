import { fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlayTime } from "./usePlayTime";

function setHidden(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  fireEvent(document, new Event("visibilitychange"));
}

describe("usePlayTime", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["performance"] }); });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("suma al tiempo anterior, no cuenta la página oculta y avisa al pausar y al salir", () => {
    const onPause = vi.fn();
    const { result, unmount } = renderHook(() => usePlayTime(5000, onPause));
    vi.advanceTimersByTime(1000);
    expect(result.current()).toBe(6000);
    setHidden(true);
    expect(onPause).toHaveBeenLastCalledWith(6000);
    vi.advanceTimersByTime(60_000);
    expect(result.current()).toBe(6000);
    setHidden(false);
    vi.advanceTimersByTime(500);
    unmount();
    expect(onPause).toHaveBeenLastCalledWith(6500);
  });
});
