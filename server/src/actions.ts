// Actions — Agenda de Manejos Horta com Areia.
//
// Sistema de uso pessoal: tudo é dado do próprio dono (propriedades,
// tarefas, insumos...), gravado via ações e lido de volta sem cache de
// origem externa. A única consulta externa é a verificação interna e
// invisível de novidades no repositório público (ver bloco
// "Novidades do repositório" mais abaixo): ela não aparece na tela,
// não muda nenhum cadastro e serve só para o Muse avisar no chat.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, gte, lte, ne, type Column } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

function getDb(ctx: Ctx) {
  return ctx.db<typeof schema>();
}

// Tipos de operação padrão: os 5 modelos prontos já nascem cadastrados,
// sem a pessoa precisar cadastrar um por um — inclusive numa instalação
// do zero pelo GitHub. A semeadura acontece UMA vez (marcada em
// operation_type_seed_state): cria só os que faltam, comparando por nome
// (sem acento/maiúscula), preserva os tipos que a pessoa já cadastrou e
// nunca duplica. Depois disso, deletar ou desativar um tipo em
// Cadastros é definitivo: ele não volta sozinho. São os mesmos de
// OPERATION_TEMPLATES no cliente.
const DEFAULT_OPERATION_TYPES: {
  name: string;
  category: "defensivo" | "adubacao" | "manejo" | "irrigacao" | "colheita";
  description: string;
  defaultCarenciaDias: number;
}[] = [
  {
    name: "Aplicação de defensivo",
    category: "defensivo",
    description:
      "Modelo pronto: aplicação de defensivo. Confira a bula do produto que você usa e ajuste a carência se precisar.",
    defaultCarenciaDias: 7,
  },
  {
    name: "Aplicação foliar",
    category: "adubacao",
    description:
      "Modelo pronto: aplicação foliar (solução nutritiva / fertilizante aplicado nas folhas).",
    defaultCarenciaDias: 0,
  },
  {
    name: "Sanitização e desinfecção",
    category: "manejo",
    description:
      "Modelo pronto: sanitização e desinfecção de canteiros, ferramentas e estruturas.",
    defaultCarenciaDias: 0,
  },
  {
    name: "Irrigação",
    category: "irrigacao",
    description: "Modelo pronto: irrigação dos canteiros.",
    defaultCarenciaDias: 0,
  },
  {
    name: "Colheita",
    category: "colheita",
    description:
      "Modelo pronto: colheita. A carência vale para as aplicações anteriores, não para a colheita.",
    defaultCarenciaDias: 0,
  },
];

