import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BlackHole } from '../../src/avatar/renderers/black-hole/BlackHole.js';
import { EyeIris } from '../../src/avatar/renderers/eye-iris/EyeIris.js';
import { ParticlesFace } from '../../src/avatar/renderers/particles-face/ParticlesFace.js';
import type { KwamiAudio } from '../../src/avatar/audio/KwamiAudio.js';

vi.mock('three/examples/jsm/postprocessing/EffectComposer.js', () => ({
  EffectComposer: class {
    addPass(): void {}
    render(): void {}
    setSize(): void {}
    dispose(): void {}
  },
}));

/** What a conversation goes through, ending where it began. */
const CONVERSATION = ['listening', 'thinking', 'speaking', 'idle'] as const;

const camera = () => new THREE.PerspectiveCamera(90, 1, 0.1, 100);
const renderer = () => {
  const canvas = document.createElement('canvas');
  return {
    render: vi.fn(),
    getPixelRatio: () => 1,
    domElement: canvas,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
  } as unknown as THREE.WebGLRenderer;
};
const loud = { getFrequencyData: () => new Uint8Array(64).fill(255) };

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('black hole', () => {
  const make = (view = camera(), audio?: typeof loud) =>
    new BlackHole(new THREE.Scene(), view, renderer(), { stars: { count: 4 }, audio });

  it('keeps what the user set through a whole conversation', () => {
    const hole = make();
    hole.setDiskRotationSpeed(0.02);
    hole.setAudioReactivity(0.7);
    const before = hole.getConfig();

    for (const state of CONVERSATION) {
      hole.setState(state);
      hole.update(0.016);
    }

    expect(hole.getConfig()).toEqual(before);
  });

  it('moves to the audio it is given, as far as its reactivity says', () => {
    const glow = (reactivity: number) => {
      const hole = make(camera(), loud);
      hole.setAudioReactivity(reactivity);
      hole.update(0.016);
      return (hole as unknown as { diskUniforms: { uAudioBass: { value: number } } }).diskUniforms
        .uAudioBass.value;
    };

    expect(glow(1)).toBeGreaterThan(0);
    expect(glow(2)).toBeCloseTo(glow(1) * 2);
  });

  it('gives the shared camera its zoom back when it goes', () => {
    const view = camera();
    const hole = make(view);
    hole.setCameraZoom(2.5);

    hole.dispose();

    expect(view.zoom).toBe(1);
  });
});

describe('eye iris', () => {
  it('keeps what the user set through a whole conversation', () => {
    const eye = new EyeIris(new THREE.Scene(), camera(), renderer(), {});
    eye.setShimmerStrength(0.05);
    eye.setPatternFlow(0.9);
    const before = eye.getConfig();

    for (const state of CONVERSATION) eye.setState(state);

    expect(eye.getConfig()).toEqual(before);
    eye.dispose();
  });
});

describe('particles face', () => {
  it('gives the blends the time that passed since the last frame', () => {
    const face = new ParticlesFace({
      scene: new THREE.Scene(),
      camera: camera(),
      renderer: renderer(),
      audio: { getAnalyser: () => null } as unknown as KwamiAudio,
    });
    const internals = face as unknown as {
      clock: THREE.Clock;
      speakingBlend: number;
      update: () => void;
    };
    face.setState('speaking');
    internals.clock.start();
    internals.clock.oldTime -= 40;

    internals.update();

    // 40 ms at the blends' speed of 5 a second.
    expect(internals.speakingBlend).toBeGreaterThan(0.19);
    face.dispose();
  });
});
