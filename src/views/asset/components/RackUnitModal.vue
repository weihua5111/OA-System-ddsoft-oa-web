<script setup lang="ts">
// F1-IDC：占用 U 位弹框。容量与重叠校验在演示态本地先做一遍，后台态由服务端事务校验。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：u_start>=1、u_start+u_count-1<=u_total、同机柜区间不重叠；释放 U 位在页面二次确认。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addRackUnit } from '@/service/api/asset';
import type { RackUnitSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Rack } from '../demo/f1-types';

const props = defineProps<{ show: boolean; racks: Rack[]; defaultRackId?: string }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'RackUnitModal' });

const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const rackOptions = computed(() => props.racks.map(r => ({ label: `${r.rackCode} · ${r.rackName}`, value: r.id })));

const form = reactive({ rackId: '', uStart: 1, uCount: 2, assetId: '', deviceName: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      rackId: props.defaultRackId ?? props.racks[0]?.id ?? '',
      uStart: 1,
      uCount: 2,
      assetId: '',
      deviceName: ''
    });
  }
);

async function save(): Promise<void> {
  if (!form.rackId || !form.assetId.trim()) {
    message.warning('机柜与资产 ID 为必填项');
    return;
  }
  if (form.uStart < 1 || form.uCount < 1) {
    message.warning('起始 U 位与占用数必须大于 0');
    return;
  }
  const rack = props.racks.find(r => r.id === form.rackId);
  if (!rack || form.uStart + form.uCount - 1 > rack.uTotal) {
    message.warning('占用区间超出机柜总 U 数');
    return;
  }
  const overlap = db.rackUnits.some(
    u =>
      u.rackId === form.rackId &&
      u.status === '已占用' &&
      form.uStart <= u.uStart + u.uCount - 1 &&
      u.uStart <= form.uStart + form.uCount - 1
  );
  if (!isBackendMode() && overlap) {
    message.warning('该 U 位区间与已有占用重叠，请重新选择');
    return;
  }
  const payload: RackUnitSaveDTO = {
    rackId: form.rackId,
    uStart: form.uStart,
    uCount: form.uCount,
    assetId: form.assetId.trim(),
    deviceName: form.deviceName.trim()
  };
  if (isBackendMode()) {
    try {
      await addRackUnit(payload);
      message.success('U 位已占用（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误（含重叠/超容量拒绝）
    }
    return;
  }
  db.rackUnits.unshift({
    id: `RU${Date.now()}`,
    rackId: payload.rackId,
    uStart: payload.uStart,
    uCount: payload.uCount,
    assetId: payload.assetId,
    deviceName: payload.deviceName ?? '',
    status: '已占用'
  });
  rack.usedU += form.uCount;
  emit('saved');
  showProxy.value = false;
  message.success('U 位已占用（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="占用 U 位" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="100" size="small">
      <NFormItem label="机柜">
        <NSelect v-model:value="form.rackId" :options="rackOptions" placeholder="选择机柜" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="起始 U 位" class="form-col"><NInputNumber v-model:value="form.uStart" :min="1" /></NFormItem>
        <NFormItem label="占用 U 数" class="form-col"><NInputNumber v-model:value="form.uCount" :min="1" /></NFormItem>
      </div>
      <NFormItem label="资产 ID"><NInput v-model:value="form.assetId" placeholder="如：SV-IDC-0007" /></NFormItem>
      <NFormItem label="设备名称"><NInput v-model:value="form.deviceName" /></NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">占用</NButton>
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
