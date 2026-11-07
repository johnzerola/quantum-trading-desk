import { useEffect, useRef, useState } from "react";

/** Becomes true once the element is near the viewport, then stays true.
 *  Has a safety timer so content never stays stuck if the observer doesn't fire (e.g. inside iframes). */
export function useInViewOnce<T extends HTMLElement>(margin = "200px", maxWaitMs = 1500) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const show = () => setSeen(true);
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight + 200 && r.bottom > -200) { show(); return; }
    const timer = window.setTimeout(show, maxWaitMs);
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) show(); }, { rootMargin: margin });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(timer); };
  }, [seen, margin, maxWaitMs]);
  return [ref, seen] as const;
}
