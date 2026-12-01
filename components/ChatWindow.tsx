"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { HalftoneHorizon } from "@/components/brand/HalftoneHorizon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ContextSelector } from "@/components/ContextSelector";
import { SessionEntry, type UsuarioSessao } from "@/components/SessionEntry";
import { SessionSelector } from "@/components/SessionSelector";
import { StatusChip } from "@/components/StatusChip";
import { hideTrailingSourceLine, splitLinks, splitMaskedData, splitSources } from "@/lib/chat-format";
import { readChatEvents } from "@/lib/chat-stream";
import { guardarMetricaNoNavegador } from "@/lib/metricas-navegador";
import { parseAcademicContext } from "@/lib/academic-context";
import { useAcademicContext } from "@/lib/use-academic-context";

type Feedback = "helpful" | "not_helpful";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  // Mensagens que falharam aparecem na tela, mas não entram no histórico enviado ao modelo.
  failed?: boolean;
  // O servidor mascarou CPF, e-mail ou telefone antes de enviar ao modelo.
  protectedData?: boolean;
  // A resposta ainda está chegando do servidor.
  streaming?: boolean;
  // Identificador da interação no log, usado pelo feedback.
  interactionId?: string;
  feedback?: Feedback;
  // Links gerados pelo servidor para documentos do usuário fictício da sessão.
  documents?: DeliveredDocument[];
};

type DeliveredDocument = { titulo: string; url: string; expiraEm: string };

type ErrorBody = {
  error?: string;
  detail?: string;
};

const ERROR_TEXT = "Não foi possível obter uma resposta agora. Tente novamente em instantes.";
const MAX_INPUT_HEIGHT = 160;

export function ChatWindow() {
  // undefined: ainda na tela de entrada; null: entrou sem matrícula.
  const [usuario, setUsuario] = useState<UsuarioSessao | null | undefined>(undefined);
  const [, setContext] = useAcademicContext();

  function enter(next: UsuarioSessao | null) {
    // O seletor começa no câmpus e no curso da matrícula, e não na escolha de quem usou antes.
    setContext(parseAcademicContext(next));
    setUsuario(next);
  }

  if (usuario === undefined) return <SessionEntry onEnter={enter} />;
  return <Conversation usuario={usuario} onExit={() => setUsuario(undefined)} />;
}

