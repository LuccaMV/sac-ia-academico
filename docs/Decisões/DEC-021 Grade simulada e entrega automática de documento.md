---
tags: [decisao, testes]
status: aceita
data: 2026-12-01
---

# DEC-021 Grade simulada e entrega automática de documento

Voltar ao [[00 Índice]].

**Grade simulada (pedido do Lucca):** turnos, horários, disciplinas e início das aulas inventados para a demonstração, em `lib/server/universidade-ficticia/grade.ts`, e não em `knowledge-base/`. Só entra no prompt de quem tem matrícula, e a resposta cita "Grade simulada (dados de teste)". Segunda a quinta de Computação vêm do quadro já existente; sexta é inventada. Na grade, Medicina começa em 10/08, e no calendário oficial de Alfenas (1º ao 6º período), em 03/08.

**Entrega automática:** com um só documento compatível com todo o pedido, o servidor entrega na hora. Com um ou vários, a resposta é do servidor, sem segunda chamada ao modelo.

**Cota:** o prompt tem cerca de 31 mil tokens. Reserva só com o `gemini-3.1-flash-lite`, e o principal é tentado de novo no fim.

**Outros:** Portal do Aluno sempre com link; o seletor começa no câmpus e curso da matrícula; prompt v0.8.

**Relacionadas:** [[2026-12-01]], [[DEC-018 API simulada da universidade fictícia e testes automatizados]], [[DEC-019 Entrada por matrícula, novo chat e modelo mais rápido]]
