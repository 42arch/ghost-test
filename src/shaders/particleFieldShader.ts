/**
 * Era 19: Generative Curl-Noise GPU Particle Flow Field Shaders.
 * Renders tens of thousands of GPU-advected SDF soft-glowing particles using analytical 2D Curl Noise,
 * full-bleed silky luminous flow curtains that part gracefully around a calm ghost sanctuary via
 * analytical 2D potential-flow deflection, dynamic movement density tides, and the 19->20 CSS Box-Model snap.
 */

export const PARTICLE_FIELD_VERTEX_SHADER = /* glsl */ `
  precision highp float;

  attribute vec2 aSeed;        // Role-specific parametric seed
  attribute vec2 aNebulaSeed;  // Full-bleed silk flow-curtain parametric seed (uFlow, baseLaneY)
  attribute float aRibbon;     // 0.06..0.20 = deep ambient stardust, 0.52..1.0 = luminous silk ribbon core
  attribute vec2 aLife;        // Per-particle lifecycle (x = phaseOffset 0..1, y = lifeSpeed Hz)
  attribute vec2 aSnapTarget;  // (targetX, targetY) on crisp CSS box-model border for 19->20 transition
  attribute float aPhase;      // Per-particle random phase 0..1
  attribute float aRole;       // 0 = stream/silk flow, 1 = ghost mist, 2 = CSS box snap, 3 = ringed planet, 4 = jellyfish, 5 = sky-manta, 6 = nova stars
  attribute float aSize;       // Randomized base size (power-law distribution)

  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uGhostNdc;      // ghost position in NDC [-1, 1]
  uniform vec2 uGhostVel;      // ghost velocity vector in aspect-corrected space
  uniform vec2 uHandNdc;       // ghost accent anchor in NDC [-1, 1]
  uniform float uPathWake;     // 0..1 aerodynamic path perturbation along ghost trajectory
  uniform float uNebulaGather; // 0..1 harmonic alignment from scattered dust into sweeping silk flow curtains
  uniform float uNebulaDensity;// 0.58..1.36 dynamic density tide (silky condensed on hover, shifting on move)
  uniform float uVortex;       // 0..1 Bar-2 harmonic resonance intensity
  uniform float uFreezeSnap;   // 0..1 Special 19->20 freeze & snap into CSS box lines
  uniform float uPixelRatio;
  uniform vec2 uPointerNdc;      // Interactive user pointer in NDC [-1, 1]
  uniform float uPointerStrength;// 0 when inactive, ~0.72 hover, ~1.25 held
  uniform float uPointerMode;    // +1.0 = attract vortex, -1.0 = repel bloom
  uniform vec2 uPulseNdc;        // Expanding click shockwave center in NDC
  uniform float uPulseProgress;  // 0..1 wave radius progress
  uniform float uPulseAmp;       // 0..1 decaying wave amplitude

  varying float vEnergy;
  varying float vRole;
  varying float vPhase;
  varying float vSnap;
  varying float vTint;
  varying float vLife;
  varying float vSizeNorm;
  varying float vDensity;
  varying float vRibbon;

  // Smooth C-infinity analytical 2D Curl Noise (zero grid-cell fold seams!)
  float streamPotential(vec2 p, float t) {
    float a = sin(p.x * 1.65 + p.y * 1.15 + t * 0.34);
    float b = cos(p.x * 1.32 - p.y * 2.05 - t * 0.26);
    float c = sin(p.x * 2.75 + p.y * 2.20 + t * 0.42) * 0.46;
    float d = cos(p.x * 3.45 - p.y * 1.75 - t * 0.48) * 0.26;
    return a + b + c + d;
  }

  vec2 curlField(vec2 p, float t) {
    float eps = 0.028;
    vec2 q = p * 1.12 + vec2(t * 0.12, -t * 0.08);
    float dy = (streamPotential(q + vec2(0.0, eps), t) - streamPotential(q - vec2(0.0, eps), t)) / (2.0 * eps);
    float dx = (streamPotential(q + vec2(eps, 0.0), t) - streamPotential(q - vec2(eps, 0.0), t)) / (2.0 * eps);
    return vec2(dy, -dx) * 0.30;
  }

  void main() {
    float flowTime = uTime * (1.0 - smoothstep(0.0, 0.72, uFreezeSnap));

    // Per-particle stochastic lifecycle (birth -> peak -> fade -> respawn)
    float lifeCycle = fract(aLife.x + flowTime * aLife.y);
    float lifeEnv = pow(max(0.001, sin(lifeCycle * 3.14159265)), 0.75);
    float respawnDrift = (lifeCycle - 0.5) * 0.055;

    float velMag = length(uGhostVel);
    vec2 velDir = velMag > 0.001 ? uGhostVel / velMag : vec2(1.0, 0.0);
    vec2 velPerp = vec2(-velDir.y, velDir.x);

    vec2 pos = aSeed;
    float energy = 0.42;
    float tint = aPhase;
    float localDensity = 1.0;
    float ribbonVal = aRibbon;

    if (aRole < 0.5 || (aRole > 1.5 && aRole < 2.5)) {
      // --- State A: Organic Nocturnal Curl-Noise Stardust + Soft Path Wake (Bar 1 Entry) ---
      vec2 base = aSeed;
      base.x = mod(base.x + 1.32 + aPhase * 0.62 + flowTime * (0.088 + aPhase * 0.048), 2.64) - 1.32;
      base.y += sin(flowTime * 0.68 + base.x * 2.15 + aPhase * 1.9) * 0.06 + respawnDrift;

      vec2 c1 = curlField(base * vec2(uAspect * 0.56, 0.56), flowTime);
      vec2 p1 = base + c1 * 0.135;
      vec2 c2 = curlField(p1 * vec2(uAspect * 0.56, 0.56), flowTime + 0.45);
      vec2 chaosPos = p1 + c2 * 0.105;

      // Soft aerodynamic parting around the entering ghost + undulating silk ribbon wake behind it
      vec2 rel = (chaosPos - uGhostNdc) * vec2(uAspect, 1.0);
      float dist = length(rel) + 0.0001;
      float bowPart = exp(-dist * dist / 0.055) * (0.155 + 0.045 * uPathWake);
      chaosPos += (rel / dist) * vec2(bowPart / uAspect, bowPart);

      float backProj = dot(rel, -velDir);
      float latProj = dot(rel, velPerp);
      float wakeBand = smoothstep(-0.08, 0.12, backProj)
        * exp(-max(backProj, 0.0) * 2.05)
        * exp(-(latProj * latProj) / (0.022 + max(backProj, 0.0) * 0.085));
      float wakeRipple = sin(backProj * 14.5 - flowTime * 5.6 + aPhase * 2.2) * 0.052 * wakeBand * uPathWake;
      chaosPos += velPerp * wakeRipple * vec2(1.0 / uAspect, 1.0);

      // --- State B: Full-Bleed Luminous Silk Flow-Curtains + Calm Ghost Sanctuary (Bar 2 & 3) ---
      float u = mod(aNebulaSeed.x + 1.32 + flowTime * (0.095 + aRibbon * 0.045 + aPhase * 0.025), 2.64) - 1.32;
      float laneY = aNebulaSeed.y;

      // Dynamic ribbon tightness reacts smoothly to uNebulaDensity (silky & sculpted on hover, airier when moving)
      float densityTight = clamp(1.0 / sqrt(max(0.55, uNebulaDensity)), 0.84, 1.28);
      float silkWave = sin(u * 1.48 + laneY * 1.45 - flowTime * 0.46) * 0.195
                     + cos(u * 2.65 - laneY * 2.25 + flowTime * 0.30) * 0.068
                     + u * 0.11;
      float microBraid = sin(u * 4.4 + aPhase * 6.283 - flowTime * 0.95) * (0.018 * densityTight) * aRibbon;
      vec2 silkPos = vec2(u, laneY * (0.94 + (densityTight - 1.0) * 0.32) + (silkWave + microBraid) * (0.35 + 0.65 * aRibbon));

      // Gentle silk-curl breathing along the full-screen curtains
      vec2 silkCurl = curlField(silkPos * vec2(uAspect * 0.62, 0.62), flowTime * 0.72);
      silkPos += silkCurl * (0.038 + (1.0 - aRibbon) * 0.048);

      // 2D Analytical Potential-Flow Deflection around the Little Ghost Sanctuary!
      // Streamlines glide intimately around the ghost's aura like silk water around a pearl,
      // keeping the ghost crystal-clear while forming a delicate luminous rim sheath!
      vec2 gRel = (silkPos - uGhostNdc) * vec2(uAspect, 1.0);
      float gR2 = dot(gRel, gRel) + 0.002;
      float gR = sqrt(gR2);
      vec2 gDir = gRel / gR;

      float speedNorm = clamp(velMag * 2.1, 0.0, 1.0);
      float aheadAlign = dot(gDir, velDir);
      // Intimate, graceful sanctuary radius (tight on hover, gently responsive on move — never a huge void)
      float sanctuaryR = 0.195 + (1.26 - uNebulaDensity) * 0.055;

      // Smooth dipole flow-around deflection: parts streamlines organically around the ghost
      float deflect = (sanctuaryR * sanctuaryR) / (gR2 + sanctuaryR * sanctuaryR * 0.42);
      vec2 flowAround = gDir * (sanctuaryR * 0.56 * deflect);

      // Subtle silky glide along the sanctuary rim
      vec2 tang = vec2(-gDir.y, gDir.x);
      float rimSheath = exp(-pow((gR - sanctuaryR * 1.06) / 0.125, 2.0));
      float laminarCaress = sign(gRel.y + 0.0001) * -0.048 * rimSheath;
      flowAround += tang * laminarCaress;

      // Dynamic Movement Density Tide (Bar 3):
      // Ahead of moving ghost -> silky bow-wave compression (tighter ribbons, brighter champagne-cyan crest)
      // Behind moving ghost -> airy vertical fanning & dilution (softer twilight-iris stardust wake)
      float tideRange = exp(-gR * 0.92);
      float bowCompress = -max(0.0, aheadAlign) * speedNorm * 0.095 * tideRange;
      float wakeDilate = max(0.0, -aheadAlign) * speedNorm * 0.145 * tideRange;
      float wakeFanY = max(0.0, -aheadAlign) * speedNorm * (aPhase - 0.5) * 0.22 * tideRange;
      vec2 tideShift = gDir * (bowCompress + wakeDilate)
        + velPerp * (wakeFanY + sin(gR * 11.0 - flowTime * 4.2 + aPhase * 3.1) * 0.032 * max(0.0, -aheadAlign) * speedNorm * tideRange);

      silkPos += (flowAround + tideShift) * vec2(1.0 / uAspect, 1.0);

      // Smooth organic laminar blend from scattered curl stardust into full-bleed silk flow curtains
      float glideArc = sin(uNebulaGather * 3.1415926) * 0.055;
      pos = mix(chaosPos, silkPos, uNebulaGather) + vec2(0.0, glideArc * sin(aPhase * 6.283 + u * 2.0));

      // Local optical density & luminance hierarchy (velvety silk crests + sanctuary rim shine softly)
      localDensity = clamp(
        uNebulaDensity * (0.74 + aRibbon * 0.46 + rimSheath * 0.36 + aheadAlign * speedNorm * 0.42 * tideRange),
        0.46,
        1.52
      );
      float crestGlow = smoothstep(0.38, 1.0, aRibbon) * (0.55 + 0.45 * sin(u * 2.0 - flowTime * 0.78 + laneY * 2.6));
      float chaosEnergy = 0.28 + length(c2) * 0.48 + wakeBand * uPathWake * 0.58;
      float silkEnergy = (0.24 + aRibbon * 0.46 + crestGlow * 0.30 + rimSheath * 0.38) * (0.78 + localDensity * 0.24);
      energy = clamp(mix(chaosEnergy, silkEnergy, uNebulaGather), 0.0, 1.0);

      // Harmonious editorial color progression across ribbons (glacial cyan -> twilight iris -> champagne gold crest)
      float silkTint = clamp(0.14 + (laneY * 0.5 + 0.5) * 0.68 + sin(u * 1.45 - flowTime * 0.35) * 0.16, 0.0, 1.0);
      tint = mix(aPhase, silkTint, uNebulaGather);
      ribbonVal = mix(0.28, aRibbon, uNebulaGather);
    } else if (aRole < 1.5) {
      // Role 1: Silk-Fine Borderless Little Ghost Spirit Mist (crisp, airy, pearl-luminous inside its sanctuary)
      float ang = aPhase * 6.28318 + flowTime * (1.25 + aSeed.x * 0.45);
      vec2 local = aSeed;
      float hemWisp = smoothstep(-0.02, -0.16, local.y);
      local.x += sin(flowTime * 2.4 + local.y * 5.5 + aPhase * 3.2) * (0.005 + hemWisp * 0.011);
      local.y += cos(flowTime * 2.6 + local.x * 5.8) * 0.007;
      pos = uGhostNdc + local * vec2(1.0 / uAspect, 1.0) * (1.0 + uVortex * 0.035);
      energy = 0.72 + 0.22 * sin(ang * 2.0);
      ribbonVal = 1.0;
    } else if (aRole < 3.5) {
      // Role 3: Concrete Shape A — Tilted 3D Particle Ringed Planet, Cassini Rings & Moonlet (Left Cosmos)
      vec2 center = vec2(-0.64, 0.17);
      float spin = flowTime * 0.26;
      vec3 p3;
      if (aSeed.y < -1.4) {
        // Orbiting golden moonlet circling outside the outer ring
        float moonOrbit = spin * 1.45;
        vec3 moonCenter = vec3(cos(moonOrbit) * 0.44, 0.032 * sin(moonOrbit * 2.0), sin(moonOrbit) * 0.44);
        float theta = aSeed.x + spin * 2.0;
        float phi = (aSeed.y + 2.0) * 3.14159;
        float rMoon = 0.032;
        p3 = moonCenter + vec3(
          rMoon * cos(phi) * cos(theta),
          rMoon * sin(phi),
          rMoon * cos(phi) * sin(theta)
        );
        tint = 0.06;
        energy = 0.72 + 0.24 * max(0.0, cos(theta));
      } else if (aSeed.y < 0.0) {
        float theta = aSeed.x + spin;
        float phi = (aSeed.y + 0.5) * 3.14159;
        float rCore = 0.138;
        p3 = vec3(
          rCore * cos(phi) * cos(theta),
          rCore * sin(phi),
          rCore * cos(phi) * sin(theta)
        );
        tint = 0.18 + 0.62 * (p3.x / rCore * 0.5 + 0.5);
        energy = 0.56 + 0.42 * max(0.0, -p3.x / rCore * 0.6 + p3.y / rCore * 0.4);
      } else {
        float theta = aSeed.x + spin * (1.32 - aSeed.y * 1.35);
        float rad = aSeed.y * (1.0 + uNebulaGather * (1.0 - uNebulaDensity) * 0.05);
        float shimmer = sin(theta * 5.0 + flowTime * 1.5) * 0.0045;
        p3 = vec3(
          (rad + shimmer) * cos(theta),
          (aPhase - 0.5) * 0.0075,
          (rad + shimmer) * sin(theta)
        );
        tint = smoothstep(0.20, 0.38, rad);
        energy = 0.54 + 0.42 * (0.5 + 0.5 * sin(theta * 2.0 + flowTime));
      }

      float tx = 0.46;
      float tz = -0.30;
      float y1 = p3.y * cos(tx) - p3.z * sin(tx);
      float x2 = p3.x * cos(tz) - y1 * sin(tz);
      float y2 = p3.x * sin(tz) + y1 * cos(tz);

      float wake = (uVortex * 0.6 + uPathWake * 0.4) * 0.018 * sin(aSeed.x * 3.0 + flowTime * 3.4) * smoothstep(0.18, 0.38, max(0.0, aSeed.y));
      pos = center + vec2((x2 + wake) / uAspect, y2);
      ribbonVal = 0.88;
    } else if (aRole < 4.5) {
      // Role 4: Concrete Shape B — Bioluminescent Particle Star-Jellyfish (Right Cosmos)
      float pulse = sin(flowTime * 2.0);
      vec2 center = vec2(0.64, -0.06 + pulse * 0.020);
      float bellBreath = 1.0 + pulse * 0.07;
      vec2 local;

      if (aSeed.y >= 0.0) {
        float u = aSeed.x;
        float v = aSeed.y;
        float domeW = 0.155 * bellBreath;
        float domeH = 0.138 * (1.0 - pulse * 0.05);
        float arch = sqrt(max(0.0, 1.0 - u * u));
        float scallop = sin(u * 12.566) * 0.0075 * (1.0 - v);
        local.x = u * domeW;
        local.y = v * arch * domeH + scallop;
        tint = 0.25 + (1.0 - v) * 0.65;
        energy = 0.48 + 0.44 * (1.0 - v * 0.5);
      } else {
        float depth = -aSeed.y;
        float wave = sin(depth * 7.2 - flowTime * 3.0 + aSeed.x * 18.0) * (0.013 + depth * 0.030);
        // Tentacles sway gently along the sweeping harmonic silk current!
        float currentDrift = (uNebulaGather * 0.055 + uPathWake * 0.03) * depth * depth;
        local.x = aSeed.x * (0.138 * bellBreath) + wave + currentDrift;
        local.y = -depth * 0.32;
        tint = 0.52 + depth * 0.48;
        energy = (0.70 - depth * 0.42) * (0.76 + 0.24 * sin(depth * 9.5 - flowTime * 3.8));
      }

      float tilt = 0.22;
      vec2 tilted = vec2(
        local.x * cos(tilt) - local.y * sin(tilt),
        local.x * sin(tilt) + local.y * cos(tilt)
      );
      pos = center + tilted * vec2(1.0 / uAspect, 1.0);
      ribbonVal = 0.85;
    } else if (aRole < 5.5) {
      // Role 5: Majestic Celestial Sky-Manta (Upper-Right Cosmos)
      vec2 mCenter = vec2(0.57 + cos(flowTime * 0.30) * 0.055, 0.50 + sin(flowTime * 0.38) * 0.032);
      float flapPhase = flowTime * 2.25;
      float mKind = aNebulaSeed.x;
      float mSub = aNebulaSeed.y;
      vec2 mLocal = vec2(0.0);

      if (mKind > 3.5) {
        // Delicate wingtip starlight ribbons trailing off left/right wingtips
        float side = aSeed.x; // -1 or +1
        float d = aSeed.y;    // 0 .. 1 behind tip
        float tipFlap = sin(flapPhase - 2.65) * 0.044;
        float trailWave = sin(d * 8.0 - flapPhase * 1.1 + side * 1.4) * 0.022 * d;
        float tipX = -0.080 - d * 0.24;
        float tipY = side * (0.215 - d * 0.028) + tipFlap * 0.8 + trailWave + mSub * (0.004 + d * 0.012);
        mLocal = vec2(tipX - side * 0.036, tipY * 0.74 + tipFlap * 0.55);
        tint = 0.72 + d * 0.26;
        energy = (1.0 - d * 0.76) * 0.76;
      } else if (mKind > 2.5) {
        // Long sinuous celestial whip tail streaming behind central body
        float d = aSeed.y;
        float wave = sin(d * 7.2 - flapPhase * 1.05) * (0.012 + d * 0.024);
        float width = (1.0 - d * 0.72) * 0.011;
        mLocal = vec2(-0.105 - d * 0.265, wave + aSeed.x * width);
        tint = 0.54 + d * 0.44;
        energy = (1.0 - d * 0.56) * 0.86;
      } else {
        // Sweeping sculpted crescent wings, forward cephalic horns, dorsal spine & bioluminescent chevrons
        float s = aSeed.x; // -1..+1 across wingspan
        float c = aSeed.y; // -1 (trailing scallop) .. +1 (leading edge)
        float absS = abs(s);

        float hornPeak = exp(-pow((absS - 0.155) / 0.052, 2.0)) * 0.046;
        float browDip = exp(-pow(absS / 0.075, 2.0)) * 0.018;
        float leadX = 0.098 - browDip + hornPeak - pow(absS, 1.42) * 0.178;
        float pelvicBulge = exp(-pow((absS - 0.11) / 0.085, 2.0)) * 0.032;
        float scallop = sin(absS * 3.14159265) * 0.042;
        float trailX = min(-0.108 - pelvicBulge + scallop + pow(absS, 1.65) * 0.026, leadX - 0.004);

        float wingX = mix(trailX, leadX, c * 0.5 + 0.5);
        // Organic traveling wing-beat wave from root to upturned wingtips + chord flex
        float flap = sin(flapPhase - absS * 2.55 - (1.0 - c) * 0.45) * 0.044 * pow(absS, 1.12);
        float wingY = s * 0.215 + flap * 0.42 - absS * 0.012;

        // Graceful 3/4 soaring perspective projection so crescent arch + twin horns read clearly
        float domeArch = (1.0 - absS * absS) * (1.0 - c * c * 0.45) * 0.016;
        mLocal = vec2(
          wingX - s * 0.038,
          wingY * 0.74 + flap + domeArch + (wingX - 0.01) * 0.17
        );

        if (mKind > 1.5) {
          // Luminous dorsal spine & bioluminescent shoulder chevron markings
          tint = mSub > 0.75 ? 0.06 : 0.20 + absS * 0.30;
          energy = mSub > 0.75 ? 0.96 : 0.86;
        } else if (mKind > 0.5) {
          // Crisp feathered leading edge & cephalic horn contour
          tint = 0.12 + absS * 0.52 + (1.0 - mSub) * 0.22;
          energy = 0.76 + mSub * 0.22;
        } else {
          // Velvety translucent wing membrane interior
          tint = 0.34 + absS * 0.54;
          energy = 0.44 + (1.0 - absS) * 0.24;
        }
      }

      float mHeading = 2.66 + sin(flowTime * 0.30) * 0.04; // soaring gracefully up-left
      vec2 mRot = vec2(
        mLocal.x * cos(mHeading) - mLocal.y * sin(mHeading),
        mLocal.x * sin(mHeading) + mLocal.y * cos(mHeading)
      );
      pos = mCenter + mRot * vec2(1.0 / uAspect, 1.0);
      ribbonVal = 0.94;
    } else {
      // Role 6: Single Pair of Sculpted Diffraction-Spike Nova Stars + Constellation Bridge (Lower-Left Cosmos)
      vec2 star0 = vec2(-0.48, -0.44);
      vec2 star1 = vec2(-0.27, -0.34);

      if (aNebulaSeed.x > 6.5) {
        float t = aSeed.x;
        vec2 linkDir = normalize(star1 - star0);
        vec2 linkPerp = vec2(-linkDir.y, linkDir.x);
        vec2 basePt = mix(star0, star1, t);
        float pulse = 0.65 + 0.35 * sin(flowTime * 2.2 - t * 6.283);
        pos = basePt + linkPerp * (aSeed.y * 0.0024) * vec2(1.0 / uAspect, 1.0);
        tint = 0.35 + t * 0.45;
        energy = 0.58 * pulse;
        ribbonVal = 0.88;
      } else {
        float starIdx = aNebulaSeed.y;
        vec2 sCenter = starIdx < 0.5 ? star0 : star1;
        float sScale = starIdx < 0.5 ? 1.06 : 0.88;
        float twinkle = 0.88 + 0.14 * sin(flowTime * 2.4 + starIdx * 1.7);
        float sDriftY = sin(flowTime * 0.95 + starIdx * 1.9) * 0.006;
        vec2 sLocal = vec2(0.0);
        float kind = aNebulaSeed.x;

        if (kind < 2.5) {
          sLocal = aSeed * (0.015 * sScale * twinkle);
          tint = 0.03;
          energy = 0.96;
        } else if (kind < 4.5) {
          float along = aSeed.x * 0.088 * sScale * twinkle;
          float taper = (1.0 - abs(aSeed.x) * 0.88) * 0.0036 * sScale;
          float perp = aSeed.y * taper;
          sLocal = kind < 3.5 ? vec2(perp, along) : vec2(along, perp);
          tint = 0.08 + abs(aSeed.x) * 0.52;
          energy = (0.94 - abs(aSeed.x) * 0.52) * twinkle;
        } else {
          float along = aSeed.x * 0.038 * sScale * twinkle;
          float taper = (1.0 - abs(aSeed.x) * 0.85) * 0.0026 * sScale;
          float perp = aSeed.y * taper;
          vec2 rRaw = vec2(along, perp);
          float ang = kind < 5.5 ? 0.785398 : -0.785398;
          sLocal = vec2(rRaw.x * cos(ang) - rRaw.y * sin(ang), rRaw.x * sin(ang) + rRaw.y * cos(ang));
          tint = 0.14 + abs(aSeed.x) * 0.58;
          energy = (0.84 - abs(aSeed.x) * 0.45) * twinkle;
        }

        pos = sCenter + vec2(0.0, sDriftY) + sLocal * vec2(1.0 / uAspect, 1.0);
        ribbonVal = 0.94;
      }
    }

    // Interactive User Force Field (swirling attract vortex / luminous repel bloom + click shockwave)
    bool isMantaTrail = (aRole > 4.5 && aRole < 5.5 && aNebulaSeed.x > 2.5);
    if (uPointerStrength > 0.01 && uFreezeSnap < 0.85) {
      float interactMask = (aRole > 0.5 && aRole < 1.5)
        ? 0.16
        : (isMantaTrail ? 0.54 : (aRole > 2.5 ? 0.20 : 1.0));
      vec2 pRel = (pos - uPointerNdc) * vec2(uAspect, 1.0);
      float pR2 = dot(pRel, pRel) + 0.0025;
      float pR = sqrt(pR2);
      vec2 pDir = pRel / pR;
      vec2 pTang = vec2(-pDir.y, pDir.x);

      float fieldFalloff = exp(-pR2 / 0.24) * uPointerStrength * interactMask * (1.0 - uFreezeSnap);
      // Tangential swirl + radial pull (attract) or radial push (repel)
      vec2 swirlForce = pTang * (0.21 * uPointerMode) - pDir * (0.165 * uPointerMode);
      pos += swirlForce * fieldFalloff * vec2(1.0 / uAspect, 1.0);
      energy = clamp(energy + fieldFalloff * 0.62, 0.0, 1.0);
      localDensity = clamp(localDensity + fieldFalloff * 0.45, 0.46, 1.75);
    }

    if (uPulseAmp > 0.01 && uFreezeSnap < 0.85) {
      float pulseMask = (aRole > 0.5 && aRole < 1.5)
        ? 0.22
        : (isMantaTrail ? 0.64 : (aRole > 2.5 ? 0.24 : 1.0));
      vec2 wRel = (pos - uPulseNdc) * vec2(uAspect, 1.0);
      float wR = length(wRel) + 0.0001;
      vec2 wDir = wRel / wR;
      float waveRadius = uPulseProgress * 1.24;
      float ringBand = exp(-pow((wR - waveRadius) / 0.11, 2.0));
      float wavePush = ringBand * uPulseAmp * 0.185 * pulseMask * (1.0 - uFreezeSnap);
      vec2 wTang = vec2(-wDir.y, wDir.x);
      pos += (wDir * wavePush + wTang * wavePush * 0.52 * uPointerMode) * vec2(1.0 / uAspect, 1.0);
      energy = clamp(energy + ringBand * uPulseAmp * 0.72, 0.0, 1.0);
    }

    // Special 14 -> 15 Qualitative Transition:
    // Snap Role 2 into crisp CSS Box-Model border; softly calm background sculptures
    if (uFreezeSnap > 0.001) {
      vec2 snapWorld = uGhostNdc + aSnapTarget * vec2(1.0 / uAspect, 1.0);
      float snapWeight = (aRole > 1.5 && aRole < 2.5)
        ? smoothstep(0.02, 0.85, uFreezeSnap)
        : (aRole > 0.5 && aRole < 1.5
            ? smoothstep(0.15, 0.95, uFreezeSnap) * 0.48
            : smoothstep(0.28, 0.98, uFreezeSnap) * 0.22);
      pos = mix(pos, snapWorld, snapWeight);
      energy = mix(energy, 1.0, snapWeight * 0.85);
    }

    gl_Position = vec4(pos, 0.0, 1.0);

    // Lifecycle & Size Randomness:
    // Structured figures keep stable visibility (0.70..1.0), while silk/ambient particles breathe richly (0.30..1.0)
    float isStructured = (aRole > 0.5 && aRole < 1.5) || (aRole > 2.5) ? 1.0 : 0.0;
    float lifeVis = mix(0.30 + 0.70 * lifeEnv, 0.70 + 0.30 * lifeEnv, isStructured);
    lifeVis = mix(lifeVis, 1.0, uFreezeSnap);

    float isBoxSnap = (aRole > 1.5 && aRole < 2.5) ? 1.0 : 0.0;
    float lifeSizeScale = mix(0.64 + 0.54 * lifeEnv, 1.0, uFreezeSnap);
    float snapSize = isBoxSnap > 0.5
      ? mix(aSize * lifeSizeScale, 3.2, uFreezeSnap)
      : mix(aSize * lifeSizeScale, aSize * 0.75, uFreezeSnap);
    gl_PointSize = snapSize * uPixelRatio * (0.82 + energy * 0.38);

    vEnergy = energy;
    vRole = aRole;
    vPhase = aPhase;
    vSnap = uFreezeSnap;
    vTint = tint;
    vLife = lifeVis;
    vSizeNorm = clamp((aSize - 0.85) / 2.4, 0.0, 1.0);
    vDensity = localDensity;
    vRibbon = ribbonVal;
  }
`;

