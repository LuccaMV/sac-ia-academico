"use client";

import { useState, type FormEvent } from "react";
import type { Salvar } from "@/components/dashboard/Dashboard";
import { botaoPrincipal, botaoSecundario, Campo, campo, dataBr, Painel } from "@/components/dashboard/ui";
import { StatusChip } from "@/components/StatusChip";
import type { DocumentoPainel, RespostaPainel } from "@/lib/painel-tipos";

function hoje(): string {
  const agora = new Date();
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function Documentos({ dados, salvar }: { dados: RespostaPainel; salvar: Salvar }) {
  const [pessoa, setPessoa] = useState("");
  const [aberto, setAberto] = useState<"novo" | string | null>(null);
  const nome = (id: string) => dados.usuarios.find((u) => u.id === id)?.nome ?? "Sem usuário";
  const lista = dados.documentos.filter((d) => !pessoa || d.donoId === pessoa);
  const editado = dados.documentos.find((d) => d.id === aberto);

  if (aberto) {
    return (
      <Painel titulo={editado ? "Editar documento" : "Novo documento"}>
        <Formulario
          documento={editado}
          donoInicial={pessoa}
          dados={dados}
          salvar={salvar}
          fechar={() => setAberto(null)}
        />
      </Painel>
    );
  }

  return (
    <Painel
      titulo="Documentos"
      acao={
        <button type="button" onClick={() => setAberto("novo")} className={botaoPrincipal}>
          Novo documento
        </button>
      }
    >
      <Campo rotulo="Usuário" className="max-w-xs">
        <select value={pessoa} onChange={(event) => setPessoa(event.target.value)} className={campo}>
          <option value="">Todos</option>
          {dados.usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </select>
      </Campo>
      {lista.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nenhum documento para este usuário.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {lista.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold text-ink">{d.titulo}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {nome(d.donoId)}, emitido em {dataBr(d.emitidoEm)}
                  {d.cargaHoraria !== null && `, ${d.cargaHoraria} horas`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusChip tone={d.publicado ? "source" : "warn"} label={d.publicado ? "Publicado" : "Rascunho"} />
                <button type="button" onClick={() => setAberto(d.id)} aria-label={`Editar ${d.titulo}`} className={botaoSecundario}>
                  Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}

function Formulario({
  documento,
  donoInicial,
  dados,
  salvar,
  fechar,
}: {
  documento?: DocumentoPainel;
  donoInicial: string;
  dados: RespostaPainel;
  salvar: Salvar;
  fechar: () => void;
}) {
  const [donoId, setDonoId] = useState(documento?.donoId ?? donoInicial);
  const [titulo, setTitulo] = useState(documento?.titulo ?? "");
  const [emitidoEm, setEmitidoEm] = useState(documento?.emitidoEm ?? hoje);
  const [horas, setHoras] = useState(documento?.cargaHoraria?.toString() ?? "");
  const [texto, setTexto] = useState(documento?.texto ?? "");
  const [publicado, setPublicado] = useState(documento?.publicado ?? true);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(event: FormEvent) {
    event.preventDefault();
    setEnviando(true);
    const entrada = { donoId, titulo, emitidoEm, cargaHoraria: horas === "" ? null : Number(horas), texto, publicado };
    const falha = await salvar(
      documento
        ? { acao: "editar_documento", id: documento.id, documento: entrada }
        : { acao: "criar_documento", documento: entrada },
    );
    setEnviando(false);
    if (falha) setErro(falha);
    else fechar();
  }

  return (
    <form onSubmit={(event) => void enviar(event)} className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Usuário">
        <select required value={donoId} onChange={(event) => setDonoId(event.target.value)} className={campo}>
          <option value="">Escolha</option>
          {dados.usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Data de emissão">
        <input required type="date" value={emitidoEm} onChange={(event) => setEmitidoEm(event.target.value)} className={campo} />
      </Campo>
      <Campo rotulo="Título" className="sm:col-span-2">
        <input
          required
          minLength={3}
          maxLength={90}
          value={titulo}
          onChange={(event) => setTitulo(event.target.value)}
          placeholder="Declaração de carga horária 2026/2"
          className={campo}
        />
      </Campo>
      <Campo rotulo="Carga horária, em horas (opcional)">
        <input
          type="number"
          min={1}
          max={9999}
          step={1}
          value={horas}
          onChange={(event) => setHoras(event.target.value)}
          placeholder="200"
          className={campo}
        />
      </Campo>
      <Campo rotulo="Situação">
        <select value={publicado ? "sim" : "nao"} onChange={(event) => setPublicado(event.target.value === "sim")} className={campo}>
          <option value="sim">Publicado: o chat entrega</option>
          <option value="nao">Rascunho: o chat não mostra</option>
        </select>
      </Campo>
      <Campo rotulo="Texto do documento (opcional)" className="sm:col-span-2">
        <textarea
          rows={4}
          maxLength={600}
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
          className={`${campo} h-auto py-2 leading-relaxed`}
        />
      </Campo>
      <p role="alert" className="text-sm text-danger-ink empty:hidden sm:col-span-2">
        {erro}
      </p>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={enviando} className={botaoPrincipal}>
          {documento ? "Salvar alterações" : "Criar documento"}
        </button>
        <button type="button" onClick={fechar} className={botaoSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
