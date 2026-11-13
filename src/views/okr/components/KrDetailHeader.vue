<script setup lang="ts">
/**
 * OKR · KR 详情页头部（标识区 + 三值 + 达成度 + 写操作入口）
 *
 * 20261106-chenweihua：从 key-result/detail.vue 拆出，为的是让详情页守住
 * 「新增 .vue ≤500 行」的规范线；拆出来后它只做展示与派发，不碰任何写接口。
 *
 * 两条口径写在这里而不是调用方：
 * - 达成度取后端 `progress` 列（打卡后由服务层重算），前端不由三值反推；
 * - 打卡周次要钳进 [1, weekCount]，判据与详情页共用 `clampedCycleWeek`，两处不能各算各的。
 */
import { computed } from 'vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import OkrAttachList from '@/views/okr/components/OkrAttachList.vue';
import { clampedCycleWeek } from '@/views/okr/utils/cycle';
import { PLACEHOLDER, enumLabel, formatDate, formatMetricValue, formatWeight } from '@/views/okr/utils/format';
import { krProgressPercent } from '@/views/okr/utils/score';
import { KR_DIRECTION_LABEL, KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type { OkrCheckin, OkrCycle, OkrKeyResult, OkrObjective } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    kr: OkrKeyResult;
    /** 所属目标：仅作面包屑，取不到为 null */
    objective?: OkrObjective | null;
    /** 所属周期：周次与时间进度的来源 */
    cycle?: OkrCycle | null;
    /** 最近一次打卡；无打卡时显示「尚未打卡」而不是猜信心度 */
    latestCheckin?: OkrCheckin | null;
    /** 已关联任务数：只用于删除确认里说清「不会被一并清理」 */
    taskCount?: number;
    /** 周期已归档：隐藏编辑/删除的可点状态 */
    readOnly?: boolean;
    /** 有写操作在途 */
    submitting?: boolean;
  }>(),
  { objective: null, cycle: null, latestCheckin: null, taskCount: 0, readOnly: false, submitting: false }
);

const emit = defineEmits<{
  (e: 'edit'): void;
  (e: 'remove'): void;
  (e: 'goObjective'): void;
  (e: 'back'): void;
}>();

const progress = computed(() => krProgressPercent(props.kr));

const weekInfo = computed(() => {
  const item = props.cycle;
  if (!item) return null;
  return clampedCycleWeek(item);
});

const cycleLineText = computed(() => {
  const info = weekInfo.value;
  const name = props.cycle?.cycleName ?? PLACEHOLDER;
  if (!info) return name;
  return `${name} · 第 ${info.cycleWeek}/${info.totalWeeks} 周 · 时间进度 ${info.timeProgress}%`;
});

function onConfirmRemove(): void {
  emit('remove');
}
</script>

