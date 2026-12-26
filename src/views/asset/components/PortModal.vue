<script setup lang="ts">
// F1-IDC：端口新建/编辑弹框。端口台账与线缆独立维护，连线由线缆弹框引用端口 ID。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：资产 ID/端口名/端口类型必填；后台态失败只提示不关窗。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addPort, updatePort } from '@/service/api/asset';
import type { PortSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Port } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Port | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'PortModal' });

const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ id: '', assetId: '', portName: '', portType: '光口', speed: '', mac: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { id: '', assetId: '', portName: '', portType: '光口', speed: '', mac: '' });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.assetId.trim() || !form.portName.trim() || !form.portType) {
    message.warning('资产 ID、端口名与端口类型为必填项');
    return;
  }
  const payload: PortSaveDTO = {
    assetId: form.assetId.trim(),
    portName: form.portName.trim(),
    portType: form.portType,
    speed: form.speed.trim(),
    mac: form.mac.trim()
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updatePort(form.id, payload);
      else await addPort(payload);
      message.success(props.mode === 'edit' ? '端口已更新（已同步后台）' : '端口已登记（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.ports.find(p => p.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.ports.unshift({ id: `PT${Date.now()}`, ...payload, status: '空闲' } as unknown as (typeof db.ports)[number]);
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '端口已更新（演示数据仅存于当前会话）' : '端口已登记（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑端口' : '新增端口'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="资产 ID" class="form-col"><NInput v-model:value="form.assetId" /></NFormItem>
        <NFormItem label="端口名" class="form-col">
          <NInput v-model:value="form.portName" placeholder="如：GE0/5" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="端口类型" class="form-col">
          <NSelect
            v-model:value="form.portType"
            :options="['光口', '电口', '管理口'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
        <NFormItem label="速率" class="form-col"><NInput v-model:value="form.speed" placeholder="如：10G" /></NFormItem>
      </div>
      <NFormItem label="MAC 地址"><NInput v-model:value="form.mac" /></NFormItem>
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
