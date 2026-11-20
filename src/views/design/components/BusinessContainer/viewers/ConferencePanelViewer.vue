<script setup lang="ts">
import { ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const activeTab = ref('pending');
const meetingList = ref([
  { id: 1, title: '项目评审会议', time: '10:00', room: '会议室A', status: '待开始' },
  { id: 2, title: '周例会', time: '14:00', room: '会议室B', status: '待开始' },
  { id: 3, title: '技术分享', time: '16:00', room: '会议室C', status: '已结束' }
]);
</script>

<template>
  <div class="conference-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '会议管理' }}</span>
      <ElButton size="small" type="primary">新建会议</ElButton>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab">
        <ElTabPane label="全部" name="all"></ElTabPane>
        <ElTabPane label="待开始" name="pending">
          <div v-for="m in meetingList" :key="m.id" class="meeting-item">
            <div class="meeting-info">
              <div class="meeting-title">{{ m.title }}</div>
              <div class="meeting-meta">
                <span>
                  <ElIcon><Clock /></ElIcon>
                  {{ m.time }}
                </span>
                <span>
                  <ElIcon><Location /></ElIcon>
                  {{ m.room }}
                </span>
              </div>
            </div>
            <ElTag size="small" :type="m.status === '待开始' ? 'primary' : 'success'">{{ m.status }}</ElTag>
          </div>
        </ElTabPane>
        <ElTabPane label="已结束" name="ended"></ElTabPane>
      </ElTabs>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.conference-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.panel-content {
  padding: 12px 16px;
}
.meeting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}
.meeting-title {
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.meeting-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
</style>
