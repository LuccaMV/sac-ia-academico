import { CAMPUS_LABELS, CAMPUS_OPTIONS, COURSES_BY_CAMPUS } from "@/lib/academic-context";

// Grade e início das aulas simulados, para a demonstração com usuários fictícios (DEC-021).
// Só entram no prompt de quem entrou com matrícula. Ficam fora de knowledge-base/, que só aceita
// informação de fontes oficiais, e a resposta cita o título abaixo como fonte.

export const TITULO_GRADE = "Grade simulada (dados de teste)";

const NOTURNOS = new Set([
  "Administração",
  "Arquitetura e Urbanismo",
  "Ciência da Computação",
  "Ciências Contábeis",
  "Educação Física",
  "Engenharia Civil",
  "Estética e Cosmética",
  "Gastronomia",
  "Psicologia",
]);

export function turnoDoCurso(curso: string): "integral" | "noturno" | "diurno" {
  if (curso === "Medicina") return "integral";
  return NOTURNOS.has(curso) ? "noturno" : "diurno";
}

export const HORARIO_DO_TURNO = {
  integral: "das 7h30 às 17h30",
  noturno: "das 19h às 21h45",
  diurno: "das 7h30 às 11h",
} as const;

function cursosPorTurno(): string {
  return CAMPUS_OPTIONS.map((campus) => {
    if (campus === "EAD") return `- ${CAMPUS_LABELS[campus]}: sem turno fixo.`;
    const grupos = (["diurno", "noturno", "integral"] as const)
      .map((turno) => {
        const cursos = COURSES_BY_CAMPUS[campus].filter((curso) => turnoDoCurso(curso) === turno);
        return cursos.length ? `${turno} (${cursos.join(", ")})` : "";
      })
      .filter(Boolean);
    return `- ${CAMPUS_LABELS[campus]}: ${grupos.join("; ")}.`;
  }).join("\n");
}

export function textoDaGrade(): string {
  return `<<<TEMA: grade-simulada | ${TITULO_GRADE} | fonte: dados de teste do SAC IA Acadêmico>>>
Dados de teste. Para o usuário que entrou com matrícula, use este tema para turno, horário de aulas,
disciplinas, professores e início das aulas do 2º semestre de 2026, mesmo que outro tema traga dado
diferente. Cite a fonte como "${TITULO_GRADE}".

## Início das aulas do 2º semestre de 2026
- Todos os cursos, exceto Medicina: 17/08/2026.
- Medicina, em Alfenas e em Belo Horizonte: 10/08/2026, uma semana antes.

## Horário de cada turno, de segunda a sexta
- Diurno: ${HORARIO_DO_TURNO.diurno}.
- Noturno: ${HORARIO_DO_TURNO.noturno}.
- Integral: ${HORARIO_DO_TURNO.integral}.

## Turno dos cursos em cada câmpus
${cursosPorTurno()}

## Ciência da Computação, câmpus Alfenas (noturno)
Aulas das 19h às 19h50, das 19h50 às 20h40 e das 20h55 às 21h45, com intervalo das 20h40 às 20h55.
- Segunda: Tópicos em Tecnologia, Profª. Jaqueline.
- Terça: Computação Gráfica, Prof. Celso.
- Quarta: Compiladores, Prof. Marcos.
- Quinta: Redes de Computadores, Profª. Camila.
- Sexta: Inteligência Artificial, Profª. Flávia.

## Direito, câmpus Varginha (diurno)
Aulas das 7h30 às 9h10 e das 9h20 às 11h, com intervalo das 9h10 às 9h20. Os professores não foram informados.
- Segunda: Direito Constitucional.
- Terça: Direito Civil.
- Quarta: Direito Penal.
- Quinta: Direito Processual Civil.
- Sexta: Direito do Trabalho.

As disciplinas dos demais cursos não foram cadastradas: informe só o turno e o horário.`;
}
