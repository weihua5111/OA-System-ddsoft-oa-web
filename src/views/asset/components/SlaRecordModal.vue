<script setup lang="ts">
// F1-ITSM：启动 SLA 计时弹框。响应/解决截止由策略阈值推导，不由用户手填。
// 依赖：@/service/api/asset、demo/source。被依赖：itsm.vue。
// 约束：业务类型/业务 ID/策略必填；演示态按当前时间推算截止时刻，后台态由服务端计时。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addSlaRecord } from '@/service/api/asset';
import type { SlaRecordSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { SlaPolicy } from '../demo/f1-types';

const props = defineProps<{ show: boolean; policies: SlaPolicy[] }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'SlaRecordModal' });

const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const policyOptions = computed(() =>
  props.policies.map(p => ({ label: `${p.policyName} · ${p.priority}`, value: p.id }))
);

const form = reactive({ bizType: '故障', bizId: '', policyId: '' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { bizType: '故障', bizId: '', policyId: props.policies[0]?.id ?? '' });
  }
);

function afterMinutes(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function save(): Promise<void> {
  if (!form.bizId.trim() || !form.policyId) {
    message.warning('业务 ID 与 SLA 策略为必填项');
    return;
  }
  const payload: SlaRecordSaveDTO = {
    bizType: form.bizType,
    bizId: form.bizId.trim(),
    policyId: form.policyId
  };
  if (isBackendMode()) {
    try {
      await addSlaRecord(payload);
      message.success('SLA 计时已启动（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const policy = props.policies.find(p => p.id === form.policyId);
  const start = afterMinutes(0);
  db.slaRecords.unshift({
    id: `SR${Date.now()}`,
    ...payload,
    policyName: policy?.policyName ?? form.policyId,
    startTime: start,
    responseDue: afterMinutes(policy?.responseMin ?? 0),
    resolveDue: afterMinutes(policy?.resolveMin ?? 0),
    respondedAt: '',
    resolvedAt: '',
    breachFlag: false,
    escalateLevel: 0,
    status: '计时中'
  });
  emit('saved');
  showProxy.value = false;
  message.success('SLA 计时已启动（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="启动 SLA 计时" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="业务类型">
        <NSelect
          v-model:value="form.bizType"
          :options="['故障', '告警', '变更', '咨询'].map(v => ({ label: v, value: v }))"
        />
      </NFormItem>
      <NFormItem label="业务 ID"><NInput v-model:value="form.bizId" placeholder="关联工单/告警/变更单号" /></NFormItem>
      <NFormItem label="SLA 策略">
        <NSelect v-model:value="form.policyId" :options="policyOptions" placeholder="选择策略" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">启动计时</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-col {
  min-width: 0;
}
</style>
