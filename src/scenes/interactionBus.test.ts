import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { evaluateTimeline } from '../timeline/timeline';
import {
  createInitialInteractionHub,
  handleHubClick,
  handleHubPointerDown,
  handleHubPointerMove,
  handleHubPointerUp,
  hasHubActiveTransient,
  isTimelineStageInteractive,
  resolveTargetInteractiveEra,
} from './interactionBus';

test('interactionBus routes events to Batch 1 and Batch 2 interactive eras', () => {
  const slugs = [
    'clay',
    'stained-glass',
    'embroidery',
    'zoetrope',
    'pixel8bit',
    'papercut',
    'particles',
    'devtools',
  ];

  for (const slug of slugs) {
    const idx = ERAS.findIndex((e) => e.slug === slug);
    assert.ok(idx >= 0, `expected era slug ${slug}`);
    const t = INTRO_DURATION + idx * ERA_DURATION + 2.5;
    const tl = evaluateTimeline(t);
    assert.equal(isTimelineStageInteractive(tl), true);
    const resolved = resolveTargetInteractiveEra(tl, 0.5);
    assert.ok(resolved !== null);
    assert.equal(resolved.eraIndex, idx);
  }

  // Click in particles era toggles mode and triggers active transient
  const particlesIdx = ERAS.findIndex((e) => e.slug === 'particles');
  let hub = createInitialInteractionHub();
  const particlesTl = evaluateTimeline(INTRO_DURATION + particlesIdx * ERA_DURATION + 2.5);
  const move = handleHubPointerMove(hub, 0.6, 0.4, 1440, 900, particlesTl);
  assert.equal(move.interactive, true);
  assert.equal(move.cursor, 'crosshair');
  hub = move.nextHub;

  const click = handleHubClick(hub, 0.6, 0.4, 1440, 900, particlesTl, 1000);
  assert.equal(click.changed, true);
  assert.equal(click.nextHub.particles.mode, 'repel');
  assert.equal(hasHubActiveTransient(click.nextHub, 1200), true);
});

test('interactionBus routes Batch 2 drag & click flows for clay, stained-glass, embroidery, and zoetrope', () => {
  let hub = createInitialInteractionHub();

  // Era 02 Clay: stamp wet clay
  const clayIdx = ERAS.findIndex((e) => e.slug === 'clay');
  const clayTl = evaluateTimeline(INTRO_DURATION + clayIdx * ERA_DURATION + 2.0);
  const clayClick = handleHubClick(hub, 0.4, 0.5, 1440, 900, clayTl, 1000);
  assert.equal(clayClick.changed, true);
  assert.equal(clayClick.nextHub.clay.stamps.length, 1);
  hub = clayClick.nextHub;

  // Era 03 Stained Glass: click hanging prism aims beam at knight
  const sgIdx = ERAS.findIndex((e) => e.slug === 'stained-glass');
  const sgTl = evaluateTimeline(INTRO_DURATION + sgIdx * ERA_DURATION + 1.0);
  const sgClick = handleHubClick(hub, 0.555, 0.445, 1440, 900, sgTl, 2000);
  assert.equal(sgClick.changed, true);
  assert.ok(sgClick.nextHub.stainedGlass.prismTiltOverride !== null);
  hub = sgClick.nextHub;

  // Era 04 Embroidery: drag gold wing thread then release -> spring-twang
  const embIdx = ERAS.findIndex((e) => e.slug === 'embroidery');
  const embTl = evaluateTimeline(INTRO_DURATION + embIdx * ERA_DURATION + 1.5);
  const embDown = handleHubPointerDown(hub, 0.58, 0.52, 1440, 900, embTl, 3000);
  assert.equal(embDown.dragging, true);
  const embMove = handleHubPointerMove(embDown.nextHub, 0.45, 0.48, 1440, 900, embTl);
  assert.equal(embMove.cursor, 'grabbing');
  const embUp = handleHubPointerUp(embMove.nextHub, 3200);
  assert.equal(embUp.changed, true);
  assert.equal(embUp.nextHub.embroidery.draggingThread, false);
  assert.equal(embUp.nextHub.embroidery.twangAtMs, 3200);
  hub = embUp.nextHub;

  // Era 05 Zoetrope: click brass rim cycles shutter mode
  const zoeIdx = ERAS.findIndex((e) => e.slug === 'zoetrope');
  const zoeTl = evaluateTimeline(INTRO_DURATION + zoeIdx * ERA_DURATION + 2.0);
  const zoeRimClick = handleHubClick(hub, 0.5, 0.175, 1440, 900, zoeTl, 4000);
  assert.equal(zoeRimClick.changed, true);
  assert.equal(zoeRimClick.nextHub.zoetrope.shutterMode, 'wide');
  assert.equal(hasHubActiveTransient(zoeRimClick.nextHub, 4100), true);
});

