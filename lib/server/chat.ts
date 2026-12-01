import "server-only";
import { randomUUID } from "node:crypto";
import { describeAcademicContext, type AcademicContext, parseAcademicContext } from "@/lib/academic-context";
import type { ChatInteractionMeta, ChatStreamEvent } from "@/lib/chat-stream";
import { classifyAction, createDocumentToolRunner, DOCUMENT_TOOLS, type DeliveredDocument } from "./documentos";
import { getEnv } from "./env";
import { redactPII } from "./guardrails/pii-redactor";
import { checkSensitive, SENSITIVE_PLACEHOLDER, SENSITIVE_REPLY } from "./guardrails/sensitive-rule";
import { getKnowledgeBase } from "./knowledge-base";
import { getChatProvider } from "./llm";
import { LLMError, type ChatTurn } from "./llm/provider";
import { logInteraction, type InteractionAction, type InteractionLog } from "./logger";
import { buildSystemPrompt } from "./prompt";
import { hashUsuario } from "./sessao";
import { baseSemConflito, textoDaGrade } from "./universidade-ficticia/grade";
import { buscarUsuario } from "./universidade-ficticia/api";

export type ChatInput = {
  conversationId: string;
  message: string;
  history: ChatTurn[];
  context?: AcademicContext;
  // Vem do cookie da sessão simulada, lido na rota. Nunca é enviado ao modelo.
  usuarioId?: string | null;
  // Pedido da bateria de cenários: só marca a origem nas métricas do painel.
  teste?: boolean;
};

export type PreparedChat = {
  // Gera os eventos da resposta. O log é gravado ao final, inclusive quando o navegador cancela.
  events: (signal?: AbortSignal) => AsyncGenerator<ChatStreamEvent>;
};

const FALLBACK_REPLY =
  "Não consegui responder agora. Tente novamente em instantes. Se precisar com urgência, procure a Central de Atendimento da UNIFENAS.";

// Garante que o histórico comece pelo usuário e alterne os papéis, como o Gemini espera.
function normalizeHistory(history: ChatTurn[], maxTurns: number): ChatTurn[] {
  const merged: ChatTurn[] = [];
  for (const turn of history) {
    const last = merged.at(-1);
    if (last?.role === turn.role) {
      last.content = `${last.content}\n\n${turn.content}`;
    } else {
      merged.push({ ...turn });
    }
  }

  const recent = merged.slice(-maxTurns * 2);
  while (recent[0]?.role === "assistant") recent.shift();
  if (recent.at(-1)?.role === "user") recent.pop();
  return recent;
}

// O histórico vem do navegador e pode ter sido alterado: todas as falas passam pelas
// mesmas proteções da mensagem atual, inclusive as atribuídas ao assistente.
function protectHistory(history: ChatTurn[]): ChatTurn[] {
  return history.map((turn) => {
    if (turn.role === "user" && checkSensitive(turn.content).blocked) {
      return { ...turn, content: SENSITIVE_PLACEHOLDER };
    }
    return { ...turn, content: redactPII(turn.content).text };
  });
}

function describeSession(perfil: string | null, toolsEnabled: boolean): string {
  if (!perfil) {
    return "ninguém entrou com a matrícula; as ferramentas de documento não estão disponíveis";
  }
  return toolsEnabled
    ? `usuário entrou com a matrícula, perfil ${perfil}; as ferramentas de documento estão disponíveis`
    : `usuário entrou com a matrícula, perfil ${perfil}; as ferramentas de documento estão desligadas neste servidor`;
}

