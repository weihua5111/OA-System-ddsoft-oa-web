<script setup lang="ts">
// 20261127-chenweihua：问题登记/编辑弹窗——标题与目标解决日必填（后端 insert 同口径）；
// 日期控件空值一律 null（NDatePicker formatted-value）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmIssueApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import type { PmIssue } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { ISSUE_PRIORITY_OPTIONS, ISSUE_STATUS_OPTIONS, ISSUE_TYPE_OPTIONS } from './riskShared';

const props = defineProps<{ show: boolean; projectId: string; issue: PmIssue | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = reactive({
  title: '',
  issueType: 'general',
  priority: 'P2',
  reporterId: null as string | null,
  ownerId: null as string | null,
  targetDate: null as string | null,
  escalationPath: '',
  status: 'open',
  description: ''
});

const rules: FormRules = {
  title: { required: true, message: '请输入问题标题', trigger: ['blur', 'input'] },
  targetDate: { required: true, message: '请选择目标解决日期', trigger: ['blur', 'change'] }
};

watch(
  () => props.show,
  v => {
    if (!v) return;
    const it = props.issue;
    Object.assign(form, {
      title: it?.title ?? '',
      issueType: it?.issueType ?? 'general',
      priority: it?.priority ?? 'P2',
      reporterId: it?.reporterId ? String(it.reporterId) : null,
      ownerId: it?.ownerId ? String(it.ownerId) : null,
      targetDate: it?.targetDate ?? null,
      escalationPath: it?.escalationPath ?? '',
      status: it?.status ?? 'open',
      description: it?.description ?? ''
    });
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.issue-form-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    title: form.title.trim(),
    issueType: form.issueType,
    priority: form.priority,
    reporterId: form.reporterId,
    ownerId: form.ownerId,
    targetDate: form.targetDate,
    escalationPath: form.escalationPath.trim() || undefined,
    status: form.status,
    description: form.description.trim() || undefined
  };
  const res = props.issue
    ? await pmSettle(() => pmIssueApi.update({ ...body, id: props.issue?.id, version: props.issue?.version }))
    : await pmSettle(() => pmIssueApi.create(body));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, props.issue ? '问题更新失败' : '问题登记失败'));
    return;
  }
  message.success(props.issue ? '问题已更新' : '问题已登记');
  emit('update:show', false);
  emit('saved');
}
const modalStyle = { width: '680px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="issue ? `编辑问题 ${issue.issueCode ?? ''}` : '登记问题'"
    class="issue-form-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="96">
      <div class="form-section">基本信息</div>
      <NFormItem label="标题" path="title">
        <NInput v-model:value="form.title" maxlength="300" placeholder="问题标题" />
      </NFormItem>
      <div class="form-grid">
        <NFormItem label="类型">
          <NSelect v-model:value="form.issueType" :options="ISSUE_TYPE_OPTIONS" />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect v-model:value="form.priority" :options="ISSUE_PRIORITY_OPTIONS" />
        </NFormItem>
        <NFormItem label="提出人">
          <PmUserPicker v-model:model-value="form.reporterId" />
        </NFormItem>
        <NFormItem label="责任人">
          <PmUserPicker v-model:model-value="form.ownerId" />
        </NFormItem>
      </div>

      <div class="form-section">解决与升级</div>
      <div class="form-grid">
        <NFormItem label="目标解决日" path="targetDate">
          <NDatePicker
            v-model:formatted-value="form.targetDate"
            type="date"
            clearable
            value-format="yyyy-MM-dd"
            class="form-full"
          />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect v-model:value="form.status" :options="ISSUE_STATUS_OPTIONS" />
        </NFormItem>
      </div>
      <NFormItem label="升级路径">
        <NInput
          v-model:value="form.escalationPath"
          maxlength="200"
          placeholder="如：项目经理 → 部门总监 → 分管副总（超期自动通知上一层）"
        />
      </NFormItem>
      <NFormItem label="描述">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="3"
          maxlength="2000"
          placeholder="问题描述（可选）"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">{{ issue ? '保存' : '登记' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.issue-form-modal {
  width: 680px;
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
