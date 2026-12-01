/**
 * Single-WebGL2 Master Compositor GLSL Shaders.
 * Performs real-time dual-media cross-frame masking (left panel vs. right panel),
 * physical border material rendering, crossing refraction ripple, edge starlight bursts,
 * and scene-specific optical post-effects (Scene 8 film grain flicker, Scene 9 neon glow & scanlines).
 */

export const COMPOSITOR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const COMPOSITOR_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTexLeft;
  uniform sampler2D uTexRight;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uSplitX;        // 0..1 screen X of dividing border (>1 means all left, <0 means all right)
  uniform float uZoom;          // 1.0 normal, ~1.042 during downbeat crossing push-in
  uniform vec2 uGhostPos;       // normalized (0..1, 0..1 bottom-up UV)
  uniform float uRippleProgress;// 0..1 expanding ripple ring
  uniform float uSparkIntensity;// 0..1 peak at exact crossing beat
  uniform vec3 uBorderColor;
  uniform vec3 uRippleColor;
  uniform float uBorderKind;    // 0:clay..11:studio-slate, 12:gilt-vellum, 13:tiktok-bezel
  uniform float uSpecialMode;   // 0:normal, 1:9->10 neon-to-wireframe, 2:13->14 particles-to-css
  uniform float uHasBorder;     // 1.0 when border is visible on screen
  uniform float uLeftEffect;    // 0:none, 1:scene8 film grain flicker, 2:scene9 neon halo + scanlines
  uniform float uRightEffect;   // 0:none, 1:scene8 film grain flicker, 2:scene9 neon halo + scanlines

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec3 sampleActiveSide(vec2 p, float maskRight) {
    vec2 clamped = clamp(p, 0.001, 0.999);
    vec3 l = texture2D(uTexLeft, clamped).rgb;
    vec3 r = texture2D(uTexRight, clamped).rgb;
    return mix(l, r, maskRight);
  }

  vec3 extractNeonBright(vec3 c) {
    float maxC = max(c.r, max(c.g, c.b));
    float minC = min(c.r, min(c.g, c.b));
    float chroma = maxC - minC;
    float luma = dot(c, vec3(0.299, 0.587, 0.114));
    float gate = smoothstep(0.26, 0.78, maxC) * (0.48 + 1.05 * chroma + 0.35 * luma);
    return c * gate;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);

    // Subtle downbeat zoom push-in around screen center
    vec2 uv = (vUv - 0.5) / max(0.5, uZoom) + 0.5;

    // Aspect-corrected distance to crossing impact point (uSplitX, uGhostPos.y)
    vec2 impact = vec2(uSplitX, uGhostPos.y);
    vec2 delta = (uv - impact) * vec2(aspect, 1.0);
    float dist = length(delta);

    // Subtle crossing refraction ripple along the border downbeat
    float rippleRadius = uRippleProgress * 0.42;
    float rippleBand = exp(-pow((dist - rippleRadius) / 0.038, 2.0)) * (1.0 - uRippleProgress) * uSparkIntensity;
    vec2 dir = dist > 0.0001 ? delta / dist : vec2(1.0, 0.0);
    vec2 refractedUv = clamp(uv + dir * rippleBand * 0.014, 0.001, 0.999);

    // Sample left and right media surfaces
    vec4 colLeft = texture2D(uTexLeft, refractedUv);
    vec4 colRight = texture2D(uTexRight, refractedUv);

    // Sharp stencil-like dual-media split at uSplitX (anti-aliased over 1.5px)
    float aa = 1.5 / max(1.0, uResolution.x);
    float maskRight = smoothstep(uSplitX - aa, uSplitX + aa, uv.x);
    vec3 color = mix(colLeft.rgb, colRight.rgb, maskRight);

    // Keep top-left corner stamp typography extra legible while allowing natural optical continuity
    float stampGuard = (1.0 - smoothstep(0.24, 0.29, uv.x)) * smoothstep(0.81, 0.86, uv.y);
    float effectWeight = 1.0 - stampGuard * 0.68;

    // Select active per-pixel optical post-effect based on which panel owns this side of uSplitX
    float activeEffect = mix(uLeftEffect, uRightEffect, maskRight);

    // Scene 8 (panel 7): Analog Film Grain Flicker, Stochastic Dust Specks & Exposure Breathing
    if (activeEffect > 0.5 && activeEffect < 1.5) {
      float frameStep = floor(uTime * 16.0);
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      float midtoneMask = 0.42 + 0.58 * (1.0 - abs(luma * 2.0 - 1.0));

      // Fine silver-halide emulsion grain + subtle organic blotch variation
      vec2 grainCoord = floor(uv * uResolution * 0.72);
      float fineGrain = hash12(grainCoord + vec2(frameStep * 19.3, frameStep * 43.1)) - 0.5;
      float coarseGrain = noise2D(uv * vec2(26.0 * aspect, 26.0) + vec2(frameStep * 2.1, frameStep * 3.7)) - 0.5;
      float grainDelta = (fineGrain * 0.068 + coarseGrain * 0.036) * midtoneMask * effectWeight;

      // Subtle analog projector gate exposure breathing
      float flicker = 1.0 + (0.020 * sin(uTime * 13.5) + 0.014 * (hash12(vec2(frameStep, 5.7)) - 0.5)) * effectWeight;
      color = color * flicker + vec3(grainDelta * 1.02, grainDelta * 0.99, grainDelta * 0.92);

      // Sparse stochastic vintage film dust specks & tiny frame hairlines
      vec2 dustGrid = floor(uv * vec2(170.0 * aspect, 170.0));
      float dustRand = hash12(dustGrid + vec2(frameStep * 7.13, frameStep * 13.7));
      vec2 dustLocal = fract(uv * vec2(170.0 * aspect, 170.0)) - 0.5;
      float speckShape = smoothstep(0.36, 0.06, length(dustLocal));
      if (dustRand > 0.9974) {
        color += vec3(0.24, 0.21, 0.16) * speckShape * effectWeight;
      } else if (dustRand < 0.0020) {
        color *= 1.0 - 0.34 * speckShape * effectWeight;
      }

      // Occasional fleeting vertical film hairline scratch
      float scratchGate = step(0.68, hash12(vec2(floor(uTime * 10.0), 11.3)));
      float scratchX = 0.12 + 0.76 * hash12(vec2(floor(uTime * 10.0), 29.1));
      float scratchLine = exp(-abs(uv.x - scratchX) * uResolution.x * 0.85) * scratchGate * effectWeight;
      color = mix(color, vec3(0.96, 0.92, 0.84), scratchLine * 0.16);

      // Gentle warm archival negative edge vignette
      float vigDist = length((uv - 0.5) * vec2(aspect * 0.82, 1.0));
      float vig = smoothstep(0.48, 0.95, vigDist);
      color *= mix(1.0, 0.90, vig * 0.65 * effectWeight);
    }

    // Scene 9 (panel 8): Dynamic Anisotropic Neon Glow, Retro Scanlines & Phosphor Sweep
    if (activeEffect > 1.5) {
      vec2 px = 1.0 / max(vec2(1.0), uResolution);

      // Subtle optical edge chromatic micro-dispersion
      float edgeRad = length(uv - 0.5);
      float shift = (0.4 + edgeRad * 1.5) * px.x * effectWeight;
      float rShift = sampleActiveSide(refractedUv + vec2(shift, 0.0), maskRight).r;
      float bShift = sampleActiveSide(refractedUv - vec2(shift, 0.0), maskRight).b;
      color.r = mix(color.r, rShift, 0.32 * effectWeight);
      color.b = mix(color.b, bShift, 0.32 * effectWeight);

      // Anisotropic 8-tap bright-pass dynamic neon bloom around lit tubes & reflections
      vec3 bloom = vec3(0.0);
      bloom += extractNeonBright(sampleActiveSide(refractedUv + vec2(px.x * 4.5, 0.0), maskRight)) * 0.17;
      bloom += extractNeonBright(sampleActiveSide(refractedUv - vec2(px.x * 4.5, 0.0), maskRight)) * 0.17;
      bloom += extractNeonBright(sampleActiveSide(refractedUv + vec2(0.0, px.y * 3.4), maskRight)) * 0.14;
      bloom += extractNeonBright(sampleActiveSide(refractedUv - vec2(0.0, px.y * 3.4), maskRight)) * 0.14;
      bloom += extractNeonBright(sampleActiveSide(refractedUv + vec2(px.x * 12.0, px.y * 4.0), maskRight)) * 0.10;
      bloom += extractNeonBright(sampleActiveSide(refractedUv - vec2(px.x * 12.0, px.y * 4.0), maskRight)) * 0.10;
      bloom += extractNeonBright(sampleActiveSide(refractedUv + vec2(px.x * 12.0, -px.y * 4.0), maskRight)) * 0.09;
      bloom += extractNeonBright(sampleActiveSide(refractedUv - vec2(px.x * 12.0, -px.y * 4.0), maskRight)) * 0.09;

      float pulse = 0.82 + 0.18 * sin(uTime * 5.2 + uv.x * 5.0) * sin(uTime * 11.4);
      color += bloom * 0.62 * pulse * effectWeight;

      // Crisp animated CRT / retro cinema horizontal scanlines (resolution-independent)
      float scanSin = sin(uv.y * 460.0 - uTime * 9.0);
      float scanShade = 1.0 - (0.5 - 0.5 * scanSin) * 0.125 * effectWeight;
      color *= scanShade;

      // Smooth traveling luminous phosphor refresh wave band
      float wavePos = fract(-uTime * 0.31);
      float waveBand = exp(-pow((uv.y - wavePos) / 0.062, 2.0));
      float waveShimmer = 0.78 + 0.22 * sin(uv.x * 18.0 + uTime * 4.5);
      color += vec3(0.20, 0.72, 0.94) * waveBand * waveShimmer * 0.115 * effectWeight;

      // Soft nocturnal neon edge bloom tint
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color += vec3(0.04, 0.09, 0.16) * (1.0 - luma) * waveBand * effectWeight;
    }

    // Physical border frame rendered right at uSplitX when visible (smoothly faded near edges)
    float borderAlpha = clamp(uHasBorder, 0.0, 1.0);
    if (borderAlpha > 0.001 && uSplitX > -0.05 && uSplitX < 1.05) {
      float dx = uv.x - uSplitX;
      float absDx = abs(dx);

      // Border half-width in UV units (~14px on 1440w)
      float halfW = (uBorderKind > 3.5 && uBorderKind < 4.5) ? 0.011 : 0.0095;

      // Cast ambient occlusion / drop shadow onto both adjacent media
      float shadowRange = halfW * 3.8;
      float shadow = exp(-max(0.0, absDx - halfW) / shadowRange) * 0.34 * borderAlpha;
      color *= (1.0 - shadow * step(halfW * 0.8, absDx));

      // Inside the physical border strip
      if (absDx < halfW) {
        float uLocal = (dx / halfW) * 0.5 + 0.5; // 0 left edge .. 1 right edge
        float bevel = sin(uLocal * 3.14159265);
        float texGrain = noise2D(vec2(uLocal * 12.0, uv.y * 90.0));

        vec3 bCol = uBorderColor;

        if (uBorderKind < 0.5) {
          // 0: Wet terracotta clay ridge with subtle organic pores & warm sheen
          float clayHighlight = pow(bevel, 1.4) * 0.28 + (texGrain - 0.5) * 0.14;
          bCol = uBorderColor * (0.82 + clayHighlight);
        } else if (uBorderKind < 1.5) {
          // 1: Dark lead-came / cast-iron architectural rail with cool metallic specular
          float spec = pow(max(0.0, 1.0 - abs(uLocal - 0.38) * 3.6), 3.0);
          bCol = uBorderColor * (0.75 + bevel * 0.35) + vec3(0.28, 0.31, 0.36) * spec;
        } else if (uBorderKind < 2.5) {
          // 2: Turned hardwood embroidery hoop grain
          float grainLines = sin(uv.y * 140.0 + texGrain * 5.0) * 0.08;
          bCol = uBorderColor * (0.85 + bevel * 0.28 + grainLines);
        } else if (uBorderKind < 3.5) {
          // 3: Brushed brass / vintage optical rim
          float metallic = pow(bevel, 0.7) * 0.4 + pow(max(0.0, 1.0 - abs(uLocal - 0.34) * 4.0), 4.0) * 0.5;
          bCol = uBorderColor * (0.78 + metallic);
        } else if (uBorderKind < 4.5) {
          // 4: Crisp comic-book white gutter with fine black ink frame borders
          float inkEdge = step(uLocal, 0.14) + step(0.86, uLocal);
          bCol = mix(uBorderColor, vec3(0.09, 0.09, 0.09), clamp(inkEdge, 0.0, 1.0));
        } else if (uBorderKind < 5.5) {
          // 5: 1930s 35mm celluloid film sprocket strip
          float holeY = fract(uv.y * 18.0);
          float inHole = step(0.22, uLocal) * step(uLocal, 0.78) * step(0.24, holeY) * step(holeY, 0.72);
          bCol = mix(uBorderColor * (0.85 + bevel * 0.2), vec3(0.84, 0.80, 0.72), inHole);
        } else if (uBorderKind < 6.5) {
          // 6: Glowing bent glass neon tube border
          float core = exp(-pow((uLocal - 0.5) / 0.22, 2.0));
          bCol = mix(uBorderColor * 0.65, vec3(0.92, 1.0, 1.0), core);
        } else if (uBorderKind < 7.5) {
          // 7: Wireframe / DevTools precision cyan ruler border with tick marks
          float tick = step(0.84, fract(uv.y * 42.0)) * step(0.55, uLocal);
          bCol = mix(uBorderColor * (0.35 + bevel * 0.35), vec3(0.55, 0.92, 1.0), tick + pow(bevel, 3.0) * 0.5);
        } else if (uBorderKind < 8.5) {
          // 8: Crisp 8-bit stepped pixel terracotta brick column with dark mortar joints & top-left pixel highlight
          float brickY = fract(uv.y * 20.0);
          float isMortar = step(0.86, brickY) + step(uLocal, 0.12) + step(0.88, uLocal);
          float hiPixel = step(0.12, uLocal) * step(uLocal, 0.32) * step(brickY, 0.72);
          bCol = mix(uBorderColor, vec3(0.95, 0.62, 0.36), hiPixel * 0.75);
          bCol = mix(bCol, vec3(0.11, 0.07, 0.06), clamp(isMortar, 0.0, 1.0));
        } else if (uBorderKind < 9.5) {
          // 9: Weathered Saharan Tassili sandstone cliff edge with horizontal sedimentary strata & quartz pores
          float strata = sin(uv.y * 58.0 + texGrain * 4.5) * 0.11 + cos(uv.y * 19.0) * 0.06;
          float crag = (noise2D(vec2(uLocal * 7.0, uv.y * 34.0)) - 0.5) * 0.18;
          bCol = uBorderColor * (0.86 + bevel * 0.28 + strata + crag) + vec3(0.08, 0.04, 0.01) * pow(bevel, 1.6);
        } else if (uBorderKind < 10.5) {
          // 10: Woven Nile papyrus reed bundle rail with lapis & gold leaf binding rings
          float reedBand = fract(uv.y * 14.0);
          float bindRing = step(0.84, reedBand);
          float fibers = sin(uLocal * 24.0 + texGrain * 3.0) * 0.08;
          bCol = uBorderColor * (0.88 + bevel * 0.24 + fibers);
          bCol = mix(bCol, vec3(0.12, 0.30, 0.48), bindRing * 0.85);
        } else if (uBorderKind < 11.5) {
          // 11: Stop-motion studio clapperboard diagonal black-and-white stripe rail with brass edge trim
          float diagStripe = step(0.5, fract(uv.y * 20.0 + uLocal * 0.9));
          float brassEdge = step(uLocal, 0.14) + step(0.86, uLocal);
          vec3 stripeCol = mix(vec3(0.12, 0.12, 0.15), vec3(0.95, 0.92, 0.85), diagStripe);
          bCol = mix(stripeCol * (0.86 + bevel * 0.22), vec3(0.84, 0.65, 0.28), clamp(brassEdge, 0.0, 1.0));
        } else if (uBorderKind < 12.5) {
          // 12: Renaissance illuminated gilt-vellum spine border with subtle gold leaf tooling
          float tooling = step(0.78, fract(uv.y * 26.0)) * step(0.28, uLocal) * step(uLocal, 0.72);
          bCol = uBorderColor * (0.84 + bevel * 0.26 + (texGrain - 0.5) * 0.1);
          bCol = mix(bCol, vec3(0.85, 0.65, 0.24), tooling * 0.75);
        } else {
          // 13: TikTok dark titanium smartphone bezel with dual cyan (#25F4EE) & rose (#FE2C55) rim glow
          float cyanRim = exp(-pow((uLocal - 0.18) / 0.11, 2.0));
          float roseRim = exp(-pow((uLocal - 0.82) / 0.11, 2.0));
          bCol = uBorderColor * (0.72 + bevel * 0.32) + vec3(0.14, 0.95, 0.93) * cyanRim * 0.55 + vec3(0.99, 0.17, 0.33) * roseRim * 0.55;
        }

        // Crisp 1px highlight on border edges, scaled smoothly by borderAlpha
        float edgeMask = smoothstep(halfW - aa * 1.4, halfW, absDx);
        color = mix(color, bCol, (1.0 - edgeMask) * borderAlpha);
      }

      // Luminous crossing ring & subtle starlight burst right on the border seam
      if (uSparkIntensity > 0.01) {
        float seamGlow = exp(-absDx / 0.018) * exp(-pow((uv.y - uGhostPos.y) / 0.14, 2.0)) * uSparkIntensity * borderAlpha;
        color += uRippleColor * seamGlow * 0.34;

        // Expanding crisp translucent refraction ring
        float ringGlow = rippleBand * 0.44 * borderAlpha;
        color += uRippleColor * ringGlow;

        // 4 delicate diamond starlight glints emerging from crossing seam
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float ang = fi * 1.5707 + 0.55 + uRippleProgress * 0.45;
          float rad = 0.032 + uRippleProgress * (0.11 + mod(fi, 2.0) * 0.045);
          vec2 sp = impact + vec2(cos(ang) / aspect, sin(ang)) * rad;
          vec2 sd = (uv - sp) * vec2(aspect, 1.0);
          float star = exp(-(abs(sd.x) + abs(sd.y)) * 140.0) * (1.0 - uRippleProgress) * uSparkIntensity * borderAlpha;
          color += mix(uRippleColor, vec3(1.0), 0.55) * star * 1.1;
        }
      }

      // Special qualitative transition accents (9->10 Neon->3D Wireframe, 13->14 Particles->CSS)
      if (uSpecialMode > 0.5 && uSparkIntensity > 0.02) {
        float beam = exp(-absDx / 0.045) * uSparkIntensity * borderAlpha;
        float scan = smoothstep(0.75, 0.98, sin(uv.y * 160.0 + uTime * 16.0));
        vec3 specCol = uSpecialMode < 1.5 ? vec3(0.45, 0.96, 0.85) : vec3(0.38, 0.86, 1.0);
        color += specCol * beam * (0.28 + scan * 0.35);
      }
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;
