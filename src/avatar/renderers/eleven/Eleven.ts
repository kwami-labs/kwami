import * as THREE from 'three'
import type { KwamiState } from '../../../types/index.js'
import { createFrameGate } from '../../frameCap.js'
import { fragmentShader, vertexShader } from './shaders.js'

/**
 * Eleven: the ElevenLabs orb, as LEX (lexdictum.es) shows it. A sphere of slow, soft colour in
 * two hues, deep folds and pale highlights, lit from above and grained like film; the colour
 * swirls faster and a glint races round the rim as the voice rises.
 */

/** The orb's two colours: the darker and the lighter end of its ramp. */
export type ElevenColors = [string, string]

export type ElevenPalettePreset = 'eleven' | 'sand' | 'silver' | 'ocean' | 'sunset' | 'mint' | 'violet' | 'rose'

/** ElevenLabs' own three, then a few more. */
export const elevenPalettePresets: Record<ElevenPalettePreset, ElevenColors> = {
  eleven: ['#cadcfc', '#a0b9d1'],
  sand: ['#f6e7d8', '#e0cfc2'],
  silver: ['#e5e7eb', '#9ca3af'],
  ocean: ['#1e6fd9', '#7cc4ff'],
  sunset: ['#f97316', '#fcd34d'],
  mint: ['#10b981', '#a7f3d0'],
  violet: ['#7c3aed', '#c4b5fd'],
  rose: ['#e11d48', '#fda4af'],
}

export interface ElevenOptions {
  palettePreset?: ElevenPalettePreset
  /** Overrides the preset's pair. */
  colors?: ElevenColors
  /** How much of the view's shorter half the disc fills (0..1). */
  fill?: number
  audio?: { getFrequencyData: () => Uint8Array }
}

export interface ElevenConfig {
  palettePreset: ElevenPalettePreset
  colors: ElevenColors
  fill: number
}

const DEFAULT_FILL = 0.66
/** Where the accent leans (a hue, in turns): ElevenLabs' orbs drift into pinks and peaches. */
const PINK = 0.92

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * The orb's third colour: the more saturated of the pair turned toward pink, up to 36° for a vivid
 * colour and barely for a muted one, so even two close colours make a rich orb.
 */
export function elevenAccent([a, b]: ElevenColors): string {
  const hsl = (hex: string) => new THREE.Color(hex).convertLinearToSRGB().getHSL({ h: 0, s: 0, l: 0 })
  const [ha, hb] = [hsl(a), hsl(b)]
  const { h, s, l } = ha.s >= hb.s ? ha : hb
  const toward = ((PINK - h + 1.5) % 1) - 0.5
  return `#${new THREE.Color()
    .setHSL(h + Math.sign(toward) * Math.min(Math.abs(toward), 0.1 * s), Math.min(1, s * 1.1), l)
    .convertSRGBToLinear()
    .getHexString()}`
}

/** The orb's [input, output] volumes: its own idle and thinking drift, the voice while it listens or speaks. */
export function elevenVolumes(state: KwamiState, t: number, level: number): [number, number] {
  const [input, output]: [number, number] =
    state === 'idle'
      ? [0, 0.3]
      : state === 'listening'
        ? [0.25 + 0.75 * level, 0.45]
        : state === 'speaking'
          ? [0.65 + Math.sin(t * 4.8) * 0.22, 0.45 + 0.55 * level]
          : [
              0.38 + 0.07 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.37 + 1.2),
              0.48 + 0.12 * Math.sin(t * 1.05 + 0.6),
            ]
  return [clamp01(input), clamp01(output)]
}

/** A voice's level (0..1) from an analyser's spectrum: the speech quarter of the bins, averaged. */
export function elevenVoiceLevel(data: Uint8Array): number {
  const n = Math.floor(data.length / 4)
  if (!n) return 0
  let sum = 0
  for (let i = 0; i < n; i++) sum += data[i] ?? 0
  return clamp01((sum / n / 255) * 1.5)
}

function hslHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

/** A random pair: a mid tone and a lighter one a little round the wheel. */
export function randomElevenColors(random: () => number = Math.random): ElevenColors {
  const hue = Math.floor(random() * 360)
  return [hslHex(hue, 0.75, 0.5), hslHex((hue + 30) % 360, 0.85, 0.78)]
}

function createUniforms([color1, color2]: ElevenColors, accent: string) {
  return {
    uColor1: { value: new THREE.Color(color1) },
    uColor2: { value: new THREE.Color(color2) },
    uAccent: { value: new THREE.Color(accent) },
    // Each orb its own patterns.
    uSeed: { value: Math.random() * 50 },
    uAnimation: { value: 0 },
    uInputVolume: { value: 0 },
    uOutputVolume: { value: 0 },
    uOpacity: { value: 0 },
    uVoice: { value: 0 },
    uSpin: { value: 0 },
    uPixelRatio: { value: 1 },
  }
}

