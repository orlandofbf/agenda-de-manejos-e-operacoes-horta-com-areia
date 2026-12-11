import {
useState,
type InputHTMLAttributes,
type ReactNode,
type SelectHTMLAttributes,
type TextareaHTMLAttributes,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
CATEGORIES,
INPUT_KINDS,
OWNER_NAME,
RECURRENCE_LABEL,
WEEKDAYS,
cropLabel,
todayISO,
type Catalog,
type Cycle,
type Employee,
type InputRow,
type OperationType,
type ProductionPlace,
type Schedule,
type Task,
} from "./lib";

const FIELDS = actionFields<typeof Actions>();

// ---------- primitivas de formulário ----------

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-[var(--text)]">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-[var(--dim)]">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)] shadow-[0_1px_2px_rgba(18,42,25,0.04)]";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={inputCls} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} rows={props.rows ?? 2} className={inputCls} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={inputCls} />;
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[var(--radius)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">
      {message}
    </p>
  );
}

export function SaveRow({
  pending,
  onCancel,
  submitLabel,
}: {
  pending: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <div className="flex gap-2 pt-1">
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 flex-1 rounded-[var(--radius)] bg-[var(--accent)] px-4 font-semibold text-[var(--on-accent)] disabled:opacity-50"
      >
        {pending ? "Salvando…" : submitLabel}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-12 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 text-[var(--text)]"
      >
        Cancelar
      </button>
    </div>
  );
}

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["carencias"] });
    void queryClient.invalidateQueries({ queryKey: ["weather"] });
  };
}

function errMsg(error: unknown): string {
  return error instanceof Error ? error.message : "Algo deu errado. Tente de novo.";
}

/** Select de chave estrangeira opcional: "" = nenhum.
 *  Quando não há opções, explica o que falta em linguagem simples e,
 *  se `onCreateNew` for passado, permite cadastrar ali mesmo (sem sair
 *  do formulário) e já seleciona o novo item. */
