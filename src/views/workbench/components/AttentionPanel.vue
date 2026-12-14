<script setup lang="ts">
// 重点关注把项目红级风险、OKR 风险目标、逾期任务与最近通知收在一处，点击通知直达原对象。
import type { PmNotification, PmRisk } from '@/types/api/pm';

defineProps<{
  risks: PmRisk[];
  notices: PmNotification[];
  okrRiskCount: number | null;
  overdueCount: number;
  loading: boolean;
}>();

const emit = defineEmits<{
  (e: 'openNotice', notice: PmNotification): void;
  (e: 'all'): void;
}>();

defineOptions({ name: 'WorkbenchAttentionPanel' });

function shortTime(value?: string): string {
  return value ? value.slice(5, 16) : '';
}
</script>

<template>
  <section class="iw-panel">
    <div class="iw-panel-head">
      <h3 class="iw-panel-title">重点关注</h3>
      <button type="button" class="iw-link" @click="emit('all')">通知中心 →</button>
    </div>

    <div class="iw-stat-grid">
      <div class="iw-stat">
        <span class="iw-stat-label">项目高风险</span>
        <strong class="iw-stat-value">{{ risks.length }}</strong>
      </div>
      <div class="iw-stat">
        <span class="iw-stat-label">OKR 风险目标</span>
        <strong class="iw-stat-value">{{ okrRiskCount === null ? '--' : okrRiskCount }}</strong>
      </div>
      <div class="iw-stat is-alert">
        <span class="iw-stat-label">逾期任务</span>
        <strong class="iw-stat-value">{{ overdueCount }}</strong>
      </div>
    </div>

    <NAlert v-if="!risks.length && !notices.length && !loading" type="info" title="当前没有需要关注的风险或消息" />

    <template v-else>
      <div class="iw-panel-subhead">风险分析</div>
      <div v-if="!risks.length" class="iw-empty">暂无项目高风险项</div>
      <div v-for="risk in risks.slice(0, 4)" :key="risk.id" class="iw-risk-row">
        <span class="iw-risk-level">{{ risk.level || '高风险' }}</span>
        <span class="iw-risk-text">{{ risk.description }}</span>
      </div>

      <div class="iw-panel-subhead">我的消息</div>
      <p v-if="!notices.length" class="iw-empty">暂无消息</p>
      <button
        v-for="notice in notices.slice(0, 5)"
        :key="notice.id"
        type="button"
        class="iw-row"
        @click="emit('openNotice', notice)"
      >
        <span class="iw-dot" :class="{ 'is-unread': notice.isRead === '0' }" />
        <span class="iw-row-main">
          <strong>{{ notice.title || '项目通知' }}</strong>
          <span>{{ notice.content || '' }}</span>
        </span>
        <span class="iw-row-side">{{ shortTime(notice.createTime) }}</span>
      </button>
    </template>
  </section>
</template>

<style scoped>
.iw-panel-subhead {
  margin: 14px 0 4px;
  font-size: 13px;
  font-weight: 600;
}
</style>
