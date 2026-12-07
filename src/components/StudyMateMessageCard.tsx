import type { ChatMessage } from '../types/studymate';
import { countWords, parseStudyMateReply } from '../utils/parseStudyMateReply';
import { Check, Play } from 'lucide-react';

interface StudyMateMessageCardProps {
  message: ChatMessage;
  isStreaming?: boolean;
  completedStepIds: Record<string, boolean>;
  onToggleStep: (stepId: string) => void;
  onStartStepTimer: (stepTitle: string, minutes: number) => void;
  onQuickFollowUp: (text: string) => void;
}

function containsGeorgian(text: string): boolean {
  return /[\u10A0-\u10FF]/.test(text);
}

export function StudyMateMessageCard({
  message,
  isStreaming = false,
  completedStepIds,
  onToggleStep,
  onStartStepTimer,
  onQuickFollowUp,
}: StudyMateMessageCardProps) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] bg-slate-900 text-slate-50 rounded-2xl rounded-br-sm px-5 py-3.5 text-[15px] leading-relaxed shadow-xs">
          <p className="whitespace-pre-wrap break-words">{message.text}</p>
        </div>
      </div>
    );
  }

  const parsed = parseStudyMateReply(message.text, message.id);
  const isGeorgian = containsGeorgian(message.text);
  const words = countWords(message.text);

  const labels = isGeorgian
    ? {
        summary: 'შეჯამება',
        plan: 'შენი გეგმა',
        tip: 'რჩევა',
        followUp: 'შემდეგი კითხვა',
        replyLabel: 'პასუხის დაწყება',
        wordsSuffix: 'სიტყვა',
      }
    : {
        summary: 'Summary',
        plan: 'Your plan',
        tip: 'Tip',
        followUp: 'Follow-up',
        replyLabel: 'Reply to this',
        wordsSuffix: 'words',
      };

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-900 text-sm">StudyMate</span>
          <span aria-hidden="true">·</span>
          <span>{isGeorgian ? 'აკადემიური მენტორი' : 'Academic Mentor'}</span>
          {!isStreaming && words > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {words} {labels.wordsSuffix}
              </span>
            </>
          )}
        </div>
      </div>

      {parsed.isClarifyingQuestionOnly ? (
        <div className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap">
          {message.text}
          {isStreaming && (
            <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-blue-700 animate-pulse" />
          )}
        </div>
      ) : (
        <div className="space-y-5 text-[15px] leading-relaxed text-slate-800">
          {parsed.intro && <p className="text-slate-700">{parsed.intro}</p>}

          {parsed.summary && (
            <section className="space-y-1">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                {labels.summary}
              </h3>
              <p className="text-slate-900">{parsed.summary}</p>
            </section>
          )}

          {parsed.planSteps.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                {labels.plan}
              </h3>
              <ol className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/50">
                {parsed.planSteps.map((step) => {
                  const isDone = Boolean(completedStepIds[step.id]);
                  return (
                    <li
                      key={step.id}
                      className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                    >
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
                          className={`text-[15px] leading-snug ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {step.text}
                        </span>
                      </button>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {step.durationLabel && (
                          <span className="text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
                            {step.durationLabel}
                          </span>
                        )}
                        {step.durationMinutes && step.durationMinutes > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onStartStepTimer(step.text, step.durationMinutes as number)
                            }
                            title={`Start ${step.durationMinutes} min timer`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                          >
                            <Play className="w-3 h-3" />
                            <span>Start</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {parsed.tip && (
            <section className="space-y-1 pt-1 border-t border-slate-100">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                {labels.tip}
              </h3>
              <p className="text-slate-800">{parsed.tip}</p>
            </section>
          )}

          {parsed.followUp && (
            <section className="space-y-2 pt-1 border-t border-slate-100">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                {labels.followUp}
              </h3>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-slate-900 font-medium">{parsed.followUp}</p>
                {!isStreaming && (
                  <button
                    type="button"
                    onClick={() => onQuickFollowUp('')}
                    className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    {labels.replyLabel}
                  </button>
                )}
              </div>
            </section>
          )}

          {isStreaming && (
            <div className="pt-1 text-xs text-slate-400">Writing plan...</div>
          )}
        </div>
      )}
    </article>
  );
}
