<script setup lang="ts">
/**
 * 转发记录组件
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NEmpty, NModal, NSpin } from 'naive-ui';
import type { CommunityWeibo } from '@/service/api/community/types';

defineOptions({ name: 'ForwardHistory' });

const visible = ref(false);
const loading = ref(false);
const weiboId = ref<string | number>('');
const forwardList = ref<
  {
    id: string | number;
    name: string;
    photo: string;
    content: string;
    createTime: string;
    userNames: string;
  }[]
>([]);

// 打开
function open(id: string | number) {
  weiboId.value = id;
  visible.value = true;
  loadData();
}

// 关闭
function close() {
  visible.value = false;
  weiboId.value = '';
  forwardList.value = [];
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 模拟数据
    forwardList.value = [
      {
        id: 1,
        name: '张三',
        photo: '',
        content: '这个内容很好',
        createTime: '2026-04-07 10:30:00',
        userNames: '李四,王五'
      },
      {
        id: 2,
        name: '李四',
        photo: '',
        content: '确实不错',
        createTime: '2026-04-07 09:15:00',
        userNames: '王五'
      }
    ];
  } finally {
    loading.value = false;
  }
}

// 跳转到用户主页
function goToUserPage(name: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // 实际实现时根据用户ID跳转
}

// 格式化时间
function formatTime(time: string): string {
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  return time;
}

defineExpose({ open, close });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="转发记录" style="width: 500px" :mask-closable="false">
    <div class="forward-history">
      <NSpin :show="loading">
        <div class="forward-list">
          <div v-for="item in forwardList" :key="item.id" class="forward-item">
            <div class="forward-header">
              <div
                class="user-info"
                role="button"
                tabindex="0"
                @click="goToUserPage(item.name)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NAvatar v-if="item.photo" :src="item.photo" :size="32" round />
                <NAvatar v-else :size="32" round>
                  <icon-park-outline-user />
                </NAvatar>
                <span class="user-name">{{ item.name }}</span>
              </div>
              <span class="forward-time">{{ formatTime(item.createTime) }}</span>
            </div>
            <div class="forward-content">
              <span v-if="item.userNames" class="forward-target">
                转发给了
                <span class="target-names">{{ item.userNames }}</span>
              </span>
              <span v-if="item.content" class="forward-text">{{ item.content }}</span>
            </div>
          </div>

          <NEmpty v-if="forwardList.length === 0 && !loading" description="暂无转发记录" />
        </div>
      </NSpin>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.forward-history {
  max-height: 400px;
  overflow-y: auto;
}

.forward-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.forward-item {
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
}

.forward-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color);
}

.user-name:hover {
  color: var(--n-primary-color);
}

.forward-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.forward-content {
  padding-left: 40px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--n-text-color-2);
}

.forward-target {
  color: var(--n-text-color-3);
  margin-right: 4px;
}

.target-names {
  color: var(--n-primary-color);
}
</style>
