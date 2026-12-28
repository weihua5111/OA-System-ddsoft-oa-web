<script setup lang="ts">
// AUDIT-TOP-TIER 3.0 L2-B：台账页内存态新增/编辑/删除宿主。
// 通过 v-model:rows 绑定页面 ref/reactive 数组并就地变更（同一代理），刷新复位；
// 可选 v-model:total 同步分页总数。不调用后端写接口、不改既有种子 ID。
import { ref } from 'vue';
import GapBCrudModal from './gapB-CrudModal.vue';
import { type GapBField, gapBGenId, gapBToast } from './gapB-kit';

const props = withDefaults(
  defineProps<{
    fields: GapBField[];
    idKey?: string;
    idPrefix?: string;
    title?: string;
    createTitle?: string;
    editTitle?: string;
    total?: number;
    createInitial?: Record<string, unknown>;
  }>(),
  {
    idKey: 'id',
    idPrefix: 'GAPB',
    title: '记录',
    createTitle: '新增记录',
    editTitle: '编辑记录',
    total: undefined,
    createInitial: () => ({})
  }
);

const emit = defineEmits<{
  (e: 'update:total', value: number): void;
  (e: 'created', row: Record<string, unknown>): void;
  (e: 'updated', row: Record<string, unknown>): void;
  (e: 'removed', row: Record<string, unknown>): void;
}>();

// 各页行类型多为 interface（无字符串索引签名），用 any[] 绑定以避免类型不兼容。
const rowsModel = defineModel<any[]>('rows', { required: true });

const show = ref(false);
const mode = ref<'create' | 'edit'>('create');
const editing = ref<Record<string, unknown> | null>(null);
const form = ref<Record<string, unknown>>({});

function openCreate(preset?: Record<string, unknown>): void {
  mode.value = 'create';
  editing.value = null;
  form.value = { ...props.createInitial, ...(preset || {}) };
  show.value = true;
}

function openEdit(row: object): void {
  const rec = row as unknown as Record<string, unknown>;
  mode.value = 'edit';
  editing.value = rec;
  form.value = { ...rec };
  show.value = true;
}

function remove(row: object): void {
  const rec = row as unknown as Record<string, unknown>;
  const key = props.idKey;
  const list = rowsModel.value;
  const idx = list.findIndex(r => r[key] === rec[key]);
  if (idx >= 0) list.splice(idx, 1);
  if (typeof props.total === 'number') emit('update:total', Math.max(0, props.total - 1));
  gapBToast(`${props.title}已删除`);
  emit('removed', rec);
}

function handleSubmit(values: Record<string, unknown>): void {
  const list = rowsModel.value;
  if (mode.value === 'edit' && editing.value) {
    Object.assign(editing.value, values);
    gapBToast(`${props.title}已更新`);
    emit('updated', editing.value);
  } else {
    const row: Record<string, unknown> = {
      [props.idKey]: gapBGenId(props.idPrefix),
      ...values
    };
    list.unshift(row);
    if (typeof props.total === 'number') emit('update:total', props.total + 1);
    gapBToast(`${props.title}已新增`);
    emit('created', row);
  }
  show.value = false;
}

defineExpose({ openCreate, openEdit, remove });
</script>

<template>
  <GapBCrudModal
    v-model:show="show"
    :title="mode === 'create' ? createTitle : editTitle"
    :fields="fields"
    :initial="form"
    :submit-text="mode === 'create' ? '确认新增' : '保存修改'"
    @submit="handleSubmit"
  />
</template>
