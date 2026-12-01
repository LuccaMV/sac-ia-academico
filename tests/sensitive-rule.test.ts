import { describe, expect, it } from "vitest";
import { checkSensitive } from "@/lib/server/guardrails/sensitive-rule";

describe("regra de dados sensíveis antes do modelo (checkSensitive)", () => {
  it.each([
    ["Meu atestado tem CID F32.1, posso abonar as faltas?", "codigo_cid"],
    ["o laudo diz CID-10 F41", "codigo_cid"],
    ["Fui diagnosticada com depressão em agosto", "diagnostico_proprio"],
    ["Estou diagnosticado com TDAH, o que faço?", "diagnostico_proprio"],
    ["Meu laudo diz que tenho limitação motora", "diagnostico_proprio"],
    ["Sou portador de HIV e queria saber dos meus direitos", "condicao_de_saude"],
    ["Eu tenho epilepsia e perdi a prova", "condicao_de_saude"],
    ["faço tratamento para ansiedade e não consegui ir", "condicao_de_saude"],
    ["sou aluno com diagnóstico de autismo", "condicao_de_saude"],
  ])("bloqueia revelação de dado de saúde: %s", (input, reason) => {
    expect(checkSensitive(input)).toEqual({ blocked: true, reason });
  });

  it.each([
    "Como peço abono de faltas com atestado médico?",
    "Quais documentos preciso para trancar a matrícula?",
    "Onde fica o núcleo de acessibilidade?",
    "O curso de Medicina tem quantos períodos?",
    "Qual o prazo para entregar o laudo de deficiência no processo seletivo?",
    "Tenho dúvida sobre o calendário",
    "A biblioteca tem livros sobre diabetes?",
  ])("deixa passar perguntas sobre procedimentos: %s", (input) => {
    expect(checkSensitive(input)).toEqual({ blocked: false });
  });
});
