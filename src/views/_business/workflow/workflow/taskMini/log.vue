<script setup lang="ts">
/**
 * TaskMini 日志组件
 * 对应j前端 taskMini/log.vue
 */
import { defineOptions } from 'vue';
import { NTimeline, NTimelineItem, NAvatar, NIcon } from 'naive-ui';

import type { TaskMiniLog } from '@/service/api/oa';

defineOptions({ name: 'TaskMiniLog' });

defineProps<{
  list: TaskMiniLog[];
}>();
</script>

<template>
  <div class="taskmini-log">
    <NTimeline v-if="list.length > 0">
      <NTimelineItem
        v-for="(item, index) in list"
        :key="index"
        :content="item.memo"
        :time="item.createDate"
      >
        <template #avatar>
          <NAvatar
            :size="24"
            :src="item.userId ? `/api/user/avatar/${item.userId}` : undefined"
          />
        </template>
        <div class="log-item">
          <span class="log-date">{{ item.createDate }}</span>
          <span class="log-user">{{ item.userName }}</span>
        </div>
        <div class="log-ip">
          IP：{{ item.loginIp }}
        </div>
      </NTimelineItem>
    </NTimeline>

    <div v-else class="no-data">
      暂无日志记录
    </div>
  </div>
</template>

<style scoped>
.taskmini-log {
  max-height: 500px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 4px;
}

.log-date {
  color: #909399;
  font-size: 12px;
}

.log-user {
  color: #1890ff;
}

.log-ip {
  color: #909399;
  font-size: 12px;
  margin-top: 4px;
}

.no-data {
  text-align: center;
  color: #909399;
  padding: 40px;
}
</style>
