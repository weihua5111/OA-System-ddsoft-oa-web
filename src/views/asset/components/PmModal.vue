<script setup lang="ts">
// F1-MFG：点检定修计划新建/编辑弹框。执行动作在页面二次确认，不在此处触发。
// 依赖：@/service/api/asset、demo/source。被依赖：mfg.vue。
// 约束：资产 ID/计划名称/周期天数必填；inspectItemIds 为 F0-4 点检项 ID 串。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addPm, updatePm } from '@/service/api/asset';
import type { PmPlanSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { PmPlan } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: PmPlan | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'PmModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ id: '', assetId: '', planName: '', cycleDays: 30, nextDueDate: '', inspectItemIds: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { id: '', assetId: '', planName: '', cycleDays: 30, nextDueDate: '', inspectItemIds: '' });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.assetId.trim() || !form.planName.trim()) {
    message.warning('资产 ID 与计划名称为必填项');
    return;
  }
  if (form.cycleDays < 1) {
    message.warning('定修周期必须大于 0 天');
    return;
  }
  const payload: PmPlanSaveDTO = {
    assetId: form.assetId.trim(),
    planName: form.planName.trim(),
    cycleDays: form.cycleDays,
    nextDueDate: form.nextDueDate,
    inspectItemIds: form.inspectItemIds.trim()
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updatePm(form.id, payload);
      else await addPm(payload);
      message.success(props.mode === 'edit' ? '定修计划已更新（已同步后台）' : '定修计划已创建（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.pmPlans.find(p => p.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.pmPlans.unshift({
      id: `PM${Date.now()}`,
      planNo: `PM-PLAN-${String(db.pmPlans.length + 1).padStart(3, '0')}`,
      assetId: payload.assetId,
      assetName: payload.assetId,
      planName: payload.planName,
      cycleDays: payload.cycleDays,
      nextDueDate: payload.nextDueDate ?? '',
      inspectItemIds: payload.inspectItemIds ?? '',
      status: '启用'
    });
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '定修计划已更新（演示数据仅存于当前会话）' : '定修计划已创建（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑定修计划' : '新建定修计划'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="104" size="small">
      <div class="form-row">
        <NFormItem label="资产 ID" class="form-col"><NInput v-model:value="form.assetId" /></NFormItem>
        <NFormItem label="计划名称" class="form-col"><NInput v-model:value="form.planName" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="周期(天)" class="form-col">
          <NInputNumber v-model:value="form.cycleDays" :min="1" />
        </NFormItem>
        <NFormItem label="下次到期" class="form-col">
          <NInput v-model:value="form.nextDueDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
      <NFormItem label="点检项 IDs">
        <NInput v-model:value="form.inspectItemIds" placeholder="多个 ID 用逗号分隔，如 II01,II02" />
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
