import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginClaymationPointerDown,
  CAMERA_POS,
  CLAPPER_POS,
  CLAY_COLOR_SWATCHES,
  CLOUDS_POS,
  COTTAGE_POS,
  createInitialClaymationState,
  endClaymationPointerUp,
  evaluateClayGhostOffset,
  evaluateClayLightRig,
  evaluateClaymationBoosts,
  evaluateClaymationChoreography,
  evaluateClaySceneLighting,
  evaluateGhostClayContacts,
  hasActiveClaymationTransient,
  hitTestClaymationScene,
  MAX_CLAY_PROPS,
  MOON_POS,
  PALETTE_POS,
  recordClaymationClick,
  SHEEP_POS,
  SPOTLIGHT_LEFT_POS,
  TURNTABLE_POS,
  updateClaymationPointer,
} from './claymationInteraction';

test('evaluateClaymationChoreography drives Bar-2 clapperboard snap, clay squash-stretch, beret, sheep hop, and animator hand blooper', () => {
  const pre = evaluateClaymationChoreography(0.8);
  assert.equal(pre.stopMotionFrame, 9);
  assert.equal(pre.clapImpact, 0);
  assert.equal(pre.ghostBeretProgress, 0);
  assert.equal(pre.animatorHandPeek, 0);

  const openWait = evaluateClaymationChoreography(2.05);
  assert.ok(openWait.clapperOpen > 0.7, 'clapper arm should raise before Bar-2 snap');

  const clapMoment = evaluateClaymationChoreography(2.34);
  assert.ok(clapMoment.clapImpact > 0.7, 'CLAP! impact should fire right after 2.28s');

  const squishPeak = evaluateClaymationChoreography(2.7);
  assert.ok(squishPeak.ghostSquashX > 1.15 && squishPeak.ghostSquashY < 0.85, 'ghost should squish wide like modeling clay');

  const beretAndSheep = evaluateClaymationChoreography(3.05);
  assert.ok(beretAndSheep.ghostBeretProgress > 0.8, 'sculpted clay beret should sit on ghost in Bar 2');
  assert.ok(beretAndSheep.sheepHop > 0.25 && beretAndSheep.sheepBleat > 0.5, 'woolly clay sheep should hop and bleat');

  const blooper = evaluateClaymationChoreography(3.85);
  assert.ok(blooper.animatorHandPeek > 0.85, 'gloved animator fingertip blooper should briefly peek at truss');

  const exit = evaluateClaymationChoreography(5.4);
  assert.equal(exit.ghostBeretProgress, 0);
  assert.equal(exit.animatorHandPeek, 0);
});

test('hitTestClaymationScene cleanly distinguishes all studio targets and respects UI safe zones', () => {
  const w = 1440;
  const h = 900;
  assert.equal(hitTestClaymationScene(0.08, 0.06, w, h), null, 'top-left stamp safe zone');
  assert.equal(hitTestClaymationScene(0.5, 0.92, w, h), null, 'bottom control dock safe zone');

  assert.equal(hitTestClaymationScene(CLAPPER_POS.nx, CLAPPER_POS.ny, w, h), 'clapperboard');
  assert.equal(hitTestClaymationScene(SPOTLIGHT_LEFT_POS.nx, SPOTLIGHT_LEFT_POS.ny, w, h), 'spotlight');
  assert.equal(hitTestClaymationScene(CAMERA_POS.nx, CAMERA_POS.ny, w, h), 'camera');
  assert.equal(hitTestClaymationScene(SHEEP_POS.nx, SHEEP_POS.ny, w, h), 'sheep');
  assert.equal(hitTestClaymationScene(MOON_POS.nx, MOON_POS.ny, w, h), 'moon');
  assert.equal(hitTestClaymationScene(TURNTABLE_POS.nx, TURNTABLE_POS.ny, w, h), 'turntable');
  assert.equal(hitTestClaymationScene(PALETTE_POS.nx, PALETTE_POS.ny, w, h), 'palette');
  assert.equal(hitTestClaymationScene(0.5, 0.52, w, h), 'stage');
});

