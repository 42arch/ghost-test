/**
 * Era 19 Deep-Space Ambient Floating Stardust Shaders.
 * Renders a restrained layer of fine floating stardust motes drifting slowly and
 * organically outward toward the screen edges across multiple depth strata.
 */

export const AMBIENT_STARDUST_VERTEX_SHADER = /* glsl */ `
  precision highp float;

  attribute vec2 aDustOrigin;   // Interior spawn position in NDC
  attribute vec4 aDriftMeta;    // (driftDirX, driftDirY, driftDist, speedHz)
  attribute vec4 aWanderMeta;   // (freqX, freqY, wanderAmp, phaseOffset)
  attribute vec3 aVisualMeta;   // (depth 0.22..1.0, tempBias 0..1, sizePx)

  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uGhostNdc;
  uniform float uFreezeSnap;
  uniform float uPixelRatio;
  uniform vec2 uPointerNdc;
  uniform float uPointerStrength;
  uniform float uPointerMode;

  varying float vAlpha;
  varying float vDepth;
  varying float vTemp;
  varying float vTwinkle;

  void main() {
    float flowTime = uTime * (1.0 - smoothstep(0.0, 0.75, uFreezeSnap));

    vec2 driftDir = aDriftMeta.xy;
    float driftDist = aDriftMeta.z;
    float speedHz = aDriftMeta.w;

    float freqX = aWanderMeta.x;
    float freqY = aWanderMeta.y;
    float wanderAmp = aWanderMeta.z;
    float phaseOffset = aWanderMeta.w;

    float depth = aVisualMeta.x;
    float tempBias = aVisualMeta.y;
    float sizePx = aVisualMeta.z;

    // Continuous serene outward lifecycle (birth in interior -> slow wander to screen edge -> soft dissolve)
    float p = fract(phaseOffset + flowTime * speedHz);
    float fadeIn = smoothstep(0.0, 0.20, p);
    float fadeOut = 1.0 - smoothstep(0.76, 1.0, p);
    float lifeEnv = fadeIn * fadeOut;

    float push = pow(p, 1.08) * driftDist;

    // Low-frequency organic zero-gravity wander
    float phi = phaseOffset * 6.2831853;
    float wx = (sin(flowTime * freqX + phi) * 0.62 + cos(flowTime * (freqY * 0.71) - phi * 1.3) * 0.38) * wanderAmp;
    float wy = (cos(flowTime * freqY + phi * 1.7) * 0.62 - sin(flowTime * (freqX * 0.67) + phi * 0.9) * 0.38) * wanderAmp;

    vec2 pos = aDustOrigin + vec2((driftDir.x * push + wx) / uAspect, driftDir.y * push + wy);

    // Subtle pointer wake whisper so floating dust responds gently if cursor glides through it
    if (uPointerStrength > 0.01 && uFreezeSnap < 0.85) {
      vec2 pRel = (pos - uPointerNdc) * vec2(uAspect, 1.0);
      float pR2 = dot(pRel, pRel) + 0.004;
      float pR = sqrt(pR2);
      vec2 pDir = pRel / pR;
      vec2 pTang = vec2(-pDir.y, pDir.x);
      float falloff = exp(-pR2 / 0.20) * uPointerStrength * (0.35 + 0.65 * depth) * (1.0 - uFreezeSnap);
      vec2 nudge = (pTang * (0.048 * uPointerMode) - pDir * (0.028 * uPointerMode)) * falloff;
      pos += vec2(nudge.x / uAspect, nudge.y);
    }

    // Softly fade near & beyond screen edges so dust dissolves smoothly into the cosmos
    float edgeFadeX = 1.0 - smoothstep(0.88, 1.06, abs(pos.x));
    float edgeFadeY = 1.0 - smoothstep(0.86, 1.06, abs(pos.y));
    float edgeFade = edgeFadeX * edgeFadeY;

    // Keep the Little Ghost's face sanctuary pristine
    vec2 gRel = (pos - uGhostNdc) * vec2(uAspect, 1.0);
    float ghostClear = mix(0.24, 1.0, smoothstep(0.11, 0.24, length(gRel)));

    // Gentle slow nocturnal shimmer (breathing starlight)
    float twinkle = 0.62 + 0.38 * sin(flowTime * (0.85 + freqX * 1.9) + phi * 3.1);

    // Atmospheric depth opacity: distant dust is whisper-faint, nearer motes gently catch starlight
    float depthAlpha = 0.24 + 0.44 * pow(depth, 0.90);
    float alpha = lifeEnv * edgeFade * ghostClear * twinkle * depthAlpha * (1.0 - smoothstep(0.05, 0.85, uFreezeSnap));

    gl_Position = vec4(pos, 0.0, 1.0);

    // Subtle depth-of-field bokeh growth as motes drift closer to edges
    float driftScale = 0.88 + 0.24 * p;
    gl_PointSize = sizePx * uPixelRatio * driftScale;

    vAlpha = alpha;
    vDepth = depth;
    vTemp = tempBias;
    vTwinkle = twinkle;
  }
`;

export const AMBIENT_STARDUST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying float vAlpha;
  varying float vDepth;
  varying float vTemp;
  varying float vTwinkle;

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    // Ultra-soft optical bokeh stardust profile (sharper pinpoint in deep space, softer halo nearer camera)
    float sharpness = mix(13.5, 8.2, vDepth);
    float core = smoothstep(0.16, 0.0, d) * mix(0.75, 0.48, vDepth);
    float halo = exp(-d * sharpness) * 0.72;
    float mist = exp(-d * 4.5) * 0.22 * vDepth;
    float shape = core + halo + mist;

    // Restrained nocturnal stardust palette matching Era 19 cosmos
    vec3 deepSapphire = vec3(0.56, 0.74, 0.98);
    vec3 glacialAqua = vec3(0.52, 0.86, 0.98);
    vec3 twilightLavender = vec3(0.72, 0.66, 0.98);
    vec3 champagneDust = vec3(0.98, 0.88, 0.68);
    vec3 moonlitPearl = vec3(0.94, 0.97, 1.0);

    vec3 col;
    if (vTemp < 0.45) {
      col = mix(deepSapphire, glacialAqua, vTemp / 0.45);
    } else if (vTemp < 0.80) {
      col = mix(glacialAqua, twilightLavender, (vTemp - 0.45) / 0.35);
    } else {
      col = mix(twilightLavender, champagneDust, (vTemp - 0.80) / 0.20);
    }

    // Subtle pearlescent core glint on brighter breath peaks
    col = mix(col, moonlitPearl, core * 0.36 * vTwinkle);
    // Distant dust cools slightly into the indigo atmosphere
    col = mix(deepSapphire, col, 0.40 + 0.60 * vDepth);

    gl_FragColor = vec4(col, shape * vAlpha);
  }
`;
