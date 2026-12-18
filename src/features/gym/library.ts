// Built-in exercise list for the picker. Picking one adds it to the couple's
// shared exercises (or reuses the one with the same name), so history and
// settings stay in one place.
import type { ExerciseKind, MuscleGroup } from './api';

export type LibraryExercise = {
  name: string;
  muscle: MuscleGroup;
  kind: ExerciseKind;
  /** Suggested rep range for the progression coach. */
  reps?: [number, number];
};

const COMPOUND: [number, number] = [6, 10];
const ISOLATION: [number, number] = [10, 15];
const MACHINE: [number, number] = [8, 12];
const BODYWEIGHT: [number, number] = [8, 15];

const e = (
  name: string,
  muscle: MuscleGroup,
  kind: ExerciseKind,
  reps?: [number, number],
): LibraryExercise => ({ name, muscle, kind, reps });

export const LIBRARY: LibraryExercise[] = [
  // Chest
  e('Barbell bench press', 'chest', 'free_weight', COMPOUND),
  e('Incline barbell bench press', 'chest', 'free_weight', COMPOUND),
  e('Decline bench press', 'chest', 'free_weight', COMPOUND),
  e('Dumbbell bench press', 'chest', 'free_weight', MACHINE),
  e('Incline dumbbell press', 'chest', 'free_weight', MACHINE),
  e('Dumbbell fly', 'chest', 'free_weight', ISOLATION),
  e('Chest press machine', 'chest', 'machine', MACHINE),
  e('Incline chest press machine', 'chest', 'machine', MACHINE),
  e('Pec deck', 'chest', 'machine', ISOLATION),
  e('Cable crossover', 'chest', 'cable', ISOLATION),
  e('Low-to-high cable fly', 'chest', 'cable', ISOLATION),
  e('Smith machine bench press', 'chest', 'machine', MACHINE),
  e('Push-up', 'chest', 'bodyweight', BODYWEIGHT),
  e('Chest dip', 'chest', 'bodyweight', BODYWEIGHT),

  // Back
  e('Deadlift', 'back', 'free_weight', [3, 6]),
  e('Barbell row', 'back', 'free_weight', COMPOUND),
  e('Pendlay row', 'back', 'free_weight', COMPOUND),
  e('One-arm dumbbell row', 'back', 'free_weight', MACHINE),
  e('T-bar row', 'back', 'free_weight', COMPOUND),
  e('Lat pulldown', 'back', 'cable', MACHINE),
  e('Close-grip lat pulldown', 'back', 'cable', MACHINE),
  e('Seated cable row', 'back', 'cable', MACHINE),
  e('Straight-arm pulldown', 'back', 'cable', ISOLATION),
  e('Seated row machine', 'back', 'machine', MACHINE),
  e('Chest-supported row machine', 'back', 'machine', MACHINE),
  e('Assisted pull-up machine', 'back', 'machine', MACHINE),
  e('Pull-up', 'back', 'bodyweight', [5, 12]),
  e('Chin-up', 'back', 'bodyweight', [5, 12]),
  e('Inverted row', 'back', 'bodyweight', BODYWEIGHT),
  e('Back extension', 'back', 'bodyweight', BODYWEIGHT),
  e('Rack pull', 'back', 'free_weight', [3, 6]),

  // Shoulders
  e('Overhead press', 'shoulders', 'free_weight', COMPOUND),
  e('Seated dumbbell shoulder press', 'shoulders', 'free_weight', MACHINE),
  e('Arnold press', 'shoulders', 'free_weight', MACHINE),
  e('Shoulder press machine', 'shoulders', 'machine', MACHINE),
  e('Dumbbell lateral raise', 'shoulders', 'free_weight', ISOLATION),
  e('Cable lateral raise', 'shoulders', 'cable', ISOLATION),
  e('Lateral raise machine', 'shoulders', 'machine', ISOLATION),
  e('Front raise', 'shoulders', 'free_weight', ISOLATION),
  e('Rear delt fly', 'shoulders', 'free_weight', ISOLATION),
  e('Reverse pec deck', 'shoulders', 'machine', ISOLATION),
  e('Face pull', 'shoulders', 'cable', ISOLATION),
  e('Upright row', 'shoulders', 'free_weight', MACHINE),
  e('Barbell shrug', 'shoulders', 'free_weight', ISOLATION),
  e('Dumbbell shrug', 'shoulders', 'free_weight', ISOLATION),

  // Arms
  e('Barbell curl', 'arms', 'free_weight', MACHINE),
  e('EZ-bar curl', 'arms', 'free_weight', MACHINE),
  e('Dumbbell curl', 'arms', 'free_weight', ISOLATION),
  e('Hammer curl', 'arms', 'free_weight', ISOLATION),
  e('Incline dumbbell curl', 'arms', 'free_weight', ISOLATION),
  e('Preacher curl', 'arms', 'free_weight', ISOLATION),
  e('Preacher curl machine', 'arms', 'machine', ISOLATION),
  e('Cable curl', 'arms', 'cable', ISOLATION),
  e('Concentration curl', 'arms', 'free_weight', ISOLATION),
  e('Triceps pushdown', 'arms', 'cable', ISOLATION),
  e('Rope pushdown', 'arms', 'cable', ISOLATION),
  e('Overhead cable triceps extension', 'arms', 'cable', ISOLATION),
  e('Skull crusher', 'arms', 'free_weight', MACHINE),
  e('Overhead dumbbell triceps extension', 'arms', 'free_weight', ISOLATION),
  e('Close-grip bench press', 'arms', 'free_weight', COMPOUND),
  e('Triceps dip machine', 'arms', 'machine', MACHINE),
  e('Bench dip', 'arms', 'bodyweight', BODYWEIGHT),
  e('Wrist curl', 'arms', 'free_weight', ISOLATION),

  // Legs
  e('Back squat', 'legs', 'free_weight', COMPOUND),
  e('Front squat', 'legs', 'free_weight', COMPOUND),
  e('Goblet squat', 'legs', 'free_weight', MACHINE),
  e('Smith machine squat', 'legs', 'machine', MACHINE),
  e('Hack squat', 'legs', 'machine', MACHINE),
  e('Leg press', 'legs', 'machine', MACHINE),
  e('Single-leg press', 'legs', 'machine', MACHINE),
  e('Leg extension', 'legs', 'machine', ISOLATION),
  e('Lying leg curl', 'legs', 'machine', ISOLATION),
  e('Seated leg curl', 'legs', 'machine', ISOLATION),
  e('Romanian deadlift', 'legs', 'free_weight', COMPOUND),
  e('Dumbbell Romanian deadlift', 'legs', 'free_weight', MACHINE),
  e('Bulgarian split squat', 'legs', 'free_weight', MACHINE),
  e('Walking lunge', 'legs', 'free_weight', MACHINE),
  e('Reverse lunge', 'legs', 'free_weight', MACHINE),
  e('Step-up', 'legs', 'free_weight', MACHINE),
  e('Standing calf raise', 'legs', 'machine', ISOLATION),
  e('Seated calf raise', 'legs', 'machine', ISOLATION),
  e('Calf press on leg press', 'legs', 'machine', ISOLATION),
  e('Adductor machine', 'legs', 'machine', ISOLATION),
  e('Bodyweight squat', 'legs', 'bodyweight', [12, 20]),
  e('Pistol squat', 'legs', 'bodyweight', [3, 8]),
  e('Nordic curl', 'legs', 'bodyweight', [3, 8]),

  // Glutes
  e('Barbell hip thrust', 'glutes', 'free_weight', MACHINE),
  e('Hip thrust machine', 'glutes', 'machine', MACHINE),
  e('Glute bridge', 'glutes', 'bodyweight', BODYWEIGHT),
  e('Abductor machine', 'glutes', 'machine', ISOLATION),
  e('Cable kickback', 'glutes', 'cable', ISOLATION),
  e('Glute kickback machine', 'glutes', 'machine', ISOLATION),
  e('Sumo deadlift', 'glutes', 'free_weight', [3, 6]),
  e('Cable pull-through', 'glutes', 'cable', ISOLATION),
  e('Frog pump', 'glutes', 'bodyweight', [15, 30]),

  // Core
  e('Plank', 'core', 'bodyweight'),
  e('Side plank', 'core', 'bodyweight'),
  e('Crunch', 'core', 'bodyweight', [12, 25]),
  e('Cable crunch', 'core', 'cable', ISOLATION),
  e('Ab crunch machine', 'core', 'machine', ISOLATION),
  e('Hanging leg raise', 'core', 'bodyweight', BODYWEIGHT),
  e('Captain’s chair knee raise', 'core', 'bodyweight', BODYWEIGHT),
  e('Russian twist', 'core', 'bodyweight', [12, 25]),
  e('Ab wheel rollout', 'core', 'bodyweight', [6, 12]),
  e('Dead bug', 'core', 'bodyweight', [8, 15]),
  e('Pallof press', 'core', 'cable', ISOLATION),
  e('Woodchopper', 'core', 'cable', ISOLATION),
  e('Mountain climber', 'core', 'bodyweight', [20, 40]),

  // Full body
  e('Kettlebell swing', 'full_body', 'free_weight', [12, 20]),
  e('Clean and press', 'full_body', 'free_weight', [3, 6]),
  e('Power clean', 'full_body', 'free_weight', [2, 5]),
  e('Thruster', 'full_body', 'free_weight', MACHINE),
  e('Farmer’s carry', 'full_body', 'free_weight'),
  e('Burpee', 'full_body', 'bodyweight', [10, 20]),
  e('Turkish get-up', 'full_body', 'free_weight', [3, 6]),
  e('Sled push', 'full_body', 'free_weight'),

  // Cardio
  e('Treadmill', 'cardio', 'cardio'),
  e('Incline treadmill walk', 'cardio', 'cardio'),
  e('Outdoor run', 'cardio', 'cardio'),
  e('Exercise bike', 'cardio', 'cardio'),
  e('Spin bike', 'cardio', 'cardio'),
  e('Rowing machine', 'cardio', 'cardio'),
  e('Elliptical', 'cardio', 'cardio'),
  e('Stair climber', 'cardio', 'cardio'),
  e('Skipping rope', 'cardio', 'cardio'),
  e('Swimming', 'cardio', 'cardio'),
  e('Cycling', 'cardio', 'cardio'),
  e('Walk', 'cardio', 'cardio'),
];

const normal = (s: string) => s.trim().toLowerCase();

/** Library entries whose name contains the search text. */
export function searchLibrary(query: string): LibraryExercise[] {
  const q = normal(query);
  return q ? LIBRARY.filter((x) => normal(x.name).includes(q)) : LIBRARY;
}

export function libraryEntry(name: string): LibraryExercise | undefined {
  const n = normal(name);
  return LIBRARY.find((x) => normal(x.name) === n);
}
