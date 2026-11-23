<script setup lang="ts">
import { ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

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

const topics = ref([
  {
    id: 1,
    name: '员工入职',
    desc: '入职手续办理、转正申请',
    icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>',
    color: '#409eff',
    hot: true,
    isNew: false,
    count: 8
  },
  {
    id: 2,
    name: '请假申请',
    desc: '年假、病假、事假申请',
    icon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    color: '#67c23a',
    hot: true,
    isNew: false,
    count: 5
  },
  {
    id: 3,
    name: '费用报销',
    desc: '差旅费、业务招待费报销',
    icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    color: '#e6a23c',
    hot: false,
    isNew: true,
    count: 12
  },
  {
    id: 4,
    name: '用车申请',
    desc: '公务用车申请与调度',
    icon: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    color: '#f56c6c',
    hot: false,
    isNew: false,
    count: 6
  },
  {
    id: 5,
    name: '采购申请',
    desc: '办公用品、设备采购',
    icon: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    color: '#909399',
    hot: true,
    isNew: false,
    count: 9
  },
  {
    id: 6,
    name: '会议室预定',
    desc: '会议室查询与在线预订',
    icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    color: '#c71585',
    hot: false,
    isNew: true,
    count: 4
  }
]);

const handleTopicClick = (topic: any) => {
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
  <div class="affairs-topic-panel">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
        <span class="header-title">{{ builtinTitle || '办事专题' }}</span>
      </div>
      <ElButton v-if="builtinMore?.enabled !== false" size="small" text @click="handleBuiltinMore">
        {{ builtinMore?.text || '更多' }}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </ElButton>
    </div>

    <!-- 专题列表 -->
    <div class="topic-grid">
      <div
        v-for="topic in topics"
        :key="topic.id"
        class="topic-card"
        :style="{ '--topic-color': topic.color }"
        role="button"
        tabindex="0"
        @click="handleTopicClick(topic)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="card-bg"></div>
        <div class="card-content">
          <div class="topic-icon" :style="{ backgroundColor: topic.color }">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              v-html="sanitizeRichTextHtml(topic.icon)"
            ></svg>
          </div>
          <div class="topic-info">
            <div class="topic-name">{{ topic.name }}</div>
            <div class="topic-desc">{{ topic.desc }}</div>
          </div>
          <div class="topic-arrow">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </div>
        <div class="card-footer">
          <span v-if="topic.hot" class="hot-tag">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M12 2C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h1v3h4v-3h1c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7z"
              />
            </svg>
            热门
          </span>
          <span v-if="topic.isNew" class="new-tag">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon
                points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
              />
            </svg>
            新增
          </span>
          <span class="count">{{ topic.count }}项服务</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.affairs-topic-panel {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-icon {
  width: 20px;
  height: 20px;
  color: #667eea;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.topic-grid {
  flex: 1;
  padding: 16px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  overflow-y: auto;
}

.topic-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  cursor: pointer;
  transition: all 0.3s;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  position: relative;
}

.topic-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  border-color: var(--topic-color);
}

.card-bg {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 80px;
  background: linear-gradient(135deg, var(--topic-color) 0%, color-mix(in srgb, var(--topic-color) 70%, white) 100%);
  opacity: 0.08;
}

.card-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px 16px;
  position: relative;
}

.topic-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  margin-bottom: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.topic-info {
  text-align: center;
}

.topic-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.topic-desc {
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}

.topic-arrow {
  position: absolute;
  top: 16px;
  right: 16px;
  color: #ccc;
  opacity: 0;
  transform: translateX(-4px);
  transition: all 0.2s;
}

.topic-card:hover .topic-arrow {
  opacity: 1;
  transform: translateX(0);
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.hot-tag,
.new-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 500;
}

.hot-tag {
  background: #fff2e6;
  color: #fa8c16;
}

.new-tag {
  background: #e6f7ff;
  color: #1890ff;
}

.count {
  font-size: 11px;
  color: #999;
}
</style>
