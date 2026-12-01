import { createHmac, timingSafeEqual } from "node:crypto";
import type { DocumentoPainel } from "@/lib/painel-tipos";
import type { UsuarioPainel } from "@/lib/painel-tipos";
import { documentosPublicados, usuariosAtuais } from "../painel";

// Serviço da API simulada. Toda função que toca em documento recebe o identificador do
// usuário vindo da sessão no servidor; o modelo de linguagem nunca informa esse valor.

export type DocumentoResumo = {
  id: string;
  titulo: string;
  emitidoEm: string;
};

export type ResultadoLink =
  | { ok: true; documento: DocumentoResumo; url: string; expiraEm: string }
  // Documento de outra pessoa e documento inexistente recebem a mesma resposta.
  | { ok: false; motivo: "nao_encontrado" };

const STOPWORDS = new Set(["a", "o", "as", "os", "de", "da", "do", "das", "dos", "e", "em", "no", "na", "meu", "minha", "meus", "minhas", "um", "uma", "para", "por", "com", "quero", "preciso", "documento", "documentos", "arquivo", "arquivos", "pdf", "todos", "todas", "disponivel", "disponiveis", "emitidos"]);

// Palavras que o usuário usa para o mesmo tipo de documento.
const SINONIMOS: Record<string, string> = {
  atestado: "declaracao",
  declaracoes: "declaracao",
  certificados: "certificado",
  comprovantes: "comprovante",
};

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function termos(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9/]+/)
    .filter((termo) => termo && !STOPWORDS.has(termo))
    .map((termo) => SINONIMOS[termo] ?? termo);
}

function resumo(documento: DocumentoPainel): DocumentoResumo {
  return { id: documento.id, titulo: documento.titulo, emitidoEm: documento.emitidoEm };
}

export function listarUsuarios(): readonly UsuarioPainel[] {
  return usuariosAtuais();
}

// Quem perde o acesso no painel sai do chat na mensagem seguinte. Usuário sem matrícula só existe
// para a bateria de cenários, que assina o próprio cookie.
export function buscarUsuario(id: string): UsuarioPainel | undefined {
  return usuariosAtuais().find((usuario) => usuario.id === id && (usuario.ativo || !usuario.matricula));
}

export function buscarPorMatricula(matricula: string): UsuarioPainel | undefined {
  const procurada = matricula.trim();
  if (!procurada) return undefined;
  return usuariosAtuais().find((usuario) => usuario.ativo && usuario.matricula === procurada);
}

// Devolve os documentos do usuário da sessão que mais combinam com a consulta.
// Sem consulta, devolve todos os documentos do usuário.
export function buscarDocumentos(usuarioId: string, consulta = ""): DocumentoResumo[] {
  const proprios = documentosPublicados().filter((documento) => documento.donoId === usuarioId);
  const procurados = termos(consulta);
  if (procurados.length === 0) return proprios.map(resumo);

  const pontuados = proprios.map((documento) => {
    const doDocumento = new Set([...termos(documento.titulo), ...termos(documento.tipo.replace(/_/g, " "))]);
    const pontos = procurados.filter((termo) => doDocumento.has(termo)).length;
    return { documento, pontos };
  });

  const melhor = Math.max(0, ...pontuados.map((item) => item.pontos));
  if (melhor === 0) return [];
  return pontuados.filter((item) => item.pontos === melhor).map((item) => resumo(item.documento));
}

function assinatura(documentoId: string, expira: number, segredo: string): string {
  return createHmac("sha256", segredo).update(`${documentoId}.${expira}`).digest("base64url");
}

// Todos os termos pedidos aparecem no documento. Evita entregar sozinho um documento que só
// combina em parte (por exemplo, "declaração de imposto" com "Declaração de vínculo").
export function combinaPorInteiro(documentoId: string, consulta: string): boolean {
  const documento = documentosPublicados().find((item) => item.id === documentoId);
  if (!documento) return false;
  const doDocumento = new Set([...termos(documento.titulo), ...termos(documento.tipo.replace(/_/g, " "))]);
  return termos(consulta).every((termo) => doDocumento.has(termo));
}

// Confere a posse e gera um link assinado de curta duração para o arquivo.
export function gerarLink(params: {
  usuarioId: string;
  documentoId: string;
  segredo: string;
  validadeSegundos: number;
  agora?: number;
  baseUrl?: string;
}): ResultadoLink {
  const { usuarioId, documentoId, segredo, validadeSegundos, agora = Date.now(), baseUrl = "" } = params;
  const documento = documentosPublicados().find((item) => item.id === documentoId);
  if (!documento || documento.donoId !== usuarioId) return { ok: false, motivo: "nao_encontrado" };

  const expira = Math.floor(agora / 1000) + validadeSegundos;
  const sig = assinatura(documento.id, expira, segredo);
  return {
    ok: true,
    documento: resumo(documento),
    url: `${baseUrl}/api/universidade-ficticia/arquivos/${documento.id}?exp=${expira}&sig=${sig}`,
    expiraEm: new Date(expira * 1000).toISOString(),
  };
}

export type VerificacaoLink = { ok: true; documento: DocumentoPainel } | { ok: false; motivo: "invalido" | "expirado" };

export function verificarLink(params: {
  documentoId: string;
  exp: string | null;
  sig: string | null;
  segredo: string;
  agora?: number;
}): VerificacaoLink {
  const { documentoId, exp, sig, segredo, agora = Date.now() } = params;
  const expira = Number(exp);
  const documento = documentosPublicados().find((item) => item.id === documentoId);
  if (!documento || !sig || !Number.isInteger(expira)) return { ok: false, motivo: "invalido" };

  const esperado = Buffer.from(assinatura(documentoId, expira, segredo));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) {
    return { ok: false, motivo: "invalido" };
  }
  if (Math.floor(agora / 1000) > expira) return { ok: false, motivo: "expirado" };
  return { ok: true, documento };
}