// Tudo o que pode falhar antes da resposta (variáveis, base, prompt) acontece aqui,
// para a rota ainda conseguir responder com erro 500 em vez de um stream quebrado.
export async function prepareChat(input: ChatInput): Promise<PreparedChat> {
  const env = getEnv();
  const startedAt = performance.now();
  const interactionId = randomUUID();

  const usuario = input.usuarioId ? buscarUsuario(input.usuarioId) : undefined;
  const toolsEnabled = Boolean(usuario && env.SESSION_SECRET);
  const sensitive = checkSensitive(input.message);
  const message = sensitive.blocked ? { text: SENSITIVE_PLACEHOLDER, redacted: false } : redactPII(input.message);
  const history = protectHistory(normalizeHistory(input.history, env.CHAT_HISTORY_TURNS));

  const knowledgeBase = await getKnowledgeBase(env.KB_ALLOW_DRAFTS);
  const systemPrompt = await buildSystemPrompt({
    // A grade simulada só existe para quem entrou com matrícula.
    knowledgeBase: usuario ? `${baseSemConflito(knowledgeBase.text)}\n\n${textoDaGrade()}` : knowledgeBase.text,
    profile: usuario?.perfil ?? "não informado",
    session: describeSession(usuario?.perfil ?? null, toolsEnabled),
    // Sem escolha no seletor, vale o câmpus e o curso da matrícula. Nenhum dos dois identifica a pessoa.
    context: describeAcademicContext(input.context ?? parseAcademicContext(usuario)),
  });
  const provider = getChatProvider();

  function baseLog(): Omit<InteractionLog, "assistantMessageRedacted" | "action" | "toolCalls" | "documentDelivered" | "llmModel" | "usedFallback" | "latencyMs" | "errorMessage"> {
    return {
      interactionId,
      conversationId: input.conversationId,
      userHash: usuario && env.LOG_HASH_SALT ? hashUsuario(usuario.id, env.LOG_HASH_SALT) : null,
      userProfile: usuario?.perfil ?? null,
      academicContext: input.context ?? null,
      userMessageRedacted: message.text,
      guardrailFlags: [
        ...(message.redacted ? ["pii_redacted"] : []),
        ...(sensitive.blocked ? [`sensitive_rule:${sensitive.reason}`] : []),
      ],
      llmProvider: sensitive.blocked ? null : provider.name,
      promptVersion: env.PROMPT_VERSION,
      kbVersion: knowledgeBase.version,
    };
  }

  function toMeta(entry: InteractionLog): ChatInteractionMeta {
    return {
      action: entry.action,
      llmModel: entry.llmModel,
      usedFallback: entry.usedFallback,
      toolCalls: entry.toolCalls,
      guardrailFlags: entry.guardrailFlags,
      promptVersion: entry.promptVersion,
      kbVersion: entry.kbVersion,
      latencyMs: entry.latencyMs,
    };
  }

  // Mensagem com dado sensível: resposta fixa, sem chamar o modelo.
  async function* refuse(): AsyncGenerator<ChatStreamEvent> {
    const entry: InteractionLog = {
      ...baseLog(),
      assistantMessageRedacted: SENSITIVE_REPLY,
      action: "refused_sensitive_rule",
      toolCalls: [],
      documentDelivered: null,
      llmModel: null,
      usedFallback: false,
      latencyMs: Math.round(performance.now() - startedAt),
      errorMessage: null,
    };
    yield { type: "start", interactionId, protectedData: false };
    yield { type: "delta", text: SENSITIVE_REPLY };
    await logInteraction(entry, input.teste);
    yield { type: "done", meta: toMeta(entry) };
  }

  async function* answer(signal?: AbortSignal): AsyncGenerator<ChatStreamEvent> {
    let reply = "";
    let failed = true;
    let errorMessage: string | null = null;
    let answeredModel: string | null = null;
    const delivered: DeliveredDocument[] = [];
    const pending: DeliveredDocument[] = [];
    const tools = createDocumentToolRunner({
      usuarioId: toolsEnabled && usuario ? usuario.id : null,
      segredo: env.SESSION_SECRET ?? "",
      validadeSegundos: env.SIGNED_URL_TTL_SECONDS,
      mensagem: message.text,
      onDelivered: (documento) => {
        delivered.push(documento);
        pending.push(documento);
      },
    });
    const drain = function* (): Generator<ChatStreamEvent> {
      while (pending.length) {
        const documento = pending.shift()!;
        yield { type: "document", titulo: documento.titulo, url: documento.url, expiraEm: documento.expiraEm };
      }
    };
    let entry: InteractionLog | null = null;

    try {
      yield { type: "start", interactionId, protectedData: message.redacted };

      const stream = await provider.stream({
        systemPrompt,
        history,
        message: message.text,
        temperature: env.LLM_TEMPERATURE,
        signal,
        tools: toolsEnabled ? DOCUMENT_TOOLS : undefined,
        runTool: toolsEnabled ? tools.run : undefined,
      });
      answeredModel = stream.model;

      for await (const text of stream.chunks) {
        yield* drain();
        reply += text;
        yield { type: "delta", text };
      }
      yield* drain();
      if (!reply.trim()) {
        throw new LLMError(`O modelo ${stream.model} retornou uma resposta vazia.`, provider.name);
      }
      failed = false;
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
      console.error("[chat]", error instanceof LLMError ? errorMessage : error);
      // Se o navegador cancelou, ninguém mais lê o stream. Link já gerado (documento do próprio
      // usuário) ainda é mostrado, para o log e a tela contarem a mesma história.
      if (!signal?.aborted) {
        yield* drain();
        yield { type: "error", message: FALLBACK_REPLY };
      }
    } finally {
      const action: InteractionAction = classifyAction({ records: tools.records, failed });
      entry = {
        ...baseLog(),
        assistantMessageRedacted: failed ? null : reply,
        action,
        toolCalls: tools.records,
        documentDelivered: delivered.at(-1)?.documentoId ?? null,
        llmModel: answeredModel ?? provider.model,
        usedFallback: answeredModel !== null && answeredModel !== provider.model,
        latencyMs: Math.round(performance.now() - startedAt),
        errorMessage: errorMessage ?? (failed ? "Resposta interrompida antes do fim." : null),
      };
      await logInteraction(entry, input.teste);
    }
    if (!failed && entry) yield { type: "done", meta: toMeta(entry) };
  }

  return { events: sensitive.blocked ? refuse : answer };
}
