/**
 * Era 16 Dedicated Meteor Shower Particle System Shaders.
 * Renders multi-depth ballistic meteors radiating diagonally across the starry night sky
 * with blazing bolide heads, razor-tapered ionization streaks, and sparkling ablative ember wakes.
 */

export const METEOR_SHOWER_VERTEX_SHADER = /* glsl */ `
  precision highp float;

  attribute vec2 aMeteorOrigin;   // Ignition point in NDC
  attribute vec2 aMeteorDir;      // Normalized travel direction in aspect-corrected space
  attribute vec4 aMeteorTiming;   // (period, phaseOffset, duty, travelDist)
  attribute vec4 aMeteorTrail;    // (trailU, spread, trailLen, kind: 0=head, 1=coreTrail, 2=emberWake)
  attribute vec2 aMeteorDepth;    // (depth 0.24..1.0, tempBias 0..1)
  attribute float aMeteorPhase;   // Per-particle random phase 0..1
  attribute float aMeteorSize;    // Base point size scaled by depth

  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uGhostNdc;
  uniform float uFreezeSnap;
  uniform float uPixelRatio;
  uniform vec2 uPointerNdc;
  uniform float uPointerStrength;
  uniform float uPointerMode;
  uniform vec2 uPulseNdc;
  uniform float uPulseProgress;
  uniform float uPulseAmp;

  varying float vAlpha;
  varying float vTrailU;
  varying float vDepth;
  varying float vTemp;
  varying float vKind;
  varying float vSparkle;

  void main() {
    float flowTime = uTime * (1.0 - smoothstep(0.0, 0.75, uFreezeSnap));

    float period = aMeteorTiming.x;
    float phaseOffset = aMeteorTiming.y;
    float duty = aMeteorTiming.z;
    float travelDist = aMeteorTiming.w;

    float cycle = fract(flowTime / period + phaseOffset);
    if (cycle >= duty || uFreezeSnap > 0.96) {
      gl_Position = vec4(2.5, 2.5, 0.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vTrailU = 1.0;
      vDepth = 0.0;
      vTemp = 0.0;
      vKind = 0.0;
      vSparkle = 0.0;
      return;
    }

    float progress = cycle / duty;
    float trailU = aMeteorTrail.x;
    float spread = aMeteorTrail.y;
    float trailLen = aMeteorTrail.z;
    float kind = aMeteorTrail.w;
    float depth = aMeteorDepth.x;
    float tempBias = aMeteorDepth.y;

    // Smooth entry ignition -> blazing mid-streak -> graceful atmospheric burn-out
    float fadeIn = smoothstep(0.0, 0.14, progress);
    float fadeOut = 1.0 - smoothstep(0.66, 1.0, progress);
    float meteorEnv = fadeIn * fadeOut;

    // Slight ballistic deceleration curve; trail grows smoothly on entry so streak emerges naturally
    float travel = pow(progress, 0.92) * travelDist;
    float activeTrailLen = trailLen * smoothstep(0.0, 0.24, progress);

    vec2 dir = aMeteorDir;
    vec2 perp = vec2(-dir.y, dir.x);

    // Position along streak behind the meteoroid head
    float alongDist = travel - trailU * activeTrailLen;

    // Lateral dispersion: razor-tight at head & core streak, softly fanning in ablative ember wake
    float baseWidth;
    float lateralDrift = 0.0;
    if (kind < 0.5) {
      baseWidth = 0.0022 + depth * 0.0032;
    } else if (kind < 1.5) {
      baseWidth = (0.0014 + trailU * 0.0046) * (0.55 + depth * 0.65);
    } else {
      baseWidth = (0.0035 + pow(trailU, 0.85) * 0.0175) * (0.52 + depth * 0.68);
      lateralDrift = sin(trailU * 14.0 - flowTime * 6.5 + aMeteorPhase * 6.28318) * 0.0042 * trailU * depth;
    }

    vec2 offsetAspect = dir * alongDist + perp * (spread * baseWidth + lateralDrift);
    vec2 pos = aMeteorOrigin + vec2(offsetAspect.x / uAspect, offsetAspect.y);

    // Gentle interactive flutter when user pointer or click shockwave brushes past trailing embers
    float interactionBoost = 0.0;
    if (kind > 1.5 && uFreezeSnap < 0.85) {
      if (uPointerStrength > 0.01) {
        vec2 pRel = (pos - uPointerNdc) * vec2(uAspect, 1.0);
        float pR2 = dot(pRel, pRel) + 0.003;
        float pR = sqrt(pR2);
        vec2 pDir = pRel / pR;
        vec2 pTang = vec2(-pDir.y, pDir.x);
        float falloff = exp(-pR2 / 0.18) * uPointerStrength * (0.45 + 0.55 * depth);
        vec2 swirl = (pTang * (0.075 * uPointerMode) - pDir * (0.045 * uPointerMode)) * falloff;
        pos += vec2(swirl.x / uAspect, swirl.y);
        interactionBoost += falloff * 0.35;
      }
      if (uPulseAmp > 0.01) {
        vec2 wRel = (pos - uPulseNdc) * vec2(uAspect, 1.0);
        float wR = length(wRel) + 0.0001;
        float waveR = uPulseProgress * 1.24;
        float ring = exp(-pow((wR - waveR) / 0.11, 2.0)) * uPulseAmp;
        pos += (wRel / wR) * (ring * 0.065 * depth) * vec2(1.0 / uAspect, 1.0);
        interactionBoost += ring * 0.45;
      }
    }

    // Softly dim meteors passing directly behind the Little Ghost's face sanctuary so expression stays clear
    vec2 gRel = (pos - uGhostNdc) * vec2(uAspect, 1.0);
    float ghostClear = mix(0.28, 1.0, smoothstep(0.11, 0.25, length(gRel)));

    // Per-particle sparkle scintillation (especially lively on trailing embers)
    float flickerFreq = kind > 1.5 ? 19.0 : 9.0;
    float sparkle = 0.68 + 0.32 * sin(flowTime * flickerFreq + aMeteorPhase * 43.0 + trailU * 12.0);
    float emberFade = kind > 1.5 ? (1.0 - smoothstep(0.18, 1.0, trailU)) * (0.58 + 0.42 * sparkle) : 1.0;
    float coreFade = kind < 0.5
      ? 1.0
      : pow(max(0.0, 1.0 - trailU), kind < 1.5 ? 1.12 : 1.05);

    // Depth-based atmospheric perspective: distant meteors are whisper-soft, near bolides are crisp & bright
    float depthOpacity = 0.36 + 0.64 * pow(depth, 0.82);
    float alpha = meteorEnv * coreFade * emberFade * depthOpacity * ghostClear * (1.0 - smoothstep(0.05, 0.88, uFreezeSnap));
    alpha = clamp(alpha + interactionBoost * meteorEnv * 0.35, 0.0, 1.0);

    gl_Position = vec4(pos, 0.0, 1.0);

    float headBoost = kind < 0.5 ? (1.28 + 0.28 * meteorEnv) : 1.04;
    gl_PointSize = aMeteorSize * uPixelRatio * headBoost * (0.76 + 0.36 * meteorEnv);

    vAlpha = alpha;
    vTrailU = trailU;
    vDepth = depth;
    vTemp = tempBias;
    vKind = kind;
    vSparkle = sparkle;
  }
`;

