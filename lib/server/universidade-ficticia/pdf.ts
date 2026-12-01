import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { MARK_BODY_PATH, MARK_FLAP_PATH } from "@/components/brand/BrandMark";
import type { DocumentoPainel } from "@/lib/painel-tipos";
import type { UsuarioFicticio } from "./dados";

// Gera o PDF do documento fictício. O aviso de simulação aparece no topo, na marca-d'água e no rodapé.

const MARINHO = rgb(4 / 255, 67 / 255, 110 / 255);
const CIANO = rgb(0, 171 / 255, 197 / 255);
const TINTA = rgb(6 / 255, 26 / 255, 43 / 255);
const CINZA = rgb(91 / 255, 107 / 255, 120 / 255);
const BRANCO = rgb(1, 1, 1);

const A4: [number, number] = [595.28, 841.89];
const MARGEM = 56;

const PERFIL: Record<UsuarioFicticio["perfil"], string> = {
  aluno: "Estudante",
  docente: "Docente",
  funcionario: "Funcionário",
};

function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  // Palavra maior que a linha é partida para não sair da página.
  const partes = texto.split(" ").flatMap((palavra) => palavra.match(/.{1,60}/g) ?? []);
  for (const palavra of partes) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (atual && fonte.widthOfTextAtSize(tentativa, tamanho) > largura) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = tentativa;
    }
  }
  return atual ? [...linhas, atual] : linhas;
}

function dataBr(iso: string): string {
  return iso.split("-").reverse().join("/");
}

type DocumentoPdf = Pick<DocumentoPainel, "id" | "titulo" | "emitidoEm"> & Partial<Pick<DocumentoPainel, "cargaHoraria" | "texto">>;

// As fontes padrão do PDF só têm caracteres latinos: aspas curvas viram retas e o resto sai.
function limpar(texto: string): string {
  return texto
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\n\x20-\x7e\u00a0-\u00ff]/g, "")
    .replace(/[ \t]+/g, " ");
}

export async function gerarPdf(original: DocumentoPdf, dono: UsuarioFicticio | undefined): Promise<Uint8Array> {
  const documento = { ...original, titulo: limpar(original.titulo).trim(), texto: limpar(original.texto ?? "") };
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${documento.titulo} (documento simulado)`);
  pdf.setSubject("Documento simulado, sem validade");
  pdf.setLanguage("pt-BR");
  const pagina = pdf.addPage(A4);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [largura, altura] = A4;
  const util = largura - 2 * MARGEM;

  pagina.drawText("SIMULADO", {
    x: 120,
    y: 210,
    size: 92,
    font: negrito,
    color: MARINHO,
    opacity: 0.06,
    rotate: degrees(45),
  });

  // Cabeçalho com o canto dobrado da marca.
  pagina.drawRectangle({ x: 0, y: altura - 118, width: largura, height: 118, color: MARINHO });
  pagina.drawSvgPath("M0 0 L46 46 L46 0 Z", { x: largura - 46, y: altura, color: BRANCO });
  pagina.drawSvgPath("M0 0 L46 46 H8 Q0 46 0 38 Z", { x: largura - 46, y: altura, color: CIANO });
  pagina.drawSvgPath(MARK_BODY_PATH, { x: MARGEM - 4, y: altura - 36, scale: 0.4, color: BRANCO });
  pagina.drawSvgPath(MARK_FLAP_PATH, { x: MARGEM - 4, y: altura - 36, scale: 0.4, color: CIANO });
  pagina.drawText("Universidade Fictícia", { x: MARGEM + 58, y: altura - 58, size: 18, font: negrito, color: BRANCO });
  pagina.drawText("Dados de teste do SAC IA Acadêmico", { x: MARGEM + 58, y: altura - 77, size: 10, font: normal, color: BRANCO });

  let y = altura - 152;
  pagina.drawText("Documento simulado para testes. Não tem validade.", { x: MARGEM, y, size: 10, font: negrito, color: MARINHO });
  y -= 44;
  for (const linha of quebrar(documento.titulo, negrito, 24, util)) {
    pagina.drawText(linha, { x: MARGEM, y, size: 24, font: negrito, color: TINTA });
    y -= 31;
  }
  y -= 18;

  const texto = dono
    ? `Este documento simulado está vinculado a ${dono.nome}, usuário fictício criado para demonstrar a entrega de documentos pelo assistente.`
    : "Este documento simulado demonstra a entrega de documentos pelo assistente.";
  for (const linha of quebrar(texto, normal, 12, util)) {
    pagina.drawText(linha, { x: MARGEM, y, size: 12, font: normal, color: TINTA });
    y -= 19;
  }
  if (documento.texto) {
    y -= 8;
    for (const paragrafo of documento.texto.split("\n").filter((linha) => linha.trim()).slice(0, 8)) {
      for (const linha of quebrar(paragrafo, normal, 11, util)) {
        if (y < 330) break;
        pagina.drawText(linha, { x: MARGEM, y, size: 11, font: normal, color: TINTA });
        y -= 16;
      }
    }
  }
  y -= 22;

  const campos: [string, string][] = [
    ...(dono
      ? ([
          ["Nome", dono.nome],
          ...(dono.matricula ? [["Matrícula", dono.matricula]] : []),
          ["Perfil", PERFIL[dono.perfil]],
          ["Câmpus", dono.campus],
          ...(dono.curso ? [["Curso", dono.curso]] : []),
        ] as [string, string][])
      : []),
    ...(documento.cargaHoraria ? ([["Carga horária", `${documento.cargaHoraria} horas`]] as [string, string][]) : []),
    ["Emitido em", dataBr(documento.emitidoEm)],
    ["Código", documento.id],
  ];
  for (const [rotulo, valor] of campos) {
    pagina.drawText(rotulo, { x: MARGEM, y, size: 11, font: normal, color: CINZA });
    pagina.drawText(valor, { x: MARGEM + 110, y, size: 11, font: negrito, color: TINTA });
    pagina.drawLine({
      start: { x: MARGEM, y: y - 10 },
      end: { x: largura - MARGEM, y: y - 10 },
      thickness: 0.6,
      color: rgb(0.85, 0.9, 0.92),
    });
    y -= 30;
  }

  let rodape = 70;
  const aviso =
    "Pessoas, matrículas e documentos são inventados. Este arquivo foi gerado pelo protótipo do SAC IA Acadêmico e não comprova vínculo com nenhuma instituição.";
  for (const linha of quebrar(aviso, normal, 9, util)) {
    pagina.drawText(linha, { x: MARGEM, y: rodape, size: 9, font: normal, color: CINZA });
    rodape -= 13;
  }

  return pdf.save();
}
