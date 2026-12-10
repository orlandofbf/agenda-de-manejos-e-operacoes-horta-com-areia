import type { ApiResponse } from "./api";
import type { api } from "./api";

export type Catalog = ApiResponse<typeof api, "getCatalog">;
export type ProductionPlace = Catalog["productionPlaces"][number];
export type Crop = Catalog["crops"][number];
export type Cycle = Catalog["cycles"][number];
export type OperationType = Catalog["operationTypes"][number];
export type InputRow = Catalog["inputs"][number];
export type Employee = Catalog["employees"][number];
export type Schedule = Catalog["schedules"][number];
export type Task = ApiResponse<typeof api, "listTasks">["tasks"][number];
export type Weather = ApiResponse<typeof api, "getWeather">;
export type WeatherDay = NonNullable<Weather["today"]>;

/** Vai chover de verdade neste dia? (volume ou chance alta de chuva) */
export function willRain(day: WeatherDay | null): boolean {
  if (!day) return false;
  return (day.precipitationMm ?? 0) >= 1 || (day.precipitationProbability ?? 0) >= 50;
}

/** Formata um número da previsão: "24,5" em pt-BR, sem casa se for inteiro. */
export function fmtWeather(n: number | null): string {
  if (n == null) return "—";
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}
export type CarenciaItem = ApiResponse<typeof api, "listCarencias">["items"][number];

export const CATEGORIES: Record<string, string> = {
  defensivo: "Defensivo",
  adubacao: "Adubação",
  irrigacao: "Irrigação",
  plantio: "Plantio",
  colheita: "Colheita",
  manejo: "Manejo",
  monitoramento: "Monitoramento",
  outro: "Outro",
};

export const INPUT_KINDS: Record<string, string> = {
  defensivo: "Defensivo",
  fertilizante: "Fertilizante",
  outro: "Outro",
};

export const STATUS_LABEL: Record<Task["status"], string> = {
  pendente: "Pendente",
  ciente: "Ciente",
  executada: "Executada",
  revisada: "Revisada",
  cancelada: "Cancelada",
};

export const NEXT_STATUS: Partial<Record<Task["status"], { to: Task["status"]; label: string }>> = {
  pendente: { to: "ciente", label: "Dar ciência" },
  ciente: { to: "executada", label: "Marcar executada" },
  executada: { to: "revisada", label: "Revisar" },
};

export const RECURRENCE_LABEL: Record<string, string> = {
  unica: "Uma vez",
  diaria: "Diária",
  semanal: "Semanal",
  mensal: "Mensal",
};

export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAYS_HEADER = ["S", "T", "Q", "Q", "S", "S", "D"];
export const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function parseISO(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-12-10" -> "Qui, 10 de dez" */
export function formatDayLong(iso: string): string {
  const d = parseISO(iso);
  const wd = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][d.getDay()] ?? "";
  const mon = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][d.getMonth()] ?? "";
  return `${wd}, ${d.getDate()} de ${mon}`;
}

/** "2026-12-10" -> "10/12/2026" */
export function formatDayShort(iso: string): string {
  const [y = "", m = "", d = ""] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function monthTitle(iso: string): string {
  const d = parseISO(iso);
  const name = MONTHS[d.getMonth()] ?? "";
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${d.getFullYear()}`;
}

/** Segunda-feira da semana de `iso`. */
export function mondayOf(iso: string): string {
  const d = parseISO(iso);
  const dow = d.getDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysISO(iso, offset);
}

export function fmtQty(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

/** O dono do sistema: executor padrão de toda tarefa rotineira e tarefa única. */
export const OWNER_NAME = "Você";

/** Nome do executor para exibição: vazio (registro antigo) = o dono. */
export function executorName(responsible: string): string {
  return responsible.trim() ? responsible : OWNER_NAME;
}

/** Nome de exibição de uma cultura: "Alface — Crespa". */
export function cropLabel(c: Crop): string {
  return c.variety ? `${c.name} — ${c.variety}` : c.name;
}

/** Estoque baixo: zerado, ou igual/abaixo do limite configurado no insumo. */
export function isLowStock(input: InputRow): boolean {
  if (input.active !== 1) return false;
  if (input.stock <= 0) return true;
  return input.lowStockThreshold > 0 && input.stock <= input.lowStockThreshold;
}

/**
 * A tarefa programa usar mais insumo do que há em estoque?
 * Retorna os dados do alerta, ou null quando está tudo certo / não se aplica.
 */
export function stockShortage(
  task: Task,
  catalog: Catalog,
): { input: InputRow; needed: number; available: number } | null {
  if (task.inputId == null || task.quantity == null || task.quantity <= 0) return null;
  if (task.status !== "pendente" && task.status !== "ciente") return null;
  const input = catalog.inputs.find((i) => i.id === task.inputId);
  if (!input) return null;
  if (input.stock >= task.quantity) return null;
  return { input, needed: task.quantity, available: input.stock };
}

/** Modelos prontos de tipo de operação (1 toque), com carência sugerida. */
export const OPERATION_TEMPLATES: {
  name: string;
  category: "defensivo" | "adubacao" | "irrigacao" | "colheita" | "manejo";
  defaultCarenciaDias: number;
  description: string;
  blurb: string;
}[] = [
  {
    name: "Aplicação de defensivo",
    category: "defensivo",
    defaultCarenciaDias: 7,
    description: "Modelo pronto: aplicação de defensivo. Confira a bula do produto que você usa e ajuste a carência se precisar.",
    blurb: "Carência sugerida: 7 dias",
  },
  {
    name: "Aplicação foliar",
    category: "adubacao",
    defaultCarenciaDias: 0,
    description: "Modelo pronto: aplicação foliar (solução nutritiva / fertilizante aplicado nas folhas).",
    blurb: "Sem carência",
  },
  {
    name: "Sanitização e desinfecção",
    category: "manejo",
    defaultCarenciaDias: 0,
    description: "Modelo pronto: sanitização e desinfecção de canteiros, ferramentas e estruturas.",
    blurb: "Sem carência",
  },
  {
    name: "Irrigação",
    category: "irrigacao",
    defaultCarenciaDias: 0,
    description: "Modelo pronto: irrigação dos canteiros.",
    blurb: "Sem carência",
  },
  {
    name: "Colheita",
    category: "colheita",
    defaultCarenciaDias: 0,
    description: "Modelo pronto: colheita. A carência vale para as aplicações anteriores, não para a colheita.",
    blurb: "Sem carência",
  },
];

