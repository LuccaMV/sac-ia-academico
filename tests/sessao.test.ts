import { describe, expect, it } from "vitest";
import { cookieSessao, criarValorSessao, hashUsuario, lerCookie, lerValorSessao } from "@/lib/server/sessao";

const SEGREDO = "segredo-de-teste-com-mais-de-16-caracteres";

describe("sessão simulada", () => {
  it("lê o usuário de um cookie assinado", () => {
    expect(lerValorSessao(criarValorSessao("usr-a01", SEGREDO), SEGREDO)).toBe("usr-a01");
  });

  it("recusa cookie adulterado, sem assinatura ou de outro segredo", () => {
    const valor = criarValorSessao("usr-a01", SEGREDO);
    const assinatura = valor.split(".")[1];
    expect(lerValorSessao(`usr-a02.${assinatura}`, SEGREDO)).toBeNull();
    expect(lerValorSessao("usr-a01", SEGREDO)).toBeNull();
    expect(lerValorSessao(valor, "outro-segredo-qualquer-123")).toBeNull();
    expect(lerValorSessao(undefined, SEGREDO)).toBeNull();
  });

  it("extrai o cookie do cabeçalho", () => {
    expect(lerCookie("tema=noite; sac_sessao=abc.def; outro=1", "sac_sessao")).toBe("abc.def");
    expect(lerCookie(null, "sac_sessao")).toBeUndefined();
  });

  it("cookie é HttpOnly e só marca Secure em HTTPS", () => {
    expect(cookieSessao("v", false)).toContain("HttpOnly");
    expect(cookieSessao("v", false)).not.toContain("Secure");
    expect(cookieSessao("v", true)).toContain("Secure");
  });

  it("hash do usuário para o log é estável, depende do salt e não contém o identificador", () => {
    const a = hashUsuario("usr-a01", "salt-1");
    expect(a).toBe(hashUsuario("usr-a01", "salt-1"));
    expect(a).not.toBe(hashUsuario("usr-a01", "salt-2"));
    expect(a).not.toContain("usr-a01");
    expect(a).toHaveLength(32);
  });
});
