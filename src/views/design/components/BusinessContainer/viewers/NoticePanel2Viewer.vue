<script setup lang="ts">
import { ref } from 'vue';
import { Bell, Calendar, Document, Megaphone, Warning } from '@element-plus/icons-vue';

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
  publishTime: string;
  type: string;
  icon: string;
  color1: string;
  color2: string;
  isImportant: boolean;
  attachments?: string[];
}

const activeNames = ref<number>(1);

const topNotices = ref<Notice[]>([
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    content: '',
    dept: '',
    time: '2024-04-15',
    publishTime: '',
    type: '公司要闻',
    icon: 'Megaphone',
    color1: '#667eea',
    color2: '#764ba2',
    isImportant: true
  },
  {
    id: 2,
    title: '系统维护升级公告',
    content: '',
    dept: '',
    time: '2024-04-14',
    publishTime: '',
    type: '系统通知',
    icon: 'Bell',
    color1: '#f093fb',
    color2: '#f5576c',
    isImportant: false
  },
  {
    id: 3,
    title: '五一假期安排通知',
    content: '',
    dept: '',
    time: '2024-04-13',
    publishTime: '',
    type: '行政公告',
    icon: 'Calendar',
    color1: '#4facfe',
    color2: '#00f2fe',
    isImportant: true
  }
]);

const noticeList = ref<Notice[]>([
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    content:
      '根据公司董事会决议，现将2024年度战略目标发布如下：一、营收目标：同比增长30%；二、市场份额：提升5个百分点；三、客户满意度：达到95%以上；四、员工满意度：达到90%以上。',
    dept: '董事会办公室',
    time: '2024-04-15',
    publishTime: '2024-04-15 09:00',
    type: '公司要闻',
    icon: 'Megaphone',
    color1: '#667eea',
    color2: '#764ba2',
    isImportant: true,
    attachments: ['2024年度战略目标.pdf', '战略规划书.docx']
  },
  {
    id: 2,
    title: 'OA系统升级维护通知',
    content:
      '为提升系统性能，我司将于本周日凌晨2:00-6:00进行系统升级维护，届时系统将暂停服务，请各部门提前做好工作安排。',
    dept: 'IT信息部',
    time: '2024-04-14',
    publishTime: '2024-04-14 15:00',
    type: '系统通知',
    icon: 'Bell',
    color1: '#f093fb',
    color2: '#f5576c',
    isImportant: false
  },
  {
    id: 3,
    title: '五一劳动节放假安排',
    content:
      '根据国家法定节假日规定，2024年五一劳动节放假安排如下：5月1日至5月5日放假调休，共5天。4月28日（星期日）、5月11日（星期六）上班。',
    dept: '行政部',
    time: '2024-04-13',
    publishTime: '2024-04-13 10:00',
    type: '行政公告',
    icon: 'Calendar',
    color1: '#4facfe',
    color2: '#00f2fe',
    isImportant: true,
    attachments: ['假期值班表.xlsx']
  },
  {
    id: 4,
    title: '财务报销制度调整通知',
    content:
      '为规范财务报销流程，提高工作效率，现对部分报销制度进行调整，主要涉及差旅费标准、招待费标准等，请各部门知悉。',
    dept: '财务部',
    time: '2024-04-12',
    publishTime: '2024-04-12 14:00',
    type: '制度通知',
    icon: 'Warning',
    color1: '#fa8c16',
    color2: '#ffd666',
    isImportant: false
  }
]);

const handleAll = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleImportant = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleNormal = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleDownload = (file: string) => {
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
  <div class="notice-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '公告中心' }}</span>
      <ElButtonGroup size="small">
        <ElButton @click="handleAll">全部</ElButton>
        <ElButton @click="handleImportant">重要</ElButton>
        <ElButton @click="handleNormal">普通</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </ElButtonGroup>
    </div>
    <div class="panel-content">
      <ElCarousel :interval="6000" height="140px" indicator-position="outside" arrow="always">
        <ElCarouselItem v-for="notice in topNotices" :key="notice.id">
          <div
            class="notice-banner"
            :style="{ background: `linear-gradient(135deg, ${notice.color1} 0%, ${notice.color2} 100%)` }"
          >
            <div class="banner-badge">
              <ElIcon><component :is="notice.icon" /></ElIcon>
              {{ notice.type }}
            </div>
            <div class="banner-title">{{ notice.title }}</div>
            <div class="banner-time">{{ notice.time }}</div>
          </div>
        </ElCarouselItem>
      </ElCarousel>
      <div class="notice-list">
        <ElCollapse v-model="activeNames" accordion>
          <ElCollapseItem v-for="notice in noticeList" :key="notice.id" :name="notice.id">
            <template #title>
              <div class="collapse-header">
                <ElTag v-if="notice.isImportant" type="danger" size="small" effect="dark">重要</ElTag>
                <span class="notice-title-text">{{ notice.title }}</span>
                <span class="notice-time-text">{{ notice.time }}</span>
              </div>
            </template>
            <div class="collapse-content">
              <div class="notice-detail">
                <div class="detail-label">发布部门:</div>
                <div class="detail-value">{{ notice.dept }}</div>
              </div>
              <div class="notice-detail">
                <div class="detail-label">发布时间:</div>
                <div class="detail-value">{{ notice.publishTime }}</div>
              </div>
              <div class="notice-text">{{ notice.content }}</div>
              <div v-if="notice.attachments && notice.attachments.length > 0" class="notice-attachments">
                <div class="attachments-label">附件:</div>
                <div
                  v-for="(file, index) in notice.attachments"
                  :key="index"
                  class="attachment-item"
                  role="button"
                  tabindex="0"
                  @click.stop="handleDownload(file)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <ElIcon><Document /></ElIcon>
                  {{ file }}
                </div>
              </div>
            </div>
          </ElCollapseItem>
        </ElCollapse>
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
.notice-panel2-viewer {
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
  padding: 12px 16px;
}
.notice-banner {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 20px;
  color: #fff;
}
.banner-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
  width: fit-content;
  margin-bottom: 12px;
}
.banner-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
  line-height: 1.4;
}
.banner-time {
  font-size: 12px;
  opacity: 0.8;
}
.notice-list {
  margin-top: 16px;
}
.collapse-header {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.notice-title-text {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.notice-time-text {
  font-size: 12px;
  color: #999;
  flex-shrink: 0;
}
.collapse-content {
  padding: 12px;
  background: #f9fafb;
}
.notice-detail {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
}
.detail-label {
  color: #666;
}
.detail-value {
  color: var(--text-1, rgb(26, 26, 26));
}
.notice-text {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 12px;
}
.notice-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
}
.attachments-label {
  color: #666;
}
.attachment-item {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #1890ff;
  cursor: pointer;
}
.attachment-item:hover {
  text-decoration: underline;
}
</style>
