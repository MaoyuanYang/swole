import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../db/db';
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../domain/types';
import ExerciseDetail from './ExerciseDetail';

export function useExercises(): Map<string, Exercise> {
  const list = useLiveQuery(() => db.exercises.toArray(), []);
  return useMemo(() => new Map((list ?? []).map((e) => [e.id, e])), [list]);
}

export function useUsedExerciseIds(): Set<string> {
  const workouts = useLiveQuery(() => db.workouts.toArray(), []);
  return useMemo(() => {
    const ids = new Set<string>();
    for (const w of workouts ?? []) for (const ex of w.exercises) ids.add(ex.exerciseId);
    return ids;
  }, [workouts]);
}

export function sortExercises(list: Exercise[], used: Set<string>): Exercise[] {
  const rank = (e: Exercise) => (e.pinned ? 0 : used.has(e.id) ? 1 : e.common ? 2 : 3);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'zh'));
}

export function ExerciseImage({ exercise, size = 40 }: { exercise: Exercise; size?: number }) {
  if (!exercise.image) return null;
  return (
    <img
      src={`${import.meta.env.BASE_URL}${exercise.image}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      style={{ borderRadius: 8, flexShrink: 0, background: '#fff' }}
    />
  );
}

export default function ExercisePicker({
  onPick,
  onClose,
}: {
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}) {
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const used = useUsedExerciseIds();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortExercises(
      (exercises ?? []).filter((e) => {
        if (muscle && !e.muscleGroups.includes(muscle)) return false;
        if (!q) return true;
        return (
          e.name.includes(q) ||
          (e.nameEn ?? '').toLowerCase().includes(q) ||
          e.muscleGroups.some((m) => m.includes(q))
        );
      }),
      used,
    );
  }, [exercises, query, muscle, used]);

  const detail = detailId ? exercises?.find((e) => e.id === detailId) : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <input
            className="grow"
            placeholder="搜索中文 / 英文名"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button onClick={onClose}>取消</button>
        </div>
        <div style={{ marginBottom: 8 }}>
          <span
            className={`chip ${muscle === null ? 'selected' : ''}`}
            style={{ cursor: 'pointer', marginBottom: 6 }}
            onClick={() => setMuscle(null)}
          >
            全部
          </span>
          {MUSCLE_GROUPS.map((m) => (
            <span
              key={m}
              className={`chip ${muscle === m ? 'selected' : ''}`}
              style={{ cursor: 'pointer', marginBottom: 6 }}
              onClick={() => setMuscle(muscle === m ? null : m)}
            >
              {m}
            </span>
          ))}
        </div>
        {filtered.slice(0, 80).map((e) => (
          <div className="list-item" key={e.id} style={{ cursor: 'pointer' }}>
            <div className="row grow" onClick={() => onPick(e)}>
              <ExerciseImage exercise={e} />
              <div>
                <div>{e.name}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {e.muscleGroups.join(' / ')}
                  {e.pinned || used.has(e.id) || e.common ? ' · 常用' : ''}
                </div>
              </div>
            </div>
            <button
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => setDetailId(e.id)}
            >
              详情
            </button>
          </div>
        ))}
        {filtered.length > 80 && <p className="muted">还有 {filtered.length - 80} 个，请继续搜索缩小范围</p>}
        {filtered.length === 0 && <p className="muted">没有匹配的动作，可去“动作”页新建</p>}
      </div>
      {detail && <ExerciseDetail exercise={detail} onClose={() => setDetailId(null)} />}
    </div>
  );
}
