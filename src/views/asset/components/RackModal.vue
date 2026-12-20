<script setup lang="ts">
// F1-IDC：机柜新建/编辑弹框。U 位占用数由后端累加，此处不提供 usedU 录入口。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：编号/名称/总 U 数必填；后台态失败只提示不关窗，演示态只改当前会话数据。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addRack, updateRack } from '@/service/api/asset';
import type { RackSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Rack } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Rack | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'RackModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ id: '', rackCode: '', rackName: '', locationId: '', uTotal: 42, powerLimitKw: 8, remark: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      id: '',
      rackCode: '',
      rackName: '',
      locationId: '',
      uTotal: 42,
      powerLimitKw: 8,
      remark: ''
    });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.rackCode.trim() || !form.rackName.trim()) {
    message.warning('机柜编号与名称为必填项');
    return;
  }
  if (!form.uTotal || form.uTotal < 1) {
    message.warning('总 U 数必须大于 0');
    return;
  }
  const payload: RackSaveDTO = {
    rackCode: form.rackCode.trim(),
    rackName: form.rackName.trim(),
    locationId: form.locationId.trim(),
    uTotal: form.uTotal,
    powerLimitKw: form.powerLimitKw,
    remark: form.remark.trim()
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateRack(form.id, payload);
      else await addRack(payload);
      message.success(props.mode === 'edit' ? '机柜已更新（已同步后台）' : '机柜已登记（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.racks.find(r => r.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.racks.unshift({
      id: `RK${Date.now()}`,
      rackCode: payload.rackCode,
      rackName: payload.rackName,
      locationId: payload.locationId ?? '',
      uTotal: payload.uTotal,
      powerLimitKw: payload.powerLimitKw ?? 0,
      usedU: 0,
      status: '在线',
      remark: payload.remark ?? ''
    });
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '机柜已更新（演示数据仅存于当前会话）' : '机柜已登记（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑机柜' : '新建机柜'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="机柜编号" class="form-col">
          <NInput v-model:value="form.rackCode" placeholder="如：A03" />
        </NFormItem>
        <NFormItem label="机柜名称" class="form-col"><NInput v-model:value="form.rackName" /></NFormItem>
      </div>
      <NFormItem label="位置 ID"><NInput v-model:value="form.locationId" placeholder="如：LOC-IDC-A" /></NFormItem>
      <div class="form-row">
        <NFormItem label="总 U 数" class="form-col"><NInputNumber v-model:value="form.uTotal" :min="1" /></NFormItem>
        <NFormItem label="功率上限(kW)" class="form-col">
          <NInputNumber v-model:value="form.powerLimitKw" :min="0" />
        </NFormItem>
      </div>
      <NFormItem label="备注"><NInput v-model:value="form.remark" type="textarea" :rows="2" /></NFormItem>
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
