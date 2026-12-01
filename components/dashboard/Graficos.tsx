"use client";

import { useState } from "react";
import { Painel } from "@/components/dashboard/ui";

// Gráficos do dashboard: uma série por gráfico, uma cor só. O valor aparece em texto ao lado da marca.

export type Barra = { rotulo: string; valor: number };

export function GraficoBarras({ titulo, dados, vazio }: { titulo: string; dados: Barra[]; vazio: string }) {
  const maior = Math.max(1, ...dados.map((d) => d.valor));
  return (
    <Painel titulo={titulo}>
      {dados.every((d) => d.valor === 0) ? (
        <p className="text-sm text-muted">{vazio}</p>
      ) : (
        <ul className="grid gap-3">
          {dados.map((d) => (
            <li key={d.rotulo} title={`${d.rotulo}: ${d.valor}`} className="group">
              <span className="block break-words text-sm text-ink">{d.rotulo}</span>
              <span className="mt-1 flex items-center gap-2 border-l border-line">
                <span
                  aria-hidden
                  className="h-4 rounded-r bg-chart transition-[width,filter] duration-300 ease-soft group-hover:brightness-110"
                  style={{ width: d.valor === 0 ? 0 : `max(3px, calc((100% - 3rem) * ${d.valor / maior}))` }}
                />
                <span className="text-sm font-semibold tabular-nums text-ink">{d.valor}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}

export type Ponto = { quando: string; segundos: number; detalhe: string };

const seg = (valor: number) => `${valor.toFixed(1).replace(".", ",")} s`;

// Escala com números redondos: 0, metade e topo.
function topoDaEscala(maior: number): number {
  return [2, 4, 6, 10, 20, 30, 40, 60, 100].find((topo) => topo >= maior) ?? Math.ceil(maior / 100) * 100;
}

export function GraficoTempos({ pontos }: { pontos: Ponto[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const topo = topoDaEscala(Math.max(0, ...pontos.map((p) => p.segundos)));
  const lido = ativo !== null ? pontos[ativo] : undefined;

  return (
    <Painel titulo="Tempo das últimas respostas">
      {pontos.length === 0 ? (
        <p className="text-sm text-muted">Nenhuma resposta ainda. Use o chat para ver os tempos aqui.</p>
      ) : (
        <>
          <p className="min-h-10 text-sm text-muted">
            {lido ? (
              <>
                <strong className="text-base text-ink">{seg(lido.segundos)}</strong> {lido.detalhe}, {lido.quando}
              </>
            ) : (
              "Passe o mouse ou navegue com Tab para ver cada resposta, da mais antiga para a mais nova."
            )}
          </p>
          <div className="mt-2 flex gap-2">
            <div aria-hidden className="flex h-40 w-9 shrink-0 flex-col justify-between text-right text-xs tabular-nums text-muted">
              <span className="-translate-y-1/2">{topo} s</span>
              <span>{topo / 2} s</span>
              <span className="translate-y-1/2">0 s</span>
            </div>
            <div className="relative h-40 min-w-0 flex-1" onMouseLeave={() => setAtivo(null)}>
              <div aria-hidden className="absolute inset-x-0 top-0 border-t border-line" />
              <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-line" />
              <div aria-hidden className="absolute inset-x-0 bottom-0 border-t border-muted/50" />
              <ul className="relative flex h-full items-end gap-0.5">
                {pontos.map((p, index) => (
                  <li key={`${p.quando}-${index}`} className="flex h-full min-w-0 max-w-10 flex-1">
                    <button
                      type="button"
                      aria-label={`${seg(p.segundos)}, ${p.detalhe}, ${p.quando}`}
                      onMouseEnter={() => setAtivo(index)}
                      onFocus={() => setAtivo(index)}
                      onBlur={() => setAtivo(null)}
                      className="flex h-full w-full items-end justify-center focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span
                        className={`block w-full max-w-6 rounded-t bg-chart ${ativo !== null && ativo !== index ? "opacity-50" : ""}`}
                        style={{ height: `max(2px, ${(p.segundos / topo) * 100}%)` }}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <details className="mt-5 text-sm text-ink">
            <summary className="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-accent">
              Ver em tabela
            </summary>
            <table className="mt-2 w-full text-left">
              <thead className="text-muted">
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Tempo</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {pontos.map((p, index) => (
                  <tr key={`${p.quando}-${index}`}>
                    <td>{p.quando}</td>
                    <td>{p.detalhe}</td>
                    <td>{seg(p.segundos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </Painel>
  );
}
