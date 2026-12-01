import type { Turno } from "./painel-tipos";

// Turno inicial de cada curso na grade simulada, usado no servidor e no painel.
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

export function turnoDoCurso(curso: string): Turno {
  if (curso === "Medicina") return "integral";
  return NOTURNOS.has(curso) ? "noturno" : "diurno";
}
