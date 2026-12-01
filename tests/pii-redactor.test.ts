import { describe, expect, it } from "vitest";
import { redactPII } from "@/lib/server/guardrails/pii-redactor";

describe("anonimização de dados pessoais (redactPII)", () => {
  it.each([
    ["Meu CPF é 123.456.789-09", "Meu CPF é [CPF]"],
    ["cpf 12345678909 por favor", "cpf [CPF] por favor"],
    ["CPF 123456789-09", "CPF [CPF]"],
  ])("mascara CPF com e sem pontuação: %s", (input, expected) => {
    expect(redactPII(input)).toEqual({ text: expected, redacted: true });
  });

  it.each([
    ["escreva para fulano.tal+teste@exemplo.com.br", "escreva para [EMAIL]"],
    ["meu email: ana_b@universidade-ficticia.edu", "meu email: [EMAIL]"],
  ])("mascara e-mail: %s", (input, expected) => {
    expect(redactPII(input).text).toBe(expected);
  });

  it.each([
    ["ligue (35) 99876-5432", "ligue [TELEFONE]"],
    ["fone (35)3299-1234", "fone [TELEFONE]"],
    ["35 3299-1234 é o número", "[TELEFONE] é o número"],
    ["celular 99876-5432", "celular [TELEFONE]"],
    ["celular 998765432", "celular [TELEFONE]"],
  ])("mascara telefone com DDD ou celular: %s", (input, expected) => {
    expect(redactPII(input).text).toBe(expected);
  });

  it("mascara vários dados na mesma mensagem", () => {
    const result = redactPII("Sou 123.456.789-09, email a@b.com, tel (35) 99876-5432");
    expect(result.text).toBe("Sou [CPF], email [EMAIL], tel [TELEFONE]");
    expect(result.redacted).toBe(true);
  });

  it.each([
    "Qual o calendário de 2025-2026?",
    "O semestre 2026/2 começa quando?",
    "A matéria tem 80 horas e 4 créditos",
    "Qual o horário da biblioteca do câmpus Alfenas?",
    "Resolução 2026-0115 do Conselho",
  ])("preserva textos sem dado pessoal: %s", (input) => {
    expect(redactPII(input)).toEqual({ text: input, redacted: false });
  });
});
