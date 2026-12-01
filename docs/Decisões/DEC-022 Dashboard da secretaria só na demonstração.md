---
tags: [decisao, demonstracao]
status: substituída em parte por DEC-023
data: 2026-12-01
---

# DEC-022 Dashboard da secretaria só na demonstração

Voltar ao [[00 Índice]].

**Decisão do Lucca:** `/dashboard`, com botão ao lado do seletor de tema, para criar e editar documentos, datas de início e horários dos cursos, ver números do chat, pessoas e histórico. Só na versão de demonstração; na versão normal fica oculto.

**Como:** `PAINEL_DEMO=true` no `.env.local` e nunca na Vercel. Sem senha, por isso a API só aceita `localhost` e recusa outros sites. Dados em `.dados/`, fora do Git, com gravação atômica. Não há exclusão: um documento vira rascunho e some do chat. O PDF é gerado de novo a cada abertura. Carga horária em horas, sem valores em dinheiro. As métricas não guardam o texto das mensagens.

**Ampliação no mesmo dia:** gráficos na visão geral (atualizados a cada 5 s), cadastro e edição de usuários com matrícula gerada e controle de acesso, e semestres com datas e horários próprios (até 5, todos no prompt, com um semestre atual). Uma mudança vale já na mensagem seguinte do chat.

**Consequências:** muda o "sem painel administrativo" do README. O painel não foi avaliado na bateria nem no teste com P1. Numa versão real, precisa de autenticação e banco.

**Relacionadas:** [[DEC-021 Grade simulada e entrega automática de documento]], [[DEC-023 Dashboard no site publicado]], [[2026-12-01]]
