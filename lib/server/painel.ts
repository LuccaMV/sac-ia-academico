import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  chaveCurso,
  MAX_PERIODOS,
  MAX_USUARIOS,
  nomeDoPeriodo,
  PERFIL_LABEL,
  type Perfil,
  type UsuarioEntrada,
  type UsuarioPainel,
  cursoExiste,
  type AcaoPainel,
  type DocumentoEntrada,
  type DocumentoPainel,
  type EstadoPainel,
  type GradePainel,
  type MetricaPainel,
  type MudancaPainel,
} from "@/lib/painel-tipos";
import metricasDaBateria from "./metricas-bateria.json";
import { estadoDoNavegador, guardarNoNavegador, usaNavegador } from "./painel-navegador";
import { DOCUMENTOS, USUARIOS } from "./universidade-ficticia/dados";
import { GRADE_INICIAL } from "./universidade-ficticia/grade-inicial";

// Armazenamento do painel da secretaria (DEC-022). Existe só na versão de demonstração: um arquivo
// local, fora do Git, ou os cookies de cada visitante no site publicado (DEC-023). Desligado, o sistema usa os dados iniciais do código.

const MAX_HISTORICO = 200;
// Cabe menos nos cookies do site publicado.
const MAX_HISTORICO_NAVEGADOR = 20;

// No site publicado, os dados ficam em cookies assinados: sem o segredo, o painel não abre.
export function painelAtivo(): boolean {
  return process.env.PAINEL_DEMO === "true" && (!usaNavegador() || Boolean(process.env.SESSION_SECRET));
}

function pasta(): string {
  return process.env.PAINEL_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".dados");
}

const arquivo = () => path.join(/*turbopackIgnore: true*/ pasta(), "painel.json");
const arquivoMetricas = () => path.join(/*turbopackIgnore: true*/ pasta(), "metricas.jsonl");

export function estadoInicial(): EstadoPainel {
  return {
    documentos: DOCUMENTOS.map((d) => ({
      id: d.id,
      tipo: d.tipo,
      donoId: d.donoId ?? "",
      titulo: d.titulo,
      emitidoEm: d.emitidoEm,
      cargaHoraria: null,
      texto: "",
      publicado: true,
    })),
    usuarios: USUARIOS.map((u) => ({ ...u, ativo: Boolean(u.matricula) })),
    grade: structuredClone(GRADE_INICIAL),
    historico: [],
  };
}

export function lerEstado(): EstadoPainel {
  if (!painelAtivo()) return estadoInicial();
  if (usaNavegador()) return estadoDoNavegador() ?? estadoInicial();
  if (!existsSync(arquivo())) return estadoInicial();
  try {
    const salvo = JSON.parse(readFileSync(arquivo(), "utf8")) as Partial<EstadoPainel>;
    const inicial = estadoInicial();
    // Arquivo gravado por uma versão anterior do painel: o que faltar vem dos dados iniciais.
    return {
      documentos: salvo.documentos ?? inicial.documentos,
      usuarios: salvo.usuarios ?? inicial.usuarios,
      grade: salvo.grade?.periodos ? salvo.grade : inicial.grade,
      historico: salvo.historico ?? [],
    };
  } catch (error) {
    // Arquivo corrompido: guarda uma cópia e segue com os dados iniciais, para o chat não parar.
    console.error("[painel] arquivo inválido, usando os dados iniciais:", error);
    copyFileSync(arquivo(), `${arquivo()}.invalido`);
    return estadoInicial();
  }
}

// Grava em um arquivo temporário e troca, para nunca ficar pela metade.
function gravar(estado: EstadoPainel): void {
  if (usaNavegador()) return guardarNoNavegador(estado);
  mkdirSync(pasta(), { recursive: true });
  const temporario = `${arquivo()}.tmp`;
  writeFileSync(temporario, JSON.stringify(estado, null, 2), "utf8");
  renameSync(temporario, arquivo());
}

// Documentos que o chat enxerga: só os publicados.
export function documentosPublicados(): DocumentoPainel[] {
  return lerEstado().documentos.filter((documento) => documento.publicado);
}

export function usuariosAtuais(): UsuarioPainel[] {
  return lerEstado().usuarios;
}

export function gradeAtual(): GradePainel {
  return lerEstado().grade;
}

const CAMPOS: Record<keyof DocumentoEntrada, string> = {
  donoId: "usuário",
  titulo: "título",
  emitidoEm: "data",
  cargaHoraria: "carga horária",
  texto: "texto",
  publicado: "situação",
};

// Primeiro dígito da matrícula. O formato é o mesmo que a anonimização reconhece (pii-redactor.ts).
const DIGITO: Record<Perfil, string> = { aluno: "1", docente: "2", funcionario: "3" };

