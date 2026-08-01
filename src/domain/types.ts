export type MuscleGroup = '胸' | '背' | '肩' | '腿' | '臀' | '手臂' | '核心';

export type WeightType = 'barbell' | 'bodyweight' | 'weighted_bodyweight';

export interface Exercise {
  id: string;
  name: string;
  nameEn?: string;
  muscleGroups: MuscleGroup[];
  weightType: WeightType;
  isCustom: boolean;
  common?: boolean;
  pinned?: boolean;
  image?: string;
  gif?: string;
  createdAt: number;
}

export interface TemplateItem {
  exerciseId: string;
  targetSets: number;
  targetReps: number;
  targetWeight: number;
}

export interface Template {
  id: string;
  name: string;
  items: TemplateItem[];
  createdAt: number;
  updatedAt: number;
}

export interface SetEntry {
  id: string;
  weight: number;
  reps: number;
  isWarmup: boolean;
  weightType?: WeightType;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  sets: SetEntry[];
}

export interface Workout {
  id: string;
  templateId?: string;
  name: string;
  note: string;
  startedAt: number;
  finishedAt: number | null;
  exercises: WorkoutExercise[];
}

export const WEIGHT_TYPE_LABEL: Record<WeightType, string> = {
  barbell: '杠铃/器械',
  bodyweight: '自重',
  weighted_bodyweight: '负重自重',
};

export const MUSCLE_GROUPS: MuscleGroup[] = ['胸', '背', '肩', '腿', '臀', '手臂', '核心'];

export function effectiveWeightType(set: SetEntry, exercise: Exercise): WeightType {
  return set.weightType ?? exercise.weightType;
}
