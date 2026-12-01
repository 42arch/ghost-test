/**
 * Era 02: Gothic Cathedral Stained Glass GLSL Post-Shader.
 * Adds hammered antique cathedral glass surface relief, jewel backlit luminance,
 * and real-time prismatic rainbow caustic shafts tilted dynamically by the Little Ghost.
 */

export const STAINED_GLASS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const STAINED_GLASS_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseTex;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uBeamTilt;        // radians tilt nudged by the ghost via the hanging prism
  uniform float uRainbowOnKnight; // 0..1 intensity landing on knight visor
  uniform float uPrismFlash;      // 0..1 optical starburst intensity inside crystal prism
  uniform float uTeasePulse;      // 0..1 extra glint skipping over raised shield rim
  uniform vec2 uRoseUv;           // rose window center UV (bottom-up)
  uniform vec2 uPrismUv;          // hanging crystal prism center UV (bottom-up)
  uniform vec2 uKnightVisorUv;    // knight visor center UV (bottom-up)
  uniform vec2 uGhostUv;          // ghost normalized UV (bottom-up)

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Smooth spectral rainbow palette for prism refraction
  vec3 prismSpectrum(float t) {
    vec3 a = vec3(0.55, 0.50, 0.56);
    vec3 b = vec3(0.45, 0.44, 0.44);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.02, 0.34, 0.67);
    return clamp(a + b * cos(6.28318 * (c * t + d)), 0.0, 1.0);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);

    // Subtle hammered medieval glass normal distortion (keeps lead cames sharp while glass shimmers)
    float glassSeed = noise(uv * vec2(44.0 * aspect, 44.0));
    float glassRipple = noise(uv * vec2(16.0 * aspect, 16.0) + vec2(0.3, 0.7));
    vec2 glassOffset = (vec2(glassSeed, glassRipple) - 0.5) * 0.0020;

    vec4 base = texture2D(uBaseTex, clamp(uv + glassOffset, 0.001, 0.999));
    vec3 col = base.rgb;

    // Detect dark lead cames vs luminous stained glass panes so caustics transmit through glass
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float glassMask = smoothstep(0.06, 0.24, luma);

    // Hammered cathedral glass inner micro-specular sparkle
    float hammerSheen = pow(glassRipple, 3.0) * 0.12 * glassMask;
    col += col * hammerSheen * 1.4;

    // 1) Incoming warm golden cathedral sunbeam from the Rose Window -> Hanging Crystal Prism
    vec2 toPrism = (uPrismUv - uRoseUv) * vec2(aspect, 1.0);
    float prismSegLen = max(0.001, length(toPrism));
    vec2 inDir = toPrism / prismSegLen;
    vec2 inPerp = vec2(-inDir.y, inDir.x);
    vec2 relIn = (uv - uRoseUv) * vec2(aspect, 1.0);
    float inAlong = dot(relIn, inDir);
    float inAcross = dot(relIn, inPerp);

    if (inAlong > 0.0 && inAlong < prismSegLen + 0.06) {
      float inWidth = 0.042 + inAlong * 0.075;
      float segMask = smoothstep(0.0, 0.06, inAlong) * (1.0 - smoothstep(prismSegLen - 0.02, prismSegLen + 0.05, inAlong));
      float inProfile = exp(-pow(inAcross / inWidth, 2.0)) * segMask;
      float dustShimmer = 0.78 + 0.22 * sin(inAcross * 42.0 - uTime * 2.0);
      col += vec3(1.0, 0.91, 0.68) * inProfile * dustShimmer * 0.34;
    }

    // 2) Refracted Prismatic Rainbow Shaft exiting the Hanging Crystal Prism!
    // Base angle points diagonally down onto the nave floor; ghost tilts prism upward onto knight's visor!
    vec2 relOut = (uv - uPrismUv) * vec2(aspect, 1.0);
    float outAngle = -0.72 + uBeamTilt * 3.55;
    vec2 outDir = vec2(cos(outAngle), sin(outAngle));
    vec2 outPerp = vec2(-outDir.y, outDir.x);
    float outAlong = dot(relOut, outDir);
    float outAcross = dot(relOut, outPerp);

    if (outAlong > -0.01) {
      float coneWidth = 0.026 + max(0.0, outAlong) * 0.145;
      float beamProfile =
        exp(-pow(outAcross / coneWidth, 2.0)) *
        smoothstep(-0.01, 0.055, outAlong) *
        exp(-max(0.0, outAlong) * 0.68);

      float causticWave =
        0.72 +
        0.28 * sin(outAcross * 56.0 - uTime * 2.6 + noise(vec2(outAlong * 7.0, outAcross * 16.0)) * 4.5);
      float dustSparkle = pow(noise(uv * vec2(30.0 * aspect, 30.0) + vec2(uTime * 0.22, -uTime * 0.24)), 3.8);

      float spectrumParam = clamp(outAcross / (coneWidth * 1.58) + 0.5, 0.0, 1.0);
      vec3 rainbow = prismSpectrum(spectrumParam * 0.90 + 0.05);
      vec3 causticColor = mix(vec3(1.0, 0.94, 0.78), rainbow, 0.90);

      col += causticColor * beamProfile * causticWave * (0.44 + uPrismFlash * 0.18 + dustSparkle * 0.44);
    }

    // 3) Optical starburst flare right inside the crystal prism when tilted
    float prismDist = length(relOut);
    float coreGlow = exp(-pow(prismDist / 0.068, 2.0)) * (0.28 + uPrismFlash * 0.46);
    float crossFlare =
      (exp(-abs(relOut.x) * 68.0) * exp(-abs(relOut.y) * 14.0) +
        exp(-abs(relOut.y) * 68.0) * exp(-abs(relOut.x) * 14.0)) *
      (0.22 + uPrismFlash * 0.55);
    col += mix(vec3(1.0, 0.94, 0.76), vec3(0.74, 0.93, 1.0), 0.32) * (coreGlow + crossFlare * 0.65);

    // 4) Prismatic caustic pool dancing across the knight's visor & helmet crest when blinded
    if (uRainbowOnKnight > 0.01) {
      vec2 dVisor = (uv - uKnightVisorUv) * vec2(aspect, 1.0);
      float visorDist = length(dVisor);
      float visorPool = exp(-pow(visorDist / (0.125 + uTeasePulse * 0.025), 2.0)) * uRainbowOnKnight;
      float band = sin((dVisor.x - dVisor.y) * 38.0 + uTime * 3.4) * 0.5 + 0.5;
      vec3 visorRainbow = prismSpectrum(band * 0.92);
      col += visorRainbow * visorPool * (0.38 + uTeasePulse * 0.22);
    }

    // Subtle luminous opalescent halo around the stained-glass Little Ghost
    vec2 dGhost = (uv - uGhostUv) * vec2(aspect, 1.0);
    float ghostGlow = exp(-dot(dGhost, dGhost) / 0.018);
    col += vec3(0.66, 0.86, 1.0) * ghostGlow * 0.14;

    // Gentle cathedral stone vignette (keeping outer stained glass jewel-rich)
    float vig = smoothstep(1.24, 0.38, length((uv - 0.5) * vec2(1.02, 1.12)));
    col *= mix(0.84, 1.05, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;
