import Dexie, { type Table } from 'dexie';
import type { Exercise, MuscleGroup, Template, WeightType, Workout } from '../domain/types';

export class SwoleDB extends Dexie {
  exercises!: Table<Exercise, string>;
  templates!: Table<Template, string>;
  workouts!: Table<Workout, string>;

  constructor() {
    super('swole');
    this.version(1).stores({
      exercises: 'id, name',
      templates: 'id, updatedAt',
      workouts: 'id, startedAt',
    });
    // v2：预置动作切换为 exercises-dataset 数据集（旧随机 id 的预置动作全部替换，保留自建）
    this.version(2).stores({
      exercises: 'id, name',
      templates: 'id, updatedAt',
      workouts: 'id, startedAt',
    }).upgrade(async (tx) => {
      await tx
        .table('exercises')
        .toCollection()
        .filter((e: Exercise) => !e.isCustom)
        .delete();
    });
  }
}

export const db = new SwoleDB();

interface SeedRecord {
  id: string;
  name: string;
  nameEn: string;
  muscleGroups: MuscleGroup[];
  weightType: WeightType;
  common: boolean;
  image?: string;
  gif?: string;
  steps: string[];
}

let seedCache: SeedRecord[] | null = null;

export async function loadExerciseData(): Promise<SeedRecord[]> {
  if (seedCache) return seedCache;
  const res = await fetch(`${import.meta.env.BASE_URL}exercises/data.json`);
  seedCache = (await res.json()) as SeedRecord[];
  return seedCache;
}

export async function loadExerciseSteps(id: string): Promise<string[]> {
  const data = await loadExerciseData();
  return data.find((e) => e.id === id)?.steps ?? [];
}

function toExercise(s: SeedRecord): Exercise {
  return {
    id: s.id,
    name: s.name,
    nameEn: s.nameEn,
    muscleGroups: s.muscleGroups,
    weightType: s.weightType,
    isCustom: false,
    common: s.common,
    pinned: false,
    image: s.image,
    gif: s.gif,
    createdAt: Date.now(),
  };
}

export async function ensureSeeded(): Promise<void> {
  const presetCount = await db.exercises.filter((e) => !e.isCustom).count();
  if (presetCount > 0) return;
  const data = await loadExerciseData();
  await db.exercises.bulkAdd(data.map(toExercise));
}

export async function resetExerciseLibrary(): Promise<void> {
  const data = await loadExerciseData();
  await db.transaction('rw', db.exercises, async () => {
    await db.exercises.toCollection().filter((e) => !e.isCustom).delete();
    await db.exercises.bulkAdd(data.map(toExercise));
  });
}

export interface ExportData {
  version: 1;
  exportedAt: number;
  exercises: Exercise[];
  templates: Template[];
  workouts: Workout[];
}

export async function exportAll(): Promise<ExportData> {
  return {
    version: 1,
    exportedAt: Date.now(),
    exercises: await db.exercises.toArray(),
    templates: await db.templates.toArray(),
    workouts: await db.workouts.toArray(),
  };
}

export async function importAll(data: ExportData): Promise<void> {
  if (data.version !== 1) throw new Error('不支持的备份版本');
  await db.transaction('rw', db.exercises, db.templates, db.workouts, async () => {
    await db.exercises.clear();
    await db.templates.clear();
    await db.workouts.clear();
    await db.exercises.bulkAdd(data.exercises);
    await db.templates.bulkAdd(data.templates);
    await db.workouts.bulkAdd(data.workouts);
  });
}
