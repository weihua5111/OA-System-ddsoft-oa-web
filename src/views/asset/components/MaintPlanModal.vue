<script setup lang="ts">
// M2：新建/编辑维保计划弹框（触发类型 / 间隔 / 依据 / 范围 / SOP / 提前天数 / 启停）。
// 依赖：@/types/api/asset、useMessage。被依赖：maintenance.vue。
// 约束：前端先校验必填与 JSON 范围格式；只发 DTO 与状态，不由弹框决定后台/演示分支。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { MaintPlanSaveDTO } from '@/types/api/asset';

interface PlanFormSeed {
  id: string;
  name: string;
  triggerType: string;
  intervalValue?: number;
  intervalUnit?: string;
  basis?: string;
  scopeText?: string;
  assetIds?: string;
  leadDays?: number;
  assigneeName?: string;
  sopCode?: string;
  sopVersion?: string;
  remark?: string;
  status?: '启用' | '停用';
}

interface PlanForm {
  name: string;
  triggerType: string;
  intervalValue: number;
  intervalUnit: string;
  basis: string;
  scopeText: string;
  assetIds: string;
  leadDays: number;
  assigneeName: string;
  sopCode: string;
  sopVersion: string;
  remark: string;
  status: '启用' | '停用';
}

const props = defineProps<{ show: boolean; record?: PlanFormSeed | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: MaintPlanSaveDTO, meta: { id?: string; status?: '启用' | '停用' }): void;
}>();

const modalStyle = { width: '680px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const modalTitle = computed(() => (props.record ? '编辑维保计划' : '新建维保计划'));

const defaults = (): PlanForm => ({
  name: '',
  triggerType: 'CALENDAR',
  intervalValue: 30,
  intervalUnit: 'DAY',
  basis: 'REGULATION',
  scopeText: '',
  assetIds: '',
  leadDays: 3,
  assigneeName: '',
  sopCode: '',
  sopVersion: '1.0',
  remark: '',
  status: '启用'
});

const form = reactive<PlanForm>(defaults());

watch(
  () => props.show,
  v => {
    if (!v) return;
    const seed = props.record;
    Object.assign(form, defaults());
    if (seed) {
      Object.assign(form, {
        name: seed.name,
        triggerType: seed.triggerType,
        intervalValue: seed.intervalValue ?? 30,
        intervalUnit: seed.intervalUnit ?? 'DAY',
        basis: seed.basis ?? 'REGULATION',
        scopeText: seed.scopeText ?? '',
        assetIds: seed.assetIds ?? '',
        leadDays: seed.leadDays ?? 3,
        assigneeName: seed.assigneeName ?? '',
        sopCode: seed.sopCode ?? '',
        sopVersion: seed.sopVersion ?? '',
        remark: seed.remark ?? '',
        status: seed.status ?? '启用'
      });
    }
  },
  { immediate: true }
);

const triggerTypeOptions = [
  { label: '时间型（CALENDAR）', value: 'CALENDAR' },
  { label: '计量型（METER）', value: 'METER' },
  { label: '条件型（CONDITION）', value: 'CONDITION' },
  { label: '组合型（COMBO）', value: 'COMBO' }
];
const intervalUnitOptions = [
  { label: '天', value: 'DAY' },
  { label: '周', value: 'WEEK' },
  { label: '月', value: 'MONTH' },
  { label: '小时', value: 'HOUR' },
  { label: '公里', value: 'KM' }
];
const basisOptions = [
  { label: '法规要求', value: 'REGULATION' },
  { label: '厂家手册', value: 'MANUAL' },
  { label: '状态分析', value: 'ANALYSIS' },
  { label: '历史故障', value: 'HISTORY' }
];
const statusOptions = [
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' }
];

function validate(): string | null {
  if (!form.name.trim() || !form.scopeText.trim() || !form.sopCode.trim()) {
    return '计划名称、范围与 SOP 编码为必填项';
  }
  if (form.triggerType === 'CALENDAR' && (!form.intervalValue || !form.intervalUnit)) {
    return '时间型计划必须填写间隔值与单位';
  }
  if (form.assetIds && !/^\[[\d,\s]*\]$/.test(form.assetIds)) {
    return '资产范围需为 JSON 数组字符串，如 [1,2]';
  }
  return null;
}

function submit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  // 依据与数字分开存，避免把「法规」这类非数值信息塞进 intervalValue
  const payload: MaintPlanSaveDTO = {
    name: form.name.trim(),
    triggerType: form.triggerType,
    intervalValue: form.intervalValue || undefined,
    intervalUnit: form.intervalUnit,
    basis: form.basis,
    scopeText: form.scopeText.trim(),
    assetIds: form.assetIds || undefined,
    leadDays: form.leadDays,
    assigneeName: form.assigneeName.trim() || undefined,
    sopCode: form.sopCode.trim(),
    sopVersion: form.sopVersion.trim() || undefined,
    remark: form.remark.trim() || undefined
  };
  const meta: { id?: string; status?: '启用' | '停用' } = {};
  if (props.record) {
    meta.id = props.record.id;
    if (form.status !== (props.record.status ?? '启用')) meta.status = form.status;
  }
  emit('save', payload, meta);
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" :title="modalTitle" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="92" size="small">
      <NFormItem label="计划名称">
        <NInput v-model:value="form.name" placeholder="如：贴片机季度保养" />
      </NFormItem>
      <NFormItem label="触发类型"><NSelect v-model:value="form.triggerType" :options="triggerTypeOptions" /></NFormItem>
      <div class="form-row">
        <NFormItem label="间隔值" class="form-col">
          <NInputNumber v-model:value="form.intervalValue" :min="1" />
        </NFormItem>
        <NFormItem label="单位" class="form-col">
          <NSelect v-model:value="form.intervalUnit" :options="intervalUnitOptions" />
        </NFormItem>
      </div>
      <NFormItem label="依据"><NSelect v-model:value="form.basis" :options="basisOptions" /></NFormItem>
      <NFormItem label="范围">
        <NInput v-model:value="form.scopeText" placeholder="如：SMT 车间全部贴片机" />
      </NFormItem>
      <NFormItem label="资产 ID 列表">
        <NInput v-model:value="form.assetIds" placeholder="可选，JSON 数组如 [1,2]" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="提前天数" class="form-col">
          <NInputNumber v-model:value="form.leadDays" :min="0" />
        </NFormItem>
        <NFormItem label="执行人" class="form-col"><NInput v-model:value="form.assigneeName" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="SOP 编码" class="form-col">
          <NInput v-model:value="form.sopCode" placeholder="如：SOP-PM-SMT-01" />
        </NFormItem>
        <NFormItem label="SOP 版本" class="form-col"><NInput v-model:value="form.sopVersion" /></NFormItem>
      </div>
      <NFormItem v-if="record" label="状态">
        <NSelect v-model:value="form.status" :options="statusOptions" />
      </NFormItem>
      <NFormItem label="备注"><NInput v-model:value="form.remark" type="textarea" :rows="2" /></NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">{{ record ? '保存' : '创建计划' }}</NButton>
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
