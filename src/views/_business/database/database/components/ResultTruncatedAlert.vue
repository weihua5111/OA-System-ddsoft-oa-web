<script setup lang="ts">
/**
 * 20261013-chenweihua: 结果截断提示条（FE4.2）
 *
 * <p>🔴 这个组件存在的理由是一条运维事故链：B0 的分页接口硬上限 50000 行，
 * 触及上限时后端把 {@code total} 置为 {@code -1}（未知）并返回 {@code truncated=true}。
 * 如果前端不提示，用户会以为屏幕上这 50 万行表格就是全部数据，
 * 然后基于「已经看全了」的错觉做决策 —— 这是<b>比报错更危险</b>的失败方式。</p>
 *
 * <p>因此本组件的规则：{@code truncated=true} 时<b>必须</b>显示，
 * 且文案必须说清「只展示了前 N 条」而不是含糊地说「结果过多」。</p>
 */
import { computed } from 'vue';
import { NAlert, NButton, NSpace } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  shownRows: 0,
  truncatedRows: null,
  loading: false
});

const emit = defineEmits<{ (e: 'refine'): void }>();

interface Props {
  /** 后端返回的 truncated 标志 */
  truncated: boolean;
  /** 已展示的行数 */
  shownRows?: number;
  /**
   * 被截断掉的行数。
   * `-1` 表示确切行数未知（驱动只告诉我们「还有更多」），此时不能编造具体数字。
   */
  truncatedRows?: number | null;
  /** 重新查询中 */
  loading?: boolean;
}

/** 后端硬上限，与 SqlEditorServiceImpl.MAX_RESULT_ROWS 一致 */
const HARD_LIMIT = 50000;

/** 截断的确切行数；未知时为 null */
const exactTruncated = computed(() => {
  const n = props.truncatedRows;
  if (n === null || n === undefined) return null;
  return n > 0 ? n : null;
});

/**
 * 提示文案
 *
 * <p>刻意区分「确切知道漏了多少」与「只知道还有更多」两种说法 ——
 * 后者如果说成具体数字就是撒谎，运维排查时会被这句话带偏。</p>
 */
const message = computed(() => {
  const shown = props.shownRows > 0 ? props.shownRows : HARD_LIMIT;
  if (exactTruncated.value !== null) {
    return `结果已截断：仅显示前 ${shown} 行，另有 ${exactTruncated.value} 行未返回（共 ${shown + exactTruncated.value} 行）。建议用 LIMIT / WHERE 缩小范围。`;
  }
  return `结果过多，已截断：仅显示前 ${shown} 行，实际总行数未知（已达到 ${HARD_LIMIT} 行上限）。建议用 LIMIT / WHERE 缩小范围后重新查询。`;
});
</script>

<template>
  <NAlert v-if="truncated" type="warning" :show-icon="true" class="truncated-alert">
    <div class="alert-body">
      <span>{{ message }}</span>
      <NSpace size="small">
        <NButton size="tiny" :loading="loading" @click="emit('refine')">用条件缩小范围</NButton>
      </NSpace>
    </div>
  </NAlert>
</template>

<style scoped>
.truncated-alert {
  margin-bottom: 12px;
}

.alert-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
}
</style>
