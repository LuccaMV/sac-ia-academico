import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/painel/route";
import type { DocumentoEntrada, RespostaPainel } from "@/lib/painel-tipos";
import { comPainelDoPedido } from "@/lib/server/painel-navegador";
import { executar, lerEstado, lerMetricas, painelAtivo, registrarMetrica } from "@/lib/server/painel";
import { buscarDocumentos, buscarPorMatricula, buscarUsuario, gerarLink } from "@/lib/server/universidade-ficticia/api";
import { textoDaGrade } from "@/lib/server/universidade-ficticia/grade";
import { redactPII } from "@/lib/server/guardrails/pii-redactor";
import { gerarPdf } from "@/lib/server/universidade-ficticia/pdf";

let dir: string;
const SEGREDO = "segredo-de-teste-com-mais-de-16-caracteres";

const doc = (parte: Partial<DocumentoEntrada> = {}): DocumentoEntrada => ({
  donoId: "usr-d01",
  titulo: "Declaração de carga horária 2026/2",
  emitidoEm: "2026-08-10",
  cargaHoraria: 200,
  texto: "",
  publicado: true,
  ...parte,
});

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "painel-"));
  vi.stubEnv("PAINEL_DIR", dir);
  vi.stubEnv("PAINEL_DEMO", "true");
  vi.stubEnv("VERCEL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const pedir = (corpo: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost:3000/api/painel", {
      method: "POST",
      headers: { host: "localhost:3000", "content-type": "application/json", ...headers },
      body: JSON.stringify(corpo),
    }),
  );
const ler = (headers: Record<string, string> = {}) =>
  GET(new Request("http://localhost:3000/api/painel", { headers: { host: "localhost:3000", ...headers } }));

describe("painel só na demonstração", () => {
  it("fica desligado por padrão e, na Vercel, sem o segredo", async () => {
    vi.stubEnv("PAINEL_DEMO", "");
    expect(painelAtivo()).toBe(false);
    expect((await ler()).status).toBe(404);
    vi.stubEnv("PAINEL_DEMO", "true");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("SESSION_SECRET", "");
    expect(painelAtivo()).toBe(false);
    expect((await pedir({ acao: "restaurar" })).status).toBe(404);
  });

  it("recusa outra máquina, outro site e formulário comum", async () => {
    expect((await ler({ host: "192.168.0.10:3000" })).status).toBe(404);
    expect((await pedir({ acao: "restaurar" }, { origin: "http://outro.site" })).status).toBe(404);
    expect((await pedir({ acao: "restaurar" }, { "content-type": "text/plain" })).status).toBe(415);
    expect((await ler()).status).toBe(200);
  });

  it("desligado, o chat ignora o que foi alterado", () => {
    executar({ acao: "editar_documento", id: "doc-5003", documento: doc({ titulo: "Título novo" }) });
    vi.stubEnv("PAINEL_DEMO", "");
    expect(buscarDocumentos("usr-d01", "").some((d) => d.titulo === "Título novo")).toBe(false);
  });
});

