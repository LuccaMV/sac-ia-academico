"use client";

import { useState, type FormEvent } from "react";
import type { Salvar } from "@/components/dashboard/Dashboard";
import { botaoPrincipal, botaoSecundario, Busca, Campo, campo, combina, Painel } from "@/components/dashboard/ui";
import { StatusChip } from "@/components/StatusChip";
import { CAMPUS_LABELS, CAMPUS_OPTIONS, COURSES_BY_CAMPUS, isCampus, type Campus } from "@/lib/academic-context";
import { PERFIL_LABEL, PERFIS, type Perfil, type RespostaPainel, type UsuarioPainel } from "@/lib/painel-tipos";

export function Usuarios({ dados, salvar }: { dados: RespostaPainel; salvar: Salvar }) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const editado = dados.usuarios.find((u) => u.id === aberto);
  // Busca pelo nome, matrícula, perfil, curso e câmpus.
  const lista = dados.usuarios.filter((u) => combina(busca, [u.nome, u.matricula, PERFIL_LABEL[u.perfil], u.curso, u.campus]));

  if (aberto) {
    return (
      <Painel titulo={editado ? "Editar usuário" : "Novo usuário"}>
        <Formulario usuario={editado} salvar={salvar} fechar={() => setAberto(null)} />
      </Painel>
    );
  }

  return (
    <Painel
      titulo="Usuários"
      acao={
        <button type="button" onClick={() => setAberto("novo")} className={botaoPrincipal}>
          Novo usuário
        </button>
      }
    >
      <Busca
        rotulo="Buscar usuário"
        valor={busca}
        aoMudar={setBusca}
        placeholder="Nome, matrícula, curso ou câmpus"
        total={dados.usuarios.length}
        achados={lista.length}
      >
        <ul className="mt-2 divide-y divide-line">
          {lista.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold text-ink">{u.nome}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {PERFIL_LABEL[u.perfil]}, {u.curso ? `${u.curso}, ` : ""}
                  {u.campus}. Documentos: {dados.documentos.filter((d) => d.donoId === u.id && d.publicado).length}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold tabular-nums text-ink">{u.matricula ?? "Sem matrícula"}</span>
                <StatusChip tone={u.ativo ? "source" : "neutral"} label={u.ativo ? "Com acesso" : "Sem acesso"} />
                <button type="button" onClick={() => setAberto(u.id)} aria-label={`Editar ${u.nome}`} className={botaoSecundario}>
                  Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Busca>
    </Painel>
  );
}

function Formulario({ usuario, salvar, fechar }: { usuario?: UsuarioPainel; salvar: Salvar; fechar: () => void }) {
  const [nome, setNome] = useState(usuario?.nome ?? "");
  const [perfil, setPerfil] = useState<Perfil>(usuario?.perfil ?? "aluno");
  const [campus, setCampus] = useState<Campus>(isCampus(usuario?.campus) ? usuario.campus : "Alfenas");
  const [curso, setCurso] = useState(usuario?.curso ?? "");
  const [ativo, setAtivo] = useState(usuario?.ativo ?? true);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(event: FormEvent) {
    event.preventDefault();
    setEnviando(true);
    const entrada = { nome, perfil, campus, curso: perfil === "aluno" ? curso : "", ativo };
    const falha = await salvar(
      usuario ? { acao: "editar_usuario", id: usuario.id, usuario: entrada } : { acao: "criar_usuario", usuario: entrada },
    );
    setEnviando(false);
    if (falha) setErro(falha);
    else fechar();
  }

  return (
    <form onSubmit={(event) => void enviar(event)} className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Nome" className="sm:col-span-2">
        <input
          required
          minLength={3}
          maxLength={80}
          autoComplete="off"
          value={nome}
          onChange={(event) => setNome(event.target.value)}
          className={campo}
        />
      </Campo>
      <Campo rotulo="Perfil">
        <select
          value={perfil}
          disabled={Boolean(usuario)}
          onChange={(event) => setPerfil(event.target.value as Perfil)}
          className={`${campo} disabled:opacity-60`}
        >
          {PERFIS.map((item) => (
            <option key={item} value={item}>
              {PERFIL_LABEL[item]}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Câmpus">
        <select
          value={campus}
          onChange={(event) => {
            if (!isCampus(event.target.value)) return;
            setCampus(event.target.value);
            if (!COURSES_BY_CAMPUS[event.target.value].includes(curso)) setCurso("");
          }}
          className={campo}
        >
          {CAMPUS_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {CAMPUS_LABELS[item]}
            </option>
          ))}
        </select>
      </Campo>
      {perfil === "aluno" && (
        <Campo rotulo="Curso">
          <select required value={curso} onChange={(event) => setCurso(event.target.value)} className={campo}>
            <option value="">Escolha</option>
            {COURSES_BY_CAMPUS[campus].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Acesso ao chat">
        <select value={ativo ? "sim" : "nao"} onChange={(event) => setAtivo(event.target.value === "sim")} className={campo}>
          <option value="sim">Com acesso</option>
          <option value="nao">Sem acesso</option>
        </select>
      </Campo>
      <p className="text-sm text-muted sm:col-span-2">
        {usuario?.matricula
          ? `Matrícula: ${usuario.matricula}. O perfil não muda, porque define a matrícula.`
          : "Com acesso, a matrícula é criada ao salvar. Não use dados de pessoas reais."}
      </p>
      <p role="alert" className="text-sm text-danger-ink empty:hidden sm:col-span-2">
        {erro}
      </p>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={enviando} className={botaoPrincipal}>
          {usuario ? "Salvar alterações" : "Criar usuário"}
        </button>
        <button type="button" onClick={fechar} className={botaoSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
