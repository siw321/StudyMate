import type { ChatMessage } from '../types/studymate';

interface StreamCallbacks {
  onChunk: (chunkText: string) => void;
  onDone: () => void;
  onError: (errorMessage: string) => void;
}

export async function streamStudyMateResponse(
  messages: ChatMessage[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch('/api/studymate/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, text: m.text })),
    }),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) message = errJson.error;
    } catch {
      // Ignore JSON parse fallback
    }
    callbacks.onError(message);
    return;
  }

  if (!response.body) {
    callbacks.onError('Empty response stream from server.');
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDoneOrError = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const lines = block.split('\n');
      let eventName = 'message';
      let dataLine = '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }

      if (!dataLine) continue;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(dataLine) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (eventName === 'chunk' && typeof parsed.text === 'string') {
        callbacks.onChunk(parsed.text);
      } else if (eventName === 'error') {
        receivedDoneOrError = true;
        callbacks.onError(
          typeof parsed.message === 'string'
            ? parsed.message
            : 'StudyMate could not generate a reply.',
        );
        return;
      } else if (eventName === 'done') {
        receivedDoneOrError = true;
        callbacks.onDone();
        return;
      }
    }
  }

  if (!receivedDoneOrError) {
    callbacks.onDone();
  }
}
