"use client";

import {
  createFlake,
  DEFAULT_SNOW,
  flakeCount,
  isSnowSeason,
  parseSnowPref,
  serializeSnowPref,
  SNOW_STORAGE_KEY,
  stepFlake,
  windAt,
  type Flake,
} from "@/lib/snow";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

// Усі три умови («увімкнено», «зима», «рух дозволено») відомі лише в
// браузері, тож читаємо їх через useSyncExternalStore: на сервері й під час
// гідратації снігу нема, одразу після — React сам перечитає реальні значення.

const SNOW_EVENT = "aura-snow-change";

function subscribePref(cb: () => void) {
  window.addEventListener(SNOW_EVENT, cb);
  // зміна в іншій вкладці тієї ж PWA
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(SNOW_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readPref(): boolean {
  try {
    return parseSnowPref(localStorage.getItem(SNOW_STORAGE_KEY));
  } catch {
    return DEFAULT_SNOW;
  }
}

/** Чи хоче користувач бачити сніг (налаштування пристрою). */
export function useSnowPref(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribePref, readPref, () => DEFAULT_SNOW);
  const set = useCallback((v: boolean) => {
    try {
      localStorage.setItem(SNOW_STORAGE_KEY, serializeSnowPref(v));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(SNOW_EVENT));
  }, []);
  return [on, set];
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Чи просив користувач у системі зменшити рух. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    // на сервері вважаємо, що рух вимкнено: так сервер нічого не малює
    () => true,
  );
}

const noSubscribe = () => () => {};

/** Чи зараз зимовий сезон. Перевіряється при рендері, не щохвилини. */
export function useSnowSeason(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => isSnowSeason(new Date()),
    () => false,
  );
}

/**
 * Сніг на фоні застосунку, позаду вмісту. Малюється, лише коли зараз зима,
 * користувач його не вимкнув і в системі не ввімкнено «Зменшити рух».
 */
export function Snowfall() {
  const [on] = useSnowPref();
  const reduced = useReducedMotion();
  const season = useSnowSeason();
  if (!on || reduced || !season) return null;
  return <SnowCanvas />;
}

/**
 * У темному режимі сніг кольору тексту (теплий білий), у світлому — акценту:
 * білий на світлому фоні не видно. Акцент приглушуємо, щоб цятки не
 * сперечалися з кнопками й іншими акцентними елементами.
 */
function readPaint(): { color: string; alpha: number } {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const dark = root.dataset.mode === "dark";
  const v = style.getPropertyValue(dark ? "--text" : "--accent").trim();
  return { color: v || "#f2eee8", alpha: dark ? 1 : 0.7 };
}

function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const rand = Math.random;
    const flakes: Flake[] = [];
    let w = 0;
    let h = 0;
    let paint = readPaint();

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      // Більше 2x на око не помітно, а пікселів учетверо більше.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const n = flakeCount(w, h);
      if (flakes.length > n) flakes.length = n;
      while (flakes.length < n) flakes.push(createFlake(w, h, rand, true));
    }

    const start = performance.now();
    let raf = 0;
    let last = 0;

    function frame(now: number) {
      // Обмежуємо крок: після паузи чи підвисання сніг не має «стрибати».
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      // Плавна поява за півтори секунди, щоб сніг не вмикався різко.
      const fade = Math.min(1, (now - start) / 1500);
      const wind = windAt(now / 1000);

      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = paint.color;
      for (const f of flakes) {
        stepFlake(f, dt, wind, w, h, rand);
        ctx!.globalAlpha = f.alpha * fade * paint.alpha;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    function play() {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    }
    function pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    // Прихована вкладка чи згорнута PWA не має їсти батарею.
    const onVisibility = () => (document.hidden ? pause() : play());

    // Тема й режим міняються атрибутами на <html> — перефарбовуємось слідом.
    const observer = new MutationObserver(() => {
      paint = readPaint();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-mode"],
    });

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) play();

    return () => {
      pause();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // -z-10: над фоном сторінки, але під усім вмістом. Працює лише всередині
  // обгортки з `isolate` (див. layout): без неї сніг сховався б за її фоном.
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 -z-10"
    />
  );
}