function novaMatricula(usuarios: UsuarioPainel[], perfil: Perfil): string {
  const prefixo = `${DIGITO[perfil]}026`;
  const usadas = usuarios.map((u) => u.matricula ?? "").filter((m) => m.startsWith(prefixo));
  const maior = Math.max(0, ...usadas.map((m) => Number(m.slice(4))));
  return `${prefixo}${String(maior + 1).padStart(3, "0")}`;
}

function mudancasDoUsuario(atual: UsuarioPainel, novo: UsuarioEntrada): string[] {
  const linhas: [string, string, string][] = [
    ["nome", atual.nome, novo.nome],
    ["câmpus", atual.campus, novo.campus],
    ["curso", atual.curso ?? "", novo.perfil === "aluno" ? novo.curso : ""],
    ["acesso", atual.ativo ? "com acesso" : "sem acesso", novo.ativo ? "com acesso" : "sem acesso"],
  ];
  return linhas.filter(([, a, b]) => a !== b).map(([campo, a, b]) => `${campo}: ${a || "vazio"} para ${b || "vazio"}`);
}

function mostrar(campo: keyof DocumentoEntrada, valor: unknown, usuarios: UsuarioPainel[] = []): string {
  if (campo === "donoId") return usuarios.find((u) => u.id === valor)?.nome ?? "sem usuário";
  if (campo === "publicado") return valor ? "publicado" : "rascunho";
  if (campo === "cargaHoraria") return valor === null ? "vazia" : `${valor} horas`;
  if (campo === "emitidoEm") return String(valor).split("-").reverse().join("/");
  return valor ? `"${String(valor).slice(0, 80)}"` : "vazio";
}

function tipoDoTitulo(titulo: string): string {
  return titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "_")
    .replace(/^_|_$/g, "");
}

export type ResultadoPainel = { ok: true } | { ok: false; erro: string };

