import type { Equipment, LogType, MuscleGroup } from '../schema';

export interface BuiltinExercise {
  /** Clave estable. NUNCA cambiarla una vez publicada: el historial depende de ella. */
  key: string;
  /** Nombre en inglés; también es el nombre de respaldo si falta una traducción. */
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  logType?: LogType;
}

/**
 * Ejercicios incluidos de serie. Las traducciones viven en
 * src/i18n/locales/<idioma>.ts → exerciseNames.<key>.
 * Añadir ejercicios aquí es seguro: el seed es idempotente.
 */
export const BUILTIN_EXERCISES: readonly BuiltinExercise[] = [
  // Pecho
  { key: 'bench_press_barbell', name: 'Bench Press (Barbell)', muscleGroup: 'chest', equipment: 'barbell' },
  { key: 'bench_press_dumbbell', name: 'Bench Press (Dumbbell)', muscleGroup: 'chest', equipment: 'dumbbell' },
  { key: 'incline_bench_press_barbell', name: 'Incline Bench Press (Barbell)', muscleGroup: 'chest', equipment: 'barbell' },
  { key: 'incline_bench_press_dumbbell', name: 'Incline Bench Press (Dumbbell)', muscleGroup: 'chest', equipment: 'dumbbell' },
  { key: 'decline_bench_press_barbell', name: 'Decline Bench Press (Barbell)', muscleGroup: 'chest', equipment: 'barbell' },
  { key: 'bench_press_smith', name: 'Bench Press (Smith Machine)', muscleGroup: 'chest', equipment: 'smith_machine' },
  { key: 'chest_press_machine', name: 'Chest Press (Machine)', muscleGroup: 'chest', equipment: 'machine' },
  { key: 'chest_fly_dumbbell', name: 'Chest Fly (Dumbbell)', muscleGroup: 'chest', equipment: 'dumbbell' },
  { key: 'chest_fly_machine', name: 'Chest Fly (Machine)', muscleGroup: 'chest', equipment: 'machine' },
  { key: 'cable_crossover', name: 'Cable Crossover', muscleGroup: 'chest', equipment: 'cable' },
  { key: 'push_up', name: 'Push Up', muscleGroup: 'chest', equipment: 'bodyweight', logType: 'reps' },
  { key: 'chest_dip', name: 'Chest Dip', muscleGroup: 'chest', equipment: 'bodyweight', logType: 'reps' },

  // Espalda
  { key: 'deadlift_barbell', name: 'Deadlift (Barbell)', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'pull_up', name: 'Pull Up', muscleGroup: 'back', equipment: 'bodyweight', logType: 'reps' },
  { key: 'pull_up_weighted', name: 'Pull Up (Weighted)', muscleGroup: 'back', equipment: 'bodyweight' },
  { key: 'chin_up', name: 'Chin Up', muscleGroup: 'back', equipment: 'bodyweight', logType: 'reps' },
  { key: 'lat_pulldown_cable', name: 'Lat Pulldown (Cable)', muscleGroup: 'back', equipment: 'cable' },
  { key: 'lat_pulldown_close_grip', name: 'Lat Pulldown – Close Grip (Cable)', muscleGroup: 'back', equipment: 'cable' },
  { key: 'bent_over_row_barbell', name: 'Bent Over Row (Barbell)', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'pendlay_row', name: 'Pendlay Row (Barbell)', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'row_dumbbell', name: 'Bent Over One Arm Row (Dumbbell)', muscleGroup: 'back', equipment: 'dumbbell' },
  { key: 'seated_row_cable', name: 'Seated Row (Cable)', muscleGroup: 'back', equipment: 'cable' },
  { key: 'seated_row_machine', name: 'Seated Row (Machine)', muscleGroup: 'back', equipment: 'machine' },
  { key: 't_bar_row', name: 'T-Bar Row', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'rack_pull', name: 'Rack Pull (Barbell)', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'straight_arm_pulldown', name: 'Straight Arm Pulldown (Cable)', muscleGroup: 'back', equipment: 'cable' },
  { key: 'back_extension', name: 'Back Extension', muscleGroup: 'back', equipment: 'bodyweight', logType: 'reps' },
  { key: 'shrug_barbell', name: 'Shrug (Barbell)', muscleGroup: 'back', equipment: 'barbell' },
  { key: 'shrug_dumbbell', name: 'Shrug (Dumbbell)', muscleGroup: 'back', equipment: 'dumbbell' },

  // Hombros
  { key: 'overhead_press_barbell', name: 'Overhead Press (Barbell)', muscleGroup: 'shoulders', equipment: 'barbell' },
  { key: 'overhead_press_dumbbell', name: 'Overhead Press (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'seated_overhead_press_dumbbell', name: 'Seated Overhead Press (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'shoulder_press_machine', name: 'Shoulder Press (Machine)', muscleGroup: 'shoulders', equipment: 'machine' },
  { key: 'arnold_press', name: 'Arnold Press (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'lateral_raise_dumbbell', name: 'Lateral Raise (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'lateral_raise_cable', name: 'Lateral Raise (Cable)', muscleGroup: 'shoulders', equipment: 'cable' },
  { key: 'front_raise_dumbbell', name: 'Front Raise (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'reverse_fly_dumbbell', name: 'Reverse Fly (Dumbbell)', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { key: 'reverse_fly_machine', name: 'Reverse Fly (Machine)', muscleGroup: 'shoulders', equipment: 'machine' },
  { key: 'face_pull', name: 'Face Pull (Cable)', muscleGroup: 'shoulders', equipment: 'cable' },
  { key: 'upright_row_barbell', name: 'Upright Row (Barbell)', muscleGroup: 'shoulders', equipment: 'barbell' },

  // Bíceps
  { key: 'bicep_curl_barbell', name: 'Bicep Curl (Barbell)', muscleGroup: 'biceps', equipment: 'barbell' },
  { key: 'bicep_curl_dumbbell', name: 'Bicep Curl (Dumbbell)', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { key: 'bicep_curl_ez_bar', name: 'EZ Bar Curl', muscleGroup: 'biceps', equipment: 'ez_bar' },
  { key: 'bicep_curl_cable', name: 'Bicep Curl (Cable)', muscleGroup: 'biceps', equipment: 'cable' },
  { key: 'hammer_curl_dumbbell', name: 'Hammer Curl (Dumbbell)', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { key: 'incline_curl_dumbbell', name: 'Incline Curl (Dumbbell)', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { key: 'preacher_curl_ez_bar', name: 'Preacher Curl (EZ Bar)', muscleGroup: 'biceps', equipment: 'ez_bar' },
  { key: 'preacher_curl_machine', name: 'Preacher Curl (Machine)', muscleGroup: 'biceps', equipment: 'machine' },
  { key: 'concentration_curl', name: 'Concentration Curl (Dumbbell)', muscleGroup: 'biceps', equipment: 'dumbbell' },

  // Tríceps
  { key: 'close_grip_bench_press', name: 'Close Grip Bench Press (Barbell)', muscleGroup: 'triceps', equipment: 'barbell' },
  { key: 'triceps_pushdown_cable', name: 'Triceps Pushdown (Cable)', muscleGroup: 'triceps', equipment: 'cable' },
  { key: 'triceps_rope_pushdown', name: 'Triceps Rope Pushdown (Cable)', muscleGroup: 'triceps', equipment: 'cable' },
  { key: 'overhead_triceps_extension_cable', name: 'Overhead Triceps Extension (Cable)', muscleGroup: 'triceps', equipment: 'cable' },
  { key: 'overhead_triceps_extension_dumbbell', name: 'Overhead Triceps Extension (Dumbbell)', muscleGroup: 'triceps', equipment: 'dumbbell' },
  { key: 'skullcrusher_ez_bar', name: 'Skullcrusher (EZ Bar)', muscleGroup: 'triceps', equipment: 'ez_bar' },
  { key: 'triceps_dip', name: 'Triceps Dip', muscleGroup: 'triceps', equipment: 'bodyweight', logType: 'reps' },
  { key: 'triceps_kickback', name: 'Triceps Kickback (Dumbbell)', muscleGroup: 'triceps', equipment: 'dumbbell' },

  // Antebrazo
  { key: 'wrist_curl_barbell', name: 'Wrist Curl (Barbell)', muscleGroup: 'forearms', equipment: 'barbell' },
  { key: 'reverse_curl_barbell', name: 'Reverse Curl (Barbell)', muscleGroup: 'forearms', equipment: 'barbell' },
  { key: 'farmers_walk', name: "Farmer's Walk (Dumbbell)", muscleGroup: 'forearms', equipment: 'dumbbell', logType: 'weight_time' },

  // Cuádriceps
  { key: 'squat_barbell', name: 'Squat (Barbell)', muscleGroup: 'quads', equipment: 'barbell' },
  { key: 'front_squat_barbell', name: 'Front Squat (Barbell)', muscleGroup: 'quads', equipment: 'barbell' },
  { key: 'squat_smith', name: 'Squat (Smith Machine)', muscleGroup: 'quads', equipment: 'smith_machine' },
  { key: 'goblet_squat', name: 'Goblet Squat (Kettlebell)', muscleGroup: 'quads', equipment: 'kettlebell' },
  { key: 'hack_squat', name: 'Hack Squat (Machine)', muscleGroup: 'quads', equipment: 'machine' },
  { key: 'leg_press', name: 'Leg Press (Machine)', muscleGroup: 'quads', equipment: 'machine' },
  { key: 'leg_extension', name: 'Leg Extension (Machine)', muscleGroup: 'quads', equipment: 'machine' },
  { key: 'bulgarian_split_squat', name: 'Bulgarian Split Squat (Dumbbell)', muscleGroup: 'quads', equipment: 'dumbbell' },
  { key: 'lunge_dumbbell', name: 'Lunge (Dumbbell)', muscleGroup: 'quads', equipment: 'dumbbell' },
  { key: 'walking_lunge_dumbbell', name: 'Walking Lunge (Dumbbell)', muscleGroup: 'quads', equipment: 'dumbbell' },
  { key: 'step_up_dumbbell', name: 'Step Up (Dumbbell)', muscleGroup: 'quads', equipment: 'dumbbell' },

  // Isquios
  { key: 'romanian_deadlift_barbell', name: 'Romanian Deadlift (Barbell)', muscleGroup: 'hamstrings', equipment: 'barbell' },
  { key: 'romanian_deadlift_dumbbell', name: 'Romanian Deadlift (Dumbbell)', muscleGroup: 'hamstrings', equipment: 'dumbbell' },
  { key: 'stiff_leg_deadlift', name: 'Stiff Leg Deadlift (Barbell)', muscleGroup: 'hamstrings', equipment: 'barbell' },
  { key: 'lying_leg_curl', name: 'Lying Leg Curl (Machine)', muscleGroup: 'hamstrings', equipment: 'machine' },
  { key: 'seated_leg_curl', name: 'Seated Leg Curl (Machine)', muscleGroup: 'hamstrings', equipment: 'machine' },
  { key: 'good_morning', name: 'Good Morning (Barbell)', muscleGroup: 'hamstrings', equipment: 'barbell' },
  { key: 'nordic_curl', name: 'Nordic Hamstring Curl', muscleGroup: 'hamstrings', equipment: 'bodyweight', logType: 'reps' },

  // Glúteos
  { key: 'hip_thrust_barbell', name: 'Hip Thrust (Barbell)', muscleGroup: 'glutes', equipment: 'barbell' },
  { key: 'hip_thrust_machine', name: 'Hip Thrust (Machine)', muscleGroup: 'glutes', equipment: 'machine' },
  { key: 'glute_bridge', name: 'Glute Bridge', muscleGroup: 'glutes', equipment: 'bodyweight', logType: 'reps' },
  { key: 'sumo_deadlift', name: 'Sumo Deadlift (Barbell)', muscleGroup: 'glutes', equipment: 'barbell' },
  { key: 'hip_abduction_machine', name: 'Hip Abduction (Machine)', muscleGroup: 'glutes', equipment: 'machine' },
  { key: 'hip_adduction_machine', name: 'Hip Adduction (Machine)', muscleGroup: 'glutes', equipment: 'machine' },
  { key: 'cable_kickback', name: 'Glute Kickback (Cable)', muscleGroup: 'glutes', equipment: 'cable' },
  { key: 'kettlebell_swing', name: 'Kettlebell Swing', muscleGroup: 'glutes', equipment: 'kettlebell' },

  // Gemelos
  { key: 'standing_calf_raise', name: 'Standing Calf Raise (Machine)', muscleGroup: 'calves', equipment: 'machine' },
  { key: 'seated_calf_raise', name: 'Seated Calf Raise (Machine)', muscleGroup: 'calves', equipment: 'machine' },
  { key: 'calf_press_leg_press', name: 'Calf Press on Leg Press', muscleGroup: 'calves', equipment: 'machine' },

  // Core
  { key: 'plank', name: 'Plank', muscleGroup: 'core', equipment: 'bodyweight', logType: 'time' },
  { key: 'side_plank', name: 'Side Plank', muscleGroup: 'core', equipment: 'bodyweight', logType: 'time' },
  { key: 'crunch', name: 'Crunch', muscleGroup: 'core', equipment: 'bodyweight', logType: 'reps' },
  { key: 'cable_crunch', name: 'Cable Crunch', muscleGroup: 'core', equipment: 'cable' },
  { key: 'hanging_leg_raise', name: 'Hanging Leg Raise', muscleGroup: 'core', equipment: 'bodyweight', logType: 'reps' },
  { key: 'ab_wheel', name: 'Ab Wheel Rollout', muscleGroup: 'core', equipment: 'other', logType: 'reps' },
  { key: 'russian_twist', name: 'Russian Twist', muscleGroup: 'core', equipment: 'bodyweight', logType: 'reps' },
  { key: 'pallof_press', name: 'Pallof Press (Cable)', muscleGroup: 'core', equipment: 'cable' },

  // Cuerpo completo / cardio
  { key: 'power_clean', name: 'Power Clean (Barbell)', muscleGroup: 'full_body', equipment: 'barbell' },
  { key: 'clean_and_jerk', name: 'Clean and Jerk (Barbell)', muscleGroup: 'full_body', equipment: 'barbell' },
  { key: 'snatch', name: 'Snatch (Barbell)', muscleGroup: 'full_body', equipment: 'barbell' },
  { key: 'thruster_barbell', name: 'Thruster (Barbell)', muscleGroup: 'full_body', equipment: 'barbell' },
  { key: 'burpee', name: 'Burpee', muscleGroup: 'full_body', equipment: 'bodyweight', logType: 'reps' },
  { key: 'rowing_machine', name: 'Rowing (Machine)', muscleGroup: 'cardio', equipment: 'machine', logType: 'time' },
  { key: 'running', name: 'Running', muscleGroup: 'cardio', equipment: 'other', logType: 'time' },
  { key: 'cycling', name: 'Cycling', muscleGroup: 'cardio', equipment: 'machine', logType: 'time' },
  { key: 'jump_rope', name: 'Jump Rope', muscleGroup: 'cardio', equipment: 'other', logType: 'time' },
];
