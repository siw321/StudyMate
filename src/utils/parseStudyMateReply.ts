import type { ParsedStudyMateReply, PlanStep } from '../types/studymate';

const SECTION_REGEX =
  /^(?:\*{1,2}|#{1,3}\s*)?(Summary|Your plan|Plan|Tip|Follow-up|შეჯამება|შენი გეგმა|გეგმა|რჩევა|შემდეგი კითხვა|შემდეგი ნაბიჯი)(?:\*{1,2})?\s*:?\s*(.*)$/i;

function extractDuration(stepText: string): {
  cleanText: string;
  durationLabel: string | null;
  durationMinutes: number | null;
} {
  // Match trailing parenthetical time expression e.g. (15 min), (1 hour), (25 წთ), (1.5 სთ)
  const parenMatch = stepText.match(
    /\(([^)]*?(?:\bmin(?:ute)?s?\b|\bhrs?\b|\bhours?\b|წთ|წუთი|სთ|საათი)[^)]*?)\)\s*\.?$/i,
  );
  if (!parenMatch) {
    return { cleanText: stepText.trim(), durationLabel: null, durationMinutes: null };
  }

  const label = parenMatch[1].trim();
  const cleanText = stepText.slice(0, parenMatch.index).trim().replace(/[.:;,\s]+$/, '');

  let minutes: number | null = null;
  const numMatch = label.match(/(\d+(?:[.,]\d+)?)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1].replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) {
      if (/\b(?:hr|hrs|hour|hours)\b|სთ|საათ/i.test(label)) {
        minutes = Math.round(val * 60);
      } else {
        minutes = Math.round(val);
      }
    }
  }

  return {
    cleanText: cleanText || stepText.trim(),
    durationLabel: label,
    durationMinutes: minutes,
  };
}

function cleanMarkdownInline(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/__(.*?)__/g, '$1').trim();
}

export function parseStudyMateReply(rawText: string, messageId: string): ParsedStudyMateReply {
  const lines = rawText.split(/\r?\n/);

  let currentSection: 'intro' | 'summary' | 'plan' | 'tip' | 'followup' = 'intro';
  const introLines: string[] = [];
  const summaryLines: string[] = [];
  const planLines: string[] = [];
  const tipLines: string[] = [];
  const followUpLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const match = trimmed.match(SECTION_REGEX);
    if (match) {
      const heading = match[1].toLowerCase();
      const rest = match[2]?.trim() ?? '';

      if (heading === 'summary' || heading === 'შეჯამება') {
        currentSection = 'summary';
        if (rest) summaryLines.push(rest);
      } else if (
        heading === 'your plan' ||
        heading === 'plan' ||
        heading === 'შენი გეგმა' ||
        heading === 'გეგმა'
      ) {
        currentSection = 'plan';
        if (rest) planLines.push(rest);
      } else if (heading === 'tip' || heading === 'რჩევა') {
        currentSection = 'tip';
        if (rest) tipLines.push(rest);
      } else if (
        heading === 'follow-up' ||
        heading === 'შემდეგი კითხვა' ||
        heading === 'შემდეგი ნაბიჯი'
      ) {
        currentSection = 'followup';
        if (rest) followUpLines.push(rest);
      }
      continue;
    }

    if (currentSection === 'intro') introLines.push(trimmed);
    else if (currentSection === 'summary') summaryLines.push(trimmed);
    else if (currentSection === 'plan') planLines.push(trimmed);
    else if (currentSection === 'tip') tipLines.push(trimmed);
    else if (currentSection === 'followup') followUpLines.push(trimmed);
  }

  const planSteps: PlanStep[] = [];
  for (const line of planLines) {
    const stepMatch = line.match(/^(?:[-•*]|\d+[.)])\s*(.+)$/);
    const body = stepMatch ? stepMatch[1] : line;
    const cleaned = cleanMarkdownInline(body);
    if (!cleaned) continue;

    if (stepMatch || planSteps.length === 0) {
      const { cleanText, durationLabel, durationMinutes } = extractDuration(cleaned);
      const index = planSteps.length + 1;
      planSteps.push({
        id: `${messageId}-step-${index}`,
        index,
        text: cleanText,
        durationLabel,
        durationMinutes,
        completed: false,
      });
    } else {
      // Continuation line of previous step
      const prev = planSteps[planSteps.length - 1];
      const merged = `${prev.text} ${cleaned}`.trim();
      const { cleanText, durationLabel, durationMinutes } = extractDuration(merged);
      prev.text = cleanText;
      if (durationLabel) {
        prev.durationLabel = durationLabel;
        prev.durationMinutes = durationMinutes;
      }
    }
  }

  const hasStructuredSections =
    summaryLines.length > 0 || planSteps.length > 0 || tipLines.length > 0 || followUpLines.length > 0;

  return {
    isClarifyingQuestionOnly: !hasStructuredSections,
    intro: introLines.length > 0 ? cleanMarkdownInline(introLines.join(' ')) : null,
    summary: summaryLines.length > 0 ? cleanMarkdownInline(summaryLines.join(' ')) : null,
    planSteps,
    tip: tipLines.length > 0 ? cleanMarkdownInline(tipLines.join(' ')) : null,
    followUp: followUpLines.length > 0 ? cleanMarkdownInline(followUpLines.join(' ')) : null,
    rawText,
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
