<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NIcon, NTag, useMessage } from 'naive-ui';
import { BusinessOutline, CalendarOutline, CashOutline, LocationOutline } from '@vicons/ionicons5';
import type { TenderItem } from '@/service/api/market';
import { fetchTenderFavorite, fetchTenderUnfavorite } from '@/service/api/market';
import { getLocale } from '@/utils/format';

interface Props {
  tender: TenderItem;
  showActions?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showActions: true
});

const emit = defineEmits<{
  (e: 'click', tender: TenderItem): void;
  (e: 'favorite', tender: TenderItem): void;
  (e: 'apply', tender: TenderItem): void;
}>();

const router = useRouter();
const message = useMessage();

const isFavorited = ref(props.tender.favorited || false);

// 状态映射
const statusType = computed(() => {
  const map: Record<string, any> = {
    pending: 'warning',
    ongoing: 'success',
    finished: 'default',
    published: 'success',
    ended: 'default',
    cancelled: 'error'
  };
  return map[props.tender.status] || 'default';
});

const statusText = computed(() => {
  const map: Record<string, string> = {
    pending: '报名中',
    ongoing: '进行中',
    finished: '已结束',
    published: '已发布',
    ended: '已结束',
    cancelled: '已取消'
  };
  return map[props.tender.status] || '未知';
});

// 金额格式化
const budgetText = computed(() => {
  if (!props.tender.budgetAmount) return '面议';
  const amount = props.tender.budgetAmount;
  if (amount >= 10000) {
    return `¥${(amount / 10000).toFixed(1)}万`;
  }
  return `¥${amount.toLocaleString(getLocale())}`;
});

// 发布时间格式化
const publishDate = computed(() => {
  if (!props.tender.createTime) return '';
  return props.tender.createTime.split(' ')[0];
});

// 头像文字
const avatarText = computed(() => {
  if (!props.tender.publisherName) return '?';
  return props.tender.publisherName.substring(0, 1).toUpperCase();
});

// 点击卡片
const handleClick = () => {
  emit('click', props.tender);
  router.push(`/market/tender/detail/${props.tender.id}`);
};

// 收藏/取消收藏
const handleFavorite = async () => {
  try {
    if (isFavorited.value) {
      await fetchTenderUnfavorite(props.tender.id);
      isFavorited.value = false;
      message.success('已取消收藏');
    } else {
      await fetchTenderFavorite(props.tender.id);
      isFavorited.value = true;
      message.success('收藏成功');
    }
    emit('favorite', props.tender);
  } catch (error) {
    message.error('操作失败');
  }
};

// 查看详情
const handleDetail = () => {
  router.push(`/market/tender/detail/${props.tender.id}`);
};

// 立即报名
const handleApply = () => {
  message.info('报名功能开发中');
  emit('apply', props.tender);
};
</script>

<template>
  <div
    class="tender-card"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <!-- 卡片头部 -->
    <div class="card-header">
      <NTag :type="statusType" size="small" :bordered="false">
        {{ statusText }}
      </NTag>
      <NButton text class="favorite-btn" @click.stop="handleFavorite">
        <NIcon size="20" :color="isFavorited ? '#667eea' : '#ccc'" aria-hidden="true">
          <component :is="isFavorited ? 'Heart' : 'HeartOutline'" />
        </NIcon>
      </NButton>
    </div>

    <!-- 卡片内容 -->
    <h3 class="card-title">{{ tender.tenderTitle }}</h3>

    <div class="card-info">
      <div class="info-row">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><LocationOutline /></NIcon>
        </NIcon>
        <span>{{ tender.region || '全国' }}</span>
      </div>
      <div class="info-row">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
        </NIcon>
        <span>{{ tender.industry || '-' }}</span>
      </div>
      <div class="info-row budget">
        <NIcon size="14" color="#18a058" aria-hidden="true">
          <NIcon aria-hidden="true"><CashOutline /></NIcon>
        </NIcon>
        <span>{{ budgetText }}</span>
      </div>
      <div class="info-row deadline">
        <NIcon size="14" color="#d03050" aria-hidden="true">
          <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
        </NIcon>
        <span>截止: {{ tender.deadline || '长期' }}</span>
      </div>
    </div>

    <!-- 卡片标签 -->
    <div v-if="tender.tenderType" class="card-tags">
      <NTag size="small" :bordered="false" type="info">
        {{ tender.tenderType }}
      </NTag>
    </div>

    <!-- 卡片底部 -->
    <div class="card-footer">
      <div class="publisher">
        <NAvatar size="small" :src="tender.publisherAvatar" round>
          {{ avatarText }}
        </NAvatar>
        <span>{{ tender.publisherName || '系统发布' }}</span>
      </div>
      <span class="publish-time">{{ publishDate }}</span>
    </div>

    <!-- 操作按钮 -->
    <div v-if="showActions" class="card-actions">
      <NButton size="small" type="primary" @click.stop="handleDetail">查看详情</NButton>
      <NButton v-if="tender.status === 'pending'" size="small" @click.stop="handleApply">立即报名</NButton>
    </div>
  </div>
</template>

<style scoped>
.tender-card {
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
  display: flex;
  flex-direction: column;
}

.tender-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.favorite-btn {
  opacity: 0;
  transition: opacity 0.3s;
}

.tender-card:hover .favorite-btn {
  opacity: 1;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 45px;
}

.card-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.info-row.budget {
  color: #18a058;
  font-weight: 600;
}

.info-row.deadline {
  color: #d03050;
  font-weight: 500;
}

.card-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
  margin-top: auto;
}

.publisher {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.publish-time {
  font-size: 12px;
  color: var(--text-3);
}

.card-actions {
  position: absolute;
  bottom: 20px;
  right: 20px;
  display: flex;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.tender-card:hover .card-actions {
  opacity: 1;
}
</style>
