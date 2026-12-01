import { listarUsuarios } from "@/lib/server/universidade-ficticia/api";

// API simulada: lista os usuários fictícios, sem identificador nem matrícula.
// Os documentos de cada um não aparecem aqui; só o servidor os consulta, conferindo a posse.
export async function GET() {
  return Response.json({
    instituicao: "Universidade Fictícia (dados sintéticos para testes)",
    usuarios: listarUsuarios().map(({ nome, perfil, campus, curso }) => ({
      nome,
      perfil,
      campus,
      curso: curso ?? null,
    })),
  });
}
