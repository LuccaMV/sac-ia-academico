import { buscarDocumentos, combinaPorInteiro, gerarLink } from "./universidade-ficticia/api";
import type { InteractionAction } from "./logger";
import { FINAL_REPLY, type ToolDeclaration } from "./llm/provider";

// Ferramentas de documento oferecidas ao modelo (DEC-005 e DEC-010). Nenhuma delas tem
// parâmetro de usuário: o servidor usa o identificador guardado na sessão.

export const DOCUMENT_TOOLS: ToolDeclaration[] = [
  {
    name: "buscar_documentos",
    description:
      "Lista os documentos já emitidos para o usuário da sessão atual (declarações, comprovantes, certificados). Não consulta documentos de outras pessoas.",
    parameters: {
      type: "object",
      properties: {
        consulta: {
          type: "string",
          description: "Tipo ou nome do documento pedido, por exemplo 'declaração de matrícula'. Vazio lista todos.",
        },
      },
      required: ["consulta"],
    },
  },
  {
    name: "gerar_link_documento",
    description:
      "Gera um link temporário para um documento do usuário da sessão. Use o identificador devolvido por buscar_documentos. O link é mostrado ao usuário pelo sistema, não por você.",
    parameters: {
      type: "object",
      properties: {
        documento_id: { type: "string", description: "Identificador do documento, devolvido por buscar_documentos." },
      },
      required: ["documento_id"],
    },
  },
];

export type ToolCallRecord = {
  name: string;
  status: "ok" | "sem_resultado" | "nao_encontrado" | "sem_sessao" | "ferramenta_desconhecida";
  results?: number;
};

export type DeliveredDocument = {
  titulo: string;
  url: string;
  expiraEm: string;
  documentoId: string;
};

export function createDocumentToolRunner(params: {
  usuarioId: string | null;
  segredo: string;
  validadeSegundos: number;
  // Mensagem do usuário, já anonimizada: o modelo às vezes esquece o período na consulta.
  mensagem?: string;
  onDelivered: (documento: DeliveredDocument) => void;
}) {
  const records: ToolCallRecord[] = [];
  const offered = new Set<string>();
  const delivered = new Set<string>();

  // Confere a posse e entrega. Na mesma mensagem, o mesmo documento só aparece uma vez.
  function entregar(usuarioId: string, documentoId: string): string | null {
    const result = gerarLink({
      usuarioId,
      documentoId,
      segredo: params.segredo,
      validadeSegundos: params.validadeSegundos,
    });
    if (!result.ok) return null;
    if (!delivered.has(documentoId)) {
      delivered.add(documentoId);
      params.onDelivered({
        titulo: result.documento.titulo,
        url: result.url,
        expiraEm: result.expiraEm,
        documentoId: result.documento.id,
      });
    }
    return result.documento.titulo;
  }

  async function run(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!params.usuarioId) {
      records.push({ name, status: "sem_sessao" });
      return { erro: "Ninguém entrou com a matrícula. Peça para o usuário entrar pelo botão Entrar, acima da caixa de mensagem." };
    }

    if (name === "buscar_documentos") {
      const consulta = typeof args.consulta === "string" ? args.consulta : "";
      const achados = buscarDocumentos(params.usuarioId, consulta);
      const periodo = params.mensagem?.match(/\b20\d{2}\/[12]\b/)?.[0];
      const doPeriodo = periodo ? achados.filter((documento) => documento.titulo.includes(periodo)) : [];
      const documentos = doPeriodo.length > 0 ? doPeriodo : achados;
      documentos.forEach((documento) => offered.add(documento.id));
      records.push({ name, status: documentos.length ? "ok" : "sem_resultado", results: documentos.length });
      // Com um só documento compatível, o servidor entrega na hora, sem depender do modelo.
      const [unico] = documentos;
      if (documentos.length === 1 && combinaPorInteiro(unico.id, consulta) && entregar(params.usuarioId, unico.id)) {
        records.push({ name: "entrega_automatica", status: "ok" });
        return {
          status: "entregue",
          titulo: unico.titulo,
          [FINAL_REPLY]: `Aqui está: ${unico.titulo}. Abra o PDF abaixo; o link expira em poucos minutos.`,
        };
      }
      if (documentos.length > 1) {
        const lista = documentos.map((d) => `- ${d.titulo}`).join("\n");
        return {
          documentos: documentos.map((d) => ({ id: d.id, titulo: d.titulo, emitido_em: d.emitidoEm })),
          [FINAL_REPLY]: `Encontrei ${documentos.length} documentos:\n\n${lista}\n\nQual deles você quer receber?`,
        };
      }
      return documentos.length
        ? { documentos: documentos.map((d) => ({ id: d.id, titulo: d.titulo, emitido_em: d.emitidoEm })) }
        : { documentos: [], mensagem: "Nenhum documento compatível encontrado para o usuário da sessão." };
    }

    if (name === "gerar_link_documento") {
      const documentoId = typeof args.documento_id === "string" ? args.documento_id : "";
      const titulo = entregar(params.usuarioId, documentoId);
      if (!titulo) {
        records.push({ name, status: "nao_encontrado" });
        return { status: "nao_encontrado", mensagem: "Documento não encontrado para o usuário da sessão." };
      }
      records.push({ name, status: "ok" });
      // O link vai para a interface por outro caminho; o modelo só recebe a confirmação.
      return {
        status: "link_gerado",
        titulo,
        [FINAL_REPLY]: `Aqui está: ${titulo}. Abra o PDF abaixo; o link expira em poucos minutos.`,
      };
    }

    records.push({ name, status: "ferramenta_desconhecida" });
    return { erro: `Ferramenta desconhecida: ${name}` };
  }

  return { run, records, offered };
}

// Ação registrada no log, derivada do que o servidor executou, e não do texto do modelo.
export function classifyAction(params: {
  records: ToolCallRecord[];
  blockedBySensitiveRule?: boolean;
  failed?: boolean;
}): InteractionAction {
  const { records, blockedBySensitiveRule = false, failed = false } = params;
  if (failed) return "error";
  if (blockedBySensitiveRule) return "refused_sensitive_rule";
  if (records.some((r) => (r.name === "gerar_link_documento" || r.name === "entrega_automatica") && r.status === "ok")) return "document_link";

  const searches = records.filter((r) => r.name === "buscar_documentos");
  const lastSearch = searches.at(-1);
  if (lastSearch?.status === "ok" && (lastSearch.results ?? 0) > 1) return "disambiguation";
  if (
    lastSearch?.status === "sem_resultado" ||
    records.some((r) => r.name === "gerar_link_documento" && r.status === "nao_encontrado")
  ) {
    return "document_not_found";
  }
  return "answer";
}
