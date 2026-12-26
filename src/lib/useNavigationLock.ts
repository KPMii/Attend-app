import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

const LOCK_FALLBACK_MS = 1000;

export function useNavigationLock() {
  const router = useRouter();
  const lockedRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const release = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    lockedRef.current = false;
    setIsLocked(false);
  }, []);

  // Re-enable buttons whenever the screen regains focus
  useFocusEffect(
    useCallback(() => {
      release();
      return release;
    }, [release]),
  );

  // Also release on unmount.
  useEffect(() => release, [release]);

  /**
   * Runs `action` only when no navigation is already in flight. The lock is
   * taken synchronously so rapid taps are ignored even before React re-renders.
   */
  const guard = useCallback(
    async (action: () => void | Promise<void>) => {
      if (lockedRef.current) return;
      lockedRef.current = true;
      setIsLocked(true);

      try {
        await action();
      } finally {
        if (!fallbackTimerRef.current) {
          fallbackTimerRef.current = setTimeout(release, LOCK_FALLBACK_MS);
        }
      }
    },
    [release],
  );

  const push = useCallback(
    (href: Href) => guard(() => router.push(href)),
    [guard, router],
  );

  const replace = useCallback(
    (href: Href) => guard(() => router.replace(href)),
    [guard, router],
  );

  const back = useCallback(() => guard(() => router.back()), [guard]);

  return { push, replace, back, guard, isLocked };
}