function FkSelect({
  label,
  value,
  onChange,
  options,
  emptyLabel,
  emptyHint,
  createLabel,
  createPlaceholder,
  onCreateNew,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  options: { id: number; label: string }[];
  emptyLabel: string;
  emptyHint?: string;
  createLabel?: string;
  createPlaceholder?: string;
  onCreateNew?: (name: string) => Promise<{ id: number; label: string }>;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [extraOptions, setExtraOptions] = useState<{ id: number; label: string }[]>([]);
  const mergedOptions = [
    ...options,
    ...extraOptions.filter((e) => !options.some((o) => o.id === e.id)),
  ];
  const isEmpty = mergedOptions.length === 0;

  async function handleCreate() {
    if (!onCreateNew) return;
    if (!newName.trim()) {
      setCreateError("Informe o nome para cadastrar.");
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      const created = await onCreateNew(newName.trim());
      setExtraOptions((prev) => [...prev, created]);
      onChange(created.id);
      setNewName("");
      setShowCreate(false);
    } catch (e) {
      setCreateError(errMsg(e));
    } finally {
      setCreating(false);
    }
  }

  return (
    <Field label={label}>
      <Select
        aria-label={label}
        value={value == null ? "" : String(value)}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      >
        <option value="">{emptyLabel}</option>
        {mergedOptions.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
      {isEmpty && emptyHint ? (
        <span className="mt-1.5 block rounded-lg bg-[var(--warn-bg)] px-2.5 py-2 text-sm leading-snug text-[var(--warn)]">
          {emptyHint}
        </span>
      ) : null}
      {onCreateNew ? (
        showCreate ? (
          <span className="mt-2 block space-y-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]/50 p-3">
            <TextInput
              aria-label={createLabel ?? "Nome do novo cadastro"}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={createPlaceholder ?? "Nome do novo cadastro"}
              autoFocus
            />
            {createError ? (
              <span role="alert" className="block text-sm text-[var(--danger)]">
                {createError}
              </span>
            ) : null}
            <span className="flex gap-2">
              <button
                type="button"
                disabled={creating}
                onClick={() => void handleCreate()}
                className="min-h-11 flex-1 rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
              >
                {creating ? "Cadastrando…" : "Cadastrar e selecionar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setCreateError("");
                }}
                className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                Cancelar
              </button>
            </span>
            <span className="block text-xs leading-snug text-[var(--dim)]">
              Você pode completar os detalhes depois em Cadastros.
            </span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-1.5 inline-flex min-h-9 items-center text-sm font-semibold text-[var(--accent)] underline decoration-dotted underline-offset-4"
          >
            + {createLabel ?? "Cadastrar novo"}
          </button>
        )
      ) : null}
    </Field>
  );
}

// ---------- local de produção ----------

export function ProductionPlaceForm({
  initial,
  onDone,
}: {
  initial: ProductionPlace | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? "Canteiro");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [state, setState] = useState(initial?.state ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveProductionPlace({
        id: initial?.id ?? null,
        name: name.trim(),
        kind,
        place,
        city,
        state,
        notes,
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError("Informe o nome do local de produção.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Nome do local de produção">
        <TextInput {...FIELDS.saveProductionPlace.name} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Minha horta, Horta…" />
      </Field>
      <Field label="Tipo">
        <Select aria-label="Tipo do local de produção" value={kind} onChange={(e) => setKind(e.target.value)}>
          {["Canteiro", "Estufa", "Área de cultivo", "Viveiro", "Horta", "Outro"].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Localidade">
        <TextInput {...FIELDS.saveProductionPlace.place} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Bairro, sítio, estrada…" />
      </Field>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <Field label="Cidade (para a previsão do tempo)">
          <TextInput {...FIELDS.saveProductionPlace.city} value={city} onChange={(e) => setCity(e.target.value)} placeholder="A cidade deste local" />
        </Field>
        <Field label="Estado (UF)">
          <TextInput {...FIELDS.saveProductionPlace.state} value={state} onChange={(e) => setState(e.target.value)} placeholder="UF" />
        </Field>
      </div>
      <p className="-mt-1 text-sm leading-snug text-[var(--dim)]">
        Com a cidade preenchida, o Painel do dia mostra a previsão do tempo deste local (chuva, temperatura, umidade e vento) e avisa quando a chuva atrapalha um manejo. Pode deixar vazio e preencher depois.
      </p>
      <Field label="Observações">
        <TextArea {...FIELDS.saveProductionPlace.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar local de produção" : "Adicionar local de produção"} />
    </form>
  );
}

// ---------- cultura ----------

export function CropForm({
  initial,
  onDone,
}: {
  initial: Catalog["crops"][number] | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(initial?.name ?? "");
  const [variety, setVariety] = useState(initial?.variety ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveCrop({
        id: initial?.id ?? null,
        name: name.trim(),
        variety,
        notes,
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError("Informe a cultura.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Cultura">
        <TextInput {...FIELDS.saveCrop.name} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Alface, coentro, couve…" />
      </Field>
      <Field label="Variedade">
        <TextInput {...FIELDS.saveCrop.variety} value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Crespa, portuguesa…" />
      </Field>
      <Field label="Observações">
        <TextArea {...FIELDS.saveCrop.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar cultura" : "Adicionar cultura"} />
    </form>
  );
}

// ---------- ciclo/lote ----------

export type CyclePrefill = {
  label?: string;
  productionPlaceId?: number | null;
  cropId?: number | null;
  plantedOn?: string;
  expectedHarvestOn?: string;
};

export function CycleForm({
  catalog,
  initial,
  onDone,
  prefill,
}: {
  catalog: Catalog;
  initial: Cycle | null;
  onDone: () => void;
  prefill?: CyclePrefill;
}) {
  const invalidate = useInvalidate();
  const activePlacesForCycle = catalog.productionPlaces.filter((pp) => pp.active === 1);
  const activeCropsForCycle = catalog.crops.filter((c) => c.active === 1);
  const defaultPlaceForCycle = activePlacesForCycle[0]?.id ?? null;
  const defaultCropForCycle = activeCropsForCycle.length === 1 ? (activeCropsForCycle[0]?.id ?? null) : null;
  const [label, setLabel] = useState(initial?.label ?? prefill?.label ?? "");
  const [productionPlaceId, setProductionPlaceId] = useState<number | null>(
    initial?.productionPlaceId ?? prefill?.productionPlaceId ?? (initial ? null : defaultPlaceForCycle),
  );
  const [cropId, setCropId] = useState<number | null>(
    initial?.cropId ?? prefill?.cropId ?? (initial ? null : defaultCropForCycle),
  );
  const [plantedOn, setPlantedOn] = useState(initial?.plantedOn ?? prefill?.plantedOn ?? "");
  const [expectedHarvestOn, setExpectedHarvestOn] = useState(initial?.expectedHarvestOn ?? prefill?.expectedHarvestOn ?? "");
  const [status, setStatus] = useState<Cycle["status"]>(initial?.status ?? "ativo");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveCycle({
        id: initial?.id ?? null,
        label: label.trim(),
        productionPlaceId,
        cropId,
        plantedOn,
        expectedHarvestOn,
        status,
        notes,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim()) {
          setError("Informe o nome do ciclo/lote.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Nome do ciclo/lote">
        <TextInput {...FIELDS.saveCycle.label} value={label} onChange={(e) => setLabel(e.target.value)} autoFocus placeholder="Alface — canteiro 3 — dezembro" />
      </Field>
      <FkSelect
        label="Cultura"
        value={cropId}
        onChange={setCropId}
        options={catalog.crops.filter((c) => c.active === 1).map((c) => ({ id: c.id, label: cropLabel(c) }))}
        emptyLabel="Sem cultura definida"
        emptyHint="Nenhuma cultura cadastrada ainda. Cadastre uma cultura aqui mesmo para poder selecionar."
        createLabel="Cadastrar nova cultura"
        createPlaceholder="Ex.: Alface, coentro, couve…"
        onCreateNew={async (name) => {
          const res = await api.saveCrop({ id: null, name, variety: "", notes: "", active: true });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
      <FkSelect
        label="Local de produção"
        value={productionPlaceId}
        onChange={setProductionPlaceId}
        options={catalog.productionPlaces.filter((pp) => pp.active === 1).map((pp) => ({ id: pp.id, label: pp.name }))}
        emptyLabel="Sem local de produção definido"
        emptyHint="Nenhum local de produção cadastrado ainda. Cadastre um local aqui mesmo para poder selecionar."
        createLabel="Cadastrar novo local de produção"
        createPlaceholder="Ex.: Minha horta…"
        onCreateNew={async (name) => {
          const res = await api.saveProductionPlace({ id: null, name, kind: "Canteiro", place: "", city: "", state: "", notes: "", active: true });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plantio">
          <TextInput type="date" aria-label="Data de plantio" value={plantedOn} onChange={(e) => setPlantedOn(e.target.value)} />
        </Field>
        <Field label="Colheita prevista">
          <TextInput type="date" aria-label="Colheita prevista" value={expectedHarvestOn} onChange={(e) => setExpectedHarvestOn(e.target.value)} />
        </Field>
      </div>
      <Field label="Situação">
        <Select aria-label="Situação do ciclo" value={status} onChange={(e) => setStatus(e.target.value as Cycle["status"])}>
          <option value="ativo">Ativo</option>
          <option value="colhido">Colhido</option>
          <option value="encerrado">Encerrado</option>
        </Select>
      </Field>
      <Field label="Observações">
        <TextArea {...FIELDS.saveCycle.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar ciclo" : "Adicionar ciclo"} />
    </form>
  );
}

// ---------- tipo de operação ----------

export function OperationTypeForm({
  initial,
  onDone,
}: {
  initial: OperationType | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "manejo");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [carencia, setCarencia] = useState(String(initial?.defaultCarenciaDias ?? 0));
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveOperationType({
        id: initial?.id ?? null,
        name: name.trim(),
        category: category as "defensivo" | "adubacao" | "irrigacao" | "plantio" | "colheita" | "manejo" | "monitoramento" | "outro",
        description,
        defaultCarenciaDias: Math.max(0, Math.trunc(Number(carencia) || 0)),
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError("Informe o nome da operação.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Nome da operação">
        <TextInput {...FIELDS.saveOperationType.name} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Aplicação de defensivo, aplicação foliar…" />
      </Field>
      <Field label="Categoria">
        <Select aria-label="Categoria da operação" value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Carência padrão (dias)" hint="Usada quando a tarefa e o insumo não informam carência própria.">
        <TextInput {...FIELDS.saveOperationType.defaultCarenciaDias} type="number" inputMode="numeric" value={carencia} onChange={(e) => setCarencia(e.target.value)} />
      </Field>
      <Field label="Descrição">
        <TextArea {...FIELDS.saveOperationType.description} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar operação" : "Adicionar operação"} />
    </form>
  );
}

// ---------- insumo ----------

export function InputForm({
  initial,
  onDone,
}: {
  initial: InputRow | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? "outro");
  const [unit, setUnit] = useState(initial?.unit ?? "L");
  const [stock, setStock] = useState(String(initial?.stock ?? 0));
  const [lowThreshold, setLowThreshold] = useState(String(initial?.lowStockThreshold ?? 0));
  const [carencia, setCarencia] = useState(String(initial?.carenciaDias ?? 0));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveInput({
        id: initial?.id ?? null,
        name: name.trim(),
        kind: kind as "defensivo" | "fertilizante" | "outro",
        unit: unit.trim() || "un",
        stock: Math.max(0, Number(stock.replace(",", ".")) || 0),
        lowStockThreshold: Math.max(0, Number(lowThreshold.replace(",", ".")) || 0),
        carenciaDias: Math.max(0, Math.trunc(Number(carencia) || 0)),
        notes,
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError("Informe o nome do insumo.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Nome do insumo/defensivo">
        <TextInput {...FIELDS.saveInput.name} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <Select aria-label="Tipo do insumo" value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(INPUT_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Unidade">
          <TextInput {...FIELDS.saveInput.unit} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="L, kg, un…" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Estoque atual">
          <TextInput type="number" inputMode="decimal" aria-label="Estoque atual" value={stock} onChange={(e) => setStock(e.target.value)} />
        </Field>
        <Field label="Carência (dias)">
          <TextInput {...FIELDS.saveInput.carenciaDias} type="number" inputMode="numeric" value={carencia} onChange={(e) => setCarencia(e.target.value)} />
        </Field>
      </div>
      <Field label="Alertar quando o estoque ficar abaixo de" hint="O Painel do dia mostra um alerta de estoque baixo quando o saldo ficar igual ou abaixo deste valor. Deixe 0 para alertar só quando zerar.">
        <TextInput {...FIELDS.saveInput.lowStockThreshold} type="number" inputMode="decimal" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} />
      </Field>
      <Field label="Observações">
        <TextArea {...FIELDS.saveInput.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar insumo" : "Adicionar insumo"} />
    </form>
  );
}

// ---------- trabalhador ----------

export function EmployeeForm({
  initial,
  onDone,
}: {
  initial: Employee | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [contact, setContact] = useState(initial?.contact ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      await api.saveEmployee({
        id: initial?.id ?? null,
        name: name.trim(),
        role,
        contact,
        notes,
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError("Informe o nome do trabalhador.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Nome do trabalhador">
        <TextInput {...FIELDS.saveEmployee.name} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Nome de quem ajuda na horta" />
      </Field>
      <Field label="Função" hint="Opcional: o que ele costuma fazer.">
        <TextInput {...FIELDS.saveEmployee.role} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Ajudante, aplicador, colheita…" />
      </Field>
      <Field label="Contato" hint="Opcional: telefone/WhatsApp.">
        <TextInput {...FIELDS.saveEmployee.contact} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="(00) 00000-0000" />
      </Field>
      <Field label="Observações">
        <TextArea {...FIELDS.saveEmployee.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar trabalhador" : "Adicionar trabalhador"} />
    </form>
  );
}

// ---------- seletor de executor (quem vai executar) ----------

export function ResponsibleField({
  catalog,
  value,
  onChange,
}: {
  catalog: Catalog;
  value: string;
  onChange: (v: string) => void;
}) {
  const invalidate = useInvalidate();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const employees = catalog.employees.filter((e) => e.active === 1);
  // Executor é obrigatório: vazio (registro antigo) cai no padrão, o dono.
  const current = value.trim() ? value : OWNER_NAME;
  // Mantém o nome atual selecionável mesmo se o cadastro foi desativado.
  const extra =
    current !== OWNER_NAME && !employees.some((e) => e.name === current) ? [current] : [];

  async function handleCreate() {
    if (!newName.trim()) {
      setCreateError("Informe o nome do trabalhador.");
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      await api.saveEmployee({ id: null, name: newName.trim(), role: "", contact: "", notes: "", active: true });
      invalidate();
      onChange(newName.trim());
      setNewName("");
      setShowCreate(false);
    } catch (e) {
      setCreateError(errMsg(e));
    } finally {
      setCreating(false);
    }
  }

  return (
    <Field label="Quem vai executar" hint="Toda tarefa rotineira e tarefa única precisa de um executor definido. O padrão é você (o dono); escolha um trabalhador cadastrado quando for ele quem vai fazer.">
      <Select aria-label="Quem vai executar" value={current} onChange={(e) => onChange(e.target.value)}>
        <option value={OWNER_NAME}>Você (dono) — padrão</option>
        {employees.map((e) => (
          <option key={e.id} value={e.name}>
            {e.name}
            {e.role ? ` — ${e.role}` : ""}
          </option>
        ))}
        {extra.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </Select>
      {employees.length === 0 ? (
        <span className="mt-1.5 block text-sm leading-snug text-[var(--dim)]">
          Nenhum trabalhador cadastrado ainda — sem problema: o executor fica sendo você. Se outra pessoa for fazer, cadastre o trabalhador aqui mesmo.
        </span>
      ) : null}
      {showCreate ? (
        <span className="mt-2 block space-y-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]/50 p-3">
          <TextInput
            aria-label="Cadastrar novo trabalhador"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome de quem ajuda na horta"
            autoFocus
          />
          {createError ? (
            <span role="alert" className="block text-sm text-[var(--danger)]">
              {createError}
            </span>
          ) : null}
          <span className="flex gap-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="min-h-11 flex-1 rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
            >
              {creating ? "Cadastrando…" : "Cadastrar e selecionar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setCreateError("");
              }}
              className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              Cancelar
            </button>
          </span>
          <span className="block text-xs leading-snug text-[var(--dim)]">
            Você pode completar função e contato depois em Cadastros.
          </span>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="mt-1.5 inline-flex min-h-9 items-center text-sm font-semibold text-[var(--accent)] underline decoration-dotted underline-offset-4"
        >
          + Cadastrar novo trabalhador
        </button>
      )}
    </Field>
  );
}

// ---------- campos comuns de alvo (local de produção/ciclo/insumo) ----------

export function TargetFields({
  catalog,
  values,
  onChange,
}: {
  catalog: Catalog;
  values: {
    operationTypeId: number | null;
    productionPlaceId: number | null;
    cycleId: number | null;
    inputId: number | null;
  };
  onChange: (patch: Partial<typeof values>) => void;
}) {
  const invalidate = useInvalidate();
  const cycles = catalog.cycles.filter(
    (c) => c.status === "ativo" && (values.productionPlaceId == null || c.productionPlaceId == null || c.productionPlaceId === values.productionPlaceId),
  );
  return (
    <div className="space-y-3">
      <FkSelect
        label="Tipo de operação"
        value={values.operationTypeId}
        onChange={(v) => onChange({ operationTypeId: v })}
        options={catalog.operationTypes.filter((o) => o.active === 1).map((o) => ({ id: o.id, label: o.name }))}
        emptyLabel="Sem tipo definido"
        emptyHint="Nenhum tipo de operação cadastrado ainda. Os 5 modelos prontos (defensivo, foliar, sanitização, irrigação e colheita) já nascem cadastrados; se não aparecer nenhum, cadastre um aqui mesmo."
        createLabel="Criar novo tipo de operação"
        createPlaceholder="Ex.: Aplicação de defensivo, irrigação…"
        onCreateNew={async (name) => {
          const res = await api.saveOperationType({ id: null, name, category: "manejo", description: "", defaultCarenciaDias: 0, active: true });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
      <FkSelect
        label="Local de produção"
        value={values.productionPlaceId}
        onChange={(v) => onChange({ productionPlaceId: v })}
        options={catalog.productionPlaces.filter((pp) => pp.active === 1).map((pp) => ({ id: pp.id, label: pp.name }))}
        emptyLabel="Sem local de produção definido"
        emptyHint="Nenhum local de produção cadastrado ainda. Cadastre um local aqui mesmo para poder selecionar — ele já vem selecionado nas próximas vezes."
        createLabel="Cadastrar novo local de produção"
        createPlaceholder="Ex.: Minha horta…"
        onCreateNew={async (name) => {
          const res = await api.saveProductionPlace({ id: null, name, kind: "Canteiro", place: "", city: "", state: "", notes: "", active: true });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
      <FkSelect
        label="Ciclo/lote"
        value={values.cycleId}
        onChange={(v) => onChange({ cycleId: v })}
        options={cycles.map((c) => ({ id: c.id, label: c.label }))}
        emptyLabel="Sem ciclo definido"
        emptyHint="Nenhum ciclo/lote cadastrado ainda para este local. Você pode deixar sem ciclo ou cadastrar um novo aqui mesmo."
        createLabel="Cadastrar novo ciclo/lote"
        createPlaceholder="Ex.: Alface — canteiro 3 — dezembro"
        onCreateNew={async (name) => {
          const res = await api.saveCycle({ id: null, label: name, productionPlaceId: values.productionPlaceId, cropId: null, plantedOn: "", expectedHarvestOn: "", status: "ativo", notes: "" });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
      <FkSelect
        label="Insumo/defensivo"
        value={values.inputId}
        onChange={(v) => onChange({ inputId: v })}
        options={catalog.inputs.filter((i) => i.active === 1).map((i) => ({ id: i.id, label: i.name }))}
        emptyLabel="Sem insumo"
        emptyHint="Nenhum insumo cadastrado ainda. Você pode deixar sem insumo ou cadastrar um novo aqui mesmo."
        createLabel="Cadastrar novo insumo"
        createPlaceholder="Nome do insumo/defensivo"
        onCreateNew={async (name) => {
          const res = await api.saveInput({ id: null, name, kind: "outro", unit: "L", stock: 0, lowStockThreshold: 0, carenciaDias: 0, notes: "", active: true });
          invalidate();
          return { id: res.id, label: name };
        }}
      />
    </div>
  );
}

// ---------- tarefa rotineira ----------

export function ScheduleForm({
  catalog,
  initial,
  onDone,
}: {
  catalog: Catalog;
  initial: Schedule | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [responsible, setResponsible] = useState(initial?.responsible || OWNER_NAME);
  // Padrões sensatos numa tarefa rotineira nova: local de produção = primeiro
  // ativo cadastrado (o único, quando só há um); ciclo e insumo = o único
  // ativo, quando só há um. Edição mantém o que já estava salvo.
  const activePlacesSched = catalog.productionPlaces.filter((pp) => pp.active === 1);
  const activeCyclesSched = catalog.cycles.filter((c) => c.status === "ativo");
  const activeInputsSched = catalog.inputs.filter((i) => i.active === 1);
  const [target, setTarget] = useState({
    operationTypeId: initial?.operationTypeId ?? null,
    productionPlaceId: initial?.productionPlaceId ?? (initial ? null : (activePlacesSched[0]?.id ?? null)),
    cycleId: initial?.cycleId ?? (initial ? null : activeCyclesSched.length === 1 ? (activeCyclesSched[0]?.id ?? null) : null),
    inputId: initial?.inputId ?? (initial ? null : activeInputsSched.length === 1 ? (activeInputsSched[0]?.id ?? null) : null),
  });
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO());
  const [untilDate, setUntilDate] = useState(initial?.untilDate ?? "");
  const [timeStart, setTimeStart] = useState(initial?.timeStart ?? "");
  const [timeEnd, setTimeEnd] = useState(initial?.timeEnd ?? "");
  const [recurrence, setRecurrence] = useState(initial?.recurrence ?? "unica");
  const [intervalCount, setIntervalCount] = useState(String(initial?.intervalCount ?? 1));
  const [weekdays, setWeekdays] = useState<number[]>(
    initial?.weekdays ? initial.weekdays.split(",").map(Number).filter((n) => Number.isInteger(n)) : [],
  );
  const [dose, setDose] = useState(initial?.dose ?? "");
  const [volume, setVolume] = useState(initial?.volume ?? "");
  const [quantity, setQuantity] = useState(initial?.quantity != null ? String(initial.quantity) : "");
  const [carencia, setCarencia] = useState(initial?.carenciaDias != null ? String(initial.carenciaDias) : "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const save = useMutation({
    mutationFn: async () =>
      await api.saveSchedule({
        id: initial?.id ?? null,
        title: title.trim(),
        ...target,
        responsible,
        startDate,
        timeStart,
        timeEnd,
        recurrence: recurrence as "unica" | "diaria" | "semanal" | "mensal",
        intervalCount: Math.max(1, Math.trunc(Number(intervalCount) || 1)),
        weekdays: weekdays.slice().sort((a, b) => a - b).join(","),
        untilDate,
        dose,
        volume,
        quantity: quantity.trim() === "" ? null : Math.max(0, Number(quantity.replace(",", ".")) || 0),
        carenciaDias: carencia.trim() === "" ? null : Math.max(0, Math.trunc(Number(carencia) || 0)),
        notes,
        active: initial ? initial.active === 1 : true,
      }),
    onSuccess: (res) => {
      invalidate();
      if (!initial) {
        setNotice(`Tarefa rotineira criada: ${res.generated} tarefa(s) gerada(s) na agenda.`);
        setTimeout(onDone, 900);
      } else {
        onDone();
      }
    },
    onError: (e) => setError(errMsg(e)),
  });

  const selectedInput = catalog.inputs.find((i) => i.id === target.inputId) ?? null;
  const qtyNum = quantity.trim() === "" ? null : Number(quantity.replace(",", "."));
  const shortage =
    selectedInput && qtyNum != null && !Number.isNaN(qtyNum) && qtyNum > selectedInput.stock
      ? { needed: qtyNum, available: selectedInput.stock }
      : null;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) {
          setError("Informe o título da tarefa rotineira.");
          return;
        }
        if (!startDate) {
          setError("Informe a data inicial.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Título">
        <TextInput {...FIELDS.saveSchedule.title} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="Aplicação de defensivo — canteiro 3" />
      </Field>
      <TargetFields catalog={catalog} values={target} onChange={(patch) => setTarget((t) => ({ ...t, ...patch }))} />
      <ResponsibleField catalog={catalog} value={responsible} onChange={setResponsible} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data inicial">
          <TextInput type="date" aria-label="Data inicial" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label="Repetição">
          <Select aria-label="Repetição" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
            {Object.entries(RECURRENCE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {recurrence !== "unica" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="A cada (intervalo)" hint={recurrence === "diaria" ? "dias" : recurrence === "semanal" ? "semanas" : "meses"}>
            <TextInput {...FIELDS.saveSchedule.intervalCount} type="number" inputMode="numeric" value={intervalCount} onChange={(e) => setIntervalCount(e.target.value)} />
          </Field>
          <Field label="Repetir até">
            <TextInput type="date" aria-label="Repetir até" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
          </Field>
        </div>
      ) : null}
      {recurrence === "semanal" ? (
        <Field label="Dias da semana" hint="Nenhum marcado = mesmo dia da data inicial.">
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((label, idx) => {
              const on = weekdays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Dia da semana: ${label}`}
                  onClick={() => setWeekdays((w) => (on ? w.filter((x) => x !== idx) : [...w, idx]))}
                  className={`min-h-10 rounded-full border px-3 text-sm ${
                    on
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border-[var(--border)] text-[var(--text)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Field>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Horário de início">
          <TextInput type="time" aria-label="Horário de início" value={timeStart} onChange={(e) => setTimeStart(e.target.value)} />
        </Field>
        <Field label="Horário de fim">
          <TextInput type="time" aria-label="Horário de fim" value={timeEnd} onChange={(e) => setTimeEnd(e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dose">
          <TextInput {...FIELDS.saveSchedule.dose} value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Ex.: 5 mL/L" />
        </Field>
        <Field label="Volume de calda">
          <TextInput {...FIELDS.saveSchedule.volume} value={volume} onChange={(e) => setVolume(e.target.value)} placeholder="Ex.: 20 L" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Quantidade do insumo${selectedInput ? ` (${selectedInput.unit})` : ""}`} hint="Baixa o estoque ao executar.">
          <TextInput type="number" inputMode="decimal" aria-label="Quantidade do insumo" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>
        <Field label="Carência (dias)" hint="Em branco = usa a do insumo/operação.">
          <TextInput type="number" inputMode="numeric" aria-label="Carência em dias" value={carencia} onChange={(e) => setCarencia(e.target.value)} />
        </Field>
      </div>
      {shortage && selectedInput ? (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius)] bg-[var(--warn-bg)] px-3 py-2.5 text-sm font-medium text-[var(--warn)]">
          Estoque insuficiente: {selectedInput.name} tem {shortage.available} {selectedInput.unit} em estoque e esta tarefa rotineira usa {shortage.needed} {selectedInput.unit} por vez. Ao executar, o sistema vai pedir sua confirmação antes de baixar.
        </p>
      ) : null}
      <Field label="Observações">
        <TextArea {...FIELDS.saveSchedule.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {notice ? (
        <p role="status" className="rounded-[var(--radius)] bg-[var(--ok-bg)] px-3 py-2 text-sm text-[var(--ok)]">
          {notice}
        </p>
      ) : null}
      <FormError message={error} />
      <SaveRow pending={save.isPending} onCancel={onDone} submitLabel={initial ? "Salvar tarefa rotineira" : "Criar tarefa rotineira"} />
    </form>
  );
}

// ---------- tarefa única / edição ----------

export function TaskForm({
  catalog,
  initial,
  defaultDate,
  onDone,
}: {
  catalog: Catalog;
  initial: Task | null;
  defaultDate: string;
  onDone: () => void;
}) {
  const invalidate = useInvalidate();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [responsible, setResponsible] = useState(initial?.responsible || OWNER_NAME);
  // Mesmos padrões da tarefa rotineira nova (ver ScheduleForm).
  const activePlacesTask = catalog.productionPlaces.filter((pp) => pp.active === 1);
  const activeCyclesTask = catalog.cycles.filter((c) => c.status === "ativo");
  const activeInputsTask = catalog.inputs.filter((i) => i.active === 1);
  const [target, setTarget] = useState({
    operationTypeId: initial?.operationTypeId ?? null,
    productionPlaceId: initial?.productionPlaceId ?? (initial ? null : (activePlacesTask[0]?.id ?? null)),
    cycleId: initial?.cycleId ?? (initial ? null : activeCyclesTask.length === 1 ? (activeCyclesTask[0]?.id ?? null) : null),
    inputId: initial?.inputId ?? (initial ? null : activeInputsTask.length === 1 ? (activeInputsTask[0]?.id ?? null) : null),
  });
  const [date, setDate] = useState(initial?.date ?? defaultDate);
  const [timeStart, setTimeStart] = useState(initial?.timeStart ?? "");
  const [timeEnd, setTimeEnd] = useState(initial?.timeEnd ?? "");
  const [dose, setDose] = useState(initial?.dose ?? "");
  const [volume, setVolume] = useState(initial?.volume ?? "");
  const [quantity, setQuantity] = useState(initial?.quantity != null ? String(initial.quantity) : "");
  const [carencia, setCarencia] = useState(initial?.carenciaDias != null ? String(initial.carenciaDias) : "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Transformar em tarefa rotineira: só faz sentido numa tarefa que ainda
  // não faz parte de uma rotina e que ainda não foi executada.
  const alreadyRoutine = initial?.scheduleId != null;
  const canConvert =
    !alreadyRoutine &&
    (!initial || initial.status === "pendente" || initial.status === "ciente");
  const [makeRoutine, setMakeRoutine] = useState(false);
  const [recurrence, setRecurrence] = useState("semanal");
  const [intervalCount, setIntervalCount] = useState("1");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [untilDate, setUntilDate] = useState("");

  const save = useMutation({
    mutationFn: async (): Promise<{ generated?: number }> => {
      const quantityValue =
        quantity.trim() === "" ? null : Math.max(0, Number(quantity.replace(",", ".")) || 0);
      const carenciaValue =
        carencia.trim() === "" ? null : Math.max(0, Math.trunc(Number(carencia) || 0));
      if (makeRoutine && canConvert) {
        // Vira tarefa rotineira: cria a rotina a partir desta tarefa e o
        // sistema gera as próximas ocorrências automaticamente.
        const res = await api.saveSchedule({
          id: null,
          title: title.trim(),
          ...target,
          responsible,
          startDate: date,
          timeStart,
          timeEnd,
          recurrence: recurrence as "diaria" | "semanal" | "mensal",
          intervalCount: Math.max(1, Math.trunc(Number(intervalCount) || 1)),
          weekdays: weekdays.slice().sort((a, b) => a - b).join(","),
          untilDate,
          dose,
          volume,
          quantity: quantityValue,
          carenciaDias: carenciaValue,
          notes,
          active: true,
        });
        if (initial) {
          // A tarefa única original sai: a rotina já gerou a ocorrência
          // dela (na mesma data) e as próximas.
          await api.deleteTask({ id: initial.id });
        }
        return { generated: res.generated };
      }
      await api.saveTask({
        id: initial?.id ?? null,
        title: title.trim(),
        ...target,
        responsible,
        date,
        timeStart,
        timeEnd,
        dose,
        volume,
        quantity: quantityValue,
        carenciaDias: carenciaValue,
        notes,
      });
      return {};
    },
    onSuccess: (res) => {
      invalidate();
      if (makeRoutine && canConvert) {
        setNotice(
          `Tarefa rotineira criada: ${res.generated ?? 0} ocorrência(s) gerada(s) na agenda.`,
        );
        setTimeout(onDone, 900);
      } else {
        onDone();
      }
    },
    onError: (e) => setError(errMsg(e)),
  });

  const selectedInput = catalog.inputs.find((i) => i.id === target.inputId) ?? null;
  const qtyNum = quantity.trim() === "" ? null : Number(quantity.replace(",", "."));
  const shortage =
    selectedInput && qtyNum != null && !Number.isNaN(qtyNum) && qtyNum > selectedInput.stock
      ? { needed: qtyNum, available: selectedInput.stock }
      : null;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) {
          setError("Informe o título da tarefa única.");
          return;
        }
        if (!date) {
          setError("Informe a data da tarefa única.");
          return;
        }
        save.mutate();
      }}
    >
      <Field label="Título">
        <TextInput {...FIELDS.saveTask.title} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Field>
      <TargetFields catalog={catalog} values={target} onChange={(patch) => setTarget((t) => ({ ...t, ...patch }))} />
      <ResponsibleField catalog={catalog} value={responsible} onChange={setResponsible} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <Field label="Data">
            <TextInput type="date" aria-label="Data da tarefa" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Início">
          <TextInput type="time" aria-label="Horário de início" value={timeStart} onChange={(e) => setTimeStart(e.target.value)} />
        </Field>
        <Field label="Fim">
          <TextInput type="time" aria-label="Horário de fim" value={timeEnd} onChange={(e) => setTimeEnd(e.target.value)} />
        </Field>
      </div>
      {alreadyRoutine ? (
        <p className="rounded-[var(--radius)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-snug text-[var(--dim)]">
          Esta tarefa já faz parte de uma tarefa rotineira. Para mudar a repetição, edite a tarefa rotineira em Cadastros → Tarefas rotineiras.
        </p>
      ) : canConvert ? (
        <div className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]/50 p-3">
          <label className="flex min-h-11 cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={makeRoutine}
              onChange={(e) => setMakeRoutine(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              <span className="block font-semibold">Transformar em tarefa rotineira</span>
              <span className="block text-sm leading-snug text-[var(--dim)]">
                Repetir esta tarefa: ao salvar, ela passa a se repetir e as próximas ocorrências são geradas automaticamente na agenda. Sem marcar, continua sendo uma tarefa única, de uma vez só.
              </span>
            </span>
          </label>
          {makeRoutine ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Repetição">
                  <Select aria-label="Repetição da tarefa rotineira" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
                    {Object.entries(RECURRENCE_LABEL)
                      .filter(([value]) => value !== "unica")
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="A cada (intervalo)" hint={recurrence === "diaria" ? "dias" : recurrence === "semanal" ? "semanas" : "meses"}>
                  <TextInput {...FIELDS.saveSchedule.intervalCount} type="number" inputMode="numeric" value={intervalCount} onChange={(e) => setIntervalCount(e.target.value)} />
                </Field>
              </div>
              {recurrence === "semanal" ? (
                <Field label="Dias da semana" hint="Nenhum marcado = mesmo dia da data informada acima.">
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((label, idx) => {
                      const on = weekdays.includes(idx);
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={on}
                          aria-label={`Dia da semana: ${label}`}
                          onClick={() => setWeekdays((w) => (on ? w.filter((x) => x !== idx) : [...w, idx]))}
                          className={`min-h-10 rounded-full border px-3 text-sm ${
                            on
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </Field>
              ) : null}
              <Field label="Repetir até" hint="Pode deixar vazio: a rotina continua gerando ocorrências.">
                <TextInput type="date" aria-label="Repetir até" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
              </Field>
              <p className="text-sm leading-snug text-[var(--dim)]">
                O horário da repetição é o de início e fim informados acima, e a primeira ocorrência é na data informada acima.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dose">
          <TextInput {...FIELDS.saveTask.dose} value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Ex.: 5 mL/L" />
        </Field>
        <Field label="Volume de calda">
          <TextInput {...FIELDS.saveTask.volume} value={volume} onChange={(e) => setVolume(e.target.value)} placeholder="Ex.: 20 L" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Quantidade do insumo${selectedInput ? ` (${selectedInput.unit})` : ""}`}>
          <TextInput type="number" inputMode="decimal" aria-label="Quantidade do insumo" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>
        <Field label="Carência (dias)">
          <TextInput type="number" inputMode="numeric" aria-label="Carência em dias" value={carencia} onChange={(e) => setCarencia(e.target.value)} />
        </Field>
      </div>
      {shortage && selectedInput ? (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius)] bg-[var(--warn-bg)] px-3 py-2.5 text-sm font-medium text-[var(--warn)]">
          Estoque insuficiente: {selectedInput.name} tem {shortage.available} {selectedInput.unit} em estoque e esta tarefa única usa {shortage.needed} {selectedInput.unit}. Ao executar, o sistema vai pedir sua confirmação antes de baixar.
        </p>
      ) : null}
      <Field label="Observações">
        <TextArea {...FIELDS.saveTask.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {notice ? (
        <p role="status" className="rounded-[var(--radius)] bg-[var(--ok-bg)] px-3 py-2 text-sm text-[var(--ok)]">
          {notice}
        </p>
      ) : null}
      <FormError message={error} />
      <SaveRow
        pending={save.isPending}
        onCancel={onDone}
        submitLabel={
          makeRoutine && canConvert
            ? "Criar tarefa rotineira"
            : initial
              ? "Salvar tarefa única"
              : "Adicionar tarefa única"
        }
      />
    </form>
  );
}
