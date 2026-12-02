---
tags: [projeto, pendencias]
atualizado_em: 2026-11-24
---

# Pendências

Voltar ao [[00 Índice]]. A versão formal fica em [[README#18. Pendências]]. Esta nota é a lista de trabalho: quando algo for resolvido, marque, escreva a data e a resposta, e atualize o README se a seção for afetada.

## Com vocês (Lucca e Rafael)
- [x] Criar a chave do Gemini e testar o chat ([[Passo a passo de configuração]]). 2026-09-14: chave no `.env.local`, chat respondendo com fonte citada.
- [x] Criar o repositório no GitHub e decidir se ele é público ou privado, e a licença. 2026-09-15: público, sem licença por enquanto ([[DEC-017 Repositório público no GitHub]])
- [ ] Escolher a licença do repositório (hoje todos os direitos reservados)
- [x] O Rafael continua como coautor no TCC? 2026-09-15: sim
- [x] Papel da Profª. Flávia no TCC: coorientadora ou não. 2026-09-15: ainda indefinido, mas ela continua citada de qualquer forma, porque ajudou a desenvolver o projeto. 2026-11-17: no artigo da revista ela entra como coautora; o orientador do TC é o Prof. Celso, mestre. 2026-11-24: coorientadora do TCC, confirmado pelo Lucca; Prof. Celso segue como orientador
- [x] Artigo: dados do orientador e ORCID dos professores. 2026-11-17: Prof. Celso de Ávila Ramos (bacharel em Ciência da Computação pela UNIFENAS, mestre em Ciência da Computação pela UFLA); ORCID achados no registro público, Flávia 0000-0002-3252-3696 (afiliações conferem) e Celso 0000-0003-1665-5813 (nome exato, perfil vazio: confirmar com ele) ([[Submissão Revista UNIFENAS]])
- [ ] Datas do TCC
- [ ] Banca do TCC: ainda não sorteada (2026-11-24). A folha de aprovação tem espaços em branco para os dois examinadores
- [x] Trocar "Iniciação Científica" por "TCC" no README, na página do projeto (`lib/project-content.ts` e `app/page.tsx`) e no rodapé do chat (`components/ChatWindow.tsx`). 2026-09-15: confirmado pelo Lucca, sem urgência. 2026-12-01: feito, por extenso, com a nota de que também foi entregue como IC
- [ ] Criar o projeto no Supabase, aplicar a migração e criar o bucket `documents`
- [ ] Conferir os 12 temas da base e aprovar os que estiverem corretos, começando pelas divergências listadas em [[Fontes da UNIFENAS]] ([[Como editar a base de conhecimento]])
- [ ] Horário de Ciência da Computação: informar o semestre, o período de cada turma e o que significam os números 2109, 2107, 2002 e 2003; enviar a imagem de sexta-feira, se houver ([[knowledge-base/horario-ciencia-da-computacao|horário]])
- [ ] Definir quem programa e quem cuida da frente de conteúdo
- [ ] Recarregar o vault no Obsidian para aplicar o filtro do `node_modules` ([[DEC-008 Projeto dentro do vault do Obsidian]])

## Com a orientadora
- [x] Datas da apresentação parcial e da entrega final
- [ ] Revisar a redação do objetivo específico b: sem testes com humanos, a aceitação deixa de ser medida ([[DEC-003 Avaliação por cenários, sem testes com humanos]]). 2026-11-24: o TCC final usa a redação do artigo ("avaliar a precisão das respostas por meio de cenários de teste e de métricas de uso"); falta o aval do orientador
- [ ] Atualizar o relatório de IC: metodologia, seção 2.1 e Quadro 02 ([[Relatório IC (texto extraído)]]). 2026-11-10: referencial teórico e Quadro 02 atualizados ([[2026-11-10]]); 2026-11-12: material e métodos reescrito ([[2026-11-12]]); falta revisão do orientador
- [x] Achar o ano de SILVA et al. (chatbot baseado em ontologia). 2026-11-12: REIC, v. 17, n. 3, 2019; corrigido no referencial v2 ([[2026-11-12]])
- [ ] Conferir links e DOIs do referencial atualizado antes da entrega
- [ ] Artigo para a Revista Científica da UNIFENAS: template do Moodle, orientador(es) na folha de rosto e prazo ([[Submissão Revista UNIFENAS]])
- [ ] Metas das métricas
- [x] Critério de resolução de divergências entre avaliadores e uso do Kappa de Cohen. 2026-11-24: vereditos do TCC são automáticos; planilhas para Lucca e Rafael em `evaluation/resultados/execucao-1/` e cálculo em `evaluation/kappa.mjs`. Decidir: preencher as planilhas ou registrar a avaliação automática como definitiva. 2026-11-24: o Lucca não vai preencher as planilhas; o TCC final usa os critérios automáticos conferidos pela leitura das respostas e deixa a dupla avaliação com Kappa como trabalho futuro
- [x] Quantidade de cenários e distribuição entre categorias. 2026-11-24: 52 cenários em 10 categorias ([[2026-11-24]])

## Com a UNIFENAS
- [ ] Autorização formal para usar documentos institucionais na base
- [ ] Autorização para usar o nome e, se desejado, o logo da UNIFENAS nos materiais do SAC IA ([[DEC-011 Identidade visual endossada pela UNIFENAS]])
- [ ] Documentos oficiais: FAQs das secretarias e informações de intercâmbio ([[Fontes da UNIFENAS]]). 2026-09-14: Regimento Geral 2026 e calendários 2026 de todos os tipos de curso foram achados no site pela API de mídia.
- [ ] Contatos e horários da Secretaria Acadêmica de cada câmpus e horários da Central de Atendimento
- [ ] Portaria 72 (abono de faltas) em texto: o PDF do site é escaneado
- [ ] Formato do número de matrícula (RA) para a anonimização

## Técnicas (o Claude resolve quando houver o insumo)
- [ ] Modelo do Groq: candidatos `llama-3.3-70b-versatile` e `openai/gpt-oss-120b`; confirmar suporte a ferramentas no plano gratuito
- [x] Confirmar que `gemini-3.6-flash` atende à chamada de ferramentas antes do dia 6 ([[DEC-012 Gemini 3.6 Flash substitui o 2.5 Flash]]). 2026-11-24: sim, e também 3.5-flash, flash-lite-latest, 3.5-flash-lite, 3.1-flash-lite e gemma-4-31b-it
- [x] Medir o tamanho da base em tokens frente à janela de contexto ([[DEC-001 Base de conhecimento no contexto, sem RAG]]). 2026-09-14: prompt com a base inteira (12 temas) = 31.056 tokens no `countTokens` do `gemini-3.6-flash`.
- [x] Tipos de documento fictícios e usuários do seed. 2026-11-24: 6 usuários e 13 documentos na API simulada ([[DEC-018 API simulada da universidade fictícia e testes automatizados]])
- [ ] Rota do seletor de perfil, já que `/` virou a página do projeto ([[DEC-014 Página do projeto na raiz e chat em barra chat]]). Sugestão a confirmar: mostrar o seletor dentro de `/chat` antes da primeira mensagem
- [ ] Duração do link assinado ([[DEC-010 Documentos entregues por link assinado em bucket privado]]). 2026-11-24: 300 s provisórios (`SIGNED_URL_TTL_SECONDS`)
- [ ] Quantidade de turnos de histórico (hoje 4, valor provisório no código)
- [ ] Cota do Gemini: `gemini-3.6-flash` tem 20 requisições por dia no plano gratuito (medido em 2026-09-14). Implementar o Groq e definir qual modelo roda a bateria de cenários
- [ ] Validar a linha "Fonte:" no servidor contra os títulos reais dos temas
- [x] Classificar a ação da resposta (recusa, fora da base, resposta) para o log e as métricas. 2026-11-24: ação derivada das ferramentas e da regra; recusa pelo prompt continua como `answer`
- [x] Anonimizar também as falas do assistente vindas do histórico enviado pelo navegador. 2026-11-24: feito, e falas com dado sensível viram marcador
- [ ] Limite de requisições por IP na rota `/api/chat` antes do deploy público
- [x] Encurtar o log de erro do Gemini (hoje imprime o JSON inteiro do 429). 2026-09-14: mensagem cortada em 160 caracteres e retry interno do SDK desligado ([[DEC-016 Streaming, feedback por resposta e contexto de câmpus e curso]])
- [ ] Aplicar a migração `0002_feedback_e_contexto.sql` junto com a `0001` quando o Supabase for criado
- [x] Ajustar o script da bateria de cenários (quando existir) para ler o stream NDJSON de `/api/chat`. 2026-11-24: feito
- [ ] Atualizar textos que citam só Alfenas ou temas antigos: descrição do site, rodapé do chat, exemplo da capa, escopo com intercâmbio

- [ ] Nova chave do Groq: a do `.env.local` foi recusada com 401 em 2026-11-24
- [ ] `classifyAction` considera só a última busca: com duas buscas (I02 da bateria de [[2026-11-24]]) marca desambiguação indevida. Corrigir com teste e rodar a bateria de novo
- [ ] Bateria com um único modelo e mais de uma repetição (a de [[2026-11-24]] usou 3 modelos por causa da cota)
- [x] Levar os resultados da bateria para o artigo da Revista UNIFENAS ([[Submissão Revista UNIFENAS]]). 2026-11-24: feito
- [ ] Commit das mudanças de 2026-11-24 (código, testes, bateria, docs) depois da revisão do Lucca

## Ajustes no README
- [x] Seção 7.3: mencionar `KB_ALLOW_DRAFTS` (rascunhos só em desenvolvimento) (2026-12-02: README revisado por inteiro)
- [x] Seção 12: incluir `docs/` como segundo cérebro e `.obsidian/` na estrutura (2026-12-02: README revisado por inteiro)
- [x] Seção 13.3: citar a chave secreta nova do Supabase (`sb_secret_...`) (2026-12-02: README revisado por inteiro)
- [x] Seção 7.2: temas reais da base. 2026-09-14: árvore trocada pelos 12 temas; seção 2.5 ajustada para nomes com função ([[DEC-015 Base ampliada com todos os câmpus e nomes com função]])
- [ ] Seções 4 e 6: registrar a identidade visual e o modo dia e noite, entregues fora da lista P0 ([[DEC-011 Identidade visual endossada pela UNIFENAS]], [[DEC-013 Modo dia e noite com data-theme]])
- [ ] Seção 6.1: trocar a fonte do app para Manrope e IBM Plex Mono e citar o modelo `gemini-3.6-flash`
- [ ] Seções 5.4, 11 e 12: `/` é a página do projeto e `/chat` o chat; o seletor de perfil muda de rota ([[DEC-014 Página do projeto na raiz e chat em barra chat]])

## Resolvidas
- 2026-09-13: submissão ao Comitê de Ética deixou de ser aplicável ([[DEC-003 Avaliação por cenários, sem testes com humanos]])
