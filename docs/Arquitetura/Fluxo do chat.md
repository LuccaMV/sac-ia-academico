---
tags: [arquitetura]
atualizado_em: 2026-11-24
---

# Fluxo do chat

Voltar ao [[00 Índice]]. Arquivos citados: [[Mapa do código]]. Decisão: [[DEC-016 Streaming, feedback por resposta e contexto de câmpus e curso]].

## Como está hoje (2026-11-24)

```mermaid
flowchart TD
    A[components/ChatWindow.tsx<br/>mensagem + câmpus e curso + cookie da sessão] -->|POST /api/chat| B[app/api/chat/route.ts<br/>valida com Zod e lê a sessão]
    S[components/SessionSelector.tsx] -->|POST /api/sessao| T[cookie HttpOnly assinado]
    B --> C[lib/server/chat.ts<br/>prepareChat]
    C --> R[guardrails/sensitive-rule.ts<br/>dado de saúde: resposta fixa, sem modelo]
    C --> D[guardrails/pii-redactor.ts<br/>mascara CPF, e-mail e telefone em tudo]
    C --> E[knowledge-base.ts<br/>lê os .md aprovados ou rascunhos]
    E --> F[prompt.ts<br/>perfil, sessão, contexto e base]
    D --> G[llm/gemini.ts<br/>stream + chamada de funções]
    F --> G
    G -->|buscar_documentos / gerar_link_documento| U[documentos.ts + universidade-ficticia/api.ts<br/>ID da sessão, posse, link HMAC]
    U -->|só confirmação| G
    U -->|evento document| H
    G -->|trechos| H[route.ts<br/>stream NDJSON]
    H -->|start, delta, document, done ou error| A
    G --> I[logger.ts<br/>console, arquivo JSONL ou Supabase]
    A -->|POST /api/feedback| J[app/api/feedback/route.ts]
    J --> I
```

1. A tela envia `conversationId`, `message`, o histórico e, se escolhido, `context`; o cookie `sac_sessao` vai junto se houver usuário fictício escolhido.
2. A rota valida os dados e lê a sessão (cookie assinado com `SESSION_SECRET`). Sem segredo, o chat funciona sem documentos.
3. `prepareChat` aplica a regra de dados sensíveis. Se disparar, a resposta é fixa, o modelo não é chamado e o log guarda `[CONTEÚDO SENSÍVEL OMITIDO]`.
4. Mensagem e histórico inteiro (inclusive falas do assistente) passam pela anonimização; falas do usuário com dado sensível viram marcador.
5. O Gemini responde em trechos. Com sessão, recebe as ferramentas; o servidor as executa com o ID da sessão (o modelo nunca vê o ID nem o link). Até 4 rodadas.
6. Troca de modelo antes do primeiro trecho em 429, 5xx ou 30 s sem resposta. Depois da primeira rodada de ferramenta, 429 leva a duas novas tentativas no mesmo modelo (8 s e 20 s).
7. O link gerado vai para a tela no evento `document` (cartão com título e horário de expiração). No fim vem `done` com os metadados do log, ou `error`.
8. O log registra ação derivada das ferramentas, ferramentas chamadas, documento entregue, modelo, reserva, versões e tempo; usuário como hash com salt.

## O que ainda não existe
- Supabase (log persistente e arquivos reais): [[Pendências]]
- Fallback para o Groq: chave recusada em 2026-11-24 ([[Pendências]])
- Limite de requisições por IP

Decisão desta etapa: [[DEC-018 API simulada da universidade fictícia e testes automatizados]]. Fluxo planejado original: [[README#5.2 Fluxo de uma dúvida institucional]] e [[README#5.3 Fluxo de pedido de documento com desambiguação]].
