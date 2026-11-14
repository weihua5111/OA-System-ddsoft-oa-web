<script setup lang="ts">
// 20261114-chenweihua：敏感信息变更申请弹窗（敏感字段变更的唯一上游入口）。
// 依赖：demo/governance（addSensitive / sensitiveFieldLabel）、demo/store（伙伴主档与 pushToast）。
// 被依赖：PvSensitivePanel。约束：申请只提交、不改既有字段；提交人必填（审批人须 ≠ 提交人，由审批环节校验）；校验不通过必须提示，不静默丢弃。
import { computed, reactive, watch } from 'vue';
import type { SensitiveFieldType } from '../demo/governance';
import { addSensitive, sensitiveFieldLabel } from '../demo/governance';
import { db, pushToast } from '../demo/store';

const show = defineModel<boolean>('show', { required: true });

/** 冷静期小时数：与数据层默认一致，冷静期内新值不生效 */
const COOLING_HOURS = 24;

/** 弹窗宽度写在脚本里，模板不写内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '520px' };

const form = reactive({
  partnerId: '',
  fieldType: 'bank_account' as SensitiveFieldType,
  oldValue: '',
  newValue: '',
  reason: '',
  submitter: ''
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: `${p.shortName}（${p.name}）`, value: p.id })));
const fieldOptions = (Object.keys(sensitiveFieldLabel) as SensitiveFieldType[]).map(k => ({
  label: sensitiveFieldLabel[k],
  value: k
}));

/** 每次打开都清空上一次填写，避免旧值被误当作本次申请内容 */
watch(show, v => {
  if (!v) return;
  Object.assign(form, {
    partnerId: form.partnerId || db.partners[0]?.id || '',
    fieldType: 'bank_account',
    oldValue: '',
    newValue: '',
    reason: '',
    submitter: ''
  });
});

function setPartner(v: string | number | null): void {
  if (v === null) return;
  form.partnerId = String(v);
}

function setField(v: string | number | null): void {
  if (v === null) return;
  form.fieldType = v as SensitiveFieldType;
}

/** 必填校验统一提示，不静默丢弃提交 */
function requireText(value: string, tip: string): boolean {
  if (value.trim()) return true;
  pushToast('warning', tip);
  return false;
}

async function submit(): Promise<void> {
  if (!form.partnerId) {
    pushToast('warning', '请选择变更所属伙伴');
    return;
  }
  if (!requireText(form.oldValue, '请填写原值')) return;
  if (!requireText(form.newValue, '请填写新值')) return;
  if (form.oldValue.trim() === form.newValue.trim()) {
    pushToast('warning', '新值与原值一致，无需提交变更申请');
    return;
  }
  if (!requireText(form.reason, '请填写变更原因，审批人据此判断材料是否充分')) return;
  if (!requireText(form.submitter, '请填写提交人，双人复核要求审批人 ≠ 提交人')) return;
  await addSensitive({
    partnerId: form.partnerId,
    fieldType: form.fieldType,
    oldValue: form.oldValue.trim(),
    newValue: form.newValue.trim(),
    reason: form.reason.trim(),
    submitter: form.submitter.trim(),
    submitTime: new Date().toISOString().slice(0, 10),
    dualConfirmed: false,
    notifyOldContact: false,
    coolingHours: COOLING_HOURS,
    effectAt: ''
  });
  show.value = false;
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="提交敏感信息变更申请"
    :style="MODAL_STYLE"
    @update:show="
      (v: boolean) => {
        show = v;
      }
    "
  >
    <NForm label-placement="left" label-width="90" size="small">
      <NFormItem label="伙伴">
        <NSelect
          :value="form.partnerId"
          filterable
          :options="partnerOptions"
          placeholder="选择变更所属伙伴"
          @update:value="setPartner"
        />
      </NFormItem>
      <NFormItem label="字段类型">
        <NSelect :value="form.fieldType" :options="fieldOptions" @update:value="setField" />
      </NFormItem>
      <NFormItem label="原值">
        <NInput
          :value="form.oldValue"
          placeholder="变更前的银行账号 / 税号 / 收款主体名称"
          @update:value="(v: string) => (form.oldValue = v)"
        />
      </NFormItem>
      <NFormItem label="新值">
        <NInput
          :value="form.newValue"
          placeholder="变更后的值，须与原值不同"
          @update:value="(v: string) => (form.newValue = v)"
        />
      </NFormItem>
      <NFormItem label="变更原因">
        <NInput
          :value="form.reason"
          type="textarea"
          :rows="3"
          placeholder="必填：说明变更依据（如已收到加盖公章的账户变更函）"
          @update:value="(v: string) => (form.reason = v)"
        />
      </NFormItem>
      <NFormItem label="提交人">
        <NInput
          :value="form.submitter"
          placeholder="必填：审批人须与提交人不同"
          @update:value="(v: string) => (form.submitter = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" @click="submit">提交申请</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