export const METEOR_SHOWER_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying float vAlpha;
  varying float vTrailU;
  varying float vDepth;
  varying float vTemp;
  varying float vKind;
  varying float vSparkle;

  float sdMeteorBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  float sdMeteorCross(vec2 p, float r) {
    float h = sdMeteorBox(p, vec2(r, r * 0.13));
    float v = sdMeteorBox(p, vec2(r * 0.13, r));
    return min(h, v);
  }

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 p = gl_PointCoord - 0.5;
    float dist = length(p);
    if (dist > 0.5) discard;

    float dCircle = dist - 0.075;
    float dCross = sdMeteorCross(p, 0.40);

    // Near/mid meteoroid heads get a subtle 4-point diffraction star-glint; streaks stay silky round
    float isHead = 1.0 - step(0.5, vKind);
    float crossWeight = isHead * smoothstep(0.42, 0.88, vDepth) * 0.78;
    float sdf = mix(dCircle, min(dCircle, dCross), crossWeight);

    float core = smoothstep(0.032, -0.045, sdf);
    float halo = exp(-max(sdf, 0.0) * 14.2) * 0.78;
    float bloom = exp(-max(sdf, 0.0) * 5.8) * 0.34;
    float shape = core * 0.68 + halo + bloom;

    // Nocturnal cosmic palette harmonizing with Era 16 (blazing pearl head -> cyan-blue ionization -> violet/gold wake)
    vec3 incandescentPearl = vec3(0.96, 0.99, 1.0);
    vec3 glacialCyan = vec3(0.38, 0.84, 1.0);
    vec3 sapphireIris = vec3(0.58, 0.52, 0.98);
    vec3 champagneAmber = vec3(1.0, 0.82, 0.50);

    // Far meteors skew cooler silver-sapphire; near bolides glow hot pearl with cyan/champagne wake
    vec3 tailCool = mix(glacialCyan, sapphireIris, smoothstep(0.14, 0.86, vTrailU));
    vec3 tailWarm = mix(champagneAmber, sapphireIris, smoothstep(0.24, 0.90, vTrailU));
    vec3 streakCol = mix(tailCool, tailWarm, vTemp * 0.65);

    vec3 col;
    if (vKind < 0.5) {
      // Incandescent meteoroid head
      col = mix(mix(glacialCyan, champagneAmber, vTemp * 0.55), incandescentPearl, 0.58 + core * 0.42);
    } else if (vKind < 1.5) {
      // Ionized plasma core streak
      col = mix(incandescentPearl, streakCol, smoothstep(0.02, 0.28, vTrailU));
    } else {
      // Ablative ember sparks
      col = mix(champagneAmber, glacialCyan, smoothstep(0.18, 0.82, vTrailU) * (1.0 - vTemp * 0.48));
      col = mix(col, incandescentPearl, core * 0.34 * vSparkle);
    }

    // Distance atmospheric cooling
    col = mix(vec3(0.56, 0.72, 0.98), col, 0.35 + 0.65 * vDepth);

    float finalAlpha = shape * vAlpha * (vKind < 0.5 ? 0.98 : (vKind < 1.5 ? 0.88 : 0.78));
    gl_FragColor = vec4(col, finalAlpha);
  }
`;