export function executar(acao: AcaoPainel, agora = new Date()): ResultadoPainel {
  const estado = lerEstado();
  const registrar = (alvo: string, resumo: string) => {
    const mudanca: MudancaPainel = { em: agora.toISOString(), alvo, resumo };
    estado.historico = [mudanca, ...estado.historico].slice(0, usaNavegador() ? MAX_HISTORICO_NAVEGADOR : MAX_HISTORICO);
  };

  if (acao.acao === "restaurar") {
    if (!usaNavegador() && existsSync(arquivo())) copyFileSync(arquivo(), `${arquivo()}.anterior`);
    gravar(estadoInicial());
    return { ok: true };
  }

  if (acao.acao === "criar_documento" || acao.acao === "editar_documento") {
    if (!estado.usuarios.some((u) => u.id === acao.documento.donoId)) return { ok: false, erro: "Usuário não encontrado." };

    if (acao.acao === "criar_documento") {
      const maior = Math.max(9000, ...estado.documentos.map((d) => Number(d.id.slice(4))));
      estado.documentos.push({ ...acao.documento, id: `doc-${maior + 1}`, tipo: tipoDoTitulo(acao.documento.titulo) });
      registrar(acao.documento.titulo, `Criado para ${mostrar("donoId", acao.documento.donoId, estado.usuarios)}`);
    } else {
      const atual = estado.documentos.find((d) => d.id === acao.id);
      if (!atual) return { ok: false, erro: "Documento não encontrado." };
      const mudancas = (Object.keys(CAMPOS) as (keyof DocumentoEntrada)[])
        .filter((campo) => atual[campo] !== acao.documento[campo])
        .map((campo) => `${CAMPOS[campo]}: ${mostrar(campo, atual[campo], estado.usuarios)} para ${mostrar(campo, acao.documento[campo], estado.usuarios)}`);
      if (mudancas.length === 0) return { ok: true };
      if (atual.titulo !== acao.documento.titulo) atual.tipo = tipoDoTitulo(acao.documento.titulo);
      Object.assign(atual, acao.documento);
      registrar(atual.titulo, mudancas.join("; "));
    }
  } else if (acao.acao === "criar_usuario") {
    if (estado.usuarios.length >= MAX_USUARIOS) return { ok: false, erro: `O limite é de ${MAX_USUARIOS} usuários.` };
    const { nome, perfil, campus, curso, ativo } = acao.usuario;
    const maior = Math.max(0, ...estado.usuarios.map((u) => Number(u.id.match(/^usr-n(\d+)$/)?.[1] ?? 0)));
    const matricula = ativo ? novaMatricula(estado.usuarios, perfil) : undefined;
    estado.usuarios.push({
      id: `usr-n${maior + 1}`,
      nome,
      perfil,
      campus,
      ...(perfil === "aluno" ? { curso } : {}),
      ...(matricula ? { matricula } : {}),
      ativo,
    });
    registrar(nome, `Usuário criado: ${PERFIL_LABEL[perfil]}${matricula ? `, matrícula ${matricula}` : ", sem acesso"}`);
  } else if (acao.acao === "editar_usuario") {
    const atual = estado.usuarios.find((u) => u.id === acao.id);
    if (!atual) return { ok: false, erro: "Usuário não encontrado." };
    if (atual.perfil !== acao.usuario.perfil) return { ok: false, erro: "O perfil não pode mudar, porque define a matrícula." };
    const mudancas = mudancasDoUsuario(atual, acao.usuario);
    if (mudancas.length === 0) return { ok: true };
    atual.nome = acao.usuario.nome;
    atual.campus = acao.usuario.campus;
    if (atual.perfil === "aluno") atual.curso = acao.usuario.curso;
    atual.ativo = acao.usuario.ativo;
    if (atual.ativo && !atual.matricula) {
      atual.matricula = novaMatricula(estado.usuarios, atual.perfil);
      mudancas.push(`matrícula criada: ${atual.matricula}`);
    }
    registrar(atual.nome, mudancas.join("; "));
  } else if (acao.acao === "criar_periodo") {
    const { periodos } = estado.grade;
    if (periodos[acao.periodo]) return { ok: false, erro: "Esse semestre já existe." };
    if (Object.keys(periodos).length >= MAX_PERIODOS) return { ok: false, erro: `O limite é de ${MAX_PERIODOS} semestres.` };
    const origem = periodos[acao.copiarDe];
    if (!origem) return { ok: false, erro: "Semestre de origem não encontrado." };
    periodos[acao.periodo] = { inicio: { geral: acao.geral, medicina: acao.medicina }, cursos: structuredClone(origem.cursos) };
    registrar(nomeDoPeriodo(acao.periodo), `Semestre criado com os horários do ${nomeDoPeriodo(acao.copiarDe)}`);
  } else if (acao.acao === "definir_atual") {
    if (!estado.grade.periodos[acao.periodo]) return { ok: false, erro: "Semestre não encontrado." };
    if (estado.grade.atual === acao.periodo) return { ok: true };
    registrar("Semestre atual", `${nomeDoPeriodo(estado.grade.atual)} para ${nomeDoPeriodo(acao.periodo)}`);
    estado.grade.atual = acao.periodo;
  } else {
    const periodo = estado.grade.periodos[acao.periodo];
    if (!periodo) return { ok: false, erro: "Semestre não encontrado." };
    if (acao.acao === "salvar_inicio") {
      const { geral, medicina } = periodo.inicio;
      if (geral === acao.geral && medicina === acao.medicina) return { ok: true };
      periodo.inicio = { geral: acao.geral, medicina: acao.medicina };
      registrar(
        `Início das aulas, ${nomeDoPeriodo(acao.periodo)}`,
        `demais cursos: ${mostrar("emitidoEm", geral)} para ${mostrar("emitidoEm", acao.geral)}; Medicina: ${mostrar("emitidoEm", medicina)} para ${mostrar("emitidoEm", acao.medicina)}`,
      );
    } else {
      if (!cursoExiste(acao.campus, acao.curso)) return { ok: false, erro: "Curso não oferecido nesse câmpus." };
      periodo.cursos[chaveCurso(acao.campus, acao.curso)] = { turno: acao.turno, aulas: acao.aulas };
      registrar(
        `${acao.curso}, ${acao.campus}, ${nomeDoPeriodo(acao.periodo)}`,
        `Horário salvo: turno ${acao.turno}, ${acao.aulas.length} aula(s)`,
      );
    }
  }

  gravar(estado);
  return { ok: true };
}

// Métricas do painel: só números e rótulos, sem o texto das mensagens nem o identificador da pessoa.
export function registrarMetrica(metrica: Omit<MetricaPainel, "em">): void {
  if (!painelAtivo() || usaNavegador()) return;
  try {
    mkdirSync(pasta(), { recursive: true });
    appendFileSync(arquivoMetricas(), `${JSON.stringify({ em: new Date().toISOString(), ...metrica })}\n`, "utf8");
  } catch (error) {
    console.error("[painel] falha ao gravar a métrica:", error);
  }
}

export function lerMetricas(): MetricaPainel[] {
  if (!painelAtivo()) return [];
  // No site publicado: a bateria de cenários. As perguntas do visitante ficam no navegador dele.
  if (usaNavegador()) return metricasDaBateria;
  if (!existsSync(arquivoMetricas())) return [];
  return readFileSync(arquivoMetricas(), "utf8")
    .split("\n")
    .filter(Boolean)
    .slice(-500)
    .flatMap((linha) => {
      try {
        return [JSON.parse(linha) as MetricaPainel];
      } catch {
        return [];
      }
    });
}
