<script setup lang="ts">
// 20261127-chenweihua：变更请求新建/编辑弹窗——影响分析五项逐项 required（与后端
// requireImpactAnalysis 同口径，缺项前端先拦）；编辑仅 pending 可进（父级控制）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmChangeApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmChange } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { loadTaskOptions } from './riskShared';
import type { TaskOption } from './riskShared';

const props = defineProps<{ show: boolean; projectId: string; change: PmChange | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);
const taskOptions = ref<TaskOption[]>([]);
const taskLoading = ref(false);

const form = reactive({
  title: '',
  source: '',
  description: '',
  reason: '',
  impactScope: '',
  impactDays: null as number | null,
  impactCost: null as number | null,
  impactResource: '',
  impactRisk: '',
  implementTaskId: null as string | null
});

const rules: FormRules = {
  title: { required: true, message: '请输入变更标题', trigger: ['blur', 'input'] },
  impactScope: { required: true, message: '影响范围必填', trigger: ['blur', 'input'] },
  impactDays: {
    required: true,
    type: 'number',
    message: '工期影响天数必填（无影响填 0）',
    trigger: ['blur', 'change']
  },
  impactCost: {
    required: true,
    type: 'number',
    message: '成本影响金额必填（无影响填 0）',
    trigger: ['blur', 'change']
  },
  impactResource: { required: true, message: '资源影响必填（无影响填「无」）', trigger: ['blur', 'input'] },
  impactRisk: { required: true, message: '新增风险必填（无则填「无」）', trigger: ['blur', 'input'] }
};

const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** 编辑回填（从 watch 拆出，行为不变） */
function fillForm(c: PmChange | null) {
  Object.assign(form, {
    title: c?.title ?? '',
    source: c?.source ?? '',
    description: c?.description ?? '',
    reason: c?.reason ?? '',
    impactScope: c?.impactScope ?? '',
    impactDays: numOrNull(c?.impactDays),
    impactCost: numOrNull(c?.impactCost),
    impactResource: c?.impactResource ?? '',
    impactRisk: c?.impactRisk ?? '',
    implementTaskId: c?.implementTaskId ? String(c.implementTaskId) : null
  });
}

watch(
  () => props.show,
  async v => {
    if (!v) return;
    fillForm(props.change);
    taskLoading.value = true;
    taskOptions.value = await loadTaskOptions(props.projectId);
    taskLoading.value = false;
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.change-form-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    title: form.title.trim(),
    source: form.source.trim() || undefined,
    description: form.description.trim() || undefined,
    reason: form.reason.trim() || undefined,
    impactScope: form.impactScope.trim(),
    impactDays: form.impactDays,
    impactCost: form.impactCost,
    impactResource: form.impactResource.trim(),
    impactRisk: form.impactRisk.trim(),
    implementTaskId: form.implementTaskId
  };
  const res = props.change
    ? await pmSettle(() => pmChangeApi.update({ ...body, id: props.change?.id, version: props.change?.version }))
    : await pmSettle(() => pmChangeApi.create(body));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, props.change ? '变更更新失败' : '变更提交失败'));
    return;
  }
  message.success(props.change ? '变更已更新' : '变更已提交，等待 CCB 决议');
  emit('update:show', false);
  emit('saved');
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="change ? `编辑变更 ${change.changeCode ?? ''}` : '新建变更请求'"
    class="change-form-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="110">
      <div class="form-section">变更内容</div>
      <NFormItem label="标题" path="title">
        <NInput v-model:value="form.title" maxlength="300" placeholder="变更标题" />
      </NFormItem>
      <NFormItem label="来源">
        <NInput v-model:value="form.source" maxlength="100" placeholder="如：客户 / 内部 / 监管要求" />
      </NFormItem>
      <NFormItem label="描述">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="2"
          maxlength="2000"
          placeholder="变更内容描述"
        />
      </NFormItem>
      <NFormItem label="理由">
        <NInput v-model:value="form.reason" type="textarea" :rows="2" maxlength="2000" placeholder="变更理由" />
      </NFormItem>

      <div class="form-section">影响分析（五项必填）</div>
      <NFormItem label="影响范围" path="impactScope">
        <NInput
          v-model:value="form.impactScope"
          type="textarea"
          :rows="2"
          maxlength="1000"
          placeholder="受影响的范围/交付物/任务"
        />
      </NFormItem>
      <div class="form-grid">
        <NFormItem label="工期影响(天)" path="impactDays">
          <NInputNumber
            v-model:value="form.impactDays"
            :precision="0"
            :show-button="false"
            class="form-full"
            placeholder="延期天数，无影响填 0"
          />
        </NFormItem>
        <NFormItem label="成本影响(元)" path="impactCost">
          <NInputNumber
            v-model:value="form.impactCost"
            :precision="2"
            :show-button="false"
            class="form-full"
            placeholder="金额，无影响填 0"
          />
        </NFormItem>
      </div>
      <NFormItem label="资源影响" path="impactResource">
        <NInput v-model:value="form.impactResource" maxlength="500" placeholder="人力/设备等资源变化，无影响填「无」" />
      </NFormItem>
      <NFormItem label="新增风险" path="impactRisk">
        <NInput v-model:value="form.impactRisk" maxlength="500" placeholder="变更引入的新风险，无则填「无」" />
      </NFormItem>

      <div class="form-section">实施</div>
      <NFormItem label="实施任务">
        <NSelect
          v-model:value="form.implementTaskId"
          :options="taskOptions"
          :loading="taskLoading"
          filterable
          clearable
          placeholder="关联实施任务（可选）"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">{{ change ? '保存' : '提交' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.change-form-modal {
  width: 720px;
  max-width: calc(100vw - 32px);
}
.form-section {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  padding-bottom: 6px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  column-gap: 16px;
}
.form-full {
  width: 100%;
}
</style>
