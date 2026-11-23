<script setup lang="ts">
/**
 * FlowEngine IM 收藏列表组件
 * 显示用户收藏的消息列表
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NImage, NPopconfirm, NScrollbar } from 'naive-ui';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { resolveImAvatarUrl, resolveImStaticUrl } from '../utils/media-url';
import { copyText } from '@/utils/clipboard';
// IM模块样式
import '../styles/im-module.scss';

const emit = defineEmits<{
  (e: 'view', item: any): void;
  (e: 'jump-to-message', data: { sessionId: string; sessionType: string; msgId: string }): void;
}>();

const systemDesignStore = useSystemDesignStore();

// 收藏列表
const favoriteList = computed(() => systemDesignStore.favoriteList || []);
const favoriteLoading = computed(() => systemDesignStore.favoriteLoading);

// 搜索
const searchValue = ref('');
const filteredList = computed(() => {
  if (!searchValue.value.trim()) return favoriteList.value;
  const keyword = searchValue.value.toLowerCase();
  return favoriteList.value.filter(
    item =>
      item.content?.toLowerCase().includes(keyword) ||
      item.sessionName?.toLowerCase().includes(keyword) ||
      item.senderName?.toLowerCase().includes(keyword)
  );
});

/** 格式化时间 */
function formatTime(timestamp: string | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 获取消息类型图标 */
function getContentTypeIcon(contentType: string): string {
  switch (contentType) {
    case 'IMAGE':
      return 'i-carbon-image';
    case 'FILE':
      return 'i-carbon-document';
    case 'VOICE':
      return 'i-carbon-microphone';
    case 'VIDEO':
      return 'i-carbon-video';
    case 'LOCATION':
      return 'i-carbon-location';
    default:
      return 'i-carbon-chat';
  }
}

/** 获取内容预览 */
function getContentPreview(content: string, contentType: string): string {
  if (contentType === 'IMAGE') return '[图片]';
  if (contentType === 'FILE') return '[文件]';
  if (contentType === 'VOICE') return '[语音]';
  if (contentType === 'VIDEO') return '[视频]';
  if (contentType === 'LOCATION') return '[位置]';
  if (!content) return '[消息]';
  // 去除HTML标签
  return content.replace(/<[^>]*>/g, '').substring(0, 50);
}

/** 获取头像URL */
function getAvatarUrl(avatar: string): string {
  if (!avatar) return '/image/touxiang.svg';
  return resolveImAvatarUrl(avatar);
}

/** 取消收藏 */
async function handleRemoveFavorite(item: any) {
  const success = await systemDesignStore.removeFavoriteAction({ id: item.id });
  if (success) {
    window.$message?.success('已取消收藏');
  } else {
    window.$message?.error('取消收藏失败');
  }
}

/** 跳转到消息 */
function handleJumpToChat(item: any) {
  if (!item?.msgId) {
    window.$message?.warning('缺少消息ID，无法定位');
    return;
  }
  emit('jump-to-message', {
    sessionId: String(item.sessionId || ''),
    sessionType: item.sessionType === 'group' ? 'group' : 'friend',
    msgId: String(item.msgId)
  });
}

/** 复制内容 */
function handleCopy(item: any) {
  const content = item.content?.replace(/<[^>]*>/g, '') || '';
  copyText(content).then((ok) => {
    window.$message?.[ok ? 'success' : 'error'](ok ? '复制成功' : '复制失败，请手动选择文本复制');
  });
}

/** 加载数据 */
onMounted(async () => {
  await systemDesignStore.getFavoriteListAction();
});
</script>

<template>
  <div class="favorite-list-wrapper">
    <!-- 搜索框 -->
    <div class="favorite-search">
      <div class="search-input-wrapper">
        <i class="i-carbon-search" />
        <input v-model="searchValue" type="text" placeholder="搜索收藏内容" class="search-input" />
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="favoriteLoading" class="favorite-loading">
      <span>加载中...</span>
    </div>

    <!-- 收藏列表 -->
    <NScrollbar v-else class="favorite-scroll">
      <div v-if="filteredList.length === 0" class="favorite-empty">
        <NEmpty description="暂无收藏" size="small">
          <template #icon>
            <i class="i-carbon-favorite text-4xl text-gray-300" />
          </template>
        </NEmpty>
      </div>

      <div v-else class="favorite-list">
        <div v-for="item in filteredList" :key="item.id" class="favorite-item">
          <!-- 收藏内容 -->
          <div
            class="favorite-content"
            role="button"
            tabindex="0"
            @click="handleJumpToChat(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 发送者信息 -->
            <div class="sender-info">
              <NImage
                :src="getAvatarUrl(item.senderAvatar)"
                width="32"
                height="32"
                round
                :img-props="{ style: 'border-radius: 50%;' }"
              />
              <div class="sender-detail">
                <span class="sender-name">{{ item.senderName || '未知用户' }}</span>
                <span class="session-name">{{ item.sessionName }}</span>
              </div>
              <span class="favorite-time">{{ formatTime(item.createTime) }}</span>
            </div>

            <!-- 消息内容 -->
            <div class="message-content">
              <div class="content-type">
                <i :class="getContentTypeIcon(item.contentType)" />
                <span>{{ getContentPreview(item.content, item.contentType) }}</span>
              </div>

              <!-- 图片预览 -->
              <div v-if="item.contentType === 'IMAGE'" class="image-preview">
                <NImage
                  :src="resolveImStaticUrl(item.content)"
                  width="120"
                  height="120"
                  object-fit="cover"
                  :img-props="{ style: 'border-radius: 8px;' }"
                />
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="favorite-actions">
            <NButton size="tiny" quaternary @click="handleCopy(item)">
              <i class="i-carbon-copy mr-1" />
              复制
            </NButton>
            <NButton size="tiny" quaternary @click="handleJumpToChat(item)">
              <i class="i-carbon-chat mr-1" />
              跳转
            </NButton>
            <NPopconfirm @positive-click="handleRemoveFavorite(item)">
              <template #trigger>
                <NButton size="tiny" quaternary type="error">
                  <i class="i-carbon-trash-can mr-1" />
                  删除
                </NButton>
              </template>
              确定取消收藏吗？
            </NPopconfirm>
          </div>
        </div>
      </div>
    </NScrollbar>

    <!-- 统计信息 -->
    <div v-if="filteredList.length > 0" class="favorite-footer">
      <span>共 {{ filteredList.length }} 条收藏</span>
    </div>
  </div>
</template>

<style scoped>
.favorite-list-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--container-bg-color));
}

