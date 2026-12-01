import type { ReactNode } from "react";

export const campo =
  "h-10 w-full min-w-0 rounded-xl border border-line bg-page px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/15";

const botaoBase =
  "h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
export const botaoPrincipal = `${botaoBase} bg-accent text-tinta enabled:hover:brightness-110`;
export const botaoSecundario = `${botaoBase} border border-line bg-surface text-ink enabled:hover:border-accent`;

export function Campo({ rotulo, children, className = "" }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink ${className}`}>
      {rotulo}
      {children}
    </label>
  );
}

export function Painel({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export const dataBr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
