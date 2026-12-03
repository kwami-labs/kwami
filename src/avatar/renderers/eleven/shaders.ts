// The orb's shaders, from LEX (lexdictum.es): one quad, the disc cut from it in the fragment shader.

export const vertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const fragmentShader = /* glsl */ `
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uAccent;
uniform float uSeed;
uniform float uAnimation;
uniform float uInputVolume;
uniform float uOutputVolume;
uniform float uVoice;
uniform float uSpin;
uniform float uOpacity;
uniform float uPixelRatio;
varying vec2 vUv;

// 3D simplex noise: Ashima Arts and Stefan Gustavson (MIT), github.com/ashima/webgl-noise.
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = (1.0 / 7.0) * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

// Hash without sine: Dave Hoskins (MIT), shadertoy.com/view/4djSRW.
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  // The disc swells a little with the microphone (and a kick).
  vec2 p = (vUv * 2.0 - 1.0) / (0.95 + 0.05 * uInputVolume);
  float r = length(p);
  float aa = fwidth(r) * 1.5;
  float mask = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (mask <= 0.0) discard;

  // A sphere: the colour sits on its surface, as through a lens, crowding toward the rim.
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = vec3(p, z);
  float turn = uAnimation * 0.1;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p * 1.7 / (1.0 + z) + uSeed;

  // A couple of big, soft shapes that flow: one field bent by another, harder as it speaks.
  float t = uAnimation * 0.25;
  vec2 w = vec2(snoise(vec3(q * 0.55, t)), snoise(vec3(q * 0.55 + vec2(7.3, 1.9), t + 2.7)));
  float tone = snoise(vec3(q * 0.5 + (mix(0.25, 0.55, uOutputVolume) + 0.3 * uVoice) * w, t * 1.2 + 4.0)) * 0.5 + 0.5;
  float mixer = snoise(vec3(q * 0.45 - w * 0.4 + 3.1, t * 0.8 + 9.0)) * 0.5 + 0.5;

  // Mostly hue, as in ElevenLabs' orbs: big soft blends of the darker colour, the lighter one and
  // the accent; broad, gentle folds below and a little pale light on top.
  bool swap = dot(uColor1, vec3(0.2126, 0.7152, 0.0722)) > dot(uColor2, vec3(0.2126, 0.7152, 0.0722));
  vec3 darker = swap ? uColor2 : uColor1;
  vec3 lighter = swap ? uColor1 : uColor2;
  vec3 base = mix(darker, lighter, smoothstep(0.05, 0.95, mixer));
  base = mix(base, uAccent, smoothstep(-0.25, 0.55, w.y) * 0.85);
  vec3 deep = mix(darker, darker * darker, 0.5) * 0.8;
  vec3 pale = mix(lighter, vec3(1.0), 0.4);
  vec3 color = mix(deep, base, smoothstep(0.0, 0.65, tone));
  color = mix(color, pale, smoothstep(0.72, 1.0, tone) * 0.45);

  // Lit from above and to the right, with a soft sheen; on the shadow side the rim catches a
  // cool sky light, lavender-blue, as on ElevenLabs' orbs.
  vec3 sun = normalize(vec3(0.45, 0.55, 0.7));
  float light = max(dot(n, sun), 0.0);
  color *= 0.68 + 0.42 * light;
  color += pale * pow(max(dot(reflect(-sun, n), vec3(0.0, 0.0, 1.0)), 0.0), 6.0) * 0.12;
  vec3 sky = vec3(0.55, 0.62, 1.0);
  color = mix(color, mix(pale, sky, 0.6), pow(1.0 - z, 2.5) * mix(0.05, 0.35, smoothstep(0.2, -0.8, dot(n.xy, sun.xy))));
  color *= 1.0 + 0.06 * uInputVolume;

  // With the voice, a bright crescent, white going sky-blue, sweeps round inside the rim, its edge wavering.
  float band = snoise(vec3(p * 0.9, uSpin * 0.4)) * 0.5 + 0.5;
  float arc = cos(atan(p.y, p.x) - uSpin) * 0.5 + 0.5;
  float ring = smoothstep(0.35, mix(0.55, 0.85, band), r) * (1.0 - smoothstep(mix(0.7, 0.95, band), 1.0, r));
  float glint = pow(arc * ring * min(uVoice * 4.0, 1.0), 5.0);
  color += mix(sky, vec3(1.0), glint) * glint * 0.5;

  // Graded like a photo: richer colour, a touch more contrast.
  color = max(mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.15), 0.0);
  gl_FragColor = vec4(color, mask * uOpacity);
  #include <colorspace_fragment>
  gl_FragColor.rgb = clamp((gl_FragColor.rgb - 0.5) * 1.06 + 0.5, 0.0, 1.0);

  // Film grain, one CSS pixel a grain, on the colour as it's shown.
  gl_FragColor.rgb += (hash12(floor(gl_FragCoord.xy / uPixelRatio)) - 0.5) * 0.07;
}
`
