interface ScopeAndBoundariesViewProps {
  onBackToSession: () => void;
}

export function ScopeAndBoundariesView({ onBackToSession }: ScopeAndBoundariesViewProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-slate-900 text-balance">
            How StudyMate Works
          </h1>
          <p className="text-base text-slate-600 max-w-2xl">
            StudyMate is a student mentor built to turn study pressure, unclear deadlines,
            and procrastination into a short, realistic plan you can start today.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToSession}
          className="self-start sm:self-auto px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          Back to Mentor Session
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            What StudyMate Does
          </h2>
          <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
            <li className="pt-2 border-t border-slate-100 first:pt-0 first:border-t-0">
              <strong className="font-semibold text-slate-900">Prioritised Action Plans:</strong>{' '}
              Turns workload, exam dates, or low motivation into 3 to 5 concrete steps with
              suggested time blocks.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">Clarifying Questions First:</strong>{' '}
              If key details are missing, asks at most one or two short questions before
              building your plan.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">Concept Explanations & Feedback:</strong>{' '}
              Explains difficult topics in plain words and gives feedback on your drafts or
              study approach.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">English & Georgian Support:</strong>{' '}
              Replies in whichever language you write in, keeping answers clear and concise
              (around 150–250 words).
            </li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Clear Boundaries
          </h2>
          <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
            <li className="pt-2 border-t border-slate-100 first:pt-0 first:border-t-0">
              <strong className="font-semibold text-slate-900">No Doing Your Work:</strong>{' '}
              Will not write essays, solve graded assignments, or take tests on your behalf.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">No Academic Dishonesty:</strong>{' '}
              Will not assist with cheating, plagiarism, or bypassing academic rules.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">No Medical or Legal Advice:</strong>{' '}
              Does not give medical, psychological, legal, or financial advice; in serious
              distress, encourages reaching out to a university counsellor, doctor, or trusted
              person.
            </li>
            <li className="pt-2 border-t border-slate-100">
              <strong className="font-semibold text-slate-900">No Invented Rules or Life Decisions:</strong>{' '}
              Never fabricates university deadlines or grades, does not choose your degree or
              career for you, and declines topics unrelated to studying.
            </li>
          </ul>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Helpful Details to Share (Optional)
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          You can write naturally in any format. When helpful, mention your year and subject,
          upcoming exam dates or deadlines, how many hours per day you have around work or
          family commitments, and how you are feeling right now.
        </p>
      </section>
    </div>
  );
}
