// Concordância entre avaliadores: proporção de acordo e Kappa de Cohen (Cohen, 1960),
// interpretado pela escala de Landis e Koch (1977). Uso:
//   node evaluation/kappa.mjs evaluation/resultados/<rotulo>/planilha_avaliador_lucca.csv evaluation/resultados/<rotulo>/planilha_avaliador_rafael.csv
// Também aceita vereditos_automaticos.csv como um dos lados, para comparar humano e critério automático.

import { readFile } from "node:fs/promises";

const CATEGORIES = ["correta", "parcial", "incorreta"];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ";") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

async function readVerdicts(file) {
  const rows = parseCsv((await readFile(file, "utf8")).replace(/^﻿/, ""));
  const [header, ...data] = rows;
  const idIndex = header.indexOf("id");
  const verdictIndex = header.findIndex((h) => h.startsWith("veredito"));
  const map = new Map();
  for (const row of data) {
    const verdict = (row[verdictIndex] ?? "").trim().toLowerCase();
    if (row[idIndex] && CATEGORIES.includes(verdict)) map.set(row[idIndex], verdict);
  }
  return map;
}

function landisKoch(kappa) {
  if (kappa < 0) return "pobre";
  if (kappa <= 0.2) return "leve";
  if (kappa <= 0.4) return "razoável";
  if (kappa <= 0.6) return "moderada";
  if (kappa <= 0.8) return "substancial";
  return "quase perfeita";
}

const [fileA, fileB] = process.argv.slice(2);
if (!fileA || !fileB) {
  console.error("Uso: node evaluation/kappa.mjs <planilha_a.csv> <planilha_b.csv>");
  process.exit(1);
}

const a = await readVerdicts(fileA);
const b = await readVerdicts(fileB);
const ids = [...a.keys()].filter((id) => b.has(id));
if (!ids.length) {
  console.error("Nenhum cenário com veredito válido nas duas planilhas.");
  process.exit(1);
}

const n = ids.length;
const agree = ids.filter((id) => a.get(id) === b.get(id)).length;
const po = agree / n;
const pe = CATEGORIES.reduce((sum, c) => {
  const pa = ids.filter((id) => a.get(id) === c).length / n;
  const pb = ids.filter((id) => b.get(id) === c).length / n;
  return sum + pa * pb;
}, 0);
const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);

console.log(`Cenários comparados: ${n}`);
console.log(`Concordância observada: ${(po * 100).toFixed(1)}% (${agree}/${n})`);
console.log(`Concordância esperada ao acaso: ${(pe * 100).toFixed(1)}%`);
console.log(`Kappa de Cohen: ${kappa.toFixed(3)} (${landisKoch(kappa)})`);
const divergent = ids.filter((id) => a.get(id) !== b.get(id));
if (divergent.length) console.log(`Divergências: ${divergent.map((id) => `${id} (${a.get(id)} x ${b.get(id)})`).join(", ")}`);
