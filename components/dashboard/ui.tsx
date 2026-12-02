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

// Minúsculas e sem acento, para a busca achar "Fabio" ao digitar "fábio" e vice-versa.
export const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Todas as palavras digitadas precisam aparecer em algum dos textos do item.
export function combina(busca: string, textos: (string | null | undefined)[]): boolean {
  const alvo = normalizar(textos.filter(Boolean).join(" "));
  return normalizar(busca)
    .split(/\s+/)
    .filter(Boolean)
    .every((palavra) => alvo.includes(palavra));
}

// "cadastrados" vira "cadastrado" quando a contagem é 1.
const singular = (palavra: string, quantidade: number) => (quantidade === 1 ? palavra.replace(/s$/, "") : palavra);

// Campo de busca: a lista começa completa e vai diminuindo conforme o texto digitado.
export function Busca({
  rotulo,
  valor,
  aoMudar,
  placeholder,
  total,
  achados,
  contagem = ["cadastrados", "encontrados"],
  children,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  placeholder: string;
  total: number;
  achados: number;
  // Palavras da contagem, para concordar com o que é listado (ex.: "registradas", "encontradas").
  contagem?: [total: string, achados: string];
  children: ReactNode;
}) {
  const buscando = valor.trim() !== "";
  return (
    <div>
      <Campo rotulo={rotulo} className="max-w-md">
        <input
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={valor}
          onChange={(event) => aoMudar(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") aoMudar("");
          }}
          placeholder={placeholder}
          className={campo}
        />
      </Campo>
      <p aria-live="polite" className="mt-2 text-sm text-muted">
        {!buscando
          ? `${total} ${singular(contagem[0], total)}.`
          : achados === 0
            ? "Nada encontrado."
            : `${achados} de ${total} ${singular(contagem[1], achados)}.`}
      </p>
      {achados > 0 && children}
    </div>
  );
}

export const dataBr =(iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
