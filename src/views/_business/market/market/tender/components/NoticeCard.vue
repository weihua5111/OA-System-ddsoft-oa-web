<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon, NTag } from 'naive-ui';
import { ChevronForwardOutline, EyeOutline, PersonOutline } from '@vicons/ionicons5';
import type { NoticeItem } from '@/service/api/market';

interface Props {
  notice: NoticeItem;
  showDetail?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showDetail: true
});

const emit = defineEmits<{
  (e: 'click', notice: NoticeItem): void;
}>();

const router = useRouter();

// 类型映射
const noticeTypeMap: Record<string, string> = {
  system: '系统公告',
  policy: '政策文件',
  guide: '操作指南',
  notice: '通知公告',
  bid: '中标公告'
};

const typeColorMap: Record<string, any> = {
  system: 'default',
  policy: 'success',
  guide: 'info',
  notice: 'warning',
  bid: 'success'
};

const noticeType = computed(() => {
  return noticeTypeMap[props.notice.type] || '公告';
});

const typeColor = computed(() => {
  return typeColorMap[props.notice.type] || 'default';
});

// 发布时间格式化
const publishDate = computed(() => {
  const date = props.notice.publishTime || props.notice.createTime;
  if (!date) return '';
  return date.split(' ')[0];
});

// 点击卡片
const handleClick = () => {
  emit('click', props.notice);
  if (props.showDetail) {
    router.push(`/market/tender/notice/${props.notice.id}`);
  }
};
</script>

<template>
  <div
    class="notice-card"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <!-- 卡片头部 -->
    <div class="card-header">
      <div class="header-left">
        <NTag :type="typeColor" size="small" :bordered="false">
          {{ notice.typeName || noticeType }}
        </NTag>
        <span class="publish-time">{{ publishDate }}</span>
      </div>
      <NIcon size="16" color="#ccc" class="arrow-icon" aria-hidden="true">
        <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
      </NIcon>
    </div>

    <!-- 标题 -->
    <h3 class="card-title">{{ notice.title }}</h3>

    <!-- 摘要 -->
    <p v-if="notice.summary" class="card-summary">{{ notice.summary }}</p>

    <!-- 底部信息 -->
    <div class="card-footer">
      <div v-if="notice.author" class="author">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><PersonOutline /></NIcon>
        </NIcon>
        <span>{{ notice.author }}</span>
      </div>
      <div class="read-count">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
        </NIcon>
        <span>{{ notice.readCount || 0 }}</span>
      </div>
      <div v-if="showDetail" class="detail-link">
        查看详情
        <NIcon size="12" aria-hidden="true">
          <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
        </NIcon>
      </div>
    </div>

    <!-- 新标签 -->
    <div v-if="notice.readStatus === 0" class="new-badge">
      <img src="@/assets/new.png" alt="new" width="26" />
    </div>
  </div>
</template>

<style scoped>
.notice-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
  position: relative;
}

.notice-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  border-color: #667eea;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.publish-time {
  font-size: 12px;
  color: var(--text-3);
}

.arrow-icon {
  transition: transform 0.3s;
}

.notice-card:hover .arrow-icon {
  transform: translateX(4px);
  color: #667eea;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-summary {
  font-size: 13px;
  color: var(--text-2);
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.author,
.read-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.detail-link {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: #667eea;
  transition: color 0.3s;
}

.detail-link:hover {
  color: #764ba2;
}

.new-badge {
  position: absolute;
  top: 12px;
  right: 12px;
}
</style>
