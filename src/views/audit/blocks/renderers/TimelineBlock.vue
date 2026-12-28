<script setup lang="ts">
// 20261227-chenweihua：W4 timeline 块 —— 操作/运行轨迹，at/actor/action/detail 全部可见。
import { computed } from 'vue';
import type { TimelineBlock, TimelineItem } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { formatDateTime } from '../block-utils';

const props = withDefaults(
  defineProps<{
    block: TimelineBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const messages = computed(() => getBlockMessages(props.locale));
const items = computed<TimelineItem[]>(() => props.block.data?.items ?? []);

/** D-WB-06：展示本地可读时间，原始 ISO 保留在 title/datetime。 */
function displayAt(at: string): string {
  return formatDateTime(at) || at;
}
</script>

<template>
  <div class="ab-block-body ab-timeline-block">
    <ol v-if="items.length" class="ab-timeline" :aria-label="messages.common.timeline">
      <li v-for="(item, index) in items" :key="`${item.at}-${index}`" class="ab-timeline-item">
        <div class="ab-timeline-head">
          <time class="ab-timeline-at" :datetime="item.at" :title="item.at">{{ displayAt(item.at) }}</time>
          <span class="ab-timeline-actor">{{ item.actor }}</span>
          <span class="ab-timeline-action">{{ item.action }}</span>
        </div>
        <p class="ab-timeline-detail">{{ item.detail }}</p>
        <dl
          v-if="item.applicant || item.approver || item.result"
          class="ab-timeline-approval"
          data-timeline-approval="true"
        >
          <div v-if="item.applicant" class="ab-timeline-approval-item">
            <dt>{{ messages.block.timelineApplicant }}</dt>
            <dd data-timeline-field="applicant">{{ item.applicant }}</dd>
          </div>
          <div v-if="item.approver" class="ab-timeline-approval-item">
            <dt>{{ messages.block.timelineApprover }}</dt>
            <dd data-timeline-field="approver">{{ item.approver }}</dd>
          </div>
          <div v-if="item.result" class="ab-timeline-approval-item">
            <dt>{{ messages.block.timelineResult }}</dt>
            <dd data-timeline-field="result">{{ item.result }}</dd>
          </div>
        </dl>
        <span v-if="item.objectId" class="ab-timeline-object">{{ item.objectId }}</span>
      </li>
    </ol>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-timeline-block {
  min-width: 0;
}
.ab-timeline-approval {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 6px 0 0;
  padding: 6px 10px;
  border-radius: var(--pv-radius-sm, 6px);
  background: var(--pv-fill, rgba(31, 35, 41, 0.04));
}
.ab-timeline-approval-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-size: 12.5px;
}
.ab-timeline-approval-item dt {
  color: var(--pv-muted, #8a919f);
  flex: 0 0 auto;
}
.ab-timeline-approval-item dd {
  margin: 0;
  color: var(--pv-text-2, #4e5969);
  overflow-wrap: anywhere;
}
</style>
