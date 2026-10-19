"use client";

import { useState } from "react";

/**
 * Reset state turunan ketika salah satu nilai di `deps` berubah — dijalankan SAAT RENDER
 * (bukan di dalam useEffect), mengikuti pola resmi React untuk "Adjusting some state when
 * a prop changes": https://react.dev/learn/you-might-not-need-an-effect
 *
 * Lebih disukai dibanding `useEffect(() => setX(...), deps)` karena tidak memicu render
 * tambahan (cascading render) dan sesuai dengan rule `react-hooks/set-state-in-effect`.
 */
export function useResetOnChange(deps: readonly unknown[], onChange: () => void) {
  const [prevDeps, setPrevDeps] = useState(deps);
  const changed =
    deps.length !== prevDeps.length || deps.some((d, i) => d !== prevDeps[i]);
  if (changed) {
    setPrevDeps(deps);
    onChange();
  }
}