test('interactionBus marks all 17 eras interactive and routes Batch 3 flows cleanly', () => {
  for (let idx = 0; idx < ERAS.length; idx++) {
    const t = INTRO_DURATION + idx * ERA_DURATION + 2.5;
    const tl = evaluateTimeline(t);
    assert.equal(isTimelineStageInteractive(tl), true, `expected era ${ERAS[idx].slug} interactive`);
  }

  let hub = createInitialInteractionHub();

  // Era 06 Cyanotype: drag compass & toggle floorplan
  const cyanoIdx = ERAS.findIndex((e) => e.slug === 'cyanotype');
  const cyanoTl = evaluateTimeline(INTRO_DURATION + cyanoIdx * ERA_DURATION + 2.5);
  const cyanoDown = handleHubPointerDown(hub, 0.475, 0.36, 1440, 900, cyanoTl, 1000);
  assert.equal(cyanoDown.dragging, true);
  const cyanoMove = handleHubPointerMove(cyanoDown.nextHub, 0.58, 0.45, 1440, 900, cyanoTl);
  assert.equal(cyanoMove.cursor, 'grabbing');
  const cyanoUp = handleHubPointerUp(cyanoMove.nextHub, 1200);
  assert.equal(cyanoUp.nextHub.cyanotype.draggingCompass, false);
  const planClick = handleHubClick(cyanoUp.nextHub, 0.185, 0.56, 1440, 900, cyanoTl, 1500);
  assert.equal(planClick.changed, true);
  assert.equal(planClick.nextHub.cyanotype.planHighlightActive, true);
  hub = planClick.nextHub;

  // Era 08 Rubberhose: click crescent moon wink & hydrant spout
  const rhIdx = ERAS.findIndex((e) => e.slug === 'rubberhose');
  const rhTl = evaluateTimeline(INTRO_DURATION + rhIdx * ERA_DURATION + 2.5);
  const rhMoon = handleHubClick(hub, 0.78, 0.19, 1440, 900, rhTl, 2000);
  assert.equal(rhMoon.changed, true);
  assert.ok(rhMoon.nextHub.rubberhose.moonWinkAtMs !== null);
  hub = rhMoon.nextHub;

  // Era 09 Halftone: click left yellow taxi honks
  const htIdx = ERAS.findIndex((e) => e.slug === 'halftone');
  const htTl = evaluateTimeline(INTRO_DURATION + htIdx * ERA_DURATION + 2.5);
  const htMove = handleHubPointerMove(hub, 0.3, 0.75, 1440, 900, htTl);
  assert.equal(htMove.cursor, 'pointer');
  const htClick = handleHubClick(htMove.nextHub, 0.3, 0.75, 1440, 900, htTl, 3000);
  assert.equal(htClick.changed, true);
  assert.ok(htClick.nextHub.halftone.taxiHonkAtMs !== null);
  hub = htClick.nextHub;

  // Era 13 Neon: click CAFE signboard switches circuit mode + wet asphalt ripple
  const neonIdx = ERAS.findIndex((e) => e.slug === 'neon');
  const neonTl = evaluateTimeline(INTRO_DURATION + neonIdx * ERA_DURATION + 2.5);
  const neonSign = handleHubClick(hub, 0.71, 0.35, 1440, 900, neonTl, 4000);
  assert.equal(neonSign.changed, true);
  assert.equal(neonSign.nextHub.neon.circuitMode, 'overdrive');
  const neonStreet = handleHubClick(neonSign.nextHub, 0.55, 0.80, 1440, 900, neonTl, 4200);
  assert.equal(neonStreet.changed, true);
  assert.equal(neonStreet.nextHub.neon.puddleRipples.length, 1);
  assert.equal(hasHubActiveTransient(neonStreet.nextHub, 4300), true);
});

