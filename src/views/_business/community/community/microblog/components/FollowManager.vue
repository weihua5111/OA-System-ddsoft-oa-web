<script setup lang="ts">
/**
 * 关注管理组件
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NButton, NEmpty, NInput, NModal, NSpin } from 'naive-ui';
import type { CommunityFollow } from '@/service/api/community/types';

/** 关注列表项：在社区关注关系类型外补充页面演示用的用户展示字段；
 *  演示数据以 userId 表达目标用户，followUserId 放宽为可选（模板统一使用 userId）。 */
type FollowUser = Omit<CommunityFollow, 'followUserId'> & {
  followUserId?: string;
  userName?: string;
  photo?: string;
  officeName?: string;
};

const emit = defineEmits<{
  (e: 'follow-change'): void;
}>();

defineOptions({ name: 'FollowManager' });

const visible = ref(false);
const loading = ref(false);
const activeTab = ref<'apply' | 'following' | 'followers'>('apply');
const searchKeyword = ref('');

// 关注申请列表
const applyList = ref<FollowUser[]>([]);
// 我关注的列表
const followingList = ref<FollowUser[]>([]);
// 关注我的列表
const followersList = ref<FollowUser[]>([]);

// 统计
const stats = computed(() => ({
  applyCount: applyList.value.length,
  followingCount: followingList.value.length,
  followersCount: followersList.value.length
}));

// 打开
function open() {
  visible.value = true;
  loadData();
}

// 关闭
function close() {
  visible.value = false;
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 模拟数据
    applyList.value = [
      { id: 1, userId: 'u1', userName: '张三', photo: '', officeName: '技术部' },
      { id: 2, userId: 'u2', userName: '李四', photo: '', officeName: '产品部' }
    ];
    followingList.value = [
      { id: 3, userId: 'u3', userName: '王五', photo: '', officeName: '设计部' },
      { id: 4, userId: 'u4', userName: '赵六', photo: '', officeName: '运营部' }
    ];
    followersList.value = [
      { id: 5, userId: 'u5', userName: '孙七', photo: '', officeName: '市场部' },
      { id: 6, userId: 'u6', userName: '周八', photo: '', officeName: '销售部' },
      { id: 7, userId: 'u7', userName: '吴九', photo: '', officeName: '人事部' }
    ];
  } finally {
    loading.value = false;
  }
}

// 同意关注申请
async function approve(id: string | number) {
  try {
    // await approveFollowApi(id);
    const item = applyList.value.find(a => a.id === id);
    if (item) {
      applyList.value = applyList.value.filter(a => a.id !== id);
      followersList.value.unshift(item);
      emit('follow-change');
      window.$message.success('已同意');
    }
  } catch {
    window.$message.error('操作失败');
  }
}

// 拒绝关注申请
async function reject(id: string | number) {
  try {
    // await rejectFollowApi(id);
    applyList.value = applyList.value.filter(a => a.id !== id);
    window.$message.success('已拒绝');
  } catch {
    window.$message.error('操作失败');
  }
}

// 取消关注
async function unfollow(id: string | number) {
  try {
    // await unfollowApi(id);
    followingList.value = followingList.value.filter(f => f.id !== id);
    emit('follow-change');
    window.$message.success('已取消关注');
  } catch {
    window.$message.error('操作失败');
  }
}

// 移除粉丝
async function removeFollower(id: string | number) {
  try {
    // await removeFollowerApi(id);
    followersList.value = followersList.value.filter(f => f.id !== id);
    emit('follow-change');
    window.$message.success('已移除');
  } catch {
    window.$message.error('操作失败');
  }
}

// 跳转到用户主页
function goToUserPage(userId: string) {
  window.open(`/community/microblog/user/${userId}`, '_blank');
}

// 过滤后的列表
function getFilteredList(list: FollowUser[]) {
  if (!searchKeyword.value) return list;
  return list.filter(item => item.userName?.includes(searchKeyword.value));
}

onMounted(() => {
  loadData();
});