function normalizeNameForCompare(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

async function ensureDefaultOperationTypes(db: Db): Promise<void> {
  let [seedRow] = await db
    .select()
    .from(schema.operationTypeSeedState)
    .where(eq(schema.operationTypeSeedState.id, 1));
  if (!seedRow) {
    const [created] = await db
      .insert(schema.operationTypeSeedState)
      .values({ id: 1, seeded: 0 })
      .returning();
    seedRow = created;
  }
  if (!seedRow || seedRow.seeded === 1) return;
  const existing = await db.select().from(schema.operationTypes);
  const existingNames = new Set(existing.map((o) => normalizeNameForCompare(o.name)));
  for (const t of DEFAULT_OPERATION_TYPES) {
    if (existingNames.has(normalizeNameForCompare(t.name))) continue;
    await db.insert(schema.operationTypes).values({
      name: t.name,
      category: t.category,
      description: t.description,
      defaultCarenciaDias: t.defaultCarenciaDias,
      active: 1,
    });
  }
  await db
    .update(schema.operationTypeSeedState)
    .set({ seeded: 1, seededAt: new Date() })
    .where(eq(schema.operationTypeSeedState.id, 1));
}

// Executor padrão: o dono. Toda programação e tarefa precisa de um executor
// definido; quando nenhum trabalhador é escolhido, quem executa é o dono.
const OWNER_EXECUTOR = "Você";

function executorOrOwner(responsible: string): string {
  return responsible.trim() ? responsible : OWNER_EXECUTOR;
}
type Db = ReturnType<typeof getDb>;

// ---------- helpers de data (datas são texto ISO "YYYY-MM-DD") ----------

function parseDate(value: string): Date {
  const [y = 1970, m = 1, d = 1] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(value: string, days: number): string {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

function todayStr(): string {
  return formatDate(new Date());
}

// Datas de ocorrência de uma programação entre startDate e untilDate
// (inclusive). Recorrência semanal usa os dias da semana marcados; sem
// nenhum marcado, usa o dia da semana da data inicial.
function occurrenceDates(s: {
  startDate: string;
  recurrence: string;
  intervalCount: number;
  weekdays: string;
  untilDate: string;
}): string[] {
  const dates: string[] = [];
  const start = s.startDate;
  const until = s.untilDate || addDays(start, 370);
  if (until < start) return dates;
  const interval = Math.max(1, s.intervalCount || 1);

  if (s.recurrence === "unica") {
    return [start];
  }
  if (s.recurrence === "diaria") {
    for (let d = start; d <= until && dates.length < 400; d = addDays(d, interval)) {
      dates.push(d);
    }
    return dates;
  }
  if (s.recurrence === "semanal") {
    const marked = s.weekdays
      .split(",")
      .map((x) => x.trim())
      .filter((x) => x !== "")
      .map((x) => Number(x))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    const wanted = marked.length > 0 ? marked : [parseDate(start).getDay()];
    // Segunda-feira da semana da data inicial.
    const dow = parseDate(start).getDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    let weekStart = addDays(start, mondayOffset);
    while (weekStart <= until && dates.length < 400) {
      for (let i = 0; i < 7 && dates.length < 400; i++) {
        const day = addDays(weekStart, i);
        if (day >= start && day <= until && wanted.includes(parseDate(day).getDay())) {
          dates.push(day);
        }
      }
      weekStart = addDays(weekStart, 7 * interval);
    }
    return dates.sort();
  }
  // mensal: mesmo dia do mês, a cada `interval` meses
  const base = parseDate(start);
  let cursor = new Date(base.getFullYear(), base.getMonth(), 1);
  while (formatDate(cursor) <= until && dates.length < 400) {
    const lastDay = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const day = Math.min(base.getDate(), lastDay);
    const candidate = formatDate(new Date(cursor.getFullYear(), cursor.getMonth(), day));
    if (candidate >= start && candidate <= until) dates.push(candidate);
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + interval, 1);
  }
  return dates;
}

// Carência efetiva de uma tarefa: a da tarefa, senão a do insumo, senão a do
// tipo de operação.
async function effectiveCarencia(
  db: Db,
  task: { carenciaDias: number | null; inputId: number | null; operationTypeId: number | null },
): Promise<number> {
  if (task.carenciaDias != null) return task.carenciaDias;
  if (task.inputId != null) {
    const [row] = await db.select().from(schema.inputs).where(eq(schema.inputs.id, task.inputId));
    if (row) return row.carenciaDias;
  }
  if (task.operationTypeId != null) {
    const [row] = await db
      .select()
      .from(schema.operationTypes)
      .where(eq(schema.operationTypes.id, task.operationTypeId));
    if (row) return row.defaultCarenciaDias;
  }
  return 0;
}

// Calcula para onde o estoque volta ao desfazer/cancelar/excluir uma tarefa
// cuja baixa já foi aplicada: retorna o insumo e o saldo restaurado, ou null
// quando não há o que devolver. Quem chama monta o statement de update.
async function stockRestoreTarget(
  db: Db,
  task: TaskRow,
): Promise<{ inputId: number; stock: number } | null> {
  if (task.stockApplied !== 1 || task.inputId == null) return null;
  // Devolve exatamente o que foi baixado (numa execução confirmada com
  // estoque insuficiente, baixou só o que havia — não a quantidade cheia).
  const amount = task.stockDeducted ?? task.quantity;
  if (amount == null || amount <= 0) return null;
  const [input] = await db.select().from(schema.inputs).where(eq(schema.inputs.id, task.inputId));
  if (!input) return null;
  return { inputId: input.id, stock: Math.round((input.stock + amount) * 1000) / 1000 };
}

// ---------- schemas compartilhados ----------

const idOrNull = z.number().int().positive().nullable().default(null);
const optText = (max: number) => z.string().trim().max(max).default("");
const dateText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .or(z.literal(""));

const okResponse = z.object({ ok: z.literal(true) });
const idResponse = z.object({ ok: z.literal(true), id: z.number() });

const taskStatus = z.enum(["pendente", "ciente", "executada", "revisada", "cancelada"]);

const taskOut = z.object({
  id: z.number(),
  scheduleId: z.number().nullable(),
  title: z.string(),
  operationTypeId: z.number().nullable(),
  productionPlaceId: z.number().nullable(),
  cycleId: z.number().nullable(),
  inputId: z.number().nullable(),
  responsible: z.string(),
  date: z.string(),
  timeStart: z.string(),
  timeEnd: z.string(),
  status: taskStatus,
  dose: z.string(),
  volume: z.string(),
  quantity: z.number().nullable(),
  stockApplied: z.boolean(),
  carenciaDias: z.number().nullable(),
  effectiveCarenciaDias: z.number(),
  releaseDate: z.string().nullable(),
  executionNotes: z.string(),
  notes: z.string(),
});

type TaskRow = typeof schema.tasks.$inferSelect;

async function taskToOut(db: Db, row: TaskRow): Promise<z.infer<typeof taskOut>> {
  const carencia = await effectiveCarencia(db, row);
  const done = row.status === "executada" || row.status === "revisada";
  return {
    id: row.id,
    scheduleId: row.scheduleId,
    title: row.title,
    operationTypeId: row.operationTypeId,
    productionPlaceId: row.productionPlaceId,
    cycleId: row.cycleId,
    inputId: row.inputId,
    responsible: executorOrOwner(row.responsible),
    date: row.date,
    timeStart: row.timeStart,
    timeEnd: row.timeEnd,
    status: row.status,
    dose: row.dose,
    volume: row.volume,
    quantity: row.quantity,
    stockApplied: row.stockApplied === 1,
    carenciaDias: row.carenciaDias,
    effectiveCarenciaDias: carencia,
    releaseDate: done && carencia > 0 ? addDays(row.date, carencia) : null,
    executionNotes: row.executionNotes,
    notes: row.notes,
  };
}

const carenciaItem = z.object({
  taskId: z.number(),
  title: z.string(),
  date: z.string(),
  releaseDate: z.string(),
  carenciaDias: z.number(),
  cycleId: z.number().nullable(),
  productionPlaceId: z.number().nullable(),
  inputId: z.number().nullable(),
  active: z.boolean(),
});

const catalogOut = z.object({
  productionPlaces: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      kind: z.string(),
      place: z.string(),
      city: z.string(),
      state: z.string(),
      notes: z.string(),
      active: z.number(),
    }),
  ),
  crops: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      variety: z.string(),
      notes: z.string(),
      active: z.number(),
    }),
  ),
  cycles: z.array(
    z.object({
      id: z.number(),
      label: z.string(),
      productionPlaceId: z.number().nullable(),
      cropId: z.number().nullable(),
      plantedOn: z.string(),
      expectedHarvestOn: z.string(),
      status: z.enum(["ativo", "colhido", "encerrado"]),
      notes: z.string(),
    }),
  ),
  operationTypes: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      category: z.string(),
      description: z.string(),
      defaultCarenciaDias: z.number(),
      active: z.number(),
    }),
  ),
  inputs: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      kind: z.string(),
      unit: z.string(),
      stock: z.number(),
      lowStockThreshold: z.number(),
      carenciaDias: z.number(),
      notes: z.string(),
      active: z.number(),
    }),
  ),
  employees: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      role: z.string(),
      contact: z.string(),
      notes: z.string(),
      active: z.number(),
    }),
  ),
  schedules: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      operationTypeId: z.number().nullable(),
      productionPlaceId: z.number().nullable(),
      cycleId: z.number().nullable(),
      inputId: z.number().nullable(),
      responsible: z.string(),
      startDate: z.string(),
      timeStart: z.string(),
      timeEnd: z.string(),
      recurrence: z.string(),
      intervalCount: z.number(),
      weekdays: z.string(),
      untilDate: z.string(),
      dose: z.string(),
      volume: z.string(),
      quantity: z.number().nullable(),
      carenciaDias: z.number().nullable(),
      notes: z.string(),
      active: z.number(),
    }),
  ),
});

// ---------- Configuração inicial: pular e configurar depois ----------
//
// INSTRUÇÃO EMBUTIDA PARA O MUSE DE QUEM INSTALOU ESTE SISTEMA:
// 1. A instalação NÃO começa com perguntas. Conforme as orientações do
//    repositório (README e INSTALACAO, que valem só no chat), depois do
//    "Sim" da confirmação de segurança você instala o sistema direto e
//    automaticamente, vazio, sem nenhuma pergunta de configuração, e só
//    depois mostra o sistema à pessoa. NENHUMA pergunta sobre instalar
//    direto ou configurar passo a passo aparece dentro do sistema, em
//    nenhuma tela — essa conversa é só no chat, nas orientações do
//    repositório.
// 2. Dentro do sistema, os Primeiros passos são só um checklist guiado
//    simples, com um botão discreto "Pular a configuração inicial" e um
//    X para fechar o guia. Quem fecha vê só a faixa discreta
//    "Configuração inicial pulada", com "Ver os Primeiros passos" e
//    "Ir para Cadastros" para voltar depois.
// 3. Rode a ação `setSetupDismissed` com dismissed = true quando a
//    pessoa dispensar o checklist, para ele não ficar cobrando; com
//    dismissed = false, o guia volta a aparecer.
// 4. Pular não trava nada: a pessoa usa o sistema do jeito que está e
//    configura tudo depois, quando quiser, manualmente em Cadastros.
//    Trabalhador só é obrigatório quando ela for configurar de verdade;
//    nas programações e tarefas, o executor continua sendo obrigatório,
//    com o dono como padrão.
// 5. Configurar passo a passo, com perguntas uma de cada vez, só
//    acontece depois da instalação, no chat, e só se a pessoa quiser.

const setupStateOut = z.object({
  dismissed: z.boolean(),
  dismissedAt: z.string().nullable(),
  instrucaoParaOMuse: z.string(),
});

