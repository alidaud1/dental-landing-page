import { useEffect, useId, useRef, useState } from "react";
import { useContent } from "../../lib/siteContent";
import { RotateCcw } from "lucide-react";

export type ToothMode = "healthy" | "cleaning" | "filling" | "crown";

/** A static illustration remains available if WebGL or the enhancement fails. */
export function ToothVisual({
  mode = "healthy",
  interactive = false,
}: {
  mode?: ToothMode;
  interactive?: boolean;
}) {
  const enabled = useContent().appearance.show3d;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const host = useRef<HTMLDivElement>(null);
  const update = useRef<((mode: ToothMode) => void) | null>(null);
  const reset = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!enabled || !element || !("IntersectionObserver" in window)) {
      setReady(false);
      return;
    }
    let disposed = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        import("../../lib/toothScene")
          .then(({ createToothScene }) => {
            if (disposed) return;
            const scene = createToothScene(element, () => setReady(false));
            if (!scene) return;
            cleanup = scene.dispose;
            update.current = scene.setMode;
            reset.current = scene.reset;
            scene.setMode(mode);
            setReady(true);
          })
          .catch(() => {});
      },
      { rootMargin: "120px" },
    );
    observer.observe(element);
    return () => {
      disposed = true;
      observer.disconnect();
      cleanup?.();
      update.current = null;
    };
    // The scene is created once; mode changes update materials independently.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  useEffect(() => {
    update.current?.(mode);
  }, [mode, ready]);
  return (
    <div className={`tooth-visual tooth-${mode}`}>
      <div className="tooth-orbit orbit-one" aria-hidden="true" />
      <div className="tooth-orbit orbit-two" aria-hidden="true" />
      <div
        className={`tooth-poster ${ready ? "is-enhanced" : ""}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 400 440" fill="none">
          <defs>
            <linearGradient
              id={`enamel-${uid}`}
              x1="100"
              y1="70"
              x2="310"
              y2="370"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="white" />
              <stop offset=".45" stopColor="#f7ffff" />
              <stop offset=".8" stopColor="#bdded9" />
              <stop offset="1" stopColor="#6ba99c" />
            </linearGradient>
            <filter
              id={`shadow-${uid}`}
              x="0"
              y="0"
              width="400"
              height="440"
              filterUnits="userSpaceOnUse"
            >
              <feDropShadow
                dx="12"
                dy="20"
                stdDeviation="14"
                floodColor="#174d42"
                floodOpacity=".16"
              />
            </filter>
          </defs>
          <ellipse
            cx="205"
            cy="388"
            rx="86"
            ry="12"
            fill="#155d4c"
            opacity=".08"
          />
          <path
            d="M200 91 C170 70 121 66 105 105 C85 155 119 203 127 236 C135 269 131 343 155 353 C178 363 177 284 200 270 C223 284 222 363 245 353 C269 343 265 269 273 236 C281 203 315 155 295 105 C279 66 230 70 200 91Z"
            fill={`url(#enamel-${uid})`}
            filter={`url(#shadow-${uid})`}
          />
          <path
            d="M122 119 C132 89 166 91 185 107"
            stroke="white"
            strokeWidth="10"
            strokeLinecap="round"
            opacity=".75"
          />
          <path
            d="M164 119 Q200 137 236 119"
            stroke="#a6cdc4"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".6"
          />
        </svg>
      </div>
      <div
        ref={host}
        className={`tooth-canvas ${ready ? "is-ready" : ""}`}
        aria-hidden="true"
      />
      {interactive && ready && (
        <button
          className="tooth-reset"
          onClick={() => reset.current?.()}
          aria-label="Reset tooth view"
        >
          <RotateCcw size={15} /> Reset view
        </button>
      )}
    </div>
  );
}
