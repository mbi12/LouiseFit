/**
 * The exercise library.
 *
 * Written, not scraped: every entry is a movement with an equipment need, a
 * difficulty, two lines on doing it well, and a named alternative. No images —
 * a stock photo of someone else is not more useful than the words, and a broken
 * image URL is worse than none.
 *
 * `recommended` is a starting point, not a prescription; the routine builder
 * lets her change every number.
 */

export type GroupName =
  | 'Legs & glutes'
  | 'Upper body'
  | 'Core'
  | 'Full body'
  | 'Cardio'
  | 'Mobility';

export type Equipment =
  | 'None'
  | 'Bodyweight'
  | 'Dumbbells'
  | 'Barbell'
  | 'Machine'
  | 'Bands'
  | 'Kettlebell'
  | 'Cardio machine';

export type Level = 'Starting out' | 'Comfortable' | 'Advanced';

export interface Exercise {
  name: string;
  group: GroupName;
  /** The muscle this is mainly for. */
  target: string;
  /** What else it works, in plain words. */
  secondary: string[];
  equipment: Equipment;
  level: Level;
  /** One line to remember. */
  cue: string;
  /** Two steps at most. */
  steps: string[];
  /** Names of other movements in this library that do a similar job. */
  alternatives: string[];
  recommended: { sets: number; reps: number };
}

export const LIBRARY_GROUPS: GroupName[] = [
  'Legs & glutes',
  'Upper body',
  'Core',
  'Full body',
  'Cardio',
  'Mobility',
];

export const EQUIPMENT: Equipment[] = [
  'None',
  'Bodyweight',
  'Dumbbells',
  'Barbell',
  'Machine',
  'Bands',
  'Kettlebell',
  'Cardio machine',
];

export const LEVELS: Level[] = ['Starting out', 'Comfortable', 'Advanced'];

