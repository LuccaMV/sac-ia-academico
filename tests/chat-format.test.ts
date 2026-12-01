import { describe, expect, it } from "vitest";
import { hideTrailingSourceLine, splitMaskedData, splitSources } from "@/lib/chat-format";

describe("linha de fonte das respostas", () => {
  it("separa o corpo das fontes, inclusive várias separadas por ponto e vírgula", () => {
    expect(splitSources("O semestre começa em 3/8.\n\nFonte: Calendários acadêmicos 2026; Regras acadêmicas.")).toEqual({
      body: "O semestre começa em 3/8.",
      sources: ["Calendários acadêmicos 2026", "Regras acadêmicas"],
    });
  });

  it("resposta sem linha de fonte fica intacta", () => {
    expect(splitSources("Só posso ajudar com assuntos da UNIFENAS.")).toEqual({
      body: "Só posso ajudar com assuntos da UNIFENAS.",
      sources: [],
    });
  });

  it("esconde a linha de fonte enquanto ela chega no streaming", () => {
    expect(hideTrailingSourceLine("Resposta.\nFon")).toBe("Resposta.");
    expect(hideTrailingSourceLine("Resposta.\nFonte: Canais")).toBe("Resposta.");
  });

  it("marca os trechos mascarados para a interface", () => {
    expect(splitMaskedData("CPF [CPF] e tel [TELEFONE]")).toEqual([
      { kind: "text", value: "CPF " },
      { kind: "masked", value: "[CPF]" },
      { kind: "text", value: " e tel " },
      { kind: "masked", value: "[TELEFONE]" },
    ]);
  });
});
