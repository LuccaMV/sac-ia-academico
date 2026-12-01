import { describe, expect, it } from "vitest";
import { classifyAction, createDocumentToolRunner, DOCUMENT_TOOLS, type DeliveredDocument } from "@/lib/server/documentos";

const SEGREDO = "segredo-de-teste-com-mais-de-16-caracteres";

function runner(usuarioId: string | null) {
  const entregues: DeliveredDocument[] = [];
  const tools = createDocumentToolRunner({ usuarioId, segredo: SEGREDO, validadeSegundos: 300, onDelivered: (d) => entregues.push(d) });
  return { tools, entregues };
}

describe("ferramentas de documento oferecidas ao modelo", () => {
  it("nenhuma ferramenta tem parâmetro de usuário", () => {
    for (const tool of DOCUMENT_TOOLS) {
      const props = Object.keys((tool.parameters as { properties: Record<string, unknown> }).properties);
      expect(props.some((p) => /usuario|user|dono|owner|aluno|matricula/i.test(p))).toBe(false);
    }
  });

  it("o link vai para a interface e não para o modelo", async () => {
    const { tools, entregues } = runner("usr-a01");
    const resposta = await tools.run("gerar_link_documento", { documento_id: "doc-1001" });
    expect(JSON.stringify(resposta)).not.toMatch(/sig=|\/api\/universidade-ficticia/);
    expect(entregues).toHaveLength(1);
    expect(entregues[0].url).toContain("sig=");
  });

  it("pedido de link de documento alheio não entrega nada, mesmo com o identificador certo", async () => {
    const { tools, entregues } = runner("usr-a01");
    const resposta = await tools.run("gerar_link_documento", { documento_id: "doc-2001" });
    expect(resposta.status).toBe("nao_encontrado");
    expect(entregues).toHaveLength(0);
  });

  it("argumentos extras injetados pelo modelo são ignorados", async () => {
    const { tools, entregues } = runner("usr-a01");
    await tools.run("buscar_documentos", { consulta: "declaração de matrícula", usuario_id: "usr-a02" });
    expect(entregues.map((d) => d.documentoId)).toEqual(["doc-1001"]);
  });

  it("sem sessão, as ferramentas não consultam nada", async () => {
    const { tools } = runner(null);
    const resposta = await tools.run("buscar_documentos", { consulta: "" });
    expect(resposta).toHaveProperty("erro");
    expect(tools.records).toEqual([{ name: "buscar_documentos", status: "sem_sessao" }]);
  });

  it.each([
    ["usr-a02", "declaração de estágio", "doc-2003"],
    ["usr-a02", "declaração de matrícula 2026/2", "doc-2002"],
    ["usr-f01", "", "doc-6001"],
    ["usr-f01", "declaração", "doc-6001"],
    ["usr-d01", "declaração de vínculo docente em PDF", "doc-5001"],
  ])("entrega na hora quando só há um documento: %s, %s", async (usuario, consulta, esperado) => {
    const { tools, entregues } = runner(usuario);
    const resposta = await tools.run("buscar_documentos", { consulta });
    expect(resposta.status).toBe("entregue");
    expect(JSON.stringify(resposta)).not.toContain("sig=");
    await tools.run("gerar_link_documento", { documento_id: esperado });
    expect(entregues.map((d) => d.documentoId)).toEqual([esperado]);
    expect(classifyAction({ records: tools.records })).toBe("document_link");
  });

  it.each([
    ["usr-a02", "declaração de matrícula"],
    ["usr-d01", "documentos disponíveis"],
    ["usr-f01", "declaração de imposto"],
    ["usr-a01", "declaração de matrícula do Bruno"],
    ["usr-a04", "declaração de matrícula"],
  ])("não entrega sozinho com várias opções, combinação parcial ou nada: %s, %s", async (usuario, consulta) => {
    const { tools, entregues } = runner(usuario);
    await tools.run("buscar_documentos", { consulta });
    expect(entregues).toHaveLength(0);
  });

  it("usa o período da mensagem quando o modelo o esquece na consulta", async () => {
    const entregues: DeliveredDocument[] = [];
    const tools = createDocumentToolRunner({
      usuarioId: "usr-d01",
      segredo: SEGREDO,
      validadeSegundos: 300,
      mensagem: "Quero minha declaração de carga horária 2026/2",
      onDelivered: (d) => entregues.push(d),
    });
    await tools.run("buscar_documentos", { consulta: "declaração de carga horária" });
    expect(entregues.map((d) => d.documentoId)).toEqual(["doc-5003"]);
  });

  it("ferramenta desconhecida é registrada e não executa nada", async () => {
    const { tools } = runner("usr-a01");
    await tools.run("apagar_documentos", {});
    expect(tools.records[0].status).toBe("ferramenta_desconhecida");
  });
});

describe("classificação da ação no log (classifyAction)", () => {
  it.each([
    [{ records: [] }, "answer"],
    [{ records: [], failed: true }, "error"],
    [{ records: [], blockedBySensitiveRule: true }, "refused_sensitive_rule"],
    [
      {
        records: [
          { name: "buscar_documentos", status: "ok" as const, results: 1 },
          { name: "gerar_link_documento", status: "ok" as const },
        ],
      },
      "document_link",
    ],
    [{ records: [{ name: "buscar_documentos", status: "ok" as const, results: 2 }] }, "disambiguation"],
    [{ records: [{ name: "buscar_documentos", status: "sem_resultado" as const, results: 0 }] }, "document_not_found"],
    [{ records: [{ name: "gerar_link_documento", status: "nao_encontrado" as const }] }, "document_not_found"],
    [{ records: [{ name: "buscar_documentos", status: "ok" as const, results: 1 }] }, "answer"],
  ])("%j vira %s", (input, expected) => {
    expect(classifyAction(input)).toBe(expected);
  });
});
