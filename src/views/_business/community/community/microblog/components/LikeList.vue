<script setup lang="ts">
/**
 * 点赞列表组件
 * @author chenweihua
 */
import { ref, onMounted } from 'vue';
import { NModal, NEmpty, NSpin, NAvatar, NButton } from 'naive-ui';


defineOptions({ name: 'LikeList' });

const visible = ref(false);
const loading = ref(false);
const weiboId = ref<string | number>('');
const likeList = ref<{
  id: string | number;
  userId: string;
  name: string;
  photo: string;
  createTime: string;
}[]>([]);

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
  likeList.value = [];
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 模拟数据
    likeList.value = [
      { id: 1, userId: 'u1', name: '张三', photo: '', createTime: '2026-04-07 10:30:00' },
      { id: 2, userId: 'u2', name: '李四', photo: '', createTime: '2026-04-07 09:15:00' },
      { id: 3, userId: 'u3', name: '王五', photo: '', createTime: '2026-04-07 08:00:00' }
    ];
  } finally {
    loading.value = false;
  }
}

// 跳转到用户主页
function goToUserPage(userId: string) {
  window.open(`/community/microblog/user/${userId}`, '_blank');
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
  <n-modal
    v-model:show="visible"
    preset="card"
    title="点赞列表"
    style="width: 400px"
    :mask-closable="false"
  >
    <div class="like-list">
      <n-spin :show="loading">
        <div class="like-items">
          <div v-for="item in likeList" :key="item.id" class="like-item">
            <div class="user-info" @click="goToUserPage(item.userId)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-avatar
                v-if="item.photo"
                :src="item.photo"
                :size="40"
                round
              />
              <n-avatar v-else :size="40" round>
                <icon-park-outline-user />
              </n-avatar>
              <div class="user-detail">
                <div class="user-name">{{ item.name }}</div>
                <div class="like-time">{{ formatTime(item.createTime) }} 点赞</div>
              </div>
            </div>
          </div>

          <n-empty v-if="likeList.length === 0 && !loading" description="暂无点赞" />
        </div>
      </n-spin>
    </div>

    <template #footer>
      <n-space justify="end">
        <n-button @click="close">关闭</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.like-list {
  max-height: 400px;
  overflow-y: auto;
}

.like-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.like-item {
  padding: 8px;
  background: var(--n-color);
  border-radius: 8px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.user-detail {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color);
}

.user-name:hover {
  color: var(--n-primary-color);
}

.like-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
