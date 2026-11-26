<script setup lang="ts">
// 20261127-chenweihua：总览右栏「最近通知」前 5 条，点击进通知中心处理
import { useRouter } from 'vue-router';
import type { PmNotification } from '@/types/api/pm';
import { fmtTime, notificationTargetLabel } from './pmData';

defineProps<{ notices: PmNotification[]; loading: boolean; error: boolean }>();
const emit = defineEmits<{ (e: 'retry'): void }>();
const router = useRouter();

function goCenter() {
  router.push('/pm/notifications');
}
</script>

<template>
  <div class="pv-panel">
    <div class="pv-panel-head">
      <h3 class="pv-panel-title">最近通知</h3>
      <button type="button" class="pv-link" @click="goCenter">全部 →</button>
    </div>

    <NAlert v-if="error" type="error" title="通知加载失败">
      <button type="button" class="pv-link" @click="emit('retry')">重试</button>
    </NAlert>
    <NSpin v-else :show="loading" size="small">
      <p v-if="!loading && !notices.length" class="notice-empty">暂无通知</p>
      <button v-for="n in notices" :key="n.id" type="button" class="pv-row" @click="goCenter">
        <span class="notice-dot" :class="{ unread: n.isRead === '0' }" />
        <span class="pv-row-main">
          <strong>{{ n.title || notificationTargetLabel(n.targetType) }}</strong>
          <span>{{ n.content || '' }} {{ fmtTime(n.createTime) }}</span>
        </span>
      </button>
    </NSpin>
  </div>
</template>

<style scoped>
.notice-empty {
  margin: 0;
  padding: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.notice-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-border);
}
.notice-dot.unread {
  background: var(--pv-primary);
}
.pv-row-main {
  flex: 1 1 auto;
}
</style>
