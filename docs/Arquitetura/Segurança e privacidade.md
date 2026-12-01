---
tags: [arquitetura, seguranca, lgpd]
atualizado_em: 2026-11-24
---

# Segurança e privacidade

Voltar ao [[00 Índice]]. Versão formal: [[README#8. LGPD e Privacy by Design]]. Etapa de 2026-11-24: [[DEC-018 API simulada da universidade fictícia e testes automatizados]].

## Implementado
- Anonimização de CPF, e-mail, telefone e matrícula fictícia antes do modelo e do log, na mensagem e em todo o histórico, inclusive nas falas atribuídas ao assistente (`lib/server/guardrails/pii-redactor.ts`). Anos como "2025-2026" não são mascarados.
- Regra de dados sensíveis antes do modelo (`lib/server/guardrails/sensitive-rule.ts`): código CID, "fui diagnosticado", "meu laudo diz", "sou portador de", "tenho" + condição de saúde. Resposta fixa, sem chamar o modelo; o log guarda só o marcador. Perguntas sobre procedimentos passam.
- Isolamento de identidade ([[DEC-005 O modelo nunca recebe o identificador do usuário]]): ferramentas sem parâmetro de usuário; posse conferida no servidor; documento alheio e inexistente com a mesma resposta; link fora do modelo e do log.
- Sessão simulada em cookie HttpOnly assinado com HMAC-SHA256 ([[DEC-004 Sessão simulada por seletor de perfil]]).
- Link assinado (HMAC) de 300 s provisórios para os arquivos fictícios ([[DEC-010 Documentos entregues por link assinado em bucket privado]]); o bucket do Supabase continua planejado.
- Usuário no log como SHA-256 com salt (`LOG_HASH_SALT`).
- Chaves de API e segredos só no servidor, em módulos marcados com `server-only`.
- System prompt v0.4 com recusa de dados sensíveis, de dados de terceiros e de transações financeiras ([[prompts/system-prompt]]).
- Aviso de IA e orientação para não informar CPF, notas ou dados de saúde na tela do chat.
- Migração com RLS ativo em todas as tabelas, sem políticas públicas.
- Testes automatizados de tudo acima (86 testes, `tests/`).

## Planejado
- Anonimização da matrícula, que depende do formato ([[Pendências]])
- Limite de requisições por IP na rota do chat
- Log persistente no Supabase

## Cuidados no dia a dia
- Nunca digitar dados reais de pessoas no chat: o plano gratuito do Gemini pode usar o conteúdo ([[DEC-006 Apenas serviços gratuitos]]). Para testar documentos, use os usuários fictícios.
- Nunca fazer commit do `.env.local` nem do `.env.production.local`. Antes do commit, confira com `git status`.
- A chave secreta do Supabase ignora RLS: nunca coloque em variável `NEXT_PUBLIC_` nem em componente de cliente.
- Se uma chave vazar, revogue no painel do serviço e gere outra. Se o `SESSION_SECRET` vazar, troque-o: todas as sessões e links caem.
