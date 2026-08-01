import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { lastPerformance } from '../domain/stats';
import { effectiveWeightType, type Exercise, type SetEntry, type Workout } from '../domain/types';
import { formatWeight, fromDisplay, toDisplay, useUnit, type Unit } from '../units';
import ExercisePicker, { useExercises } from './ExercisePicker';

export default function WorkoutEditor({
  workoutId,
  showFinish,
}: {
  workoutId: string;
  showFinish: boolean;
}) {
  const workout = useLiveQuery(() => db.workouts.get(workoutId), [workoutId]);
  const exercisesById = useExercises();
  const allWorkouts = useLiveQuery(() => db.workouts.toArray(), []);
  const [unit] = useUnit();
  const [picking, setPicking] = useState(false);

  if (!workout) return <p className="muted">加载中…</p>;

  const save = (next: Workout) => db.workouts.put(next);
  const mutate = (fn: (w: Workout) => void) => {
    const copy = structuredClone(workout);
    fn(copy);
    void save(copy);
  };

  const addExercise = (exercise: Exercise) => {
    setPicking(false);
    mutate((w) => {
      w.exercises.push({
        id: crypto.randomUUID(),
        exerciseId: exercise.id,
        sets: [{ id: crypto.randomUUID(), weight: 0, reps: 0, isWarmup: false }],
      });
    });
  };

  const finish = () => mutate((w) => (w.finishedAt = Date.now()));

  return (
    <div>
      <input
        placeholder="训练名称（可选）"
        value={workout.name}
        onChange={(e) => mutate((w) => (w.name = e.target.value))}
        style={{ marginBottom: 12 }}
      />

      {workout.exercises.map((we) => {
        const exercise = exercisesById.get(we.exerciseId);
        if (!exercise) return null;
        const prev = allWorkouts
          ? lastPerformance(allWorkouts, we.exerciseId, workout.startedAt)
          : null;
        const bwFamily = exercise.weightType !== 'barbell';
        return (
          <div className="card" key={we.id}>
            <div className="row" style={{ marginBottom: 8 }}>
              <h2 className="grow">{exercise.name}</h2>
              <button
                className="danger"
                onClick={() =>
                  mutate((w) => {
                    w.exercises = w.exercises.filter((x) => x.id !== we.id);
                  })
                }
              >
                移除
              </button>
            </div>
            {prev && (
              <p className="muted" style={{ margin: '0 0 8px' }}>
                上次：
                {prev.sets
                  .filter((s) => !s.isWarmup)
                  .map((s) => formatSet(s, exercise, unit))
                  .join('，')}
              </p>
            )}
            <div
              className={bwFamily ? 'set-grid set-grid-bw muted' : 'set-grid muted'}
              style={{ marginBottom: 4 }}
            >
              <span>#</span>
              <span>重量({unit})</span>
              <span>次数</span>
              {bwFamily && <span>类型</span>}
              <span>热身</span>
              <span />
            </div>
            {we.sets.map((set, i) => (
              <SetRow
                key={set.id}
                index={i}
                set={set}
                exercise={exercise}
                unit={unit}
                onChange={(next) =>
                  mutate((w) => {
                    const target = w.exercises
                      .find((x) => x.id === we.id)!
                      .sets.find((s) => s.id === set.id)!;
                    Object.assign(target, next);
                  })
                }
                onDelete={() =>
                  mutate((w) => {
                    const ex = w.exercises.find((x) => x.id === we.id)!;
                    ex.sets = ex.sets.filter((s) => s.id !== set.id);
                  })
                }
              />
            ))}
            <button
              onClick={() =>
                mutate((w) => {
                  const ex = w.exercises.find((x) => x.id === we.id)!;
                  const last = ex.sets[ex.sets.length - 1];
                  ex.sets.push({
                    id: crypto.randomUUID(),
                    weight: last?.weight ?? 0,
                    reps: last?.reps ?? 0,
                    isWarmup: false,
                    weightType: last?.weightType,
                  });
                })
              }
            >
              + 加一组
            </button>
          </div>
        );
      })}

      <div className="stack">
        <button onClick={() => setPicking(true)}>+ 添加动作</button>
        <textarea
          placeholder="备注"
          rows={2}
          value={workout.note}
          onChange={(e) => mutate((w) => (w.note = e.target.value))}
        />
        {showFinish && (
          <button className="primary" onClick={finish} disabled={workout.exercises.length === 0}>
            完成训练
          </button>
        )}
      </div>

      {picking && <ExercisePicker onPick={addExercise} onClose={() => setPicking(false)} />}
    </div>
  );
}

function formatSet(set: SetEntry, exercise: Exercise, unit: Unit): string {
  const type = effectiveWeightType(set, exercise);
  if (type === 'bodyweight') return `${set.reps}次`;
  if (type === 'weighted_bodyweight') return `+${formatWeight(set.weight, unit)}×${set.reps}`;
  return `${formatWeight(set.weight, unit)}×${set.reps}`;
}

function SetRow({
  index,
  set,
  exercise,
  unit,
  onChange,
  onDelete,
}: {
  index: number;
  set: SetEntry;
  exercise: Exercise;
  unit: Unit;
  onChange: (next: Partial<SetEntry>) => void;
  onDelete: () => void;
}) {
  const bwFamily = exercise.weightType !== 'barbell';
  const type = effectiveWeightType(set, exercise);
  const hideWeight = type === 'bodyweight';
  return (
    <div className={bwFamily ? 'set-grid set-grid-bw' : 'set-grid'}>
      <span className="muted">{index + 1}</span>
      {hideWeight ? (
        <span className="muted" style={{ textAlign: 'center' }}>
          自重
        </span>
      ) : (
        <NumberInput
          value={toDisplay(set.weight, unit)}
          onCommit={(v) => onChange({ weight: fromDisplay(v, unit) })}
          placeholder="0"
        />
      )}
      <NumberInput value={set.reps} onCommit={(reps) => onChange({ reps })} placeholder="0" />
      {bwFamily && (
        <button
          style={{
            padding: '8px 0',
            background: type === 'weighted_bodyweight' ? 'var(--accent)' : 'var(--surface2)',
            color: type === 'weighted_bodyweight' ? '#000' : 'var(--muted)',
            fontSize: 12,
          }}
          onClick={() =>
            onChange({
              weightType: type === 'bodyweight' ? 'weighted_bodyweight' : 'bodyweight',
            })
          }
        >
          负重
        </button>
      )}
      <button
        style={{
          padding: '8px 0',
          background: set.isWarmup ? 'var(--accent)' : 'var(--surface2)',
          color: set.isWarmup ? '#000' : 'var(--muted)',
          fontSize: 12,
        }}
        onClick={() => onChange({ isWarmup: !set.isWarmup })}
      >
        热
      </button>
      <button className="danger" style={{ padding: '8px 0' }} onClick={onDelete}>
        ✕
      </button>
    </div>
  );
}

function NumberInput({
  value,
  onCommit,
  placeholder,
}: {
  value: number;
  onCommit: (v: number) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText(String(value));
  }, [value]);
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (!Number.isNaN(v) && v >= 0) onCommit(v);
      }}
    />
  );
}
