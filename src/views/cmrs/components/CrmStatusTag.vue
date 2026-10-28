<script setup lang="ts">
/**
 * CRM 状态标签
 *
 * 20261026-chenweihua：
 * - 状态色按「语义」而不是按「枚举字典」决定 —— 同一个 code 在不同实体里含义可能不同，
 *   但「已通过/已完成」都该是绿色、「被否决/已失效」都该是红色。
 *   所以颜色表按 code 归组，label 由调用方从 label 表传入。
 * - 传不认识的 code 时退化为 default 色而不是报错：后端加枚举不该让前端整页崩掉。
 */
import { computed } from 'vue';

interface Props {
  /** 状态码 */
  code?: string | null;
  /** 状态文案（由调用方从 `src/types/api/cmrs.ts` 的 label 表取） */
  label?: string | null;
}

const props = defineProps<Props>();

/** 语义色表：code → Naive UI 的 tag type */
const COLOR_MAP: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  // 通用正向
  approved: 'success',
  finished: 'success',
  active: 'success',
  won: 'success',
  received: 'success',
  handled: 'success',
  sent: 'success',
  paid: 'success',
  delivered: 'success',
  converted: 'success',
  success: 'success',
  // 进行中
  approving: 'warning',
  doing: 'warning',
  following: 'warning',
  pending: 'warning',
  pending_audit: 'warning',
  pending_send: 'warning',
  partial: 'warning',
  delivering: 'warning',
  // 负向
  rejected: 'error',
  revoked: 'error',
  returned: 'error',
  lost: 'error',
  void: 'error',
  voided: 'error',
  failed: 'error',
  audit_failed: 'error',
  invalid: 'error',
  overdue: 'error',
  timeout: 'error',
  unfinished: 'error',
  // 中性/待办
  unsubmitted: 'default',
  draft: 'default',
  not_started: 'default',
  unhandled: 'default',
  new: 'info',
  potential: 'info',
  initial: 'info',
  open: 'info',
  potential_customer: 'info'
};

const tagType = computed(() => {
  if (!props.code) return 'default';
  return COLOR_MAP[props.code] ?? 'default';
});

const text = computed(() => props.label ?? props.code ?? '—');
</script>

<template>
  <NTag :type="tagType" size="small" :bordered="false">{{ text }}</NTag>
</template>

<style scoped></style>