test('interactionBus routes events for Egypt Papyrus and Renaissance Parchment', () => {
  let hub = createInitialInteractionHub();

  // Egypt Papyrus: click Pharaoh statue + drag Was-Scepter to center to trigger ritual
  const egyptIdx = ERAS.findIndex((e) => e.slug === 'egyptPapyrus');
  assert.equal(egyptIdx, 2);
  const egyptTl = evaluateTimeline(INTRO_DURATION + egyptIdx * ERA_DURATION + 2.5);
  const egyptClick = handleHubClick(hub, 0.365, 0.62, 1440, 900, egyptTl, 1000);
  assert.equal(egyptClick.changed, true);
  assert.equal(egyptClick.nextHub.egyptPapyrus.pharaohReactionAtMs, 1000);
  hub = egyptClick.nextHub;

  const scepterDown = handleHubPointerDown(hub, 0.418, 0.672, 1440, 900, egyptTl, 1200);
  assert.equal(scepterDown.dragging, true);
  assert.equal(scepterDown.nextHub.egyptPapyrus.draggingScepter, true);
  const scepterDrag = handleHubPointerMove(scepterDown.nextHub, 0.52, 0.49, 1440, 900, egyptTl, 1300);
  assert.equal(scepterDrag.cursor, 'grabbing');
  const scepterUp = handleHubPointerUp(scepterDrag.nextHub, 1400);
  assert.equal(scepterUp.changed, true);
  assert.equal(scepterUp.playSfx, true);
  assert.equal(scepterUp.nextHub.egyptPapyrus.scepterRitualAtMs, 1400);
  hub = scepterUp.nextHub;

  // Renaissance Parchment: click Da Vinci ornithopter
  const renIdx = ERAS.findIndex((e) => e.slug === 'renaissanceParchment');
  assert.equal(renIdx, 5);
  const renTl = evaluateTimeline(INTRO_DURATION + renIdx * ERA_DURATION + 2.5);
  const renClick = handleHubClick(hub, 0.74, 0.34, 1440, 900, renTl, 3000);
  assert.equal(renClick.changed, true);
  assert.equal(renClick.nextHub.renaissanceParchment.ornithopterLaunchAtMs, 3000);
  assert.equal(hasHubActiveTransient(renClick.nextHub, 3200), true);
  hub = renClick.nextHub;

  // Claymation Stop-Motion Theater: clapperboard take snap + turntable clay drag-sculpting
  const clayIdx = ERAS.findIndex((e) => e.slug === 'claymation');
  assert.equal(clayIdx, 15);
  const clayTl = evaluateTimeline(INTRO_DURATION + clayIdx * ERA_DURATION + 2.8);
  const clapClick = handleHubClick(hub, 0.72, 0.785, 1440, 900, clayTl, 4000);
  assert.equal(clapClick.changed, true);
  assert.equal(clapClick.nextHub.claymation.takeNumber, 2);
  hub = clapClick.nextHub;

  const turnDown = handleHubPointerDown(hub, 0.245, 0.665, 1440, 900, clayTl, 4200);
  assert.equal(turnDown.dragging, true);
  const turnDrag = handleHubPointerMove(turnDown.nextHub, 0.31, 0.56, 1440, 900, clayTl, 4300);
  assert.equal(turnDrag.cursor, 'grabbing');
  const turnUp = handleHubPointerUp(turnDrag.nextHub, 4400);
  assert.equal(turnUp.changed, true);
  assert.equal(turnUp.playSfx, true);
  assert.equal(hasHubActiveTransient(turnUp.nextHub, 4500), true);
});


