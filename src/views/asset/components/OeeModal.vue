<script setup lang="ts">
// F1-MFG：OEE 记录录入/编辑弹框。四条效率值由引擎计算落库，前端不提供直接录入口。
// 依赖：@/service/api/asset、demo/source。被依赖：mfg.vue。
// 约束：时间/节拍/产出必填；演示态按同一口径本地计算，除零归一为 0，上限钳制 1。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addOeeRecord, updateOeeRecord } from '@/service/api/asset';
import type { OeeRecordSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { OeeRecord } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: OeeRecord | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'OeeModal' });

const message = useMessage();
const modalStyle = { width: '620px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  id: '',
  assetId: '',
  statDate: '',
  planMinutes: 480,
  runMinutes: 420,
  idealCycleSec: 45,
  outputQty: 400,
  defectQty: 5
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      id: '',
      assetId: '',
      statDate: '',
      planMinutes: 480,
      runMinutes: 420,
      idealCycleSec: 45,
      outputQty: 400,
      defectQty: 5
    });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

// 与后端同口径：时间利用率/性能效率/质量合格率三者相乘，除零归一，避免 NaN 进入展示层。
function calc(): { availability: number; performance: number; quality: number; oee: number } {
  const availability = form.planMinutes > 0 ? Math.min(1, form.runMinutes / form.planMinutes) : 0;
  const performance =
    form.runMinutes > 0 ? Math.min(1, (form.idealCycleSec * form.outputQty) / (form.runMinutes * 60)) : 0;
  const quality = form.outputQty > 0 ? Math.min(1, (form.outputQty - form.defectQty) / form.outputQty) : 0;
  const r = (v: number) => Number(v.toFixed(4));
  const a = r(Math.max(0, availability));
  const p = r(Math.max(0, performance));
  const q = r(Math.max(0, quality));
  return { availability: a, performance: p, quality: q, oee: r(a * p * q) };
}

async function save(): Promise<void> {
  if (!form.assetId.trim() || !form.statDate) {
    message.warning('资产 ID 与统计日期为必填项');
    return;
  }
  if (
    form.planMinutes <= 0 ||
    form.runMinutes < 0 ||
    form.idealCycleSec <= 0 ||
    form.outputQty < 0 ||
    form.defectQty < 0
  ) {
    message.warning('计划分钟与理想节拍必须大于 0，其余数值不得为负');
    return;
  }
  if (form.defectQty > form.outputQty) {
    message.warning('不良数不得大于总产出');
    return;
  }
  const payload: OeeRecordSaveDTO = {
    assetId: form.assetId.trim(),
    statDate: form.statDate,
    planMinutes: form.planMinutes,
    runMinutes: form.runMinutes,
    idealCycleSec: form.idealCycleSec,
    outputQty: form.outputQty,
    defectQty: form.defectQty
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateOeeRecord(form.id, payload);
      else await addOeeRecord(payload);
      message.success(props.mode === 'edit' ? 'OEE 已重算（已同步后台）' : 'OEE 已录入（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const values = calc();
  if (props.mode === 'edit') {
    const row = db.oeeRecords.find(o => o.id === form.id);
    if (row) Object.assign(row, payload, values);
  } else {
    db.oeeRecords.unshift({
      id: `OE${Date.now()}`,
      assetId: payload.assetId,
      assetName: payload.assetId,
      ...payload,
      ...values
    });
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit'
      ? `OEE 已重算为 ${(values.oee * 100).toFixed(1)}%（演示数据仅存于当前会话）`
      : `OEE 已录入，综合效率 ${(values.oee * 100).toFixed(1)}%（演示数据仅存于当前会话）`
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑 OEE 记录' : '录入 OEE 记录'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="102" size="small">
      <div class="form-row">
        <NFormItem label="资产 ID" class="form-col"><NInput v-model:value="form.assetId" /></NFormItem>
        <NFormItem label="统计日期" class="form-col">
          <NInput v-model:value="form.statDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="计划分钟" class="form-col">
          <NInputNumber v-model:value="form.planMinutes" :min="1" />
        </NFormItem>
        <NFormItem label="运行分钟" class="form-col">
          <NInputNumber v-model:value="form.runMinutes" :min="0" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="理想节拍(秒)" class="form-col">
          <NInputNumber v-model:value="form.idealCycleSec" :min="1" />
        </NFormItem>
        <NFormItem label="总产出" class="form-col"><NInputNumber v-model:value="form.outputQty" :min="0" /></NFormItem>
      </div>
      <NFormItem label="不良数"><NInputNumber v-model:value="form.defectQty" :min="0" /></NFormItem>
      <div class="calc-hint">保存后按引擎口径计算时间利用率、性能效率、质量合格率与 OEE。</div>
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
.calc-hint {
  font-size: 12px;
  color: var(--text-3);
}
</style>