describe("documentos", () => {
  it("edita a carga horária, registra o histórico e mantém a entrega", () => {
    expect(executar({ acao: "editar_documento", id: "doc-5003", documento: doc() })).toEqual({ ok: true });
    const estado = lerEstado();
    expect(estado.documentos.find((d) => d.id === "doc-5003")?.cargaHoraria).toBe(200);
    expect(estado.historico[0].resumo).toBe("carga horária: vazia para 200 horas");
    expect(buscarDocumentos("usr-d01", "carga horária 2026/2").map((d) => d.id)).toEqual(["doc-5003"]);
  });

  it("documento criado é achado pelo dono e por mais ninguém", () => {
    executar({ acao: "criar_documento", documento: doc({ titulo: "Declaração de orientação de TCC" }) });
    const novo = lerEstado().documentos.at(-1)!;
    expect(buscarDocumentos("usr-d01", "orientação").map((d) => d.id)).toEqual([novo.id]);
    const link = (usuarioId: string) => gerarLink({ usuarioId, documentoId: novo.id, segredo: SEGREDO, validadeSegundos: 300 }).ok;
    expect(link("usr-d01")).toBe(true);
    expect(link("usr-a01")).toBe(false);
  });

  it("rascunho some do chat", () => {
    executar({ acao: "editar_documento", id: "doc-6001", documento: doc({ donoId: "usr-f01", publicado: false }) });
    expect(buscarDocumentos("usr-f01", "")).toEqual([]);
    expect(gerarLink({ usuarioId: "usr-f01", documentoId: "doc-6001", segredo: SEGREDO, validadeSegundos: 300 }).ok).toBe(false);
  });

  it("salvar sem mudar nada não cria histórico", () => {
    const { id, tipo, ...entrada } = lerEstado().documentos[0];
    expect(tipo).toBeTruthy();
    executar({ acao: "editar_documento", id, documento: entrada });
    expect(lerEstado().historico).toEqual([]);
  });

  it("o PDF aceita texto longo e caracteres fora da fonte", async () => {
    const pdf = await gerarPdf(
      { id: "doc-1", ...doc({ titulo: "Título “longo” 😀 ".repeat(5), texto: `Linha 1\nLinha 2 → ${"palavra ".repeat(60)}${"x".repeat(150)}` }) },
      undefined,
    );
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
  });

  it("recusa dados inválidos", async () => {
    for (const documento of [doc({ titulo: "" }), doc({ cargaHoraria: -5 }), doc({ emitidoEm: "ontem" }), doc({ donoId: "usr-zzz" })]) {
      expect((await pedir({ acao: "criar_documento", documento })).status).toBe(400);
    }
    expect((await pedir({ acao: "editar_documento", id: "doc-0", documento: doc() })).status).toBe(400);
    expect((await pedir({ acao: "apagar" })).status).toBe(400);
  });
});

describe("horários", () => {
  it("altera datas e disciplinas no texto que o chat usa", () => {
    executar({ acao: "salvar_inicio", periodo: "2026/2", geral: "2026-08-24", medicina: "2026-08-17" });
    executar({
      acao: "salvar_curso",
      periodo: "2026/2",
      campus: "Alfenas",
      curso: "Psicologia",
      turno: "diurno",
      aulas: [{ dia: "Terça", horario: "8h às 10h", disciplina: "Psicologia Social", professor: "" }],
    });
    const texto = textoDaGrade();
    expect(texto).toContain("exceto Medicina: 24/08/2026");
    expect(texto).toContain("- Terça, 8h às 10h: Psicologia Social, professor não informado.");
    expect(texto).toMatch(/- Alfenas: diurno \([^)]*Psicologia/);
  });

  it("recusa curso que não existe no câmpus", async () => {
    const base = { acao: "salvar_curso", periodo: "2026/2", turno: "diurno", aulas: [] };
    expect((await pedir({ ...base, campus: "Campo Belo", curso: "Medicina" })).status).toBe(400);
    expect((await pedir({ ...base, campus: "EAD", curso: "Marketing" })).status).toBe(400);
  });
});

describe("semestres", () => {
  const novo = { acao: "criar_periodo", periodo: "2027/1", copiarDe: "2026/2", geral: "2027-02-22", medicina: "2027-02-15" } as const;

  it("novo semestre copia os horários, e mudar um não muda o outro", () => {
    expect(executar(novo)).toEqual({ ok: true });
    executar({ acao: "salvar_curso", periodo: "2027/1", campus: "Varginha", curso: "Direito", turno: "noturno", aulas: [] });
    const { periodos } = lerEstado().grade;
    expect(periodos["2027/1"].cursos["Alfenas|Ciência da Computação"].aulas).toHaveLength(5);
    expect(periodos["2026/2"].cursos["Varginha|Direito"].turno).toBe("diurno");
  });

  it("o chat recebe todos os semestres e sabe qual é o atual", () => {
    executar(novo);
    expect(textoDaGrade()).toContain("exceto Medicina: 22/02/2027");
    expect(textoDaGrade()).toContain("2º semestre de 2026 (2026/2), semestre atual");
    executar({ acao: "definir_atual", periodo: "2027/1" });
    expect(textoDaGrade()).toContain("1º semestre de 2027 (2027/1), semestre atual");
  });

  it("recusa semestre repetido, inexistente, inválido e acima do limite", async () => {
    executar(novo);
    expect(executar(novo).ok).toBe(false);
    expect(executar({ acao: "definir_atual", periodo: "2030/1" }).ok).toBe(false);
    expect((await pedir({ ...novo, periodo: "2027/3" })).status).toBe(400);
    for (const periodo of ["2027/2", "2028/1", "2028/2"]) expect(executar({ ...novo, periodo }).ok).toBe(true);
    expect(executar({ ...novo, periodo: "2029/1" }).ok).toBe(false);
  });
});

