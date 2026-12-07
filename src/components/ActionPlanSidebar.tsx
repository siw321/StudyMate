import { useEffect, useState } from 'react';
import type { PlanStep } from '../types/studymate';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';

interface ActionPlanSidebarProps {
  planSteps: PlanStep[];
  completedStepIds: Record<string, boolean>;
  onToggleStep: (stepId: string) => void;
  activeTimerTitle: string | null;
  activeTimerInitialSeconds: number;
  timerTriggerKey: number;
  onSelectTimerPreset: (title: string, minutes: number) => void;
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActionPlanSidebar({
  planSteps,
  completedStepIds,
  onToggleStep,
  activeTimerTitle,
  activeTimerInitialSeconds,
  timerTriggerKey,
  onSelectTimerPreset,
}: ActionPlanSidebarProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(activeTimerInitialSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  useEffect(() => {
    setSecondsLeft(activeTimerInitialSeconds);
    if (timerTriggerKey > 0) {
      setIsRunning(true);
    }
  }, [activeTimerInitialSeconds, timerTriggerKey]);

  useEffect(() => {
    if (!isRunning) return;
    if (secondsLeft <= 0) {
      setIsRunning(false);
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning, secondsLeft]);

  const completedCount = planSteps.filter((step) => completedStepIds[step.id]).length;
  const totalMinutes = planSteps.reduce((acc, s) => acc + (s.durationMinutes ?? 0), 0);

  return (
    <aside className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Today's Action Plan
          </h2>
          {planSteps.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular whitespace-nowrap shrink-0">
              <span>
                {completedCount}/{planSteps.length} done
              </span>
              {totalMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{totalMinutes} min total</span>
                </>
              )}
            </div>
          )}
        </div>

        {planSteps.length === 0 ? (
          <div className="py-4 space-y-2 text-sm text-slate-600 leading-relaxed">
            <p className="text-slate-900 font-medium">No steps yet for today.</p>
            <p>
              Describe your exams, assignments, available time, or where you feel stuck.
              StudyMate will build 3 to 5 prioritised steps you can check off here.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-slate-100">
            {planSteps.map((step) => {
              const isDone = Boolean(completedStepIds[step.id]);
              return (
                <li key={step.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleStep(step.id)}
                      className="flex items-start gap-3 text-left flex-1 min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
                      aria-pressed={isDone}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-mono-tabular transition-colors ${
                          isDone
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-white border-slate-300 text-slate-600 group-hover:border-blue-700'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : step.index}
                      </span>
                      <span
                        className={`text-sm leading-snug ${
                          isDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {step.text}
                      </span>
                    </button>

                    {step.durationLabel && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectTimerPreset(
                            step.text,
                            step.durationMinutes && step.durationMinutes > 0
                              ? step.durationMinutes
                              : 25,
                          )
                        }
                        className="text-xs font-mono-tabular text-slate-500 hover:text-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded px-1"
                        title="Load this step into the study timer"
                      >
                        {step.durationLabel}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Focus Timer
          </h2>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            {secondsLeft === 0 ? 'Session complete' : isRunning ? 'In progress' : 'Ready'}
          </span>
        </div>

        <div className="space-y-4">
          {activeTimerTitle && (
            <p className="text-sm text-slate-600 line-clamp-2">{activeTimerTitle}</p>
          )}

          <div className="flex items-center justify-between gap-4">
            <div className="font-mono-tabular text-4xl font-medium tracking-tight text-slate-900">
              {formatClock(secondsLeft)}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (secondsLeft === 0) {
                    setSecondsLeft(activeTimerInitialSeconds);
                    setIsRunning(true);
                  } else {
                    setIsRunning((prev) => !prev);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{secondsLeft === 0 ? 'Restart' : 'Start'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsRunning(false);
                  setSecondsLeft(activeTimerInitialSeconds);
                }}
                className="inline-flex items-center justify-center p-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                aria-label="Reset timer"
                title="Reset timer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
            <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">Presets</span>
            {[
              { label: '10 min', minutes: 10 },
              { label: '25 min', minutes: 25 },
              { label: '45 min', minutes: 45 },
            ].map((preset) => (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => {
                  setIsRunning(false);
                  onSelectTimerPreset(`${preset.label} study block`, preset.minutes);
                }}
                className="px-2.5 py-1 text-xs font-mono-tabular text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </aside>
  );
}
