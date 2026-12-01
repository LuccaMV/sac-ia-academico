"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { HalftoneHorizon } from "@/components/brand/HalftoneHorizon";

export type UsuarioSessao = { nome: string; perfil: string; campus: string; curso: string | null };

// Primeira tela do chat (DEC-019). Abrir a página encerra a sessão anterior, para ninguém começar
// com o usuário de outra pessoa. O servidor confere o número e grava o cookie assinado.
export function SessionEntry({ onEnter }: { onEnter: (usuario: UsuarioSessao | null) => void }) {
  const [pronto, setPronto] = useState(false);
  const [matricula, setMatricula] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch("/api/sessao", { method: "DELETE" })
      .then((resposta) => {
        if (!ativo) return;
        if (resposta.ok) setPronto(true);
        else setErro("Não foi possível iniciar. Recarregue a página.");
      })
      .catch(() => {
        if (ativo) setErro("Não foi possível iniciar. Confira a conexão e recarregue a página.");
      });
    return () => {
      ativo = false;
    };
  }, []);

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (enviando || !pronto) return;
    if (!matricula) {
      setErro("Digite sua matrícula ou código de funcionário.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/sessao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricula }),
      });
      const corpo: { usuario?: UsuarioSessao; error?: string } = await resposta.json();
      if (resposta.ok && corpo.usuario) {
        onEnter(corpo.usuario);
        return;
      }
      setErro(corpo.error ?? "Não foi possível entrar. Tente de novo.");
    } catch {
      setErro("Não foi possível entrar. Tente de novo.");
    }
    setEnviando(false);
  }

  return (
    <main className="flex flex-1 flex-col overflow-y-auto px-4 py-6">
      <div className="m-auto grid w-full max-w-3xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_18px_40px_rgba(6,26,43,0.16)] sm:grid-cols-2">
        <div className="relative min-h-40 overflow-hidden bg-tinta text-white sm:min-h-[26rem]">
          <HalftoneHorizon className="absolute inset-0 h-full w-full" />
          <div className="relative flex h-full flex-col justify-between gap-8 p-6 sm:p-8">
            <BrandMark size={32} body="#FFFFFF" flap="#00ABC5" />
            <p className="text-4xl font-extrabold leading-[0.98] tracking-[-0.035em]">
              Resposta
              <br />
              com fonte.
            </p>
          </div>
        </div>
        <form onSubmit={(event) => void entrar(event)} noValidate className="flex flex-col justify-center p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">Identifique-se para começar</h1>
          <label htmlFor="matricula" className="mt-5 text-sm font-semibold text-ink">
            Insira sua matrícula ou código de funcionário
          </label>
          <input
            id="matricula"
            value={matricula}
            onChange={(event) => {
              setMatricula(event.target.value.replace(/\D/g, ""));
              setErro("");
            }}
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
            placeholder="Somente números"
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? "matricula-erro" : undefined}
            className="mt-2 h-12 w-full rounded-xl border border-line bg-page px-4 text-base text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
          <p id="matricula-erro" role="alert" className="mt-2 text-sm text-danger-ink empty:hidden">
            {erro}
          </p>
          <button
            type="submit"
            disabled={!pronto || enviando}
            className="mt-4 h-12 cursor-pointer rounded-xl bg-accent font-bold text-tinta transition enabled:hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? "Entrando" : "Entrar"}
          </button>
          <button
            type="button"
            disabled={!pronto || enviando}
            onClick={() => onEnter(null)}
            className="mt-2 h-11 cursor-pointer rounded-xl text-sm font-semibold text-accent-ink hover:underline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continuar sem matrícula, só para dúvidas
          </button>
        </form>
      </div>
    </main>
  );
}
