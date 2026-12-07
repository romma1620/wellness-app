/**
 * Зимовий сніг: сезон, налаштування і фізика сніжинок.
 *
 * Тут лише чисті функції — без DOM і canvas, — щоб їх можна було тестувати.
 * Малює й анімує компонент Snowfall.
 */

/** Ключ у localStorage. Як і режим, вибір прив'язаний до пристрою. */
export const SNOW_STORAGE_KEY = "aura-snow";

/** Сніг увімкнено за замовчуванням: вимкнути можна в профілі. */
export const DEFAULT_SNOW = true;

/** Чи зараз зима: грудень, січень або лютий (за локальним часом). */
export function isSnowSeason(date: Date): boolean {
  const m = date.getMonth();
  return m === 11 || m === 0 || m === 1;
}

/** Значення з localStorage: явне "off" вимикає, усе інше — за замовчуванням. */
export function parseSnowPref(raw: string | null): boolean {
  if (raw === "off") return false;
  if (raw === "on") return true;
  return DEFAULT_SNOW;
}

export function serializeSnowPref(on: boolean): string {
  return on ? "on" : "off";
}

/**
 * Скільки сніжинок малювати на екрані цієї площі (у CSS-пікселях).
 * На телефоні приблизно 55, на великому моніторі не більше 90.
 */
export function flakeCount(width: number, height: number): number {
  return Math.max(20, Math.min(90, Math.round((width * height) / 6000)));
}

export interface Flake {
  x: number;
  y: number;
  /** Радіус у CSS-пікселях. */
  r: number;
  /** Швидкість падіння, px/с. */
  vy: number;
  /** Непрозорість 0..1. */
  alpha: number;
  /** Фаза й частота гойдання з боку в бік. */
  phase: number;
  sway: number;
}

/**
 * Нова сніжинка. «Глибина» d зв'язує розмір, швидкість і яскравість:
 * дальні дрібні, повільні й бліді, ближні більші, швидші й яскравіші.
 * Так виходить паралакс без справжнього 3D.
 *
 * @param anywhere true — розкидати по всьому екрану (перший кадр),
 *                 false — почати трохи вище за верхній край.
 */
export function createFlake(
  width: number,
  height: number,
  rand: () => number,
  anywhere: boolean,
): Flake {
  const d = rand();
  const r = 1 + d * 2.2;
  return {
    x: rand() * width,
    y: anywhere ? rand() * height : -r - rand() * 40,
    r,
    vy: 18 + d * 42,
    alpha: 0.35 + d * 0.5,
    phase: rand() * Math.PI * 2,
    sway: 0.6 + rand() * 0.9,
  };
}

/**
 * Зсуває сніжинку на dt секунд. Вітер wind (px/с) спільний для всіх,
 * ближні сніжинки зносить сильніше. Мутує flake на місці: кадрів
 * десятки за секунду, і нові об'єкти щоразу були б зайвим сміттям для GC.
 * Сніжинка, що впала за нижній край, перероджується згори.
 */
export function stepFlake(
  f: Flake,
  dt: number,
  wind: number,
  width: number,
  height: number,
  rand: () => number,
): void {
  f.phase += f.sway * dt;
  f.y += f.vy * dt;
  f.x += (wind * (f.vy / 60) + Math.sin(f.phase) * 12) * dt;

  if (f.y - f.r > height) {
    Object.assign(f, createFlake(width, height, rand, false));
    return;
  }
  // Збоку не перероджуємо, а переносимо на протилежний край: інакше
  // при сильному вітрі з одного боку екрана стало б порожньо.
  if (f.x < -f.r) f.x += width + f.r * 2;
  else if (f.x > width + f.r) f.x -= width + f.r * 2;
}

/** Легкий вітер, що повільно міняє силу й напрям, px/с. t у секундах. */
export function windAt(t: number): number {
  return Math.sin(t * 0.13) * 14 + Math.sin(t * 0.047 + 1.3) * 8;
}
