"use client";

import type { UsuarioSessao } from "@/components/SessionEntry";

const PERFIL: Record<string, string> = { aluno: "aluno", docente: "docente", funcionario: "funcionário" };

// Quem está na conversa e o botão que volta à tela de entrada (components/SessionEntry.tsx).
export function SessionSelector({
  usuario,
  disabled = false,
  onExit,
}: {
  usuario: UsuarioSessao | null;
  disabled?: boolean;
  onExit: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span
        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
          usuario ? "border-accent bg-accent-soft text-accent-ink" : "border-line bg-surface text-muted"
        }`}
      >
        {usuario ? `${usuario.nome} · ${PERFIL[usuario.perfil] ?? usuario.perfil} · ${usuario.campus}` : "Sem matrícula"}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={onExit}
        className="h-8 cursor-pointer rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink transition enabled:hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        {usuario ? "Sair" : "Entrar"}
      </button>
    </div>
  );
}