const INSTRUCAO_CONFIGURACAO_INICIAL =
  "A instalação não começa com perguntas: conforme as orientações do repositório (README e INSTALACAO, que valem só no chat), depois do 'Sim' da confirmação de segurança, instale o sistema direto e automaticamente, vazio, sem nenhuma pergunta de configuração, e só depois mostre o sistema à pessoa. Nenhuma pergunta sobre instalar direto ou configurar passo a passo aparece dentro do sistema, em nenhuma tela. Dentro do sistema, os Primeiros passos são só um checklist guiado simples, com um botão discreto 'Pular a configuração inicial' e um X para fechar o guia; quem fecha vê a faixa discreta 'Configuração inicial pulada', com 'Ver os Primeiros passos' e 'Ir para Cadastros'. Use a ação setSetupDismissed para dispensar ou reabrir o checklist. Configurar passo a passo, com perguntas uma de cada vez, só acontece depois da instalação, no chat, e só se a pessoa quiser.";

type SetupStateRow = typeof schema.setupState.$inferSelect;

async function ensureSetupState(db: Db): Promise<SetupStateRow> {
  const [row] = await db
    .select()
    .from(schema.setupState)
    .where(eq(schema.setupState.id, 1));
  if (row) return row;
  const [created] = await db
    .insert(schema.setupState)
    .values({ id: 1, dismissed: 0 })
    .returning();
  if (!created) throw new Error("Não foi possível preparar a configuração inicial.");
  return created;
}

function setupStatePayload(row: SetupStateRow): z.infer<typeof setupStateOut> {
  return {
    dismissed: row.dismissed === 1,
    dismissedAt: row.dismissedAt ? row.dismissedAt.toISOString() : null,
    instrucaoParaOMuse: INSTRUCAO_CONFIGURACAO_INICIAL,
  };
}

// ---------- Previsão do tempo (Open-Meteo) ----------
//
// A localização NUNCA é fixa no código: é a cidade/estado que a própria
// pessoa preenche no cadastro do Local de produção (em Cadastros), vazia
// por padrão. Sem cidade preenchida, nenhuma busca é feita e o Painel do
// dia mostra só o aviso "Configure a localização do local de produção em
// Cadastros para ver a previsão do tempo" — sem erro e sem dado inventado.
// Fonte: Open-Meteo (https://open-meteo.com), gratuito, sem login nem
// chave, com geocodificação da cidade em
// https://geocoding-api.open-meteo.com/v1/search e previsão em
// https://api.open-meteo.com/v1/forecast.

const weatherDayOut = z.object({
  date: z.string(),
  tempMin: z.number().nullable(),
  tempMax: z.number().nullable(),
  precipitationMm: z.number().nullable(),
  precipitationProbability: z.number().nullable(),
});

const weatherOut = z.object({
  configured: z.boolean(),
  ok: z.boolean(),
  error: z.string(),
  placeName: z.string(),
  locationLabel: z.string(),
  fetchedAt: z.string().nullable(),
  current: z
    .object({
      temperature: z.number().nullable(),
      humidity: z.number().nullable(),
      windKmh: z.number().nullable(),
      precipitationMm: z.number().nullable(),
    })
    .nullable(),
  today: weatherDayOut.nullable(),
  tomorrow: weatherDayOut.nullable(),
});

/** Minúsculas, sem acentos e sem espaços nas pontas — para comparar nomes. */
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

// Sigla → nome do estado, para casar o estado digitado (ex.: "SP") com o
// nome que a geocodificação do Open-Meteo devolve (ex.: "São Paulo").
const UF_NAMES: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia",
  CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás",
  MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul",
  MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná",
  PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia",
  RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe",
  TO: "Tocantins",
};

// ---------- Novidades do repositório (interno, invisível na tela) ----------
//
// INSTRUÇÃO EMBUTIDA PARA O MUSE DE QUEM INSTALOU ESTE SISTEMA:
// 1. Duas vezes por semana (segunda e quinta de manhã), em segundo plano, rode a ação `checkForUpdates`
//    (ela já roda sozinha por agendamento; se desconfiar que está velha,
//    rode de novo). Ela olha o repositório público e guarda o resultado.
// 2. Se `hasUpdate` voltar verdadeiro, avise a pessoa NO CHAT, em
//    linguagem simples, sem palavra difícil: diga que tem novidade no
//    sistema, explique com as suas palavras o que mudou (use
//    `latestCommitMessage`) e pergunte se ela quer atualizar.
// 3. NUNCA atualize sozinho. Só atualize depois que a pessoa aprovar
//    no chat, com clareza.
// 4. Ao atualizar, siga este passo a passo seguro, sem pular etapa:
//    a) antes de tudo, guarde e conte os dados da pessoa (use as
//       contagens de `contagensDosDados` desta ação);
//    b) atualize só o código e o visual — o banco de dados dela fica
//       intacto, do jeito que está;
//    c) nunca apague, nunca zere e nunca recrie o banco por cima;
//       se precisar mudar uma tabela, migre sem apagar nada;
//    d) depois de atualizar, confira e conte os dados de novo e avise
//       a pessoa no chat se está tudo lá.
// 5. Se `hasUpdate` for falso, não precisa avisar nada.

const REPO_URL =
  "https://github.com/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia";
const REPO_API_LATEST_COMMIT =
  "https://api.github.com/repos/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia/commits/main";
const INSTALLED_VERSION = "1.0";
const INSTALLED_COMMIT = "8ac2bff0";

const INSTRUCAO_NOVIDADES =
  "Verifique o repositório público duas vezes por semana (segunda e quinta de manhã), em segundo plano. Se tiver novidade, avise no chat em linguagem simples o que mudou e pergunte se a pessoa quer atualizar. Nunca atualize sozinho e nunca apague os dados dela: antes de atualizar, guarde e conte os dados; atualize só código e visual, com o banco intacto; depois confira tudo de novo e avise no chat.";

const updateStatusOut = z.object({
  installedVersion: z.string(),
  installedCommit: z.string(),
  repoUrl: z.string(),
  latestCommit: z.string(),
  latestCommitMessage: z.string(),
  latestCommitDate: z.string(),
  latestCommitUrl: z.string(),
  hasUpdate: z.boolean(),
  lastCheckedAt: z.string().nullable(),
  lastCheckStatus: z.string(),
  lastCheckError: z.string(),
  instrucaoParaOMuse: z.string(),
  contagensDosDados: z.object({
    locaisDeProducao: z.number(),
    culturas: z.number(),
    ciclos: z.number(),
    tiposDeOperacao: z.number(),
    insumos: z.number(),
    trabalhadores: z.number(),
    programacoes: z.number(),
    tarefas: z.number(),
  }),
});

type UpdateStateRow = typeof schema.updateState.$inferSelect;

async function ensureUpdateState(db: Db): Promise<UpdateStateRow> {
  const [row] = await db
    .select()
    .from(schema.updateState)
    .where(eq(schema.updateState.id, 1));
  if (row) return row;
  const [created] = await db
    .insert(schema.updateState)
    .values({
      id: 1,
      installedVersion: INSTALLED_VERSION,
      installedCommit: INSTALLED_COMMIT,
    })
    .returning();
  if (!created) throw new Error("Não foi possível preparar a verificação de novidades.");
  return created;
}

