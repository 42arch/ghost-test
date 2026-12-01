/**
 * Era 1: Mesopotamian Wet Clay Tablet Normal-Map & Real-Time Moisture Reflection WebGL2 Post-Shader.
 * Enhances the sculpted Canvas2D terracotta tablet with:
 * - Fast 3-tap micro-relief normal extraction across cuneiform wedges, cylinder-seal friezes & bas-relief scribe
 * - Analytical damp earthenware mineral tooth & finger-smoothed clay micro-undulations
 * - Pixel-aligned 3D analytical heightfield & normal map for the two stamped Little Ghost handprints
 *   (concave palm hollow, thumb & plump fingertip cushions, squeezed-out wet mud rim, concentric press rings)
 * - Real-time moisture reflection parameters (`uWetnessReflectivity`, `uImprintMoisture`) driving
 *   wet terracotta porosity darkening, dual-lobe Blinn-Phong specular water film, meniscus catchlights,
 *   and grazing Fresnel moisture sheen for tactile depth.
 */

export const WET_CLAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const WET_CLAY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseTex;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec4 uTabletRect;          // (minU, minV, maxU, maxV) of the clay slab in UV space
  uniform vec2 uImprintCenterUv;     // center UV of the stamped handprints
  uniform vec2 uImprintScale;        // CSS pixels per UV unit (canvas cssWidth, cssHeight) for exact alignment
  uniform float uImprintDepth;       // 0..1 concave handprint depth
  uniform float uWetnessReflectivity;// 0..1 global real-time wet-clay moisture reflection parameter
  uniform float uImprintMoisture;    // 0..1 localized handprint micro-moisture pooling & sheen
  uniform float uRimDisplace;        // 0..1 squeezed-out displaced wet clay rim ridge
  uniform float uLightSweepPhase;    // slow sunlit workshop raking light sweep
  uniform vec2 uGhostUv;             // ghost body center UV (so imprint normals never cross-emboss the ghost)
  uniform vec2 uGhostRadiusUv;       // ghost ellipse radii in UV
  uniform float uPressDown;          // 0..1 active press compression impulse

  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // Evaluates the sculpted 3D heightfield (positive = raised mud rim, negative = recessed palm/thumb)
  // for a single cute plump ghost mitten handprint in local CSS pixel coordinates!
  // Returns vec3(height, cavityMask01, rimMask01).
  vec3 evalSingleHandprint(vec2 p, float rot, float depth, float rimAmt) {
    float cs = cos(-rot);
    float sn = sin(-rot);
    vec2 q = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);

    // 1. Plump concave main mitten palm bowl (smooth organic depression pressed into the clay)
    vec2 palmQ = (q - vec2(1.0, 1.5)) / vec2(21.5, 16.2);
    float palmR = length(palmQ);
    float palmBowl = smoothstep(1.14, 0.20, palmR);
    palmBowl = palmBowl * palmBowl * (1.28 - 0.35 * palmR * palmR);

    // 2. Softly merged rounded thumb-bump indentation at (-12, -10.5)
    vec2 thumbQ = (q - vec2(-12.0, -10.5)) / vec2(8.0, 6.2);
    float thumbR = length(thumbQ);
    float thumbBowl = smoothstep(1.18, 0.22, thumbR);
    thumbBowl = thumbBowl * thumbBowl * 0.78;

    // 3. Gentle soft fingertip scallop cushions merged seamlessly along upper-right mitten crest
    vec2 f1 = (q - vec2(-1.5, -11.5)) / vec2(6.8, 5.4);
    vec2 f2 = (q - vec2(8.5, -10.2)) / vec2(6.8, 5.4);
    float fingerSoft =
      smoothstep(1.15, 0.25, length(f1)) * 0.42 +
      smoothstep(1.15, 0.25, length(f2)) * 0.44;

    // Smooth organic union so the whole print reads as one continuous pressed clay cavity
    float cavity = clamp(max(palmBowl, thumbBowl) + fingerSoft * 0.32, 0.0, 1.05);

    // Delicate concentric palm-press slip rings inside the concave floor
    float squishRing = sin(palmR * 11.0) * 0.032 * smoothstep(0.92, 0.24, palmR) * smoothstep(0.06, 0.28, palmR);

    // 4. Raised displaced wet mud lip squeezed organically outward around the cavity perimeter
    float rimRing = exp(-pow((palmR - 1.14) / 0.28, 2.0));
    float thumbRim = exp(-pow((thumbR - 1.16) / 0.34, 2.0)) * 0.55;
    float rimMask = clamp((rimRing + thumbRim) * (1.0 - smoothstep(0.22, 0.68, cavity)), 0.0, 1.0);

    float h = (-cavity * 0.92 + squishRing) * depth + rimMask * 0.36 * rimAmt;
    return vec3(h, clamp(cavity, 0.0, 1.0), rimMask);
  }

  // Evaluates both stamped handprints (left at (-28, +5, rot -0.22), right at (+30, -6, rot +0.25))
  // Note: Canvas2D Y points down, whereas UV Y points up, so local dy is negated when converting UV -> Canvas2D px!
  vec3 evalHandprintsField(vec2 localPx, float depth, float rimAmt) {
    vec3 leftP = evalSingleHandprint(localPx - vec2(-28.0, 5.0), -0.22, depth, rimAmt);
    vec3 rightP = evalSingleHandprint(localPx - vec2(30.0, -6.0), 0.25, depth, rimAmt);
    return vec3(
      leftP.x + rightP.x,
      clamp(max(leftP.y, rightP.y), 0.0, 1.0),
      clamp(max(leftP.z, rightP.z), 0.0, 1.0)
    );
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 px = 1.0 / max(uResolution, vec2(1.0));

    vec4 baseSample = texture2D(uBaseTex, vUv);
    vec3 col = baseSample.rgb;

    // Soft rounded mask inside the clay tablet slab (so workbench border stays warm dry wood/stone)
    vec2 slabCenter = 0.5 * (uTabletRect.xy + uTabletRect.zw);
    vec2 slabHalf = max(vec2(0.01), 0.5 * (uTabletRect.zw - uTabletRect.xy));
    vec2 slabD = abs(vUv - slabCenter) - (slabHalf - vec2(0.016, 0.024));
    float slabDist = length(max(slabD, 0.0)) + min(max(slabD.x, slabD.y), 0.0);
    float inTablet = 1.0 - smoothstep(-0.008, 0.010, slabDist);

    // Protect top-left stamp card typography from normal emboss / glare while keeping seamless lighting
    float inStampCard = (1.0 - smoothstep(0.24, 0.275, vUv.x)) * smoothstep(0.835, 0.87, vUv.y);
    float clayMask = inTablet * (1.0 - inStampCard);

    // Protect foreground ghost body silhouette from being cross-embossed by the handprints underneath
    vec2 gRel = (vUv - uGhostUv) / max(uGhostRadiusUv, vec2(0.005));
    float ghostBodyDist = length(gRel * vec2(1.05, 0.88));
    float ghostOcclude = 1.0 - smoothstep(0.72, 1.06, ghostBodyDist);
    float imprintVisible = (1.0 - ghostOcclude * 0.94) * clayMask;

    // 1. Fast 3-tap Image-Derived Micro-Relief Normal (cuneiform wedges, cylinder-seal rosettes, bas-relief scribe)
    float lC = luma(col);
    float lR = luma(texture2D(uBaseTex, clamp(vUv + vec2(px.x * 1.5, 0.0), 0.001, 0.999)).rgb);
    float lU = luma(texture2D(uBaseTex, clamp(vUv + vec2(0.0, px.y * 1.5), 0.001, 0.999)).rgb);
    vec2 reliefGrad = vec2(lR - lC, lU - lC) * 2.45;

    // 2. Analytical Damp Terracotta Mineral Tooth & Hand-Molded Undulation
    vec2 clayCoord = vUv * vec2(aspect, 1.0);
    float macroWaveX = cos(clayCoord.x * 9.5 + clayCoord.y * 5.2) * 0.042
                     + cos(clayCoord.x * 21.0 - clayCoord.y * 14.0) * 0.022;
    float macroWaveY = sin(clayCoord.x * 8.2 - clayCoord.y * 11.4) * 0.038
                     + sin(clayCoord.x * 18.0 + clayCoord.y * 23.0) * 0.020;
    // Fine wet mineral silt pores
    float siltX = sin(clayCoord.x * 195.0 + sin(clayCoord.y * 142.0) * 1.8) * 0.028;
    float siltY = cos(clayCoord.y * 188.0 - cos(clayCoord.x * 136.0) * 1.8) * 0.028;

    // 3. Analytical 3D Sculpted Handprint Normal Map & Cavity/Rim Masks (pixel-locked to Canvas2D)
    // Convert UV offset from imprint center into Canvas2D CSS pixel space (Y flipped downward!)
    vec2 localPx = vec2(
      (vUv.x - uImprintCenterUv.x) * uImprintScale.x,
      (uImprintCenterUv.y - vUv.y) * uImprintScale.y
    );

    float cavityMask = 0.0;
    float rimMask = 0.0;
    vec2 imprintGrad = vec2(0.0);

    // Fast bounding check (within ~88 CSS px of imprint center) so distant pixels skip SDF math cleanly!
    if (uImprintDepth > 0.005 && dot(localPx, localPx) < 8100.0) {
      float eps = 1.45;
      vec3 hC = evalHandprintsField(localPx, uImprintDepth, uRimDisplace);
      vec3 hX = evalHandprintsField(localPx + vec2(eps, 0.0), uImprintDepth, uRimDisplace);
      vec3 hY = evalHandprintsField(localPx + vec2(0.0, -eps), uImprintDepth, uRimDisplace);

      cavityMask = hC.y * imprintVisible;
      rimMask = hC.z * imprintVisible;

      // Finite-difference slope in UV orientation (+X right, +Y up)
      imprintGrad = vec2(hX.x - hC.x, hY.x - hC.x) * (2.55 * imprintVisible);
    }

    // Combined surface normal: sculpted clay relief + hand-molded micro tooth + 3D handprint cavity & raised lip
    vec3 N = normalize(vec3(
      (macroWaveX + siltX - reliefGrad.x * 1.45) * clayMask - imprintGrad.x * 2.1,
      (macroWaveY + siltY - reliefGrad.y * 1.45) * clayMask - imprintGrad.y * 2.1,
      1.0
    ));

    // 4. Warm Raking Mesopotamian Sunlight & View Vectors
    // Sun enters from upper-left with gentle real-time shimmer sweep so wet surfaces catch live glints
    vec2 lightPos = vec2(0.20 + sin(uLightSweepPhase) * 0.09, 0.85 + cos(uLightSweepPhase * 0.8) * 0.06);
    vec3 L = normalize(vec3((lightPos - vUv) * vec2(aspect, 1.0), 0.64));
    // Secondary soft warm bounce fill from lower-right workshop sandstone
    vec3 Lfill = normalize(vec3(0.55, -0.45, 0.72));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);

    float NdotL = clamp(dot(N, L), 0.0, 1.0);
    float NdotH = clamp(dot(N, H), 0.0, 1.0);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fillDiff = clamp(dot(N, Lfill), 0.0, 1.0);

    // 5. Real-Time Moisture Distribution Map across Tablet + Pooled Wetness inside Handprints
    float naturalDamp = 0.54 + 0.26 * sin(clayCoord.x * 4.2 + clayCoord.y * 3.1) * cos(clayCoord.x * 6.8 - clayCoord.y * 5.4);
    float meniscusRing = smoothstep(0.10, 0.46, cavityMask) * (1.0 - smoothstep(0.62, 0.96, cavityMask));
    float imprintWetBoost = (cavityMask * 0.82 + rimMask * 0.64 + meniscusRing * 0.44) * uImprintMoisture;
    float localWetness = clamp(
      (naturalDamp * uWetnessReflectivity + imprintWetBoost * 0.78) * clayMask,
      0.0,
      1.0
    );

    // 6. Authentic Damp Terracotta Porosity Darkening & Directional Concave Relief Modeling
    // Subtle rich terracotta darkening (stays warm earthenware brown, never dark chocolate/black!)
    float wetDarken = clamp(cavityMask * (0.16 + uImprintMoisture * 0.14) + meniscusRing * 0.08 * uImprintMoisture, 0.0, 0.30);
    col *= mix(vec3(1.0), vec3(0.83, 0.76, 0.69), wetDarken);

    // Directional raking diffuse shading across whole tablet
    float reliefShade = mix(1.0, 0.85 + 0.24 * NdotL + 0.06 * fillDiff, clayMask);
    col *= reliefShade;

    // Fine directional concave shadow-and-catchlight modeling specifically across the pressed handprints:
    // Upper-left inner cavity wall falls into rich warm damp umber shadow;
    // Lower-right inner concave bowl & upper-left displaced mud rim catch soft sunlit ochre relief!
    vec3 N_imprint = normalize(vec3(-imprintGrad.x * 2.5, -imprintGrad.y * 2.5, 1.0));
    float imprintSlopeLight = dot(N_imprint, L);
    float imprintShadow = clamp((0.64 - imprintSlopeLight) * 1.55, 0.0, 0.48) * (cavityMask * 0.90 + rimMask * 0.48);
    float imprintRimLight = clamp((imprintSlopeLight - 0.66) * 1.75, 0.0, 0.52) * (cavityMask * 0.72 + rimMask * 1.10);
    col *= 1.0 - imprintShadow * (0.44 + uImprintMoisture * 0.18);
    col += vec3(0.98, 0.83, 0.63) * imprintRimLight * 0.34;

    // 7. Dual-Lobe Real-Time Moisture Reflection (Warm Damp Satin Film + Silky Slip-Water Meniscus + Fresnel)
    // Broad warm sunlit damp-clay satin reflection across cuneiform bevels & tablet dome
    float satinWet = pow(NdotH, mix(16.0, 30.0, localWetness)) * (0.12 + 0.20 * localWetness) * uWetnessReflectivity;

    // Soft velvety slip-water specular highlight hugging the wet handprint concave walls & raised mud lip
    float specExp = mix(38.0, 76.0, clamp(imprintWetBoost, 0.0, 1.0));
    float liquidGlint = pow(NdotH, specExp) * (0.07 * uWetnessReflectivity + 0.44 * imprintWetBoost);

    // Grazing-angle Fresnel sky/sun moisture sheen along steeply curved concave handprint slopes & displaced lips
    float fresnel = pow(1.0 - NdotV, 2.5) * (0.14 * uWetnessReflectivity + 0.36 * (cavityMask * 0.85 + rimMask * 0.90) * uImprintMoisture);

    // Delicate pooled micro-water reflection shimmer inside the damp concave palm center
    float poolPocket = smoothstep(0.62, 0.94, cavityMask) * uImprintMoisture;
    float poolReflect = pow(NdotH, 64.0) * poolPocket * 0.34
                      + poolPocket * (0.04 + 0.02 * sin(uTime * 2.4 + localPx.x * 0.08));

    // Warm golden terracotta moisture reflection tint (avoids cold plastic-white glares!)
    vec3 warmSunSpec = vec3(1.0, 0.91, 0.76);
    vec3 dampOchreSpec = vec3(0.96, 0.86, 0.72);
    col += warmSunSpec * (satinWet + liquidGlint + poolReflect) * clayMask;
    col += dampOchreSpec * fresnel * clayMask;

    // Subtle soft contact shadow on the wet clay right under the pressing ghost hands
    float ghostShadowDist = length((vUv - (uGhostUv + vec2(0.032, -0.028))) / max(uGhostRadiusUv * vec2(1.15, 0.85), vec2(0.01)));
    float contactAO = exp(-ghostShadowDist * ghostShadowDist * 1.65) * uPressDown * 0.14 * imprintVisible;
    col *= 1.0 - contactAO;

    // Gentle sunlit archival gallery vignette (continuous & seamless across whole frame)
    vec2 vc = (vUv - 0.5) * vec2(1.04, 1.08);
    float vig = 1.0 - dot(vc, vc) * 0.16;
    col *= vig;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), baseSample.a);
  }
`;
