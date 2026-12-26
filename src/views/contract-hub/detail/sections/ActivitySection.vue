<script setup lang="ts">
/**
 * 详情分区：动态与审计
 *
 * 依赖：ContractDetail.activities
 * 被依赖：详情编排页
 * 约束：全量操作时间轴；敏感字段变更（audited）单独高亮并展示 before/after；
 *       时间倒序，不写死"张三/李四"。
 */
import { computed } from 'vue';
import type { ContractDetail } from '../../model/types';

const props = defineProps<{ detail: ContractDetail }>();

const showAudit = defineModel<'all' | 'audit'>('view', { default: 'all' });

const activities = computed(() =>
  showAudit.value === 'audit' ? props.detail.activities.filter(a => a.audited) : props.detail.activities
);
const auditCount = computed(() => props.detail.activities.filter(a => a.audited).length);
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">操作时间轴</h3>
        <div class="view-switch">
          <button type="button" :class="{ active: showAudit === 'all' }" @click="showAudit = 'all'">全部动态</button>
          <button type="button" :class="{ active: showAudit === 'audit' }" @click="showAudit = 'audit'">
            审计记录 {{ auditCount }}
          </button>
        </div>
      </div>
      <div class="timeline">
        <div v-for="a in activities" :key="a.id" class="timeline-item" :class="{ audited: a.audited }">
          <div class="timeline-dot" />
          <div class="timeline-body">
            <div class="timeline-head">
              <strong>{{ a.action }}</strong>
              <span class="ch-num">{{ a.date }}</span>
              <span class="actor">{{ a.actor }}</span>
            </div>
            <p class="timeline-detail">{{ a.detail }}</p>
            <div v-if="a.audited" class="audit-diff">
              <span class="diff-field">{{ a.field }}</span>
              <span class="diff-before">{{ a.before }}</span>
              <span class="diff-arrow">→</span>
              <span class="diff-after">{{ a.after }}</span>
              <span class="audit-badge">敏感字段变更</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.view-switch {
  display: flex;
  gap: 4px;
}
.view-switch button {
  padding: 5px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: transparent;
  color: var(--ch-muted);
  font-size: 12px;
  cursor: pointer;
}
.view-switch button.active {
  border-color: var(--ch-primary);
  background: var(--ch-primary-soft);
  color: var(--ch-primary);
}
.timeline {
  display: flex;
  flex-direction: column;
}
.timeline-item {
  position: relative;
  display: flex;
  gap: 14px;
  padding-bottom: 18px;
}
.timeline-item:not(:last-child)::before {
  position: absolute;
  top: 12px;
  bottom: 0;
  left: 4px;
  width: 1px;
  background: var(--ch-border-soft);
  content: '';
}
.timeline-dot {
  position: relative;
  z-index: 1;
  width: 9px;
  height: 9px;
  flex: 0 0 auto;
  margin-top: 4px;
  border: 2px solid var(--ch-surface);
  border-radius: 50%;
  background: var(--ch-border);
}
.timeline-item.audited .timeline-dot {
  background: var(--ch-warning);
}
.timeline-body {
  flex: 1;
  min-width: 0;
}
.timeline-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 13px;
}
.timeline-head strong {
  color: var(--ch-text);
}
.timeline-head span {
  color: var(--ch-muted);
  font-size: 11px;
}
.timeline-head .actor {
  margin-left: auto;
}
.timeline-detail {
  margin: 6px 0 0;
  color: var(--ch-text-2);
  font-size: 12px;
}
.audit-diff {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  font-size: 12px;
}
.diff-field {
  color: var(--ch-muted);
}
.diff-before {
  color: var(--ch-text-2);
  text-decoration: line-through;
}
.diff-arrow {
  color: var(--ch-faint);
}
.diff-after {
  color: var(--ch-text);
  font-weight: 600;
}
.audit-badge {
  margin-left: auto;
  color: var(--ch-warning);
  font-size: 11px;
}
</style>
