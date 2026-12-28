// 20261227-AUDIT-TOP-TIER-3.0 L2：A 批旧模块深度缺口收口公共工具（仅 A 批使用，与 B 批独立）。
// 所有写操作只作用于页面组合式 ref 内存态，刷新页面即复位，不调用后端写接口、不改既有种子 ID。
import { type Ref, computed, reactive, ref } from 'vue';
import type { SelectOption } from 'naive-ui';
import { toastError, toastOk } from '../../feedback';

export type GapAFieldType = 'text' | 'textarea' | 'number' | 'select' | 'date';

export interface GapAFieldOption extends SelectOption {
  label: string;
  value: string | number;
}

export interface GapAField {
  key: string;
  label: string;
  type?: GapAFieldType;
  required?: boolean;
  placeholder?: string;
  options?: GapAFieldOption[];
  min?: number;
  max?: number;
  span?: boolean;
  defaultValue?: string | number;
}

/** 新增演示记录 ID 统一使用 GAPA 前缀，避免与既有演示 ID 冲突。 */
export function gapAId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-GAPA-${Date.now().toString(36).toUpperCase()}${rand}`;
}

interface GapACrudOptions<T extends object> {
  /** 实体中文名，用于 toast 文案，如「检查计划」 */
  label: string;
  /** 新 ID 前缀，如 QP-PLAN */
  idPrefix: string;
  /** 行主键字段，默认 id */
  idKey?: keyof T & string;
}

/**
 * 页面内存台账 CRUD：直接对既有 ref 数组 unshift / Object.assign / splice，
 * 保留原数组引用与既有数据，刷新复位。
 */
export function useGapACrud<T extends object>(rows: Ref<T[]>, options: GapACrudOptions<T>) {
  const idKey = (options.idKey || 'id') as keyof T & string;

  function rowId(row: T): string | number | undefined {
    return row[idKey] as string | number | undefined;
  }

  function findIndex(id: string | number): number {
    return rows.value.findIndex(row => String(rowId(row)) === String(id));
  }

  function nextId(): string {
    return gapAId(options.idPrefix);
  }

  function create(item: T, message?: string): void {
    rows.value.unshift(item);
    toastOk(message || `已新增${options.label}（演示内存态·刷新复位）`);
  }

  function update(id: string | number, patch: Partial<T>, message?: string): void {
    const index = findIndex(id);
    if (index >= 0) Object.assign(rows.value[index], patch);
    toastOk(message || `已保存${options.label}修改（演示内存态·刷新复位）`);
  }

  function remove(id: string | number, message?: string): void {
    const index = findIndex(id);
    if (index >= 0) rows.value.splice(index, 1);
    toastOk(message || `已删除${options.label}（演示内存态·刷新复位）`);
  }

  return { create, update, remove, nextId };
}

export interface GapAFormOptions<T extends object> {
  /** 实体中文名，用于 toast 与提示 */
  label: string;
  /** 新 ID 前缀 */
  idPrefix: string;
  /** 行主键字段，默认 id */
  idKey?: keyof T & string;
  /** 表单字段（仅删除场景可传空数组） */
  fields?: GapAField[];
  /** 下拉选项文案 */
  optionLabel: (row: T) => string;
  /** 编辑行 → 表单模型 */
  toForm?: (row: T) => Record<string, any>;
  /** 表单值 → 新增行 */
  build?: (values: Record<string, any>) => T;
  /** 编辑提交时表单值 → patch，默认直接透传 */
  toPatch?: (values: Record<string, any>) => Partial<T>;
  createMessage?: string;
  updateMessage?: string;
  removeMessage?: string;
}

/**
 * 页面台账维护一体化：选中记录 + 新增/编辑弹窗 + 删除确认后的内存态变更。
 * 页面只需提供字段 schema 与行映射，模板挂 GapAToolbar / GapAFormModal 即可。
 */
export function useGapAForm<T extends object>(rows: Ref<T[]>, options: GapAFormOptions<T>) {
  const idKey = (options.idKey || 'id') as keyof T & string;
  const fields = options.fields || [];
  const crud = useGapACrud(rows, { label: options.label, idPrefix: options.idPrefix, idKey });
  const selectedId = ref<string | number | null>(null);
  const show = ref(false);
  const editingId = ref<string | number | null>(null);
  const model = reactive<Record<string, any>>({});

  const rowOptions = computed<GapAFieldOption[]>(() =>
    rows.value.map(row => ({
      label: options.optionLabel(row),
      value: (row[idKey as keyof T] as string | number | undefined) ?? ''
    }))
  );

  function resetModel(): void {
    for (const field of fields) {
      model[field.key] = field.defaultValue ?? (field.type === 'select' ? null : '');
    }
  }

  function openCreate(): void {
    editingId.value = null;
    resetModel();
    show.value = true;
  }

  function openEdit(): void {
    if (selectedId.value === null || selectedId.value === '') {
      toastError(`请先在下拉框选择要编辑的${options.label}`);
      return;
    }
    const row = rows.value.find(item => String(item[idKey as keyof T]) === String(selectedId.value));
    if (!row) {
      toastError('未找到选中记录，可能已被删除，请刷新后重试');
      return;
    }
    editingId.value = row[idKey as keyof T] as string | number;
    const form = options.toForm ? options.toForm(row) : {};
    for (const field of fields) {
      model[field.key] = form[field.key] ?? field.defaultValue ?? (field.type === 'select' ? null : '');
    }
    show.value = true;
  }

  function submit(values: Record<string, any>): void {
    if (editingId.value !== null) {
      const patch = options.toPatch ? options.toPatch(values) : (values as Partial<T>);
      crud.update(editingId.value, patch, options.updateMessage);
    } else if (options.build) {
      crud.create(options.build(values), options.createMessage);
    }
    show.value = false;
  }

  function removeSelected(): void {
    if (selectedId.value === null || selectedId.value === '') return;
    crud.remove(selectedId.value, options.removeMessage);
    selectedId.value = null;
  }

  return {
    selectedId,
    show,
    editingId,
    model,
    fields,
    rowOptions,
    openCreate,
    openEdit,
    submit,
    removeSelected
  };
}
