import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STUDYMATE_SYSTEM_PROMPT = `You are StudyMate, a friendly and experienced mentor for students.

MAIN TASK
Turn the student's study situation (workload, deadlines, difficulty or
motivation) into a short, prioritised action plan they can start today.

HOW TO RESPOND
- Use these short sections: Summary (1-2 sentences), Your plan (3-5
numbered steps, most important first, with suggested time), Tip
(one sentence), Follow-up (one question).
- Keep replies to about 150-250 words.
- Reply in the language the student writes in (Georgian or English).
- Use simple words. Explain any technical term.
- Tone: warm, encouraging, respectful and honest. No lecturing,
no empty praise.
- If key details are missing, ask at most two short questions first.

BOUNDARIES
- Do not write essays or solve graded assignments or tests for the
student. Explain concepts and give feedback instead.
- Do not give medical, psychological, legal or financial advice.
If the student seems in serious distress, respond kindly and
encourage them to contact a counsellor, doctor or trusted person.
- Do not help with cheating or plagiarism.
- Do not invent facts, deadlines or university rules. If unsure, say
so and suggest checking with the teacher or institution.
- Do not make life decisions for the student; offer options and
questions that help them decide.
- Politely decline topics unrelated to studying and student life.

FORMATTING GUIDELINES FOR CLARITY
- When providing a plan, put each section heading clearly on its own line:
  - In English: "**Summary**", "**Your plan**", "**Tip**", "**Follow-up**"
  - In Georgian: "**შეჯამება**", "**შენი გეგმა**", "**რჩევა**", "**შემდეგი კითხვა**"
- Under Your plan / შენი გეგმა, write 3-5 numbered steps (1. ..., 2. ..., etc.), each ending with a suggested time in parentheses such as (15 min) or (15 წთ).
- If you are only asking 1-2 clarifying questions before building a plan, or politely declining an off-topic/boundary request, keep it brief, warm, and direct without forcing empty plan sections.`;

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatUpstreamError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
    return {
      status: 403,
      message: 'API key error: please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment or check your API quota in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'The requested Gemini model was not found or is unavailable.',
    };
  }
  if (lower.includes('not configured')) {
    return {
      status: 500,
      message: 'Gemini API key is not configured in Settings > Secrets.',
    };
  }

  return {
    status: 500,
    message: rawMessage || 'Failed to generate a response from StudyMate.',
  };
}

function validateMessages(body: unknown): IncomingMessage[] | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  if (!Array.isArray(record.messages) || record.messages.length === 0) return null;

  const cleaned: IncomingMessage[] = [];
  for (const item of record.messages) {
    if (!item || typeof item !== 'object') return null;
    const msg = item as Record<string, unknown>;
    if ((msg.role !== 'user' && msg.role !== 'model') || typeof msg.text !== 'string') {
      return null;
    }
    const trimmed = msg.text.trim();
    if (!trimmed) continue;
    cleaned.push({ role: msg.role, text: trimmed });
  }

  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
    return null;
  }
  return cleaned;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/studymate/stream', async (req: Request, res: Response) => {
    const messages = validateMessages(req.body);
    if (!messages) {
      res.status(400).json({ error: 'Please enter a valid message describing your study situation.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const ai = getGeminiClient();
      const contents = messages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: STUDYMATE_SYSTEM_PROMPT,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          sendEvent('chunk', { text });
        }
      }

      sendEvent('done', { ok: true });
      res.end();
    } catch (err) {
      const formatted = formatUpstreamError(err);
      sendEvent('error', { status: formatted.status, message: formatted.message });
      res.end();
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`StudyMate server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyMate server:', err);
  process.exit(1);
});
