<script setup lang="ts">
// 20261220-chenweihua：预警规则新建/编辑弹框（条件、级别、通知对象、渠道、升级策略、自动化动作）。
// 依赖：naive-ui、demo/types。被依赖：setting.vue。
// 约束：规则编码是预警幂等键，编辑态锁定；校验通过后 emit submit，由父页写库与记审计。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { AlertRule } from '../demo/types';

const props = defineProps<{ show: boolean; rule: AlertRule | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: AlertRule): void;
}>();
defineOptions({ name: 'AlertRuleModal' });

const message = useMessage();
const modalStyle = { width: '640px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const TYPES: AlertRule['type'][] = ['维保', '质保', '借用', '盘点', '库存', '证照', '闲置', '折旧', '一致性', '流程'];
const SEVERITIES: AlertRule['severity'][] = ['提示', '警告', '紧急', '严重'];
const CHANNELS = ['站内消息', 'IM', '待办', '邮件', '短信'];

const form = reactive({
  code: '',
  name: '',
  type: '维保' as AlertRule['type'],
  severity: '警告' as AlertRule['severity'],
  condition: '',
  leadDays: null as number | null,
  targets: '',
  channels: ['站内消息'] as string[],
  escalation: '',
  autoAction: '',
  enabled: true
});

const EMPTY_FORM = {
  code: '',
  name: '',
  type: '维保' as AlertRule['type'],
  severity: '警告' as AlertRule['severity'],
  condition: '',
  leadDays: null as number | null,
  targets: '',
  channels: ['站内消息'],
  escalation: '',
  autoAction: '',
  enabled: true
};

function buildFormState(r: AlertRule | null) {
  if (!r) return { ...EMPTY_FORM, channels: [...EMPTY_FORM.channels] };
  return {
    code: r.code,
    name: r.name,
    type: r.type,
    severity: r.severity,
    condition: r.condition,
    leadDays: r.leadDays ?? null,
    targets: r.targets,
    channels: r.channels.split(' + ').filter(Boolean),
    escalation: r.escalation === '无' ? '' : r.escalation,
    autoAction: r.autoAction === '无' ? '' : r.autoAction,
    enabled: r.enabled
  };
}

watch(
  () => props.show,
  visible => {
    if (visible) Object.assign(form, buildFormState(props.rule));
  }
);

function submit(): void {
  const code = form.code.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]{2,39}$/.test(code)) {
    message.warning('规则编码需为 3-40 位大写字母/数字/下划线，且以字母开头');
    return;
  }
  if (!form.name.trim()) {
    message.warning('请填写规则名称');
    return;
  }
  if (!form.condition.trim()) {
    message.warning('请填写触发条件');
    return;
  }
  if (!form.targets.trim()) {
    message.warning('请填写通知对象');
    return;
  }
  const payload: AlertRule = {
    id: props.rule?.id ?? `AR${Date.now()}`,
    code,
    name: form.name.trim(),
    type: form.type,
    condition: form.condition.trim(),
    severity: form.severity,
    targets: form.targets.trim(),
    channels: form.channels.length ? form.channels.join(' + ') : '站内消息',
    escalation: form.escalation.trim() || '无',
    autoAction: form.autoAction.trim() || '无',
    enabled: form.enabled
  };
  if (form.leadDays !== null && form.leadDays !== undefined) payload.leadDays = Number(form.leadDays);
  emit('submit', payload);
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="rule ? '编辑预警规则' : '新建预警规则'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="规则编码" class="form-col" required>
          <NInput
            v-model:value="form.code"
            :disabled="Boolean(rule)"
            maxlength="40"
            placeholder="如 SPARE_LOW_STOCK"
            @update:value="v => (form.code = v.toUpperCase())"
          />
        </NFormItem>
        <NFormItem label="规则名称" class="form-col" required>
          <NInput v-model:value="form.name" maxlength="30" placeholder="如 备件库存不足" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="规则分类" class="form-col">
          <NSelect v-model:value="form.type" :options="TYPES.map(v => ({ label: v, value: v }))" />
        </NFormItem>
        <NFormItem label="预警级别" class="form-col">
          <NSelect v-model:value="form.severity" :options="SEVERITIES.map(v => ({ label: v, value: v }))" />
        </NFormItem>
      </div>
      <NFormItem label="触发条件" required>
        <NInput v-model:value="form.condition" maxlength="80" placeholder="如 可用库存 < 再订货点" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="提前天数" class="form-col">
          <NInputNumber
            v-model:value="form.leadDays"
            class="w-full"
            :min="0"
            :max="365"
            placeholder="选填，到期类规则"
          />
        </NFormItem>
        <NFormItem label="通知对象" class="form-col" required>
          <NInput v-model:value="form.targets" maxlength="60" placeholder="如 责任人、资产管理员" />
        </NFormItem>
      </div>
      <NFormItem label="通知渠道">
        <NSelect
          v-model:value="form.channels"
          multiple
          :options="CHANNELS.map(v => ({ label: v, value: v }))"
          placeholder="选择通知渠道"
        />
      </NFormItem>
      <NFormItem label="升级策略">
        <NInput
          v-model:value="form.escalation"
          maxlength="80"
          placeholder="留空表示不升级；如 24h → 班组长；48h → 设备主管"
        />
      </NFormItem>
      <NFormItem label="自动化动作">
        <NInput v-model:value="form.autoAction" maxlength="40" placeholder="留空表示无；如 生成采购申请草稿" />
      </NFormItem>
      <NFormItem label="启用状态">
        <NSwitch v-model:value="form.enabled">
          <template #checked>启用</template>
          <template #unchecked>停用</template>
        </NSwitch>
        <span class="form-tip">停用后不再触发新预警，已生成的预警记录不受影响</span>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">{{ rule ? '保存修改' : '创建规则' }}</NButton>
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
.form-tip {
  margin-left: 12px;
  font-size: 12px;
  color: var(--text-3);
}
.w-full {
  width: 100%;
}
</style>
