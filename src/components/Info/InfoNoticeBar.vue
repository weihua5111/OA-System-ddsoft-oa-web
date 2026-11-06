<script setup lang="ts">
/**
 * InfoNoticeBar - 信息平台公告/消息入口（顶部铃铛 + 未读徽标）
 * 点击弹出抽屉展示公告列表，未读可单条标记已读，跳转类公告可直达来源
 */
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchInfoMyNotices, saveInfoNoticeRead } from '@/service/api/info/interaction';
import type { InfoNotice } from '@/service/api/info/types';
import { formatTime } from '@/utils/info';

defineProps<Props>();

defineOptions({ name: 'InfoNoticeBar' });

/** 组件入参 */
interface Props {
  /** 未读公告数（后端聚合返回，用于徽标） */
  unread?: number;
}

const router = useRouter();

const show = ref(false);
const loading = ref(false);
const list = ref<InfoNotice[]>([]);

/** 打开抽屉时拉取公告（个人消息 + 全员公告） */
async function open() {
  show.value = true;
  loading.value = true;
  try {
    list.value = (await fetchInfoMyNotices()).data || [];
  } catch (error) {
    console.error('公告加载失败', error);
    window.$message.error('公告加载失败');
  } finally {
    loading.value = false;
  }
}

/** 标记已读（不阻塞交互） */
async function markRead(item: InfoNotice) {
  if (item.isRead === '1') return;
  try {
    await saveInfoNoticeRead(item.id);
    item.isRead = '1';
  } catch (error) {
    console.error('公告已读失败', error);
  }
}

/** 点击公告：标记已读并按需跳转来源内容 */
function handleClick(item: InfoNotice) {
  markRead(item);
  if (item.url) {
    router.push(item.url);
    show.value = false;
  }
}
</script>

<template>
  <div class="info-notice-bar">
    <NBadge :value="unread || 0" :max="99" :show="!!unread">
      <NButton quaternary circle :aria-label="$t('common.ariaLabel.notification')" @click="open">
        <template #icon>
          <i class="i-ant-design-bell-outlined text-[18px]" />
        </template>
      </NButton>
    </NBadge>

    <NDrawer v-model:show="show" :width="420" placement="right">
      <NDrawerContent title="公告与消息">
        <NSpin :show="loading">
          <NEmpty v-if="!loading && list.length === 0" description="暂无公告" />
          <div v-else class="notice-list">
            <div
              v-for="item in list"
              :key="item.id"
              class="notice-item"
              :class="{ unread: item.isRead !== '1' }"
              role="button"
              tabindex="0"
              @click="handleClick(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="notice-head">
                <span class="notice-title">{{ item.title || '系统消息' }}</span>
                <span class="notice-time">{{ formatTime(item.createTime) }}</span>
              </div>
              <p class="notice-content">{{ item.content }}</p>
            </div>
          </div>
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.info-notice-bar {
  display: inline-flex;
  align-items: center;
}

.notice-list {
  max-height: 100%;
}

.notice-item {
  padding: 10px 4px;
  border-bottom: 1px solid #f0f0f0;
  cursor: pointer;
}

.notice-item.unread {
  background: rgba(43, 93, 233, 0.04);
}

.notice-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.notice-title {
  font-weight: 600;
  font-size: 14px;
}

.notice-time {
  font-size: 12px;
  color: #999;
}

.notice-content {
  margin: 4px 0 0;
  font-size: 13px;
  color: #666;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
