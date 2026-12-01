/**
 * Era 08: 1930s Monochrome Rubber-Hose Animation Vintage Celluloid GLSL Shader.
 * Adds warm nitrate-sepia tonal grading, animated silver-halide film grain,
 * vertical print scratches, subtle 12fps projector flicker, and soft optical vignette.
 */

export const VINTAGE_FILM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const VINTAGE_FILM_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseTex;
  uniform float uTime;           // continuous time for subtle projector shutter hum
  uniform float uQuantizedTime;  // 12fps stepped time for film grain & scratches
  uniform vec2 uResolution;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    // Tiny organic 12fps projector gate weave
    float frameId = floor(uQuantizedTime * 12.0);
    vec2 gateOffset = vec2(
      (hash11(frameId * 1.37) - 0.5) * 0.0016,
      (hash11(frameId * 2.91 + 7.0) - 0.5) * 0.0022
    );

    vec2 uv = clamp(vUv + gateOffset, 0.001, 0.999);
    vec3 raw = texture2D(uBaseTex, uv).rgb;

    // Classic warm silver-nitrate monochrome toning
    float luma = dot(raw, vec3(0.299, 0.587, 0.114));
    // Gentle S-curve contrast like orthochromatic 1930s film stock
    float contrastLuma = smoothstep(0.03, 0.97, luma);
    vec3 shadowTone = vec3(0.11, 0.10, 0.085);
    vec3 midTone = vec3(0.56, 0.52, 0.45);
    vec3 highlightTone = vec3(0.95, 0.91, 0.82);

    vec3 col = contrastLuma < 0.5
      ? mix(shadowTone, midTone, contrastLuma * 2.0)
      : mix(midTone, highlightTone, (contrastLuma - 0.5) * 2.0);

    // Subtle warm 1930s projector bulb flicker
    float flicker = 0.965 + 0.035 * sin(uTime * 27.0) * hash11(frameId * 0.73 + 3.1);
    col *= flicker;

    // Animated silver-halide film grain stepped at 12fps
    float grain = (hash12(floor(uv * uResolution * 0.65) + vec2(frameId * 17.0, frameId * 31.0)) - 0.5) * 0.085;
    col += vec3(grain, grain * 0.95, grain * 0.85);

    // Vertical vintage film scratches (3 drifting fine lines)
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float scratchSeed = floor(frameId * (0.25 + fi * 0.18) + fi * 13.7);
      float isScratchActive = step(0.45, hash11(scratchSeed * 3.1));
      float sx = hash11(scratchSeed * 7.3 + fi * 19.0);
      float wobble = sin(uv.y * 9.0 + fi * 4.0) * 0.0018;
      float line = exp(-abs(uv.x - (sx + wobble)) * 1100.0) * isScratchActive;
      float tone = hash11(scratchSeed * 5.7) > 0.5 ? 0.14 : -0.16;
      col += vec3(tone) * line;
    }

    // Occasional tiny archival film dust speck
    vec2 speckCell = floor(uv * vec2(18.0, 12.0));
    float speckRoll = hash12(speckCell + vec2(frameId * 5.3, frameId * 11.7));
    if (speckRoll > 0.994) {
      vec2 speckPos = fract(uv * vec2(18.0, 12.0)) - 0.5;
      float speck = smoothstep(0.11, 0.03, length(speckPos));
      col = mix(col, vec3(0.16, 0.14, 0.12), speck * 0.55);
    }

    // Classic iris / projector corner vignette (keeping center crisp & warm)
    float dist = length((uv - 0.5) * vec2(1.12, 1.08));
    float vig = smoothstep(0.95, 0.32, dist);
    col *= mix(0.68, 1.03, vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
