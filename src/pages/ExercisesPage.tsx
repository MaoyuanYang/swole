import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import ExerciseDetail from '../components/ExerciseDetail';
import { ExerciseImage, sortExercises, useUsedExerciseIds } from '../components/ExercisePicker';
import { db } from '../db/db';
import { MUSCLE_GROUPS, WEIGHT_TYPE_LABEL, type Exercise, type MuscleGroup, type WeightType } from '../domain/types';

export default function ExercisesPage() {
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const used = useUsedExerciseIds();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Exercise | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);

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
    <div className="page">
      <div className="page-title">
        <h1>动作库</h1>
        <button className="primary" onClick={() => setCreating(true)}>
          新建
        </button>
      </div>
      <input
        placeholder="搜索中文 / 英文名"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ marginBottom: 8 }}
      />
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
      <div className="card">
        {filtered.slice(0, 100).map((e) => (
          <div className="list-item" key={e.id}>
            <div className="row grow" onClick={() => setDetailId(e.id)} style={{ cursor: 'pointer' }}>
              <ExerciseImage exercise={e} />
              <div>
                <div>
                  {e.name}
                  {e.pinned && <span className="muted" style={{ fontSize: 12 }}> 📌</span>}
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {e.muscleGroups.join(' / ')} · {WEIGHT_TYPE_LABEL[e.weightType]}
                  {e.isCustom ? ' · 自建' : ''}
                </div>
              </div>
            </div>
            <div className="row">
              <button
                style={{ padding: '6px 8px', fontSize: 12 }}
                onClick={() => void db.exercises.update(e.id, { pinned: !e.pinned })}
              >
                {e.pinned ? '取消置顶' : '置顶'}
              </button>
              <button style={{ padding: '6px 8px', fontSize: 12 }} onClick={() => setRenaming(e)}>
                改名
              </button>
              {e.isCustom && (
                <button className="danger" style={{ padding: '6px 8px', fontSize: 12 }} onClick={() => void db.exercises.delete(e.id)}>
                  删除
                </button>
              )}
            </div>
          </div>
        ))}
        {filtered.length > 100 && <p className="muted">还有 {filtered.length - 100} 个，请搜索缩小范围</p>}
      </div>
      {creating && <ExerciseCreator onClose={() => setCreating(false)} />}
      {renaming && <RenameModal exercise={renaming} onClose={() => setRenaming(null)} />}
      {detail && <ExerciseDetail exercise={detail} onClose={() => setDetailId(null)} />}
    </div>
  );
}

function RenameModal({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const [name, setName] = useState(exercise.name);
  const save = async () => {
    if (!name.trim()) return;
    await db.exercises.update(exercise.id, { name: name.trim() });
    onClose();
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="stack">
          <h2>改名</h2>
          {exercise.nameEn && <p className="muted" style={{ margin: 0 }}>{exercise.nameEn}</p>}
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <div className="row">
            <button className="grow" onClick={onClose}>
              取消
            </button>
            <button className="primary grow" disabled={!name.trim()} onClick={() => void save()}>
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExerciseCreator({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [groups, setGroups] = useState<MuscleGroup[]>([]);
  const [weightType, setWeightType] = useState<WeightType>('barbell');

  const toggle = (g: MuscleGroup) =>
    setGroups((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));

  const save = async () => {
    const exercise: Exercise = {
      id: crypto.randomUUID(),
      name: name.trim(),
      muscleGroups: groups,
      weightType,
      isCustom: true,
      createdAt: Date.now(),
    };
    await db.exercises.add(exercise);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="stack">
          <input
            placeholder="动作名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <div>
            <p className="muted">肌群</p>
            {MUSCLE_GROUPS.map((g) => (
              <span
                key={g}
                className={`chip ${groups.includes(g) ? 'selected' : ''}`}
                style={{ cursor: 'pointer', marginBottom: 6 }}
                onClick={() => toggle(g)}
              >
                {g}
              </span>
            ))}
          </div>
          <div>
            <p className="muted">重量类型</p>
            {(Object.keys(WEIGHT_TYPE_LABEL) as WeightType[]).map((t) => (
              <span
                key={t}
                className={`chip ${weightType === t ? 'selected' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setWeightType(t)}
              >
                {WEIGHT_TYPE_LABEL[t]}
              </span>
            ))}
          </div>
          <div className="row">
            <button className="grow" onClick={onClose}>
              取消
            </button>
            <button
              className="primary grow"
              disabled={!name.trim() || groups.length === 0}
              onClick={() => void save()}
            >
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
