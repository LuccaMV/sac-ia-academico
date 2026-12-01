import { CAMPUS_OPTIONS, COURSES_BY_CAMPUS } from "@/lib/academic-context";
import { chaveCurso, DIAS, nomeDoPeriodo, TURNOS, type GradePainel, type PeriodoPainel, type Turno } from "@/lib/painel-tipos";
import { turnoDoCurso } from "@/lib/turnos";
import { gradeAtual } from "../painel";

// Grade e início das aulas simulados, para a demonstração com usuários fictícios (DEC-021).
// Só entram no prompt de quem entrou com matrícula. Ficam fora de knowledge-base/, que só aceita
// informação de fontes oficiais, e a resposta cita o título abaixo como fonte.

export const TITULO_GRADE = "Grade simulada (dados de teste)";

export { turnoDoCurso };

export const HORARIO_DO_TURNO: Record<Turno, string> = {
  integral: "das 7h30 às 17h30",
  noturno: "das 19h às 21h45",
  diurno: "das 7h30 às 11h",
};

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function cursosPorTurno(grade: PeriodoPainel): string {
  return CAMPUS_OPTIONS.map((campus) => {
    if (campus === "EAD") return "- EAD (a distância): sem turno fixo.";
    const grupos = TURNOS.map((turno) => {
      const cursos = COURSES_BY_CAMPUS[campus].filter(
        (curso) => (grade.cursos[chaveCurso(campus, curso)]?.turno ?? turnoDoCurso(curso)) === turno,
      );
      return cursos.length ? `${turno} (${cursos.join(", ")})` : "";
    }).filter(Boolean);
    return `- ${campus}: ${grupos.join("; ")}.`;
  }).join("\n");
}

function horarios(grade: PeriodoPainel): string {
  return Object.entries(grade.cursos)
    .filter(([, curso]) => curso.aulas.length > 0)
    .map(([chave, { turno, aulas }]) => {
      const [campus, curso] = chave.split("|");
      const linhas = DIAS.flatMap((dia) =>
        aulas
          .filter((aula) => aula.dia === dia)
          .map((aula) => `- ${dia}, ${aula.horario}: ${aula.disciplina}, ${aula.professor || "professor não informado"}.`),
      );
      return `### ${curso}, câmpus ${campus} (${turno})\n${linhas.join("\n")}`;
    })
    .join("\n\n");
}

function textoDoPeriodo(chave: string, periodo: PeriodoPainel, atual: string): string {
  return `## ${nomeDoPeriodo(chave)} (${chave})${chave === atual ? ", semestre atual" : ""}
Início das aulas:
- Todos os cursos, exceto Medicina: ${dataBr(periodo.inicio.geral)}.
- Medicina, em Alfenas e em Belo Horizonte: ${dataBr(periodo.inicio.medicina)}.

Turno dos cursos em cada câmpus:
${cursosPorTurno(periodo)}

${horarios(periodo)}`;
}

export function textoDaGrade(grade: GradePainel = gradeAtual()): string {
  const periodos = Object.entries(grade.periodos)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([chave, periodo]) => textoDoPeriodo(chave, periodo, grade.atual))
    .join("\n\n");
  return `<<<TEMA: grade-simulada | ${TITULO_GRADE} | fonte: dados de teste do SAC IA Acadêmico>>>
Dados de teste. Para o usuário que entrou com matrícula, use este tema para turno, horário de aulas,
disciplinas, professores e início das aulas dos semestres abaixo, mesmo que outro tema traga dado
diferente. Se a pergunta não disser o semestre, responda sobre o semestre atual, que é o
${nomeDoPeriodo(grade.atual)}. Estes dados podem mudar durante a conversa: use sempre os valores daqui,
mesmo que uma resposta anterior sua diga outra coisa. Cite os professores só como aparecem aqui, sem
completar o sobrenome, e cite a fonte como "${TITULO_GRADE}".

Horário de cada turno, de segunda a sexta:
- Diurno: ${HORARIO_DO_TURNO.diurno}.
- Noturno: ${HORARIO_DO_TURNO.noturno}.
- Integral: ${HORARIO_DO_TURNO.integral}.

${periodos}

As disciplinas dos demais cursos não foram cadastradas: informe só o turno e o horário.`;
}

// Tira da base os trechos que a grade simulada substitui, para o modelo não responder com duas versões:
// o quadro de horários oficial e o início das aulas dos semestres cadastrados. O resto fica intacto.
export function baseSemConflito(base: string, grade: GradePainel = gradeAtual()): string {
  let texto = base
    .replace(/<<<TEMA: horario-ciencia-da-computacao[\s\S]*?<<<FIM DO TEMA: horario-ciencia-da-computacao>>>\s*/, "")
    .replace(/## Início do 2º semestre letivo de 2026, por tipo de curso\n(?:- .*\n)+/, "");
  for (const semestre of ["1", "2"]) {
    if (!grade.periodos[`2026/${semestre}`]) continue;
    const inicio = new RegExp(
      `\\s*(?:\\d{1,2}(?:/\\d{2})?:?\\s)?início do (?:${semestre}º semestre(?: letivo)?|semestre letivo 2026/${semestre})[^;.\\n]*[;.]?`,
      "g",
    );
    texto = texto.replace(inicio, "");
    if (semestre === "2") texto = texto.replace(/,? ?(?:início das aulas em|aulas a partir de) 17\/08\/2026/g, "");
  }
  return texto;
}
