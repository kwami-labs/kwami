export interface BandLevels {
  bass: number
  mid: number
  high: number
}

/** Mean level of the low, middle and high thirds of a spectrum, each 0 to 1. */
export function getBandLevels(frequencyData: Uint8Array): BandLevels {
  const len = frequencyData.length
  if (!len) return { bass: 0, mid: 0, high: 0 }
  const bassEnd = Math.max(1, Math.floor(len * 0.12))
  const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.45))
  let bass = 0
  let mid = 0
  let high = 0
  for (let i = 0; i < len; i++) {
    const v = (frequencyData[i] ?? 0) / 255
    if (i < bassEnd) bass += v
    else if (i < midEnd) mid += v
    else high += v
  }
  return {
    bass: bass / bassEnd,
    mid: mid / Math.max(1, midEnd - bassEnd),
    high: high / Math.max(1, len - midEnd),
  }
}
