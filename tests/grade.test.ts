import { describe, expect, it } from "vitest";
import { splitLinks } from "@/lib/chat-format";
import { baseSemConflito, textoDaGrade, turnoDoCurso } from "@/lib/server/universidade-ficticia/grade";
import { createDocumentToolRunner } from "@/lib/server/documentos";
import { FINAL_REPLY } from "@/lib/server/llm/provider";
import { getKnowledgeBase } from "@/lib/server/knowledge-base";
import { COURSES_BY_CAMPUS } from "@/lib/academic-context";

describe("grade simulada", () => {
  const texto = textoDaGrade();

  it("é rotulada como dado de teste e cobre todos os cursos presenciais", () => {
    expect(texto).toContain("Grade simulada (dados de teste)");
    for (const [campus, cursos] of Object.entries(COURSES_BY_CAMPUS)) {
      if (campus !== "EAD") for (const curso of cursos) expect(texto).toContain(curso);
    }
  });

  it("Computação é noturna, Direito é diurno e Medicina é integral", () => {
    expect(turnoDoCurso("Ciência da Computação")).toBe("noturno");
    expect(turnoDoCurso("Direito")).toBe("diurno");
    expect(turnoDoCurso("Medicina")).toBe("integral");
  });
});

describe("grade e base oficial sem conflito", () => {
  it("tira o horário e o início das aulas oficiais e mantém o resto", async () => {
    const { text } = await getKnowledgeBase(true);
    const limpa = baseSemConflito(text);
    expect(limpa).not.toContain("TEMA: horario-ciencia-da-computacao");
    expect(limpa).not.toMatch(/início do 2º semestre letivo e|início do semestre letivo 2026\/2|início das aulas em 17\/08\/2026/);
    expect(limpa).toContain("23 início do 1º semestre letivo");
    expect(limpa).toContain("07 Independência do Brasil");
    expect(limpa).toContain("14 e 15 exame final");
    expect(limpa).toContain("inscrições de 22/05/2026 a 03/09/2026");
    expect(limpa.length).toBeGreaterThan(text.length * 0.85);
  });
});

describe("links nas respostas", () => {
  it("transforma o Portal do Aluno e endereços em links, sem a pontuação", () => {
    const partes = splitLinks("Acesse o Portal do Aluno (https://aluno.unifenas.br/).");
    expect(partes.filter((p) => p.href).map((p) => p.href)).toEqual(["https://aluno.unifenas.br", "https://aluno.unifenas.br/"]);
    expect(partes.map((p) => p.text).join("")).toBe("Acesse o Portal do Aluno (https://aluno.unifenas.br/).");
    expect(splitLinks("javascript:alert(1)").every((p) => !p.href)).toBe(true);
  });
});

describe("resposta direta do servidor", () => {
  const run = (usuarioId: string, consulta: string) =>
    createDocumentToolRunner({ usuarioId, segredo: "segredo-de-teste-com-16", validadeSegundos: 300, onDelivered: () => {} }).run(
      "buscar_documentos",
      { consulta },
    );

  it("responde sem o modelo com um ou vários documentos, e deixa o modelo explicar quando não há", async () => {
    expect((await run("usr-a02", "estágio"))[FINAL_REPLY]).toContain("Aqui está");
    expect((await run("usr-a02", "declaração de matrícula"))[FINAL_REPLY]).toContain("Qual deles");
    expect((await run("usr-a04", ""))[FINAL_REPLY]).toBeUndefined();
  });
});