test('clicking studio props triggers clapper take increment, lighting gels, onion skin, sheep expressions, moon pendulum, and clay props', () => {
  const w = 1440;
  const h = 900;
  let state = createInitialClaymationState();

  // 1. Clapperboard snap increments take & flashes camera shutter
  const clap = recordClaymationClick(state, CLAPPER_POS.nx, CLAPPER_POS.ny, w, h, 1000);
  assert.equal(clap.kind, 'clapperboard');
  assert.equal(clap.nextState.takeNumber, 2);
  assert.ok(evaluateClaymationBoosts(clap.nextState, 1180).shutterFlash > 0.5);
  state = clap.nextState;

  // 2. Spotlight cycles lighting gel mood: warm -> moonlight -> sunset -> noir -> warm
  const sp1 = recordClaymationClick(state, SPOTLIGHT_LEFT_POS.nx, SPOTLIGHT_LEFT_POS.ny, w, h, 1300);
  assert.equal(sp1.kind, 'spotlight');
  assert.equal(sp1.nextState.lightingMode, 'moonlight');
  state = sp1.nextState;

  // 3. 35mm Camera toggles authentic stop-motion onion-skinning mode
  const cam = recordClaymationClick(state, CAMERA_POS.nx, CAMERA_POS.ny, w, h, 1400);
  assert.equal(cam.kind, 'camera');
  assert.equal(cam.nextState.onionSkinEnabled, true);
  assert.ok(evaluateClaymationBoosts(cam.nextState, 1500).cameraSpinBoost > 1);
  state = cam.nextState;

  // 4. Woolly Clay Sheep hops and cycles replaceable clay mouth expressions
  const sheep = recordClaymationClick(state, SHEEP_POS.nx, SHEEP_POS.ny, w, h, 1600);
  assert.equal(sheep.kind, 'sheep');
  assert.equal(sheep.nextState.sheepExpressionIndex, 1);
  assert.ok(evaluateClaymationBoosts(sheep.nextState, 1850).sheepHopBoost > 0.2);
  state = sheep.nextState;

  // 5. Dangling brass-wire crescent moon swings like a damped pendulum
  const moon = recordClaymationClick(state, MOON_POS.nx - 0.01, MOON_POS.ny, w, h, 2000);
  assert.equal(moon.kind, 'moon');
  assert.notEqual(evaluateClaymationBoosts(moon.nextState, 2220).moonPendulumRad, 0);
  state = moon.nextState;

  // 6. Clicking color palette changes active plasticine color, clicking open stage pinches clay props (capped at MAX_CLAY_PROPS)
  const pal = recordClaymationClick(state, PALETTE_POS.nx, PALETTE_POS.ny, w, h, 2300);
  assert.equal(pal.kind, 'palette');
  assert.ok(pal.nextState.activeColorIndex >= 0 && pal.nextState.activeColorIndex < CLAY_COLOR_SWATCHES.length);
  state = pal.nextState;

  for (let i = 0; i < MAX_CLAY_PROPS + 3; i++) {
    const res = recordClaymationClick(state, 0.48 + (i % 4) * 0.03, 0.45, w, h, 2500 + i * 20);
    assert.equal(res.kind, 'stage');
    state = res.nextState;
  }
  assert.equal(state.props.length, MAX_CLAY_PROPS);
  assert.equal(hasActiveClaymationTransient(state, 2600), true);
  assert.equal(hasActiveClaymationTransient(state, 12000), false);
});

test('dragging the clay turntable stretches the sculpture live and springs back elastically on release', () => {
  const w = 1440;
  const h = 900;
  let state = createInitialClaymationState();

  const down = beginClaymationPointerDown(state, TURNTABLE_POS.nx, TURNTABLE_POS.ny, w, h);
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingSculpture, true);

  const dragged = updateClaymationPointer(
    down.nextState,
    TURNTABLE_POS.nx + 0.08,
    TURNTABLE_POS.ny - 0.1,
    true,
    w,
    h,
  );
  assert.ok(dragged.sculptStretchX > 0.25);
  assert.ok(dragged.sculptStretchY > 0.3);

  const up = endClaymationPointerUp(dragged, 4000);
  assert.equal(up.sculpted, true);
  assert.equal(up.nextState.draggingSculpture, false);

  // Immediately after release, damped spring wobble is active and click-cycling is suppressed briefly
  const springBoost = evaluateClaymationBoosts(up.nextState, 4060);
  assert.ok(Math.abs(springBoost.sculptStretchY) > 0.05 || Math.abs(springBoost.sculptWobble) > 0.01);

  const accidentalClick = recordClaymationClick(
    up.nextState,
    TURNTABLE_POS.nx,
    TURNTABLE_POS.ny,
    w,
    h,
    4100,
  );
  assert.equal(accidentalClick.kind, 'ignored');

  // After cooldown, clicking turntable cycles clay figurine cleanly
  const deliberateClick = recordClaymationClick(
    up.nextState,
    TURNTABLE_POS.nx,
    TURNTABLE_POS.ny,
    w,
    h,
    4500,
  );
  assert.equal(deliberateClick.kind, 'turntable');
  assert.equal(deliberateClick.nextState.sculptureIndex, 1);
});

