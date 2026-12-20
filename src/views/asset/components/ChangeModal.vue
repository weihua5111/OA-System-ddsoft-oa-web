<script setup lang="ts">
// F1-ITSM：变更登记弹框。演示态按依赖边本地分析影响资产，后台态由服务端在同一次登记中分析。
// 依赖：@/service/api/asset、demo/source、demo/f1-map。被依赖：itsm.vue。
// 约束：资产 ID/变更描述必填；影响遍历用 visited 集合与深度上限防环。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addChange } from '@/service/api/asset';
import type { ChangeSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import { IMPACT_LEVEL_CODE } from '../demo/f1-map';
import type { Change } from '../demo/f1-types';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'ChangeModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  assetId: '',
  changeDesc: '',
  impactLevel: '中' as Change['impactLevel'],
  affectedAssetIds: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { assetId: '', changeDesc: '', impactLevel: '中', affectedAssetIds: '' });
  }
);

function analyze(assetId: string): string[] {
  const visited = new Set<string>([assetId]);
  const queue = [assetId];
  const result: string[] = [];
  let depth = 0;
  while (queue.length && depth < 5) {
    const size = queue.length;
    for (let i = 0; i < size; i += 1) {
      const current = queue.shift() ?? '';
      db.ciRelations
        .filter(r => r.status === '有效' && r.relationType === '依赖' && r.fromAssetId === current)
        .forEach(r => {
          if (visited.has(r.toAssetId)) return;
          visited.add(r.toAssetId);
          result.push(r.toAssetId);
          queue.push(r.toAssetId);
        });
    }
    depth += 1;
  }
  return result;
}

async function save(): Promise<void> {
  if (!form.assetId.trim() || !form.changeDesc.trim()) {
    message.warning('资产 ID 与变更描述为必填项');
    return;
  }
  const affected = form.affectedAssetIds.trim() || analyze(form.assetId.trim()).join(',');
  const payload: ChangeSaveDTO = {
    assetId: form.assetId.trim(),
    changeDesc: form.changeDesc.trim(),
    impactLevel: IMPACT_LEVEL_CODE[form.impactLevel] ?? 'MEDIUM'
  };
  if (isBackendMode()) {
    try {
      await addChange(payload);
      message.success('变更已登记，影响分析已完成（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.changes.unshift({
    id: `CH${Date.now()}`,
    assetId: payload.assetId,
    assetName: payload.assetId,
    changeDesc: payload.changeDesc,
    impactLevel: form.impactLevel,
    affectedAssetIds: affected,
    status: '已登记'
  });
  emit('saved');
  showProxy.value = false;
  message.success(`变更已登记，影响 ${affected ? affected.split(',').length : 0} 个资产（演示数据仅存于当前会话）`);
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="登记变更" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="104" size="small">
      <NFormItem label="资产 ID"><NInput v-model:value="form.assetId" /></NFormItem>
      <NFormItem label="变更描述"><NInput v-model:value="form.changeDesc" type="textarea" :rows="2" /></NFormItem>
      <div class="form-row">
        <NFormItem label="影响等级" class="form-col">
          <NSelect v-model:value="form.impactLevel" :options="['高', '中', '低'].map(v => ({ label: v, value: v }))" />
        </NFormItem>
        <NFormItem label="影响资产 IDs" class="form-col">
          <NInput v-model:value="form.affectedAssetIds" placeholder="留空则按依赖自动分析" />
        </NFormItem>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">登记</NButton>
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
