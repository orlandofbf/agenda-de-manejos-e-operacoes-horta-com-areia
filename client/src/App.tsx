import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardList,
  Clock,
  CloudRain,
  CloudSun,
  Droplets,
  Eye,
  FlaskConical,
  Home,
  Layers,
  Leaf,
  ListChecks,
  MapPin,
  Menu,
  Package,
  Pencil,
  Plus,
  Repeat,
  Rocket,
  Search,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
  Undo2,
  Users,
  Wheat,
  Wind,
  X,
} from "lucide-react";
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
  CATEGORIES,
  INPUT_KINDS,
  NEXT_STATUS,
  OPERATION_TEMPLATES,
  OWNER_NAME,
  RECURRENCE_LABEL,
  STATUS_LABEL,
  WEEKDAYS_HEADER,
  addDaysISO,
  cropLabel,
  executorName,
  formatDayLong,
  formatDayShort,
  fmtQty,
  fmtWeather,
  isLowStock,
  mondayOf,
  monthTitle,
  parseISO,
  stockShortage,
  todayISO,
  toISODate,
  willRain,
  type CarenciaItem,
  type Catalog,
  type Cycle,
  type Employee,
  type InputRow,
  type OperationType,
  type ProductionPlace,
  type Schedule,
  type Task,
  type WeatherDay,
} from "./lib";
import {
  CropForm,
  CycleForm,
  EmployeeForm,
  InputForm,
  OperationTypeForm,
  ProductionPlaceForm,
  ScheduleForm,
  TaskForm,
  type CyclePrefill,
} from "./forms";

// ---------- tipos ----------

type Sheet =
  | { kind: "productionPlace"; initial: ProductionPlace | null }
  | { kind: "crop"; initial: Catalog["crops"][number] | null }
  | { kind: "cycle"; initial: Cycle | null; prefill?: CyclePrefill }
  | { kind: "operationType"; initial: OperationType | null }
  | { kind: "input"; initial: InputRow | null }
  | { kind: "employee"; initial: Employee | null }
  | { kind: "schedule"; initial: Schedule | null }
  | { kind: "task"; initial: Task | null; defaultDate: string }
  | null;

const FIELDS = actionFields<typeof Actions>();

type Tab = "hoje" | "agenda" | "tarefas" | "cadastros";

type CadSection =
  | "programacoes"
  | "producao"
  | "culturas"
  | "ciclos"
  | "operacoes"
  | "insumos"
  | "trabalhadores"
  | "carencias";

const CAD_SECTIONS: { id: CadSection; label: string; icon: ComponentType<{ size?: number | string; className?: string }> }[] = [
  { id: "programacoes", label: "Tarefas rotineiras", icon: Repeat },
  { id: "producao", label: "Locais de produção", icon: MapPin },
  { id: "culturas", label: "Culturas", icon: Wheat },
  { id: "ciclos", label: "Ciclos e lotes", icon: Layers },
  { id: "operacoes", label: "Operações", icon: ClipboardList },
  { id: "insumos", label: "Insumos", icon: Package },
  { id: "trabalhadores", label: "Trabalhadores", icon: Users },
  { id: "carencias", label: "Carências", icon: ShieldAlert },
];

// ---------- utilidades de exibição ----------

function nameOf<T extends { id: number; name: string }>(list: T[], id: number | null): string {
  if (id == null) return "";
  return list.find((x) => x.id === id)?.name ?? "";
}

function taskMeta(task: Task, catalog: Catalog): string[] {
  const parts: string[] = [];
  const op = catalog.operationTypes.find((o) => o.id === task.operationTypeId);
  if (op) parts.push(op.name);
  const place = nameOf(catalog.productionPlaces, task.productionPlaceId);
  if (place) parts.push(place);
  const cycle = catalog.cycles.find((c) => c.id === task.cycleId);
  if (cycle) parts.push(cycle.label);
  parts.push(`Executor: ${executorName(task.responsible)}`);
  return parts;
}

function taskDetails(task: Task, catalog: Catalog): string[] {
  const parts: string[] = [];
  const input = catalog.inputs.find((i) => i.id === task.inputId);
  if (input) {
    const qty = task.quantity != null ? ` — ${fmtQty(task.quantity)} ${input.unit}` : "";
    parts.push(`${input.name}${qty}`);
  }
  if (task.dose) parts.push(`Dose: ${task.dose}`);
  if (task.volume) parts.push(`Calda: ${task.volume}`);
  return parts;
}

function statusChip(status: Task["status"]) {
  const styles: Record<Task["status"], string> = {
    pendente: "bg-[var(--warn-bg)] text-[var(--warn)]",
    ciente: "bg-[var(--surface-alt)] text-[var(--text)]",
    executada: "bg-[var(--ok-bg)] text-[var(--ok)]",
    revisada: "bg-[var(--accent)] text-[var(--on-accent)]",
    cancelada: "bg-[var(--danger-bg)] text-[var(--danger)] line-through",
  };
  return (
    <span className={`inline-block shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function carenciaChip(task: Task, today: string) {
  if (!task.releaseDate) return null;
  const active = task.releaseDate > today;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? "bg-[var(--danger-bg)] text-[var(--danger)]" : "bg-[var(--ok-bg)] text-[var(--ok)]"
      }`}
    >
      <ShieldAlert size={13} aria-hidden="true" />
      {active
        ? `Em carência até ${formatDayShort(task.releaseDate)}`
        : `Liberado em ${formatDayShort(task.releaseDate)}`}
    </span>
  );
}

function categoryIcon(category: string | undefined) {
  switch (category) {
    case "defensivo":
      return FlaskConical;
    case "plantio":
      return Sprout;
    case "colheita":
      return Wheat;
    case "irrigacao":
      return CalendarClock;
    default:
      return ClipboardList;
  }
}

// ---------- cartão de tarefa ----------

function TaskCard({
  task,
  catalog,
  today,
  onEdit,
}: {
  task: Task;
  catalog: Catalog;
  today: string;
  onEdit: (task: Task) => void;
}) {
  const queryClient = useQueryClient();
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState(task.executionNotes);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmInsufficient, setConfirmInsufficient] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["carencias"] });
  };
  const setStatus = useMutation({
    mutationFn: async (args: { status: Task["status"]; executionNotes?: string; allowInsufficientStock?: boolean }) =>
      await api.setTaskStatus({
        id: task.id,
        status: args.status,
        executionNotes: args.executionNotes,
        allowInsufficientStock: args.allowInsufficientStock ?? false,
      }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível atualizar a tarefa."),
  });
  const undo = useMutation({
    mutationFn: async () => await api.undoTaskExecution({ id: task.id }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível desfazer a execução."),
  });
  const remove = useMutation({
    mutationFn: async () => await api.deleteTask({ id: task.id }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir a tarefa."),
  });

  const overdue =
    task.date < today && (task.status === "pendente" || task.status === "ciente");
  const shortage = stockShortage(task, catalog);
  const wasExecuted = task.status === "executada" || task.status === "revisada";
  const restoresStock =
    wasExecuted && task.stockApplied && task.quantity != null && task.quantity > 0;
  const next = NEXT_STATUS[task.status];
  const meta = taskMeta(task, catalog);
  const details = taskDetails(task, catalog);
  const time =
    task.timeStart || task.timeEnd
      ? `${task.timeStart}${task.timeEnd ? `–${task.timeEnd}` : ""}`
      : "";
  const op = catalog.operationTypes.find((o) => o.id === task.operationTypeId);
  const Icon = categoryIcon(op?.category);
  const stripe =
    task.status === "cancelada"
      ? "bg-[var(--danger)]"
      : overdue
        ? "bg-[var(--danger)]"
        : task.status === "executada" || task.status === "revisada"
          ? "bg-[var(--ok)]"
          : task.status === "ciente"
            ? "bg-[var(--sand)]"
            : "bg-[var(--warn)]";

  return (
    <article className="relative overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(18,42,25,0.05)] transition-shadow hover:shadow-[0_6px_18px_rgba(18,42,25,0.09)]">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${stripe}`} />
      <div className="p-4 pl-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-[var(--accent)] sm:flex"
          >
            <Icon size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h4 className="min-w-0 font-semibold leading-snug text-[var(--text)]">{task.title}</h4>
              {statusChip(task.status)}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-[var(--dim)]">
              {time ? (
                <span className="inline-flex items-center gap-1">
                  <Clock size={13} aria-hidden="true" /> {time} ·
                </span>
              ) : null}
              <span>{formatDayLong(task.date)}</span>
              {overdue ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--danger)]">
                  <AlertTriangle size={13} aria-hidden="true" /> atrasada
                </span>
              ) : null}
            </p>
            {meta.length > 0 ? <p className="mt-1 text-sm text-[var(--dim)]">{meta.join(" · ")}</p> : null}
            {details.length > 0 ? <p className="mt-0.5 text-sm font-medium text-[var(--text)]">{details.join(" · ")}</p> : null}
            {task.notes ? <p className="mt-0.5 text-sm text-[var(--dim)]">{task.notes}</p> : null}
            {task.releaseDate ? <div className="mt-2 flex flex-wrap gap-1.5">{carenciaChip(task, today)}</div> : null}
            {shortage ? (
              <p role="alert" className="mt-2 flex items-start gap-2 rounded-lg bg-[var(--danger-bg)] px-2.5 py-2 text-sm font-medium text-[var(--danger)]">
                <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                Estoque insuficiente: {shortage.input.name} tem {fmtQty(shortage.available)} {shortage.input.unit} e esta tarefa programa usar {fmtQty(shortage.needed)} {shortage.input.unit}. Ao executar, você precisará confirmar.
              </p>
            ) : null}
            {task.executionNotes ? (
              <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-sm text-[var(--dim)]">
                <span className="font-semibold text-[var(--text)]">Execução:</span> {task.executionNotes}
              </p>
            ) : null}
          </div>
        </div>

        {showNotes ? (
          <div className="mt-3 space-y-2">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Observações da execução</span>
              <textarea
                {...FIELDS.setTaskStatus.executionNotes}
                aria-label="Observações da execução"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base"
              />
            </label>
            {shortage ? (
              <div role="alert" className="space-y-2 rounded-[var(--radius)] bg-[var(--danger-bg)] px-3 py-2.5 text-sm text-[var(--danger)]">
                <p className="flex items-start gap-2 font-semibold">
                  <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  Estoque insuficiente para executar
                </p>
                <p>
                  {shortage.input.name}: há {fmtQty(shortage.available)} {shortage.input.unit} em estoque e a tarefa programa usar {fmtQty(shortage.needed)} {shortage.input.unit}. O estoque não será zerado sem a sua confirmação.
                </p>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-medium">
                  <input
                    type="checkbox"
                    checked={confirmInsufficient}
                    onChange={(e) => setConfirmInsufficient(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[var(--danger)]"
                  />
                  Executar mesmo assim e baixar só o que há em estoque
                </label>
              </div>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={setStatus.isPending || (shortage != null && !confirmInsufficient)}
                onClick={() => {
                  setStatus.mutate({
                    status: "executada",
                    executionNotes: notes,
                    allowInsufficientStock: shortage != null && confirmInsufficient,
                  });
                  setShowNotes(false);
                }}
                className="min-h-12 flex-1 rounded-[var(--radius)] bg-[var(--accent)] px-3 font-semibold text-[var(--on-accent)] disabled:opacity-50"
              >
                Salvar e marcar executada
              </button>
              <button
                type="button"
                onClick={() => setShowNotes(false)}
                className="min-h-12 rounded-[var(--radius)] border border-[var(--border)] px-3"
              >
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {next ? (
              <button
                type="button"
                disabled={setStatus.isPending}
                onClick={() =>
                  next.to === "executada" ? setShowNotes(true) : setStatus.mutate({ status: next.to })
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
              >
                {next.to === "ciente" ? <Eye size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                {next.label}
              </button>
            ) : null}
            {wasExecuted ? (
              confirmUndo ? (
                <button
                  type="button"
                  disabled={undo.isPending}
                  onClick={() => undo.mutate()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--warn)] px-3.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Undo2 size={15} aria-hidden="true" />
                  {restoresStock ? "Confirmar: desfazer e devolver o estoque" : "Confirmar desfazer"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmUndo(true)}
                  aria-label={`Desfazer execução da tarefa ${task.title}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--border)] px-3.5 text-sm font-medium"
                >
                  <Undo2 size={15} aria-hidden="true" /> Desfazer execução
                </button>
              )
            ) : null}
            <span className="flex-1" />
            {task.status !== "cancelada" && task.status !== "revisada" ? (
              confirmCancel ? (
                <button
                  type="button"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ status: "cancelada" })}
                  className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius)] bg-[var(--danger)] px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Ban size={15} aria-hidden="true" />
                  {restoresStock ? "Confirmar: cancelar e devolver o estoque" : "Confirmar cancelamento"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={setStatus.isPending}
                  onClick={() => (restoresStock ? setConfirmCancel(true) : setStatus.mutate({ status: "cancelada" }))}
                  aria-label={`Cancelar tarefa ${task.title}`}
                  className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius)] px-2.5 text-sm text-[var(--dim)]"
                >
                  <Ban size={15} aria-hidden="true" /> Cancelar
                </button>
              )
            ) : null}
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Editar tarefa ${task.title}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm"
            >
              <Pencil size={15} aria-hidden="true" /> Editar
            </button>
            {confirmDelete ? (
              <button
                type="button"
                disabled={remove.isPending}
                onClick={() => remove.mutate()}
                className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius)] bg-[var(--danger)] px-3 text-sm font-semibold text-white"
              >
                <Trash2 size={15} aria-hidden="true" />
                {restoresStock ? "Confirmar: excluir e devolver o estoque" : "Confirmar exclusão"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={`Excluir tarefa ${task.title}`}
                className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius)] px-2.5 text-sm text-[var(--danger)]"
              >
                <Trash2 size={15} aria-hidden="true" /> Excluir
              </button>
            )}
          </div>
        )}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}