test('evaluateGhostClayContacts computes volume-conserving clay squish, lean-away, moon swing, prop denting, and reciprocal ghost recoil', () => {
  // Far away in open sky: zero contact deformation across all objects
  const far = evaluateGhostClayContacts(0.05, 0.05, [], 0);
  assert.equal(far.sheep.contactStrength, 0);
  assert.equal(far.turntable.contactStrength, 0);
  assert.equal(far.cottage.contactStrength, 0);
  assert.equal(far.moon.contactStrength, 0);
  assert.equal(far.ghostRecoil.touchingAny, false);

  // Pressing from left side of Woolly Sheep: compresses horizontally, bulges vertically, leans right, recoils ghost
  const touchSheepSide = evaluateGhostClayContacts(SHEEP_POS.nx - 0.05, SHEEP_POS.ny - 0.01, [], 0);
  assert.ok(touchSheepSide.sheep.contactStrength > 0.5, 'sheep should strongly deform on ghost touch');
  assert.ok(touchSheepSide.sheep.leanX > 0.08, 'sheep should lean right away from ghost pressing from the left');
  assert.ok(
    Math.abs(touchSheepSide.sheep.squishX * touchSheepSide.sheep.squishY - 1) < 0.06,
    'clay deformation should preserve approximate volume',
  );
  assert.equal(touchSheepSide.ghostRecoil.touchingAny, true);
  assert.ok(touchSheepSide.ghostRecoil.contactPointNorm !== null);

  // Pressing from top onto Turntable Clay Figurine: squashes short & wide!
  const touchTurntableTop = evaluateGhostClayContacts(TURNTABLE_POS.nx, TURNTABLE_POS.ny - 0.12, [], 0);
  assert.ok(touchTurntableTop.turntable.contactStrength > 0.5);
  assert.ok(touchTurntableTop.turntable.squishY < 0.9, 'top press should flatten figurine vertically');
  assert.ok(touchTurntableTop.turntable.squishX > 1.08, 'top press should bulge figurine horizontally');

  // Nudging Dangling Moon pushes its pendulum angle away from ghost
  const touchMoonLeft = evaluateGhostClayContacts(MOON_POS.nx - 0.04, MOON_POS.ny, [], 0);
  assert.ok(touchMoonLeft.moon.contactStrength > 0.5);
  assert.ok(touchMoonLeft.moon.pushSwingRad > 0.1, 'touching left side of moon should swing it right');

  // Stage center resting pose: zero false contact deformation against background cottage
  const centerRest = evaluateGhostClayContacts(0.5, 0.47, [], 0);
  assert.equal(centerRest.cottage.contactStrength, 0);
  assert.equal(centerRest.ghostRecoil.touchingAny, false);

  // Touching Cottage, Hanging Cloud, and a user-pinched clay prop all produce live deformation
  const touchCottage = evaluateGhostClayContacts(COTTAGE_POS.nx + 0.03, COTTAGE_POS.ny, [], 0);
  assert.ok(touchCottage.cottage.contactStrength > 0.45);

  const touchCloud = evaluateGhostClayContacts(CLOUDS_POS[1].nx, CLOUDS_POS[1].ny + 0.03, [], 0);
  assert.ok(touchCloud.clouds[1].contactStrength > 0.5);

  const stageProp = {
    id: 42,
    nx: 0.52,
    ny: 0.48,
    kind: 'mushroom' as const,
    colorIndex: 0,
    rotation: 0,
    scale: 1,
    createdAtMs: 1000,
  };
  const touchProp = evaluateGhostClayContacts(0.51, 0.46, [stageProp], 0);
  assert.ok(touchProp.props[42].contactStrength > 0.6);
});

