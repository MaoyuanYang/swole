import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import ExercisePicker, { useExercises } from '../components/ExercisePicker';
import { db } from '../db/db';
import type { Exercise, Template, TemplateItem } from '../domain/types';

export default function TemplatesPage() {
  const templates = useLiveQuery(() => db.templates.orderBy('updatedAt').reverse().toArray(), []);
  const exercisesById = useExercises();
  const [editing, setEditing] = useState<Template | null>(null);

  const create = () => {
    setEditing({
      id: crypto.randomUUID(),
      name: '',
      items: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  if (editing) {
    return (
      <div className="page">
        <TemplateEditor
          template={editing}
          onDone={() => setEditing(null)}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-title">
        <h1>训练模板</h1>
        <button className="primary" onClick={create}>
          新建
        </button>
      </div>
      {(templates ?? []).map((t) => (
        <div className="card" key={t.id}>
          <div className="row">
            <div className="grow" onClick={() => setEditing(t)} style={{ cursor: 'pointer' }}>
              <h2>{t.name}</h2>
              <p className="muted" style={{ margin: '4px 0 0' }}>
                {t.items
                  .map((i) => {
                    const name = exercisesById.get(i.exerciseId)?.name ?? '?';
                    return `${name} ${i.targetSets}×${i.targetReps}`;
                  })
                  .join('、')}
              </p>
            </div>
            <button className="danger" onClick={() => void db.templates.delete(t.id)}>
              删除
            </button>
          </div>
        </div>
      ))}
      {templates?.length === 0 && <p className="muted">还没有模板</p>}
    </div>
  );
}

function TemplateEditor({ template, onDone }: { template: Template; onDone: () => void }) {
  const [draft, setDraft] = useState<Template>(structuredClone(template));
  const [picking, setPicking] = useState(false);
  const exercisesById = useExercises();

  const save = async () => {
    if (!draft.name.trim()) return;
    await db.templates.put({ ...draft, name: draft.name.trim(), updatedAt: Date.now() });
    onDone();
  };

  const addExercise = (exercise: Exercise) => {
    setPicking(false);
    setDraft((d) => ({
      ...d,
      items: [
        ...d.items,
        { exerciseId: exercise.id, targetSets: 3, targetReps: 10, targetWeight: 0 },
      ],
    }));
  };

  const setItem = (index: number, patch: Partial<TemplateItem>) => {
    setDraft((d) => ({
      ...d,
      items: d.items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
    }));
  };

  return (
    <div>
      <div className="page-title">
        <h1>编辑模板</h1>
        <button className="primary" onClick={() => void save()} disabled={!draft.name.trim()}>
          保存
        </button>
      </div>
      <input
        placeholder="模板名称，如：推日"
        value={draft.name}
        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        style={{ marginBottom: 12 }}
        autoFocus
      />
      {draft.items.map((item, i) => (
        <div className="card" key={`${item.exerciseId}-${i}`}>
          <div className="row" style={{ marginBottom: 8 }}>
            <h2 className="grow">{exercisesById.get(item.exerciseId)?.name ?? '未知动作'}</h2>
            <button
              className="danger"
              onClick={() => setDraft((d) => ({ ...d, items: d.items.filter((_, x) => x !== i) }))}
            >
              移除
            </button>
          </div>
          <div className="row">
            <label className="muted">组数</label>
            <input
              type="number"
              min={1}
              value={item.targetSets}
              onChange={(e) => setItem(i, { targetSets: Math.max(1, parseInt(e.target.value) || 1) })}
            />
            <label className="muted">次数</label>
            <input
              type="number"
              min={1}
              value={item.targetReps}
              onChange={(e) => setItem(i, { targetReps: Math.max(1, parseInt(e.target.value) || 1) })}
            />
            <label className="muted">重量kg</label>
            <input
              type="number"
              min={0}
              value={item.targetWeight}
              onChange={(e) => setItem(i, { targetWeight: Math.max(0, parseFloat(e.target.value) || 0) })}
            />
          </div>
        </div>
      ))}
      <button onClick={() => setPicking(true)}>+ 添加动作</button>
      {picking && <ExercisePicker onPick={addExercise} onClose={() => setPicking(false)} />}
    </div>
  );
}