<template>
  <div class="okr-kr-head">
    <div class="okr-kr-head__main">
      <!--
        20261113-chenweihua：标题与徽章行合并到同一行（徽章紧跟在标题文字后面）。
        原先是「徽章一行 + 标题一行」两行，头部白占一行高度；
        标题不设 flex-grow，徽章便贴着标题尾部而不是被推到行末。
      -->
      <div class="okr-kr-head__head-row">
        <h1 class="okr-kr-head__title">{{ kr.title }}</h1>
        <!--
          20261113-chenweihua：信心度紧跟标题。它是「这条 KR 现在靠不靠谱」的第一判断，
          原先放在右侧操作栏首行，和标题隔着整页宽度，读进度要先找半天；
          「尚未打卡」的兜底一起搬过来，两者是同一条信息的两种状态，不能分处两地。
        -->
        <ConfidenceTag v-if="latestCheckin" :confidence="latestCheckin.confidence" size="medium" />
        <span v-else class="okr-kr-head__unset">尚未打卡</span>
        <div class="okr-kr-head__badges">
          <StatusBadge :status="kr.status" />
          <span class="okr-kr-head__tag">{{ enumLabel(METRIC_TYPE_LABEL, kr.metricType) }}</span>
          <span class="okr-kr-head__tag">{{ enumLabel(KR_TYPE_LABEL, kr.krType) }}</span>
          <span class="okr-kr-head__tag">{{ enumLabel(KR_DIRECTION_LABEL, kr.direction) }}</span>
          <span class="okr-kr-head__tag">权重 {{ formatWeight(kr.weight) }}</span>
        </div>
      </div>
      <p v-if="kr.description" class="okr-kr-head__desc">{{ kr.description }}</p>
      <!-- 20261110-chenweihua：四级附件 —— KR 级附件就在说明下面一排点开，走站内统一预览弹窗 -->
      <OkrAttachList class="okr-kr-head__attach" :json="kr.attachJson" />
      <p class="okr-kr-head__meta">
        负责人 {{ kr.ownerName || PLACEHOLDER }} · 编号 {{ kr.krNo || PLACEHOLDER }} · 创建
        {{ formatDate(kr.createTime) }} · 更新 {{ formatDate(kr.updateTime) }}
      </p>
      <p class="okr-kr-head__meta">
        <NButton v-if="objective" text type="primary" size="small" @click="emit('goObjective')">
          目标：{{ objective.title }}
        </NButton>
        <span>{{ cycleLineText }}</span>
      </p>
      <div class="okr-kr-head__metrics">
        <div class="okr-kr-head__metric">
          <span class="okr-kr-head__metric-label">基线值</span>
          <span class="okr-kr-head__metric-value">{{ formatMetricValue(kr.startValue, kr.unit) }}</span>
        </div>
        <div class="okr-kr-head__metric">
          <span class="okr-kr-head__metric-label">目标值</span>
          <span class="okr-kr-head__metric-value">{{ formatMetricValue(kr.targetValue, kr.unit) }}</span>
        </div>
        <div class="okr-kr-head__metric">
          <span class="okr-kr-head__metric-label">当前值（仅打卡写入）</span>
          <span class="okr-kr-head__metric-value okr-kr-head__metric-value--current">
            {{ formatMetricValue(kr.currentValue, kr.unit) }}
          </span>
        </div>
        <ProgressRing :value="progress" :size="72" :stroke-width="7" label="达成度" />
      </div>
      <KrWeightBar
        class="okr-kr-head__weight"
        :weight="kr.weight"
        :achievement="progress"
        :start-value="kr.startValue"
        :target-value="kr.targetValue"
        :current-value="kr.currentValue"
        :direction="kr.direction"
      />
    </div>
    <div class="okr-kr-head__side">
      <NSpace>
        <NButton size="small" type="primary" :disabled="readOnly" @click="emit('edit')">编辑 KR</NButton>
        <NPopconfirm placement="left" @positive-click="onConfirmRemove">
          <template #trigger>
            <NButton size="small" type="error" :disabled="readOnly" :loading="submitting">删除</NButton>
          </template>
          后端为逻辑删除，只删这条 KR 本身：已关联的 {{ taskCount }} 个任务与历史打卡不会被清理。确认删除？
        </NPopconfirm>
        <NButton size="small" @click="emit('back')">返回</NButton>
      </NSpace>
      <p v-if="readOnly" class="okr-kr-head__locked">所属周期已归档，本页只读</p>
    </div>
  </div>
</template>

<style scoped>
.okr-kr-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-section);
}

.okr-kr-head__main {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

/* 标题 + 徽章同行容器 */
.okr-kr-head__head-row {
  display: flex;
  /* 徽章是带内边距的胶囊，用 center 比 baseline 更贴合（baseline 会让胶囊底边压过标题基线） */
  align-items: center;
  /* 极窄屏放不下时整段徽章折到第二行，不把胶囊逐个拆散 */
  flex-wrap: wrap;
  gap: 4px var(--okr-space-gap);
}

.okr-kr-head__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-field);
  /* 徽章总宽不参与压缩，压缩只发生在标题文字换行上 */
  flex: 0 0 auto;
}

.okr-kr-head__tag {
  padding: 2px 8px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-kr-head__title {
  margin: 0;
  /* 0 1 auto：不 grow（徽章紧贴标题尾部而非被推到行末），可收缩（过长自己折行） */
  flex: 0 1 auto;
  min-width: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-kr-head__desc,
.okr-kr-head__meta {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

/* 附件行贴着说明下面，与下一行 meta 之间留出与 meta 行距一致的呼吸空间 */
.okr-kr-head__attach {
  margin-top: 6px;
}

.okr-kr-head__metrics {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--okr-space-section);
}

.okr-kr-head__metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.okr-kr-head__metric-label {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-kr-head__metric-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-kr-head__metric-value--current {
  color: var(--okr-primary);
}

.okr-kr-head__weight {
  max-width: 420px;
}

.okr-kr-head__side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-kr-head__unset,
.okr-kr-head__locked {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-kr-head__locked {
  color: var(--okr-warning);
}
</style>