test('dragging the Little Ghost moves it onto clay objects for real-time deformation and springs back elastically on release', () => {
  const w = 1440;
  const h = 900;
  const ghostBaseNx = 0.5;
  const ghostBaseNy = 0.5;
  let state = createInitialClaymationState();

  assert.equal(hitTestClaymationScene(0.5, 0.5, w, h, 0, ghostBaseNx, ghostBaseNy), 'ghost');

  const down = beginClaymationPointerDown(state, 0.5, 0.5, w, h, 0, ghostBaseNx, ghostBaseNy);
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingGhost, true);

  // Drag ghost right onto the woolly clay sheep
  const dragged = updateClaymationPointer(
    down.nextState,
    SHEEP_POS.nx - 0.04,
    SHEEP_POS.ny - 0.02,
    true,
    w,
    h,
    0,
    ghostBaseNx,
    ghostBaseNy,
  );
  const liveOffset = evaluateClayGhostOffset(dragged, 2000);
  assert.ok(liveOffset.offsetX > 0.1, 'ghost offset should track drag toward sheep');
  assert.equal(hasActiveClaymationTransient(dragged, 2000), true);

  // Live contact deformation at dragged ghost coordinates squishes the sheep!
  const liveContacts = evaluateGhostClayContacts(
    ghostBaseNx + liveOffset.offsetX,
    ghostBaseNy + liveOffset.offsetY,
    [],
    0,
  );
  assert.ok(liveContacts.sheep.contactStrength > 0.55);

  // Releasing triggers damped elastic spring-back & briefly suppresses accidental stage prop spawn
  const up = endClaymationPointerUp(dragged, 3000);
  assert.equal(up.sculpted, true);
  assert.equal(up.nextState.draggingGhost, false);
  assert.equal(hasActiveClaymationTransient(up.nextState, 3100), true);

  const springPos = evaluateClayGhostOffset(up.nextState, 3080);
  assert.ok(Math.hypot(springPos.offsetX, springPos.offsetY) > 0.01);

  const suppressedClick = recordClaymationClick(up.nextState, 0.52, 0.52, w, h, 3100);
  assert.equal(suppressedClick.kind, 'ignored');

  const settled = evaluateClayGhostOffset(up.nextState, 4500);
  assert.deepEqual(settled, { offsetX: 0, offsetY: 0 });
  assert.equal(hasActiveClaymationTransient(up.nextState, 4500), false);
});

test('evaluateClaySceneLighting projects soft occlusion shadows along spotlight rays and adapts surface light as ghost moves', () => {
  const noirRig = evaluateClayLightRig('noir', 0);
  const warmRig = evaluateClayLightRig('warm', 0);
  assert.ok(noirRig.shadowStrength > warmRig.shadowStrength, 'noir mode should cast deeper dramatic shadows');

  // Ghost positioned directly between the left key Fresnel lamp (0.31, 0.115) and the Woolly Sheep (0.675, 0.615)
  const ghostInSheepKeyBeam = evaluateClaySceneLighting(0.56, 0.46, 'warm', [], 0);
  assert.ok(
    ghostInSheepKeyBeam.sheep.occlusionStrength > 0.35,
    'ghost crossing key spotlight ray should cast soft occlusion shadow onto the woolly clay sheep',
  );
  // Meanwhile turntable on the far left is not occluded by ghost on the right
  assert.ok(
    ghostInSheepKeyBeam.turntable.occlusionStrength < 0.08,
    'distant turntable away from ghost should not be occluded',
  );

  // Moving ghost directly in front of the cottage casts a strong soft occlusion onto the cottage & hills
  const ghostAtCottage = evaluateClaySceneLighting(COTTAGE_POS.nx + 0.01, COTTAGE_POS.ny - 0.03, 'warm', [], 0);
  assert.ok(ghostAtCottage.cottage.occlusionStrength > 0.45, 'ghost near cottage should project occlusion onto cottage');
  assert.ok(ghostAtCottage.hills[1].occlusionStrength > 0.3, 'ghost should cast subtle occlusion onto clay hills behind it');

  // Moving ghost from left side of stage to right side shifts dual-spotlight floor shadows & warm/cool lighting bias
  const ghostLeft = evaluateClaySceneLighting(0.24, 0.5, 'warm', [], 0);
  const ghostRight = evaluateClaySceneLighting(0.76, 0.5, 'warm', [], 0);
  assert.ok(ghostLeft.ghostSelfLight.warmBias > ghostRight.ghostSelfLight.warmBias);
  assert.ok(
    ghostRight.ghostFloorShadow.keyOffsetX > ghostLeft.ghostFloorShadow.keyOffsetX,
    'key-lamp floor shadow should shift right as ghost moves right of left spotlight',
  );
  assert.ok(
    ghostLeft.ghostFloorShadow.fillOffsetX < ghostRight.ghostFloorShadow.fillOffsetX,
    'fill-lamp floor shadow should shift left as ghost moves left of right spotlight',
  );
});