export class Eleven {
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer
  private mesh: THREE.Mesh
  private material: THREE.ShaderMaterial
  private config: ElevenConfig
  private audio?: { getFrequencyData: () => Uint8Array }
  private state: KwamiState = 'idle'
  private accent: string
  private targets = [new THREE.Color(), new THREE.Color(), new THREE.Color()] as const
  private uniforms: ReturnType<typeof createUniforms>
  private frameId: number | null = null
  private disposed = false
  private input = 0
  private output = 0
  private voice = 0
  private level = 0
  private speed = 0.1
  private last = 0

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    renderer: THREE.WebGLRenderer,
    options: ElevenOptions = {},
  ) {
    this.scene = scene
    this.camera = camera
    this.renderer = renderer
    this.audio = options.audio
    const palettePreset = options.palettePreset ?? 'eleven'
    this.config = {
      palettePreset,
      colors: [...(options.colors ?? elevenPalettePresets[palettePreset])],
      fill: options.fill ?? DEFAULT_FILL,
    }
    this.accent = elevenAccent(this.config.colors)
    this.uniforms = createUniforms(this.config.colors, this.accent)
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    })
    // A square the shader cuts the disc from: its edge is smooth, not a polygon's.
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.scene.add(this.mesh)
    this.start()
  }

  private start(): void {
    if (typeof requestAnimationFrame === 'undefined') return
    const due = createFrameGate()
    const animate = (now: number) => {
      if (this.disposed) return
      this.frameId = requestAnimationFrame(animate)
      if (!due(now)) return
      this.update(now)
      this.renderer.render(this.scene, this.camera)
    }
    this.frameId = requestAnimationFrame(animate)
  }

  /** Faces the camera and fills `fill` of the view's shorter half, wherever the camera is. */
  private fit(): void {
    const distance = this.camera.position.length() || 1
    const half = distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.mesh.scale.setScalar(this.config.fill * half * Math.min(1, this.camera.aspect || 1))
    this.mesh.quaternion.copy(this.camera.quaternion)
  }

  private update(now: number): void {
    const delta = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0
    this.last = now
    const t = now / 1000
    const u = this.uniforms
    this.fit()

    let heard = this.audio ? elevenVoiceLevel(this.audio.getFrequencyData()) : 0
    // No analyser stream while it speaks: a talking pulse, so the orb still moves.
    if (heard < 0.01 && this.state === 'speaking') heard = 0.3 + 0.2 * Math.sin(t * 9)
    this.level += (heard - this.level) * (heard > this.level ? 0.5 : 0.12)

    u.uOpacity.value = Math.min(1, u.uOpacity.value + delta * 2)
    const [targetIn, targetOut] = elevenVolumes(this.state, t, this.level)
    this.input += (targetIn - this.input) * 0.2
    this.output += (targetOut - this.output) * 0.2
    const voiced = this.state === 'speaking' || this.state === 'listening'
    this.voice += ((voiced ? this.level : 0) - this.voice) * 0.15
    // The colour flows on the voice: slow at rest, swirling as it speaks, the glint racing round.
    this.speed += (0.12 + 1.2 * this.output ** 2 + 0.8 * this.voice - this.speed) * 0.12
    u.uAnimation.value += delta * this.speed
    u.uSpin.value += delta * (0.6 + 2.4 * this.voice)
    u.uVoice.value = this.voice
    u.uInputVolume.value = this.input
    u.uOutputVolume.value = this.output
    u.uPixelRatio.value = this.renderer.getPixelRatio()
    const [a, b] = this.config.colors
    u.uColor1.value.lerp(this.targets[0].set(a), 0.08)
    u.uColor2.value.lerp(this.targets[1].set(b), 0.08)
    u.uAccent.value.lerp(this.targets[2].set(this.accent), 0.08)
  }

  public setState(state: KwamiState): void {
    this.state = state
  }

  /** The orb fades to the new pair. */
  public setColors(colors: ElevenColors): void {
    this.config.colors = [colors[0], colors[1]]
    this.accent = elevenAccent(this.config.colors)
  }

  public setPalettePreset(preset: ElevenPalettePreset): void {
    this.config.palettePreset = preset
    this.setColors(elevenPalettePresets[preset])
  }

  public setFill(fill: number): void {
    this.config.fill = Math.min(1, Math.max(0.05, fill))
  }

  public getConfig(): ElevenConfig {
    return { ...this.config, colors: [...this.config.colors] }
  }

  public getMesh(): THREE.Mesh {
    return this.mesh
  }

  public dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.frameId !== null) cancelAnimationFrame(this.frameId)
    this.frameId = null
    this.scene.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
