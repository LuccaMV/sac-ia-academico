export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

// Campo do resultado de uma ferramenta com a resposta pronta para o usuário. Se todas as ferramentas
// da rodada o trouxerem, o provedor usa esse texto e não chama o modelo de novo.
export const FINAL_REPLY = "resposta_final";

// Ferramenta que o modelo pode pedir para o servidor executar (chamada de função).
export type ToolDeclaration = {
  name: string;
  description: string;
  // Esquema JSON dos argumentos.
  parameters: Record<string, unknown>;
};

export type LLMRequest = {
  systemPrompt: string;
  history: ChatTurn[];
  message: string;
  temperature: number;
  // Cancela a chamada quando o navegador desiste da resposta.
  signal?: AbortSignal;
  // Ferramentas oferecidas ao modelo e quem as executa no servidor.
  tools?: ToolDeclaration[];
  runTool?: (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

// Resposta em trechos. O modelo que respondeu já está definido quando o primeiro trecho chega.
export type LLMStream = {
  provider: string;
  model: string;
  chunks: AsyncIterable<string>;
};

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  stream(request: LLMRequest): Promise<LLMStream>;
}

export class LLMError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status?: number,
    // Indica se vale tentar outro modelo ou provedor (limite de uso ou instabilidade).
    readonly retryable = false,
  ) {
    super(message);
    this.name = "LLMError";
  }
}