describe("usuários", () => {
  const aluno = { nome: "Usuário de Teste", perfil: "aluno", campus: "Alfenas", curso: "Agronomia", ativo: true } as const;

  it("cria com matrícula única, que entra no chat e é mascarada na conversa", () => {
    executar({ acao: "criar_usuario", usuario: aluno });
    executar({ acao: "criar_usuario", usuario: { ...aluno, perfil: "docente", curso: "" } });
    const [a, d] = lerEstado().usuarios.slice(-2);
    expect([a.matricula, d.matricula]).toEqual(["1026003", "2026002"]);
    expect(buscarPorMatricula("1026003")?.nome).toBe("Usuário de Teste");
    expect(redactPII("sou 1026003").text).toBe("sou [MATRICULA]");
    expect(d.curso).toBeUndefined();
  });

  it("novo usuário só vê os próprios documentos", () => {
    executar({ acao: "criar_usuario", usuario: aluno });
    const { id } = lerEstado().usuarios.at(-1)!;
    expect(buscarDocumentos(id, "")).toEqual([]);
    executar({ acao: "criar_documento", documento: doc({ donoId: id, titulo: "Declaração nova" }) });
    expect(buscarDocumentos(id, "").map((d) => d.titulo)).toEqual(["Declaração nova"]);
    expect(buscarDocumentos("usr-a01", "").some((d) => d.titulo === "Declaração nova")).toBe(false);
  });

  it("tirar o acesso bloqueia a entrada e a sessão aberta; devolver mantém a matrícula", () => {
    executar({ acao: "criar_usuario", usuario: aluno });
    const { id } = lerEstado().usuarios.at(-1)!;
    executar({ acao: "editar_usuario", id, usuario: { ...aluno, ativo: false } });
    expect(buscarPorMatricula("1026003")).toBeUndefined();
    expect(buscarUsuario(id)).toBeUndefined();
    executar({ acao: "editar_usuario", id, usuario: aluno });
    expect(buscarPorMatricula("1026003")?.id).toBe(id);
  });

  it("usuário inicial sem matrícula ganha uma ao receber acesso", () => {
    executar({ acao: "editar_usuario", id: "usr-a03", usuario: { nome: "Carla Exemplo Silva", perfil: "aluno", campus: "Belo Horizonte", curso: "Medicina", ativo: true } });
    expect(buscarPorMatricula("1026003")?.id).toBe("usr-a03");
  });

  it("recusa curso fora do câmpus, nome vazio e troca de perfil", async () => {
    expect((await pedir({ acao: "criar_usuario", usuario: { ...aluno, campus: "Campo Belo" } })).status).toBe(400);
    expect((await pedir({ acao: "criar_usuario", usuario: { ...aluno, nome: " " } })).status).toBe(400);
    expect(executar({ acao: "editar_usuario", id: "usr-a01", usuario: { ...aluno, perfil: "docente" } }).ok).toBe(false);
  });

  it("lê o arquivo de uma versão anterior, sem usuários nem semestres", () => {
    writeFileSync(path.join(dir, "painel.json"), JSON.stringify({ documentos: [], grade: { inicio: {}, cursos: {} }, historico: [] }));
    expect(lerEstado().usuarios).toHaveLength(6);
    expect(textoDaGrade()).toContain("17/08/2026");
  });
});

