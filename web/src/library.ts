/**
 * A short, hand-picked list of movements so building a routine doesn't start
 * from a blank line. No artwork, no programme to follow — a name, what it
 * works, and one line on doing it well. Everything is optional: she can type
 * her own.
 */

export interface Exercise {
  name: string;
  group: GroupName;
  /** One line, in plain words. Not a coaching manual. */
  cue: string;
}

export type GroupName = 'Legs & glutes' | 'Upper body' | 'Core' | 'Full body' | 'Cardio' | 'Mobility';

export const LIBRARY: Exercise[] = [
  // Legs & glutes
  { name: 'Squat', group: 'Legs & glutes', cue: 'Chest up, knees track over your toes, sit back and stand tall.' },
  { name: 'Hip thrust', group: 'Legs & glutes', cue: 'Ribs down, push through your heels, squeeze at the top.' },
  { name: 'Romanian deadlift', group: 'Legs & glutes', cue: 'Soft knees, send the hips back, keep the bar close.' },
  { name: 'Walking lunge', group: 'Legs & glutes', cue: 'Long step, back knee drops straight down, push through the front foot.' },
  { name: 'Step-up', group: 'Legs & glutes', cue: 'Whole foot on the step, stand up without pushing off the back leg.' },
  { name: 'Glute bridge', group: 'Legs & glutes', cue: 'Heels close, lift until hips are level with knees, hold a second.' },
  { name: 'Calf raise', group: 'Legs & glutes', cue: 'All the way up, all the way down, no bouncing.' },

  // Upper body
  { name: 'Push-up', group: 'Upper body', cue: 'Hands under shoulders, body one line, chest to the floor.' },
  { name: 'Dumbbell row', group: 'Upper body', cue: 'Flat back, pull the elbow past your ribs, lower slow.' },
  { name: 'Shoulder press', group: 'Upper body', cue: 'Squeeze the ribs down so the press comes from the shoulders.' },
  { name: 'Pull-up', group: 'Upper body', cue: 'Start from straight arms, lead with the chest, lower with control.' },
  { name: 'Bench press', group: 'Upper body', cue: 'Feet planted, shoulder blades back, bar to mid-chest.' },
  { name: 'Bicep curl', group: 'Upper body', cue: 'Elbows pinned to your sides, no swinging.' },
  { name: 'Band pull-apart', group: 'Upper body', cue: 'Arms straight, pull to shoulder height, slow back.' },

  // Core
  { name: 'Plank', group: 'Core', cue: 'Squeeze glutes, ribs down, breathe the whole way through.' },
  { name: 'Dead bug', group: 'Core', cue: 'Lower back stays glued to the floor; opposite arm and leg only.' },
  { name: 'Side plank', group: 'Core', cue: 'Stack the hips, lift the bottom ribs away from the floor.' },
  { name: 'Hollow hold', group: 'Core', cue: 'Lower back flat, arms by your ears, as long as you can hold.' },
  { name: 'Hanging knee raise', group: 'Core', cue: 'No swinging — curl the hips up, lower slowly.' },
  { name: 'Russian twist', group: 'Core', cue: 'Chest tall, turn from the ribs, not the arms.' },

  // Full body
  { name: 'Deadlift', group: 'Full body', cue: 'Bar over mid-foot, flat back, stand by pushing the floor away.' },
  { name: 'Kettlebell swing', group: 'Full body', cue: 'Hips snap, arms are rope, the bell floats to chest height.' },
  { name: 'Burpee', group: 'Full body', cue: 'Chest to floor, jump the feet in, land soft.' },
  { name: 'Thruster', group: 'Full body', cue: 'One smooth move: squat, then press straight out of the bottom.' },
  { name: 'Farmer carry', group: 'Full body', cue: 'Tall and quiet — no leaning, no rushing.' },
  { name: 'Sled push', group: 'Full body', cue: 'Low and long, drive through the legs, arms locked.' },

  // Cardio
  { name: 'Easy run', group: 'Cardio', cue: 'Conversation pace. If you cannot talk, slow down.' },
  { name: 'Tempo run', group: 'Cardio', cue: 'Comfortably hard, steady, short sentences only.' },
  { name: 'Interval run', group: 'Cardio', cue: 'Hard for the work, genuinely easy for the rest.' },
  { name: 'Row', group: 'Cardio', cue: 'Legs, then body, then arms — reverse it on the way back.' },
  { name: 'Bike', group: 'Cardio', cue: 'Steady spin, relaxed shoulders, breathe through the nose if you can.' },
  { name: 'Skipping', group: 'Cardio', cue: 'Small hops, wrists do the work, land on the balls of your feet.' },
  { name: 'Stair climb', group: 'Cardio', cue: 'Whole foot on the step, walk up, walk down easy.' },

  // Mobility
  { name: 'Hip flexor stretch', group: 'Mobility', cue: 'Tuck the tailbone first, then lean forward. 45 seconds a side.' },
  { name: 'Hamstring stretch', group: 'Mobility', cue: 'Long spine, hinge from the hip, breathe out to go further.' },
  { name: 'Cat-cow', group: 'Mobility', cue: 'Move with the breath, slowly, five each way.' },
  { name: 'Thoracic opener', group: 'Mobility', cue: 'Knees down, hand behind the head, turn the chest up.' },
  { name: 'Ankle rocks', group: 'Mobility', cue: 'Knee over the toe, heel stays down, ten each side.' },
  { name: 'Shoulder dislocate', group: 'Mobility', cue: 'Wide grip on a band or broomstick, slow pass over the head.' },
];

export const LIBRARY_GROUPS: GroupName[] = [
  'Legs & glutes',
  'Upper body',
  'Core',
  'Full body',
  'Cardio',
  'Mobility',
];

export function inGroup(group: GroupName): Exercise[] {
  return LIBRARY.filter((e) => e.group === group);
}

/** The cue for a movement, when it is one we know. */
export function cueFor(name: string): string | undefined {
  return LIBRARY.find((e) => e.name.toLowerCase() === name.trim().toLowerCase())?.cue;
}
