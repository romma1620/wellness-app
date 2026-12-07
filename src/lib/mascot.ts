/**
 * Пози маскота Орі; файли лежать у public/mascot/ori-<поза>.svg,
 * зимові (шапка, шарф, рукавиці) — у ori-winter-<поза>.svg.
 */
export type OriPose = "idle" | "happy" | "water" | "steps" | "sleepy" | "wave" | "gym";

export const oriSrc = (pose: OriPose, winter = false) =>
  `/mascot/ori-${winter ? "winter-" : ""}${pose}.svg`;