async function updateStatusPayload(
  db: Db,
  row: UpdateStateRow,
): Promise<z.infer<typeof updateStatusOut>> {
  const [places, crops, cycles, ops, inputs, employees, schedules, tasks] =
    await Promise.all([
      db.select().from(schema.productionPlaces),
      db.select().from(schema.crops),
      db.select().from(schema.cycles),
      db.select().from(schema.operationTypes),
      db.select().from(schema.inputs),
      db.select().from(schema.employees),
      db.select().from(schema.schedules),
      db.select().from(schema.tasks),
    ]);
  return {
    installedVersion: row.installedVersion,
    installedCommit: row.installedCommit,
    repoUrl: REPO_URL,
    latestCommit: row.latestCommit,
    latestCommitMessage: row.latestCommitMessage,
    latestCommitDate: row.latestCommitDate,
    latestCommitUrl: row.latestCommitUrl,
    hasUpdate: row.hasUpdate === 1,
    lastCheckedAt: row.lastCheckedAt ? row.lastCheckedAt.toISOString() : null,
    lastCheckStatus: row.lastCheckStatus,
    lastCheckError: row.lastCheckError,
    instrucaoParaOMuse: INSTRUCAO_NOVIDADES,
    contagensDosDados: {
      locaisDeProducao: places.length,
      culturas: crops.length,
      ciclos: cycles.length,
      tiposDeOperacao: ops.length,
      insumos: inputs.length,
      trabalhadores: employees.length,
      programacoes: schedules.length,
      tarefas: tasks.length,
    },
  };
}

