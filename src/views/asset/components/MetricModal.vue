<script setup lang="ts">
// F1-MFG：工单工时指标录入弹框，用于可靠性 MTBF/MTTR 聚合。
// 依赖：@/service/api/asset、demo/source。被依赖：mfg.vue。
// 约束：工单号与资产 ID 必填；后台态失败只提示不关窗。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addMetric } from '@/service/api/asset';
import type { MetricSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'MetricModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  woId: '',
  assetId: '',
  responseMin: 10,
  repairMin: 60,
  downtimeMin: 70,
  hangMin: 10,
  partsChanged: 0,
  startTime: '',
  finishTime: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      woId: '',
      assetId: '',
      responseMin: 10,
      repairMin: 60,
      downtimeMin: 70,
      hangMin: 10,
      partsChanged: 0,
      startTime: '',
      finishTime: ''
    });
  }
);

async function save(): Promise<void> {
  if (!form.woId.trim() || !form.assetId.trim()) {
    message.warning('工单号与资产 ID 为必填项');
    return;
  }
  const payload: MetricSaveDTO = {
    woId: form.woId.trim(),
    assetId: form.assetId.trim(),
    responseMin: form.responseMin,
    repairMin: form.repairMin,
    downtimeMin: form.downtimeMin,
    hangMin: form.hangMin,
    partsChanged: form.partsChanged,
    startTime: form.startTime,
    finishTime: form.finishTime
  };
  if (isBackendMode()) {
    try {
      await addMetric(payload);
      message.success('工时指标已录入（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.metrics.unshift({
    id: `MT${Date.now()}`,
    ...payload,
    assetName: payload.assetId
  } as unknown as (typeof db.metrics)[number]);
  emit('saved');
  showProxy.value = false;
  message.success('工时指标已录入（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="录入工时指标" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="100" size="small">
      <div class="form-row">
        <NFormItem label="工单号" class="form-col"><NInput v-model:value="form.woId" /></NFormItem>
        <NFormItem label="资产 ID" class="form-col"><NInput v-model:value="form.assetId" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="响应(分)" class="form-col">
          <NInputNumber v-model:value="form.responseMin" :min="0" />
        </NFormItem>
        <NFormItem label="维修(分)" class="form-col">
          <NInputNumber v-model:value="form.repairMin" :min="0" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="停机(分)" class="form-col">
          <NInputNumber v-model:value="form.downtimeMin" :min="0" />
        </NFormItem>
        <NFormItem label="挂起(分)" class="form-col"><NInputNumber v-model:value="form.hangMin" :min="0" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="更换配件数" class="form-col">
          <NInputNumber v-model:value="form.partsChanged" :min="0" />
        </NFormItem>
        <NFormItem label="开始时间" class="form-col">
          <NInput v-model:value="form.startTime" placeholder="YYYY-MM-DD HH:mm" />
        </NFormItem>
      </div>
      <NFormItem label="完成时间"><NInput v-model:value="form.finishTime" placeholder="YYYY-MM-DD HH:mm" /></NFormItem>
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
