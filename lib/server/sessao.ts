import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Sessão simulada (DEC-004): o identificador do usuário fictício fica num cookie
// assinado com HMAC, lido só no servidor. O modelo nunca recebe esse valor (DEC-005).

export const COOKIE_SESSAO = "sac_sessao";
// Duração do cookie da sessão simulada: 8 horas.
const DURACAO_SEGUNDOS = 8 * 60 * 60;

function assinar(valor: string, segredo: string): string {
  return createHmac("sha256", segredo).update(valor).digest("base64url");
}

export function criarValorSessao(usuarioId: string, segredo: string): string {
  return `${usuarioId}.${assinar(usuarioId, segredo)}`;
}

// Devolve o identificador do usuário se a assinatura conferir; qualquer outra coisa vira sessão vazia.
export function lerValorSessao(valor: string | undefined, segredo: string): string | null {
  if (!valor) return null;
  const separador = valor.lastIndexOf(".");
  if (separador <= 0) return null;
  const usuarioId = valor.slice(0, separador);
  const esperado = Buffer.from(assinar(usuarioId, segredo));
  const recebido = Buffer.from(valor.slice(separador + 1));
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  return usuarioId;
}

export function lerCookie(cabecalho: string | null, nome: string): string | undefined {
  if (!cabecalho) return undefined;
  for (const parte of cabecalho.split(";")) {
    const [chave, ...resto] = parte.trim().split("=");
    if (chave === nome) return decodeURIComponent(resto.join("="));
  }
  return undefined;
}

export function cookieSessao(valor: string, seguro: boolean): string {
  return `${COOKIE_SESSAO}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DURACAO_SEGUNDOS}${seguro ? "; Secure" : ""}`;
}

export function cookieSessaoExpirado(): string {
  return `${COOKIE_SESSAO}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

// Identificador pseudonimizado para o log: hash com salt, nunca o valor em claro.
export function hashUsuario(usuarioId: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${usuarioId}`).digest("hex").slice(0, 32);
}