export const Actions = {
  getSetupState: defineAction({
    description:
      "Retorna se a pessoa já dispensou (pulou) o checklist dos Primeiros passos para configurar depois. Serve para o Painel do dia saber se mostra o guia simples — só o checklist, com o botão discreto 'Pular a configuração inicial' e o X para fechar —, a faixa discreta 'Configuração inicial pulada' para reabri-lo, ou nada. Nenhuma pergunta sobre instalar direto ou configurar passo a passo aparece dentro do sistema: essa conversa é só no chat, nas orientações do repositório.",
    request: z.object({}),
    response: setupStateOut,
    async handler(ctx): Promise<z.infer<typeof setupStateOut>> {
      const db = ctx.db<typeof schema>();
      const row = await ensureSetupState(db);
      return setupStatePayload(row);
    },
  }),

  setSetupDismissed: defineAction({
    description:
      "Dispensa ou reabre o checklist dos Primeiros passos. Com dismissed = true, a pessoa fechou o guia pelo botão discreto 'Pular a configuração inicial' ou pelo X, e o Painel do dia mostra só a faixa discreta 'Configuração inicial pulada'; ela configura tudo depois, manualmente, em Cadastros. Com dismissed = false, o guia simples volta a aparecer no Painel do dia. Não cria, não apaga e não altera nenhum cadastro.",
    request: z.object({ dismissed: z.boolean() }),
    response: setupStateOut,
    async handler(ctx, args): Promise<z.infer<typeof setupStateOut>> {
      const db = ctx.db<typeof schema>();
      await ensureSetupState(db);
      const [row] = await db
        .update(schema.setupState)
        .set({
          dismissed: args.dismissed ? 1 : 0,
          dismissedAt: args.dismissed ? new Date() : null,
        })
        .where(eq(schema.setupState.id, 1))
        .returning();
      if (!row) throw new Error("Não foi possível salvar essa escolha.");
      return setupStatePayload(row);
    },
  }),

  getUpdateStatus: defineAction({
    description:
      "Uso interno, sem nada na tela: retorna a versão instalada, o resultado guardado da última verificação de novidades no repositório público e a contagem atual dos dados da pessoa (para a atualização segura conferir antes e depois).",
    request: z.object({}),
    response: updateStatusOut,
    async handler(ctx): Promise<z.infer<typeof updateStatusOut>> {
      const db = ctx.db<typeof schema>();
      const row = await ensureUpdateState(db);
      return await updateStatusPayload(db, row);
    },
  }),

  checkForUpdates: defineAction({
    description:
      "Uso interno, em segundo plano (roda sozinha duas vezes por semana, segunda e quinta de manhã): olha o repositório público, compara o commit mais novo com a versão instalada e guarda o resultado. Não atualiza nada, não apaga nada e não muda nenhum cadastro — quem avisa a pessoa é o Muse, no chat, e a atualização só acontece depois da aprovação dela.",
    request: z.object({}),
    response: updateStatusOut,
    async handler(ctx): Promise<z.infer<typeof updateStatusOut>> {
      const db = ctx.db<typeof schema>();
      const row = await ensureUpdateState(db);
      const now = new Date();
      try {
        const res = await fetch(REPO_API_LATEST_COMMIT, {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "agenda-de-manejos-verificacao-novidades",
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
        const data = (await res.json()) as {
          sha?: string;
          html_url?: string;
          commit?: { message?: string; author?: { date?: string } };
        };
        const latestCommit = data.sha ?? "";
        if (!latestCommit) throw new Error("Resposta do GitHub sem commit.");
        const sameAsInstalled =
          latestCommit === row.installedCommit ||
          latestCommit.startsWith(row.installedCommit) ||
          row.installedCommit.startsWith(latestCommit);
        const patch = {
          latestCommit,
          latestCommitMessage: (data.commit?.message ?? "").slice(0, 500),
          latestCommitDate: data.commit?.author?.date ?? "",
          latestCommitUrl: data.html_url ?? "",
          hasUpdate: sameAsInstalled ? 0 : 1,
          lastCheckedAt: now,
          lastCheckStatus: "ok",
          lastCheckError: "",
        };
        await db
          .update(schema.updateState)
          .set(patch)
          .where(eq(schema.updateState.id, 1));
        return await updateStatusPayload(db, { ...row, ...patch });
      } catch (e) {
        const patch = {
          lastCheckedAt: now,
          lastCheckStatus: "erro",
          lastCheckError:
            e instanceof Error ? e.message.slice(0, 300) : "Erro ao verificar novidades.",
        };
        await db
          .update(schema.updateState)
          .set(patch)
          .where(eq(schema.updateState.id, 1));
        return await updateStatusPayload(db, { ...row, ...patch });
      }
    },
  }),

  getWeather: defineAction({
    description:
      "Busca a previsão do tempo no Open-Meteo (gratuito, sem login nem chave) para o primeiro local de produção ativo que tenha cidade preenchida no cadastro. A localização é sempre a que a própria pessoa cadastrou — nenhuma cidade é fixa no código. Sem cidade cadastrada, retorna configured = false e a tela mostra só o aviso para configurar a localização em Cadastros, sem nenhum dado inventado. Com cidade, geocodifica pelo Open-Meteo, guarda as coordenadas no cadastro e retorna temperatura atual/mínima/máxima, umidade, vento e chuva de hoje e amanhã.",
    request: z.object({}),
    response: weatherOut,
    async handler(ctx): Promise<z.infer<typeof weatherOut>> {
      const db = ctx.db<typeof schema>();
      const places = await db
        .select()
        .from(schema.productionPlaces)
        .where(eq(schema.productionPlaces.active, 1))
        .orderBy(asc(schema.productionPlaces.id));
      const place = places.find((p) => p.city.trim() !== "");
      if (!place) {
        return {
          configured: false,
          ok: false,
          error: "",
          placeName: "",
          locationLabel: "",
          fetchedAt: null,
          current: null,
          today: null,
          tomorrow: null,
        };
      }
      const locationLabel = [place.city.trim(), place.state.trim()]
        .filter(Boolean)
        .join(" - ");
      try {
        let latitude = place.latitude;
        let longitude = place.longitude;
        let resolved = place.resolvedLocation;
        if (latitude == null || longitude == null) {
          const geoUrl =
            "https://geocoding-api.open-meteo.com/v1/search?count=10&language=pt&format=json&name=" +
            encodeURIComponent(place.city.trim());
          const geoRes = await fetch(geoUrl, {
            headers: { "User-Agent": "sistema-operacoes-manejo-previsao" },
            signal: AbortSignal.timeout(15000),
          });
          if (!geoRes.ok) throw new Error(`Open-Meteo respondeu ${geoRes.status}`);
          const geoData = (await geoRes.json()) as {
            results?: {
              latitude?: number;
              longitude?: number;
              name?: string;
              admin1?: string;
              country_code?: string;
            }[];
          };
          const results = geoData.results ?? [];
          const wantedState = normalizeText(place.state);
          const wantedUf = UF_NAMES[place.state.trim().toUpperCase()] ?? "";
          const picked =
            results.find(
              (r) =>
                r.country_code === "BR" &&
                wantedState !== "" &&
                (normalizeText(r.admin1 ?? "") === wantedState ||
                  normalizeText(r.admin1 ?? "") === normalizeText(wantedUf)),
            ) ??
            results.find((r) => r.country_code === "BR") ??
            results[0];
          if (!picked || picked.latitude == null || picked.longitude == null) {
            throw new Error(
              `Não encontrei a cidade “${place.city.trim()}” no serviço de previsão. Confira a grafia no cadastro do local de produção.`,
            );
          }
          latitude = picked.latitude;
          longitude = picked.longitude;
          resolved = [picked.name ?? place.city.trim(), picked.admin1 ?? ""]
            .filter(Boolean)
            .join(" - ");
          await db
            .update(schema.productionPlaces)
            .set({ latitude, longitude, resolvedLocation: resolved })
            .where(eq(schema.productionPlaces.id, place.id));
        }

        const forecastUrl =
          "https://api.open-meteo.com/v1/forecast?timezone=auto&forecast_days=3" +
          `&latitude=${latitude}&longitude=${longitude}` +
          "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m" +
          "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max";
        const fcRes = await fetch(forecastUrl, {
          headers: { "User-Agent": "sistema-operacoes-manejo-previsao" },
          signal: AbortSignal.timeout(15000),
        });
        if (!fcRes.ok) throw new Error(`Open-Meteo respondeu ${fcRes.status}`);
        const fc = (await fcRes.json()) as {
          current?: {
            temperature_2m?: number;
            relative_humidity_2m?: number;
            precipitation?: number;
            wind_speed_10m?: number;
          };
          daily?: {
            time?: string[];
            temperature_2m_max?: (number | null)[];
            temperature_2m_min?: (number | null)[];
            precipitation_sum?: (number | null)[];
            precipitation_probability_max?: (number | null)[];
          };
        };
        const dayAt = (idx: number): z.infer<typeof weatherDayOut> | null => {
          const date = fc.daily?.time?.[idx];
          if (!date) return null;
          const num = (v: number | null | undefined) =>
            v == null ? null : Math.round(v * 10) / 10;
          return {
            date,
            tempMin: num(fc.daily?.temperature_2m_min?.[idx]),
            tempMax: num(fc.daily?.temperature_2m_max?.[idx]),
            precipitationMm: num(fc.daily?.precipitation_sum?.[idx]),
            precipitationProbability: num(fc.daily?.precipitation_probability_max?.[idx]),
          };
        };
        const todayIdx = Math.max(0, (fc.daily?.time ?? []).indexOf(todayStr()));
        const round1 = (v: number | undefined) =>
          v == null ? null : Math.round(v * 10) / 10;
        return {
          configured: true,
          ok: true,
          error: "",
          placeName: place.name,
          locationLabel: resolved || locationLabel,
          fetchedAt: new Date().toISOString(),
          current: fc.current
            ? {
                temperature: round1(fc.current.temperature_2m),
                humidity: round1(fc.current.relative_humidity_2m),
                windKmh: round1(fc.current.wind_speed_10m),
                precipitationMm: round1(fc.current.precipitation),
              }
            : null,
          today: dayAt(todayIdx),
          tomorrow: dayAt(todayIdx + 1),
        };
      } catch (e) {
        return {
          configured: true,
          ok: false,
          error:
            e instanceof Error
              ? e.message.slice(0, 300)
              : "Não foi possível buscar a previsão do tempo agora.",
          placeName: place.name,
          locationLabel,
          fetchedAt: null,
          current: null,
          today: null,
          tomorrow: null,
        };
      }
    },
  }),

  getCatalog: defineAction({
    description:
      "Retorna todos os cadastros: locais de produção, culturas, ciclos, tipos de operação, insumos, trabalhadores e tarefas rotineiras. Na primeira abertura, os 5 tipos de operação modelo já nascem cadastrados (semeadura única, sem duplicar por nome e preservando cadastros da pessoa; depois ela pode deletar qualquer um em Cadastros e ele não volta).",
    request: z.object({}),
    response: catalogOut,
    async handler(ctx): Promise<z.infer<typeof catalogOut>> {
      const db = ctx.db<typeof schema>();
      await ensureDefaultOperationTypes(db);
      const [productionPlaces, crops, cycles, operationTypes, inputs, employees, schedules] =
        await Promise.all([
          db.select().from(schema.productionPlaces).orderBy(asc(schema.productionPlaces.name)),
          db.select().from(schema.crops).orderBy(asc(schema.crops.name)),
          db.select().from(schema.cycles).orderBy(desc(schema.cycles.id)),
          db.select().from(schema.operationTypes).orderBy(asc(schema.operationTypes.name)),
          db.select().from(schema.inputs).orderBy(asc(schema.inputs.name)),
          db.select().from(schema.employees).orderBy(asc(schema.employees.name)),
          db.select().from(schema.schedules).orderBy(desc(schema.schedules.id)),
        ]);
      return {
        productionPlaces: productionPlaces.map((pp) => ({ id: pp.id, name: pp.name, kind: pp.kind, place: pp.place, city: pp.city, state: pp.state, notes: pp.notes, active: pp.active })),
        crops,
        cycles: cycles.map((c) => ({ id: c.id, label: c.label, productionPlaceId: c.productionPlaceId, cropId: c.cropId, plantedOn: c.plantedOn, expectedHarvestOn: c.expectedHarvestOn, status: c.status, notes: c.notes })),
        operationTypes,
        inputs,
        employees,
        schedules: schedules.map((s) => ({ id: s.id, title: s.title, operationTypeId: s.operationTypeId, productionPlaceId: s.productionPlaceId, cycleId: s.cycleId, inputId: s.inputId, responsible: executorOrOwner(s.responsible), startDate: s.startDate, timeStart: s.timeStart, timeEnd: s.timeEnd, recurrence: s.recurrence, intervalCount: s.intervalCount, weekdays: s.weekdays, untilDate: s.untilDate, dose: s.dose, volume: s.volume, quantity: s.quantity, carenciaDias: s.carenciaDias, notes: s.notes, active: s.active })),
      };
    },
  }),

  listTasks: defineAction({
    description:
      "Lista as tarefas (ocorrências da agenda) entre duas datas, inclusive, em ordem cronológica, com a carência efetiva e a data de liberação para colheita.",
    request: z.object({
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ tasks: z.array(taskOut), today: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tasks)
        .where(and(gte(schema.tasks.date, args.from), lte(schema.tasks.date, args.to)))
        .orderBy(asc(schema.tasks.date), asc(schema.tasks.timeStart), asc(schema.tasks.id));
      const tasks = await Promise.all(rows.map((row) => taskToOut(db, row)));
      return { tasks, today: todayStr() };
    },
  }),

  listCarencias: defineAction({
    description:
      "Lista as aplicações já executadas ou revisadas cuja carência ainda está correndo ou terminou há pouco, com a data de liberação para colheita.",
    request: z.object({}),
    response: z.object({
      items: z.array(carenciaItem),
      today: z.string(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const today = todayStr();
      const rows = await db
        .select()
        .from(schema.tasks)
        .where(ne(schema.tasks.status, "cancelada"))
        .orderBy(desc(schema.tasks.date));
      const items: z.infer<typeof carenciaItem>[] = [];
      for (const row of rows) {
        if (row.status !== "executada" && row.status !== "revisada") continue;
        const carencia = await effectiveCarencia(db, row);
        if (carencia <= 0) continue;
        const releaseDate = addDays(row.date, carencia);
        // Mostra o que está em carência e o que liberou nos últimos 30 dias.
        if (releaseDate < addDays(today, -30)) continue;
        items.push({
          taskId: row.id,
          title: row.title,
          date: row.date,
          releaseDate,
          carenciaDias: carencia,
          cycleId: row.cycleId,
          productionPlaceId: row.productionPlaceId,
          inputId: row.inputId,
          active: releaseDate > today,
        });
      }
      items.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
      return { items, today };
    },
  }),

  saveProductionPlace: defineAction({
    description: "Cria ou atualiza um local de produção (horta, canteiro, estufa) — entidade única que substitui propriedade e local. Cidade e estado são a localização que a própria pessoa preenche para a previsão do tempo (Open-Meteo); ficam vazios por padrão e, ao mudar, as coordenadas resolvidas são limpas para o sistema buscar de novo.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1, "Informe o nome do local de produção").max(120),
      kind: optText(60),
      place: optText(160),
      city: optText(120),
      state: optText(60),
      notes: optText(500),
      active: z.boolean().default(true),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        kind: args.kind || "Canteiro",
        place: args.place,
        city: args.city,
        state: args.state,
        notes: args.notes,
        active: args.active ? 1 : 0,
      };
      if (args.id) {
        // Se a cidade ou o estado mudou, as coordenadas guardadas não
        // valem mais: limpa para a próxima consulta resolver de novo.
        const [current] = await db
          .select()
          .from(schema.productionPlaces)
          .where(eq(schema.productionPlaces.id, args.id));
        if (current && (current.city !== args.city || current.state !== args.state)) {
          await db
            .update(schema.productionPlaces)
            .set({ ...values, latitude: null, longitude: null, resolvedLocation: "" })
            .where(eq(schema.productionPlaces.id, args.id));
          ctx.invalidateQueries();
          return { ok: true, id: args.id };
        }
      }
      if (args.id) {
        await db.update(schema.productionPlaces).set(values).where(eq(schema.productionPlaces.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.productionPlaces).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar o local de produção.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  saveCrop: defineAction({
    description: "Cria ou atualiza uma cultura/variedade.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1, "Informe a cultura").max(120),
      variety: optText(120),
      notes: optText(500),
      active: z.boolean().default(true),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        variety: args.variety,
        notes: args.notes,
        active: args.active ? 1 : 0,
      };
      if (args.id) {
        await db.update(schema.crops).set(values).where(eq(schema.crops.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.crops).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar a cultura.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  saveCycle: defineAction({
    description: "Cria ou atualiza um ciclo/lote de plantio.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      label: z.string().trim().min(1, "Informe o nome do ciclo/lote").max(120),
      productionPlaceId: idOrNull,
      cropId: idOrNull,
      plantedOn: dateText.default(""),
      expectedHarvestOn: dateText.default(""),
      status: z.enum(["ativo", "colhido", "encerrado"]).default("ativo"),
      notes: optText(500),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        label: args.label,
        productionPlaceId: args.productionPlaceId,
        cropId: args.cropId,
        plantedOn: args.plantedOn,
        expectedHarvestOn: args.expectedHarvestOn,
        status: args.status,
        notes: args.notes,
      };
      if (args.id) {
        await db.update(schema.cycles).set(values).where(eq(schema.cycles.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.cycles).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar o ciclo.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  saveOperationType: defineAction({
    description:
      "Cria ou atualiza um tipo de operação (ex.: aplicação de defensivo, aplicação foliar), com categoria e carência padrão.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1, "Informe o nome da operação").max(120),
      category: z
        .enum([
          "defensivo",
          "adubacao",
          "irrigacao",
          "plantio",
          "colheita",
          "manejo",
          "monitoramento",
          "outro",
        ])
        .default("manejo"),
      description: optText(500),
      defaultCarenciaDias: z.number().int().min(0).max(365).default(0),
      active: z.boolean().default(true),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        category: args.category,
        description: args.description,
        defaultCarenciaDias: args.defaultCarenciaDias,
        active: args.active ? 1 : 0,
      };
      if (args.id) {
        await db
          .update(schema.operationTypes)
          .set(values)
          .where(eq(schema.operationTypes.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.operationTypes).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar o tipo de operação.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  saveInput: defineAction({
    description:
      "Cria ou atualiza um insumo/defensivo do estoque, com unidade, saldo e carência.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1, "Informe o nome do insumo").max(120),
      kind: z.enum(["defensivo", "fertilizante", "outro"]).default("outro"),
      unit: z.string().trim().min(1).max(20).default("un"),
      stock: z.number().min(0).max(1000000).default(0),
      lowStockThreshold: z.number().min(0).max(1000000).default(0),
      carenciaDias: z.number().int().min(0).max(365).default(0),
      notes: optText(500),
      active: z.boolean().default(true),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        kind: args.kind,
        unit: args.unit,
        stock: args.stock,
        lowStockThreshold: args.lowStockThreshold,
        carenciaDias: args.carenciaDias,
        notes: args.notes,
        active: args.active ? 1 : 0,
      };
      if (args.id) {
        await db.update(schema.inputs).set(values).where(eq(schema.inputs.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.inputs).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar o insumo.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  saveEmployee: defineAction({
    description:
      "Cria ou atualiza um trabalhador que pode ser escolhido como executor (responsável) de tarefas rotineiras e tarefas únicas. Sem permissões nem acesso ao sistema — é só um cadastro para seleção.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1, "Informe o nome do trabalhador").max(120),
      role: optText(120),
      contact: optText(160),
      notes: optText(500),
      active: z.boolean().default(true),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        role: args.role,
        contact: args.contact,
        notes: args.notes,
        active: args.active ? 1 : 0,
      };
      if (args.id) {
        await db.update(schema.employees).set(values).where(eq(schema.employees.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.employees).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar o trabalhador.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  adjustStock: defineAction({
    description: "Ajusta o estoque de um insumo somando ou subtraindo uma quantidade (entrada ou saída manual).",
    request: z.object({
      id: z.number().int().positive(),
      delta: z.number().min(-1000000).max(1000000),
    }),
    response: z.object({ ok: z.literal(true), stock: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; stock: number }> {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.inputs).where(eq(schema.inputs.id, args.id));
      if (!row) throw new Error("Insumo não encontrado.");
      const stock = Math.max(0, Math.round((row.stock + args.delta) * 1000) / 1000);
      await db.update(schema.inputs).set({ stock }).where(eq(schema.inputs.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, stock };
    },
  }),

  saveSchedule: defineAction({
    description:
      "Cria ou atualiza uma tarefa rotineira (com recorrência) e regenera as tarefas futuras ainda pendentes a partir dela. O executor (responsible) é obrigatório: sem um trabalhador escolhido, fica o dono.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      title: z.string().trim().min(1, "Informe o título da tarefa rotineira").max(160),
      operationTypeId: idOrNull,
      productionPlaceId: idOrNull,
      cycleId: idOrNull,
      inputId: idOrNull,
      responsible: optText(120),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data inicial"),
      timeStart: z.string().max(5).default(""),
      timeEnd: z.string().max(5).default(""),
      recurrence: z.enum(["unica", "diaria", "semanal", "mensal"]).default("unica"),
      intervalCount: z.number().int().min(1).max(52).default(1),
      weekdays: z.string().max(20).default(""),
      untilDate: dateText.default(""),
      dose: optText(120),
      volume: optText(120),
      quantity: z.number().min(0).max(1000000).nullable().default(null),
      carenciaDias: z.number().int().min(0).max(365).nullable().default(null),
      notes: optText(1000),
      active: z.boolean().default(true),
    }),
    response: z.object({ ok: z.literal(true), id: z.number(), generated: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; id: number; generated: number }> {
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title,
        operationTypeId: args.operationTypeId,
        productionPlaceId: args.productionPlaceId,
        cycleId: args.cycleId,
        inputId: args.inputId,
        responsible: executorOrOwner(args.responsible),
        startDate: args.startDate,
        timeStart: args.timeStart,
        timeEnd: args.timeEnd,
        recurrence: args.recurrence,
        intervalCount: args.intervalCount,
        weekdays: args.weekdays,
        untilDate: args.untilDate,
        dose: args.dose,
        volume: args.volume,
        quantity: args.quantity,
        carenciaDias: args.carenciaDias,
        notes: args.notes,
        active: args.active ? 1 : 0,
      };
      let scheduleId = args.id;
      if (scheduleId) {
        await db.update(schema.schedules).set(values).where(eq(schema.schedules.id, scheduleId));
      } else {
        const [row] = await db.insert(schema.schedules).values(values).returning();
        if (!row) throw new Error("Não foi possível salvar a tarefa rotineira.");
        scheduleId = row.id;
      }

      // Regenera: apaga as ocorrências futuras ainda pendentes desta
      // programação e recria conforme a regra atual. O que já foi mexido
      // (ciente/executada/revisada/cancelada ou passado) fica como está.
      const today = todayStr();
      const dates = args.active ? occurrenceDates(values) : [];
      const statements: BatchItem<"sqlite">[] = [
        db
          .delete(schema.tasks)
          .where(
            and(
              eq(schema.tasks.scheduleId, scheduleId),
              eq(schema.tasks.status, "pendente"),
              gte(schema.tasks.date, today),
            ),
          ),
      ];
      // Datas que já têm ocorrência preservada (não pendente) não duplicam.
      const kept = await db
        .select()
        .from(schema.tasks)
        .where(
          and(eq(schema.tasks.scheduleId, scheduleId), ne(schema.tasks.status, "pendente")),
        );
      const keptDates = new Set(kept.map((t) => t.date));
      let generated = 0;
      for (const date of dates) {
        if (keptDates.has(date)) continue;
        generated++;
        statements.push(
          db.insert(schema.tasks).values({
            scheduleId,
            title: values.title,
            operationTypeId: values.operationTypeId,
            productionPlaceId: values.productionPlaceId,
            cycleId: values.cycleId,
            inputId: values.inputId,
            responsible: values.responsible,
            date,
            timeStart: values.timeStart,
            timeEnd: values.timeEnd,
            dose: values.dose,
            volume: values.volume,
            quantity: values.quantity,
            carenciaDias: values.carenciaDias,
            notes: values.notes,
          }),
        );
      }
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true, id: scheduleId, generated };
    },
  }),

  deleteSchedule: defineAction({
    description:
      "Exclui uma tarefa rotineira e as tarefas futuras ainda pendentes geradas por ela; tarefas já executadas são mantidas no histórico.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const today = todayStr();
      await db.batch([
        db
          .delete(schema.tasks)
          .where(
            and(
              eq(schema.tasks.scheduleId, args.id),
              eq(schema.tasks.status, "pendente"),
              gte(schema.tasks.date, today),
            ),
          ),
        db.delete(schema.schedules).where(eq(schema.schedules.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveTask: defineAction({
    description:
      "Cria uma tarefa única na agenda ou atualiza os dados de uma tarefa existente. O executor (responsible) é obrigatório: sem um trabalhador escolhido, fica o dono.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      title: z.string().trim().min(1, "Informe o título da tarefa").max(160),
      operationTypeId: idOrNull,
      productionPlaceId: idOrNull,
      cycleId: idOrNull,
      inputId: idOrNull,
      responsible: optText(120),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data da tarefa"),
      timeStart: z.string().max(5).default(""),
      timeEnd: z.string().max(5).default(""),
      dose: optText(120),
      volume: optText(120),
      quantity: z.number().min(0).max(1000000).nullable().default(null),
      carenciaDias: z.number().int().min(0).max(365).nullable().default(null),
      notes: optText(1000),
    }),
    response: idResponse,
    async handler(ctx, args): Promise<z.infer<typeof idResponse>> {
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title,
        operationTypeId: args.operationTypeId,
        productionPlaceId: args.productionPlaceId,
        cycleId: args.cycleId,
        inputId: args.inputId,
        responsible: executorOrOwner(args.responsible),
        date: args.date,
        timeStart: args.timeStart,
        timeEnd: args.timeEnd,
        dose: args.dose,
        volume: args.volume,
        quantity: args.quantity,
        carenciaDias: args.carenciaDias,
        notes: args.notes,
      };
      if (args.id) {
        await db.update(schema.tasks).set(values).where(eq(schema.tasks.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id };
      }
      const [row] = await db.insert(schema.tasks).values(values).returning();
      if (!row) throw new Error("Não foi possível salvar a tarefa.");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  setTaskStatus: defineAction({
    description:
      "Move uma tarefa no fluxo pendente → ciente → executada → revisada (ou cancela). Ao executar com insumo e quantidade, baixa o estoque uma única vez — mas bloqueia quando o estoque é menor que a quantidade programada, salvo confirmação explícita (allowInsufficientStock). Ao cancelar uma tarefa já executada, devolve a quantidade ao estoque. Observações de execução podem acompanhar a mudança.",
    request: z.object({
      id: z.number().int().positive(),
      status: taskStatus,
      executionNotes: z.string().trim().max(1000).optional(),
      allowInsufficientStock: z.boolean().default(false),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, args.id));
      if (!task) throw new Error("Tarefa não encontrada.");
      const now = new Date();
      const patch: Partial<TaskRow> = { status: args.status };
      if (args.executionNotes !== undefined) patch.executionNotes = args.executionNotes;
      if (args.status === "ciente" && !task.ackAt) patch.ackAt = now;
      if (args.status === "executada") patch.executedAt = now;
      if (args.status === "revisada") patch.reviewedAt = now;

      const statements: BatchItem<"sqlite">[] = [];
      const willApplyStock =
        args.status === "executada" &&
        task.stockApplied === 0 &&
        task.inputId != null &&
        task.quantity != null &&
        task.quantity > 0;
      // Baixa de estoque: só na primeira vez que a tarefa é executada.
      if (willApplyStock && task.inputId != null && task.quantity != null) {
        const [input] = await db
          .select()
          .from(schema.inputs)
          .where(eq(schema.inputs.id, task.inputId));
        if (input) {
          // Guarda de estoque insuficiente: nunca zera em silêncio. Sem a
          // confirmação explícita do usuário, a execução é bloqueada.
          if (input.stock < task.quantity && !args.allowInsufficientStock) {
            throw new Error(
              `Estoque insuficiente de ${input.name}: há ${input.stock} ${input.unit} em estoque e a tarefa programa usar ${task.quantity} ${input.unit}. Ajuste o estoque, reduza a quantidade ou confirme a execução mesmo assim.`,
            );
          }
          const deducted = Math.round(Math.min(input.stock, task.quantity) * 1000) / 1000;
          const stock = Math.max(0, Math.round((input.stock - task.quantity) * 1000) / 1000);
          statements.push(
            db.update(schema.inputs).set({ stock }).where(eq(schema.inputs.id, input.id)),
          );
          patch.stockApplied = 1;
          patch.stockDeducted = deducted;
        }
      }
      // Cancelar uma tarefa já executada devolve a quantidade ao estoque.
      if (args.status === "cancelada" && task.stockApplied === 1) {
        const restore = await stockRestoreTarget(db, task);
        if (restore) {
          statements.push(
            db.update(schema.inputs).set({ stock: restore.stock }).where(eq(schema.inputs.id, restore.inputId)),
          );
        }
        patch.stockApplied = 0;
        patch.stockDeducted = null;
      }
      statements.push(db.update(schema.tasks).set(patch).where(eq(schema.tasks.id, args.id)));
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  undoTaskExecution: defineAction({
    description:
      "Desfaz a execução de uma tarefa (executada ou revisada): volta para ciente, limpa os registros de execução/revisão e devolve ao estoque a quantidade que tinha sido baixada.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, args.id));
      if (!task) throw new Error("Tarefa não encontrada.");
      if (task.status !== "executada" && task.status !== "revisada") {
        throw new Error("Só é possível desfazer a execução de uma tarefa executada ou revisada.");
      }
      const statements: BatchItem<"sqlite">[] = [];
      const restore = await stockRestoreTarget(db, task);
      if (restore) {
        statements.push(
          db.update(schema.inputs).set({ stock: restore.stock }).where(eq(schema.inputs.id, restore.inputId)),
        );
      }
      statements.push(
        db
          .update(schema.tasks)
          .set({ status: "ciente", stockApplied: 0, stockDeducted: null, executedAt: null, reviewedAt: null })
          .where(eq(schema.tasks.id, args.id)),
      );
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteTask: defineAction({
    description:
      "Exclui uma tarefa da agenda. Se ela já tinha sido executada com baixa de estoque, a quantidade volta ao estoque antes da exclusão.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, args.id));
      if (!task) throw new Error("Tarefa não encontrada.");
      const statements: BatchItem<"sqlite">[] = [];
      const restore = await stockRestoreTarget(db, task);
      if (restore) {
        statements.push(
          db.update(schema.inputs).set({ stock: restore.stock }).where(eq(schema.inputs.id, restore.inputId)),
        );
      }
      statements.push(db.delete(schema.tasks).where(eq(schema.tasks.id, args.id)));
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteCatalogItem: defineAction({
    description:
      "Exclui um item de cadastro (local de produção, cultura, ciclo, tipo de operação, insumo ou trabalhador) que ainda não esteja ligado a tarefas ou tarefas rotineiras.",
    request: z.object({
      kind: z.enum([
        "productionPlace",
        "crop",
        "cycle",
        "operationType",
        "input",
        "employee",
      ]),
      id: z.number().int().positive(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      // Um item só pode ser excluído se nenhuma tarefa nem programação o usa.
      const usedByTasksOrSchedules = async (
        taskColumn: Column,
        scheduleColumn: Column,
      ): Promise<boolean> => {
        const [t] = await db.select().from(schema.tasks).where(eq(taskColumn, args.id)).limit(1);
        if (t) return true;
        const [s] = await db
          .select()
          .from(schema.schedules)
          .where(eq(scheduleColumn, args.id))
          .limit(1);
        return Boolean(s);
      };
      switch (args.kind) {
        case "productionPlace": {
          if (await usedByTasksOrSchedules(schema.tasks.productionPlaceId, schema.schedules.productionPlaceId)) {
            throw new Error("Este local de produção já tem tarefas ou tarefas rotineiras. Desative o cadastro em vez de excluir.");
          }
          await db.delete(schema.productionPlaces).where(eq(schema.productionPlaces.id, args.id));
          break;
        }
        case "crop": {
          const [c] = await db.select().from(schema.cycles).where(eq(schema.cycles.cropId, args.id)).limit(1);
          if (c) throw new Error("Esta cultura já está em um ciclo. Desative o cadastro em vez de excluir.");
          await db.delete(schema.crops).where(eq(schema.crops.id, args.id));
          break;
        }
        case "cycle": {
          if (await usedByTasksOrSchedules(schema.tasks.cycleId, schema.schedules.cycleId)) {
            throw new Error("Este ciclo já tem tarefas ou tarefas rotineiras. Encerre o ciclo em vez de excluir.");
          }
          await db.delete(schema.cycles).where(eq(schema.cycles.id, args.id));
          break;
        }
        case "operationType": {
          if (await usedByTasksOrSchedules(schema.tasks.operationTypeId, schema.schedules.operationTypeId)) {
            throw new Error("Este tipo de operação já tem tarefas ou tarefas rotineiras. Desative o cadastro em vez de excluir.");
          }
          await db.delete(schema.operationTypes).where(eq(schema.operationTypes.id, args.id));
          break;
        }
        case "input": {
          if (await usedByTasksOrSchedules(schema.tasks.inputId, schema.schedules.inputId)) {
            throw new Error("Este insumo já tem tarefas ou tarefas rotineiras. Desative o cadastro em vez de excluir.");
          }
          await db.delete(schema.inputs).where(eq(schema.inputs.id, args.id));
          break;
        }
        case "employee": {
          const [emp] = await db.select().from(schema.employees).where(eq(schema.employees.id, args.id));
          if (!emp) throw new Error("Trabalhador não encontrado.");
          // O executor é guardado pelo nome em tarefas e programações.
          const [t] = await db.select().from(schema.tasks).where(eq(schema.tasks.responsible, emp.name)).limit(1);
          const [s] = t
            ? [undefined]
            : await db.select().from(schema.schedules).where(eq(schema.schedules.responsible, emp.name)).limit(1);
          if (t || s) {
            throw new Error("Este trabalhador já está como executor em tarefas ou tarefas rotineiras. Desative o cadastro em vez de excluir.");
          }
          await db.delete(schema.employees).where(eq(schema.employees.id, args.id));
          break;
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