// ---------- painel lateral de formulário (slide-over) ----------

function SheetView({
  sheet,
  catalog,
  onClose,
}: {
  sheet: NonNullable<Sheet>;
  catalog: Catalog;
  onClose: () => void;
}) {
  const titles: Record<NonNullable<Sheet>["kind"], string> = {
    productionPlace: sheet.initial ? "Editar local de produção" : "Novo local de produção",
    crop: sheet.initial ? "Editar cultura" : "Nova cultura",
    cycle: sheet.initial ? "Editar ciclo / lote" : "Novo ciclo / lote",
    operationType: sheet.initial ? "Editar tipo de operação" : "Novo tipo de operação",
    input: sheet.initial ? "Editar insumo" : "Novo insumo",
    employee: sheet.initial ? "Editar trabalhador" : "Novo trabalhador",
    schedule: sheet.initial ? "Editar tarefa rotineira" : "Tarefa Rotineira",
    task: sheet.initial ? "Editar tarefa única" : "Tarefa única",
  };
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titles[sheet.kind]}>
      <button
        type="button"
        aria-label="Fechar painel"
        onClick={onClose}
        className="fade-panel absolute inset-0 h-full w-full cursor-default bg-black/50"
      />
      <div className="sheet-panel absolute inset-y-0 right-0 flex w-full flex-col bg-[var(--bg)] shadow-2xl sm:max-w-[540px]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:px-5 sm:py-4">
          <h3 className="font-display text-xl font-semibold">{titles[sheet.kind]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border)]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 pb-safe sm:px-5">
          {sheet.kind === "productionPlace" ? <ProductionPlaceForm initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "crop" ? <CropForm initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "cycle" ? <CycleForm catalog={catalog} initial={sheet.initial} prefill={sheet.prefill} onDone={onClose} /> : null}
          {sheet.kind === "operationType" ? <OperationTypeForm initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "input" ? <InputForm initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "employee" ? <EmployeeForm initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "schedule" ? <ScheduleForm catalog={catalog} initial={sheet.initial} onDone={onClose} /> : null}
          {sheet.kind === "task" ? (
            <TaskForm catalog={catalog} initial={sheet.initial} defaultDate={sheet.defaultDate} onDone={onClose} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ---------- primeiros passos (guia quando a estrutura está zerada) ----------

function PrimeirosPassos({
  catalog,
  setSheet,
  onDismiss,
  dismissing,
}: {
  catalog: Catalog;
  setSheet: (s: Sheet) => void;
  onDismiss: () => void;
  dismissing: boolean;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const createTemplate = useMutation({
    mutationFn: async (t: (typeof OPERATION_TEMPLATES)[number]) =>
      await api.saveOperationType({
        id: null,
        name: t.name,
        category: t.category,
        description: t.description,
        defaultCarenciaDias: t.defaultCarenciaDias,
        active: true,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["catalog"] }),
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível criar o modelo."),
  });

  const place =
    catalog.productionPlaces[0] ?? null;
  const crop =
    catalog.crops.find((c) => c.name.toLowerCase().includes("alface")) ?? catalog.crops[0] ?? null;
  const employee = catalog.employees[0] ?? null;

  const steps: { label: string; detail: string; done: boolean; optional?: boolean; actionLabel?: string; onAction?: () => void }[] = [
    {
      label: "Local de produção cadastrado",
      detail: place ? place.name : "Cadastre onde você produz: horta, canteiro, estufa…",
      done: catalog.productionPlaces.length > 0,
      actionLabel: "Cadastrar",
      onAction: () => setSheet({ kind: "productionPlace", initial: null }),
    },
    {
      label: "Cultura cadastrada",
      detail: crop ? cropLabel(crop) : "O que você planta: alface, coentro, couve…",
      done: catalog.crops.length > 0,
      actionLabel: "Cadastrar",
      onAction: () => setSheet({ kind: "crop", initial: null }),
    },
    {
      label: "Criar o primeiro ciclo/lote",
      detail:
        crop && place
          ? `Ex.: ${cropLabel(crop)} em ${place.name} — o formulário já abre preenchido, é só conferir e salvar`
          : "Um plantio com cultura, local de produção e datas de plantio e colheita",
      done: catalog.cycles.length > 0,
      actionLabel: "Criar ciclo",
      onAction: () =>
        setSheet({
          kind: "cycle",
          initial: null,
          prefill: {
            label: crop && place ? `${cropLabel(crop)} — ${place.name}` : "",
            cropId: crop?.id ?? null,
            productionPlaceId: place?.id ?? null,
            plantedOn: todayISO(),
          },
        }),
    },
    {
      label: "Criar um tipo de operação",
      detail: "Use um dos modelos prontos abaixo ou cadastre o seu",
      done: catalog.operationTypes.length > 0,
      actionLabel: "Nova operação",
      onAction: () => setSheet({ kind: "operationType", initial: null }),
    },
    {
      label: "Cadastrar um insumo",
      detail: "Defensivo ou fertilizante, com saldo em estoque e carência",
      done: catalog.inputs.length > 0,
      actionLabel: "Novo insumo",
      onAction: () => setSheet({ kind: "input", initial: null }),
    },
    {
      label: "Cadastrar um trabalhador",
      detail: employee
        ? `${employee.name}${employee.role ? ` — ${employee.role}` : ""} pode ser escolhido como executor`
        : "Cadastre quem ajuda você na horta: ele vira uma opção de executor nas tarefas rotineiras e nas tarefas únicas. O executor continua obrigatório, com você como padrão.",
      done: catalog.employees.length > 0,
      actionLabel: "Cadastrar",
      onAction: () => setSheet({ kind: "employee", initial: null }),
    },
  ];
  // Todos os passos são obrigatórios, incluindo cadastrar um trabalhador:
  // todos entram na conta do progresso.
  const requiredSteps = steps.filter((s) => !s.optional);
  const doneCount = requiredSteps.filter((s) => s.done).length;
  const totalCount = requiredSteps.length;

  return (
    <section aria-label="Primeiros passos" className="rounded-[var(--radius)] border-2 border-[var(--sand)] bg-[var(--surface)] p-4 shadow-[0_6px_20px_rgba(18,42,25,0.10)] sm:p-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex min-w-0 items-center gap-2.5 sm:flex-1">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--sand-soft)] text-[var(--warn)]">
            <Rocket size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-xl font-semibold leading-tight">Primeiros passos</h3>
            <p className="text-sm text-[var(--dim)]">
              {doneCount} de {totalCount} prontos — complete o básico e a agenda começa a trabalhar por você.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--sand-soft)] px-3 py-1 text-sm font-bold text-[var(--warn)]">{doneCount}/{totalCount}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            disabled={dismissing}
            aria-label="Pular a configuração inicial"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm font-medium text-[var(--dim)] disabled:opacity-50 sm:flex-none"
          >
            {dismissing ? "Pulando…" : "Pular a configuração inicial"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={dismissing}
            aria-label="Fechar os Primeiros passos e configurar depois"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]">
        <div className="h-full rounded-full bg-[var(--sand)] transition-all" style={{ width: `${(doneCount / totalCount) * 100}%` }} />
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((step) => (
          <li
            key={step.label}
            className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${
              step.done
                ? "border-[var(--border)] bg-[var(--surface-alt)]/60"
                : step.optional
                  ? "border-[var(--border)] bg-[var(--surface)]"
                  : "border-[var(--sand)] bg-[var(--sand-soft)]/50"
            }`}
          >
            {step.done ? (
              <CheckCircle2 size={22} aria-hidden="true" className="shrink-0 text-[var(--ok)]" />
            ) : (
              <Circle size={22} aria-hidden="true" className={`shrink-0 ${step.optional ? "text-[var(--dim)]" : "text-[var(--warn)]"}`} />
            )}
            <span className="min-w-[10rem] flex-1">
              <span className={`block font-semibold leading-snug ${step.done ? "text-[var(--dim)]" : ""}`}>
                {step.label}
                {step.optional && !step.done ? <span className="font-normal text-[var(--dim)]"> (opcional)</span> : null}
              </span>
              <span className="block text-sm leading-snug text-[var(--dim)]">{step.detail}</span>
            </span>
            {!step.done && step.onAction ? (
              <button
                type="button"
                onClick={step.onAction}
                className="ml-auto inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius)] bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--on-accent)]"
              >
                {step.actionLabel}
              </button>
            ) : null}
          </li>
        ))}
      </ol>

      <div className="mt-4">
        <p className="text-sm font-semibold">Modelos prontos de operação — 1 toque</p>
        <p className="text-sm text-[var(--dim)]">Criam o tipo de operação na hora, já com a carência sugerida. Você pode editar depois em Cadastros → Operações.</p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {OPERATION_TEMPLATES.map((t) => {
            const created = catalog.operationTypes.some((o) => o.name === t.name);
            const Icon = categoryIcon(t.category);
            return (
              <button
                key={t.name}
                type="button"
                disabled={created || createTemplate.isPending}
                onClick={() => createTemplate.mutate(t)}
                aria-label={created ? `${t.name} já criado` : `Criar modelo ${t.name}`}
                className="flex min-h-[64px] items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-left disabled:opacity-60"
              >
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-alt)] text-[var(--accent)]">
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{t.name}</span>
                  <span className="block text-sm text-[var(--dim)]">{t.blurb}</span>
                </span>
                {created ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--ok)]">
                    <Check size={15} aria-hidden="true" /> Criado
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--accent)]">
                    <Plus size={15} aria-hidden="true" /> Criar
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

// ---------- previsão do tempo (Open-Meteo) ----------

function WeatherDayBlock({ label, day }: { label: string; day: WeatherDay | null }) {
  if (!day) return null;
  const rain = willRain(day);
  return (
    <div className="min-w-0 flex-1 rounded-lg bg-[var(--surface-alt)] px-3 py-2.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">
        {label} · {formatDayLong(day.date)}
      </p>
      <p className={`mt-1.5 flex items-center gap-1.5 text-sm font-medium ${rain ? "text-[var(--warn)]" : ""}`}>
        <CloudRain size={15} aria-hidden="true" className="shrink-0" />
        {day.precipitationMm == null && day.precipitationProbability == null
          ? "Chuva sem previsão disponível"
          : rain
            ? `Deve chover: ${fmtWeather(day.precipitationMm)} mm${day.precipitationProbability != null ? ` · chance de ${fmtWeather(day.precipitationProbability)}%` : ""}`
            : `Sem chuva prevista${day.precipitationMm != null && day.precipitationMm > 0 ? ` (${fmtWeather(day.precipitationMm)} mm)` : ""}`}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--dim)]">
        <Thermometer size={15} aria-hidden="true" className="shrink-0" />
        {fmtWeather(day.tempMin)}° – {fmtWeather(day.tempMax)}°
      </p>
    </div>
  );
}

function WeatherCard({
  catalog,
  todayTasks,
  goTo,
}: {
  catalog: Catalog;
  todayTasks: Task[];
  goTo: (tab: Tab) => void;
}) {
  const weather = useQuery({
    queryKey: ["weather"],
    queryFn: () => api.getWeather({}),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const data = weather.data;

  if (weather.isPending) {
    return (
      <section aria-label="Previsão do tempo" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
        <p className="flex items-center gap-2 text-sm text-[var(--dim)]">
          <CloudSun size={18} aria-hidden="true" /> Buscando a previsão do tempo…
        </p>
      </section>
    );
  }

  // Sem localização configurada: aviso simples, sem erro e sem dado inventado.
  if (!data || !data.configured) {
    return (
      <section aria-label="Previsão do tempo" className="flex flex-col gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3 sm:flex-1">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-[var(--accent)]">
            <CloudSun size={19} />
          </span>
          <p className="min-w-0 flex-1 text-sm leading-snug">
            Configure a localização do local de produção em Cadastros para ver a previsão do tempo
          </p>
        </div>
        <button
          type="button"
          onClick={() => goTo("cadastros")}
          className="inline-flex min-h-11 shrink-0 items-center self-start rounded-[var(--radius)] border border-[var(--border)] px-3.5 text-sm font-medium sm:self-auto"
        >
          Ir para Cadastros
        </button>
      </section>
    );
  }

  if (!data.ok) {
    return (
      <section aria-label="Previsão do tempo" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
              <CloudSun size={19} aria-hidden="true" /> Previsão do tempo
            </h3>
            <p className="mt-1 text-sm leading-snug text-[var(--dim)]">
              Não foi possível buscar a previsão agora{data.locationLabel ? ` para ${data.locationLabel}` : ""}. Tente de novo em alguns minutos.
            </p>
            {data.error ? <p className="mt-1 text-xs text-[var(--dim)]">{data.error}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => void weather.refetch()}
            disabled={weather.isFetching}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-[var(--radius)] border border-[var(--border)] px-3.5 text-sm font-medium disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw size={15} aria-hidden="true" /> Tentar de novo
          </button>
        </div>
      </section>
    );
  }

  // Alertas de chuva cruzando a previsão de hoje com as tarefas do dia.
  const rainAlerts: string[] = [];
  if (willRain(data.today)) {
    const chuva = `${fmtWeather(data.today?.precipitationMm ?? null)} mm previstos para hoje`;
    for (const task of todayTasks) {
      if (task.status !== "pendente" && task.status !== "ciente") continue;
      const op = catalog.operationTypes.find((o) => o.id === task.operationTypeId);
      if (!op) continue;
      if (op.category === "defensivo") {
        rainAlerts.push(
          `“${task.title}” é aplicação de defensivo e hoje deve chover (${chuva}): a chuva pode lavar o produto. Considere adiar a aplicação.`,
        );
      } else if (op.category === "irrigacao") {
        rainAlerts.push(
          `“${task.title}” é irrigação e hoje deve chover (${chuva}): talvez dê para pular a irrigação de hoje.`,
        );
      }
    }
  }
  const fetchedTime = data.fetchedAt
    ? new Date(data.fetchedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <section aria-label="Previsão do tempo" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
            <CloudSun size={19} aria-hidden="true" /> Previsão do tempo
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-[var(--dim)]">
            <MapPin size={14} aria-hidden="true" className="shrink-0" />
            {data.placeName ? `${data.placeName} · ` : ""}{data.locationLabel}
          </p>
        </div>
        {data.current && data.current.temperature != null ? (
          <p className="font-display text-3xl font-semibold leading-none">
            {fmtWeather(data.current.temperature)}°
            <span className="ml-2 align-middle text-sm font-normal text-[var(--dim)]">agora</span>
          </p>
        ) : null}
      </div>

      {data.current ? (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Droplets size={15} aria-hidden="true" className="text-[var(--accent)]" />
            Umidade do ar: {data.current.humidity != null ? `${fmtWeather(data.current.humidity)}%` : "—"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wind size={15} aria-hidden="true" className="text-[var(--accent)]" />
            Vento: {data.current.windKmh != null ? `${fmtWeather(data.current.windKmh)} km/h` : "—"}
          </span>
          {data.current.precipitationMm != null && data.current.precipitationMm > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <CloudRain size={15} aria-hidden="true" className="text-[var(--accent)]" />
              Chovendo agora: {fmtWeather(data.current.precipitationMm)} mm
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <WeatherDayBlock label="Hoje" day={data.today} />
        <WeatherDayBlock label="Amanhã" day={data.tomorrow} />
      </div>

      {rainAlerts.length > 0 ? (
        <div className="mt-3 space-y-2 rounded-lg bg-[var(--warn-bg)] px-3 py-2.5">
          {rainAlerts.map((alert, i) => (
            <p key={i} className="flex items-start gap-2 text-sm font-medium text-[var(--warn)]">
              <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{alert}</span>
            </p>
          ))}
        </div>
      ) : null}

      <p className="mt-3 text-xs text-[var(--dim)]">
        Fonte: Open-Meteo{fetchedTime ? ` · buscado às ${fetchedTime}` : ""}
      </p>
    </section>
  );
}

// ---------- visão Hoje (painel do dia) ----------

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: ComponentType<{ size?: number | string; className?: string }>;
  label: string;
  value: number;
  hint: string;
  tone: "accent" | "danger" | "warn" | "neutral";
}) {
  const tones = {
    accent: "bg-[var(--ok-bg)] text-[var(--ok)]",
    danger: "bg-[var(--danger-bg)] text-[var(--danger)]",
    warn: "bg-[var(--warn-bg)] text-[var(--warn)]",
    neutral: "bg-[var(--surface-alt)] text-[var(--accent)]",
  } as const;
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-[var(--dim)]">{label}</p>
        <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-1 font-display text-3xl font-semibold leading-none">{value}</p>
      <p className="mt-1.5 text-xs text-[var(--dim)]">{hint}</p>
    </div>
  );
}

function HojeView({
  catalog,
  setSheet,
  goTo,
}: {
  catalog: Catalog;
  setSheet: (s: Sheet) => void;
  goTo: (tab: Tab) => void;
}) {
  const today = todayISO();
  const tasks = useQuery({
    queryKey: ["tasks", "hoje", today],
    queryFn: () => api.listTasks({ from: addDaysISO(today, -30), to: addDaysISO(today, 7) }),
  });
  const carencias = useQuery({
    queryKey: ["carencias"],
    queryFn: () => api.listCarencias({}),
  });
  const list = tasks.data?.tasks ?? [];
  const overdue = list.filter(
    (t) => t.date < today && (t.status === "pendente" || t.status === "ciente"),
  );
  const todayTasks = list.filter((t) => t.date === today && t.status !== "cancelada");
  const upcoming = list.filter((t) => t.date > today && t.date <= addDaysISO(today, 7) && t.status !== "cancelada");
  const upcomingByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of upcoming) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.data]);
  const activeCarencias = (carencias.data?.items ?? []).filter((i) => i.active);
  const queryClient = useQueryClient();
  const setupState = useQuery({
    queryKey: ["setupState"],
    queryFn: () => api.getSetupState({}),
  });
  const setSetupDismissed = useMutation({
    mutationFn: async (dismissed: boolean) => await api.setSetupDismissed({ dismissed }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["setupState"] }),
  });
  const setupDismissed = setupState.data?.dismissed ?? false;
  const setupIncomplete =
    catalog.productionPlaces.length === 0 ||
    catalog.crops.length === 0 ||
    catalog.cycles.length === 0 ||
    catalog.operationTypes.length === 0 ||
    catalog.inputs.length === 0 ||
    catalog.employees.length === 0;
  const lowInputs = catalog.inputs.filter(isLowStock);
  const shortageTasks = list
    .map((t) => ({ task: t, shortage: stockShortage(t, catalog) }))
    .filter((x): x is { task: Task; shortage: NonNullable<ReturnType<typeof stockShortage>> } => x.shortage != null);
  const onEdit = (task: Task) => setSheet({ kind: "task", initial: task, defaultDate: task.date });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div className="space-y-6">
      {/* Cabeçalho do dia */}
      <section aria-label="Resumo de hoje" className="overflow-hidden rounded-[var(--radius)] bg-[var(--sidebar)] text-[var(--sidebar-text)] shadow-[0_10px_28px_rgba(18,42,25,0.22)]">
        <div className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sand)]">
              <Sun size={15} aria-hidden="true" /> {formatDayLong(today)} · {formatDayShort(today)}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-semibold leading-tight">{greeting}, Você</h2>
            <p className="mt-1 max-w-xl text-[var(--sidebar-dim)]">
              {tasks.isPending
                ? "Carregando a sua agenda…"
                : todayTasks.length === 0
                  ? "Nenhum manejo marcado para hoje. Um bom dia para conferir as carências e planejar a semana."
                  : `Você tem ${todayTasks.length} manejo(s) hoje${overdue.length ? `, e ${overdue.length} atrasado(s) pedindo atenção` : ""}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSheet({ kind: "schedule", initial: null })}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[var(--radius)] bg-[var(--sand)] px-4 font-semibold text-[#241a05] sm:flex-none"
            >
              <Repeat size={17} aria-hidden="true" /> Tarefa Rotineira
            </button>
            <button
              type="button"
              onClick={() => setSheet({ kind: "task", initial: null, defaultDate: today })}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[var(--radius)] border border-[var(--sidebar-border)] px-4 font-medium text-[var(--sidebar-text)] sm:flex-none"
            >
              <Plus size={17} aria-hidden="true" /> Tarefa única
            </button>
          </div>
        </div>
      </section>

      {/* Previsão do tempo do local de produção (Open-Meteo). Sem cidade
          configurada no cadastro, mostra só o aviso para configurar. */}
      <WeatherCard catalog={catalog} todayTasks={todayTasks} goTo={goTo} />

      {/* Primeiros passos: guia de montagem enquanto falta o básico.
          Pode ser pulado/dispensado a qualquer hora; quem pulou vê só um
          atalho discreto para reabrir o guia ou ir direto aos Cadastros. */}
      {setupIncomplete && !setupDismissed ? (
        <PrimeirosPassos
          catalog={catalog}
          setSheet={setSheet}
          onDismiss={() => setSetupDismissed.mutate(true)}
          dismissing={setSetupDismissed.isPending}
        />
      ) : null}
      {setupIncomplete && setupDismissed ? (
        <section
          aria-label="Configuração inicial pulada"
          className="flex flex-col gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-3 sm:flex-1">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--sand-soft)] text-[var(--warn)]">
              <Rocket size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">Configuração inicial pulada</p>
              <p className="text-sm leading-snug text-[var(--dim)]">
                Sem problema: configure tudo quando quiser, manualmente em Cadastros, ou retome o guia passo a passo.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSetupDismissed.mutate(false)}
              disabled={setSetupDismissed.isPending}
              className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
            >
              Ver os Primeiros passos
            </button>
            <button
              type="button"
              onClick={() => goTo("cadastros")}
              className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-[var(--border)] px-3.5 text-sm font-medium"
            >
              Ir para Cadastros
            </button>
          </div>
        </section>
      ) : null}

      {/* Alertas de estoque: baixo ou insuficiente para o que está programado */}
      {lowInputs.length > 0 || shortageTasks.length > 0 ? (
        <section aria-label="Alertas de estoque" className="rounded-[var(--radius)] border border-[var(--danger)] bg-[var(--danger-bg)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--danger)]">
            <Package size={19} aria-hidden="true" /> Alertas de estoque
          </h3>
          <div className="mt-2.5 space-y-2">
            {shortageTasks.map(({ task, shortage }) => (
              <div key={task.id} className="flex flex-col gap-2 rounded-lg bg-[var(--surface)] px-3 py-2.5 sm:flex-row sm:items-center">
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">Estoque insuficiente para “{task.title}”</span> ({formatDayLong(task.date)}):{" "}
                  {shortage.input.name} tem {fmtQty(shortage.available)} {shortage.input.unit} e a tarefa programa usar {fmtQty(shortage.needed)} {shortage.input.unit}.
                </p>
                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  className="inline-flex min-h-11 shrink-0 items-center self-start rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm font-medium sm:self-auto"
                >
                  Abrir tarefa
                </button>
              </div>
            ))}
            {lowInputs.map((input) => (
              <div key={input.id} className="flex flex-col gap-2 rounded-lg bg-[var(--surface)] px-3 py-2.5 sm:flex-row sm:items-center">
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">{input.stock <= 0 ? "Estoque zerado" : "Estoque baixo"}: {input.name}</span> — saldo de {fmtQty(input.stock)} {input.unit}
                  {input.lowStockThreshold > 0 ? ` (seu alerta dispara em ${fmtQty(input.lowStockThreshold)} ${input.unit})` : ""}.
                </p>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: "input", initial: input })}
                  className="inline-flex min-h-11 shrink-0 items-center self-start rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm font-medium sm:self-auto"
                >
                  Ajustar insumo
                </button>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-sm text-[var(--dim)]">
            O limite de cada alerta é configurável no cadastro do insumo, em “Alertar quando o estoque ficar abaixo de”.
          </p>
        </section>
      ) : null}

      {/* Indicadores */}
      <section aria-label="Indicadores do dia" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard icon={CalendarCheck2} label="Para hoje" value={todayTasks.length} hint="manejos marcados neste dia" tone="neutral" />
        <KpiCard icon={AlertTriangle} label="Atrasadas" value={overdue.length} hint={overdue.length ? "precisam ser resolvidas" : "nada atrasado — em dia"} tone={overdue.length ? "danger" : "accent"} />
        <KpiCard icon={ShieldAlert} label="Em carência" value={activeCarencias.length} hint={activeCarencias.length ? "áreas que não podem colher" : "nenhuma área bloqueada"} tone={activeCarencias.length ? "danger" : "accent"} />
        <KpiCard icon={CalendarClock} label="Próximos 7 dias" value={upcoming.length} hint="manejos já programados" tone="neutral" />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_370px]">
        {/* Coluna principal: atrasadas + hoje */}
        <div className="min-w-0 space-y-6">
          {overdue.length > 0 ? (
            <section aria-label="Tarefas atrasadas">
              <div className="mb-2.5 flex items-center gap-2">
                <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--danger-bg)] text-[var(--danger)]">
                  <AlertTriangle size={15} />
                </span>
                <h3 className="font-display text-xl font-semibold">Atrasadas</h3>
                <span className="rounded-full bg-[var(--danger-bg)] px-2 py-0.5 text-xs font-bold text-[var(--danger)]">{overdue.length}</span>
              </div>
              <div className="space-y-2.5">
                {overdue.map((t) => (
                  <TaskCard key={t.id} task={t} catalog={catalog} today={today} onEdit={onEdit} />
                ))}
              </div>
            </section>
          ) : null}

          <section aria-label="Tarefas de hoje">
            <div className="mb-2.5 flex items-center gap-2">
              <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ok-bg)] text-[var(--ok)]">
                <CalendarCheck2 size={15} />
              </span>
              <h3 className="font-display text-xl font-semibold">Manejos de hoje</h3>
            </div>
            {tasks.isPending ? (
              <p className="text-[var(--dim)]">Carregando…</p>
            ) : todayTasks.length === 0 ? (
              <div className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center">
                <p className="font-medium">Dia livre de manejos</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
                  Nada marcado para hoje. Crie uma tarefa rotineira ou uma tarefa única quando precisar.
                </p>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: "task", initial: null, defaultDate: today })}
                  className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--on-accent)]"
                >
                  <Plus size={15} aria-hidden="true" /> Criar tarefa única para hoje
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayTasks.map((t) => (
                  <TaskCard key={t.id} task={t} catalog={catalog} today={today} onEdit={onEdit} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Coluna lateral do painel: carências + próximos dias */}
        <div className="min-w-0 space-y-6">
          <section aria-label="Áreas em carência" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
                <ShieldAlert size={18} aria-hidden="true" className={activeCarencias.length ? "text-[var(--danger)]" : "text-[var(--ok)]"} />
                Carências
              </h3>
              <button
                type="button"
                onClick={() => goTo("cadastros")}
                className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)]"
              >
                Ver todas <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
            {carencias.isPending ? (
              <p className="text-sm text-[var(--dim)]">Carregando…</p>
            ) : activeCarencias.length === 0 ? (
              <p className="rounded-lg bg-[var(--ok-bg)] px-3 py-2.5 text-sm text-[var(--ok)]">
                Nenhuma área em carência agora. Colheita liberada em toda a horta.
              </p>
            ) : (
              <div className="space-y-2">
                {activeCarencias.map((item) => (
                  <CarenciaCard key={item.taskId} item={item} catalog={catalog} />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Próximos dias" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
                <CalendarClock size={18} aria-hidden="true" className="text-[var(--accent)]" />
                Próximos 7 dias
              </h3>
              <button
                type="button"
                onClick={() => goTo("agenda")}
                className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)]"
              >
                Abrir agenda <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
            {upcomingByDay.length === 0 ? (
              <p className="text-sm text-[var(--dim)]">Nada programado para os próximos dias.</p>
            ) : (
              <ol className="relative space-y-4 border-l-2 border-[var(--border)] pl-4">
                {upcomingByDay.map(([date, dayTasks]) => (
                  <li key={date} className="relative">
                    <span aria-hidden="true" className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--sand)] ring-4 ring-[var(--surface)]" />
                    <p className="text-sm font-semibold">{formatDayLong(date)}</p>
                    <div className="mt-1 space-y-1">
                      {dayTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onEdit(t)}
                          aria-label={`Editar tarefa ${t.title} de ${formatDayLong(date)}`}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-[var(--surface-alt)]"
                        >
                          <span className="min-w-0 truncate">{t.title}</span>
                          {statusChip(t.status)}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-label="Sua estrutura" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)]">
            <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold">
              <Sprout size={18} aria-hidden="true" className="text-[var(--accent)]" /> Sua estrutura
            </h3>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Locais de produção", value: catalog.productionPlaces.length },
                { label: "Culturas", value: catalog.crops.length },
                { label: "Ciclos ativos", value: catalog.cycles.filter((c) => c.status === "ativo").length },
                { label: "Insumos", value: catalog.inputs.length },
                { label: "Tarefas rotineiras", value: catalog.schedules.filter((s) => s.active === 1).length },
              ].map((s) => (
                <div key={s.label} className="rounded-lg bg-[var(--surface-alt)] px-1 py-2.5">
                  <dd className="font-display text-xl font-semibold leading-none">{s.value}</dd>
                  <dt className="mt-1 text-[11px] font-medium leading-tight text-[var(--dim)]">{s.label}</dt>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

function CarenciaCard({ item, catalog }: { item: CarenciaItem; catalog: Catalog }) {
  const parts: string[] = [];
  const cycle = catalog.cycles.find((c) => c.id === item.cycleId);
  if (cycle) parts.push(cycle.label);
  const place = nameOf(catalog.productionPlaces, item.productionPlaceId);
  if (place) parts.push(place);
  const input = nameOf(catalog.inputs, item.inputId);
  return (
    <article className="rounded-lg border border-[var(--danger)] bg-[var(--danger-bg)] p-3">
      <p className="font-semibold leading-snug text-[var(--text)]">{item.title}</p>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        {input ? `${input} · ` : ""}aplicado em {formatDayShort(item.date)} · carência de {item.carenciaDias} dia(s)
      </p>
      {parts.length > 0 ? <p className="text-sm text-[var(--dim)]">{parts.join(" · ")}</p> : null}
      <p className="mt-1.5 text-sm font-semibold text-[var(--danger)]">
        Não colher até {formatDayLong(item.releaseDate)} ({formatDayShort(item.releaseDate)})
      </p>
    </article>
  );
}

// ---------- visão Agenda (calendário) ----------

function AgendaView({
  catalog,
  setSheet,
}: {
  catalog: Catalog;
  setSheet: (s: Sheet) => void;
}) {
  const today = todayISO();
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [selected, setSelected] = useState(today);
  const first = parseISO(monthCursor);
  const gridStart = mondayOf(monthCursor);
  const days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 0; i < 42; i++) arr.push(addDaysISO(gridStart, i));
    return arr;
  }, [gridStart]);
  const range = { from: days[0] ?? monthCursor, to: days[41] ?? monthCursor };
  const tasks = useQuery({
    queryKey: ["tasks", "agenda", range.from, range.to],
    queryFn: () => api.listTasks({ from: range.from, to: range.to }),
  });
  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks.data?.tasks ?? []) {
      if (t.status === "cancelada") continue;
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return map;
  }, [tasks.data]);
  const dayTasks = (tasks.data?.tasks ?? []).filter((t) => t.date === selected);
  const conflicts = useMemo(() => findConflicts(dayTasks), [dayTasks]);
  const onEdit = (task: Task) => setSheet({ kind: "task", initial: task, defaultDate: task.date });

  const shiftMonth = (delta: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + delta, 1);
    setMonthCursor(toISODate(d));
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-label="Calendário do mês" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => shiftMonth(-1)}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--border)]"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <div className="text-center">
            <h3 className="font-display text-2xl font-semibold">{monthTitle(monthCursor)}</h3>
            <button
              type="button"
              onClick={() => {
                const d = new Date();
                setMonthCursor(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`);
                setSelected(today);
              }}
              className="text-sm font-medium text-[var(--accent)]"
            >
              Voltar para hoje
            </button>
          </div>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => shiftMonth(1)}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--border)]"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Calendário do mês">
          {WEEKDAYS_HEADER.map((h, i) => (
            <div key={i} className="pb-1 text-center text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
              {h}
            </div>
          ))}
          {days.map((day) => {
            const d = parseISO(day);
            const inMonth = d.getMonth() === first.getMonth();
            const dayList = byDay.get(day) ?? [];
            const hasDefensivo = dayList.some((t) => {
              const op = catalog.operationTypes.find((o) => o.id === t.operationTypeId);
              return op?.category === "defensivo";
            });
            const hasOverdue = dayList.some(
              (t) => day < today && (t.status === "pendente" || t.status === "ciente"),
            );
            const isSelected = day === selected;
            const isToday = day === today;
            return (
              <button
                key={day}
                type="button"
                aria-label={`${formatDayLong(day)}${dayList.length ? `, ${dayList.length} tarefa(s)` : ""}`}
                aria-pressed={isSelected}
                onClick={() => setSelected(day)}
                className={`flex min-h-14 flex-col items-center justify-start rounded-xl border px-0.5 pt-1.5 text-sm transition-colors sm:min-h-16 ${
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                    : isToday
                      ? "border-[var(--sand)] bg-[var(--sand-soft)] font-semibold"
                      : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
                } ${inMonth ? "" : "opacity-40"}`}
              >
                <span className="leading-none">{d.getDate()}</span>
                {dayList.length > 0 ? (
                  <span className="mt-1.5 flex items-center gap-1" aria-hidden="true">
                    <span className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${isSelected ? "bg-[var(--on-accent)] text-[var(--accent)]" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
                      {dayList.length}
                    </span>
                    {hasDefensivo ? (
                      <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? "bg-[var(--sand)]" : "bg-[var(--danger)]"}`} />
                    ) : null}
                    {hasOverdue ? (
                      <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? "bg-white" : "bg-[var(--warn)]"}`} />
                    ) : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent)]" /> nº de tarefas</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--danger)]" /> aplicação de defensivo</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--warn)]" /> tarefa atrasada</span>
        </p>
      </section>

      <section aria-label="Tarefas do dia selecionado" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display text-xl font-semibold">{formatDayLong(selected)}</h4>
            <p className="text-sm text-[var(--dim)]">
              {selected === today ? "Hoje · " : ""}{dayTasks.length} tarefa(s) neste dia
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheet({ kind: "task", initial: null, defaultDate: selected })}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--on-accent)]"
          >
            <Plus size={15} aria-hidden="true" /> Tarefa única
          </button>
        </div>
        {conflicts.length > 0 ? (
          <div className="mb-3 space-y-2">
            {conflicts.map((c, i) => (
              <p key={i} role="alert" className="flex items-start gap-2 rounded-[var(--radius)] bg-[var(--warn-bg)] px-3 py-2.5 text-sm font-medium text-[var(--warn)]">
                <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> {c}
              </p>
            ))}
          </div>
        ) : null}
        {tasks.isPending ? (
          <p className="text-[var(--dim)]">Carregando…</p>
        ) : dayTasks.length === 0 ? (
          <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center text-[var(--dim)]">
            Nenhuma tarefa neste dia. Toque em “Tarefa única” para agendar um manejo.
          </p>
        ) : (
          <div className="space-y-2.5">
            {dayTasks.map((t) => (
              <TaskCard key={t.id} task={t} catalog={catalog} today={today} onEdit={onEdit} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Aviso de conflito: sou eu sozinho, então qualquer horário sobreposto no dia é conflito. */
function findConflicts(dayTasks: Task[]): string[] {
  const timed = dayTasks.filter(
    (t) => t.status !== "cancelada" && t.timeStart && t.timeEnd,
  );
  const warnings: string[] = [];
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i];
      const b = timed[j];
      if (!a || !b) continue;
      const overlap = a.timeStart < b.timeEnd && b.timeStart < a.timeEnd;
      if (!overlap) continue;
      warnings.push(`Você tem dois manejos no mesmo horário: “${a.title}” (${a.timeStart}–${a.timeEnd}) e “${b.title}” (${b.timeStart}–${b.timeEnd}).`);
    }
  }
  return warnings;
}

// ---------- visão Tarefas ----------

function TarefasView({
  catalog,
  setSheet,
}: {
  catalog: Catalog;
  setSheet: (s: Sheet) => void;
}) {
  const today = todayISO();
  const [statusFilter, setStatusFilter] = useState<string>("abertas");
  const [placeFilter, setPlaceFilter] = useState<string>("");
  const [responsibleFilter, setResponsibleFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const tasks = useQuery({
    queryKey: ["tasks", "lista", today],
    queryFn: () => api.listTasks({ from: addDaysISO(today, -60), to: addDaysISO(today, 120) }),
  });
  const filtered = useMemo(() => {
    let list = tasks.data?.tasks ?? [];
    if (statusFilter === "abertas") {
      list = list.filter((t) => t.status === "pendente" || t.status === "ciente");
    } else if (statusFilter !== "todas") {
      list = list.filter((t) => t.status === statusFilter);
    }
    if (placeFilter) list = list.filter((t) => t.productionPlaceId === Number(placeFilter));
    if (responsibleFilter === "__owner") {
      list = list.filter((t) => executorName(t.responsible) === OWNER_NAME);
    } else if (responsibleFilter) {
      list = list.filter((t) => t.responsible === responsibleFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((t) => t.title.toLowerCase().includes(q));
    return list;
  }, [tasks.data, statusFilter, placeFilter, responsibleFilter, search]);
  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of filtered) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);
  const onEdit = (task: Task) => setSheet({ kind: "task", initial: task, defaultDate: task.date });

  const statusChips: { id: string; label: string }[] = [
    { id: "abertas", label: "Abertas" },
    { id: "pendente", label: "Pendentes" },
    { id: "ciente", label: "Cientes" },
    { id: "executada", label: "Executadas" },
    { id: "revisada", label: "Revisadas" },
    { id: "cancelada", label: "Canceladas" },
    { id: "todas", label: "Todas" },
  ];

  return (
    <div className="space-y-5">
      <section aria-label="Filtros de tarefas" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="block min-w-0 flex-1">
            <span className="mb-1 block text-sm font-medium">Buscar tarefa</span>
            <span className="relative block">
              <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
              <input
                aria-label="Buscar tarefa pelo título"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ex.: aplicação, adubação, colheita…"
                className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3"
              />
            </span>
          </label>
          <label className="block lg:w-64">
            <span className="mb-1 block text-sm font-medium">Local de produção</span>
            <select
              aria-label="Filtrar por local de produção"
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
              className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
            >
              <option value="">Todos os locais de produção</option>
              {catalog.productionPlaces.map((pp) => (
                <option key={pp.id} value={pp.id}>
                  {pp.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block lg:w-64">
            <span className="mb-1 block text-sm font-medium">Executor</span>
            <select
              aria-label="Filtrar por executor"
              value={responsibleFilter}
              onChange={(e) => setResponsibleFilter(e.target.value)}
              className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
            >
              <option value="">Todos os executores</option>
              <option value="__owner">Só você (dono)</option>
              {catalog.employees.map((e) => (
                <option key={e.id} value={e.name}>
                  {e.name}
                </option>
              ))}
              {[...new Set((tasks.data?.tasks ?? []).map((t) => t.responsible).filter(Boolean))]
                .filter((name) => name !== OWNER_NAME && !catalog.employees.some((e) => e.name === name))
                .map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por situação">
          {statusChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              aria-pressed={statusFilter === chip.id}
              onClick={() => setStatusFilter(chip.id)}
              className={`min-h-9 rounded-full border px-3.5 text-sm font-medium ${
                statusFilter === chip.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] text-[var(--dim)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--dim)]">
          {tasks.isPending ? "Carregando…" : `${filtered.length} tarefa(s) encontrada(s) · janela de 60 dias atrás a 120 dias à frente`}
        </p>
      </section>

      {tasks.isPending ? (
        <p className="text-[var(--dim)]">Carregando…</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center text-[var(--dim)]">
          Nenhuma tarefa encontrada com esses filtros. Ajuste a busca ou crie uma tarefa única.
        </p>
      ) : (
        byDay.map(([date, dayTasks]) => (
          <section key={date} aria-label={`Tarefas de ${formatDayLong(date)}`}>
            <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--dim)]">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${date === today ? "bg-[var(--sand)]" : date < today ? "bg-[var(--danger)]" : "bg-[var(--accent)]"}`} />
              {formatDayLong(date)} · {formatDayShort(date)}
              {date === today ? <span className="rounded-full bg-[var(--sand-soft)] px-2 py-0.5 text-xs font-bold text-[var(--warn)]">hoje</span> : ""}
              <span className="font-normal">· {dayTasks.length} tarefa(s)</span>
            </h4>
            <div className="space-y-2.5">
              {dayTasks.map((t) => (
                <TaskCard key={t.id} task={t} catalog={catalog} today={today} onEdit={onEdit} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

// ---------- visão Cadastros (com navegação interna) ----------

function RowActions({
  onEdit,
  onDelete,
  deleteLabel,
  editLabel,
}: {
  onEdit: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  editLabel: string;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        type="button"
        onClick={onEdit}
        aria-label={editLabel}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-sm"
      >
        <Pencil size={14} aria-hidden="true" /> Editar
      </button>
      {onDelete ? (
        confirm ? (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--danger)] px-2.5 text-sm font-semibold text-white"
          >
            <Trash2 size={14} aria-hidden="true" /> Confirmar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            aria-label={deleteLabel ?? "Excluir"}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-sm text-[var(--danger)]"
          >
            <Trash2 size={14} aria-hidden="true" /> Excluir
          </button>
        )
      ) : null}
    </div>
  );
}

function StockAdjuster({ input }: { input: InputRow }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const adjust = useMutation({
    mutationFn: async (delta: number) => await api.adjustStock({ id: input.id, delta }),
    onSuccess: () => {
      setAmount("");
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível ajustar o estoque."),
  });
  const value = Number(amount.replace(",", "."));
  const low = isLowStock(input);
  return (
    <div className="mt-2 rounded-lg bg-[var(--surface-alt)] p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-sm font-semibold ${low ? "text-[var(--danger)]" : ""}`}>
          Estoque: {fmtQty(input.stock)} {input.unit}
          {input.stock <= 0 ? " · zerado" : low ? " · estoque baixo" : ""}
          {input.lowStockThreshold > 0 ? (
            <span className="font-normal text-[var(--dim)]"> · alerta abaixo de {fmtQty(input.lowStockThreshold)} {input.unit}</span>
          ) : null}
        </span>
        <span className="flex-1" />
        <input
          aria-label={`Quantidade para ajustar o estoque de ${input.name}`}
          type="number"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Qtd."
          className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={!amount || Number.isNaN(value) || adjust.isPending}
          onClick={() => adjust.mutate(Math.abs(value))}
          className="min-h-9 rounded-lg bg-[var(--accent)] px-2.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
        >
          + Entrada
        </button>
        <button
          type="button"
          disabled={!amount || Number.isNaN(value) || adjust.isPending}
          onClick={() => adjust.mutate(-Math.abs(value))}
          className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm disabled:opacity-50"
        >
          − Saída
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CadastrosView({
  catalog,
  setSheet,
  section,
  setSection,
}: {
  catalog: Catalog;
  setSheet: (s: Sheet) => void;
  section: CadSection;
  setSection: (s: CadSection) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["carencias"] });
  };
  const del = useMutation({
    mutationFn: async (args: { kind: "productionPlace" | "crop" | "cycle" | "operationType" | "input" | "employee"; id: number }) =>
      await api.deleteCatalogItem(args),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir."),
  });
  const delSchedule = useMutation({
    mutationFn: async (id: number) => await api.deleteSchedule({ id }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir a tarefa rotineira."),
  });
  const toggleSchedule = useMutation({
    mutationFn: async (s: Schedule) =>
      await api.saveSchedule({
        id: s.id,
        title: s.title,
        operationTypeId: s.operationTypeId,
        productionPlaceId: s.productionPlaceId,
        cycleId: s.cycleId,
        inputId: s.inputId,
        responsible: s.responsible,
        startDate: s.startDate,
        timeStart: s.timeStart,
        timeEnd: s.timeEnd,
        recurrence: s.recurrence as "unica" | "diaria" | "semanal" | "mensal",
        intervalCount: s.intervalCount,
        weekdays: s.weekdays,
        untilDate: s.untilDate,
        dose: s.dose,
        volume: s.volume,
        quantity: s.quantity,
        carenciaDias: s.carenciaDias,
        notes: s.notes,
        active: s.active !== 1,
      }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível alterar a tarefa rotineira."),
  });

  const counts: Record<CadSection, number | null> = {
    programacoes: catalog.schedules.length,
    producao: catalog.productionPlaces.length,
    culturas: catalog.crops.length,
    ciclos: catalog.cycles.length,
    operacoes: catalog.operationTypes.length,
    insumos: catalog.inputs.length,
    trabalhadores: catalog.employees.length,
    carencias: null,
  };

  const itemRow = (key: string, title: string, sub: string, actions: ReactNode) => (
    <div key={key} className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-[var(--border)] py-3 last:border-0">
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-semibold leading-snug">{title}</p>
        {sub ? <p className="mt-0.5 text-sm text-[var(--dim)]">{sub}</p> : null}
      </div>
      {actions}
    </div>
  );

  const panelHead = (title: string, sub: string, addLabel: string | null, onAdd?: () => void) => (
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
      <div>
        <h3 className="font-display text-2xl font-semibold">{title}</h3>
        <p className="text-sm text-[var(--dim)]">{sub}</p>
      </div>
      {addLabel && onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-4 font-semibold text-[var(--on-accent)]"
        >
          <Plus size={16} aria-hidden="true" /> {addLabel}
        </button>
      ) : null}
    </div>
  );

  const emptyNote = (text: string) => (
    <p className="py-6 text-center text-[var(--dim)]">{text}</p>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      {/* Navegação interna dos cadastros */}
      <nav aria-label="Seções de cadastros" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[0_1px_2px_rgba(18,42,25,0.05)] lg:sticky lg:top-24">
        <div className="grid grid-cols-2 gap-1 pb-1 sm:grid-cols-4 lg:flex lg:flex-col lg:overflow-visible lg:pb-0">
          {CAD_SECTIONS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            const count = counts[id];
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setSection(id)}
                className={`flex min-h-11 flex-col items-stretch justify-center gap-1 rounded-xl px-3 py-1.5 text-sm font-medium lg:w-full lg:flex-row lg:items-center lg:gap-2.5 lg:py-0 ${
                  active
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "text-[var(--text)] hover:bg-[var(--surface-alt)]"
                }`}
              >
                <span className="flex items-center justify-between lg:contents">
                  <Icon size={17} aria-hidden="true" className="shrink-0" />
                  {count != null ? (
                    <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${active ? "bg-[var(--on-accent)] text-[var(--accent)]" : "bg-[var(--surface-alt)] text-[var(--dim)]"}`}>
                      {count}
                    </span>
                  ) : null}
                </span>
                <span className="min-w-0 leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="min-w-0 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(18,42,25,0.05)] sm:p-5">
        {error ? (
          <p role="alert" className="mb-3 rounded-[var(--radius)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}

        {section === "programacoes" ? (
          <div>
            {panelHead("Tarefas rotineiras", "Tarefas que se repetem e geram as ocorrências da agenda automaticamente.", "Tarefa Rotineira", () => setSheet({ kind: "schedule", initial: null }))}
            {catalog.schedules.length === 0
              ? emptyNote("Nenhuma tarefa rotineira criada. Crie a primeira para gerar ocorrências recorrentes na agenda.")
              : catalog.schedules.map((s) => {
                  const parts: string[] = [RECURRENCE_LABEL[s.recurrence] ?? s.recurrence];
                  if (s.recurrence !== "unica" && s.intervalCount > 1) parts.push(`a cada ${s.intervalCount}`);
                  parts.push(`desde ${formatDayShort(s.startDate)}`);
                  if (s.untilDate) parts.push(`até ${formatDayShort(s.untilDate)}`);
                  const placeName = nameOf(catalog.productionPlaces, s.productionPlaceId);
                  if (placeName) parts.push(placeName);
                  parts.push(`Executor: ${executorName(s.responsible)}`);
                  return (
                    <div key={s.id} className="border-b border-[var(--border)] py-3 last:border-0">
                      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                        <div className="min-w-0 flex-1 basis-44">
                          <p className="font-semibold leading-snug">
                            {s.title}
                            {s.active !== 1 ? (
                              <span className="ml-2 rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)]">pausada</span>
                            ) : (
                              <span className="ml-2 rounded-full bg-[var(--ok-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--ok)]">ativa</span>
                            )}
                          </p>
                          <p className="mt-0.5 text-sm text-[var(--dim)]">{parts.join(" · ")}</p>
                        </div>
                        <RowActions
                          onEdit={() => setSheet({ kind: "schedule", initial: s })}
                          onDelete={() => delSchedule.mutate(s.id)}
                          deleteLabel={`Excluir tarefa rotineira ${s.title}`}
                          editLabel={`Editar tarefa rotineira ${s.title}`}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={toggleSchedule.isPending}
                        onClick={() => toggleSchedule.mutate(s)}
                        className="mt-2 min-h-9 rounded-lg border border-[var(--border)] px-2.5 text-sm"
                      >
                        {s.active === 1 ? "Pausar (remove as futuras pendentes)" : "Reativar tarefa rotineira"}
                      </button>
                    </div>
                  );
                })}
          </div>
        ) : null}

        {section === "producao" ? (
          <div>
            {panelHead("Locais de produção", "Onde você produz: horta, canteiro, estufa. É o único campo de lugar do sistema.", "Novo local de produção", () => setSheet({ kind: "productionPlace", initial: null }))}
            {catalog.productionPlaces.length === 0
              ? emptyNote("Nenhum local de produção cadastrado ainda.")
              : catalog.productionPlaces.map((pp) =>
                  itemRow(
                    `production-place-${pp.id}`,
                    pp.name,
                    [pp.kind, pp.place, [pp.city, pp.state].filter(Boolean).join(" - "), pp.notes, pp.active !== 1 ? "inativo" : ""].filter(Boolean).join(" · "),
                    <RowActions
                      onEdit={() => setSheet({ kind: "productionPlace", initial: pp })}
                      onDelete={() => del.mutate({ kind: "productionPlace", id: pp.id })}
                      deleteLabel={`Excluir local de produção ${pp.name}`}
                      editLabel={`Editar local de produção ${pp.name}`}
                    />,
                  ),
                )}
          </div>
        ) : null}

        {section === "culturas" ? (
          <div>
            {panelHead("Culturas e variedades", "O que você planta: alface, coentro, couve…", "Nova cultura", () => setSheet({ kind: "crop", initial: null }))}
            {catalog.crops.length === 0
              ? emptyNote("Nenhuma cultura cadastrada ainda.")
              : catalog.crops.map((c) =>
                  itemRow(
                    `crop-${c.id}`,
                    cropLabel(c),
                    c.notes,
                    <RowActions
                      onEdit={() => setSheet({ kind: "crop", initial: c })}
                      onDelete={() => del.mutate({ kind: "crop", id: c.id })}
                      deleteLabel={`Excluir cultura ${c.name}`}
                      editLabel={`Editar cultura ${c.name}`}
                    />,
                  ),
                )}
          </div>
        ) : null}

        {section === "ciclos" ? (
          <div>
            {panelHead("Ciclos e lotes", "Cada plantio, com cultura, local de produção e datas de plantio e colheita.", "Novo ciclo", () => setSheet({ kind: "cycle", initial: null }))}
            {catalog.cycles.length === 0
              ? emptyNote("Nenhum ciclo cadastrado ainda.")
              : catalog.cycles.map((c) => {
                  const crop = catalog.crops.find((x) => x.id === c.cropId);
                  const parts = [
                    crop ? cropLabel(crop) : "",
                    nameOf(catalog.productionPlaces, c.productionPlaceId),
                    c.plantedOn ? `plantio ${formatDayShort(c.plantedOn)}` : "",
                    c.expectedHarvestOn ? `colheita ${formatDayShort(c.expectedHarvestOn)}` : "",
                    c.status !== "ativo" ? c.status : "",
                  ].filter(Boolean);
                  return itemRow(
                    `cycle-${c.id}`,
                    c.label,
                    parts.join(" · "),
                    <RowActions
                      onEdit={() => setSheet({ kind: "cycle", initial: c })}
                      onDelete={() => del.mutate({ kind: "cycle", id: c.id })}
                      deleteLabel={`Excluir ciclo ${c.label}`}
                      editLabel={`Editar ciclo ${c.label}`}
                    />,
                  );
                })}
          </div>
        ) : null}

        {section === "operacoes" ? (
          <div>
            {panelHead("Tipos de operação", "Os tipos de manejo: aplicação, adubação, irrigação, colheita…", "Nova operação", () => setSheet({ kind: "operationType", initial: null }))}
            {catalog.operationTypes.length === 0
              ? emptyNote("Nenhum tipo de operação cadastrado ainda.")
              : catalog.operationTypes.map((o) =>
                  itemRow(
                    `op-${o.id}`,
                    o.name,
                    [
                      CATEGORIES[o.category] ?? o.category,
                      o.defaultCarenciaDias > 0 ? `carência padrão ${o.defaultCarenciaDias} d` : "",
                      o.description,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                    <RowActions
                      onEdit={() => setSheet({ kind: "operationType", initial: o })}
                      onDelete={() => del.mutate({ kind: "operationType", id: o.id })}
                      deleteLabel={`Excluir operação ${o.name}`}
                      editLabel={`Editar operação ${o.name}`}
                    />,
                  ),
                )}
          </div>
        ) : null}

        {section === "insumos" ? (
          <div>
            {panelHead("Insumos e defensivos", "Estoque com baixa automática quando a tarefa é executada.", "Novo insumo", () => setSheet({ kind: "input", initial: null }))}
            {catalog.inputs.length === 0
              ? emptyNote("Nenhum insumo cadastrado ainda.")
              : catalog.inputs.map((i) => (
                  <div key={i.id} className="border-b border-[var(--border)] py-3 last:border-0">
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                      <div className="min-w-0 flex-1 basis-44">
                        <p className="font-semibold leading-snug">{i.name}</p>
                        <p className="mt-0.5 text-sm text-[var(--dim)]">
                          {INPUT_KINDS[i.kind] ?? i.kind}
                          {i.carenciaDias > 0 ? ` · carência de ${i.carenciaDias} dia(s)` : " · sem carência"}
                          {i.active !== 1 ? " · inativo" : ""}
                        </p>
                      </div>
                      <RowActions
                        onEdit={() => setSheet({ kind: "input", initial: i })}
                        onDelete={() => del.mutate({ kind: "input", id: i.id })}
                        deleteLabel={`Excluir insumo ${i.name}`}
                        editLabel={`Editar insumo ${i.name}`}
                      />
                    </div>
                    <StockAdjuster input={i} />
                  </div>
                ))}
          </div>
        ) : null}

        {section === "trabalhadores" ? (
          <div>
            {panelHead("Trabalhadores", "Só um cadastro para você escolher quem vai executar cada manejo. Eles não têm acesso ao sistema — quem usa é só você.", "Novo trabalhador", () => setSheet({ kind: "employee", initial: null }))}
            {catalog.employees.length === 0
              ? emptyNote("Nenhum trabalhador cadastrado ainda. Sem trabalhador escolhido, o executor de cada tarefa é você — é o padrão.")
              : catalog.employees.map((e) =>
                  itemRow(
                    `employee-${e.id}`,
                    e.name,
                    [e.role, e.contact, e.notes, e.active !== 1 ? "inativo" : ""].filter(Boolean).join(" · "),
                    <RowActions
                      onEdit={() => setSheet({ kind: "employee", initial: e })}
                      onDelete={() => del.mutate({ kind: "employee", id: e.id })}
                      deleteLabel={`Excluir trabalhador ${e.name}`}
                      editLabel={`Editar trabalhador ${e.name}`}
                    />,
                  ),
                )}
          </div>
        ) : null}

        {section === "carencias" ? (
          <div>
            {panelHead("Carências", "Aplicações executadas e a data de liberação para colheita de cada área.", null)}
            <CarenciasSection catalog={catalog} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CarenciasSection({ catalog }: { catalog: Catalog }) {
  const carencias = useQuery({
    queryKey: ["carencias"],
    queryFn: () => api.listCarencias({}),
  });
  const items = carencias.data?.items ?? [];
  if (carencias.isPending) return <p className="py-4 text-[var(--dim)]">Carregando…</p>;
  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-[var(--dim)]">
        Nenhuma aplicação com carência registrada. Quando uma tarefa com carência for marcada como executada, a liberação para colheita aparece aqui.
      </p>
    );
  }
  return (
    <div className="space-y-2.5 pt-2">
      {items.map((item) => {
        const parts: string[] = [];
        const cycle = catalog.cycles.find((c) => c.id === item.cycleId);
        if (cycle) parts.push(cycle.label);
        const placeName = nameOf(catalog.productionPlaces, item.productionPlaceId);
        if (placeName) parts.push(placeName);
        const input = nameOf(catalog.inputs, item.inputId);
        return (
          <div
            key={item.taskId}
            className={`rounded-[var(--radius)] border p-3.5 ${
              item.active ? "border-[var(--danger)] bg-[var(--danger-bg)]" : "border-[var(--border)] bg-[var(--surface)]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 flex-1 font-semibold leading-snug">{item.title}</p>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${item.active ? "bg-[var(--danger)] text-white" : "bg-[var(--ok-bg)] text-[var(--ok)]"}`}>
                {item.active ? "Em carência" : "Liberado"}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              {input ? `${input} · ` : ""}aplicado em {formatDayShort(item.date)} · {item.carenciaDias} dia(s) de carência
              {parts.length ? ` · ${parts.join(" · ")}` : ""}
            </p>
            <p className={`mt-1 text-sm font-semibold ${item.active ? "text-[var(--danger)]" : "text-[var(--ok)]"}`}>
              {item.active ? "Liberação para colheita: " : "Liberado em "}
              {formatDayLong(item.releaseDate)} ({formatDayShort(item.releaseDate)})
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ---------- menu lateral ----------

const NAV_ITEMS: { id: Tab; label: string; desc: string; icon: ComponentType<{ size?: number | string; className?: string }> }[] = [
  { id: "hoje", label: "Painel do dia", desc: "Resumo e alertas do dia", icon: Sun },
  { id: "agenda", label: "Agenda", desc: "Calendário mensal", icon: CalendarDays },
  { id: "tarefas", label: "Tarefas", desc: "Buscar e acompanhar tudo", icon: ListChecks },
  { id: "cadastros", label: "Cadastros", desc: "Estrutura da horta", icon: Sprout },
];

function SidebarContent({
  tab,
  goTo,
  cadSection,
  goToCad,
  catalog,
  badges,
  onNewSchedule,
  onNewTask,
  onNavigate,
  inDrawer,
}: {
  tab: Tab;
  goTo: (t: Tab) => void;
  cadSection: CadSection;
  goToCad: (s: CadSection) => void;
  catalog: Catalog | undefined;
  badges: { hoje: number; atrasadas: number; carencias: number; estoqueBaixo: number };
  onNewSchedule: () => void;
  onNewTask: () => void;
  onNavigate?: () => void;
  inDrawer?: boolean;
}) {
  const navBadge = (id: Tab): number => {
    if (id === "hoje") return badges.atrasadas + badges.carencias + badges.estoqueBaixo;
    return 0;
  };
  return (
    <div className="flex h-full flex-col bg-[var(--sidebar)] text-[var(--sidebar-text)]">
      {/* Marca (na gaveta, espaço à direita para o botão de fechar não cobrir o nome) */}
      <div className={`flex items-center gap-3 px-5 pb-5 pt-6 ${inDrawer ? "pr-16" : ""}`}>
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--sand)] text-[#241a05]">
          <Leaf size={22} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight">Sistema de Operações e Manejo</p>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--sidebar-dim)]">Horta Com Areia</p>
        </div>
      </div>

      {/* Ações rápidas */}
      <div className="space-y-2 px-4">
        <button
          type="button"
          onClick={() => { onNewSchedule(); onNavigate?.(); }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sand)] px-3 font-semibold text-[#241a05]"
        >
          <Repeat size={17} aria-hidden="true" /> Tarefa Rotineira
        </button>
        <button
          type="button"
          onClick={() => { onNewTask(); onNavigate?.(); }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--sidebar-border)] px-3 font-medium text-[var(--sidebar-text)]"
        >
          <Plus size={17} aria-hidden="true" /> Tarefa única
        </button>
      </div>

      {/* Navegação principal */}
      <nav aria-label="Navegação principal" className="mt-6 flex-1 space-y-1 overflow-y-auto px-3">
        <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-widest text-[var(--sidebar-dim)]">Menu</p>
        {NAV_ITEMS.map(({ id, label, desc, icon: Icon }) => {
          const active = tab === id;
          const badge = navBadge(id);
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => { goTo(id); onNavigate?.(); }}
              className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                active ? "bg-[var(--sidebar-2)]" : "hover:bg-[var(--sidebar-2)]/60"
              }`}
            >
              {active ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full bg-[var(--sand)]" /> : null}
              <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-[var(--sand)] text-[#241a05]" : "bg-[var(--sidebar-2)] text-[var(--sidebar-dim)]"}`}>
                <Icon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold leading-tight">
                  {label}
                  {badge > 0 ? (
                    <span className="rounded-full bg-[var(--danger)] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">{badge}</span>
                  ) : null}
                </span>
                <span className="block truncate text-xs text-[var(--sidebar-dim)]">{desc}</span>
              </span>
            </button>
          );
        })}

        {/* Atalhos de cadastros */}
        <p className="px-2 pb-1 pt-5 text-[11px] font-bold uppercase tracking-widest text-[var(--sidebar-dim)]">Cadastros</p>
        {CAD_SECTIONS.map(({ id, label, icon: Icon }) => {
          const active = tab === "cadastros" && cadSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => { goToCad(id); onNavigate?.(); }}
              className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm ${
                active ? "bg-[var(--sidebar-2)] font-semibold" : "text-[var(--sidebar-text)]/85 hover:bg-[var(--sidebar-2)]/60"
              }`}
            >
              <Icon size={16} aria-hidden="true" className="shrink-0 text-[var(--sidebar-dim)]" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Rodapé do menu: alertas + estrutura */}
      <div className="space-y-3 px-4 pb-5 pt-3">
        {badges.carencias > 0 || badges.atrasadas > 0 || badges.estoqueBaixo > 0 ? (
          <div className="rounded-xl border border-[var(--sidebar-border)] bg-[var(--sidebar-2)] p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--sand)]">
              <AlertTriangle size={15} aria-hidden="true" /> Atenção hoje
            </p>
            <ul className="mt-1 space-y-0.5 text-[var(--sidebar-dim)]">
              {badges.atrasadas > 0 ? <li>{badges.atrasadas} tarefa(s) atrasada(s)</li> : null}
              {badges.carencias > 0 ? <li>{badges.carencias} área(s) em carência — não colher</li> : null}
              {badges.estoqueBaixo > 0 ? <li>{badges.estoqueBaixo} insumo(s) com estoque baixo ou zerado</li> : null}
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--sidebar-border)] bg-[var(--sidebar-2)] p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--sand)]">
              <Check size={15} aria-hidden="true" /> Tudo em dia
            </p>
            <p className="mt-1 text-[var(--sidebar-dim)]">Sem atrasos e sem áreas em carência.</p>
          </div>
        )}
        {catalog ? (
          <p className="flex items-center gap-2 px-1 text-xs text-[var(--sidebar-dim)]">
            <Home size={13} aria-hidden="true" />
            {catalog.productionPlaces.length} local(is) de produção · {catalog.schedules.filter((s) => s.active === 1).length} tarefa(s) rotineira(s) ativa(s)
          </p>
        ) : null}
        <p className="px-1 text-xs text-[var(--sidebar-dim)]">Você · uso pessoal</p>
      </div>
    </div>
  );
}

// ---------- app ----------

const PAGE_HEAD: Record<Tab, { title: string; sub: string }> = {
  hoje: { title: "Painel do dia", sub: "O que precisa da sua atenção hoje na horta" },
  agenda: { title: "Agenda", sub: "Calendário mensal dos manejos e aplicações" },
  tarefas: { title: "Tarefas", sub: "Todas as tarefas, com busca e filtros por situação" },
  cadastros: { title: "Cadastros", sub: "A estrutura da sua horta: locais de produção, culturas, insumos e tarefas rotineiras" },
};

export function App() {
  const [tab, setTab] = useState<Tab>("hoje");
  const [cadSection, setCadSection] = useState<CadSection>("programacoes");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [navOpen, setNavOpen] = useState(false);
  const today = todayISO();
  const catalog = useQuery({
    queryKey: ["catalog"],
    queryFn: () => api.getCatalog({}),
  });
  const badgeTasks = useQuery({
    queryKey: ["tasks", "hoje", today],
    queryFn: () => api.listTasks({ from: addDaysISO(today, -30), to: addDaysISO(today, 7) }),
  });
  const badgeCarencias = useQuery({
    queryKey: ["carencias"],
    queryFn: () => api.listCarencias({}),
  });
  const badgeList = badgeTasks.data?.tasks ?? [];
  const badges = {
    hoje: badgeList.filter((t) => t.date === today && t.status !== "cancelada").length,
    atrasadas: badgeList.filter((t) => t.date < today && (t.status === "pendente" || t.status === "ciente")).length,
    carencias: (badgeCarencias.data?.items ?? []).filter((i) => i.active).length,
    estoqueBaixo: (catalog.data?.inputs ?? []).filter(isLowStock).length,
  };

  const goToCad = (s: CadSection) => {
    setCadSection(s);
    setTab("cadastros");
  };
  const head = PAGE_HEAD[tab];

  const sidebarProps = {
    tab,
    goTo: setTab,
    cadSection,
    goToCad,
    catalog: catalog.data,
    badges,
    onNewSchedule: () => setSheet({ kind: "schedule", initial: null }),
    onNewTask: () => setSheet({ kind: "task", initial: null, defaultDate: today }),
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] font-body text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      {/* Menu lateral fixo (telas grandes) */}
      <aside aria-label="Menu lateral" className="fixed inset-y-0 left-0 z-30 hidden w-[290px] shadow-[8px_0_30px_rgba(18,42,25,0.18)] lg:block">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Gaveta lateral (celular/tablet) */}
      {navOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setNavOpen(false)}
            className="fade-panel absolute inset-0 h-full w-full cursor-default bg-black/50"
          />
          <div className="drawer-panel absolute inset-y-0 left-0 w-[300px] max-w-[86vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-4 z-10 flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--sidebar-border)] text-[var(--sidebar-text)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <SidebarContent {...sidebarProps} onNavigate={() => setNavOpen(false)} inDrawer />
          </div>
        </div>
      ) : null}

      {/* Conteúdo */}
      <div className="lg:pl-[290px]">
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Abrir menu lateral"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-[var(--sidebar)] text-[var(--sidebar-text)] lg:hidden"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sidebar)] text-[var(--sand)] lg:hidden">
              <Leaf size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-xl font-semibold leading-tight sm:text-2xl">{head.title}</h1>
              <p className="hidden truncate text-sm text-[var(--dim)] sm:block">{head.sub}</p>
            </div>
            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={() => setSheet({ kind: "schedule", initial: null })}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium"
              >
                <Repeat size={15} aria-hidden="true" /> Tarefa Rotineira
              </button>
              <button
                type="button"
                onClick={() => setSheet({ kind: "task", initial: null, defaultDate: today })}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--on-accent)]"
              >
                <Plus size={15} aria-hidden="true" /> Tarefa única
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-36 pt-5 sm:px-6 lg:pb-16">
          {catalog.isPending ? (
            <p className="py-16 text-center text-[var(--dim)]">Carregando os cadastros…</p>
          ) : catalog.error ? (
            <div className="py-16 text-center">
              <p className="font-medium text-[var(--danger)]">Não foi possível carregar os dados.</p>
              <button
                type="button"
                onClick={() => void catalog.refetch()}
                className="mt-3 min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4"
              >
                Tentar de novo
              </button>
            </div>
          ) : catalog.data ? (
            <>
              {tab === "hoje" ? <HojeView catalog={catalog.data} setSheet={setSheet} goTo={setTab} /> : null}
              {tab === "agenda" ? <AgendaView catalog={catalog.data} setSheet={setSheet} /> : null}
              {tab === "tarefas" ? <TarefasView catalog={catalog.data} setSheet={setSheet} /> : null}
              {tab === "cadastros" ? (
                <CadastrosView catalog={catalog.data} setSheet={setSheet} section={cadSection} setSection={setCadSection} />
              ) : null}
            </>
          ) : null}
        </main>
      </div>

      {/* Barra de ações fixa no celular: Tarefa Rotineira e Tarefa única sempre ao alcance do polegar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 px-4 pt-2 shadow-[0_-6px_20px_rgba(18,42,25,0.10)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl gap-2 pb-2">
          <button
            type="button"
            onClick={() => setSheet({ kind: "schedule", initial: null })}
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[var(--radius)] bg-[var(--sand)] px-3 font-semibold text-[#241a05]"
          >
            <Repeat size={18} aria-hidden="true" /> Tarefa Rotineira
          </button>
          <button
            type="button"
            onClick={() => setSheet({ kind: "task", initial: null, defaultDate: today })}
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[var(--radius)] bg-[var(--accent)] px-3 font-semibold text-[var(--on-accent)]"
          >
            <Plus size={18} aria-hidden="true" /> Tarefa única
          </button>
        </div>
      </div>

      {sheet && catalog.data ? (
        <SheetView sheet={sheet} catalog={catalog.data} onClose={() => setSheet(null)} />
      ) : null}
    </div>
  );
}
