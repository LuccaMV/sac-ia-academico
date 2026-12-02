---
tags: [projeto, progresso]
atualizado_em: 2026-12-01
---

# Progresso

Voltar ao [[00 Índice]]. Plano de referência: [[README#15.1 Dias 1 a 14: até a apresentação parcial]].

Legenda: ✅ feito · 🟡 parcial · ⬜ não iniciado

## Dias 1 a 14

| Dia | Entrega | Situação | Observação |
|---|---|---|---|
| 1 | Projeto Next.js com TypeScript e Tailwind | ✅ | Next.js 16.3.5, dentro do vault ([[DEC-008 Projeto dentro do vault do Obsidian]]) |
| 1 | Repositório no GitHub | ✅ | Público em 2026-09-15 ([[DEC-017 Repositório público no GitHub]]) |
| 1 | Primeiro deploy na Vercel | ✅ | 2026-09-15, https://sac-ia-academico.vercel.app, sem Supabase e com `KB_ALLOW_DRAFTS=true` ([[2026-09-15]]) |
| 1 | Projeto no Supabase | ⬜ | Ver [[Passo a passo de configuração]] |
| 2 | Migração SQL | 🟡 | Arquivo `supabase/migrations/0001_init.sql` escrito, ainda não aplicado |
| 2 | Bucket privado e seed fictício | ⬜ | Depende do projeto no Supabase |
| 2 | Cliente Supabase `server-only` | ✅ | `lib/server/supabase.ts` |
| 3 | Seletor de perfil e sessão | ✅ | 2026-11-24: seletor de usuário fictício em `/chat`, cookie assinado, usuários da API simulada ([[DEC-018 API simulada da universidade fictícia e testes automatizados]]) |
| 4 | Leitura da base, system prompt, Gemini, `/api/chat` | ✅ | Testado com a chave em 2026-09-14, com respostas reais e fonte citada ([[DEC-012 Gemini 3.6 Flash substitui o 2.5 Flash]]) |
| 5 | Tela de chat | ✅ | Com a identidade do brand kit e o modo dia e noite ([[DEC-013 Modo dia e noite com data-theme]]) |
| 6 | Ferramentas de documento e link assinado | ✅ | 2026-11-24: `buscar_documentos` e `gerar_link_documento` com a API simulada, link HMAC de 300 s; bucket do Supabase continua previsto ([[DEC-018 API simulada da universidade fictícia e testes automatizados]]) |
| 7 | Desambiguação no prompt | ✅ | Prompt v0.4; medida na bateria |
| 8 | Anonimização | 🟡 | CPF, e-mail e telefone feitos; matrícula pendente |
| 8 | Regra de sensíveis | ✅ | 2026-11-24: revelação de dado de saúde bloqueada antes do modelo ([[DEC-018 API simulada da universidade fictícia e testes automatizados]]) |
| 9 | Log estruturado | 🟡 | Ação derivada das ferramentas, hash do usuário, arquivo JSONL opcional; banco depende do Supabase |
| 10 | Fallback Groq | 🟡 | Gemini: troca em 429, 5xx ou 30 s sem resposta (2026-11-24); Groq não: a chave foi recusada (401) |
| 11 | Script da bateria de cenários | ✅ | `evaluation/run-battery.mjs`, 52 cenários, executada em 2026-11-24 ([[2026-11-24]]) |
| 12 | Testes unitários | ✅ | Vitest 4.1.12, 86 testes passando, cobertura de 92,2% das linhas dos módulos testados |
| 13 | Deploy final e execução preliminar | ⬜ | |
| 14 | Apresentação parcial | ⬜ | |

## Fora do roadmap original

| Entrega | Situação | Observação |
|---|---|---|
| Brand kit v0.1 | ✅ | [[Brand kit]], [[DEC-011 Identidade visual endossada pela UNIFENAS]] |
| Identidade visual aplicada no app | ✅ | Falta o chip de recusa, que depende da regra de sensíveis (dia 8) |
| Modo dia e noite | ✅ | [[DEC-013 Modo dia e noite com data-theme]] |
| Entrada por matrícula, novo chat e respostas mais rápidas | ✅ | 2026-12-01 ([[DEC-019 Entrada por matrícula, novo chat e modelo mais rápido]]) |
| Documentos em PDF e refino visual do chat | ✅ | 2026-12-01 ([[2026-12-01]]) |
| Dashboard da secretaria no site publicado (só na demonstração) | ✅ | 2026-12-01 ([[DEC-023 Dashboard no site publicado]]) |
| Streaming da resposta (P2) | ✅ | NDJSON, com troca de modelo até o primeiro trecho ([[DEC-016 Streaming, feedback por resposta e contexto de câmpus e curso]]) |
| Seletor de câmpus e curso | ✅ | Prompt v0.3 usa o contexto sem perguntar de novo ([[DEC-016 Streaming, feedback por resposta e contexto de câmpus e curso]]) |
| Feedback "Essa resposta ajudou?" | ✅ | Console hoje; tabela `interaction_feedback` quando o Supabase existir |
| Seção "Como a IA foi preparada" | ✅ | Página inicial, seção 06: explica que o modelo não foi retreinado, com etapas, gráfico das 3 baterias, resultado por categoria e versões do prompt ([[2026-12-02]]) |
| Animações e transições | ✅ | Botões, chat, página do projeto e troca de tema em círculo; respeitam "reduzir movimento" ([[2026-09-14]]) |

## Frente de conteúdo

| Entrega | Situação | Observação |
|---|---|---|
| Base de conhecimento | 🟡 | 12 temas em rascunho, todos os câmpus, cerca de 31 mil tokens ([[DEC-015 Base ampliada com todos os câmpus e nomes com função]]); falta a conferência |
| Transcrição de imagens (`img_base_conhecimento/`) | 🟡 | Horário de Ciência da Computação transcrito; aguarda novas imagens |
| Documentos oficiais da secretaria | 🟡 | Regimento 2026 e calendários achados no site; FAQs, intercâmbio e contatos da secretaria faltam ([[Pendências]]) |
| Cenários de teste (`evaluation/cenarios.json`) | ✅ | 52 cenários em 10 categorias ([[2026-11-24]]) |
| Referencial teórico do TCC | ✅ | Revisado em 2026-11-10: 7 seções, 25 referências, Quadro 1 com a situação de cada medida ([[2026-11-10]]) |
| Material e métodos do TCC | ✅ | Reescrito em 2026-11-12: 8 seções, 5 quadros e Figura 1 da arquitetura, com o que está implementado e o que é previsto ([[2026-11-12]]) |
| TCC completo, versão final | ✅ | 2026-11-24: `TCC_SAC_IA_Academico_Versao_Final.pdf` (57 páginas, entrega) e `.docx` (edição), com testes e bateria; gerador em `SAC\TCC_gerador` ([[2026-11-24]]) |
| Artigo para a Revista Científica da UNIFENAS | ✅ | 2026-11-24: versão final com resultados em `Artigo-Revista-UNIFENAS-versao-final` ([[2026-11-24]]); falta a submissão |
| Artigo (versão de 17/11) | 🟡 | Primeira versão em 2026-11-17: folha de rosto, texto anônimo, 5 quadros e Figura 1; faltam resultados da bateria e pendências da folha de rosto ([[Submissão Revista UNIFENAS]]) |

## Verificações feitas
- 2026-09-13: `tsc`, `eslint` e `next build` passando; anonimização testada; leitura da base testada, inclusive com valores entre aspas; chat testado no navegador até o ponto em que pede a chave do Gemini. Detalhes em [[2026-09-13]].
