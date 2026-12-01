import { acaoSchema, type RespostaPainel } from "@/lib/painel-tipos";
import { executar, lerEstado, lerMetricas, painelAtivo } from "@/lib/server/painel";
import { comPainelDoPedido, cookiesDoPainel, LimiteDoNavegador, usaNavegador } from "@/lib/server/painel-navegador";

export const dynamic = "force-dynamic";

// O painel não tem senha. No computador da demonstração, só responde em localhost. No site publicado,
// cada visitante só vê e altera a própria cópia. Nos dois, recusa pedidos de outros sites.
function permitido(request: Request): boolean {
  if (!painelAtivo()) return false;
  const host = request.headers.get("host") ?? "";
  if (usaNavegador()) {
    const origem = request.headers.get("origin");
    return !origem || origem === `https://${host}`;
  }
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return false;
  const origin = request.headers.get("origin");
  return !origin || origin === `http://${host}`;
}

const naoEncontrado = () => Response.json({ error: "Não encontrado." }, { status: 404 });

function resposta(): Response {
  const corpo: RespostaPainel = {
    ...lerEstado(),
    metricas: lerMetricas(),
    noNavegador: usaNavegador(),
  };
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const cookie of cookiesDoPainel()) headers.append("Set-Cookie", cookie);
  return Response.json(corpo, { headers });
}

export async function GET(request: Request) {
  return permitido(request) ? comPainelDoPedido(request, resposta) : naoEncontrado();
}

export async function POST(request: Request) {
  if (!permitido(request)) return naoEncontrado();
  // Exigir JSON impede que um formulário de outro site grave dados.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Formato inválido." }, { status: 415 });
  }

  const parsed = acaoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
  }
  try {
    return comPainelDoPedido(request, () => {
      const resultado = executar(parsed.data);
      return resultado.ok ? resposta() : Response.json({ error: resultado.erro }, { status: 400 });
    });
  } catch (error) {
    if (error instanceof LimiteDoNavegador) return Response.json({ error: error.message }, { status: 400 });
    console.error("[painel]", error);
    return Response.json({ error: "Não foi possível salvar. Tente de novo." }, { status: 500 });
  }
}