/* 搜索框 */
.favorite-search {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.search-input-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.search-input-wrapper i {
  color: var(--text-3);
  font-size: 14px;
}

.search-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
}

.search-input::placeholder {
  color: var(--text-4);
}

/* 加载状态 */
.favorite-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  font-size: 13px;
}

/* 滚动区域 */
.favorite-scroll {
  flex: 1;
  min-height: 0;
}

/* 空状态 */
.favorite-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
}

/* 收藏列表 */
.favorite-list {
  padding: 8px 0;
}

.favorite-item {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  transition: background-color 0.2s;
}

.favorite-item:hover {
  background: var(--hover-bg-color);
}

.favorite-item:last-child {
  border-bottom: none;
}

/* 发送者信息 */
.sender-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.sender-detail {
  flex: 1;
  min-width: 0;
}

.sender-name {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-name {
  display: block;
  font-size: 11px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.favorite-time {
  font-size: 11px;
  color: var(--text-4);
  flex-shrink: 0;
}

/* 消息内容 */
.message-content {
  padding-left: 40px;
}

.content-type {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}

.content-type i {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--text-3);
}

.image-preview {
  margin-top: 8px;
}

/* 操作按钮 */
.favorite-actions {
  display: flex;
  gap: 4px;
  padding-left: 40px;
  margin-top: 8px;
  opacity: 0;
  transition: opacity 0.2s;
}

.favorite-item:hover .favorite-actions {
  opacity: 1;
}

/* 页脚 */
.favorite-footer {
  padding: 10px 16px;
  border-top: 1px solid var(--line-color);
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  background: var(--hover-bg-color);
}
</style>
