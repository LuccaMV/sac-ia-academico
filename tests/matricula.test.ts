import { describe, expect, it, vi } from "vitest";
import { buscarPorMatricula } from "@/lib/server/universidade-ficticia/api";
import { USUARIOS } from "@/lib/server/universidade-ficticia/dados";
import { redactPII } from "@/lib/server/guardrails/pii-redactor";
import { POST } from "@/app/api/sessao/route";

vi.mock("@/lib/server/env", () => ({ getEnv: () => ({ SESSION_SECRET: "segredo-de-teste-com-16" }) }));

const entrar = (body: unknown) =>
  POST(new Request("http://localhost/api/sessao", { method: "POST", body: JSON.stringify(body) }));

describe("entrada por matrícula", () => {
  const comMatricula = USUARIOS.filter((u) => u.matricula);

  it("há dois alunos, um docente e um funcionário, com matrículas únicas", () => {
    expect(comMatricula.map((u) => u.perfil).sort()).toEqual(["aluno", "aluno", "docente", "funcionario"]);
    expect(new Set(comMatricula.map((u) => u.matricula)).size).toBe(4);
  });

  it("encontra pela matrícula exata e recusa as demais", () => {
    expect(buscarPorMatricula(" 1026001 ")?.id).toBe("usr-a01");
    for (const invalida of ["", "102600", "10260010", "9999999"]) expect(buscarPorMatricula(invalida)).toBeUndefined();
  });

  it("a rota cria a sessão sem devolver identificador nem matrícula", async () => {
    const resposta = await entrar({ matricula: "1026002" });
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("set-cookie")).toContain("usr-a02.");
    expect(Object.keys((await resposta.json()).usuario).sort()).toEqual(["campus", "curso", "nome", "perfil"]);
  });

  it("a rota recusa matrícula inexistente e identificador de usuário", async () => {
    for (const body of [{ matricula: "9999999" }, { matricula: "" }, { usuarioId: "usr-a01" }]) {
      const resposta = await entrar(body);
      expect(resposta.status).toBe(400);
      expect(resposta.headers.get("set-cookie")).toBeNull();
    }
  });

  it("toda matrícula digitada na conversa é mascarada antes do modelo", () => {
    for (const { matricula } of comMatricula) {
      expect(redactPII(`Minha matrícula é ${matricula}.`).text).toBe("Minha matrícula é [MATRICULA].");
    }
  });
});
