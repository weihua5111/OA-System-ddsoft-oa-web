<script setup lang="ts">
// F1-IDC：线缆新建/编辑弹框。两端端口从台账选择，禁止自环。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：两端端口不得相同；后台态失败只提示不关窗，演示态只改当前会话数据。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addCable, updateCable } from '@/service/api/asset';
import type { CableSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Cable, Port } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Cable | null; ports: Port[] }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'CableModal' });

const message = useMessage();
const modalStyle = { width: '540px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const portOptions = computed(() => props.ports.map(p => ({ label: `${p.assetId} · ${p.portName}`, value: p.id })));

const form = reactive({ id: '', fromPortId: '', toPortId: '', cableType: '光纤', lengthM: 10 });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      id: '',
      fromPortId: props.ports[0]?.id ?? '',
      toPortId: props.ports[1]?.id ?? '',
      cableType: '光纤',
      lengthM: 10
    });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.fromPortId || !form.toPortId || form.fromPortId === form.toPortId) {
    message.warning('请选择两个不同的端口');
    return;
  }
  if (!form.cableType.trim()) {
    message.warning('线缆类型为必填项');
    return;
  }
  const payload: CableSaveDTO = {
    fromPortId: form.fromPortId,
    toPortId: form.toPortId,
    cableType: form.cableType.trim(),
    lengthM: form.lengthM
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateCable(form.id, payload);
      else await addCable(payload);
      message.success(props.mode === 'edit' ? '线缆已更新（已同步后台）' : '线缆已登记（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.cables.find(c => c.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.cables.unshift({ id: `CB${Date.now()}`, ...payload, status: '在用' } as unknown as (typeof db.cables)[number]);
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '线缆已更新（演示数据仅存于当前会话）' : '线缆已登记（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑线缆' : '新增线缆'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="92" size="small">
      <NFormItem label="起始端口">
        <NSelect v-model:value="form.fromPortId" :options="portOptions" placeholder="选择端口" />
      </NFormItem>
      <NFormItem label="目的端口">
        <NSelect v-model:value="form.toPortId" :options="portOptions" placeholder="选择端口" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="线缆类型" class="form-col"><NInput v-model:value="form.cableType" /></NFormItem>
        <NFormItem label="长度(m)" class="form-col"><NInputNumber v-model:value="form.lengthM" :min="0" /></NFormItem>
      </div>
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
