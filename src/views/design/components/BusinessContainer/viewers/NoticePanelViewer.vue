<script setup lang="ts">
import { ref } from 'vue';
import { Bell, Calendar, Document, Megaphone, Trophy, Warning } from '@element-plus/icons-vue';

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

interface Notice {
  id: number;
  title: string;
  content: string;
  dept: string;
  time: string;
  icon: string;
  bgColor: string;
  isNew: boolean;
}

const noticeList = ref<Notice[]>([
  {
    id: 1,
    title: '关于2024年五一劳动节放假安排的通知',
    content: '根据国家法定节假日规定，现将2024年五一劳动节放假安排通知如下...',
    dept: '行政部',
    time: '2024-04-15',
    icon: 'Calendar',
    bgColor: '#1890ff',
    isNew: true
  },
  {
    id: 2,
    title: '公司办公系统升级维护公告',
    content: '为提升系统性能，我司将于本周日凌晨进行系统升级维护...',
    dept: 'IT部',
    time: '2024-04-14',
    icon: 'Document',
    bgColor: '#52c41a',
    isNew: true
  },
  {
    id: 3,
    title: '关于开展2024年度员工体检的通知',
    content: '为保障员工身体健康，公司将于5月份组织全体员工进行年度体检...',
    dept: '人力资源部',
    time: '2024-04-13',
    icon: 'Bell',
    bgColor: '#fa8c16',
    isNew: false
  },
  {
    id: 4,
    title: '财务报销制度调整通知',
    content: '为规范财务报销流程，现对部分报销制度进行调整，请各部门知悉...',
    dept: '财务部',
    time: '2024-04-12',
    icon: 'Warning',
    bgColor: '#f5222d',
    isNew: false
  },
  {
    id: 5,
    title: '2024年度优秀员工评选结果公示',
    content: '经各部门推荐及评审委员会审议，现公布2024年度优秀员工评选结果...',
    dept: '人力资源部',
    time: '2024-04-10',
    icon: 'Trophy',
    bgColor: '#faad14',
    isNew: false
  }
]);

const handleClick = (notice: Notice) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="notice-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '公司公告' }}</span>
      <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
        {{ builtinMore?.text || '更多' }}
        <i class="el-icon-arrow-right"></i>
      </ElButton>
    </div>
    <div class="panel-content">
      <div class="notice-list">
        <div
          v-for="notice in noticeList"
          :key="notice.id"
          class="notice-item"
          role="button"
          tabindex="0"
          @click="handleClick(notice)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="notice-icon" :style="{ background: notice.bgColor }">
            <ElIcon :size="18"><component :is="notice.icon" /></ElIcon>
          </div>
          <div class="notice-body">
            <div class="notice-title">{{ notice.title }}</div>
            <div class="notice-content">{{ notice.content }}</div>
            <div class="notice-footer">
              <span class="notice-dept">{{ notice.dept }}</span>
              <span class="notice-time">{{ notice.time }}</span>
            </div>
          </div>
          <ElTag v-if="notice.isNew" type="danger" size="small" effect="dark">NEW</ElTag>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.notice-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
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
  font-size: 16px;
}
.panel-content {
  padding: 8px 16px;
}
.notice-list {
  max-height: 360px;
  overflow-y: auto;
}
.notice-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.notice-item:hover {
  background: #f9fafb;
}
.notice-item:last-child {
  border-bottom: none;
}
.notice-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: #fff;
  flex-shrink: 0;
}
.notice-body {
  flex: 1;
  min-width: 0;
}
.notice-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.notice-content {
  font-size: 13px;
  color: #666;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-footer {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
.notice-dept {
  color: #1890ff;
}
</style>
