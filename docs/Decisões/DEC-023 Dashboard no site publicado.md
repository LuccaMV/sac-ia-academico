---
tags: [decisao, demonstracao]
status: aceita
data: 2026-12-01
---

# DEC-023 Dashboard no site publicado

Voltar ao [[00 Índice]].

**Decisão do Lucca:** o dashboard também aparece no site da Vercel, porque a apresentação não usa o localhost. A página do projeto explica que a versão final não terá acesso a ele. Substitui a regra "nunca na Vercel" da [[DEC-022 Dashboard da secretaria só na demonstração]].

**Como:** `PAINEL_DEMO=true` também na Vercel. Lá o disco não guarda alterações e o site é público e sem senha, por isso cada visitante tem a própria cópia, comprimida em cookies HttpOnly assinados com `SESSION_SECRET` (7 dias, até 40 mil caracteres). Ninguém altera o que os outros veem, e o navegador não consegue forjar dados. Chat, entrada por matrícula e PDF leem essa cópia. Os gráficos somam as 118 perguntas da bateria (`metricas-bateria.json`, sem texto) às feitas naquele navegador.

**Consequências:** uma alteração feita em um navegador não aparece em outro aparelho. O PDF de um documento criado no painel só abre no mesmo navegador. O dashboard não foi avaliado na bateria. Uma versão com painel para uso real precisaria de autenticação e banco.

**Relacionadas:** [[DEC-022 Dashboard da secretaria só na demonstração]], [[2026-12-01]]
