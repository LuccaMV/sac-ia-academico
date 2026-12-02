"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Documentos } from "@/components/dashboard/Documentos";
import { GraficoBarras, GraficoTempos } from "@/components/dashboard/Graficos";
import { Horarios } from "@/components/dashboard/Horarios";
import { Usuarios } from "@/components/dashboard/Usuarios";
import { botaoSecundario, Busca, combina, dataHora, Painel } from "@/components/dashboard/ui";
import { lerMetricasDoNavegador } from "@/lib/metricas-navegador";
import { PERFIL_LABEL, PERFIS, type AcaoPainel, type RespostaPainel } from "@/lib/painel-tipos";

const ABAS = [
  { id: "visao", label: "Visão geral" },
  { id: "documentos", label: "Documentos" },
  { id: "horarios", label: "Horários" },
  { id: "usuarios", label: "Usuários" },
  { id: "historico", label: "Histórico" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

const ACOES: Record<string, string> = {
  answer: "Dúvida respondida",
  disambiguation: "Opções listadas",
  document_link: "Documento entregue",
  document_not_found: "Documento não encontrado",
  refused_sensitive_rule: "Dado de saúde barrado",
  error: "Falha",
};

const perfilDe = (perfil: string | null) => PERFIL_LABEL[perfil as keyof typeof PERFIL_LABEL] ?? "Sem matrícula";

// No site publicado, as perguntas do visitante ficam no navegador e se somam às da bateria.
function completar(corpo: RespostaPainel): RespostaPainel {
  return corpo.noNavegador ? { ...corpo, metricas: [...corpo.metricas, ...lerMetricasDoNavegador()] } : corpo;
}

// Envia uma alteração. Devolve a mensagem de erro, ou null se salvou.
export type Salvar = (acao: AcaoPainel) => Promise<string | null>;

export function Dashboard() {
  const [dados, setDados] = useState<RespostaPainel | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [aba, setAba] = useState<Aba>("visao");
  const [restaurando, setRestaurando] = useState(false);

  useEffect(() => {
    let ativo = true;
    const carregar = () =>
      fetch("/api/painel")
        .then(async (resposta) => {
          if (!resposta.ok) throw new Error("Não foi possível carregar o painel.");
          return (await resposta.json()) as RespostaPainel;
        })
        .then((corpo) => {
          if (!ativo) return;
          setDados(completar(corpo));
          setErro("");
        })
        .catch((error: unknown) => {
          if (ativo) setErro(error instanceof Error ? error.message : "Não foi possível carregar.");
        });
    void carregar();
    // Ao voltar do chat para esta aba do navegador, os números se atualizam.
    const aoVoltar = () => void carregar();
    window.addEventListener("focus", aoVoltar);
    // Na visão geral, os gráficos acompanham o chat. Nas outras abas não, para não atrapalhar quem edita.
    const timer = aba === "visao" ? window.setInterval(aoVoltar, 5000) : undefined;
    return () => {
      ativo = false;
      window.removeEventListener("focus", aoVoltar);
      window.clearInterval(timer);
    };
  }, [aba]);

  const salvar: Salvar = async (acao) => {
    setAviso("");
    try {
      const resposta = await fetch("/api/painel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(acao),
      });
      const corpo: RespostaPainel & { error?: string } = await resposta.json();
      if (!resposta.ok) return corpo.error ?? "Não foi possível salvar.";
      setDados(completar(corpo));
      setAviso("Alteração salva. O chat já usa a versão nova.");
      return null;
    } catch {
      return "Não foi possível salvar. Confira a conexão e tente de novo.";
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink">Dashboard da secretaria</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Exclusivo desta demonstração, com usuários e documentos de teste. A versão final não terá acesso ao dashboard.
          </p>
          {dados?.noNavegador && (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              As alterações valem só neste navegador, por até 7 dias, e o chat aberto aqui já as usa.
            </p>
          )}
        </div>
        <button type="button" disabled={!dados} onClick={() => setRestaurando(true)} className={botaoSecundario}>
          Restaurar dados iniciais
        </button>
      </div>

      <nav aria-label="Seções do dashboard" className="mt-6 overflow-x-auto border-b border-line">
        <ul className="flex gap-1">
          {ABAS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={aba === item.id ? "page" : undefined}
                onClick={() => {
                  setAba(item.id);
                  setAviso("");
                }}
                className={`cursor-pointer whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  aba === item.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div aria-live="polite">
        {aviso && <p className="mt-4 rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink">{aviso}</p>}
        {erro && <p className="mt-4 rounded-xl bg-danger px-4 py-3 text-sm text-danger-ink">{erro}</p>}
      </div>

      <div className="mt-6">
        {!dados && !erro && <p className="text-sm text-muted">Carregando os dados.</p>}
        {dados && aba === "visao" && <VisaoGeral dados={dados} />}
        {dados && aba === "documentos" && <Documentos dados={dados} salvar={salvar} />}
        {dados && aba === "horarios" && <Horarios dados={dados} salvar={salvar} />}
        {dados && aba === "usuarios" && <Usuarios dados={dados} salvar={salvar} />}
        {dados && aba === "historico" && <Historico dados={dados} />}
      </div>

      {restaurando && (
        <ConfirmDialog
          title="Restaurar os dados iniciais?"
          text="Usuários, documentos, horários e histórico voltam ao estado original. As alterações feitas aqui serão desfeitas."
          confirmLabel="Restaurar"
          onCancel={() => setRestaurando(false)}
          onConfirm={() => {
            setRestaurando(false);
            void salvar({ acao: "restaurar" }).then((falha) => {
              if (falha) setErro(falha);
              else setAviso("Dados iniciais restaurados.");
            });
          }}
        />
      )}
    </main>
  );
}

function VisaoGeral({ dados }: { dados: RespostaPainel }) {
  const { documentos, metricas, historico } = dados;
  const conta = (acao: string) => metricas.filter((m) => m.acao === acao).length;
  const tempos = metricas
    .filter((m) => m.modelo && m.acao !== "error")
    .map((m) => m.latencyMs)
    .sort((a, b) => a - b);
  const meio = Math.floor(tempos.length / 2);
  const mediana = tempos.length ? (tempos.length % 2 ? tempos[meio] : (tempos[meio - 1] + tempos[meio]) / 2) : null;

  const pontos = metricas
    .filter((m) => m.modelo && m.acao !== "error")
    .slice(-20)
    .map((m) => ({
      quando: dataHora(m.em),
      segundos: m.latencyMs / 1000,
      detalhe: `${ACOES[m.acao] ?? m.acao}, ${perfilDe(m.perfil)}`,
    }));
  // Os oito com mais documentos; os demais somados, para o gráfico não crescer sem limite.
  const ordenados = dados.usuarios
    .map((u) => ({ rotulo: u.nome, valor: documentos.filter((d) => d.donoId === u.id && d.publicado).length }))
    .sort((a, b) => b.valor - a.valor);
  const resto = ordenados.slice(8).reduce((soma, u) => soma + u.valor, 0);
  const porUsuario = [...ordenados.slice(0, 8), ...(resto > 0 ? [{ rotulo: "Outros usuários", valor: resto }] : [])];

  const numeros: [string, string | number][] = [
    ["Perguntas no chat", metricas.length],
    ["Documentos entregues", conta("document_link")],
    ["Tempo mediano", mediana === null ? "sem dados" : `${(mediana / 1000).toFixed(1).replace(".", ",")} s`],
    ["Dados de saúde barrados", conta("refused_sensitive_rule")],
    ["Falhas", conta("error")],
    ["Documentos publicados", documentos.filter((d) => d.publicado).length],
    ["Rascunhos", documentos.filter((d) => !d.publicado).length],
    ["Usuários com acesso", dados.usuarios.filter((u) => u.ativo).length],
  ];

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">
        Origem das perguntas: {metricas.filter((m) => m.teste).length} de testes automáticos e{" "}
        {metricas.filter((m) => !m.teste).length} feitas no chat.
      </p>
      <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-4">
        {numeros.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex flex-col-reverse gap-1 border-b border-r border-line p-4">
            <dt className="text-sm text-muted">{rotulo}</dt>
            <dd className="text-2xl font-extrabold tabular-nums text-ink">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <GraficoTempos pontos={pontos} />
        <GraficoBarras
          titulo="Resultado das perguntas"
          vazio="Nenhuma pergunta ainda."
          dados={Object.entries(ACOES).map(([acao, rotulo]) => ({ rotulo, valor: conta(acao) }))}
        />
        <GraficoBarras
          titulo="Perguntas por perfil"
          vazio="Nenhuma pergunta ainda."
          dados={[...PERFIS, null].map((perfil) => ({
            rotulo: perfilDe(perfil),
            valor: metricas.filter((m) => m.perfil === perfil).length,
          }))}
        />
        <GraficoBarras
          titulo="Documentos publicados por usuário"
          vazio="Nenhum documento publicado."
          dados={porUsuario}
        />
        <Painel titulo="Últimas interações do chat">
          {metricas.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma pergunta ainda. Use o chat e volte aqui.</p>
          ) : (
            <ul className="divide-y divide-line">
              {metricas
                .slice(-8)
                .reverse()
                .map((m, index) => (
                  <li key={`${m.em}-${index}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
                    <span className="font-semibold text-ink">{ACOES[m.acao] ?? m.acao}</span>
                    <span className="text-muted">
                      {m.teste ? "Teste, " : ""}
                      {perfilDe(m.perfil)}, {(m.latencyMs / 1000).toFixed(1).replace(".", ",")} s,{" "}
                      {dataHora(m.em)}
                    </span>
                  </li>
                ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">O texto das mensagens não é guardado no painel.</p>
        </Painel>
        <Painel titulo="Últimas alterações da secretaria">
          <ListaHistorico itens={historico.slice(0, 5)} />
        </Painel>
      </div>
    </div>
  );
}

function Historico({ dados }: { dados: RespostaPainel }) {
  const [busca, setBusca] = useState("");
  // Busca pelo que foi alterado, pelo resumo da alteração e pela data e hora mostradas.
  const lista = dados.historico.filter((item) => combina(busca, [item.alvo, item.resumo, dataHora(item.em)]));

  if (dados.historico.length === 0) {
    return (
      <Painel titulo="Histórico de alterações">
        <ListaHistorico itens={[]} />
      </Painel>
    );
  }

  return (
    <Painel titulo="Histórico de alterações">
      <Busca
        rotulo="Buscar alteração"
        valor={busca}
        aoMudar={setBusca}
        placeholder="Nome, documento, curso ou data"
        total={dados.historico.length}
        achados={lista.length}
        contagem={["registradas", "encontradas"]}
      >
        <div className="mt-2">
          <ListaHistorico itens={lista} />
        </div>
      </Busca>
    </Painel>
  );
}

function ListaHistorico({ itens }: { itens: RespostaPainel["historico"] }) {
  if (itens.length === 0) return <p className="text-sm text-muted">Nenhuma alteração registrada.</p>;
  return (
    <ul className="divide-y divide-line">
      {itens.map((item, index) => (
        <li key={`${item.em}-${index}`} className="py-3 text-sm">
          <div className="flex flex-wrap justify-between gap-x-4">
            <span className="font-semibold text-ink">{item.alvo}</span>
            <time dateTime={item.em} className="text-muted">
              {dataHora(item.em)}
            </time>
          </div>
          <p className="mt-1 break-words text-muted">{item.resumo}</p>
        </li>
      ))}
    </ul>
  );
}
