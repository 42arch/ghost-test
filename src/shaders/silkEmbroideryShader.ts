/**
 * Era 3: Suzhou Silk Brocade & Anisotropic Satin Sheen WebGL2 Post-Shader.
 * Enhances the finely stitched Canvas2D embroidery artwork with:
 * - Seamless full-frame velvety satin drape folds & Kajiya-Kay directional silk luster bands
 * - Fine anisotropic warp/weft silk filament micro-sheen (no coarse plaid grid, no corner box seams)
 * - Micro-relief normal elevation on raised embroidered motifs (crane, ghost, peonies)
 * - Metallic gold specular boost on couched golden silk threads
 * - Physical fabric tension puckering creases radiating around the pulled wing thread anchor
 */

export const SILK_EMBROIDERY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const SILK_EMBROIDERY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseTex;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uGhostUv;       // ghost center in UV [0, 1]
  uniform vec2 uPullAnchorUv;  // crane wing gold-thread anchor in UV [0, 1]
  uniform vec2 uPullDir;       // normalized direction of pull in UV space
  uniform float uFabricPucker; // 0..1 physical cloth tension puckering intensity
  uniform float uThreadTension;// 0..1 taut strain feedback

  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 px = 1.0 / max(uResolution, vec2(1.0));

    // Only guard the tiny stamp card region against UV displacement so typography stays razor-sharp,
    // while keeping global silk sheen 100% seamless across the entire frame (ZERO dark corner boxes!)
    float inStampCard = (1.0 - smoothstep(0.24, 0.27, vUv.x)) * smoothstep(0.84, 0.87, vUv.y);
    float warpSafe = 1.0 - inStampCard;

    // 1. Physical Fabric Tension Puckering around the pulled gold-thread anchor!
    vec2 dAnchor = (vUv - uPullAnchorUv) * vec2(aspect, 1.0);
    float anchorDist = length(dAnchor);
    vec2 anchorDir = dAnchor / (anchorDist + 0.0001);
    float puckerEnv = exp(-anchorDist * 6.5) * smoothstep(0.004, 0.024, anchorDist) * uFabricPucker * warpSafe;

    // Sculptural radiating tension creases fanning away from the tugged wing needle hole
    float pullAngle = atan(dAnchor.y, dAnchor.x);
    float dirBias = 0.55 + 0.45 * max(0.0, dot(anchorDir, normalize(uPullDir + vec2(0.0001))));
    float creaseWave = sin(pullAngle * 7.0 + anchorDist * 20.0) * 0.62
                     + sin(pullAngle * 11.0 - anchorDist * 14.0) * 0.38;
    float creaseSlope = cos(pullAngle * 7.0 + anchorDist * 20.0) * 0.62
                      + cos(pullAngle * 11.0 - anchorDist * 14.0) * 0.38;

    // Tactile cloth pull-in toward the stressed anchor point
    vec2 uvWarp = -anchorDir * (0.0052 * puckerEnv * dirBias)
                + vec2(-anchorDir.y, anchorDir.x) * (0.0018 * creaseWave * puckerEnv);
    vec2 sampleUv = clamp(vUv + uvWarp * vec2(1.0 / aspect, 1.0), 0.001, 0.999);

    vec4 baseSample = texture2D(uBaseTex, sampleUv);
    vec3 col = baseSample.rgb;

    // 2. Fast 3-tap Micro-Relief Normal Extraction from Embroidered Stitch Luminance Gradients
    float lC = luma(col);
    float lR = luma(texture2D(uBaseTex, clamp(sampleUv + vec2(px.x * 1.4, 0.0), 0.001, 0.999)).rgb);
    float lU = luma(texture2D(uBaseTex, clamp(sampleUv + vec2(0.0, px.y * 1.4), 0.001, 0.999)).rgb);
    vec2 reliefGrad = vec2(lR - lC, lU - lC) * 1.85;

    // 3. Analytical Fine Silk Satin Filament Micro-Normal + Smooth Sculptural Satin Drape Folds
    vec2 silkCoord = sampleUv * vec2(uResolution.x * 0.65, uResolution.y * 0.72);
    float fineWeft = sin(silkCoord.y * 3.14159);
    float fineTwill = sin((silkCoord.x * 0.38 + silkCoord.y * 1.18) * 3.14159);
    float silkSlub = sin(sampleUv.y * 175.0 + sin(sampleUv.x * 23.0) * 2.1) * 0.35
                   + sin(sampleUv.y * 68.0 - sampleUv.x * 19.0) * 0.25;

    // Graceful sweeping silk-satin drape undulations across the taut embroidery hoop
    float drapePhase = sampleUv.x * 3.4 + sampleUv.y * 2.2 - uTime * 0.28;
    float drapeX = cos(drapePhase) * 0.14 + cos(sampleUv.x * 6.5 - sampleUv.y * 3.1 + uTime * 0.22) * 0.05;
    float drapeY = sin(drapePhase * 0.85) * 0.11 - sin(sampleUv.x * 2.4 + sampleUv.y * 5.2 - uTime * 0.18) * 0.04;

    // Localized tension fold normal perturbation around pulled gold thread
    vec2 puckerNormal = vec2(-anchorDir.y, anchorDir.x) * (creaseSlope * 0.58 * puckerEnv * dirBias)
                      + anchorDir * (0.36 * puckerEnv * dirBias);

    vec3 N = normalize(vec3(
      drapeX + fineTwill * 0.028 + silkSlub * 0.05 - reliefGrad.x * 1.35 + puckerNormal.x,
      drapeY + fineWeft * 0.045 + fineTwill * 0.032 - reliefGrad.y * 1.35 + puckerNormal.y,
      1.0
    ));

    // 4. Sweeping Gallery Light + Dual-Lobe Kajiya-Kay Anisotropic Silk Satin Specular
    vec2 lightPos = vec2(0.42 + sin(uTime * 0.45) * 0.26, 0.74 + cos(uTime * 0.34) * 0.14);
    vec3 L = normalize(vec3((lightPos - sampleUv) * vec2(aspect, 1.0), 0.72));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);

    // Anisotropic silk thread tangents: horizontal satin weft + oblique stitch embroidery tangent
    vec3 T_weft = normalize(cross(N, vec3(0.0, 1.0, 0.0)));
    vec3 T_stitch = normalize(cross(N, vec3(-0.32, 0.947, 0.0)));

    float sinTH_weft = sqrt(max(0.0, 1.0 - pow(dot(T_weft, H), 2.0)));
    float sinTH_stitch = sqrt(max(0.0, 1.0 - pow(dot(T_stitch, H), 2.0)));

    // Sculptural satin sheen band sweeping diagonally across the celadon silk
    float satinRibbon = exp(-pow((sampleUv.x * 0.78 + sampleUv.y * 0.62 - (0.76 + sin(uTime * 0.45) * 0.14)) / 0.26, 2.0));
    float satinBroad = pow(sinTH_weft, 6.0) * (0.14 + satinRibbon * 0.16);
    float satinSharp = pow(sinTH_stitch, 22.0) * (0.12 + satinRibbon * 0.14);
    float diffuse = 0.88 + 0.16 * clamp(dot(N, L), 0.0, 1.0);

    // 5. Material-Aware Silk & Metallic Gold Specular Discrimination
    float goldness = smoothstep(0.15, 0.40, col.r - col.b) * smoothstep(0.42, 0.74, col.r) * smoothstep(0.32, 0.64, col.g);
    float ivorySilk = smoothstep(0.60, 0.88, lC) * (1.0 - goldness * 0.72);
    float celadonGround = clamp(1.0 - ivorySilk - goldness, 0.0, 1.0);

    // Delicate silky micro-luster variation (no harsh checkered grain!)
    float microSilk = 1.0 + (fineWeft * 0.016 + fineTwill * 0.014 + silkSlub * 0.030) * (0.45 + 0.55 * celadonGround) * warpSafe;
    col *= mix(1.0, diffuse * microSilk, 0.88 + 0.12 * warpSafe);

    vec3 celadonSheenCol = vec3(0.62, 0.90, 0.83);
    vec3 ivorySheenCol = vec3(1.0, 0.98, 0.93);
    vec3 goldGlintCol = vec3(1.0, 0.90, 0.58);

    vec3 sheenTint = celadonSheenCol * celadonGround + ivorySheenCol * ivorySilk + goldGlintCol * goldness;
    float sheenPower = (satinBroad + satinSharp * (0.60 + ivorySilk * 0.52 + goldness * 1.2)) * (1.0 - inStampCard * 0.65);
    col += sheenTint * sheenPower;

    // Extra metallic gold sparkle on couched threads & stressed taut gold wing thread
    float goldSparkle = pow(sinTH_stitch, 38.0) * goldness * (0.38 + uThreadTension * 0.42) * warpSafe;
    col += vec3(1.0, 0.96, 0.76) * goldSparkle;

    // Sculptural fabric tension crease highlight & valley shadow around the pulled wing anchor
    float puckerShade = creaseWave * 0.18 * puckerEnv * dirBias;
    col += vec3(0.76, 0.95, 0.88) * max(0.0, puckerShade);
    col *= 1.0 - max(0.0, -puckerShade) * 0.72;

    // Soft continuous gallery vignette across the whole frame
    vec2 vc = (vUv - 0.5) * vec2(1.04, 1.10);
    float vig = 1.0 - dot(vc, vc) * 0.22;
    col *= vig;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), baseSample.a);
  }
`;