export const PARTICLE_FIELD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying float vEnergy;
  varying float vRole;
  varying float vPhase;
  varying float vSnap;
  varying float vTint;
  varying float vLife;
  varying float vSizeNorm;
  varying float vDensity;
  varying float vRibbon;

  // 2D Signed Distance Field Primitives for Soft Glowing Particles
  float sdCircle(vec2 p, float r) {
    return length(p) - r;
  }

  float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  float sdStarCross(vec2 p, float r) {
    float h = sdBox(p, vec2(r, r * 0.13));
    float v = sdBox(p, vec2(r * 0.13, r));
    return min(h, v);
  }

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float distCenter = length(p);
    if (distCenter > 0.5) discard;

    // SDF shape: pinpoint circular stardust core blended with subtle 4-point star glint on larger hero motes
    float dCircle = sdCircle(p, 0.080);
    float dStar = sdStarCross(p, 0.34);
    float starWeight = smoothstep(0.48, 0.94, vSizeNorm) * smoothstep(0.48, 0.96, vLife) * (1.0 - vSnap);
    float sdf = mix(dCircle, min(dCircle, dStar), starWeight * 0.72);

    // Multi-band SDF optical falloff: crisp luminous core + silky inner halo + soft atmospheric bloom
    float core = smoothstep(0.030, -0.052, sdf);
    float innerHalo = exp(-max(sdf, 0.0) * 16.0) * 0.72;
    float outerBloom = exp(-max(sdf, 0.0) * 6.8) * 0.28;
    float sdfGlow = core * 0.58 + innerHalo + outerBloom;

    // Crisp CSS Box-Model square SDF for the 19->20 snap transition
    float isBoxSnap = (vRole > 1.5 && vRole < 2.5) ? 1.0 : 0.0;
    float boxSdf = sdBox(p, vec2(0.24));
    float crispBox = smoothstep(0.055, -0.045, boxSdf);
    float shape = isBoxSnap > 0.5 ? mix(sdfGlow, crispBox, vSnap) : sdfGlow;

    // Curated Nocturnal Gallery Palette (refined, restrained, pearlescent — zero garish neon blowout)
    vec3 glacialCyan = vec3(0.38, 0.76, 0.96);
    vec3 seafoamMint = vec3(0.46, 0.90, 0.92);
    vec3 twilightIris = vec3(0.66, 0.54, 0.94);
    vec3 champagneGold = vec3(0.98, 0.84, 0.58);
    vec3 moonlitPearl = vec3(0.92, 0.97, 1.0);
    vec3 cssCyan = vec3(0.32, 0.84, 0.98);

    vec3 col;
    float baseAlpha;

    if (vRole > 0.5 && vRole < 1.5) {
      // Role 1: Silk-fine borderless moonlit stardust spirit
      col = mix(glacialCyan, moonlitPearl, 0.78);
      col = mix(col, champagneGold, core * 0.14);
      baseAlpha = (0.28 + vEnergy * 0.16) * vLife;
    } else if (vRole > 2.5 && vRole < 3.5) {
      // Role 3: Tilted Ringed Planet & Moonlet (champagne gold core -> glacial cyan & twilight iris rings)
      col = mix(champagneGold, mix(glacialCyan, twilightIris, vPhase), smoothstep(0.16, 0.86, vTint));
      baseAlpha = (0.44 + vEnergy * 0.42) * vLife * (1.0 - vSnap * 0.82);
    } else if (vRole > 3.5 && vRole < 4.5) {
      // Role 4: Bioluminescent Jellyfish (seafoam mint dome -> twilight iris trailing tentacles)
      col = mix(seafoamMint, twilightIris, smoothstep(0.22, 0.90, vTint));
      baseAlpha = (0.36 + vEnergy * 0.36) * vLife * (1.0 - vSnap * 0.82);
    } else if (vRole > 4.5 && vRole < 5.5) {
      // Role 5: Majestic Celestial Sky-Manta (luminous seafoam-pearl spine & leading edge -> sapphire-cyan wings -> twilight-iris & gold-glint wingtips)
      vec3 mantaCore = mix(moonlitPearl, seafoamMint, 0.45);
      vec3 mantaMid = mix(glacialCyan, seafoamMint, 0.35);
      vec3 mantaEdge = mix(twilightIris, champagneGold, vPhase * 0.38);
      col = mix(mantaCore, mantaMid, smoothstep(0.08, 0.48, vTint));
      col = mix(col, mantaEdge, smoothstep(0.45, 0.94, vTint));
      col = mix(col, moonlitPearl, core * 0.42);
      baseAlpha = (0.44 + vEnergy * 0.48) * vLife * (1.0 - vSnap * 0.82);
    } else if (vRole > 5.5) {
      // Role 6: Sculpted Diffraction-Spike Nova Star Pair + Constellation Bridge
      col = mix(champagneGold, mix(glacialCyan, twilightIris, vPhase * 0.45), smoothstep(0.10, 0.82, vTint));
      col = mix(col, moonlitPearl, core * 0.48);
      baseAlpha = (0.46 + vEnergy * 0.46) * vLife * (1.0 - vSnap * 0.82);
    } else {
      // Role 0 & 2: Sweeping Silk Flow Curtains & Deep-Field Cosmic Stardust
      col = mix(glacialCyan, twilightIris, smoothstep(0.10, 0.90, vTint));
      // Warm champagne starlight glints along the silky luminous crests & bow-wave highlights
      float goldAccent = smoothstep(0.46, 0.92, vEnergy) * (0.38 + vRibbon * 0.52);
      col = mix(col, champagneGold, goldAccent * 0.78);
      col = mix(col, moonlitPearl, core * 0.38);

      if (isBoxSnap > 0.5) {
        col = mix(col, cssCyan, vSnap);
        baseAlpha = mix((0.32 + vEnergy * 0.34) * vLife, 0.92, vSnap);
      } else {
        col = mix(col, cssCyan, vSnap * 0.35);
        float densityVis = clamp(0.76 + vDensity * 0.26, 0.65, 1.22);
        float ribbonBoost = mix(0.78, 1.18, vRibbon);
        baseAlpha = (0.25 + vEnergy * 0.38) * vLife * densityVis * ribbonBoost * (1.0 - vSnap * 0.42);
      }
    }

    float alpha = shape * baseAlpha;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Velvet midnight-indigo backdrop with subtle full-bleed sweeping aurora veils
 * rendered behind the additive GPU SDF particle flow field.
 */
