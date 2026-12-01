import "server-only";
import {
  ApiError,
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type GenerateContentConfig,
  type GenerateContentResponse,
  type Part,
} from "@google/genai";
import { FINAL_REPLY, LLMError, type LLMProvider, type LLMRequest, type LLMStream } from "./provider";

// Rodadas de ferramenta por mensagem (buscar e depois gerar o link cabem em duas).
const MAX_TOOL_ROUNDS = 4;
// Depois da primeira rodada não dá para trocar de modelo (o histórico traz assinaturas de raciocínio
// do modelo atual). Em limite, sobrecarga ou demora, tenta de novo no mesmo modelo.
const TOOL_ROUND_RETRY_DELAYS_MS = [1_500, 4_000, 12_000];
// Sem o primeiro trecho nesse prazo, o modelo é tratado como indisponível e o próximo da lista é tentado.
// Em 01/12/2026 o flash-lite começou a responder em cerca de 3 s; o último modelo da lista ganha mais prazo.
const FIRST_CHUNK_TIMEOUT_MS = 8_000;
const LAST_MODEL_TIMEOUT_MS = 40_000;
// Depois do primeiro trecho, tempo máximo sem chegar nada novo.
const IDLE_TIMEOUT_MS = 20_000;

// Limite por minuto que libera logo: compensa esperar no mesmo modelo em vez de ir para um mais lento.
const MAX_QUOTA_WAIT_MS = 4_000;
// Na última tentativa não há para onde ir: vale esperar mais.
const LAST_QUOTA_WAIT_MS = 25_000;

function quotaWaitMs(error: unknown, max: number): number | null {
  if (!(error instanceof ApiError) || error.status !== 429) return null;
  const match = error.message.match(/retry in ([\d.]+)s/i);
  const ms = match ? Math.ceil(Number(match[1]) * 1000) + 200 : NaN;
  return ms <= max ? ms : null;
}

class TimeoutError extends Error {}

