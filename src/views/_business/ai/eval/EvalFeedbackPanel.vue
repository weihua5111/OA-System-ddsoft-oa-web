<script setup lang="tsx">
/**
 * 差评沉淀：列出点踩反馈及对应用户问题，可一键转为评测用例（预填问题，补充期望后可保存）。20261230-chenweihua
 */
import { h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { convertEvalFeedback, fetchEvalFeedbackCandidates } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiEvalFeedbackCandidate } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime } from '../shared';

const props = defineProps<{ agentId: string | null }>();
const emit = defineEmits<{ (e: 'converted'): void }>();

const message = useMessage();
const { hasAuth } = useAuth();
const rows = ref<AiEvalFeedbackCandidate[]>([]);
const loading = ref(false);
const showConvert = ref(false);
const converting = ref(false);
const form = ref({ messageId: '', question: '', expectedText: '', matchMode: 'CONTAINS' });

const columns: DataTableColumns<AiEvalFeedbackCandidate> = [
  { title: '时间', key: 'createTime', width: 150, render: row => fmtTime(row.createTime) },
  {
    title: '用户问题',
    key: 'question',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => row.question || '（未找到对应问题）'
  },
  {
    title: '回答摘要',
    key: 'answer',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => row.answer || '-'
  },
  {
    title: '差评原因',
    key: 'reason',
    width: 160,
    ellipsis: { tooltip: true },
    render: row => row.reason || '-'
  },
  {
    title: '状态 / 操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: row => {
      if (row.converted) {
        return h(NTag, { size: 'small', type: 'success', round: true }, () => '已沉淀');
      }
      if (!row.convertible) {
        return h(NTag, { size: 'small', round: true }, () => '不可转化');
      }
      if (!hasAuth(AI_PERMS.evalAdd.code)) {
        return h(NTag, { size: 'small', type: 'warning', round: true }, () => '待沉淀');
      }
      return h(
        NButton,
        { text: true, size: 'small', type: 'primary', onClick: () => openConvert(row) },
        () => '转为用例'
      );
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchEvalFeedbackCandidates(props.agentId || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openConvert(row: AiEvalFeedbackCandidate): void {
  form.value = {
    messageId: row.messageId,
    question: row.question || '',
    expectedText: '',
    matchMode: 'CONTAINS'
  };
  showConvert.value = true;
}

async function submitConvert(): Promise<void> {
  converting.value = true;
  try {
    await convertEvalFeedback({
      messageId: form.value.messageId,
      expectedText: form.value.expectedText.trim(),
      matchMode: form.value.matchMode
    });
    message.success('已转为评测用例');
    showConvert.value = false;
    emit('converted');
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    converting.value = false;
  }
}

watch(
  () => props.agentId,
  () => load()
);
onMounted(load);
</script>

<template>
  <div class="eval-feedback-panel">
    <div class="filter-bar">
      <span class="eval-feedback-tip">点踩反馈会自动关联对应提问；转为用例后可补充期望文本并参与批量回归。</span>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </div>
    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="row => row.messageId"
      :scroll-x="920"
      size="small"
      :max-height="420"
    />
    <NModal v-model:show="showConvert" preset="card" title="差评转为评测用例" style="width: 580px">
      <NForm :model="form" label-placement="left" label-width="92">
        <NFormItem label="用户提问">
          <NInput :value="form.question" type="textarea" :rows="3" disabled />
        </NFormItem>
        <NFormItem label="判定方式">
          <NSelect
            v-model:value="form.matchMode"
            :options="[
              { label: '回答包含期望文本', value: 'CONTAINS' },
              { label: '回答不包含期望文本', value: 'NOT_CONTAINS' }
            ]"
          />
        </NFormItem>
        <NFormItem label="期望文本">
          <NInput
            v-model:value="form.expectedText"
            type="textarea"
            :rows="2"
            maxlength="1000"
            placeholder="可选；填写用于包含/不包含判定的关键字或句子"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showConvert = false">取消</NButton>
          <NButton type="primary" :loading="converting" @click="submitConvert">保存为用例</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.eval-feedback-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.eval-feedback-panel .filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.eval-feedback-tip {
  font-size: 12px;
  line-height: 19px;
  color: rgb(var(--base-text-color) / 56%);
}
</style>