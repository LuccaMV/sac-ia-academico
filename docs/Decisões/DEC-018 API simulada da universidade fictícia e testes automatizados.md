---
tags: [decisao, testes, privacidade]
status: aceita
data: 2026-11-24
---

# DEC-018 API simulada da universidade fictícia e testes automatizados

Voltar ao [[00 Índice]].

**Contexto:** para a versão final do TCC faltavam resultados de teste. Os dados de testes anteriores tinham se perdido, o projeto no Supabase nunca foi criado e a sessão simulada e a entrega de documentos ([[DEC-004 Sessão simulada por seletor de perfil]], [[DEC-010 Documentos entregues por link assinado em bucket privado]]) ainda não existiam. O Lucca pediu testes "mesmo que simulados" e, se possível, uma API de uma universidade fictícia. A busca com a skill find-skills e por APIs públicas não achou nenhum serviço com dados acadêmicos fictícios, só ferramentas genéricas de mock (menos de 500 instalações cada).

**Decisão:**
- **Nada de números inventados.** Os testes foram executados de verdade, com dados sintéticos; todo número do TCC sai dos arquivos em `evaluation/resultados/`.
- **API simulada própria** (`lib/server/universidade-ficticia/`): 6 usuários fictícios (4 alunos, 1 docente, 1 funcionário) e 13 documentos, desenhados para cobrir documento único, múltiplo e inexistente. Rotas `/api/universidade-ficticia/usuarios`, `/api/sessao` e `/api/universidade-ficticia/arquivos/[id]`.
- **Sessão simulada** em cookie HttpOnly assinado com HMAC-SHA256 (`SESSION_SECRET`); usuário no log como SHA-256 com salt (`LOG_HASH_SALT`).
- **Ferramentas** `buscar_documentos` e `gerar_link_documento` por chamada de funções do Gemini, sem parâmetro de usuário; o link (HMAC, 300 s provisórios) vai à interface pelo evento `document` do stream e nunca ao modelo ([[DEC-005 O modelo nunca recebe o identificador do usuário]]).
- **Regra de dados sensíveis** antes do modelo, só para revelação de dado de saúde em padrões de alta confiança; resposta fixa e mensagem omitida do log.
- **Ação do log derivada das ferramentas**, não do texto: `document_link`, `disambiguation`, `document_not_found`, `refused_sensitive_rule`, `answer`, `error`.
- **Vitest 4.1.12** (não o 5, que exige `@types/node` 22) com 86 testes; **bateria de 52 cenários** (`evaluation/cenarios.json`) executada por `evaluation/run-battery.mjs`, com critérios objetivos por turno e planilhas para a dupla avaliação; Kappa por `evaluation/kappa.mjs`.
- Prompt **v0.4** com as regras de documentos.

**Motivos:** dados reais estão fora de questão ([[DEC-003 Avaliação por cenários, sem testes com humanos]], plano gratuito pode usar o conteúdo enviado); uma API em memória dispensa o Supabase e deixa os testes reprodutíveis.

**Consequências:**
- Quadro de tratamento de dados e quadro de funcionalidades do TCC mudaram de "previsto" para "implementado com a API simulada".
- A bateria mostrou que a cota gratuita não aguenta 52 cenários num só modelo: precisou de pausa de 20 s, de reservas extras e de um tempo limite de 30 s para o primeiro trecho (uma chamada travou mais de 3 minutos).
- Depois da primeira rodada de ferramentas não dá para trocar de modelo (assinaturas de raciocínio); um 429 nessa hora vira erro após duas novas tentativas.
- Os vereditos do TCC são automáticos. A classificação pelos dois pesquisadores e o Kappa dependem das planilhas exportadas ([[Pendências]]).
- A chave do Groq no `.env.local` foi recusada (401).

**Relacionadas:** [[2026-11-24]], [[Mapa do código]], [[Fluxo do chat]], [[Segurança e privacidade]]
