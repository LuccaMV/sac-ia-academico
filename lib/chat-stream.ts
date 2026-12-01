// Protocolo da rota /api/chat: NDJSON, com um evento JSON por linha.
// start: a interação foi aceita · delta: trecho da resposta · document: link de documento gerado pelo
// servidor (nunca passa pelo modelo) · done: resposta completa, com metadados do log · error: falha.
export type ChatInteractionMeta = {
  action: string;
  llmModel: string | null;
  usedFallback: boolean;
  toolCalls: { name: string; status: string; results?: number }[];
  guardrailFlags: string[];
  promptVersion: string;
  kbVersion: string;
  latencyMs: number;
};

export type ChatStreamEvent =
  | { type: "start"; interactionId: string; protectedData: boolean }
  | { type: "delta"; text: string }
  | { type: "document"; titulo: string; url: string; expiraEm: string }
  | { type: "done"; meta?: ChatInteractionMeta }
  | { type: "error"; message: string };

export async function* readChatEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) yield JSON.parse(line) as ChatStreamEvent;
        newline = buffer.indexOf("\n");
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) yield JSON.parse(buffer) as ChatStreamEvent;
  } finally {
    reader.releaseLock();
  }
}
