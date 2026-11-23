<script setup lang="ts">
/**
 * Redis缓存视图
 * j前端参考: redisCache.vue
 *
 * 功能说明：
 * 1. Redis缓存信息展示
 * 2. 缓存管理
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NProgress, NStatistic, NTag, useMessage } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const message = useMessage();
const loading = ref(false);

const cacheInfo = ref({
  usedMemory: 1024,
  maxMemory: 4096,
  connectedClients: 15,
  totalCommands: 1000000,
  hitRate: 95.5
});

function handleRefresh() {
  message.success('刷新成功');
}

onMounted(() => {
  // 加载缓存信息
});
</script>

<template>
  <div class="redis-cache-view">
    <NCard title="Redis缓存" :bordered="false" style="border-radius: 8px">
      <template #header-extra>
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </template>

      <NGrid :cols="3" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
        <NGi>
          <div class="stat-card">
            <div class="stat-label">已用内存</div>
            <div class="stat-value">{{ cacheInfo.usedMemory }} MB</div>
            <NProgress
              type="line"
              :percentage="Math.round((cacheInfo.usedMemory / cacheInfo.maxMemory) * 100)"
              :height="8"
              status="warning"
            />
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <div class="stat-label">最大内存</div>
            <div class="stat-value">{{ cacheInfo.maxMemory }} MB</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <div class="stat-label">连接客户端</div>
            <div class="stat-value">{{ cacheInfo.connectedClients }}</div>
          </div>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGi>
          <div class="stat-card">
            <div class="stat-label">总命令数</div>
            <div class="stat-value">{{ formatNumber(cacheInfo.totalCommands) }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <div class="stat-label">命中率</div>
            <div class="stat-value success">{{ cacheInfo.hitRate }}%</div>
            <NProgress type="line" :percentage="cacheInfo.hitRate" :height="8" status="success" />
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.redis-cache-view {
  padding: 16px;
}

.stat-card {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  margin-bottom: 12px;
}

.stat-value.success {
  color: #18a058;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
