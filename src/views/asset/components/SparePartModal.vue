<script setup lang="ts">
// 20261220-chenweihua：备件档案新增/编辑弹框；后台态调 addSparePart/updateSparePart，演示态写 db。
// 依赖：@/service/api/asset、demo/index、demo/source。被依赖：spare.vue。
// 约束：编码/名称必填且编码唯一；编辑时编码只读，后台编辑携带 revision 走乐观锁。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addSparePart, updateSparePart } from '@/service/api/asset';
import type { SparePartSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { SparePart } from '../demo/types';

const props = defineProps<{
  show: boolean;
  mode: 'add' | 'edit';
  record?: SparePart | null;
  parts?: SparePart[];
  revision?: number;
}>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'SparePartModal' });

const message = useMessage();
const modalStyle = { width: '680px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const CATEGORY_OPTIONS = ['机械', '电气', 'IT', '耗材'];
const ABC_OPTIONS = ['A', 'B', 'C'];

const form = reactive({
  id: '',
  partCode: '',
  partName: '',
  spec: '',
  unit: '',
  category: '机械',
  abc: 'C' as SparePart['abc'],
  critical: false,
  price: 0,
  leadTimeDays: 7,
  safetyStock: 0,
  reorderPoint: 0,
  location: ''
});

function resetForm(): void {
  Object.assign(form, {
    id: '',
    partCode: '',
    partName: '',
    spec: '',
    unit: '',
    category: '机械',
    abc: 'C' as SparePart['abc'],
    critical: false,
    price: 0,
    leadTimeDays: 7,
    safetyStock: 0,
    reorderPoint: 0,
    location: ''
  });
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    resetForm();
    if (props.mode === 'edit' && props.record) {
      Object.assign(form, {
        id: props.record.id,
        partCode: props.record.code,
        partName: props.record.name,
        spec: props.record.spec,
        unit: props.record.unit,
        category: props.record.category || '机械',
        abc: props.record.abc,
        critical: props.record.critical,
        price: props.record.price,
        leadTimeDays: props.record.leadTimeDays,
        safetyStock: props.record.safetyStock,
        reorderPoint: props.record.reorderPoint,
        location: props.record.location
      });
    }
  }
);

const categoryOptions = computed(() => {
  const list = [...CATEGORY_OPTIONS];
  if (form.category && !list.includes(form.category)) list.push(form.category);
  return list.map(v => ({ label: v, value: v }));
});

const abcOptions = ABC_OPTIONS.map(v => ({ label: `${v} 类`, value: v }));

function validate(): string | null {
  if (!form.partCode.trim() || !form.partName.trim()) return '备件编码与名称为必填项';
  const source = props.parts ?? db.spareParts;
  if (source.some(p => p.code === form.partCode.trim() && p.id !== form.id)) {
    return '备件编码已存在，编码唯一且创建后不可修改';
  }
  if (Number(form.price ?? 0) < 0) return '单价不能为负';
  if (Number(form.leadTimeDays ?? 0) < 0) return '采购提前期不能为负';
  if (Number(form.safetyStock ?? 0) < 0 || Number(form.reorderPoint ?? 0) < 0) return '安全库存与再订货点不能为负';
  return null;
}

function buildPayload(): SparePartSaveDTO {
  return {
    partCode: form.partCode.trim(),
    partName: form.partName.trim(),
    spec: form.spec.trim() || undefined,
    unit: form.unit.trim() || undefined,
    category: form.category || undefined,
    abc: form.abc,
    isCritical: form.critical ? '1' : '0',
    price: Number(form.price ?? 0),
    leadTimeDays: Number(form.leadTimeDays ?? 0),
    safetyStock: Number(form.safetyStock ?? 0),
    reorderPoint: Number(form.reorderPoint ?? 0),
    location: form.location.trim() || undefined,
    ...(props.mode === 'edit' && props.revision !== undefined ? { revision: props.revision } : {})
  };
}

async function saveBackend(payload: SparePartSaveDTO): Promise<void> {
  try {
    if (props.mode === 'edit') await updateSparePart(form.id, payload);
    else await addSparePart(payload);
    message.success(props.mode === 'edit' ? '备件档案已更新（已同步后台）' : '备件档案已新增（已同步后台）');
    showProxy.value = false;
    emit('saved');
  } catch {
    // 请求层已原样弹出后端错误，表单保持打开供修改
  }
}

function saveDemo(payload: SparePartSaveDTO): void {
  const fields = {
    name: payload.partName,
    spec: payload.spec ?? '',
    unit: payload.unit ?? '',
    category: payload.category ?? '',
    abc: form.abc,
    critical: form.critical,
    price: payload.price ?? 0,
    leadTimeDays: payload.leadTimeDays ?? 0,
    safetyStock: payload.safetyStock ?? 0,
    reorderPoint: payload.reorderPoint ?? 0,
    location: payload.location ?? ''
  };
  if (props.mode === 'edit') {
    const row = db.spareParts.find(p => p.id === form.id);
    if (row) Object.assign(row, fields);
  } else {
    db.spareParts.unshift({
      id: `SP${Date.now()}`,
      code: payload.partCode,
      ...fields,
      onHand: 0,
      reserved: 0,
      lastTxnDate: '',
      noTxnDays: 0
    });
  }
  showProxy.value = false;
  emit('saved');
  message.success(
    props.mode === 'edit' ? '备件档案已更新（演示数据仅存于当前会话）' : '备件档案已新增（演示数据仅存于当前会话）'
  );
}

async function save(): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const payload = buildPayload();
  if (isBackendMode()) {
    await saveBackend(payload);
    return;
  }
  saveDemo(payload);
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑备件档案' : '新增备件档案'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="备件编码" class="form-col">
          <NInput v-model:value="form.partCode" :disabled="mode === 'edit'" placeholder="如：SP-SMT-0140" />
        </NFormItem>
        <NFormItem label="备件名称" class="form-col">
          <NInput v-model:value="form.partName" placeholder="如：真空发生器" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="规格型号" class="form-col"><NInput v-model:value="form.spec" /></NFormItem>
        <NFormItem label="单位" class="form-col"><NInput v-model:value="form.unit" placeholder="如：个" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="分类" class="form-col">
          <NSelect v-model:value="form.category" :options="categoryOptions" />
        </NFormItem>
        <NFormItem label="ABC 分类" class="form-col">
          <NSelect v-model:value="form.abc" :options="abcOptions" />
        </NFormItem>
        <NFormItem label="关键备件" class="form-col">
          <NSwitch v-model:value="form.critical" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="单价" class="form-col">
          <NInputNumber v-model:value="form.price" :min="0" :precision="2" />
        </NFormItem>
        <NFormItem label="提前期(天)" class="form-col">
          <NInputNumber v-model:value="form.leadTimeDays" :min="0" :precision="0" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="安全库存" class="form-col">
          <NInputNumber v-model:value="form.safetyStock" :min="0" :precision="0" />
        </NFormItem>
        <NFormItem label="再订货点" class="form-col">
          <NInputNumber v-model:value="form.reorderPoint" :min="0" :precision="0" />
        </NFormItem>
      </div>
      <NFormItem label="库位"><NInput v-model:value="form.location" placeholder="如：备件库 A-01-02" /></NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}

.form-col {
  flex: 1 1 0;
  min-width: 0;
}
</style>
