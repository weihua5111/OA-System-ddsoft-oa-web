<script setup lang="ts">
// F1-ITSM：SLA 策略新建/编辑弹框。响应/解决/升级阈值以分钟录入，与契约字段名一致。
// 依赖：@/service/api/asset、demo/source。被依赖：itsm.vue。
// 约束：策略名/优先级/响应与解决时限必填；解决时限不得小于响应时限。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addSla, updateSla } from '@/service/api/asset';
import type { SlaPolicySaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { SlaPolicy } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: SlaPolicy | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'SlaModal' });

const message = useMessage();
const modalStyle = { width: '600px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  id: '',
  policyName: '',
  priority: 'P2' as SlaPolicy['priority'],
  site: '',
  bizLine: '',
  responseMin: 30,
  resolveMin: 240,
  escalateMin: 20,
  escalateTo: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      id: '',
      policyName: '',
      priority: 'P2',
      site: '',
      bizLine: '',
      responseMin: 30,
      resolveMin: 240,
      escalateMin: 20,
      escalateTo: ''
    });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.policyName.trim()) {
    message.warning('策略名称为必填项');
    return;
  }
  if (form.responseMin <= 0 || form.resolveMin <= 0) {
    message.warning('响应与解决时限必须大于 0 分钟');
    return;
  }
  if (form.resolveMin < form.responseMin) {
    message.warning('解决时限不得小于响应时限');
    return;
  }
  const payload: SlaPolicySaveDTO = {
    policyName: form.policyName.trim(),
    priority: form.priority,
    site: form.site.trim(),
    bizLine: form.bizLine.trim(),
    responseMin: form.responseMin,
    resolveMin: form.resolveMin,
    escalateMin: form.escalateMin,
    escalateTo: form.escalateTo.trim()
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateSla(form.id, payload);
      else await addSla(payload);
      message.success(props.mode === 'edit' ? 'SLA 策略已更新（已同步后台）' : 'SLA 策略已创建（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.slaPolicies.find(s => s.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.slaPolicies.unshift({
      id: `SP${Date.now()}`,
      ...payload,
      status: '启用'
    } as unknown as (typeof db.slaPolicies)[number]);
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? 'SLA 策略已更新（演示数据仅存于当前会话）' : 'SLA 策略已创建（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑 SLA 策略' : '新建 SLA 策略'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="104" size="small">
      <div class="form-row">
        <NFormItem label="策略名称" class="form-col"><NInput v-model:value="form.policyName" /></NFormItem>
        <NFormItem label="优先级" class="form-col">
          <NSelect
            v-model:value="form.priority"
            :options="['P1', 'P2', 'P3', 'P4'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="站点" class="form-col"><NInput v-model:value="form.site" /></NFormItem>
        <NFormItem label="业务线" class="form-col"><NInput v-model:value="form.bizLine" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="响应(分)" class="form-col">
          <NInputNumber v-model:value="form.responseMin" :min="1" />
        </NFormItem>
        <NFormItem label="解决(分)" class="form-col">
          <NInputNumber v-model:value="form.resolveMin" :min="1" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="升级阈值(分)" class="form-col">
          <NInputNumber v-model:value="form.escalateMin" :min="0" />
        </NFormItem>
        <NFormItem label="升级对象" class="form-col"><NInput v-model:value="form.escalateTo" /></NFormItem>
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