defineExpose({ open, close });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="关注管理" style="width: 600px" :mask-closable="false">
    <div class="follow-manager">
      <NSpin :show="loading">
        <!-- 搜索 -->
        <div class="search-bar">
          <NInput v-model:value="searchKeyword" placeholder="搜索..." clearable style="width: 200px">
            <template #prefix>
              <icon-park-outline-search />
            </template>
          </NInput>
        </div>

        <!-- 标签页 -->
        <NTabs v-model:value="activeTab" class="follow-tabs">
          <NTab name="apply">
            关注申请
            <NBadge v-if="stats.applyCount > 0" :value="stats.applyCount" :max="99" />
          </NTab>
          <NTab name="following">
            我关注的
            <NBadge v-if="stats.followingCount > 0" :value="stats.followingCount" :max="99" />
          </NTab>
          <NTab name="followers">
            关注我的
            <NBadge v-if="stats.followersCount > 0" :value="stats.followersCount" :max="99" />
          </NTab>
        </NTabs>

        <!-- 关注申请列表 -->
        <div v-if="activeTab === 'apply'" class="user-list">
          <div v-for="item in getFilteredList(applyList)" :key="item.id" class="user-item">
            <div
              class="user-info"
              role="button"
              tabindex="0"
              @click="goToUserPage(item.userId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.photo" :src="item.photo" :size="48" round />
              <NAvatar v-else :size="48" round>
                <icon-park-outline-user />
              </NAvatar>
              <div class="user-detail">
                <div class="user-name">{{ item.userName }}</div>
                <div class="user-meta">{{ item.officeName }}</div>
              </div>
            </div>
            <div class="user-actions">
              <NButton type="primary" size="small" @click="approve(item.id)">同意</NButton>
              <NButton size="small" @click="reject(item.id)">拒绝</NButton>
            </div>
          </div>
          <NEmpty v-if="getFilteredList(applyList).length === 0" description="暂无申请" />
        </div>

        <!-- 我关注的列表 -->
        <div v-if="activeTab === 'following'" class="user-list">
          <div v-for="item in getFilteredList(followingList)" :key="item.id" class="user-item">
            <div
              class="user-info"
              role="button"
              tabindex="0"
              @click="goToUserPage(item.userId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.photo" :src="item.photo" :size="48" round />
              <NAvatar v-else :size="48" round>
                <icon-park-outline-user />
              </NAvatar>
              <div class="user-detail">
                <div class="user-name">{{ item.userName }}</div>
                <div class="user-meta">{{ item.officeName }}</div>
              </div>
            </div>
            <div class="user-actions">
              <NButton size="small" @click="unfollow(item.id)">取消关注</NButton>
            </div>
          </div>
          <NEmpty v-if="getFilteredList(followingList).length === 0" description="暂无关注" />
        </div>

        <!-- 关注我的列表 -->
        <div v-if="activeTab === 'followers'" class="user-list">
          <div v-for="item in getFilteredList(followersList)" :key="item.id" class="user-item">
            <div
              class="user-info"
              role="button"
              tabindex="0"
              @click="goToUserPage(item.userId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.photo" :src="item.photo" :size="48" round />
              <NAvatar v-else :size="48" round>
                <icon-park-outline-user />
              </NAvatar>
              <div class="user-detail">
                <div class="user-name">{{ item.userName }}</div>
                <div class="user-meta">{{ item.officeName }}</div>
              </div>
            </div>
            <div class="user-actions">
              <NButton size="small" type="warning" @click="removeFollower(item.id)">移除</NButton>
            </div>
          </div>
          <NEmpty v-if="getFilteredList(followersList).length === 0" description="暂无粉丝" />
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
.follow-manager {
  max-height: 500px;
  overflow-y: auto;
}

.search-bar {
  margin-bottom: 16px;
}

.follow-tabs {
  margin-bottom: 16px;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.user-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
  transition: background-color 0.2s;
}

.user-item:hover {
  background: var(--n-color-hover);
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
  gap: 4px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color);
}

.user-meta {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.user-actions {
  display: flex;
  gap: 8px;
}
</style>
