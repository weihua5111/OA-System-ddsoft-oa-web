<script setup lang="ts">
// 20261127-chenweihua：风险登记/编辑弹窗——评分等级只读自动算（前端预览 probability×impact，
// 后端 RiskMatrix 重算为准）；红色风险强制挂应对任务（与后端校验同口径，前端先拦）。
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmRiskApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import type { PmRisk } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import {
  RISK_CATEGORY_OPTIONS,
  RISK_LEVEL_CN,
  RISK_STATUS_OPTIONS,
  RISK_STRATEGY_OPTIONS,
  loadTaskOptions,
  riskLevelOf,
  riskLevelTagType
} from './riskShared';
import type { TaskOption } from './riskShared';

const props = defineProps<{
  show: boolean;
  projectId: string;
  risk: PmRisk | null;
  red: number;
  yellow: number;
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);
const taskOptions = ref<TaskOption[]>([]);
const taskLoading = ref(false);

const form = reactive({
  description: '',
  category: null as string | null,
  probability: 3 as number | null,
  impact: 3 as number | null,
  strategy: 'mitigate',
  ownerId: null as string | null,
  triggerCondition: '',
  responseTaskId: null as string | null,
  status: 'open'
});

const scorePreview = computed(() => Number(form.probability ?? 0) * Number(form.impact ?? 0));
const levelPreview = computed(() => riskLevelOf(scorePreview.value, props.red, props.yellow));

const rules: FormRules = {
  description: { required: true, message: '请输入风险描述（因-事件-果）', trigger: ['blur', 'input'] },
  probability: { required: true, type: 'number', message: '请填概率 1–5', trigger: ['blur', 'change'] },
  impact: { required: true, type: 'number', message: '请填影响 1–5', trigger: ['blur', 'change'] },
  responseTaskId: {
    key: 'responseTaskId',
    validator: () => {
      if (levelPreview.value === 'red' && !form.responseTaskId) {
        return new Error('红色风险必须指定应对任务');
      }
      return true;
    },
    trigger: ['change']
  }
};

watch(
  () => props.show,
  async v => {
    if (!v) return;
    const r = props.risk;
    Object.assign(form, {
      description: r?.description ?? '',
      category: r?.category ?? null,
      probability: r?.probability ?? 3,
      impact: r?.impact ?? 3,
      strategy: r?.strategy ?? 'mitigate',
      ownerId: r?.ownerId ? String(r.ownerId) : null,
      triggerCondition: r?.triggerCondition ?? '',
      responseTaskId: r?.responseTaskId ? String(r.responseTaskId) : null,
      status: r?.status ?? 'open'
    });
    taskLoading.value = true;
    taskOptions.value = await loadTaskOptions(props.projectId);
    taskLoading.value = false;
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.risk-form-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    description: form.description.trim(),
    category: form.category || undefined,
    probability: form.probability,
    impact: form.impact,
    strategy: form.strategy,
    ownerId: form.ownerId,
    triggerCondition: form.triggerCondition.trim() || undefined,
    responseTaskId: form.responseTaskId,
    status: form.status
  };
  const res = props.risk
    ? await pmSettle(() => pmRiskApi.update({ ...body, id: props.risk?.id, version: props.risk?.version }))
    : await pmSettle(() => pmRiskApi.create(body));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, props.risk ? '风险更新失败' : '风险登记失败'));
    return;
  }
  message.success(props.risk ? '风险已更新' : '风险已登记');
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
    :title="risk ? `编辑风险 ${risk.riskCode ?? ''}` : '登记风险'"
    class="risk-form-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="88">
      <div class="form-section">基本信息</div>
      <NFormItem label="描述" path="description">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="3"
          maxlength="1000"
          placeholder="因（根源）— 事件（风险）— 果（影响），如：因核心开发仅一人，若离职将导致进度停滞"
        />
      </NFormItem>
      <div class="form-grid">
        <NFormItem label="分类">
          <NSelect
            v-model:value="form.category"
            :options="RISK_CATEGORY_OPTIONS"
            filterable
            tag
            clearable
            placeholder="选择或输入分类"
          />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect v-model:value="form.status" :options="RISK_STATUS_OPTIONS" />
        </NFormItem>
      </div>

      <div class="form-section">评估</div>
      <div class="form-grid">
        <NFormItem label="概率" path="probability">
          <NInputNumber
            v-model:value="form.probability"
            :min="1"
            :max="5"
            :precision="0"
            class="form-full"
            placeholder="1–5"
          />
        </NFormItem>
        <NFormItem label="影响" path="impact">
          <NInputNumber
            v-model:value="form.impact"
            :min="1"
            :max="5"
            :precision="0"
            class="form-full"
            placeholder="1–5"
          />
        </NFormItem>
      </div>
      <NFormItem label="评分">
        <div class="score-preview">
          <strong class="score-num">{{ scorePreview }}</strong>
          <NTag size="small" :bordered="false" :type="riskLevelTagType(levelPreview)">
            {{ RISK_LEVEL_CN[levelPreview] }}风险
          </NTag>
          <span class="score-hint">
            = 概率 × 影响，自动计算不可手填（≥{{ red }} 红 / {{ yellow }}–{{ red - 1 }} 黄）
          </span>
        </div>
      </NFormItem>

      <div class="form-section">应对</div>
      <div class="form-grid">
        <NFormItem label="应对策略">
          <NSelect v-model:value="form.strategy" :options="RISK_STRATEGY_OPTIONS" />
        </NFormItem>
        <NFormItem label="责任人">
          <PmUserPicker v-model:model-value="form.ownerId" />
        </NFormItem>
      </div>
      <NFormItem label="触发条件">
        <NInput v-model:value="form.triggerCondition" maxlength="500" placeholder="如：关键人员连续缺勤 > 3 天" />
      </NFormItem>
      <NFormItem label="应对任务" path="responseTaskId">
        <NSelect
          v-model:value="form.responseTaskId"
          :options="taskOptions"
          :loading="taskLoading"
          filterable
          clearable
          placeholder="关联项目任务（红色风险必选）"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">{{ risk ? '保存' : '登记' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.risk-form-modal {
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
.form-section + .form-grid,
.form-section + .n-form-item {
  margin-top: 0;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  column-gap: 16px;
}
.form-full {
  width: 100%;
}
.score-preview {
  display: flex;
  align-items: center;
  gap: 8px;
}
.score-num {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}
.score-hint {
  font-size: 12px;
  color: var(--text-3);
}
</style>
