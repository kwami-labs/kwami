import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  Eleven,
  elevenAccent,
  elevenPalettePresets,
  elevenVoiceLevel,
  elevenVolumes,
  randomElevenColors,
} from '../../src/avatar/renderers/eleven/index.js';

const HEX = /^#[0-9a-f]{6}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('eleven orb helpers', () => {
  it('ships palettes of two hex colours', () => {
    for (const pair of Object.values(elevenPalettePresets)) {
      expect(pair).toHaveLength(2);
      for (const color of pair) expect(color).toMatch(HEX);
    }
  });

  it('draws random pairs the shader can parse', () => {
    let seed = 0;
    const random = () => (seed = (seed + 0.137) % 1);
    for (let i = 0; i < 20; i++) {
      const pair = randomElevenColors(random);
      expect(pair[0]).toMatch(HEX);
      expect(pair[1]).toMatch(HEX);
    }
  });

  it('turns the more saturated colour toward pink for the accent', () => {
    const accent = elevenAccent(['#1e6fd9', '#7cc4ff']);
    expect(accent).toMatch(HEX);
    expect(accent).not.toBe('#1e6fd9');
  });

  it('keeps the volumes in 0..1 and lets the voice drive them', () => {
    for (const state of ['idle', 'listening', 'thinking', 'speaking'] as const) {
      for (const t of [0, 0.3, 1.7, 12]) {
        for (const level of [0, 0.5, 1]) {
          const [input, output] = elevenVolumes(state, t, level);
          expect(input).toBeGreaterThanOrEqual(0);
          expect(input).toBeLessThanOrEqual(1);
          expect(output).toBeGreaterThanOrEqual(0);
          expect(output).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(elevenVolumes('speaking', 0, 1)[1]).toBeGreaterThan(elevenVolumes('speaking', 0, 0)[1]);
    expect(elevenVolumes('listening', 0, 1)[0]).toBeGreaterThan(
      elevenVolumes('listening', 0, 0)[0],
    );
  });

  it('reads a voice level from the speech bins of a spectrum', () => {
    expect(elevenVoiceLevel(new Uint8Array(0))).toBe(0);
    expect(elevenVoiceLevel(new Uint8Array(1024))).toBe(0);
    const loud = new Uint8Array(1024).fill(255);
    expect(elevenVoiceLevel(loud)).toBe(1);
    const half = new Uint8Array(1024);
    half.fill(85, 0, 256);
    expect(elevenVoiceLevel(half)).toBeCloseTo(0.5, 2);
  });
});

describe('Eleven renderer', () => {
  it('fills its share of the view, follows state and colours, and cleans up', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(90, 2, 0.1, 100);
    camera.position.set(0, 0, 4);
    const renderer = { render: vi.fn(), getPixelRatio: () => 2 } as unknown as THREE.WebGLRenderer;
    const spectrum = new Uint8Array(64).fill(200);
    const eleven = new Eleven(scene, camera, renderer, {
      palettePreset: 'ocean',
      fill: 0.5,
      audio: { getFrequencyData: () => spectrum },
    });

    expect(scene.children).toContain(eleven.getMesh());
    expect(eleven.getConfig()).toEqual({
      palettePreset: 'ocean',
      colors: elevenPalettePresets.ocean,
      fill: 0.5,
    });

    eleven.setState('speaking');
    frames.shift()?.(1000);
    expect(renderer.render).toHaveBeenCalledWith(scene, camera);
    // tan(45°) · 4 = 4 for the half-height; the aspect is wide, so the height is the short side.
    expect(eleven.getMesh().scale.x).toBeCloseTo(0.5 * 4, 5);

    eleven.setColors(['#000000', '#ffffff']);
    eleven.setFill(2);
    expect(eleven.getConfig().colors).toEqual(['#000000', '#ffffff']);
    expect(eleven.getConfig().fill).toBe(1);

    eleven.dispose();
    expect(scene.children).not.toContain(eleven.getMesh());
  });
});