export const PARTICLE_BACKDROP_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uGhostNdc;
  uniform float uVortex;
  uniform float uNebulaGather;
  uniform float uNebulaDensity;
  uniform float uFreezeSnap;
  uniform float uAspect;
  uniform vec2 uPointerNdc;
  uniform float uPointerStrength;
  uniform float uPointerMode;
  uniform vec2 uPulseNdc;
  uniform float uPulseProgress;
  uniform float uPulseAmp;

  varying vec2 vUv;

  float bdHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float bdNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(bdHash(i), bdHash(i + vec2(1.0, 0.0)), u.x),
      mix(bdHash(i + vec2(0.0, 1.0)), bdHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec2 dGhost = (ndc - uGhostNdc) * vec2(uAspect, 1.0);
    float gDist = length(dGhost);

    // Deep velvet midnight cosmos transitioning subtly toward DevTools dark slate on 19->20 snap
    vec3 cosmosDeep = vec3(0.020, 0.028, 0.064);
    vec3 cosmosMid = vec3(0.044, 0.072, 0.150);
    vec3 devSlate = vec3(0.095, 0.112, 0.145);

    float radial = exp(-length(ndc * vec2(0.72, 0.96)) * 0.85);
    vec3 col = mix(cosmosDeep, cosmosMid, radial);

    // Full-bleed sweeping silk aurora veil echoing the particle flow ribbons (NO abrupt circular blob!)
    float flowCurveA = sin(ndc.x * 1.48 - uTime * 0.46) * 0.195 + ndc.x * 0.11;
    float flowCurveB = cos(ndc.x * 2.15 + uTime * 0.28) * 0.16 - 0.22 + ndc.x * 0.10;
    float veilWidth = 0.26 + (1.30 - uNebulaDensity) * 0.14;
    float veilA = exp(-pow((ndc.y - flowCurveA) / veilWidth, 2.0));
    float veilB = exp(-pow((ndc.y - flowCurveB) / (veilWidth * 1.25), 2.0));
    float silkTex = bdNoise(ndc * vec2(3.0, 2.2) + vec2(uTime * 0.09, -uTime * 0.04));
    float veilMask = (0.36 + uNebulaGather * 0.56) * (1.0 - uFreezeSnap * 0.82);

    col += vec3(0.045, 0.125, 0.225) * veilA * (0.55 + 0.45 * silkTex) * veilMask;
    col += vec3(0.088, 0.056, 0.165) * veilB * (0.50 + 0.50 * silkTex) * veilMask;

    // Whisper-soft atmospheric glow behind ringed planet (left), jellyfish (right), & sky-manta (upper-right)
    vec2 dPlanet = (ndc - vec2(-0.64, 0.17)) * vec2(uAspect, 1.0);
    vec2 dJelly = (ndc - vec2(0.64, -0.06)) * vec2(uAspect, 1.0);
    vec2 mCenterPos = vec2(0.57 + cos(uTime * 0.30) * 0.055, 0.50 + sin(uTime * 0.38) * 0.032);
    vec2 dManta = (ndc - mCenterPos) * vec2(uAspect, 1.0);
    float planetGlow = exp(-dot(dPlanet, dPlanet) / 0.105);
    float jellyGlow = exp(-dot(dJelly, dJelly) / 0.105);
    float mantaGlow = exp(-dot(dManta, dManta) / 0.068);
    float objectGlowMask = 1.0 - uFreezeSnap * 0.82;
    col += vec3(0.15, 0.105, 0.19) * planetGlow * objectGlowMask;
    col += vec3(0.045, 0.155, 0.205) * jellyGlow * objectGlowMask;
    col += vec3(0.036, 0.128, 0.195) * mantaGlow * objectGlowMask;

    // Calm, wide-feathered moonlit aura around the ghost sanctuary (no hard ring!)
    float aura = exp(-gDist * gDist / (0.14 + uVortex * 0.08));
    col += vec3(0.055, 0.135, 0.235) * aura * (0.30 + uVortex * 0.24) * (1.0 - uFreezeSnap * 0.6);

    // Interactive cursor luminous nebula glow & click shockwave aurora ring
    if (uPointerStrength > 0.01) {
      vec2 dPtr = (ndc - uPointerNdc) * vec2(uAspect, 1.0);
      float ptrGlow = exp(-dot(dPtr, dPtr) / 0.105) * uPointerStrength * (1.0 - uFreezeSnap * 0.8);
      vec3 ptrTint = uPointerMode > 0.0 ? vec3(0.11, 0.28, 0.42) : vec3(0.32, 0.20, 0.28);
      col += ptrTint * ptrGlow * 0.72;
    }
    if (uPulseAmp > 0.01) {
      vec2 dPulse = (ndc - uPulseNdc) * vec2(uAspect, 1.0);
      float pr = length(dPulse);
      float ring = exp(-pow((pr - uPulseProgress * 1.24) / 0.075, 2.0)) * uPulseAmp * (1.0 - uFreezeSnap * 0.8);
      vec3 ringTint = uPointerMode > 0.0 ? vec3(0.24, 0.56, 0.76) : vec3(0.66, 0.48, 0.28);
      col += ringTint * ring * 0.62;
    }

    // Subtle crisp DevTools cyan grid emerging faintly as particles freeze into CSS lines
    if (uFreezeSnap > 0.1) {
      vec2 gridUv = fract(vUv * vec2(32.0, 18.0));
      float line = step(0.96, gridUv.x) + step(0.96, gridUv.y);
      col = mix(col, devSlate, uFreezeSnap * 0.65);
      col += vec3(0.18, 0.56, 0.72) * clamp(line, 0.0, 1.0) * uFreezeSnap * 0.14;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;
