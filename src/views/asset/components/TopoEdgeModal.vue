<script setup lang="ts">
// F1-IDC：拓扑连线弹框。边只引用资产 ID，画布按 ID 找节点渲染，资产删除不级联。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：两端资产不得相同；后台态失败只提示不关窗。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addTopoEdge } from '@/service/api/asset';
import type { TopoEdgeSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { TopoNode } from '../demo/f1-types';

const props = defineProps<{ show: boolean; nodes: TopoNode[] }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'TopoEdgeModal' });

const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const nodeOptions = computed(() =>
  props.nodes.map(n => ({ label: `${n.assetId} · ${n.assetName}`, value: n.assetId }))
);

const form = reactive({ fromAssetId: '', toAssetId: '', edgeType: '业务', label: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      fromAssetId: props.nodes[0]?.assetId ?? '',
      toAssetId: props.nodes[1]?.assetId ?? '',
      edgeType: '业务',
      label: ''
    });
  }
);

async function save(): Promise<void> {
  if (!form.fromAssetId || !form.toAssetId || form.fromAssetId === form.toAssetId) {
    message.warning('请选择两个不同的节点');
    return;
  }
  const payload: TopoEdgeSaveDTO = {
    fromAssetId: form.fromAssetId,
    toAssetId: form.toAssetId,
    edgeType: form.edgeType,
    label: form.label.trim()
  };
  if (isBackendMode()) {
    try {
      await addTopoEdge(payload);
      message.success('连线已新增（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.topoEdges.unshift({
    id: `TE${Date.now()}`,
    ...payload,
    edgeType: payload.edgeType ?? '',
    label: payload.label ?? ''
  });
  emit('saved');
  showProxy.value = false;
  message.success('连线已新增（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新增拓扑连线" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="92" size="small">
      <NFormItem label="起始节点">
        <NSelect v-model:value="form.fromAssetId" :options="nodeOptions" placeholder="选择节点" />
      </NFormItem>
      <NFormItem label="目的节点">
        <NSelect v-model:value="form.toAssetId" :options="nodeOptions" placeholder="选择节点" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="连线类型" class="form-col">
          <NSelect
            v-model:value="form.edgeType"
            :options="['业务', '存储', '备份', '管理'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
        <NFormItem label="连线标签" class="form-col"><NInput v-model:value="form.label" /></NFormItem>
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
