<script setup lang="ts">
/**
 * 通知公告面板组件
 *
 * 功能说明：
 * 1. 公告列表展示
 * 2. 支持标题、时间、分类展示
 * 3. 支持点击查看详情
 * 4. 支持"更多"链接跳转
 * 5. 置顶公告标识
 * 6. 未读红点提醒
 */
import { computed, onMounted, ref } from 'vue';
import { NBadge, NButton, NEmpty, NIcon, NScrollbar, NTag } from 'naive-ui';
import { ArrowForwardOutline, EllipsisVerticalOutline, PinOutline, TimeOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';
import { mockNoticeList } from '../../../../project/project/panels/mock-data.ts';
import type { NoticeItem } from '../../../../project/project/panels/mock-data.ts';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({
    columnId: '',
    columnTitle: '通知公告',
    pageSize: 8,
    showTypeTag: true
  }),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const useMockData = ref(true);

// 公告数据
const notices = ref<NoticeItem[]>([]);

/**
 * 获取类型标签配置
 */
function getTypeTag(type: string): { text: string; color: string } {
  const typeMap: Record<string, { text: string; color: string }> = {
    notice: { text: '公告', color: '#0088fe' },
    activity: { text: '活动', color: '#18a058' },
    news: { text: '新闻', color: '#f0a020' }
  };
  return typeMap[type] || { text: type, color: '#909399' };
}

/**
 * 加载公告数据
 */
async function loadNotices() {
  loading.value = true;
  try {
    if (useMockData.value) {
      // 使用Mock数据
      notices.value = mockNoticeList.slice(0, props.config.pageSize || 8);
    } else {
      // 真实API调用
      // const res = await fetchNoticeList({ columnId: props.config.columnId, pageSize: props.config.pageSize || 8 });
      // if (res?.data) {
      //   notices.value = res.data;
      // }
    }
  } catch (error) {
    console.error('加载公告失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 查看公告详情
 */
function viewNotice(notice: NoticeItem) {
  // 标记为已读
  if (notice.readStatus === 0) {
    notice.readStatus = 1;
  }
  // 跳转到详情页
  const infoId = notice.infoId || notice.id;
  if (infoId) {
    window.open(`/notice/detail/${infoId}`, '_blank');
  } else {
    window.open(`/notice/detail/${notice.id}`, '_blank');
  }
}

/**
 * 跳转公告中心
 */
function goToNoticeCenter() {
  const columnId = props.config.columnId;
  if (columnId) {
    window.open(`/question/column/detail?id=${columnId}&style=1`, '_blank');
  } else {
    window.open('/notice', '_blank');
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadNotices();
  emit('refresh');
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return dateStr.slice(5, 10);
}

onMounted(() => {
  loadNotices();
});
</script>

<template>
  <PanelContainer
    :title="config.columnTitle || '通知公告'"
    icon="i-carbon-notification"
    :loading="loading"
    @refresh="handleRefresh"
  >
    <template #header-actions>
      <NButton quaternary circle size="tiny" @click="goToNoticeCenter">
        <template #icon>
          <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <div class="notice-panel">
      <NEmpty v-if="notices.length === 0" description="暂无公告" />

      <NScrollbar v-else style="max-height: 280px">
        <div class="notice-list">
          <div
            v-for="notice in notices"
            :key="notice.id"
            class="notice-item"
            role="button"
            tabindex="0"
            @click="viewNotice(notice)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 左侧图标区域 -->
            <div class="notice-icon">
              <NBadge v-if="notice.readStatus === 0" dot color="#ff4d4f">
                <Icon icon="ion:-notification-outline" aria-hidden="true" />
              </NBadge>
              <Icon icon="ion:-notification-outline" aria-hidden="true" />
            </div>

            <!-- 右侧内容区域 -->
            <div class="notice-content">
              <div class="notice-header">
                <!-- 置顶标签 -->
                <NTag v-if="notice.isTop" size="small" type="error">
                  <template #icon>
                    <NIcon :component="PinOutline" :size="12" aria-hidden="true" />
                  </template>
                  置顶
                </NTag>
                <!-- 类型标签 -->
                <NTag
                  v-if="config.showTypeTag !== false"
                  size="small"
                  :style="{
                    backgroundColor: getTypeTag(notice.type).color + '20',
                    color: getTypeTag(notice.type).color
                  }"
                >
                  {{ getTypeTag(notice.type).text }}
                </NTag>
                <!-- 标题 -->
                <span class="notice-title">{{ notice.title }}</span>
              </div>
              <!-- 元信息 -->
              <div class="notice-meta">
                <span class="notice-publisher">
                  <i class="i-carbon-user"></i>
                  {{ notice.publisher }}
                </span>
                <span class="notice-time">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  {{ formatDate(notice.publishTime) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </NScrollbar>

      <!-- 更多按钮 -->
      <div class="notice-more">
        <NButton text type="primary" size="small" @click="goToNoticeCenter">
          查看全部
          <template #icon>
            <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.notice-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notice-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.notice-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  transform: translateX(4px);
}

.notice-icon {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  color: rgb(var(--primary-color));
}

.notice-content {
  flex: 1;
  min-width: 0;
}

.notice-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.notice-title {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.notice-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.notice-publisher {
  display: flex;
  align-items: center;
  gap: 4px;
}

.notice-time {
  display: flex;
  align-items: center;
  gap: 4px;
}

.notice-more {
  text-align: center;
  padding-top: 8px;
  border-top: 1px dashed var(--line-color);
}
</style>
