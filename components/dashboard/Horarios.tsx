"use client";

import { useState, type FormEvent } from "react";
import type { Salvar } from "@/components/dashboard/Dashboard";
import { botaoPrincipal, botaoSecundario, Campo, campo, Painel } from "@/components/dashboard/ui";
import { CAMPUS_OPTIONS, COURSES_BY_CAMPUS, isCampus, type Campus } from "@/lib/academic-context";
import { chaveCurso, DIAS, MAX_PERIODOS, nomeDoPeriodo, TURNOS, type Aula, type PeriodoPainel, type RespostaPainel, type Turno } from "@/lib/painel-tipos";
import { turnoDoCurso } from "@/lib/turnos";

const PRESENCIAIS = CAMPUS_OPTIONS.filter((campus) => campus !== "EAD");

export function Horarios({ dados, salvar }: { dados: RespostaPainel; salvar: Salvar }) {
  const { grade } = dados;
  const [escolhido, setEscolhido] = useState(grade.atual);
  const [criando, setCriando] = useState(false);
  const [campus, setCampus] = useState<Campus>("Alfenas");
  const [curso, setCurso] = useState("Ciência da Computação");
  const [erro, setErro] = useState("");
  // Depois de restaurar os dados, o semestre escolhido pode não existir mais.
  const periodo = grade.periodos[escolhido] ? escolhido : grade.atual;
  const { inicio, cursos } = grade.periodos[periodo];
  const salvo = cursos[chaveCurso(campus, curso)];
  const periodos = Object.keys(grade.periodos).sort();

  function mudarCampus(valor: string) {
    if (!isCampus(valor)) return;
    setCampus(valor);
    if (!COURSES_BY_CAMPUS[valor].includes(curso)) setCurso(COURSES_BY_CAMPUS[valor][0]);
  }

  return (
    <div className="grid gap-4">
      <Painel
        titulo="Semestre"
        acao={
          <button
            type="button"
            disabled={periodos.length >= MAX_PERIODOS}
            onClick={() => setCriando((valor) => !valor)}
            className={botaoSecundario}
          >
            {criando ? "Cancelar" : "Novo semestre"}
          </button>
        }
      >
        {criando ? (
          <NovoPeriodo
            origem={periodo}
            salvar={salvar}
            pronto={(novo) => {
              setEscolhido(novo);
              setCriando(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-end gap-4">
            <Campo rotulo="Semestre e ano em edição" className="w-full sm:w-72">
              <select value={periodo} onChange={(event) => setEscolhido(event.target.value)} className={campo}>
                {periodos.map((item) => (
                  <option key={item} value={item}>
                    {nomeDoPeriodo(item)}
                    {item === grade.atual ? " (atual)" : ""}
                  </option>
                ))}
              </select>
            </Campo>
            {periodo !== grade.atual && (
              <button
                type="button"
                onClick={() => void salvar({ acao: "definir_atual", periodo }).then((falha) => setErro(falha ?? ""))}
                className={botaoPrincipal}
              >
                Tornar o semestre atual
              </button>
            )}
            <p className="w-full text-sm text-muted">
              O chat conhece todos os semestres cadastrados. Sem semestre na pergunta, ele responde sobre o atual.
            </p>
            <p role="alert" className="text-sm text-danger-ink empty:hidden">
              {erro}
            </p>
          </div>
        )}
      </Painel>
      <Painel titulo={`Início das aulas do ${nomeDoPeriodo(periodo)}`}>
        <Inicio key={`${periodo}${JSON.stringify(inicio)}`} periodo={periodo} inicio={inicio} salvar={salvar} />
      </Painel>
      <Painel titulo={`Horário do curso no ${nomeDoPeriodo(periodo)}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Câmpus">
            <select value={campus} onChange={(event) => mudarCampus(event.target.value)} className={campo}>
              {PRESENCIAIS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Curso">
            <select value={curso} onChange={(event) => setCurso(event.target.value)} className={campo}>
              {COURSES_BY_CAMPUS[campus].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Campo>
        </div>
        <Curso
          key={`${periodo}|${campus}|${curso}|${JSON.stringify(salvo ?? null)}`}
          periodo={periodo}
          campus={campus}
          curso={curso}
          turnoInicial={salvo?.turno ?? turnoDoCurso(curso)}
          aulasIniciais={salvo?.aulas ?? []}
          salvar={salvar}
        />
      </Painel>
    </div>
  );
}

function NovoPeriodo({ origem, salvar, pronto }: { origem: string; salvar: Salvar; pronto: (periodo: string) => void }) {
  const [anoOrigem, semestreOrigem] = origem.split("/");
  const [ano, setAno] = useState(String(Number(anoOrigem) + (semestreOrigem === "2" ? 1 : 0)));
  const [semestre, setSemestre] = useState(semestreOrigem === "2" ? "1" : "2");
  const [geral, setGeral] = useState("");
  const [medicina, setMedicina] = useState("");
  const [erro, setErro] = useState("");

  async function enviar(event: FormEvent) {
    event.preventDefault();
    const periodo = `${ano}/${semestre}`;
    const falha = await salvar({ acao: "criar_periodo", periodo, copiarDe: origem, geral, medicina });
    if (falha) setErro(falha);
    else pronto(periodo);
  }

  return (
    <form onSubmit={(event) => void enviar(event)} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Campo rotulo="Ano">
        <input required type="number" min={2000} max={2099} value={ano} onChange={(event) => setAno(event.target.value)} className={campo} />
      </Campo>
      <Campo rotulo="Semestre">
        <select value={semestre} onChange={(event) => setSemestre(event.target.value)} className={campo}>
          <option value="1">1º semestre</option>
          <option value="2">2º semestre</option>
        </select>
      </Campo>
      <Campo rotulo="Início, demais cursos">
        <input required type="date" value={geral} onChange={(event) => setGeral(event.target.value)} className={campo} />
      </Campo>
      <Campo rotulo="Início, Medicina">
        <input required type="date" value={medicina} onChange={(event) => setMedicina(event.target.value)} className={campo} />
      </Campo>
      <p className="text-sm text-muted sm:col-span-2 lg:col-span-3">
        Os horários do {nomeDoPeriodo(origem)} são copiados. Depois, altere o que for diferente.
      </p>
      <button type="submit" className={botaoPrincipal}>
        Criar semestre
      </button>
      <p role="alert" className="text-sm text-danger-ink empty:hidden sm:col-span-2 lg:col-span-4">
        {erro}
      </p>
    </form>
  );
}

function Inicio({ periodo, inicio, salvar }: { periodo: string; inicio: PeriodoPainel["inicio"]; salvar: Salvar }) {
  const [geral, setGeral] = useState(inicio.geral);
  const [medicina, setMedicina] = useState(inicio.medicina);
  const [erro, setErro] = useState("");

  async function enviar(event: FormEvent) {
    event.preventDefault();
    setErro((await salvar({ acao: "salvar_inicio", periodo, geral, medicina })) ?? "");
  }

  return (
    <form onSubmit={(event) => void enviar(event)} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
      <Campo rotulo="Demais cursos">
        <input required type="date" value={geral} onChange={(event) => setGeral(event.target.value)} className={campo} />
      </Campo>
      <Campo rotulo="Medicina">
        <input required type="date" value={medicina} onChange={(event) => setMedicina(event.target.value)} className={campo} />
      </Campo>
      <button type="submit" className={botaoPrincipal}>
        Salvar datas
      </button>
      <p role="alert" className="text-sm text-danger-ink empty:hidden sm:col-span-3">
        {erro}
      </p>
    </form>
  );
}

function Curso({
  periodo,
  campus,
  curso,
  turnoInicial,
  aulasIniciais,
  salvar,
}: {
  periodo: string;
  campus: string;
  curso: string;
  turnoInicial: Turno;
  aulasIniciais: Aula[];
  salvar: Salvar;
}) {
  const [turno, setTurno] = useState<Turno>(turnoInicial);
  // A chave local mantém cada linha estável ao remover outra.
  const [aulas, setAulas] = useState(() => aulasIniciais.map((aula, index) => ({ ...aula, chave: index })));
  const [proxima, setProxima] = useState(aulasIniciais.length);
  const [erro, setErro] = useState("");

  const mudar = (chave: number, parte: Partial<Aula>) =>
    setAulas((prev) => prev.map((aula) => (aula.chave === chave ? { ...aula, ...parte } : aula)));

  function incluir() {
    setAulas((prev) => [
      ...prev,
      { dia: "Segunda", horario: prev.at(-1)?.horario ?? "", disciplina: "", professor: "", chave: proxima },
    ]);
    setProxima(proxima + 1);
  }

  async function enviar(event: FormEvent) {
    event.preventDefault();
    const limpas = aulas.map(({ dia, horario, disciplina, professor }) => ({ dia, horario, disciplina, professor }));
    setErro((await salvar({ acao: "salvar_curso", periodo, campus, curso, turno, aulas: limpas })) ?? "");
  }

  return (
    <form onSubmit={(event) => void enviar(event)} className="mt-4 grid gap-4">
      <Campo rotulo="Turno" className="sm:max-w-xs">
        <select value={turno} onChange={(event) => setTurno(event.target.value as Turno)} className={campo}>
          {TURNOS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </Campo>
      {aulas.length === 0 && <p className="text-sm text-muted">Nenhuma aula cadastrada. O chat informa só o turno.</p>}
      <ul className="grid gap-3">
        {aulas.map((aula) => (
          <li
            key={aula.chave}
            className="grid items-end gap-2 rounded-xl border border-line p-3 sm:grid-cols-2 lg:grid-cols-[8rem_10rem_1fr_1fr_auto]"
          >
            <Campo rotulo="Dia">
              <select value={aula.dia} onChange={(event) => mudar(aula.chave, { dia: event.target.value as Aula["dia"] })} className={campo}>
                {DIAS.map((dia) => (
                  <option key={dia}>{dia}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Horário">
              <input
                required
                maxLength={40}
                value={aula.horario}
                onChange={(event) => mudar(aula.chave, { horario: event.target.value })}
                placeholder="19h às 21h45"
                className={campo}
              />
            </Campo>
            <Campo rotulo="Disciplina">
              <input
                required
                maxLength={80}
                value={aula.disciplina}
                onChange={(event) => mudar(aula.chave, { disciplina: event.target.value })}
                className={campo}
              />
            </Campo>
            <Campo rotulo="Professor">
              <input
                maxLength={80}
                value={aula.professor}
                onChange={(event) => mudar(aula.chave, { professor: event.target.value })}
                placeholder="Não informado"
                className={campo}
              />
            </Campo>
            <button
              type="button"
              aria-label={`Remover ${aula.disciplina || "aula"}`}
              onClick={() => setAulas((prev) => prev.filter((item) => item.chave !== aula.chave))}
              className={botaoSecundario}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
      <p role="alert" className="text-sm text-danger-ink empty:hidden">
        {erro}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botaoPrincipal}>
          Salvar horário
        </button>
        <button type="button" disabled={aulas.length >= 40} onClick={incluir} className={botaoSecundario}>
          Adicionar aula
        </button>
      </div>
    </form>
  );
}
