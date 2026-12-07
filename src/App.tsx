import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import type { ChatMessage, PlanStep, StudentContextInput } from './types/studymate';
import { parseStudyMateReply } from './utils/parseStudyMateReply';
import { streamStudyMateResponse } from './utils/studyMateApi';
import { StudyMateMessageCard } from './components/StudyMateMessageCard';
import { ActionPlanSidebar } from './components/ActionPlanSidebar';
import { ScopeAndBoundariesView } from './components/ScopeAndBoundariesView';
import { ArrowUp, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

type ActiveView = 'mentor' | 'plan' | 'boundaries';

const STORAGE_MESSAGES_KEY = 'studymate_messages_v1';
const STORAGE_COMPLETED_KEY = 'studymate_completed_steps_v1';

const EXAMPLE_PROMPTS = [
  {
    label: 'Three exams & part-time job',
    text: "I'm a second-year economics student. I have three exams in two weeks and a part-time job. I feel overwhelmed and keep procrastinating.",
  },
  {
    label: 'Georgian: 3 exams in 2 weeks',
    text: 'მეორე კურსის ეკონომიკის სტუდენტი ვარ. ორ კვირაში სამი გამოცდა მაქვს და პარალელურად ვმუშაობ. ძალიან გადაღლილი ვარ და ვერ ვიწყებ მეცადინეობას.',
  },
  {
    label: 'Behind on thesis reading',
    text: 'I am a final-year computer science student with a literature review draft due in 5 days. I have about 2 hours every evening after classes, and I feel stuck on how to structure my notes.',
  },
  {
    label: 'Short vague prompt (asks clarifying questions)',
    text: 'I have exams coming up and do not know where to start.',
  },
];

const INITIAL_CONTEXT: StudentContextInput = {
  subjectAndYear: '',
  deadlines: '',
  dailyHours: '',
  commitments: '',
  feeling: '',
};

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('mentor');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_MESSAGES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [completedStepIds, setCompletedStepIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_COMPLETED_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [inputText, setInputText] = useState('');
  const [showContextFields, setShowContextFields] = useState(false);
  const [contextInput, setContextInput] = useState<StudentContextInput>(INITIAL_CONTEXT);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [timerTitle, setTimerTitle] = useState<string | null>('25 min study block');
  const [timerInitialSeconds, setTimerInitialSeconds] = useState<number>(25 * 60);
  const [timerTriggerKey, setTimerTriggerKey] = useState<number>(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_COMPLETED_KEY, JSON.stringify(completedStepIds));
    } catch {
      // Ignore storage errors
    }
  }, [completedStepIds]);

  const latestPlanSteps: PlanStep[] = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.role === 'model') {
        const parsed = parseStudyMateReply(msg.text, msg.id);
        if (parsed.planSteps.length > 0) {
          return parsed.planSteps;
        }
      }
    }
    return [];
  }, [messages]);

  const handleToggleStep = (stepId: string) => {
    setCompletedStepIds((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  };

  const handleStartStepTimer = (title: string, minutes: number) => {
    setTimerTitle(title);
    setTimerInitialSeconds(minutes * 60);
    setTimerTriggerKey((k) => k + 1);
  };

  const handleSelectTimerPreset = (title: string, minutes: number) => {
    setTimerTitle(title);
    setTimerInitialSeconds(minutes * 60);
    setTimerTriggerKey(0);
  };

  const buildComposedUserText = (): string => {
    const main = inputText.trim();
    const extraParts: string[] = [];

    if (contextInput.subjectAndYear.trim()) {
      extraParts.push(`Subject & year: ${contextInput.subjectAndYear.trim()}`);
    }
    if (contextInput.deadlines.trim()) {
      extraParts.push(`Deadlines / exams: ${contextInput.deadlines.trim()}`);
    }
    if (contextInput.dailyHours.trim()) {
      extraParts.push(`Time available per day: ${contextInput.dailyHours.trim()}`);
    }
    if (contextInput.commitments.trim()) {
      extraParts.push(`Other commitments: ${contextInput.commitments.trim()}`);
    }
    if (contextInput.feeling.trim()) {
      extraParts.push(`How I feel: ${contextInput.feeling.trim()}`);
    }

    if (extraParts.length === 0) return main;
    if (!main) return extraParts.join('\n');
    return `${main}\n\n${extraParts.join('\n')}`;
  };

  const sendMessage = async (overrideText?: string) => {
    if (isStreaming) return;
    const textToSend = (overrideText ?? buildComposedUserText()).trim();
    if (!textToSend) return;

    setErrorMessage(null);
    setActiveView('mentor');

    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      text: textToSend,
      createdAt: Date.now(),
    };

    const assistantId = createId();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      createdAt: Date.now(),
    };

    const historyForRequest = [...messages, userMsg];
    setMessages([...historyForRequest, assistantMsg]);

    if (!overrideText) {
      setInputText('');
      setContextInput(INITIAL_CONTEXT);
      setShowContextFields(false);
    }

    setIsStreaming(true);
    setStreamingMessageId(assistantId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamStudyMateResponse(
        historyForRequest,
        {
          onChunk: (chunkText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + chunkText } : m,
              ),
            );
          },
          onDone: () => {
            setIsStreaming(false);
            setStreamingMessageId(null);
          },
          onError: (errText) => {
            setErrorMessage(errText);
            setMessages((prev) => prev.filter((m) => !(m.id === assistantId && m.text === '')));
            setIsStreaming(false);
            setStreamingMessageId(null);
          },
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setErrorMessage('Network error while contacting StudyMate. Please try again.');
        setMessages((prev) => prev.filter((m) => !(m.id === assistantId && m.text === '')));
      }
      setIsStreaming(false);
      setStreamingMessageId(null);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleNewSession = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setMessages([]);
    setCompletedStepIds({});
    setErrorMessage(null);
    setIsStreaming(false);
    setStreamingMessageId(null);
    setInputText('');
    setContextInput(INITIAL_CONTEXT);
    setActiveView('mentor');
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  const handleRetryLast = () => {
    if (messages.length === 0 || isStreaming) return;
    const last = messages[messages.length - 1];
    if (last.role === 'user') {
      const priorMessages = messages.slice(0, -1);
      setMessages(priorMessages);
      setErrorMessage(null);
      window.setTimeout(() => {
        void sendMessageWithHistory(priorMessages, last.text);
      }, 0);
    }
  };

  const sendMessageWithHistory = async (priorMessages: ChatMessage[], userText: string) => {
    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      text: userText,
      createdAt: Date.now(),
    };
    const assistantId = createId();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      createdAt: Date.now(),
    };
    const historyForRequest = [...priorMessages, userMsg];
    setMessages([...historyForRequest, assistantMsg]);
    setIsStreaming(true);
    setStreamingMessageId(assistantId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamStudyMateResponse(
        historyForRequest,
        {
          onChunk: (chunkText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + chunkText } : m,
              ),
            );
          },
          onDone: () => {
            setIsStreaming(false);
            setStreamingMessageId(null);
          },
          onError: (errText) => {
            setErrorMessage(errText);
            setMessages((prev) => prev.filter((m) => !(m.id === assistantId && m.text === '')));
            setIsStreaming(false);
            setStreamingMessageId(null);
          },
        },
        controller.signal,
      );
    } catch {
      setErrorMessage('Network error while contacting StudyMate. Please try again.');
      setMessages((prev) => prev.filter((m) => !(m.id === assistantId && m.text === '')));
      setIsStreaming(false);
      setStreamingMessageId(null);
    } finally {
      abortControllerRef.current = null;
    }
  };

  useEffect(() => {
    if (messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length]);

  const focusComposer = () => {
    setActiveView('mentor');
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('mentor')}
            className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
          >
            StudyMate
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveView('mentor')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded ${
                activeView === 'mentor'
                  ? 'text-slate-900 underline decoration-blue-700 decoration-2 underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Mentor Session
            </button>
            <button
              type="button"
              onClick={() => setActiveView('plan')}
              className={`lg:hidden whitespace-nowrap shrink-0 pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded ${
                activeView === 'plan'
                  ? 'text-slate-900 underline decoration-blue-700 decoration-2 underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Action Plan
            </button>
            <button
              type="button"
              onClick={() => setActiveView('boundaries')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded ${
                activeView === 'boundaries'
                  ? 'text-slate-900 underline decoration-blue-700 decoration-2 underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Scope &amp; Boundaries
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewSession}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              New Session
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {activeView === 'boundaries' ? (
          <ScopeAndBoundariesView onBackToSession={() => setActiveView('mentor')} />
        ) : activeView === 'plan' ? (
          <div className="max-w-xl mx-auto">
            <ActionPlanSidebar
              planSteps={latestPlanSteps}
              completedStepIds={completedStepIds}
              onToggleStep={handleToggleStep}
              activeTimerTitle={timerTitle}
              activeTimerInitialSeconds={timerInitialSeconds}
              timerTriggerKey={timerTriggerKey}
              onSelectTimerPreset={handleSelectTimerPreset}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              {messages.length === 0 ? (
                <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-slate-500">
                      Student Mentor · English &amp; ქართული
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 leading-tight text-balance">
                      Turn your study workload into a clear plan you can start today.
                    </h1>
                    <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                      Tell StudyMate what you are facing—exams, tough coursework, tight
                      deadlines, or trouble getting started. You will get a short summary,
                      3 to 5 prioritised steps with suggested times, and one practical tip.
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-500">
                      Try an example situation
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {EXAMPLE_PROMPTS.map((example) => (
                        <button
                          key={example.label}
                          type="button"
                          onClick={() => void sendMessage(example.text)}
                          className="text-left p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                        >
                          <div className="text-xs font-semibold text-slate-900 mb-1">
                            {example.label}
                          </div>
                          <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {example.text}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <StudyMateMessageCard
                      key={msg.id}
                      message={msg}
                      isStreaming={isStreaming && msg.id === streamingMessageId}
                      completedStepIds={completedStepIds}
                      onToggleStep={handleToggleStep}
                      onStartStepTimer={handleStartStepTimer}
                      onQuickFollowUp={focusComposer}
                    />
                  ))}
                  <div ref={threadEndRef} />
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4 text-sm text-red-900"
                >
                  <span>{errorMessage}</span>
                  <button
                    type="button"
                    onClick={handleRetryLast}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-200 hover:bg-red-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              <form
                onSubmit={handleFormSubmit}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
              >
                <label htmlFor="studymate-input" className="sr-only">
                  Describe your study situation
                </label>
                <textarea
                  ref={textareaRef}
                  id="studymate-input"
                  rows={3}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder="Describe your situation in English or Georgian (e.g., exams, deadlines, time per day, and how you feel)..."
                  className="w-full resize-none bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed"
                  disabled={isStreaming}
                />

                {showContextFields && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                    <div>
                      <label
                        htmlFor="ctx-subject"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Year &amp; subject
                      </label>
                      <input
                        id="ctx-subject"
                        type="text"
                        value={contextInput.subjectAndYear}
                        onChange={(e) =>
                          setContextInput((p) => ({ ...p, subjectAndYear: e.target.value }))
                        }
                        placeholder="e.g., 2nd year Economics"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ctx-deadlines"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Exam dates or deadlines
                      </label>
                      <input
                        id="ctx-deadlines"
                        type="text"
                        value={contextInput.deadlines}
                        onChange={(e) =>
                          setContextInput((p) => ({ ...p, deadlines: e.target.value }))
                        }
                        placeholder="e.g., 3 exams in 14 days"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ctx-hours"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Time available per day
                      </label>
                      <input
                        id="ctx-hours"
                        type="text"
                        value={contextInput.dailyHours}
                        onChange={(e) =>
                          setContextInput((p) => ({ ...p, dailyHours: e.target.value }))
                        }
                        placeholder="e.g., 2 hours on weekdays"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ctx-feeling"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        How you feel &amp; commitments
                      </label>
                      <input
                        id="ctx-feeling"
                        type="text"
                        value={contextInput.feeling}
                        onChange={(e) =>
                          setContextInput((p) => ({ ...p, feeling: e.target.value }))
                        }
                        placeholder="e.g., overwhelmed, part-time job"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowContextFields((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded py-1"
                  >
                    {showContextFields ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {showContextFields ? 'Hide optional details' : 'Add optional details'}
                    </span>
                  </button>

                  <div className="flex items-center gap-3">
                    <span className="hidden sm:inline text-xs text-slate-400">
                      Press Enter to send
                    </span>
                    <button
                      type="submit"
                      disabled={isStreaming || !buildComposedUserText()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    >
                      <span>{isStreaming ? 'Thinking...' : 'Get Action Plan'}</span>
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
              <ActionPlanSidebar
                planSteps={latestPlanSteps}
                completedStepIds={completedStepIds}
                onToggleStep={handleToggleStep}
                activeTimerTitle={timerTitle}
                activeTimerInitialSeconds={timerInitialSeconds}
                timerTriggerKey={timerTriggerKey}
                onSelectTimerPreset={handleSelectTimerPreset}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
