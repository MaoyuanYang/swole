import { useEffect, useState } from 'react';
import { loadExerciseSteps } from '../db/db';
import { WEIGHT_TYPE_LABEL, type Exercise } from '../domain/types';

export default function ExerciseDetail({
  exercise,
  onClose,
}: {
  exercise: Exercise;
  onClose: () => void;
}) {
  const [steps, setSteps] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    void loadExerciseSteps(exercise.id).then((s) => {
      if (alive) setSteps(s);
    });
    return () => {
      alive = false;
    };
  }, [exercise.id]);

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 30 }}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 12 }}>
          <div className="grow">
            <h2>{exercise.name}</h2>
            {exercise.nameEn && <p className="muted" style={{ margin: '2px 0 0' }}>{exercise.nameEn}</p>}
          </div>
          <button onClick={onClose}>关闭</button>
        </div>
        <p className="muted">
          {exercise.muscleGroups.join(' / ')} · {WEIGHT_TYPE_LABEL[exercise.weightType]}
        </p>
        {(exercise.gif || exercise.image) && (
          <div style={{ textAlign: 'center', margin: '12px 0' }}>
            <img
              src={`${import.meta.env.BASE_URL}${exercise.gif ?? exercise.image}`}
              alt={exercise.name}
              width={240}
              height={240}
              style={{ borderRadius: 12, background: '#fff', maxWidth: '100%' }}
            />
            <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
              © Gym visual — gymvisual.com
            </div>
          </div>
        )}
        {steps && steps.length > 0 && steps[0] && (
          <ol style={{ paddingLeft: 20, lineHeight: 1.7, fontSize: 14 }}>
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
