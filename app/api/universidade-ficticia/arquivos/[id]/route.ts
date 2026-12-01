import type { NextRequest } from "next/server";
import { getEnv } from "@/lib/server/env";
import { comPainelDoPedido } from "@/lib/server/painel-navegador";
import { verificarLink } from "@/lib/server/universidade-ficticia/api";
import { listarUsuarios } from "@/lib/server/universidade-ficticia/api";
import { gerarPdf } from "@/lib/server/universidade-ficticia/pdf";

// Download de um documento fictício por link assinado. Sem assinatura válida ou depois
// do prazo, o arquivo não é entregue. O conteúdo é um PDF marcado como simulado.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/universidade-ficticia/arquivos/[id]">) {
  const { id } = await ctx.params;
  const secret = getEnv().SESSION_SECRET;
  if (!secret) return new Response("Links de documento desativados.", { status: 503 });

  const params = request.nextUrl.searchParams;
  const result = comPainelDoPedido(request, () =>
    verificarLink({ documentoId: id, exp: params.get("exp"), sig: params.get("sig"), segredo: secret }),
  );
  if (!result.ok) {
    const text = result.motivo === "expirado" ? "Link expirado." : "Link inválido.";
    return new Response(text, { status: 403 });
  }

  const { documento } = result;
  const dono = comPainelDoPedido(request, () => listarUsuarios().find((usuario) => usuario.id === documento.donoId));
  const pdf = await gerarPdf(documento, dono);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${documento.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
