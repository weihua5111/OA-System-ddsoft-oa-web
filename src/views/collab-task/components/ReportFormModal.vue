<script setup lang="ts">
/**
 * 参与人「完成情况汇报」表单（20261023-chenweihua）
 *
 * 字段严格按需求设计：工作事项 / 说明（富文本）/ 是否完成任务 / 未完成时的完成百分比 /
 * 实际投入工时 / 遇到什么问题 / 如何解决 / 需要什么支持 / 下一步工作。
 * 后端 collab_task_report 已为这些字段各建一列（见 V20261023_01 迁移），
 * 故这里逐项上送而不是把一切都塞进 content，便于「汇报次数、是否完成、是否超时」统计。
 * 传入 report 表示修改自己尚未被评价的汇报（走 /oa/task/report/update）。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { submitReport, updateReport } from '@/service/api/collab-task';
import type { ReportInput, ReportType, TaskReport } from '@/types/api/collab-task';
import { REPORT_TYPE_LABEL } from '@/types/api/collab-task';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

const props = defineProps<{ show: boolean; taskId: string; report?: TaskReport | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const saving = ref(false);

/** 表单态：文本项统一用空串而非 undefined，避免双向绑定写入 undefined 触发组件受控异常 */
function blank() {
  return {
    type: 'DAILY' as ReportType,
    workDate: '',
    workItems: '',
    content: '',
    finished: 0 as 0 | 1,
    finishProgress: 0,
    actualHours: undefined as number | undefined,
    problems: '',
    solutions: '',
    supports: '',
    nextPlan: ''
  };
}

const form = ref(blank());

/** 已完成时完成度恒为 100，避免两处口径不一致 */
const progressDisabled = computed(() => form.value.finished === 1);

watch(
  () => props.show,
  show => {
    if (!show) return;
    const r = props.report;
    // 后端可选列可能为 null，回填时统一兜底成表单态（文本空串 / 数值 0），
    // 否则 NInput、NInputNumber 收到 undefined 会退化成非受控输入。
    form.value = r
      ? {
          type: r.type,
          workDate: r.workDate || '',
          workItems: r.workItems || '',
          content: r.content || '',
          finished: (r.finished ?? 0) as 0 | 1,
          finishProgress: r.finishProgress ?? 0,
          actualHours: r.actualHours ?? undefined,
          problems: r.problems || '',
          solutions: r.solutions || '',
          supports: r.supports || '',
          nextPlan: r.nextPlan || ''
        }
      : blank();
  }
);

/** 富文本空判断：去掉标签后无字符即视为没写 */
function hasText(html?: string): boolean {
  return Boolean(
    String(html || '')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, '')
      .trim()
  );
}

async function save() {
  if (!hasText(form.value.content)) return message.warning('请填写完成情况说明');
  const f = form.value;
  const text = (v: string) => v.trim() || undefined;
  const payload: ReportInput = {
    taskId: props.taskId,
    type: f.type,
    content: f.content,
    workItems: text(f.workItems),
    finished: f.finished,
    finishProgress: f.finished === 1 ? 100 : f.finishProgress,
    actualHours: f.actualHours,
    problems: text(f.problems),
    solutions: text(f.solutions),
    supports: text(f.supports),
    nextPlan: text(f.nextPlan),
    workDate: f.workDate || undefined
  };
  saving.value = true;
  try {
    if (props.report) await updateReport(props.report.id, payload);
    else await submitReport(payload);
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
    :title="report ? '修改完成情况汇报' : '提交完成情况汇报'"
    style="width: 760px"
    @update:show="v => emit('update:show', v)"
  >
    <!-- 20261120：y-gap 补上下间距，各行输入组件不再上下贴边（x-gap 只管左右） -->
    <NGrid :cols="2" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
      <NGi span="2 m:1">
        <NDatePicker
          v-model:formatted-value="form.workDate"
          value-format="yyyy-MM-dd"
          type="date"
          clearable
          placeholder="归属工作日"
          style="width: 100%"
        />
      </NGi>
      <NGi span="2 m:1">
        <NSelect
          v-model:value="form.type"
          :options="
            (Object.entries(REPORT_TYPE_LABEL) as [string, string][]).map(([v, l]) => ({
              label: l,
              value: v as ReportType
            }))
          "
        />
      </NGi>
      <NGi span="2">
        <NInput
          v-model:value="form.workItems"
          type="textarea"
          :rows="2"
          placeholder="本周期完成的工作事项（一行一条）"
        />
      </NGi>
      <NGi span="2">
        <RichTextEditor v-model="form.content" :height="180" placeholder="完成情况说明（支持加粗、列表、粘贴截图）" />
      </NGi>
      <NGi span="2 m:1">
        <NRadioGroup v-model:value="form.finished">
          <NRadio :value="0">未完成</NRadio>
          <NRadio :value="1">已完成</NRadio>
        </NRadioGroup>
      </NGi>
      <NGi span="2 m:1">
        <NSpace align="center" :wrap="false">
          <span style="font-size: 13px; white-space: nowrap">完成度</span>
          <NInputNumber
            v-model:value="form.finishProgress"
            :min="0"
            :max="100"
            :precision="0"
            :disabled="progressDisabled"
            size="small"
            style="width: 110px"
          />
          <span style="font-size: 13px; white-space: nowrap">实际投入</span>
          <NInputNumber v-model:value="form.actualHours" :min="0" :precision="0" size="small" style="width: 110px" />
          <span style="font-size: 13px">h</span>
        </NSpace>
      </NGi>
      <NGi span="2 m:1">
        <NInput v-model:value="form.problems" type="textarea" :rows="2" placeholder="遇到什么问题" />
      </NGi>
      <NGi span="2 m:1">
        <NInput v-model:value="form.solutions" type="textarea" :rows="2" placeholder="如何解决" />
      </NGi>
      <NGi span="2 m:1">
        <NInput v-model:value="form.supports" type="textarea" :rows="2" placeholder="需要什么支持" />
      </NGi>
      <NGi span="2 m:1">
        <NInput v-model:value="form.nextPlan" type="textarea" :rows="2" placeholder="下一步的工作" />
      </NGi>
    </NGrid>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">{{ report ? '保存修改' : '提交汇报' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
