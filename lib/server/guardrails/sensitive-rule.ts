// Regra de dados pessoais sensíveis aplicada antes do modelo (LGPD, art. 5º, II).
// Só padrões de alta confiança: a pessoa revela um dado de saúde dela mesma.
// Perguntas sobre procedimentos ("como peço abono com atestado?") passam, porque
// o assistente precisa responder sobre as regras da instituição.

export type SensitiveCheck = { blocked: false } | { blocked: true; reason: string };

const NORMALIZE = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const CONDICOES =
  "(?:hiv|aids|cancer|depressao|ansiedade|transtorno\\s+\\w+|esquizofrenia|bipolaridade|tdah|autismo|epilepsia|diabetes|tuberculose|hepatite|sindrome\\s+de\\s+\\w+)";

const RULES: { reason: string; pattern: RegExp }[] = [
  // Código da Classificação Internacional de Doenças, como "CID F32" ou "CID-10 F41.1".
  { reason: "codigo_cid", pattern: /\bcid[\s-]*(?:10[\s:-]*)?[a-z]\d{2}(?:\.\d{1,2})?\b/ },
  { reason: "diagnostico_proprio", pattern: /\b(?:fui|sou|estou|fiquei|estava)\s+diagnosticad[oa]\b/ },
  { reason: "diagnostico_proprio", pattern: /\bmeu\s+(?:laudo|diagnostico|exame|atestado\s+medico)\s+(?:diz|aponta|mostra|indica|confirma|e\s+de|fala)\b/ },
  { reason: "condicao_de_saude", pattern: /\b(?:sou|e)\s+portador[a]?\s+de\b/ },
  { reason: "condicao_de_saude", pattern: new RegExp(`\\b(?:eu\\s+)?(?:tenho|tive|trato|faco\\s+tratamento\\s+(?:de|para))\\s+${CONDICOES}\\b`) },
  { reason: "condicao_de_saude", pattern: new RegExp(`\\bcom\\s+diagnostico\\s+de\\s+${CONDICOES}\\b`) },
];

export function checkSensitive(text: string): SensitiveCheck {
  const normalized = NORMALIZE(text);
  for (const rule of RULES) {
    if (rule.pattern.test(normalized)) return { blocked: true, reason: rule.reason };
  }
  return { blocked: false };
}

// Texto que substitui a mensagem bloqueada no log e no histórico enviado ao modelo.
export const SENSITIVE_PLACEHOLDER = "[CONTEÚDO SENSÍVEL OMITIDO]";

// Resposta fixa, sem passar pelo modelo. Os canais vêm do tema "Canais de atendimento" da base.
export const SENSITIVE_REPLY =
  "Por segurança, não posso receber nem analisar informações de saúde ou outros dados pessoais sensíveis por este canal, e a sua mensagem não foi enviada ao modelo de IA. Para tratar do seu caso, procure o atendimento humano: a Central de Atendimento da UNIFENAS, pelo telefone e WhatsApp (31) 4000-2386 ou pelo e-mail centraldeatendimento@unifenas.br, ou a secretaria do seu câmpus.\n\nFonte: Canais de atendimento";