export const LIBRARY: Exercise[] = [
  // ── Legs & glutes ─────────────────────────────────────────
  {
    name: 'Squat',
    group: 'Legs & glutes',
    target: 'Quadriceps',
    secondary: ['Glutes', 'Core'],
    equipment: 'Barbell',
    level: 'Comfortable',
    cue: 'Chest up, knees track over your toes, sit back and stand tall.',
    steps: [
      'Feet about hip-width, toes slightly out. Lean into the weight of your heels.',
      'Lower until your thighs are level, then stand by pushing the floor away.',
    ],
    alternatives: ['Goblet squat', 'Hip thrust', 'Step-up'],
    recommended: { sets: 4, reps: 8 },
  },
  {
    name: 'Goblet squat',
    group: 'Legs & glutes',
    target: 'Quadriceps',
    secondary: ['Glutes', 'Core'],
    equipment: 'Dumbbells',
    level: 'Starting out',
    cue: 'One weight at the chest keeps you upright while you learn the pattern.',
    steps: [
      'Hold one dumbbell or kettlebell against your chest, elbows tucked.',
      'Sit straight down between your knees, then stand tall.',
    ],
    alternatives: ['Squat', 'Step-up'],
    recommended: { sets: 3, reps: 12 },
  },
  {
    name: 'Hip thrust',
    group: 'Legs & glutes',
    target: 'Glutes',
    secondary: ['Hamstrings'],
    equipment: 'Barbell',
    level: 'Comfortable',
    cue: 'Ribs down, push through your heels, squeeze at the top.',
    steps: [
      'Shoulders on a bench, feet flat and close, weight across your hips.',
      'Lift until your hips are level with your knees and hold a second.',
    ],
    alternatives: ['Glute bridge', 'Romanian deadlift'],
    recommended: { sets: 4, reps: 12 },
  },
  {
    name: 'Glute bridge',
    group: 'Legs & glutes',
    target: 'Glutes',
    secondary: ['Hamstrings', 'Core'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Heels close, lift until hips are level with knees, hold a second.',
    steps: [
      'Lie on your back, knees bent, heels a hand-span from your hips.',
      'Press through your heels and lift your hips; lower slowly.',
    ],
    alternatives: ['Hip thrust', 'Romanian deadlift'],
    recommended: { sets: 3, reps: 15 },
  },
  {
    name: 'Romanian deadlift',
    group: 'Legs & glutes',
    target: 'Hamstrings',
    secondary: ['Glutes', 'Back'],
    equipment: 'Barbell',
    level: 'Comfortable',
    cue: 'Soft knees, send the hips back, keep the bar close.',
    steps: [
      'Stand tall with the weight at your thighs, knees softly bent.',
      'Push your hips back and slide the weight down your legs until you feel a stretch, then stand.',
    ],
    alternatives: ['Hip thrust', 'Kettlebell swing'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Walking lunge',
    group: 'Legs & glutes',
    target: 'Quadriceps',
    secondary: ['Glutes', 'Balance'],
    equipment: 'Dumbbells',
    level: 'Comfortable',
    cue: 'Long step, back knee drops straight down, push through the front foot.',
    steps: [
      'Step forward far enough that both knees can bend to about ninety degrees.',
      'Push through the front heel to stand, then swap legs.',
    ],
    alternatives: ['Step-up', 'Goblet squat'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Step-up',
    group: 'Legs & glutes',
    target: 'Glutes',
    secondary: ['Quadriceps', 'Balance'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Whole foot on the step, stand up without pushing off the back leg.',
    steps: [
      'Use a step or bench at knee height, whole foot on it.',
      'Push through that foot to stand tall, then lower slowly. Same leg, or alternate.',
    ],
    alternatives: ['Walking lunge', 'Goblet squat'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Calf raise',
    group: 'Legs & glutes',
    target: 'Calves',
    secondary: [],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'All the way up, all the way down, no bouncing.',
    steps: [
      'Stand on the edge of a step with your heels hanging off, hold something for balance.',
      'Rise onto the balls of your feet, pause, lower until you feel a stretch.',
    ],
    alternatives: ['Step-up'],
    recommended: { sets: 3, reps: 15 },
  },

  // ── Upper body ────────────────────────────────────────────
  {
    name: 'Push-up',
    group: 'Upper body',
    target: 'Chest',
    secondary: ['Triceps', 'Core'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Hands under shoulders, body one line, chest to the floor.',
    steps: [
      'Hands slightly wider than shoulders; squeeze your glutes so your hips do not sag.',
      'Lower your chest toward the floor, elbows back at about forty-five degrees, then press up.',
    ],
    alternatives: ['Bench press', 'Shoulder press'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Bench press',
    group: 'Upper body',
    target: 'Chest',
    secondary: ['Triceps', 'Shoulders'],
    equipment: 'Barbell',
    level: 'Advanced',
    cue: 'Feet planted, shoulder blades back, bar to mid-chest.',
    steps: [
      'Lie with your eyes under the bar, shoulder blades pulled back and down.',
      'Lower the bar to mid-chest with your elbows at an angle, then press to a straight arm.',
    ],
    alternatives: ['Push-up', 'Shoulder press'],
    recommended: { sets: 4, reps: 8 },
  },
  {
    name: 'Dumbbell row',
    group: 'Upper body',
    target: 'Back',
    secondary: ['Biceps', 'Core'],
    equipment: 'Dumbbells',
    level: 'Starting out',
    cue: 'Flat back, pull the elbow past your ribs, lower slow.',
    steps: [
      'Hinge forward with one hand on a bench, back flat, weight hanging.',
      'Pull the weight toward your hip, elbow close to your side, then lower under control.',
    ],
    alternatives: ['Pull-up', 'Band pull-apart'],
    recommended: { sets: 3, reps: 12 },
  },
  {
    name: 'Pull-up',
    group: 'Upper body',
    target: 'Back',
    secondary: ['Biceps', 'Core'],
    equipment: 'Bodyweight',
    level: 'Advanced',
    cue: 'Start from straight arms, lead with the chest, lower with control.',
    steps: [
      'Hang with hands just wider than your shoulders, ribs down.',
      'Pull your chest toward the bar, then lower all the way to straight arms.',
    ],
    alternatives: ['Dumbbell row', 'Band pull-apart'],
    recommended: { sets: 3, reps: 6 },
  },
  {
    name: 'Shoulder press',
    group: 'Upper body',
    target: 'Shoulders',
    secondary: ['Triceps', 'Core'],
    equipment: 'Dumbbells',
    level: 'Comfortable',
    cue: 'Squeeze the ribs down so the press comes from the shoulders.',
    steps: [
      'Stand or sit tall with the weights at shoulder height, wrists stacked over elbows.',
      'Press overhead without arching your back, then lower slowly.',
    ],
    alternatives: ['Push-up', 'Band pull-apart'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Bicep curl',
    group: 'Upper body',
    target: 'Biceps',
    secondary: [],
    equipment: 'Dumbbells',
    level: 'Starting out',
    cue: 'Elbows pinned to your sides, no swinging.',
    steps: [
      'Stand tall, arms straight, palms facing forward.',
      'Curl the weights to your shoulders, keeping elbows still, then lower slowly.',
    ],
    alternatives: ['Dumbbell row'],
    recommended: { sets: 3, reps: 12 },
  },
  {
    name: 'Band pull-apart',
    group: 'Upper body',
    target: 'Upper back',
    secondary: ['Shoulders'],
    equipment: 'Bands',
    level: 'Starting out',
    cue: 'Arms straight, pull to shoulder height, slow back.',
    steps: [
      'Hold a band at shoulder height with straight arms, hands about shoulder-width.',
      'Pull the band apart until it touches your chest, then return slowly.',
    ],
    alternatives: ['Dumbbell row'],
    recommended: { sets: 3, reps: 15 },
  },

  // ── Core ──────────────────────────────────────────────────
  {
    name: 'Plank',
    group: 'Core',
    target: 'Core',
    secondary: ['Shoulders', 'Glutes'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Squeeze glutes, ribs down, breathe the whole way through.',
    steps: [
      'Forearms and toes on the floor, elbows under shoulders, body one straight line.',
      'Hold, breathing normally. Stop when your hips start to drop, not before.',
    ],
    alternatives: ['Dead bug', 'Side plank', 'Hollow hold'],
    recommended: { sets: 3, reps: 30 },
  },
  {
    name: 'Dead bug',
    group: 'Core',
    target: 'Core',
    secondary: ['Hip flexors'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Lower back stays glued to the floor; opposite arm and leg only.',
    steps: [
      'Lie on your back, arms up, knees bent over hips.',
      'Slowly lower one arm and the opposite leg, then return and swap sides.',
    ],
    alternatives: ['Plank', 'Hollow hold'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Side plank',
    group: 'Core',
    target: 'Obliques',
    secondary: ['Shoulders', 'Glutes'],
    equipment: 'Bodyweight',
    level: 'Comfortable',
    cue: 'Stack the hips, lift the bottom ribs away from the floor.',
    steps: [
      'Lie on one side, elbow under shoulder, legs stacked.',
      'Lift your hips so your body is one line and hold; swap sides.',
    ],
    alternatives: ['Plank', 'Russian twist'],
    recommended: { sets: 2, reps: 20 },
  },
  {
    name: 'Hollow hold',
    group: 'Core',
    target: 'Core',
    secondary: ['Hip flexors'],
    equipment: 'Bodyweight',
    level: 'Advanced',
    cue: 'Lower back flat, arms by your ears, as long as you can hold.',
    steps: [
      'Lie on your back, press your lower back into the floor.',
      'Lift shoulders and legs a little and hold, arms overhead.',
    ],
    alternatives: ['Dead bug', 'Plank'],
    recommended: { sets: 3, reps: 20 },
  },
  {
    name: 'Hanging knee raise',
    group: 'Core',
    target: 'Lower abs',
    secondary: ['Grip', 'Hip flexors'],
    equipment: 'Bodyweight',
    level: 'Advanced',
    cue: 'No swinging — curl the hips up, lower slowly.',
    steps: [
      'Hang from a bar with straight arms, shoulders active.',
      'Curl your knees toward your chest, then lower without swinging.',
    ],
    alternatives: ['Dead bug', 'Russian twist'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Russian twist',
    group: 'Core',
    target: 'Obliques',
    secondary: ['Core'],
    equipment: 'Bodyweight',
    level: 'Comfortable',
    cue: 'Chest tall, turn from the ribs, not the arms.',
    steps: [
      'Sit with knees bent, heels down, leaning back slightly with a tall spine.',
      'Turn your ribs to one side, then the other, keeping the chest up.',
    ],
    alternatives: ['Side plank', 'Plank'],
    recommended: { sets: 3, reps: 20 },
  },

  // ── Full body ─────────────────────────────────────────────
  {
    name: 'Deadlift',
    group: 'Full body',
    target: 'Hamstrings',
    secondary: ['Glutes', 'Back', 'Grip'],
    equipment: 'Barbell',
    level: 'Advanced',
    cue: 'Bar over mid-foot, flat back, stand by pushing the floor away.',
    steps: [
      'Bar close to your shins, feet hip-width, chest up and back flat.',
      'Drive through your legs and stand; lower by pushing your hips back.',
    ],
    alternatives: ['Romanian deadlift', 'Kettlebell swing'],
    recommended: { sets: 3, reps: 5 },
  },
  {
    name: 'Kettlebell swing',
    group: 'Full body',
    target: 'Glutes',
    secondary: ['Hamstrings', 'Core', 'Conditioning'],
    equipment: 'Kettlebell',
    level: 'Comfortable',
    cue: 'Hips snap, arms are rope, the bell floats to chest height.',
    steps: [
      'Hinge, bell between your knees, back flat.',
      'Snap your hips forward so the bell swings up on its own; let it come back between your legs.',
    ],
    alternatives: ['Romanian deadlift', 'Deadlift'],
    recommended: { sets: 4, reps: 15 },
  },
  {
    name: 'Burpee',
    group: 'Full body',
    target: 'Whole body',
    secondary: ['Conditioning'],
    equipment: 'Bodyweight',
    level: 'Comfortable',
    cue: 'Chest to floor, jump the feet in, land soft.',
    steps: [
      'From standing, crouch and shoot your feet back into a plank.',
      'Lower your chest, push back up, hop your feet in and stand.',
    ],
    alternatives: ['Skipping', 'Mountain climber'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Thruster',
    group: 'Full body',
    target: 'Whole body',
    secondary: ['Legs', 'Shoulders'],
    equipment: 'Dumbbells',
    level: 'Advanced',
    cue: 'One smooth move: squat, then press straight out of the bottom.',
    steps: [
      'Weights at your shoulders, squat down.',
      'Drive up and let that push carry the weights overhead; lower to the shoulders.',
    ],
    alternatives: ['Goblet squat', 'Shoulder press'],
    recommended: { sets: 3, reps: 10 },
  },
  {
    name: 'Farmer carry',
    group: 'Full body',
    target: 'Grip',
    secondary: ['Core', 'Traps'],
    equipment: 'Dumbbells',
    level: 'Starting out',
    cue: 'Tall and quiet — no leaning, no rushing.',
    steps: [
      'Pick up a weight in each hand and stand tall, shoulders back.',
      'Walk a length at an even pace, then set them down with a flat back.',
    ],
    alternatives: ['Sled push'],
    recommended: { sets: 3, reps: 40 },
  },
  {
    name: 'Sled push',
    group: 'Full body',
    target: 'Legs',
    secondary: ['Conditioning', 'Core'],
    equipment: 'Machine',
    level: 'Comfortable',
    cue: 'Low and long, drive through the legs, arms locked.',
    steps: [
      'Hands on the frame, body at an angle, arms straight.',
      'Push with short strong steps for a set distance.',
    ],
    alternatives: ['Farmer carry'],
    recommended: { sets: 4, reps: 20 },
  },
  {
    name: 'Mountain climber',
    group: 'Full body',
    target: 'Core',
    secondary: ['Conditioning', 'Shoulders'],
    equipment: 'Bodyweight',
    level: 'Starting out',
    cue: 'Hips low and quiet; the knees move, not the back.',
    steps: [
      'Start in a plank with hands under shoulders.',
      'Drive one knee toward your chest, then the other, at a pace you can hold.',
    ],
    alternatives: ['Burpee', 'Plank'],
    recommended: { sets: 3, reps: 30 },
  },

  // ── Cardio ────────────────────────────────────────────────
  {
    name: 'Easy run',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Legs'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Conversation pace. If you cannot talk, slow down.',
    steps: [
      'Run or walk-run so you could hold a conversation the whole way.',
      'Finish feeling like you had more, not less.',
    ],
    alternatives: ['Tempo run', 'Interval run', 'Bike'],
    recommended: { sets: 1, reps: 30 },
  },
  {
    name: 'Tempo run',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Legs'],
    equipment: 'None',
    level: 'Comfortable',
    cue: 'Comfortably hard, steady, short sentences only.',
    steps: [
      'Warm up easy for five to ten minutes.',
      'Run at a pace you could hold in short sentences, then cool down easy.',
    ],
    alternatives: ['Easy run', 'Interval run'],
    recommended: { sets: 1, reps: 20 },
  },
  {
    name: 'Interval run',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Legs'],
    equipment: 'None',
    level: 'Advanced',
    cue: 'Hard for the work, genuinely easy for the rest.',
    steps: [
      'Warm up, then run fast for one to two minutes.',
      'Walk or jog easy until you can breathe again, and repeat.',
    ],
    alternatives: ['Tempo run', 'Skipping'],
    recommended: { sets: 6, reps: 60 },
  },
  {
    name: 'Row',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Back', 'Legs'],
    equipment: 'Cardio machine',
    level: 'Comfortable',
    cue: 'Legs, then body, then arms — reverse it on the way back.',
    steps: [
      'Drive with your legs, swing the handle to your ribs, then return arms, body, legs.',
      'Keep a steady stroke rate and breathe with the rhythm.',
    ],
    alternatives: ['Bike', 'Skipping'],
    recommended: { sets: 1, reps: 20 },
  },
  {
    name: 'Bike',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Legs'],
    equipment: 'Cardio machine',
    level: 'Starting out',
    cue: 'Steady spin, relaxed shoulders, breathe through the nose if you can.',
    steps: [
      'Set the saddle so your knee is slightly bent at the bottom.',
      'Spin at a pace you can hold, adding resistance only when it feels easy.',
    ],
    alternatives: ['Easy run', 'Row'],
    recommended: { sets: 1, reps: 30 },
  },
  {
    name: 'Skipping',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Calves', 'Coordination'],
    equipment: 'None',
    level: 'Comfortable',
    cue: 'Small hops, wrists do the work, land on the balls of your feet.',
    steps: [
      'Elbows close to your sides, turn the rope with your wrists.',
      'Small quiet hops. Rest when your calves ask.',
    ],
    alternatives: ['Interval run', 'Burpee'],
    recommended: { sets: 5, reps: 60 },
  },
  {
    name: 'Stair climb',
    group: 'Cardio',
    target: 'Heart & lungs',
    secondary: ['Glutes', 'Calves'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Whole foot on the step, walk up, walk down easy.',
    steps: [
      'Use real stairs or a machine; whole foot on each step.',
      'Walk up at a steady pace, then walk down slowly and repeat.',
    ],
    alternatives: ['Step-up', 'Bike'],
    recommended: { sets: 5, reps: 3 },
  },

  // ── Mobility ──────────────────────────────────────────────
  {
    name: 'Hip flexor stretch',
    group: 'Mobility',
    target: 'Hip flexors',
    secondary: [],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Tuck the tailbone first, then lean forward. 45 seconds a side.',
    steps: [
      'Half-kneel with the back knee down, tailbone tucked.',
      'Lean forward until you feel a stretch at the front of the back hip; hold and breathe.',
    ],
    alternatives: ['Cat-cow', 'Ankle rocks'],
    recommended: { sets: 2, reps: 45 },
  },
  {
    name: 'Hamstring stretch',
    group: 'Mobility',
    target: 'Hamstrings',
    secondary: ['Lower back'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Long spine, hinge from the hip, breathe out to go further.',
    steps: [
      'Heel on a low step, leg almost straight, spine long.',
      'Hinge forward from the hips until you feel the stretch; hold and breathe.',
    ],
    alternatives: ['Cat-cow', 'Hip flexor stretch'],
    recommended: { sets: 2, reps: 45 },
  },
  {
    name: 'Cat-cow',
    group: 'Mobility',
    target: 'Spine',
    secondary: ['Core'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Move with the breath, slowly, five each way.',
    steps: [
      'On hands and knees, breathe in and drop your belly, lifting your chest.',
      'Breathe out and round your back; move slowly between the two.',
    ],
    alternatives: ['Thoracic opener', 'Hip flexor stretch'],
    recommended: { sets: 1, reps: 10 },
  },
  {
    name: 'Thoracic opener',
    group: 'Mobility',
    target: 'Upper back',
    secondary: ['Shoulders'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Knees down, hand behind the head, turn the chest up.',
    steps: [
      'On all fours with one hand behind your head.',
      'Turn your elbow toward the ceiling, following it with your chest; return and repeat.',
    ],
    alternatives: ['Cat-cow', 'Band pull-apart'],
    recommended: { sets: 2, reps: 8 },
  },
  {
    name: 'Ankle rocks',
    group: 'Mobility',
    target: 'Ankles',
    secondary: ['Calves'],
    equipment: 'None',
    level: 'Starting out',
    cue: 'Knee over the toe, heel stays down, ten each side.',
    steps: [
      'Stand facing a wall with one foot forward, heel down.',
      'Rock the front knee toward the wall, keeping the heel planted; repeat.',
    ],
    alternatives: ['Hip flexor stretch'],
    recommended: { sets: 2, reps: 10 },
  },
  {
    name: 'Shoulder dislocate',
    group: 'Mobility',
    target: 'Shoulders',
    secondary: ['Upper back'],
    equipment: 'Bands',
    level: 'Comfortable',
    cue: 'Wide grip on a band or broomstick, slow pass over the head.',
    steps: [
      'Hold a band or stick wide, arms straight, in front of you.',
      'Slowly take it over your head and behind you, then back; widen your grip if it pinches.',
    ],
    alternatives: ['Thoracic opener', 'Band pull-apart'],
    recommended: { sets: 2, reps: 10 },
  },
];

/** A movement she added herself. Deliberately thinner than ours. */
export interface CustomExercise {
  name: string;
  group: GroupName;
  equipment: Equipment;
}

export function inGroup(group: GroupName): Exercise[] {
  return LIBRARY.filter((e) => e.group === group);
}

export function findExercise(name: string): Exercise | undefined {
  const clean = name.trim().toLowerCase();
  return LIBRARY.find((e) => e.name.toLowerCase() === clean);
}

/** The cue for a movement, when it is one we know. */
export function cueFor(name: string): string | undefined {
  return findExercise(name)?.cue;
}

export interface LibFilters {
  query?: string;
  group?: GroupName | 'All';
  equipment?: Equipment | 'All';
  level?: Level | 'All';
  favouritesOnly?: boolean;
  favourites?: string[];
  custom?: CustomExercise[];
}

/**
 * Search across name, target muscle and equipment, then filter. Custom
 * movements are included alongside ours and marked so the UI can say "yours".
 */
export function searchExercises(filters: LibFilters): { exercise: Exercise; custom: boolean }[] {
  const query = (filters.query ?? '').trim().toLowerCase();
  const favourites = (filters.favourites ?? []).map((f) => f.toLowerCase());

  const ours: { exercise: Exercise; custom: boolean }[] = LIBRARY.map((exercise) => ({
    exercise,
    custom: false,
  }));

  const hers = (filters.custom ?? []).map((c) => ({
    custom: true,
    exercise: {
      name: c.name,
      group: c.group,
      target: c.group,
      secondary: [],
      equipment: c.equipment,
      level: 'Starting out' as Level,
      cue: 'Your own movement.',
      steps: [],
      alternatives: [],
      recommended: { sets: 3, reps: 10 },
    },
  }));

  return [...ours, ...hers]
    .filter(({ exercise }) => {
      if (filters.group && filters.group !== 'All' && exercise.group !== filters.group) return false;
      if (filters.equipment && filters.equipment !== 'All' && exercise.equipment !== filters.equipment)
        return false;
      if (filters.level && filters.level !== 'All' && exercise.level !== filters.level) return false;
      if (
        filters.favouritesOnly &&
        !favourites.includes(exercise.name.toLowerCase())
      )
        return false;
      if (!query) return true;
      const haystack = [
        exercise.name,
        exercise.target,
        exercise.group,
        exercise.equipment,
        ...exercise.secondary,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => {
      // Favourites first, then ours before hers, then alphabetical.
      const favA = favourites.includes(a.exercise.name.toLowerCase()) ? 0 : 1;
      const favB = favourites.includes(b.exercise.name.toLowerCase()) ? 0 : 1;
      if (favA !== favB) return favA - favB;
      if (a.custom !== b.custom) return a.custom ? 1 : -1;
      return a.exercise.name.localeCompare(b.exercise.name);
    });
}
