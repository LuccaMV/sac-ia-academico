---
tags: [arquitetura, codigo]
atualizado_em: 2026-11-24
---

# Mapa do código

Voltar ao [[00 Índice]]. Como as peças se ligam: [[Fluxo do chat]].

## Existentes

| Arquivo | Responsabilidade |
|---|---|
| `app/page.tsx` | Página do projeto: motivação, problema, argumentação, objetivos, funcionamento, metodologia, LGPD, escopo, equipe e referências ([[DEC-014 Página do projeto na raiz e chat em barra chat]]) |
| `lib/project-content.ts` | Textos da página do projeto, tirados do relatório de IC e do README, com a origem comentada |
| `lib/preparation.ts` | Seção "Como a IA foi preparada" da página inicial: etapas, motivos para não treinar, versões do prompt e números lidos dos `resumo.json` das baterias ([[2026-12-02]]) |
| `app/chat/page.tsx` | Página do chat: cabeçalho comum e chip de base em conferência |
| `components/SiteHeader.tsx` | Cabeçalho comum com assinatura, abas "Projeto" e "Chat" e botão de tema |
| `components/StatusChip.tsx` | Chips de estado (fonte, proteção, atenção, erro, neutro) e aviso de base em conferência |
| `lib/server/knowledge-status.ts` | Informa se a base usada ainda tem arquivos em rascunho |
| `app/api/chat/route.ts` | Rota POST: valida corpo e contexto e devolve a resposta em stream NDJSON ([[DEC-016 Streaming, feedback por resposta e contexto de câmpus e curso]]) |
| `app/api/feedback/route.ts` | Rota POST do "Essa resposta ajudou?", ligado ao `interactionId` |
| `components/ContextSelector.tsx` | Seletores de câmpus e curso acima da caixa de mensagem |
| `lib/academic-context.ts` | Lista de câmpus e cursos (tirada da base), validação e texto do contexto para o prompt |
| `lib/use-academic-context.ts` | Hook que guarda câmpus e curso escolhidos no navegador |
| `lib/chat-stream.ts` | Tipos dos eventos do stream e leitor de NDJSON no navegador |
| `supabase/migrations/0002_feedback_e_contexto.sql` | `interaction_id` e `academic_context` no log e tabela `interaction_feedback` |
| `app/layout.tsx` | Layout raiz: pt-BR, fontes Manrope e IBM Plex Mono, script de tema no `<head>`, `themeColor` |
| `app/globals.css` | Tokens de cor do brand kit para dia e noite ([[DEC-013 Modo dia e noite com data-theme]]) |
| `app/icon.svg` | Favicon com o símbolo |
| `components/ChatWindow.tsx` | Interface do chat: capa, balões com texto chegando em tempo real, chips de fonte e proteção, cartão do documento entregue, botões de feedback, seletores de usuário e de contexto e caixa de envio |
| `components/ThemeToggle.tsx` | Botão de modo dia e noite |
| `components/brand/BrandMark.tsx` | Símbolo em SVG, com cores que acompanham o tema |
| `components/brand/BrandLockup.tsx` | Assinatura "SAC IA / ACADÊMICO" |
| `components/brand/HalftoneHorizon.tsx` | Horizonte em retícula da capa |
| `components/brand/IntroSplash.tsx` | Abertura com o símbolo sempre que a página do projeto ou o chat abrem |
| `lib/theme.ts` | Leitura, gravação e aplicação do tema; script inline |
| `lib/chat-format.ts` | Separa a linha "Fonte:" da resposta (e a esconde durante o streaming) e os marcadores `[CPF]`, `[EMAIL]` e `[TELEFONE]` |
| `lib/server/env.ts` | Valida variáveis de ambiente com Zod |
| `lib/server/chat.ts` | Orquestra regra de sensíveis, anonimização, sessão, base, prompt, modelo e ferramentas; gera os eventos do stream (inclusive `document`) e grava o log no fim |
| `lib/server/knowledge-base.ts` | Lê e valida a base, remove comentários, calcula `kb_version` |
| `lib/server/prompt.ts` | Preenche `{perfil}`, `{contexto}` e `{base_de_conhecimento}` no prompt |
| `lib/server/llm/provider.ts` | Interface `LLMProvider` (resposta em trechos) e `LLMError` |
| `lib/server/llm/gemini.ts` | Implementação com Gemini ([[DEC-012 Gemini 3.6 Flash substitui o 2.5 Flash]]): troca de modelo em 429, 5xx ou 8 s sem primeiro trecho; laço de chamada de funções com nova tentativa no mesmo modelo |
| `lib/server/llm/index.ts` | Escolhe o provedor (futuro fallback) |
| `lib/server/guardrails/pii-redactor.ts` | Mascara CPF, e-mail, telefone e matrícula fictícia (mensagem e todo o histórico) |
| `lib/server/guardrails/sensitive-rule.ts` | Regra de dados sensíveis antes do modelo: revelação de dado de saúde vira resposta fixa ([[DEC-018 API simulada da universidade fictícia e testes automatizados]]) |
| `lib/server/universidade-ficticia/dados.ts` | Usuários e documentos sintéticos da universidade fictícia |
| `lib/server/universidade-ficticia/api.ts` | Busca de documentos, verificação de posse, link assinado (HMAC) e verificação do link |
| `lib/server/universidade-ficticia/pdf.ts` | Gera o PDF do documento fictício, marcado como simulado |
| `lib/server/universidade-ficticia/grade.ts` | Grade simulada, só para quem entrou com matrícula |
| `app/dashboard/page.tsx`, `components/dashboard/` | Dashboard da secretaria, só na demonstração |
| `app/api/painel/route.ts`, `lib/server/painel.ts`, `lib/painel-tipos.ts` | API, armazenamento local e validação do dashboard |
| `lib/server/painel-navegador.ts`, `lib/metricas-navegador.ts`, `lib/server/metricas-bateria.json` | Dashboard no site publicado: dados por visitante em cookies assinados e métricas |
| `lib/server/universidade-ficticia/grade-inicial.ts`, `lib/turnos.ts` | Valores iniciais da grade simulada |
| `lib/server/sessao.ts` | Cookie assinado da sessão simulada e hash do usuário para o log |
| `lib/server/documentos.ts` | Ferramentas `buscar_documentos` e `gerar_link_documento` e classificação da ação do log |
| `lib/chat-request.ts` | Esquema Zod da requisição do chat (fora da rota para ser testado) |
| `app/api/sessao/route.ts` | GET, POST e DELETE da sessão simulada |
| `app/api/universidade-ficticia/usuarios/route.ts` | Lista os usuários fictícios, sem identificador nem matrícula |
| `app/api/universidade-ficticia/arquivos/[id]/route.ts` | Entrega o arquivo fictício se o link assinado for válido |
| `components/SessionEntry.tsx` | Tela de entrada do chat: matrícula ou código de funcionário |
| `components/SessionSelector.tsx` | Usuário da conversa e botão de sair |
| `components/ConfirmDialog.tsx` | Pop-up de confirmação (novo chat e saída) |
| `tests/*.test.ts`, `vitest.config.mts` | 144 testes unitários (Vitest 4) |
| `evaluation/cenarios.json` | 52 cenários em 10 categorias, com critérios por turno |
| `evaluation/run-battery.mjs` | Executa a bateria pelo fluxo do chat, avalia, grava `parcial.jsonl`, resumo e planilhas; `--retomar` e `--importar-log` |
| `evaluation/kappa.mjs` | Concordância e Kappa de Cohen entre duas planilhas de vereditos |
| `evaluation/resultados/` | Resultados reais: testes unitários, cobertura e as execuções (`execucao-1` a `execucao-3`; só os resumos vão para o Git) |
| `lib/server/logger.ts` | Log estruturado e feedback: console ou tabelas `interaction_logs` e `interaction_feedback` |
| `lib/server/supabase.ts` | Cliente Supabase com chave secreta, só no servidor |
| `prompts/system-prompt.md` | System prompt v0.4 (regras de documentos) sobre a v0.3: todos os câmpus, contexto de câmpus e curso escolhido no chat, nomes só com função ([[prompts/system-prompt]], [[DEC-015 Base ampliada com todos os câmpus e nomes com função]]) |
| `knowledge-base/*.md` | Base de conhecimento, 12 temas ([[Como editar a base de conhecimento]]) |
| `img_base_conhecimento/` | Fotos de documentos para transcrição; não vão para o modelo ([[img_base_conhecimento/README]]) |
| `supabase/migrations/0001_init.sql` | Tabelas, índices e RLS |
| `next.config.ts` | Inclui base e prompt no deploy |
| `public/brand/sac-ia-simbolo.svg`, `public/brand/sac-ia-simbolo-negativo.svg` | Símbolo da marca ([[Brand kit]]) |
| `docs/Marca/brandkit.html` | Fonte do painel do brand kit, exportado para `docs/Marca/brand-kit-sac-ia.png` |
| `.env.example` / `.env.local` | Variáveis de ambiente (o `.env.local` não vai para o Git) |

## Planejados ([[README#12. Estrutura de pastas]])

| Arquivo | Dia do roadmap |
|---|---|
| `lib/server/llm/groq.ts` | 10 |
| `supabase/seed.sql` | 2 |

Andamento em [[Progresso]].
