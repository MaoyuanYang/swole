import type { Exercise, MuscleGroup, SetEntry, Workout } from './types';
import { effectiveWeightType } from './types';

export function epley1rm(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}

export interface PR {
  exerciseId: string;
  maxWeight: number;
  maxWeightReps: number;
  bestE1rm: number | null;
  maxReps: number;
  achievedAt: number;
}

function workingSets(sets: SetEntry[]): SetEntry[] {
  return sets.filter((s) => !s.isWarmup && s.reps > 0);
}

export function computePR(
  workouts: Workout[],
  exercise: Exercise,
): PR | null {
  let bestWeighted: { set: SetEntry; at: number } | null = null;
  let bestBw: { set: SetEntry; at: number } | null = null;
  let bestE1rm: number | null = null;

  for (const w of workouts) {
    const at = w.finishedAt ?? w.startedAt;
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exercise.id) continue;
      for (const set of workingSets(ex.sets)) {
        const type = effectiveWeightType(set, exercise);
        if (type === 'bodyweight') {
          if (!bestBw || set.reps > bestBw.set.reps) bestBw = { set, at };
        } else {
          if (
            !bestWeighted ||
            set.weight > bestWeighted.set.weight ||
            (set.weight === bestWeighted.set.weight && set.reps > bestWeighted.set.reps)
          ) {
            bestWeighted = { set, at };
          }
          if (type === 'barbell' && set.weight > 0) {
            const e = epley1rm(set.weight, set.reps);
            if (bestE1rm === null || e > bestE1rm) bestE1rm = e;
          }
        }
      }
    }
  }

  const best = bestWeighted ?? bestBw;
  if (!best) return null;
  return {
    exerciseId: exercise.id,
    maxWeight: best.set.weight,
    maxWeightReps: best.set.reps,
    bestE1rm: bestE1rm === null ? null : Math.round(bestE1rm * 10) / 10,
    maxReps: bestBw?.set.reps ?? best.set.reps,
    achievedAt: best.at,
  };
}

export function setVolume(set: SetEntry, weightType: Exercise['weightType'], bodyWeight: number): number {
  if (set.isWarmup) return 0;
  const type = set.weightType ?? weightType;
  if (type === 'bodyweight') return bodyWeight * set.reps;
  if (type === 'weighted_bodyweight') return (bodyWeight + set.weight) * set.reps;
  return set.weight * set.reps;
}

export function workoutVolume(
  workout: Workout,
  exercisesById: Map<string, Exercise>,
  bodyWeight: number,
): number {
  return workout.exercises.reduce((sum, ex) => {
    const exercise = exercisesById.get(ex.exerciseId);
    if (!exercise) return sum;
    return sum + ex.sets.reduce((s, set) => s + setVolume(set, exercise.weightType, bodyWeight), 0);
  }, 0);
}

export type Bucket = 'week' | 'month';

export function bucketKey(timestamp: number, bucket: Bucket): string {
  const d = new Date(timestamp);
  if (bucket === 'month') {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - dow);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(
    day.getDate(),
  ).padStart(2, '0')}`;
}

export interface VolumePoint {
  key: string;
  volume: number;
}

export function volumeSeries(
  workouts: Workout[],
  bucket: Bucket,
  bodyWeight: number,
  filter?: { exerciseId?: string; muscleGroup?: MuscleGroup },
  exercisesById?: Map<string, Exercise>,
): VolumePoint[] {
  const map = new Map<string, number>();
  for (const w of workouts) {
    if (!w.finishedAt) continue;
    const key = bucketKey(w.finishedAt, bucket);
    let v = 0;
    for (const ex of w.exercises) {
      const exercise = exercisesById?.get(ex.exerciseId);
      if (!exercise) continue;
      if (filter?.exerciseId && ex.exerciseId !== filter.exerciseId) continue;
      if (filter?.muscleGroup && !exercise.muscleGroups.includes(filter.muscleGroup)) continue;
      v += ex.sets.reduce((s, set) => s + setVolume(set, exercise.weightType, bodyWeight), 0);
    }
    if (v > 0) map.set(key, (map.get(key) ?? 0) + v);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, volume]) => ({ key, volume }));
}

export function lastPerformance(
  workouts: Workout[],
  exerciseId: string,
  before: number,
): { at: number; sets: SetEntry[] } | null {
  const sorted = [...workouts]
    .filter((w) => (w.finishedAt ?? w.startedAt) < before)
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt));
  for (const w of sorted) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex && ex.sets.length > 0) {
      return { at: w.finishedAt ?? w.startedAt, sets: ex.sets };
    }
  }
  return null;
}
