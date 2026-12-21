<script setup lang="ts">
// 20261220-chenweihua：新建巡检计划弹框（名称 / 资产范围 JSON / 周期 / 下次到期 / 执行人）。
// 依赖：@/types/api/asset、useMessage。被依赖：MaintInspectPlanPanel.vue。
// 约束：assetIds 必须为 JSON 数组，后台按资产逐条生成点检任务；只发入参不改本地数据。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { InspectionPlanSaveDTO } from '@/types/api/asset';

interface PlanForm {
  name: string;
  assetIds: string;
  cycleValue: number;
  cycleUnit: string;
  nextDue: string;
  assigneeName: string;
  remark: string;
}

interface PlanCreatePayload extends InspectionPlanSaveDTO {
  assetIds: string;
  cycleValue: number;
  cycleUnit: string;
  nextDue?: string;
  remark?: string;
}

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: PlanCreatePayload): void;
}>();

const modalStyle = { width: '620px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const defaults = (): PlanForm => ({
  name: '',
  assetIds: '',
  cycleValue: 1,
  cycleUnit: 'DAY',
  nextDue: '',
  assigneeName: '',
  remark: ''
});
const form = reactive<PlanForm>(defaults());

watch(
  () => props.show,
  v => {
    if (v) Object.assign(form, defaults());
  }
);

const cycleUnitOptions = [
  { label: '天', value: 'DAY' },
  { label: '周', value: 'WEEK' },
  { label: '月', value: 'MONTH' }
];
const CYCLE_LABEL: Record<string, string> = { DAY: '天', WEEK: '周', MONTH: '月' };

function validate(): string | null {
  if (!form.name.trim()) return '计划名称为必填项';
  if (!/^\[[\d,\s]*\]$/.test(form.assetIds.trim()) || !/\d/.test(form.assetIds)) {
    return '资产范围需为 JSON 数组字符串，如 [1,2]，用于生成点检任务';
  }
  if (!form.cycleValue || form.cycleValue <= 0) return '点检周期必须为正数';
  if (form.nextDue.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(form.nextDue.trim())) {
    return '下次到期日期格式应为 YYYY-MM-DD';
  }
  return null;
}

function submit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const assetIds = form.assetIds.trim();
  const cycle = `${form.cycleValue} ${CYCLE_LABEL[form.cycleUnit] ?? form.cycleUnit}`;
  emit('save', {
    name: form.name.trim(),
    scopeText: assetIds,
    items: '[]',
    cycle,
    assigneeName: form.assigneeName.trim() || undefined,
    assetIds,
    cycleValue: form.cycleValue,
    cycleUnit: form.cycleUnit,
    nextDue: form.nextDue.trim() || undefined,
    remark: form.remark.trim() || undefined
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新建巡检计划" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="92" size="small">
      <NFormItem label="计划名称">
        <NInput v-model:value="form.name" placeholder="如：车间设备日常点检" />
      </NFormItem>
      <NFormItem label="资产 ID 列表">
        <NInput v-model:value="form.assetIds" placeholder="JSON 数组如 [1,2]，按资产生成点检任务" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="周期值" class="form-col">
          <NInputNumber v-model:value="form.cycleValue" :min="1" />
        </NFormItem>
        <NFormItem label="周期单位" class="form-col">
          <NSelect v-model:value="form.cycleUnit" :options="cycleUnitOptions" />
        </NFormItem>
      </div>
      <NFormItem label="下次到期">
        <NInput v-model:value="form.nextDue" placeholder="可选，YYYY-MM-DD" />
      </NFormItem>
      <NFormItem label="执行人"><NInput v-model:value="form.assigneeName" /></NFormItem>
      <NFormItem label="备注"><NInput v-model:value="form.remark" type="textarea" :rows="2" /></NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">创建计划</NButton>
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