// Limita a espera por uma promessa. Quem chama decide se tenta de novo ou desiste.
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(`sem resposta em ${ms / 1000} s`)), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("cancelado"));
    });
  });

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    readonly model: string,
    // Modelos alternativos do próprio Gemini, usados quando o principal está sobrecarregado ou sem cota.
    private readonly fallbackModels: string[] = [],
  ) {
    // Sem novas tentativas dentro do SDK: por padrão ele repete o 429 até 5 vezes, esperando até 60 s,
    // e o usuário ficava mais de um minuto sem resposta. A troca de modelo acima resolve mais rápido.
    this.client = new GoogleGenAI({ apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  }

  async stream(request: LLMRequest): Promise<LLMStream> {
    // O principal volta no fim: quando as reservas falham, em geral a cota por minuto dele já liberou.
    const reserves = this.fallbackModels.filter((model) => model !== this.model);
    const models = [this.model, ...reserves, this.model];
    let lastError: LLMError | null = null;

    for (const [index, model] of models.entries()) {
      const limit = index === models.length - 1 ? LAST_MODEL_TIMEOUT_MS : FIRST_CHUNK_TIMEOUT_MS;
      // Cada tentativa tem o próprio cancelamento: o do navegador ou o do tempo limite do primeiro trecho.
      const attempt = new AbortController();
      const forward = () => attempt.abort();
      request.signal?.addEventListener("abort", forward);
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        attempt.abort();
      }, limit);
      try {
        return await this.streamWith(model, { ...request, signal: attempt.signal }, index === models.length - 1);
      } catch (error) {
        const retryable = timedOut || (error instanceof LLMError && error.retryable);
        if (!retryable) throw error;
        lastError = timedOut
          ? new LLMError(`Gemini (${model}) sem resposta em ${limit / 1000} s.`, this.name, undefined, true)
          : (error as LLMError);
        console.warn(`[gemini] ${model} indisponível, tentando o próximo modelo: ${lastError.message}`);
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError ?? new LLMError("Nenhum modelo do Gemini configurado.", this.name);
  }

  private async streamWith(model: string, request: LLMRequest, lastChance: boolean): Promise<LLMStream> {
    const { systemPrompt, history, message, temperature, signal, tools, runTool } = request;
    const contents: Content[] = [
      ...history.map((turn) => ({
        role: turn.role === "assistant" ? "model" : "user",
        parts: [{ text: turn.content }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];
    const config: GenerateContentConfig = { systemInstruction: systemPrompt, temperature, abortSignal: signal };
    if (tools?.length && runTool) {
      config.tools = [
        {
          functionDeclarations: tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parametersJsonSchema: tool.parameters,
          })),
        },
      ];
    }
    const client = this.client;
    const toError = (error: unknown) => this.toLLMError(model, error, signal);

    let responses: AsyncGenerator<GenerateContentResponse>;
    let first: IteratorResult<GenerateContentResponse>;
    try {
      const open = () => client.models.generateContentStream({ model, contents, config });
      responses = await open().catch(async (error) => {
        const delay = quotaWaitMs(error, lastChance ? LAST_QUOTA_WAIT_MS : MAX_QUOTA_WAIT_MS);
        if (delay === null) throw error;
        await wait(delay, signal);
        return open();
      });
      // Limite de uso e sobrecarga aparecem até o primeiro trecho: até aqui ainda dá para trocar de modelo.
      first = await responses.next();
    } catch (error) {
      throw toError(error);
    }

    async function* chunks(): AsyncGenerator<string> {
      try {
        let current = first;
        let stream = responses;
        for (let round = 0; ; round++) {
          // Guarda todas as partes da rodada (texto, chamadas e assinaturas de raciocínio),
          // porque o modelo precisa recebê-las de volta junto com o resultado das ferramentas.
          const parts: Part[] = [];
          const calls: FunctionCall[] = [];
          while (!current.done) {
            for (const part of current.value.candidates?.[0]?.content?.parts ?? []) {
              parts.push(part);
              if (part.functionCall) calls.push(part.functionCall);
              else if (part.text && !part.thought) yield part.text;
            }
            current = await within(stream.next(), IDLE_TIMEOUT_MS);
          }

          if (calls.length === 0 || !runTool) return;
          if (round >= MAX_TOOL_ROUNDS) {
            throw new LLMError(`Gemini (${model}) excedeu ${MAX_TOOL_ROUNDS} rodadas de ferramenta.`, "gemini");
          }

          const results: Part[] = [];
          const finals = new Set<string>();
          let allFinal = true;
          for (const call of calls) {
            const name = call.name ?? "";
            const response = await runTool(name, (call.args ?? {}) as Record<string, unknown>);
            const final = response[FINAL_REPLY];
            if (typeof final === "string") finals.add(final);
            else allFinal = false;
            results.push({ functionResponse: { id: call.id, name, response } });
          }
          if (allFinal && finals.size > 0) {
            yield [...finals].join("\n\n");
            return;
          }
          contents.push({ role: "model", parts }, { role: "user", parts: results });
          for (let attempt = 0; ; attempt++) {
            try {
              const open = async () => {
                const next = await client.models.generateContentStream({ model, contents, config });
                return { next, first: await next.next() };
              };
              const result = await within(open(), FIRST_CHUNK_TIMEOUT_MS + attempt * 4_000);
              stream = result.next;
              current = result.first;
              break;
            } catch (error) {
              const delay = TOOL_ROUND_RETRY_DELAYS_MS[attempt];
              const retryable =
                error instanceof TimeoutError ||
                (error instanceof ApiError && (error.status === 429 || error.status >= 500));
              if (!retryable || delay === undefined || signal?.aborted) throw error;
              console.warn(`[gemini] ${model} falhou na rodada de ferramenta; nova tentativa em ${delay / 1000} s`);
              await wait(delay, signal);
            }
          }
        }
      } catch (error) {
        throw toError(error);
      }
    }

    return { provider: this.name, model, chunks: chunks() };
  }

  private toLLMError(model: string, error: unknown, signal?: AbortSignal): LLMError {
    if (error instanceof LLMError) return error;
    if (signal?.aborted) {
      return new LLMError(`Chamada ao Gemini (${model}) cancelada pelo navegador.`, this.name);
    }
    if (error instanceof ApiError) {
      // A mensagem da API traz o JSON inteiro do erro; o log guarda só o começo.
      return new LLMError(
        `Gemini (${model}) respondeu com status ${error.status}: ${error.message.slice(0, 160)}`,
        this.name,
        error.status,
        error.status === 429 || error.status >= 500,
      );
    }
    return new LLMError(
      `Falha ao chamar o Gemini (${model}): ${error instanceof Error ? error.message : String(error)}`,
      this.name,
      undefined,
      true,
    );
  }
}
