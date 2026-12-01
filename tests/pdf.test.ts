import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/universidade-ficticia/arquivos/[id]/route";
import { gerarLink } from "@/lib/server/universidade-ficticia/api";
import { DOCUMENTOS, USUARIOS } from "@/lib/server/universidade-ficticia/dados";
import { gerarPdf } from "@/lib/server/universidade-ficticia/pdf";
import { NextRequest } from "next/server";

const SEGREDO = "segredo-de-teste-com-mais-de-16-caracteres";
vi.mock("@/lib/server/env", () => ({ getEnv: () => ({ SESSION_SECRET: "segredo-de-teste-com-mais-de-16-caracteres" }) }));

const baixar = (url: string, id: string) =>
  GET(new NextRequest(new URL(url, "http://localhost")), { params: Promise.resolve({ id }) });

describe("documentos em PDF", () => {
  it.each(DOCUMENTOS.map((d) => [d.id, d] as const))("%s gera um PDF de uma página, marcado como simulado", async (_, documento) => {
    const dono = USUARIOS.find((u) => u.id === documento.donoId);
    const pdf = await PDFDocument.load(await gerarPdf(documento, dono));
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe(`${documento.titulo} (documento simulado)`);
  });

  it("a rota entrega PDF com link válido e recusa assinatura adulterada", async () => {
    const link = gerarLink({ usuarioId: "usr-a01", documentoId: "doc-1001", segredo: SEGREDO, validadeSegundos: 300 });
    if (!link.ok) throw new Error("link não gerado");
    const resposta = await baixar(link.url, "doc-1001");
    expect(resposta.headers.get("content-type")).toBe("application/pdf");
    expect(Buffer.from(await resposta.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
    expect((await baixar(`${link.url}x`, "doc-1001")).status).toBe(403);
    expect((await baixar(link.url, "doc-2001")).status).toBe(403);
  });
});
