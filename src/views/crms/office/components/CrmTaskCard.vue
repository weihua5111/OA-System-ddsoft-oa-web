<script setup lang="ts">
/**
 * 任务卡片（原型《任务管理》的列表形态）
 *
 * 20261027-chenweihua：原型的任务列表**不是表格，而是横向卡片流** ——
 * 一张卡片一行，六个格子：开始时间 / 任务标题 / 负责人员 / 任务状态 /
 * 紧要程度 / 完成进度（进度条 + 百分比），最右一个「详情」按钮。
 * 这一版按原型改成卡片形态（早先的版本是表格，结构对不上）。
 *
 * <p>20261123-chenweihua：紧要程度已接真值（fe_crm_task.priority）；
 * 完成进度后端仍无 progress 列 —— 只给能算出来的（已完成 100% / 未开始 0%），
 * 其余状态显示「—」并把进度条画成未定态，不编一个 50% 出来。
 */
import { computed } from 'vue';
import { NButton, NProgress } from 'naive-ui';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmTask } from '@/types/api/crms';

interface Props {
  task: CrmTask;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  detail: [task: CrmTask];
}>();

/** 状态点的颜色类（不用内联 style —— 仓库的 eslint 规则拦内联样式） */
const statusClass = computed(() => {
  switch (props.task.status) {
    case 'finished':
      return 'crm-task-card__dot--success';
    case 'doing':
      return 'crm-task-card__dot--warning';
    case 'timeout':
      return 'crm-task-card__dot--error';
    case 'unfinished':
      return 'crm-task-card__dot--warning';
    default:
      return 'crm-task-card__dot--info';
  }
});

/**
 * 状态文案：进行中 / 已超时 带耗时。
 *
 * 20261027-chenweihua：原型的状态标签后面跟着「(耗时3小时10分)」，
 * 耗时 = 现在 - 开始时间（进行中）/ 结束时间 - 开始时间（已超时）。
 */
const statusText = computed(() => {
  const label = crmLabel(CRM_TASK_STATUS_LABEL, props.task.status);
  const start = props.task.startTime ? new Date(props.task.startTime).getTime() : 0;
  if (!start) return label;
  const end = props.task.finishTime ? new Date(props.task.finishTime).getTime() : Date.now();
  const minutes = Math.max(0, Math.floor((end - start) / 60000));
  const hours = Math.floor(minutes / 60);
  const cost = `${hours}小时${minutes % 60}分`;
  if (props.task.status === 'doing') return `${label}(耗时${cost})`;
  if (props.task.status === 'timeout') return `${label}(耗时${cost})`;
  return label;
});

/** 完成进度：只有能算出来的才给数 */
const progress = computed<number | null>(() => {
  if (props.task.status === 'finished') return 100;
  if (props.task.status === 'not_started') return 0;
  return null;
});
</script>

<template>
  <div class="crm-task-card">
    <div class="crm-task-card__cell crm-task-card__cell--time">
      <div class="crm-task-card__label">开始时间</div>
      <div class="crm-task-card__value">{{ formatCrmDateTime(props.task.startTime) }}</div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--title">
      <div class="crm-task-card__label">任务标题</div>
      <div class="crm-task-card__value">{{ formatCrmText(props.task.title) }}</div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--owner">
      <div class="crm-task-card__label">负责人员</div>
      <div class="crm-task-card__value">
        <span class="crm-task-card__avatar">👤</span>
        {{ formatCrmText(props.task.ownerName) }}
      </div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--status">
      <div class="crm-task-card__label">任务状态</div>
      <div class="crm-task-card__value">
        <span class="crm-task-card__dot" :class="statusClass" />
        {{ statusText }}
      </div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--priority">
      <div class="crm-task-card__label">紧要程度</div>
      <div class="crm-task-card__value">{{ formatCrmText(props.task.priority) }}</div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--progress">
      <div class="crm-task-card__label">完成进度</div>
      <div class="crm-task-card__value crm-task-card__progress">
        <NProgress
          type="line"
          :percentage="progress ?? 0"
          :show-indicator="false"
          :status="progress === null ? 'default' : 'success'"
          :height="8"
        />
        <span class="crm-task-card__percent">{{ progress === null ? '—' : `${progress}%` }}</span>
      </div>
    </div>

    <div class="crm-task-card__cell crm-task-card__cell--action">
      <NButton size="small" @click="emit('detail', props.task)">详情</NButton>
    </div>
  </div>
</template>

<style scoped>
.crm-task-card {
  display: grid;
  grid-template-columns: 160px minmax(180px, 1.4fr) 140px 200px 100px minmax(160px, 1fr) 80px;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;

  /* 20261123-chenweihua：--n-border-color / --n-color-hover 是 Naive 组件级内联变量，
     本卡片是普通 div 取不到，原分隔线与 hover 底整条失效；
     改用全局令牌 --line-color / --hover-strong（明暗主题自适应）。 */
  border-bottom: 1px solid var(--line-color);
}

.crm-task-card:hover {
  background: var(--hover-strong);
}

.crm-task-card__label {
  font-size: 12px;
  opacity: 0.6;
}

.crm-task-card__value {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  margin-top: 4px;
}

.crm-task-card__avatar {
  font-size: 14px;
}

.crm-task-card__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  background: rgb(var(--n-color-info));
}

.crm-task-card__dot--success {
  background: rgb(var(--n-color-success));
}

.crm-task-card__dot--warning {
  background: rgb(var(--n-color-warning));
}

.crm-task-card__dot--error {
  background: rgb(var(--n-color-error));
}

.crm-task-card__dot--info {
  background: rgb(var(--n-color-info));
}

.crm-task-card__progress {
  gap: 8px;
}

.crm-task-card__percent {
  min-width: 34px;
  font-size: 12px;
}

.crm-task-card__cell--action {
  justify-self: end;
}
</style>
