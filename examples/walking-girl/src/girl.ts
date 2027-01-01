/** The girl: look, animations and face, made with guigo-voxel-character-creator. */
import * as THREE from 'three';
import { createCharacter } from 'guigo-voxel-character-creator';

/** Plain JSON: change it here or paste one saved by the character creator page. */
const LOOK = {
  name: 'Mel', height: 'short', width: 'narrow', breasts: false, bust: 'small', skin: 'FBE3D6',
  hair: 'pigtails', hairColor: 'F2A7C3',
  eyes: 'anime', eyeColor: '5FA8D8', brows: 'short', mouth: 'smile', expression: 'neutral', blush: true,
  outfit: 'student', top: 'sailor', topColor1: 'FFF8F0', topColor2: '7FB6F0',
  bottom: 'ruffledSkirt', bottomColor1: '7FB6F0', bottomColor2: 'FFFFFF',
  shoes: 'shoes', shoeColor: 'C25B6E', gloves: 'none', headwear: 'none',
  accessories: ['headBow', 'schoolBackpack'], accessoryColor: 'FF6F9C',
};
/** The package makes her 1.2 m tall; a little taller fits the doors and furniture better. */
const SCALE = 1.2;
/** Metres per second at which the feet of each clip do not slide, for a scale of 1. */
const STRIDE = { Walk: 0.8, Run: 1.5, CrouchWalk: 0.5 };

export type Motion = 'Idle' | 'Walk' | 'Run' | 'Swim' | 'JumpAir' | 'Crouch' | 'CrouchWalk';

export interface Girl {
  readonly group: THREE.Group;
  /** Metres. */
  readonly height: number;
  /** Chooses the animation; `speed` in m/s sets the pace of the steps. */
  setMotion(motion: Motion, speed: number): void;
  /** Waves with a happy face. Only while standing still. */
  wave(): void;
  update(dt: number): void;
}

/** `look` replaces parts of hers: other examples reuse the animations with their own character. */
export function createGirl(look: Partial<typeof LOOK> & Record<string, unknown> = {}): Girl {
  const character = createCharacter({ ...LOOK, ...look }), group = character.group, mixer = new THREE.AnimationMixer(group);
  character.prepareClips(['Idle', 'Walk', 'Run', 'Swim', 'JumpAir', 'Crouch', 'CrouchWalk', 'Wave']);
  const face = character.createFaceLife({ seed: 7 });
  group.scale.setScalar(SCALE);
  group.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

  let motion: Motion = 'Idle', current = mixer.clipAction(character.clips.Idle!).play(), waving = false;
  const fadeTo = (name: string, seconds: number, once = false): void => {
    const next = mixer.clipAction(character.clips[name]!);
    if (next === current) return;
    next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once; next.timeScale = 1;
    next.crossFadeFrom(current, seconds, false).play();
    current = next;
  };
  // the crouch of the package only bends the knees a little: here she also leans and sinks into her skirt, to fit under a grille
  const bone = (name: string): THREE.Object3D => group.getObjectByName(name)!, hip = bone('Quadril'), chest = bone('Tronco'), head = bone('Cabeca'), legs = [bone('PernaD'), bone('PernaE')];
  const LEG = hip.position.y, rest = { hip: 0, chest: 0, head: 0 };
  let low = 0, bent = false;
  /** Takes the pose off before the animation writes the bones, and puts it on again after. */
  const straighten = (): void => { if (!bent) return; hip.position.y = rest.hip; chest.rotation.x = rest.chest; head.rotation.x = rest.head; bent = false; };
  const bend = (): void => {
    for (const leg of legs) leg.scale.y = 1 - 0.3 * low;
    if (!low) return;
    Object.assign(rest, { hip: hip.position.y, chest: chest.rotation.x, head: head.rotation.x }); bent = true;
    hip.position.y -= LEG * 0.3 * low; chest.rotation.x += 0.25 * low; head.rotation.x -= 0.2 * low;
  };
  const stopWaving = (): void => { waving = false; face.setExpression('neutral'); };
  mixer.addEventListener('finished', () => { if (waving) { stopWaving(); fadeTo(motion, 0.25); } });

  return {
    group, height: character.heightMeters * SCALE,
    setMotion(next, speed) {
      if (next !== motion) {
        if (waving) stopWaving();
        fadeTo(next, next === 'JumpAir' ? 0.08 : 0.18, next === 'JumpAir');
        motion = next;
      }
      if (motion === 'Walk' || motion === 'Run' || motion === 'CrouchWalk') current.timeScale = speed / (STRIDE[motion] * SCALE);
    },
    wave() {
      if (waving || motion !== 'Idle') return;
      waving = true; face.setExpression('happy'); fadeTo('Wave', 0.15, true);
    },
    update(dt) {
      const goal = motion === 'Crouch' || motion === 'CrouchWalk' ? 1 : 0;
      low += (goal - low) * (1 - Math.exp(-dt * 12)); if (Math.abs(goal - low) < 0.004) low = goal;
      straighten(); mixer.update(dt); bend(); face.update(dt); },
  };
}
