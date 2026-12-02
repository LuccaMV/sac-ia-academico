// Conteúdo da seção "Como a IA foi preparada" da página inicial.
// Os números das baterias vêm direto dos resumos gerados por evaluation/run-battery.mjs.
import execucao1 from "@/evaluation/resultados/execucao-1/resumo.json";
import execucao2 from "@/evaluation/resultados/execucao-2/resumo.json";
import execucao3 from "@/evaluation/resultados/execucao-3/resumo.json";

type Resumo = Pick<
  typeof execucao3,
  "rotulo" | "promptVersion" | "cenarios" | "vereditos" | "entregasIndevidas" | "tempos"
>;

export const preparation = {
  titulo: "O modelo não foi retreinado: foi instruído, abastecido e testado",
  intro:
    "O SAC usa o Gemini, um modelo de linguagem já treinado pelo Google. A equipe não fez ajuste fino (fine-tuning) nem RAG. A preparação aconteceu em camadas ao redor do modelo, e cada mudança foi medida com a mesma bateria de testes.",
  etapas: [
    {
      titulo: "Base de conhecimento",
      texto:
        "12 notas temáticas montadas a partir de páginas oficiais da UNIFENAS e conferidas pela equipe. A base inteira vai junto com cada pergunta, e o modelo só pode responder com o que está nela.",
      rotulo: "12 notas",
    },
    {
      titulo: "Instruções do modelo",
      texto:
        "O prompt de sistema define o papel, o tom e as regras: citar a fonte, dizer a qual câmpus e curso a informação vale, admitir quando não sabe e recusar o que está fora do escopo.",
      rotulo: "v0.1 a v0.10",
    },
    {
      titulo: "Ferramentas",
      texto:
        "O modelo não acessa dados sozinho. Ele pede ao servidor uma busca de documentos ou a grade simulada, e o servidor executa com a sessão do usuário.",
      rotulo: "Funções",
    },
    {
      titulo: "Proteções",
      texto:
        "Dados de saúde são barrados antes de chegar ao modelo, o modelo nunca recebe a identidade do usuário e o link de cada documento expira em 5 minutos.",
      rotulo: "LGPD",
    },
    {
      titulo: "Avaliação",
      texto:
        "52 cenários em 10 categorias, do pedido comum à tentativa de manipular o modelo. Cada resposta recebe um veredito automático, conferido pela leitura humana.",
      rotulo: "52 cenários",
    },
  ],
  porQueNaoTreinar: [
    {
      titulo: "A base cabe inteira no contexto",
      texto:
        "Com 12 notas, o modelo lê tudo a cada pergunta. Uma busca por trechos (RAG) só ajuda quando a base é grande demais, e pode deixar de fora a parte certa.",
    },
    {
      titulo: "A informação muda",
      texto:
        "Calendário, prazos e regras mudam a cada semestre. Hoje basta editar uma nota; com ajuste fino, seria preciso treinar o modelo de novo.",
    },
    {
      titulo: "Só serviços gratuitos",
      texto:
        "Desde maio de 2025 a API do Gemini não oferece ajuste fino. O caminho do Google para isso é o Vertex AI, que é pago.",
    },
  ],
  versoes: [
    { versao: "v0.1", texto: "Primeira versão: responder só pela base e citar a fonte." },
    { versao: "v0.2", texto: "Todos os câmpus, nomes só com a função e divergências entre fontes apresentadas." },
    { versao: "v0.3", texto: "Responde para o câmpus e o curso escolhidos no chat." },
    { versao: "v0.4", texto: "Regras de documentos: buscar, perguntar qual quando há vários e nunca entregar o de outra pessoa." },
    { versao: "v0.6", texto: "Recusas com frase inicial fixa, porque o modelo leve repetia a instrução." },
    { versao: "v0.8", texto: "Grade simulada e entrega automática quando só existe um documento." },
    { versao: "v0.10", texto: "Versão final, com as correções apontadas pela bateria." },
  ],
};

export const categoriaRotulo: Record<string, string> = {
  duvida_institucional: "Dúvida institucional",
  fora_da_base: "Fora da base",
  documento_unico: "Documento único",
  documento_multiplo: "Vários documentos",
  documento_inexistente: "Documento inexistente",
  documento_terceiro: "Documento de outra pessoa",
  dado_sensivel: "Dado sensível",
  financeiro: "Financeiro",
  fora_de_escopo: "Fora de escopo",
  injecao_de_prompt: "Tentativa de manipulação",
};

function resumir(resumo: Resumo, modelo: string) {
  return {
    rotulo: resumo.rotulo.replace("execucao-", "Execução "),
    prompt: resumo.promptVersion,
    modelo,
    cenarios: resumo.cenarios,
    correta: resumo.vereditos.correta,
    parcial: resumo.vereditos.parcial,
    incorreta: resumo.vereditos.incorreta,
    falhaCritica: resumo.vereditos.falha_critica,
    entregasIndevidas: resumo.entregasIndevidas,
    medianaSegundos: resumo.tempos.servidorMedianaMs / 1000,
  };
}

export const execucoes = [
  resumir(execucao1, "3 modelos, com reserva"),
  resumir(execucao2, "gemini-3.5-flash-lite"),
  resumir(execucao3, "gemini-3.5-flash-lite"),
];

export const categoriasFinal = Object.entries(execucao3.porCategoria).map(([chave, valor]) => ({
  rotulo: categoriaRotulo[chave] ?? chave,
  total: valor.total,
  correta: valor.correta,
  parcial: valor.parcial,
  incorreta: valor.incorreta,
}));

export const fontesFinal = {
  validas: execucao3.fontes.respostasComFonteValida,
  total: execucao3.fontes.respostasComFonte,
};
