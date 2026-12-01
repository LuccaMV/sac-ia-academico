import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import type { EstadoPainel } from "@/lib/painel-tipos";
import { lerCookie } from "./sessao";

// Dados do painel no site publicado (DEC-023). Cada visitante tem a própria cópia, guardada em
// cookies HttpOnly assinados pelo servidor: ninguém altera o que os outros veem, e o navegador
// não consegue forjar usuários ou documentos.

const PREFIXO = "sac_painel_";
const PARTES = 3;
const TAMANHO_PARTE = 3500;
// Limita o que entra no prompt do chat, já que textos repetidos comprimem muito.
const MAX_JSON = 40_000;
const DURACAO_SEGUNDOS = 7 * 24 * 60 * 60;

export class LimiteDoNavegador extends Error {}

type Contexto = { estado: EstadoPainel | null; novo: EstadoPainel | null };

const contexto = new AsyncLocalStorage<Contexto>();

// Na Vercel o disco não guarda alterações.
export function usaNavegador(): boolean {
  return Boolean(process.env.VERCEL);
}

// Contexto próprio para o painel não ser confundido com a assinatura da sessão ou dos links.
function assinar(corpo: string, segredo: string): string {
  return createHmac("sha256", segredo).update(`painel:${corpo}`).digest("base64url");
}

function codificar(estado: EstadoPainel, segredo: string): string {
  const json = JSON.stringify(estado);
  const corpo = deflateRawSync(json, { level: 9 }).toString("base64url");
  const valor = `${corpo}.${assinar(corpo, segredo)}`;
  if (json.length > MAX_JSON || valor.length > PARTES * TAMANHO_PARTE) {
    throw new LimiteDoNavegador("Limite de dados da demonstração atingido. Reduza os textos ou restaure os dados iniciais.");
  }
  return valor;
}

function decodificar(valor: string, segredo: string): EstadoPainel | null {
  const [corpo, assinatura = ""] = valor.split(".");
  const esperado = Buffer.from(assinar(corpo, segredo));
  const recebido = Buffer.from(assinatura);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  try {
    return JSON.parse(inflateRawSync(Buffer.from(corpo, "base64url"), { maxOutputLength: MAX_JSON * 4 }).toString("utf8"));
  } catch {
    return null;
  }
}

function lerDoPedido(request: Request): EstadoPainel | null {
  const segredo = process.env.SESSION_SECRET;
  if (!segredo) return null;
  const cabecalho = request.headers.get("cookie");
  let valor = "";
  for (let i = 0; i < PARTES; i++) valor += lerCookie(cabecalho, `${PREFIXO}${i}`) ?? "";
  return valor ? decodificar(valor, segredo) : null;
}

// Tudo o que roda dentro de "acao" enxerga os dados do painel deste visitante.
export function comPainelDoPedido<T>(request: Request, acao: () => T): T {
  if (!usaNavegador()) return acao();
  return contexto.run({ estado: lerDoPedido(request), novo: null }, acao);
}

export function estadoDoNavegador(): EstadoPainel | null {
  const atual = contexto.getStore();
  const estado = atual?.novo ?? atual?.estado;
  return estado ? structuredClone(estado) : null;
}

export function guardarNoNavegador(estado: EstadoPainel): void {
  const atual = contexto.getStore();
  const segredo = process.env.SESSION_SECRET;
  if (!atual || !segredo) throw new Error("Painel sem sessão para guardar os dados.");
  codificar(estado, segredo);
  atual.novo = estado;
}

// Cookies a enviar na resposta. Parte que sobrou de um estado maior é apagada.
export function cookiesDoPainel(): string[] {
  const atual = contexto.getStore();
  const segredo = process.env.SESSION_SECRET;
  if (!atual?.novo || !segredo) return [];
  const valor = codificar(atual.novo, segredo);
  return Array.from({ length: PARTES }, (_, i) => {
    const parte = valor.slice(i * TAMANHO_PARTE, (i + 1) * TAMANHO_PARTE);
    return `${PREFIXO}${i}=${parte}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${parte ? DURACAO_SEGUNDOS : 0}`;
  });
}
