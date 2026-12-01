import { z } from "zod";
import { COURSES_BY_CAMPUS, isCampus, isCourseOffered } from "./academic-context";

// Dados do painel da secretaria (só na versão de demonstração), usados no servidor e na tela.

export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const;
export const TURNOS = ["diurno", "noturno", "integral"] as const;
export const PERFIS = ["aluno", "docente", "funcionario"] as const;
export type Turno = (typeof TURNOS)[number];
export type Perfil = (typeof PERFIS)[number];

export const PERFIL_LABEL: Record<Perfil, string> = { aluno: "Aluno", docente: "Docente", funcionario: "Funcionário" };

// Todos os semestres cadastrados vão para o chat: o limite mantém o prompt dentro da cota gratuita.
export const MAX_PERIODOS = 5;
export const MAX_USUARIOS = 60;

const data = z.iso.date("Data inválida.");
const periodo = z.string().regex(/^20\d{2}\/[12]$/, "Semestre inválido.");

export const documentoSchema = z.object({
  donoId: z.string().min(1, "Escolha o usuário."),
  titulo: z.string().trim().min(3, "Escreva o título.").max(90),
  emitidoEm: data,
  // Em horas. Sem valores em dinheiro: pagamentos estão fora do escopo.
  cargaHoraria: z.number().int().min(1, "Use um número de horas maior que zero.").max(9999).nullable(),
  texto: z.string().trim().max(600),
  publicado: z.boolean(),
});

export const usuarioSchema = z
  .object({
    nome: z.string().trim().min(3, "Escreva o nome.").max(80),
    perfil: z.enum(PERFIS),
    campus: z.string().refine(isCampus, "Escolha o câmpus."),
    curso: z.string().max(80),
    // Com acesso, a pessoa entra no chat com a matrícula.
    ativo: z.boolean(),
  })
  .refine((u) => u.perfil !== "aluno" || (isCampus(u.campus) && isCourseOffered(u.campus, u.curso)), {
    message: "Escolha um curso oferecido no câmpus.",
  });

export const aulaSchema = z.object({
  dia: z.enum(DIAS),
  horario: z.string().trim().min(1, "Preencha o horário.").max(40),
  disciplina: z.string().trim().min(1, "Preencha a disciplina.").max(80),
  professor: z.string().trim().max(80),
});

export const acaoSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("criar_documento"), documento: documentoSchema }),
  z.object({ acao: z.literal("editar_documento"), id: z.string().max(20), documento: documentoSchema }),
  z.object({ acao: z.literal("criar_usuario"), usuario: usuarioSchema }),
  z.object({ acao: z.literal("editar_usuario"), id: z.string().max(20), usuario: usuarioSchema }),
  // Copia os horários do semestre de origem, para a secretaria só ajustar.
  z.object({ acao: z.literal("criar_periodo"), periodo, copiarDe: periodo, geral: data, medicina: data }),
  z.object({ acao: z.literal("definir_atual"), periodo }),
  z.object({ acao: z.literal("salvar_inicio"), periodo, geral: data, medicina: data }),
  z.object({
    acao: z.literal("salvar_curso"),
    periodo,
    campus: z.string().max(40),
    curso: z.string(),
    turno: z.enum(TURNOS),
    aulas: z.array(aulaSchema).max(40),
  }),
  z.object({ acao: z.literal("restaurar") }),
]);

export type DocumentoEntrada = z.infer<typeof documentoSchema>;
export type UsuarioEntrada = z.infer<typeof usuarioSchema>;
export type Aula = z.infer<typeof aulaSchema>;
export type AcaoPainel = z.infer<typeof acaoSchema>;

export type DocumentoPainel = DocumentoEntrada & { id: string; tipo: string };

export type UsuarioPainel = {
  id: string;
  nome: string;
  perfil: Perfil;
  campus: string;
  curso?: string;
  matricula?: string;
  ativo: boolean;
};

export type CursoPainel = { turno: Turno; aulas: Aula[] };

export type PeriodoPainel = {
  inicio: { geral: string; medicina: string };
  // Chave "câmpus|curso". Só os cursos alterados ou com disciplinas cadastradas.
  cursos: Record<string, CursoPainel>;
};

export type GradePainel = {
  // Semestre em curso, como "2026/2". Vale quando a pergunta não diz o semestre.
  atual: string;
  periodos: Record<string, PeriodoPainel>;
};

export type MudancaPainel = { em: string; alvo: string; resumo: string };

export type MetricaPainel = {
  em: string;
  acao: string;
  perfil: string | null;
  latencyMs: number;
  modelo: string | null;
  documento: string | null;
  // Pergunta enviada pela bateria de cenários, e não por uma pessoa.
  teste?: boolean;
};

export type EstadoPainel = {
  documentos: DocumentoPainel[];
  usuarios: UsuarioPainel[];
  grade: GradePainel;
  historico: MudancaPainel[];
};

// noNavegador: site publicado, com os dados de cada visitante no próprio navegador.
export type RespostaPainel = EstadoPainel & { metricas: MetricaPainel[]; noNavegador: boolean };

export function chaveCurso(campus: string, curso: string): string {
  return `${campus}|${curso}`;
}

export function cursoExiste(campus: string, curso: string): boolean {
  return isCampus(campus) && campus !== "EAD" && COURSES_BY_CAMPUS[campus].includes(curso);
}

export function nomeDoPeriodo(valor: string): string {
  const [ano, semestre] = valor.split("/");
  return `${semestre}º semestre de ${ano}`;
}
