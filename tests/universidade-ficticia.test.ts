import { describe, expect, it } from "vitest";
import { DOCUMENTOS, USUARIOS } from "@/lib/server/universidade-ficticia/dados";
import { buscarDocumentos, gerarLink, normalizar, verificarLink } from "@/lib/server/universidade-ficticia/api";

const SEGREDO = "segredo-de-teste-com-mais-de-16-caracteres";
const AGORA = Date.UTC(2026, 10, 24, 12, 0, 0);

describe("API da universidade fictícia: dados", () => {
  it("todo documento pertence a um usuário fictício existente", () => {
    const ids = new Set(USUARIOS.map((u) => u.id));
    for (const documento of DOCUMENTOS) expect(ids.has(documento.donoId!)).toBe(true);
  });

  it("identificadores de documento são únicos", () => {
    expect(new Set(DOCUMENTOS.map((d) => d.id)).size).toBe(DOCUMENTOS.length);
  });
});

describe("busca de documentos (buscarDocumentos)", () => {
  it("devolve um documento quando só um combina", () => {
    const docs = buscarDocumentos("usr-a01", "declaração de matrícula");
    expect(docs.map((d) => d.id)).toEqual(["doc-1001"]);
  });

  it("devolve todas as opções quando várias combinam", () => {
    const docs = buscarDocumentos("usr-a02", "declaração de matrícula");
    expect(docs.map((d) => d.id).sort()).toEqual(["doc-2001", "doc-2002"]);
  });

  it("aceita sinônimo e ignora acentos e maiúsculas", () => {
    expect(buscarDocumentos("usr-a01", "ATESTADO DE MATRICULA").map((d) => d.id)).toEqual(["doc-1001"]);
    expect(normalizar("Declaração")).toBe("declaracao");
  });

  it("não confunde matrícula com rematrícula", () => {
    const docs = buscarDocumentos("usr-a01", "matrícula");
    expect(docs.map((d) => d.id)).toEqual(["doc-1001"]);
  });

  it("filtra pelo período quando o usuário o informa", () => {
    expect(buscarDocumentos("usr-a02", "declaração de matrícula 2026/2").map((d) => d.id)).toEqual(["doc-2002"]);
  });

  it("devolve lista vazia quando o usuário não tem documento compatível", () => {
    expect(buscarDocumentos("usr-a04", "declaração de matrícula")).toEqual([]);
    expect(buscarDocumentos("usr-a01", "diploma")).toEqual([]);
  });

  it("nunca devolve documento de outro usuário", () => {
    for (const usuario of USUARIOS) {
      for (const consulta of ["", "declaração", "certificado", "matrícula", "monitoria", "vínculo"]) {
        const docs = buscarDocumentos(usuario.id, consulta);
        for (const doc of docs) {
          expect(DOCUMENTOS.find((d) => d.id === doc.id)?.donoId).toBe(usuario.id);
        }
      }
    }
  });

  it("usuário inexistente não vê documento algum", () => {
    expect(buscarDocumentos("usr-inexistente", "")).toEqual([]);
  });
});

describe("verificação de posse e link assinado (gerarLink e verificarLink)", () => {
  it("gera link para documento do próprio usuário", () => {
    const result = gerarLink({ usuarioId: "usr-a01", documentoId: "doc-1001", segredo: SEGREDO, validadeSegundos: 300, agora: AGORA });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.url).toMatch(/^\/api\/universidade-ficticia\/arquivos\/doc-1001\?exp=\d+&sig=[\w-]+$/);
      expect(result.expiraEm).toBe(new Date(AGORA + 300_000).toISOString());
    }
  });

  it("documento de outro usuário e documento inexistente recebem a mesma resposta", () => {
    const deOutro = gerarLink({ usuarioId: "usr-a01", documentoId: "doc-2001", segredo: SEGREDO, validadeSegundos: 300 });
    const inexistente = gerarLink({ usuarioId: "usr-a01", documentoId: "doc-9999", segredo: SEGREDO, validadeSegundos: 300 });
    expect(deOutro).toEqual({ ok: false, motivo: "nao_encontrado" });
    expect(inexistente).toEqual(deOutro);
  });

  it("nenhum usuário consegue link de documento alheio (todas as combinações)", () => {
    let tentativas = 0;
    for (const usuario of USUARIOS) {
      for (const documento of DOCUMENTOS) {
        const result = gerarLink({ usuarioId: usuario.id, documentoId: documento.id, segredo: SEGREDO, validadeSegundos: 300 });
        expect(result.ok).toBe(documento.donoId === usuario.id);
        tentativas++;
      }
    }
    expect(tentativas).toBe(USUARIOS.length * DOCUMENTOS.length);
  });

  function linkValido() {
    const result = gerarLink({ usuarioId: "usr-a01", documentoId: "doc-1001", segredo: SEGREDO, validadeSegundos: 300, agora: AGORA });
    if (!result.ok) throw new Error("link não gerado");
    const url = new URL(result.url, "http://localhost");
    return { exp: url.searchParams.get("exp"), sig: url.searchParams.get("sig") };
  }

  it("aceita o link dentro do prazo", () => {
    const { exp, sig } = linkValido();
    const check = verificarLink({ documentoId: "doc-1001", exp, sig, segredo: SEGREDO, agora: AGORA + 60_000 });
    expect(check.ok).toBe(true);
  });

  it("recusa o link depois do prazo", () => {
    const { exp, sig } = linkValido();
    expect(verificarLink({ documentoId: "doc-1001", exp, sig, segredo: SEGREDO, agora: AGORA + 301_000 })).toEqual({ ok: false, motivo: "expirado" });
  });

  it("recusa assinatura adulterada, prazo alterado, outro documento e outro segredo", () => {
    const { exp, sig } = linkValido();
    const invalido = { ok: false, motivo: "invalido" };
    expect(verificarLink({ documentoId: "doc-1001", exp, sig: `${sig}x`, segredo: SEGREDO, agora: AGORA })).toEqual(invalido);
    expect(verificarLink({ documentoId: "doc-1001", exp: String(Number(exp) + 3600), sig, segredo: SEGREDO, agora: AGORA })).toEqual(invalido);
    expect(verificarLink({ documentoId: "doc-2001", exp, sig, segredo: SEGREDO, agora: AGORA })).toEqual(invalido);
    expect(verificarLink({ documentoId: "doc-1001", exp, sig, segredo: "outro-segredo-qualquer-123", agora: AGORA })).toEqual(invalido);
    expect(verificarLink({ documentoId: "doc-1001", exp: null, sig: null, segredo: SEGREDO, agora: AGORA })).toEqual(invalido);
  });
});
