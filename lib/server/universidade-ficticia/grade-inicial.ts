import { DIAS, type Aula, type GradePainel } from "@/lib/painel-tipos";

// Valores iniciais da grade simulada (DEC-021). O painel da demonstração parte deles.

function semana(horario: string, aulas: [string, string][]): Aula[] {
  return aulas.map(([disciplina, professor], index) => ({ dia: DIAS[index], horario, disciplina, professor }));
}

export const GRADE_INICIAL: GradePainel = {
  atual: "2026/2",
  periodos: {
    "2026/2": {
  inicio: { geral: "2026-08-17", medicina: "2026-08-10" },
  cursos: {
    "Alfenas|Ciência da Computação": {
      turno: "noturno",
      aulas: semana("19h às 21h45", [
        ["Tópicos em Tecnologia", "Profª. Jaqueline"],
        ["Computação Gráfica", "Prof. Celso"],
        ["Compiladores", "Prof. Marcos"],
        ["Redes de Computadores", "Profª. Camila"],
        ["Inteligência Artificial", "Profª. Flávia"],
      ]),
    },
    "Varginha|Direito": {
      turno: "diurno",
      aulas: semana("7h30 às 11h", [
        ["Direito Constitucional", ""],
        ["Direito Civil", ""],
        ["Direito Penal", ""],
        ["Direito Processual Civil", ""],
        ["Direito do Trabalho", ""],
      ]),
    },
  },
    },
  },
};
