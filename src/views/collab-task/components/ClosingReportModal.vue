<script setup lang="ts">
/**
 * 负责人「结项汇报」弹窗（20261023-chenweihua）
 *
 * 需求口径：整个任务是否完成只能由负责人通过结项汇报标记，且提交时必须对
 * 参与人汇报逐条评价——历史未评价过的必须先补齐（后端 submitClosingReport
 * 有硬门槛，缺失即拒绝），已评价过的可选择再评价（覆盖）或跳过。
 *
 * 因此这里把「汇报内容 + 逐条评价 + 标记完成」合成一次提交，
 * 避免负责人先点评价、再点结项的两段式操作漏掉某一条。
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NDivider,
  NEmpty,
  NGrid,
  NGi,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { submitClosingReport } from '@/service/api/collab-task';
import type { ClosingReviewItem, TaskReport } from '@/types/api/collab-task';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

const props = defineProps<{ show: boolean; taskId: string; memberReports: TaskReport[] }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const saving = ref(false);

const content = ref('');
const finished = ref<0 | 1>(1);
const progress = ref(100);

/**
 * 评价编辑态与汇报本体绑成一行，避免用 id 索引外部数组时出现「键缺失」的空指针，
 * 也让 v-model 直接落到行对象上（模板里不需要 ?. 判空）。
 */
type Row = { report: TaskReport; approved: boolean | null; comment: string };
const rows = ref<Row[]>([]);

/** 尚缺评价的汇报：后端会拒绝提交，故必须在 UI 上先拦住 */
const pending = computed(() => props.memberReports.filter(r => r.reviewApproved == null));

const progressDisabled = computed(() => finished.value === 1);

watch(
  () => props.show,
  show => {
    if (!show) return;
    content.value = '';
    finished.value = 1;
    progress.value = 100;
    rows.value = props.memberReports.map(r => ({ report: r, approved: null, comment: '' }));
  }
);

function hasText(html?: string): boolean {
  return !!String(html || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, '')
    .trim();
}

async function save() {
  if (!hasText(content.value)) return message.warning('请填写结项汇报内容');
  const reviews: ClosingReviewItem[] = [];
  for (const row of rows.value) {
    const touched = row.approved !== null || row.comment.trim();
    if (!touched) {
      // 未评价过的必须补，已评价过的允许跳过
      if (row.report.reviewApproved == null) return message.warning(`请对「${row.report.submitterName}」的汇报评价是否认可并填写理由`);
      continue;
    }
    if (row.approved === null) return message.warning(`请为「${row.report.submitterName}」的汇报选择是否认可`);
    if (!row.comment.trim()) return message.warning(`请填写「${row.report.submitterName}」汇报的评价理由`);
    reviews.push({ reportId: row.report.id, approved: row.approved, reviewComment: row.comment.trim() });
  }
  saving.value = true;
  try {
    await submitClosingReport({
      taskId: props.taskId,
      content: content.value,
      finished: finished.value,
      finishProgress: finished.value === 1 ? 100 : progress.value,
      reviews
    });
    emit('saved');
    emit('update:show', false);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="负责人结项汇报"
    style="width: 820px"
    @update:show="v => emit('update:show', v)"
  >
    <NAlert v-if="pending.length" type="warning" :bordered="false" style="margin-bottom: 12px">
      还有 {{ pending.length }} 条参与人汇报未评价，必须逐条填写「是否认可 + 理由」后才能提交结项。
    </NAlert>

    <NGrid :cols="2" :x-gap="16" responsive="screen" item-responsive>
      <NGi span="2">
        <RichTextEditor v-model="content" :height="160" placeholder="整体完成情况说明（完成了什么、交付了什么、遗留什么）" />
      </NGi>
      <NGi span="2 m:1">
        <NRadioGroup v-model:value="finished">
          <NRadio :value="1">任务已完成（结项）</NRadio>
          <NRadio :value="0">尚未完成</NRadio>
        </NRadioGroup>
      </NGi>
      <NGi span="2 m:1">
        <NSpace align="center" :wrap="false">
          <span style="font-size: 13px; white-space: nowrap">整体完成度</span>
          <NInputNumber v-model:value="progress" :min="0" :max="100" :precision="0" :disabled="progressDisabled" size="small" style="width: 110px" />
        </NSpace>
      </NGi>
    </NGrid>

    <NDivider style="margin: 12px 0" />
    <NText depth="3" style="font-size: 13px">对参与人汇报的评价（{{ memberReports.length }} 条）</NText>

    <NEmpty v-if="!rows.length" description="暂无参与人汇报，可直接结项" style="margin-top: 16px" />
    <div v-for="row in rows" :key="row.report.id" style="border: 1px solid #efeff5; border-radius: 6px; padding: 10px 12px; margin-top: 10px">
      <NSpace align="center" :wrap="false" style="margin-bottom: 6px">
        <NTag size="small" :bordered="false">{{ row.report.submitterName }}</NTag>
        <NText depth="3" style="font-size: 12px">{{ row.report.submitTime }}</NText>
        <NTag v-if="row.report.reviewApproved != null" size="small" :bordered="false" :type="row.report.reviewApproved ? 'success' : 'warning'">
          已评价·{{ row.report.reviewApproved ? '认可' : '不认可' }}（可修改）
        </NTag>
        <NTag v-else size="small" type="error" :bordered="false">待评价</NTag>
      </NSpace>
      <NText depth="2" style="font-size: 13px">{{ row.report.title || '（无正文）' }}</NText>
      <NSpace align="center" :wrap="false" style="margin-top: 8px">
        <NRadioGroup v-model:value="row.approved" size="small">
          <NRadio :value="true">认可</NRadio>
          <NRadio :value="false">不认可</NRadio>
        </NRadioGroup>
        <NInput v-model:value="row.comment" size="small" placeholder="评价理由（认可也要写理由）" style="flex: 1" />
      </NSpace>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">{{ finished === 1 ? '评价并提交结项' : '提交结项汇报' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
