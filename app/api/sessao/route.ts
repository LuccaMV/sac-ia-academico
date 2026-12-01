import { z } from "zod";
import { getEnv } from "@/lib/server/env";
import { comPainelDoPedido } from "@/lib/server/painel-navegador";
import {
  COOKIE_SESSAO,
  cookieSessao,
  cookieSessaoExpirado,
  criarValorSessao,
  lerCookie,
  lerValorSessao,
} from "@/lib/server/sessao";
import { buscarPorMatricula, buscarUsuario } from "@/lib/server/universidade-ficticia/api";

// Sessão simulada (DEC-004): o usuário fictício entra com a matrícula (DEC-019).
// A resposta traz nome e perfil para a interface; o identificador fica só no cookie HttpOnly.

const bodySchema = z.object({ matricula: z.string().trim().regex(/^\d{1,12}$/) });

function semSegredo() {
  return Response.json({ error: "Sessão simulada desativada: defina SESSION_SECRET no ambiente." }, { status: 503 });
}

export async function GET(request: Request) {
  const secret = getEnv().SESSION_SECRET;
  if (!secret) return Response.json({ usuario: null, disponivel: false });
  const id = lerValorSessao(lerCookie(request.headers.get("cookie"), COOKIE_SESSAO), secret);
  const usuario = id ? comPainelDoPedido(request, () => buscarUsuario(id)) : undefined;
  return Response.json({
    disponivel: true,
    usuario: usuario ? { nome: usuario.nome, perfil: usuario.perfil, campus: usuario.campus, curso: usuario.curso ?? null } : null,
  });
}

export async function POST(request: Request) {
  const secret = getEnv().SESSION_SECRET;
  if (!secret) return semSegredo();

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const usuario = parsed.success
    ? comPainelDoPedido(request, () => buscarPorMatricula(parsed.data.matricula))
    : undefined;
  if (!usuario) return Response.json({ error: "Matrícula não encontrada. Confira o número e tente de novo." }, { status: 400 });

  const seguro = new URL(request.url).protocol === "https:";
  return Response.json(
    { usuario: { nome: usuario.nome, perfil: usuario.perfil, campus: usuario.campus, curso: usuario.curso ?? null } },
    { headers: { "Set-Cookie": cookieSessao(criarValorSessao(usuario.id, secret), seguro) } },
  );
}

export async function DELETE() {
  return Response.json({ usuario: null }, { headers: { "Set-Cookie": cookieSessaoExpirado() } });
}
