import { describe, expect, it } from "vitest";
import { getKnowledgeBase } from "@/lib/server/knowledge-base";
import { buildSystemPrompt } from "@/lib/server/prompt";

describe("base de conhecimento", () => {
  it("lê os 12 temas com cabeçalho válido quando os rascunhos são liberados", async () => {
    const kb = await getKnowledgeBase(true);
    expect(kb.files).toHaveLength(12);
    for (const file of kb.files) {
      expect(kb.text).toContain(`<<<TEMA: ${file.tema} | ${file.titulo} |`);
      expect(kb.text).toContain(`<<<FIM DO TEMA: ${file.tema}>>>`);
    }
  });

  it("não envia comentários de curadoria ao modelo", async () => {
    const kb = await getKnowledgeBase(true);
    expect(kb.text).not.toContain("<!--");
  });

  it("versão da base é um resumo SHA-256 estável de 12 caracteres", async () => {
    const a = await getKnowledgeBase(true);
    const b = await getKnowledgeBase(true);
    expect(a.version).toMatch(/^[0-9a-f]{12}$/);
    expect(a.version).toBe(b.version);
  });

  it("sem liberar rascunhos, só entram temas aprovados", async () => {
    const kb = await getKnowledgeBase(false);
    expect(kb.files.every((file) => file.status === "aprovado")).toBe(true);
  });
});

describe("montagem do prompt de sistema", () => {
  it("preenche todos os marcadores e preserva cifrões da base", async () => {
    const prompt = await buildSystemPrompt({
      knowledgeBase: "Mensalidade de R$ 1.000,00 e $& literal",
      profile: "aluno",
      session: "usuário fictício selecionado",
      context: "câmpus Alfenas, curso Ciência da Computação",
    });
    expect(prompt).not.toMatch(/\{(perfil|sessao|contexto|base_de_conhecimento)\}/);
    expect(prompt).toContain("R$ 1.000,00 e $& literal");
    expect(prompt).toContain("câmpus Alfenas, curso Ciência da Computação");
  });
});
