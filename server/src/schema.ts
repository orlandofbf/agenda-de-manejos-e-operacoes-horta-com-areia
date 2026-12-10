// Drizzle schema — Agenda de Manejos Horta com Areia.
//
// Uso pessoal: o sistema é só do dono, sem alunos nem equipe.
//
// Core model (simplified "Manejos e operações"):
//   productionPlaces — locais de produção dele (horta, canteiro, estufa)
//                      entidade única que substitui Propriedade + Local
//   crops          — culturas e variedades
//   cycles         — ciclos/lotes plantados (cultura num local de produção, com datas)
//   operationTypes — tipos de operação (aplicação de defensivo, adubação, ...)
//   inputs         — insumos/defensivos em estoque, com carência padrão
//   employees      — trabalhadores que podem ser escolhidos como executores
//                    (o campo `responsible` de tarefas/programações guarda o
//                    nome do executor, que é obrigatório; vazio cai no
//                    padrão, o dono)
//   schedules      — programações recorrentes que geram tarefas
//   tasks          — ocorrências concretas na agenda (o que se executa)
//   updateState    — versão instalada e resultado da última verificação de
//                    novidades no repositório público (uma linha só, id = 1)
//   setupState     — se a pessoa dispensou ("pulou") o checklist dos
//                    Primeiros passos para configurar depois, manualmente,
//                    em Cadastros (uma linha só, id = 1). Os Primeiros
//                    passos são só o checklist guiado simples, com um
//                    botão discreto "Pular a configuração inicial" e um X
//                    para fechar; quem fecha vê a faixa discreta
//                    "Configuração inicial pulada" para reabrir o guia.
//                    Nenhuma pergunta sobre instalar direto ou configurar
//                    passo a passo aparece dentro do sistema: essa conversa
//                    é só no chat, nas orientações do repositório. Pular
//                    nunca apaga nem cria cadastro: o sistema segue vazio
//                    e destravado, e o checklist pode ser reaberto a
//                    qualquer hora.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const productionPlaces = sqliteTable("production_places", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("Canteiro"),
  place: text("place").notNull().default(""),
  // Localização para a previsão do tempo (Open-Meteo): a própria pessoa
  // preenche a cidade e o estado dela no cadastro do local de produção.
  // Nada é fixo no código e nada vem preenchido: sem cidade, o Painel do
  // dia mostra só o aviso para configurar a localização em Cadastros.
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  // Coordenadas resolvidas pela geocodificação do Open-Meteo a partir da
  // cidade/estado, guardadas para não repetir a busca. São limpas quando
  // a pessoa muda a cidade ou o estado.
  latitude: real("latitude"),
  longitude: real("longitude"),
  resolvedLocation: text("resolved_location").notNull().default(""),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

// Tabelas antigas mantidas apenas para a migração 0007 ler os dados;
// não são mais usadas pelo sistema (substituídas por productionPlaces).
export const properties = sqliteTable("properties", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  place: text("place").notNull().default(""),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const locations = sqliteTable("locations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  propertyId: integer("property_id").notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("Canteiro"),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const crops = sqliteTable("crops", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  variety: text("variety").notNull().default(""),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const cycles = sqliteTable("cycles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  propertyId: integer("property_id"),
  locationId: integer("location_id"),
  productionPlaceId: integer("production_place_id"),
  cropId: integer("crop_id"),
  plantedOn: text("planted_on").notNull().default(""),
  expectedHarvestOn: text("expected_harvest_on").notNull().default(""),
  status: text("status", { enum: ["ativo", "colhido", "encerrado"] })
    .notNull()
    .default("ativo"),
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});