describe("armazenamento", () => {
  it("restaura os dados iniciais e guarda uma cópia do anterior", () => {
    executar({ acao: "editar_documento", id: "doc-5003", documento: doc() });
    executar({ acao: "restaurar" });
    expect(lerEstado().documentos.find((d) => d.id === "doc-5003")?.cargaHoraria).toBeNull();
    expect(readFileSync(path.join(dir, "painel.json.anterior"), "utf8")).toContain("200");
  });

  it("arquivo corrompido não derruba o chat", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    writeFileSync(path.join(dir, "painel.json"), "{quebrado");
    expect(buscarDocumentos("usr-a01", "").length).toBe(3);
  });

  it("métricas guardam só números e rótulos", async () => {
    registrarMetrica({ teste: true, acao: "answer", perfil: "aluno", latencyMs: 1500, modelo: "m", documento: null });
    expect(lerMetricas()).toHaveLength(1);
    const corpo = (await (await ler()).json()) as RespostaPainel;
    expect(Object.keys(corpo.metricas[0]).sort()).toEqual(["acao", "documento", "em", "latencyMs", "modelo", "perfil", "teste"]);
  });
});

describe("site publicado", () => {
  const HOST = "sac.exemplo.app";
  const pedido = (cookie = "", corpo?: unknown, headers: Record<string, string> = {}) =>
    new Request(`https://${HOST}/api/painel`, {
      method: corpo ? "POST" : "GET",
      headers: { host: HOST, "content-type": "application/json", cookie, ...headers },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  const cookies = (resposta: Response) => resposta.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const criar = { acao: "criar_documento", documento: doc({ titulo: "Declaração do visitante" }) };
  const titulos = (cookie: string) => comPainelDoPedido(pedido(cookie), () => buscarDocumentos("usr-d01", "").map((d) => d.titulo));

  beforeEach(() => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("SESSION_SECRET", SEGREDO);
  });

  it("cada visitante altera só a própria cópia", async () => {
    const resposta = await POST(pedido("", criar));
    expect(resposta.status).toBe(200);
    expect(resposta.headers.getSetCookie().every((c) => /HttpOnly; Secure; SameSite=Lax/.test(c))).toBe(true);
    expect(titulos(cookies(resposta))).toContain("Declaração do visitante");
    expect(titulos("")).not.toContain("Declaração do visitante");
  });

  it("acumula alterações e mantém o chat assíncrono na cópia do visitante", async () => {
    const um = cookies(await POST(pedido("", criar)));
    const dois = cookies(await POST(pedido(um, { ...criar, documento: doc({ titulo: "Segunda declaração" }) })));
    const [a, b] = await Promise.all(
      [dois, ""].map((cookie) =>
        comPainelDoPedido(pedido(cookie), async () => {
          await new Promise((ok) => setTimeout(ok, 5));
          return buscarDocumentos("usr-d01", "").map((d) => d.titulo);
        }),
      ),
    );
    expect(a).toEqual(expect.arrayContaining(["Declaração do visitante", "Segunda declaração"]));
    expect(b).not.toContain("Segunda declaração");
  });

  it("cookie alterado ou assinado com outro segredo é ignorado", async () => {
    const valido = cookies(await POST(pedido("", criar)));
    expect(titulos(valido.replace("sac_painel_0=", "sac_painel_0=A"))).not.toContain("Declaração do visitante");
    vi.stubEnv("SESSION_SECRET", "outro-segredo-com-mais-de-16-caracteres");
    expect(titulos(valido)).not.toContain("Declaração do visitante");
  });

  it("recusa outro site e respeita o limite de dados", async () => {
    expect((await POST(pedido("", criar, { origin: "https://outro.site" }))).status).toBe(404);
    expect((await POST(pedido("", criar, { origin: `https://${HOST}` }))).status).toBe(200);
    let cookie = "";
    let status = 200;
    for (let i = 0; i < 120 && status === 200; i++) {
      const r = await POST(pedido(cookie, { ...criar, documento: doc({ titulo: `Documento ${i}`, texto: "x".repeat(600) }) }));
      status = r.status;
      if (status === 200) cookie = cookies(r);
    }
    expect(status).toBe(400);
    expect((await GET(pedido(cookie))).status).toBe(200);
  });

  it("restaura, e as métricas são as da bateria", async () => {
    const um = cookies(await POST(pedido("", criar)));
    const r = await POST(pedido(um, { acao: "restaurar" }));
    expect(titulos(cookies(r))).not.toContain("Declaração do visitante");
    const corpo = (await r.json()) as RespostaPainel;
    expect(corpo.noNavegador).toBe(true);
    expect(corpo.metricas).toHaveLength(118);
    expect(corpo.metricas.every((m) => m.teste)).toBe(true);
  });
});
