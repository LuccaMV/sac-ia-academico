import { chatRequestSchema } from "@/lib/chat-request";
import type { ChatStreamEvent } from "@/lib/chat-stream";
import { prepareChat } from "@/lib/server/chat";
import { getEnv } from "@/lib/server/env";
import { COOKIE_SESSAO, lerCookie, lerValorSessao } from "@/lib/server/sessao";

// Tempo máximo da função na Vercel: cabe a troca de modelos e as rodadas de ferramenta.
export const maxDuration = 60;

// Converte os eventos em NDJSON (um JSON por linha). O stream é puxado sob demanda;
// se o navegador cancelar, o gerador é encerrado e grava o log.
function toNdjsonStream(events: AsyncGenerator<ChatStreamEvent>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await events.next();
        // O navegador fechou a conexão enquanto a resposta era gerada.
        if (cancelled) return;
        if (done) {
          controller.close();
        } else {
          controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
        }
      } catch (error) {
        if (cancelled) return;
        console.error("[api/chat] falha no stream:", error);
        controller.error(error);
      }
    },
    async cancel() {
      cancelled = true;
      await events.return(undefined);
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corpo da requisição não é um JSON válido." }, { status: 400 });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  try {
    const secret = getEnv().SESSION_SECRET;
    const usuarioId = secret
      ? lerValorSessao(lerCookie(request.headers.get("cookie"), COOKIE_SESSAO), secret)
      : null;
    const chat = await prepareChat({
      ...parsed.data,
      usuarioId,
      teste: request.headers.get("x-sac-teste") === "bateria",
    });
    return new Response(toNdjsonStream(chat.events(request.signal)), {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        // Evita que proxies segurem os trechos até o fim da resposta.
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("[api/chat]", error);
    const detail =
      process.env.NODE_ENV !== "production" && error instanceof Error ? error.message : undefined;
    return Response.json(
      { error: "Erro interno ao processar a mensagem.", detail },
      { status: 500 },
    );
  }
}