export const operationTypes = sqliteTable("operation_types", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category", {
    enum: [
      "defensivo",
      "adubacao",
      "irrigacao",
      "plantio",
      "colheita",
      "manejo",
      "monitoramento",
      "outro",
    ],
  })
    .notNull()
    .default("manejo"),
  description: text("description").notNull().default(""),
  defaultCarenciaDias: integer("default_carencia_dias").notNull().default(0),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const inputs = sqliteTable("inputs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["defensivo", "fertilizante", "outro"] })
    .notNull()
    .default("outro"),
  unit: text("unit").notNull().default("un"),
  stock: real("stock").notNull().default(0),
  lowStockThreshold: real("low_stock_threshold").notNull().default(0),
  carenciaDias: integer("carencia_dias").notNull().default(0),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const employees = sqliteTable("employees", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  contact: text("contact").notNull().default(""),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const schedules = sqliteTable("schedules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  operationTypeId: integer("operation_type_id"),
  propertyId: integer("property_id"),
  locationId: integer("location_id"),
  productionPlaceId: integer("production_place_id"),
  cycleId: integer("cycle_id"),
  inputId: integer("input_id"),
  responsible: text("responsible").notNull().default(""),
  startDate: text("start_date").notNull(),
  timeStart: text("time_start").notNull().default(""),
  timeEnd: text("time_end").notNull().default(""),
  recurrence: text("recurrence", {
    enum: ["unica", "diaria", "semanal", "mensal"],
  })
    .notNull()
    .default("unica"),
  intervalCount: integer("interval_count").notNull().default(1),
  weekdays: text("weekdays").notNull().default(""),
  untilDate: text("until_date").notNull().default(""),
  dose: text("dose").notNull().default(""),
  volume: text("volume").notNull().default(""),
  quantity: real("quantity"),
  carenciaDias: integer("carencia_dias"),
  notes: text("notes").notNull().default(""),
  active: integer("active").notNull().default(1),
  createdAt: createdAt(),
});

export const updateState = sqliteTable("update_state", {
  id: integer("id").primaryKey(),
  installedVersion: text("installed_version").notNull().default("1.0"),
  installedCommit: text("installed_commit").notNull().default("8ac2bff0"),
  latestCommit: text("latest_commit").notNull().default(""),
  latestCommitMessage: text("latest_commit_message").notNull().default(""),
  latestCommitDate: text("latest_commit_date").notNull().default(""),
  latestCommitUrl: text("latest_commit_url").notNull().default(""),
  hasUpdate: integer("has_update").notNull().default(0),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  lastCheckStatus: text("last_check_status").notNull().default("nunca"),
  lastCheckError: text("last_check_error").notNull().default(""),
  createdAt: createdAt(),
});

export const setupState = sqliteTable("setup_state", {
  id: integer("id").primaryKey(),
  dismissed: integer("dismissed").notNull().default(0),
  dismissedAt: integer("dismissed_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

// Marca única (id = 1) de que os 5 tipos de operação modelo já foram
// semeados uma vez. Depois de semeados, a pessoa pode deletar ou
// desativar qualquer um em Cadastros e ele NÃO volta sozinho; tipos
// que ela mesma cadastrou são sempre preservados, sem duplicar por nome.
export const operationTypeSeedState = sqliteTable("operation_type_seed_state", {
  id: integer("id").primaryKey(),
  seeded: integer("seeded").notNull().default(0),
  seededAt: integer("seeded_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  scheduleId: integer("schedule_id"),
  title: text("title").notNull(),
  operationTypeId: integer("operation_type_id"),
  propertyId: integer("property_id"),
  locationId: integer("location_id"),
  productionPlaceId: integer("production_place_id"),
  cycleId: integer("cycle_id"),
  inputId: integer("input_id"),
  responsible: text("responsible").notNull().default(""),
  date: text("date").notNull(),
  timeStart: text("time_start").notNull().default(""),
  timeEnd: text("time_end").notNull().default(""),
  status: text("status", {
    enum: ["pendente", "ciente", "executada", "revisada", "cancelada"],
  })
    .notNull()
    .default("pendente"),
  dose: text("dose").notNull().default(""),
  volume: text("volume").notNull().default(""),
  quantity: real("quantity"),
  carenciaDias: integer("carencia_dias"),
  stockApplied: integer("stock_applied").notNull().default(0),
  stockDeducted: real("stock_deducted"),
  executionNotes: text("execution_notes").notNull().default(""),
  ackAt: integer("ack_at", { mode: "timestamp_ms" }),
  executedAt: integer("executed_at", { mode: "timestamp_ms" }),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});
