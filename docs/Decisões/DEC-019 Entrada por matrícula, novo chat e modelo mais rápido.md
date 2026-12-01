---
tags: [decisao, sessao, desempenho]
status: aceita
data: 2026-12-01
---

# DEC-019 Entrada por matrícula, novo chat e modelo mais rápido

Voltar ao [[00 Índice]].

**Contexto:** na véspera da apresentação final, o Lucca pediu entrada por matrícula, um botão de novo chat com aviso e respostas mais rápidas (cerca de 64 s medidos em 2026-12-01).

**Decisão:**
- **Entrada por matrícula** no lugar do seletor da [[DEC-004 Sessão simulada por seletor de perfil]] (que continua valendo no cookie e no isolamento). Quatro matrículas inventadas: 1026001 (Ana, aluna), 1026002 (Bruno, aluno), 2026001 (Elisa, docente) e 3026001 (Fabio, funcionário). Sem senha: é simulação, não autenticação. Carla e Diego ficam sem matrícula, só para a bateria.
- A rota da sessão aceita só a matrícula. A bateria assina o próprio cookie com o `SESSION_SECRET`.
- Matrícula digitada na conversa vira `[MATRICULA]` antes do modelo.
- **Novo chat** com pop-up de aviso; cancela resposta em andamento. Sair com conversa aberta também avisa e apaga, para a próxima pessoa não ver o histórico.
- **Modelo principal `gemini-3.5-flash-lite`**, reservas `gemini-3.1-flash-lite` e `gemini-3.6-flash` (muda a [[DEC-012 Gemini 3.6 Flash substitui o 2.5 Flash]]). Prazo de 8 s por modelo (20 s no último), limite também nas rodadas de ferramenta, e espera de até 4 s quando a cota por minuto libera logo.
- Prompt v0.5.

**Medidas de 2026-12-01:** 8 mensagens, total de 1,6 a 4,6 s. `gemini-flash-lite-latest` é apelido do `gemini-3.5-flash-lite` e divide a cota, então saiu das reservas. Cota gratuita informada pela API: 15 chamadas por minuto no 3.5-flash-lite e 20 por dia no 3.6-flash. Um pedido de documento usa até 3 chamadas.

**Consequências:** a bateria de [[2026-11-24]] usou o prompt v0.4 e outros modelos; seus números não medem esta versão.

**Relacionadas:** [[DEC-018 API simulada da universidade fictícia e testes automatizados]], [[2026-12-01]]