function Conversation({ usuario, onExit }: { usuario: UsuarioSessao | null; onExit: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useAcademicContext();
  // Pop-up aberto: novo chat ou saída do usuário, que também apaga a conversa.
  const [confirming, setConfirming] = useState<{ kind: "new" | "exit"; run: () => void } | null>(null);
  const request = useRef<AbortController | null>(null);
  const conversationId = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const streaming = messages.some((message) => message.streaming);
  // Os três pontos ficam na tela até o primeiro trecho da resposta chegar.
  const waitingFirstChunk = loading && !messages.some((message) => message.streaming && message.content);

  useEffect(() => {
    // Durante o streaming a rolagem é imediata, para não brigar com o texto que cresce.
    bottomRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth", block: "end" });
  }, [messages, loading, streaming]);

  function updateMessage(id: string, patch: (message: Message) => Partial<Message>) {
    setMessages((prev) => prev.map((message) => (message.id === id ? { ...message, ...patch(message) } : message)));
  }

  function resizeInput(element: HTMLTextAreaElement) {
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  }

  function clearChat() {
    // Uma resposta em andamento é cancelada e não pode aparecer na conversa nova.
    request.current?.abort();
    request.current = null;
    conversationId.current = null;
    setMessages([]);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setLoading(false);
    setConfirming(null);
    inputRef.current?.focus();
  }

  // A tela de entrada encerra a sessão no servidor.
  function exit() {
    clearChat();
    onExit();
  }

  async function send(suggestion?: string) {
    const text = (suggestion ?? input).trim();
    if (!text || loading) return;

    conversationId.current ??= crypto.randomUUID();
    const history = messages
      .filter((message) => !message.failed && !message.streaming)
      .map(({ role, content }) => ({ role, content }));
    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();

    setMessages((prev) => [...prev, { id: userMessageId, role: "user", content: text }]);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setLoading(true);

    const controller = new AbortController();
    request.current = controller;
    let started = false;
    let finished = false;
    let failure: string | null = null;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversationId.current,
          message: text,
          history,
          context: context.campus ? context : undefined,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const data: ErrorBody | null = await response.json().catch(() => null);
        throw new Error(data?.detail ?? data?.error ?? ERROR_TEXT);
      }

      for await (const event of readChatEvents(response.body)) {
        if (controller.signal.aborted) break;
        if (event.type === "start") {
          started = true;
          updateMessage(userMessageId, () => ({ protectedData: event.protectedData }));
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMessageId,
              role: "assistant",
              content: "",
              streaming: true,
              interactionId: event.interactionId,
            },
          ]);
        } else if (event.type === "delta") {
          updateMessage(assistantMessageId, (message) => ({ content: message.content + event.text }));
        } else if (event.type === "document") {
          const { titulo, url, expiraEm } = event;
          updateMessage(assistantMessageId, (message) => ({
            documents: [...(message.documents ?? []), { titulo, url, expiraEm }],
          }));
        } else if (event.type === "done") {
          finished = true;
          if (event.meta) {
            guardarMetricaNoNavegador({
              acao: event.meta.action,
              perfil: usuario?.perfil ?? null,
              latencyMs: event.meta.latencyMs,
              modelo: event.meta.action === "refused_sensitive_rule" ? null : event.meta.llmModel,
              documento: null,
            });
          }
        } else {
          failure = event.message;
          guardarMetricaNoNavegador({
            acao: "error",
            perfil: usuario?.perfil ?? null,
            latencyMs: 0,
            modelo: null,
            documento: null,
          });
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) console.error(error);
      failure = error instanceof Error && error.message ? error.message : ERROR_TEXT;
    } finally {
      if (controller.signal.aborted) {
        // A conversa foi apagada: nada a mostrar.
      } else if (finished) {
        updateMessage(assistantMessageId, () => ({ streaming: false }));
      } else {
        // Sem o evento "done", a resposta ficou incompleta: vira mensagem de erro.
        const reply = failure ?? ERROR_TEXT;
        updateMessage(userMessageId, () => ({ failed: true }));
        if (started) {
          updateMessage(assistantMessageId, () => ({ content: reply, failed: true, streaming: false }));
        } else {
          setMessages((prev) => [
            ...prev,
            { id: assistantMessageId, role: "assistant", content: reply, failed: true },
          ]);
        }
      }
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function rateAnswer(message: Message, feedback: Feedback) {
    if (!message.interactionId || !conversationId.current || message.feedback) return;
    updateMessage(message.id, () => ({ feedback }));
    void fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        interactionId: message.interactionId,
        conversationId: conversationId.current,
        helpful: feedback === "helpful",
      }),
    }).catch((error) => console.error(error));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setInput(event.target.value);
    resizeInput(event.target);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main className="flex-1 overflow-y-auto" aria-live="polite" aria-busy={streaming}>
        <h1 className="sr-only">Chat do SAC IA Acadêmico</h1>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
          {messages.length === 0 && <EmptyState onAsk={(question) => void send(question)} />}

          {messages.map((message) => {
            if (message.role === "user") return <UserMessage key={message.id} message={message} />;
            // Enquanto nenhum trecho chegou, quem aparece é o indicador de digitação.
            if (message.streaming && !message.content) return null;
            return (
              <AssistantMessage
                key={message.id}
                message={message}
                onRate={(feedback) => rateAnswer(message, feedback)}
              />
            );
          })}

          {waitingFirstChunk && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="shrink-0 border-t border-line bg-page/80 backdrop-blur-md">
        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl px-4 pb-4 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <SessionSelector
              usuario={usuario}
              disabled={loading}
              onExit={() => {
                if (messages.length === 0) exit();
                else setConfirming({ kind: "exit", run: exit });
              }}
            />
            <button
              type="button"
              disabled={messages.length === 0}
              onClick={() => setConfirming({ kind: "new", run: clearChat })}
              className="ml-auto h-8 cursor-pointer rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink transition enabled:hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Novo chat
            </button>
          </div>
          <ContextSelector value={context} onChange={setContext} />
          <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 pl-4 shadow-[0_6px_18px_rgba(4,67,110,0.08)] transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
            <label htmlFor="chat-input" className="sr-only">
              Sua mensagem
            </label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              rows={1}
              maxLength={2000}
              placeholder="Digite sua dúvida..."
              className="min-h-10 flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-ink outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              aria-label={loading ? "Enviando mensagem" : "Enviar mensagem"}
              disabled={loading || !input.trim()}
              className={`group grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-tinta transition duration-200 ease-soft enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_8px_18px_rgba(0,171,197,0.35)] enabled:hover:brightness-110 enabled:active:translate-y-0 enabled:active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed ${
                loading ? "" : "disabled:opacity-40"
              }`}
            >
              {loading ? (
                <span
                  className="size-4 rounded-full border-2 border-tinta/25 border-t-tinta motion-safe:animate-spin"
                  aria-hidden
                />
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 16 16"
                  aria-hidden
                  className="transition-transform duration-200 ease-soft group-enabled:group-hover:translate-x-0.5"
                >
                  <path
                    d="M3 8 H12 M8.5 4.5 L12 8 L8.5 11.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
          <div className="mt-2 flex flex-col gap-1 px-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <p className="shrink-0 font-mono text-[10.5px] tracking-wide text-muted">
              Trabalho de Conclusão de Curso · UNIFENAS · Alfenas-MG
              <span className="block">Também entregue como Iniciação Científica</span>
            </p>
            <p className="text-[11px] leading-snug text-muted sm:text-right">
              Respostas geradas por IA. Confirme informações importantes com a Central de Atendimento. Não
              informe CPF, notas ou dados de saúde.
            </p>
          </div>
        </form>
      </footer>

      {confirming && (
        <ConfirmDialog
          title={confirming.kind === "new" ? "Iniciar um novo chat?" : "Sair desta conversa?"}
          text={
            confirming.kind === "new"
              ? "Um novo chat apaga o chat anterior. Você não poderá recuperar esta conversa."
              : "Ao sair, o chat atual é apagado, para que a próxima pessoa não veja esta conversa."
          }
          confirmLabel={confirming.kind === "new" ? "Apagar e começar" : "Sair e apagar"}
          onConfirm={confirming.run}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  );
}

// Perguntas cobertas pela base. Os documentos dependem de entrar com a matrícula.
const SUGGESTIONS = [
  { question: "Quando começa o segundo semestre letivo de 2026?", about: "Calendário" },
  { question: "Quais são os horários da biblioteca?", about: "Biblioteca" },
  { question: "Como faço a rematrícula?", about: "Matrícula" },
  { question: "Quais documentos eu tenho disponíveis?", about: "Documentos em PDF" },
];

function EmptyState({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <section className="flex flex-col gap-6 motion-safe:animate-fade-up">
      <div className="relative overflow-hidden rounded-3xl bg-tinta text-white shadow-[0_18px_40px_rgba(6,26,43,0.22)]">
        <HalftoneHorizon className="absolute inset-0 h-full w-full" />
        <div className="relative flex min-h-44 flex-col justify-end p-6 sm:min-h-52 sm:p-8">
          <BrandMark size={32} body="#FFFFFF" flap="#00ABC5" className="absolute right-6 top-6 sm:right-8 sm:top-8" />
          <p className="text-balance text-4xl font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-5xl">
            Resposta
            <br />
            com fonte.
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/80">
            Tire dúvidas sobre a UNIFENAS e receba seus documentos de teste.
          </p>
        </div>
      </div>
      <div>
        <h2 className="px-1 text-base font-bold text-ink">Comece por uma destas perguntas</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map(({ question, about }) => (
            <li key={question}>
              <button
                type="button"
                onClick={() => onAsk(question)}
                className="sheet flex h-full min-h-20 w-full cursor-pointer flex-col justify-between gap-2 rounded-2xl border border-line bg-surface p-4 pr-10 text-left transition-colors duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="text-[15px] font-semibold leading-snug text-ink">{question}</span>
                <span className="text-xs text-muted">{about}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 px-1 text-sm leading-relaxed text-muted">
          Para respostas mais certeiras, escolha câmpus e curso abaixo.
        </p>
      </div>
    </section>
  );
}

function AssistantAvatar() {
  return (
    <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface">
      <BrandMark size={18} />
    </div>
  );
}

function AssistantMessage({ message, onRate }: { message: Message; onRate: (feedback: Feedback) => void }) {
  const { body, sources } = message.streaming
    ? { body: hideTrailingSourceLine(message.content), sources: [] as string[] }
    : splitSources(message.content);
  const canRate = !message.streaming && !message.failed && Boolean(message.interactionId);

  return (
    <div className="flex origin-bottom-left items-start gap-2.5 motion-safe:animate-message-in">
      <AssistantAvatar />
      <div className="flex min-w-0 max-w-[85%] flex-col items-start gap-1.5">
        <div
          className={`rounded-2xl rounded-bl-md border px-4 py-3 text-[15px] leading-relaxed ${
            message.failed ? "border-coral/30 bg-danger text-danger-ink" : "border-line bg-surface text-ink"
          }`}
        >
          {message.failed && <StatusChip tone="danger" label="Sem resposta" className="mb-2" />}
          <div>
            <RichText text={body} />
            {message.streaming && (
              <span
                className="ml-0.5 inline-block h-[1.05em] w-0.5 translate-y-[0.2em] rounded-full bg-accent motion-safe:animate-pulse"
                aria-hidden
              />
            )}
          </div>
          {message.documents?.map((document) => (
            <DocumentLink key={document.url} document={document} />
          ))}
          {sources.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {sources.map((source, index) => (
                <StatusChip
                  key={source}
                  tone="source"
                  label={`Fonte: ${source}`}
                  mono
                  className="origin-left motion-safe:animate-pop"
                  style={{ animationDelay: `${200 + index * 80}ms` }}
                />
              ))}
            </div>
          )}
        </div>
        {canRate && <FeedbackButtons value={message.feedback} onRate={onRate} />}
      </div>
    </div>
  );
}

function DocumentLink({ document }: { document: DeliveredDocument }) {
  const expira = new Date(document.expiraEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return (
    <a
      href={document.url}
      target="_blank"
      rel="noopener noreferrer"
      className="sheet sheet-open mt-3 flex items-center gap-3 rounded-2xl border border-accent/50 bg-accent-soft p-3 pr-12 text-accent-ink transition-colors duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-marinho text-[11px] font-extrabold text-white" aria-hidden>
        PDF
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="break-words text-sm font-bold leading-snug">{document.titulo}</span>
        <span className="mt-0.5 text-xs">Abrir documento. O link vale até {expira}.</span>
      </span>
    </a>
  );
}

// Texto do modelo com listas ("- item") e negrito ("**texto**"). Nada é interpretado como HTML.
function RichText({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const item = line.match(/^\s*[-*•]\s+(.*)$/);
    const list = Boolean(item);
    const value = item ? item[1] : line;
    const last = blocks.at(-1);
    if (last && last.list === list) last.lines.push(value);
    else blocks.push({ list, lines: [value] });
  }
  return blocks.map((block, index) =>
    block.list ? (
      <ul key={index} className="my-1.5 list-disc space-y-1 pl-5 marker:text-accent">
        {block.lines.map((line, item) => (
          <li key={item}>
            <Inline text={line} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={index} className="whitespace-pre-wrap break-words empty:hidden">
        <Inline text={block.lines.join("\n").replace(/^\n+|\n+$/g, "")} />
      </p>
    ),
  );
}

function Inline({ text }: { text: string }) {
  return text
    .split(/(\*\*[^*\n]+\*\*)/)
    .filter(Boolean)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={index}>
          <LinkedText text={part.slice(2, -2)} />
        </strong>
      ) : (
        <LinkedText key={index} text={part} />
      ),
    );
}

// Endereços viram links. "Portal do Aluno" também, mesmo se o modelo esquecer o endereço.
function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((part, index) =>
    part.href ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-words font-semibold text-accent-ink underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {part.text}
      </a>
    ) : (
      <MaskedText key={index} text={part.text} />
    ),
  );
}

function FeedbackButtons({ value, onRate }: { value?: Feedback; onRate: (feedback: Feedback) => void }) {
  if (value) {
    return (
      <p className="flex origin-left items-center gap-1.5 px-1 text-[11px] text-muted motion-safe:animate-pop" role="status">
        <ThumbIcon down={value === "not_helpful"} className="text-accent-ink" />
        Obrigado pelo retorno.
      </p>
    );
  }

  const buttonClass =
    "grid size-7 place-items-center rounded-lg text-muted transition duration-200 ease-soft hover:bg-accent-soft hover:text-accent-ink active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <div className="flex items-center gap-0.5 px-1 motion-safe:animate-fade-up motion-safe:[animation-delay:300ms]">
      <span className="mr-1.5 text-[11px] text-muted">Essa resposta ajudou?</span>
      <button type="button" aria-label="Sim, a resposta ajudou" title="Ajudou" onClick={() => onRate("helpful")} className={buttonClass}>
        <ThumbIcon />
      </button>
      <button
        type="button"
        aria-label="Não, a resposta não ajudou"
        title="Não ajudou"
        onClick={() => onRate("not_helpful")}
        className={buttonClass}
      >
        <ThumbIcon down />
      </button>
    </div>
  );
}

function ThumbIcon({ down = false, className = "" }: { down?: boolean; className?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`${down ? "-scale-y-100" : ""} ${className}`}
    >
      <path d="M7 10v12" />
      <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
    </svg>
  );
}

function UserMessage({ message }: { message: Message }) {
  return (
    <div className="flex origin-bottom-right flex-col items-end gap-1.5 motion-safe:animate-message-in">
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-user px-4 py-2.5 text-[15px] leading-relaxed text-user-ink ${
          message.failed ? "opacity-60" : ""
        }`}
      >
        {message.content}
      </div>
      {message.protectedData && (
        <StatusChip
          tone="protect"
          label="dados pessoais protegidos"
          title="CPF, e-mail, telefone ou matrícula foram mascarados antes de a mensagem sair do servidor."
          mono
        />
      )}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex origin-bottom-left items-start gap-2.5 motion-safe:animate-message-in" role="status">
      <AssistantAvatar />
      <div className="flex items-center gap-2.5 rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="size-1.5 rounded-full bg-accent motion-safe:animate-typing"
              style={{ animationDelay: `${index * 150}ms` }}
            />
          ))}
        </span>
        <span className="font-mono text-[11px] text-muted">consultando a base</span>
      </div>
    </div>
  );
}

function MaskedText({ text }: { text: string }) {
  return splitMaskedData(text).map((part, index) =>
    part.kind === "masked" ? (
      <span
        key={index}
        className="mx-0.5 rounded bg-protect px-1 py-px font-mono text-[12px] text-protect-ink"
        title="Dado pessoal mascarado por segurança"
      >
        {part.value}
      </span>
    ) : (
      <span key={index}>{part.value}</span>
    ),
  );
}
