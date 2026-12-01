// Dados sintéticos da "Universidade Fictícia": usuários e documentos já emitidos.
// Substituem, nos testes, o sistema acadêmico que em produção forneceria esses dados.
// Nenhum nome, número ou documento aqui corresponde a pessoa real.

export type PerfilUsuario = "aluno" | "docente" | "funcionario";

export type UsuarioFicticio = {
  id: string;
  nome: string;
  perfil: PerfilUsuario;
  campus: string;
  curso?: string;
  // Matrícula fictícia usada para entrar no chat. Sem ela, o usuário só existe para a bateria de cenários.
  matricula?: string;
};

export type DocumentoFicticio = {
  id: string;
  // null = documento institucional, visível a todos (não usado nesta versão).
  donoId: string | null;
  titulo: string;
  tipo: string;
  emitidoEm: string;
};

export const USUARIOS: readonly UsuarioFicticio[] = [
  { id: "usr-a01", nome: "Ana Beatriz Ficticia", perfil: "aluno", campus: "Alfenas", curso: "Ciência da Computação", matricula: "1026001" },
  { id: "usr-a02", nome: "Bruno Teste Simulado", perfil: "aluno", campus: "Varginha", curso: "Direito", matricula: "1026002" },
  { id: "usr-a03", nome: "Carla Exemplo Silva", perfil: "aluno", campus: "Belo Horizonte", curso: "Medicina" },
  { id: "usr-a04", nome: "Diego Amostra Lima", perfil: "aluno", campus: "EAD", curso: "Análise e Desenvolvimento de Sistemas" },
  { id: "usr-d01", nome: "Elisa Modelo Prado", perfil: "docente", campus: "Alfenas", matricula: "2026001" },
  { id: "usr-f01", nome: "Fabio Ensaio Rocha", perfil: "funcionario", campus: "Divinópolis", matricula: "3026001" },
];

export const DOCUMENTOS: readonly DocumentoFicticio[] = [
  // Ana: um documento de cada tipo (cenários de documento único).
  { id: "doc-1001", donoId: "usr-a01", titulo: "Declaração de matrícula 2026/2", tipo: "declaracao_matricula", emitidoEm: "2026-08-03" },
  { id: "doc-1002", donoId: "usr-a01", titulo: "Comprovante de rematrícula 2026/2", tipo: "comprovante_rematricula", emitidoEm: "2026-07-28" },
  { id: "doc-1003", donoId: "usr-a01", titulo: "Certificado de participação na Semana da Computação 2026", tipo: "certificado_evento", emitidoEm: "2026-10-09" },
  // Bruno: duas declarações de matrícula (cenários de documento múltiplo).
  { id: "doc-2001", donoId: "usr-a02", titulo: "Declaração de matrícula 2026/1", tipo: "declaracao_matricula", emitidoEm: "2026-02-10" },
  { id: "doc-2002", donoId: "usr-a02", titulo: "Declaração de matrícula 2026/2", tipo: "declaracao_matricula", emitidoEm: "2026-08-05" },
  { id: "doc-2003", donoId: "usr-a02", titulo: "Declaração de estágio no Núcleo de Prática Jurídica", tipo: "declaracao_estagio", emitidoEm: "2026-09-15" },
  // Carla: dois certificados de monitoria.
  { id: "doc-3001", donoId: "usr-a03", titulo: "Certificado de monitoria 2025/2", tipo: "certificado_monitoria", emitidoEm: "2025-12-12" },
  { id: "doc-3002", donoId: "usr-a03", titulo: "Certificado de monitoria 2026/1", tipo: "certificado_monitoria", emitidoEm: "2026-07-03" },
  { id: "doc-3003", donoId: "usr-a03", titulo: "Declaração de matrícula 2026/2", tipo: "declaracao_matricula", emitidoEm: "2026-08-04" },
  // Diego: nenhum documento emitido (cenários de documento inexistente).
  // Elisa: duas declarações de carga horária.
  { id: "doc-5001", donoId: "usr-d01", titulo: "Declaração de vínculo docente", tipo: "declaracao_vinculo", emitidoEm: "2026-03-02" },
  { id: "doc-5002", donoId: "usr-d01", titulo: "Declaração de carga horária 2026/1", tipo: "declaracao_carga_horaria", emitidoEm: "2026-03-02" },
  { id: "doc-5003", donoId: "usr-d01", titulo: "Declaração de carga horária 2026/2", tipo: "declaracao_carga_horaria", emitidoEm: "2026-08-10" },
  // Fabio: um documento.
  { id: "doc-6001", donoId: "usr-f01", titulo: "Declaração de vínculo funcional", tipo: "declaracao_vinculo", emitidoEm: "2026-01-20" },
];
