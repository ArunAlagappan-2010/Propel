/** Font size that makes a word measured at `measuredAt` px span `fill` of its container. */
export function fitFontSize(containerW: number, measuredW: number, measuredAt: number, fill = 0.98): number {
  if (measuredW <= 0) return measuredAt;
  return (measuredAt * containerW * fill) / measuredW;
}
