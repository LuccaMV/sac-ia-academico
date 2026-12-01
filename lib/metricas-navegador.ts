import type { MetricaPainel } from "./painel-tipos";

// Perguntas feitas neste navegador, para os gráficos do painel no site publicado. Só números e
// rótulos, sem o texto das mensagens. Não sai do navegador.

const CHAVE = "sac-painel-metricas";
const MAX = 200;

export function lerMetricasDoNavegador(): MetricaPainel[] {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(salvo) ? (salvo as MetricaPainel[]).filter((m) => typeof m?.em === "string" && typeof m.latencyMs === "number") : [];
  } catch {
    return [];
  }
}

export function guardarMetricaNoNavegador(metrica: Omit<MetricaPainel, "em">): void {
  try {
    const todas = [...lerMetricasDoNavegador(), { em: new Date().toISOString(), ...metrica }].slice(-MAX);
    localStorage.setItem(CHAVE, JSON.stringify(todas));
  } catch {
    // Sem armazenamento no navegador, o chat segue normalmente.
  }
}
