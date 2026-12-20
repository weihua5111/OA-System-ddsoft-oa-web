<script setup lang="ts">
// F1-ITSM：CMDB 依赖新增弹框。依赖方向为「起始资产 → 目标资产」，影响分析沿此方向遍历。
// 依赖：@/service/api/asset、demo/source、demo/f1-map。被依赖：itsm.vue。
// 约束：两端资产不得相同；relationType 由中文选项转回后端枚举。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addCiRelation } from '@/service/api/asset';
import type { CiRelationSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import { RELATION_TYPE_CODE } from '../demo/f1-map';
import type { CiRelation } from '../demo/f1-types';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'CiRelationModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ fromAssetId: '', toAssetId: '', relationType: '依赖' as CiRelation['relationType'] });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { fromAssetId: '', toAssetId: '', relationType: '依赖' });
  }
);

async function save(): Promise<void> {
  if (!form.fromAssetId.trim() || !form.toAssetId.trim()) {
    message.warning('起始资产与目标资产为必填项');
    return;
  }
  if (form.fromAssetId.trim() === form.toAssetId.trim()) {
    message.warning('起始资产与目标资产不得相同');
    return;
  }
  const payload: CiRelationSaveDTO = {
    fromAssetId: form.fromAssetId.trim(),
    toAssetId: form.toAssetId.trim(),
    relationType: RELATION_TYPE_CODE[form.relationType] ?? 'DEPEND_ON'
  };
  if (isBackendMode()) {
    try {
      await addCiRelation(payload);
      message.success('依赖关系已新增（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.ciRelations.unshift({
    id: `CR${Date.now()}`,
    fromAssetId: payload.fromAssetId,
    fromAssetName: payload.fromAssetId,
    toAssetId: payload.toAssetId,
    toAssetName: payload.toAssetId,
    relationType: form.relationType,
    status: '有效'
  });
  emit('saved');
  showProxy.value = false;
  message.success('依赖关系已新增（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新增 CMDB 依赖" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="100" size="small">
      <NFormItem label="起始资产 ID"><NInput v-model:value="form.fromAssetId" placeholder="依赖发起方" /></NFormItem>
      <NFormItem label="目标资产 ID"><NInput v-model:value="form.toAssetId" placeholder="被依赖方" /></NFormItem>
      <NFormItem label="依赖类型">
        <NSelect
          v-model:value="form.relationType"
          :options="['依赖', '被依赖', '承载于'].map(v => ({ label: v, value: v }))"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
