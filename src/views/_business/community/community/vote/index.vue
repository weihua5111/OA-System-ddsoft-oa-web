<script setup lang="ts">
/**
 * 投票列表页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon, useLoadingBar } from 'naive-ui';
import type { FlatResponseData } from '@sa/axios';
import { fetchVoteDelete, fetchVoteEnd, fetchVoteList, fetchVotePublish } from '@/service/api/community';
import type { CommunityVote, CommunityVoteListResp } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import PullRefresh from '@/components/common/PullRefresh.vue';

// vote service mock 分支返回裸分页数据，就绪分支返回 flat 响应，统一解包
function unwrapVoteList(
  res: CommunityVoteListResp | FlatResponseData<unknown, CommunityVoteListResp>
): CommunityVoteListResp {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVoteListResp;
  }
  return res;
}

defineOptions({ name: 'CommunityVoteIndex' });

const router = useRouter();
const loadingBar = useLoadingBar();

const loading = ref(false);
const refreshing = ref(false);
const voteList = ref<CommunityVote[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 搜索表单
const searchForm = reactive({
  keyword: '',
  state: undefined as number | undefined
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = unwrapVoteList(
      await fetchVoteList({
        ...searchForm,
        pageNo: pageNo.value,
        pageSize: pageSize.value
      })
    );
    if (pageNo.value === 1) {
      voteList.value = res.list;
    } else {
      voteList.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

// 搜索
function handleSearch() {
  pageNo.value = 1;
  voteList.value = [];
  loadData();
}

// 重置
function handleReset() {
  Object.assign(searchForm, { keyword: '', state: undefined });
  handleSearch();
}

// 下拉加载更多
function handleLoadMore() {
  if (loading.value) return;
  if (voteList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

// 刷新
function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  loadData();
}

// 跳转到详情
function goToDetail(id: string | number) {
  router.push(`/community/vote/detail/${id}`);
}

// 跳转到创建
function goToCreate() {
  router.push('/community/vote/create');
}

// 跳转到编辑
function goToEdit(id: string | number, e: Event) {
  e.stopPropagation();
  router.push(`/community/vote/edit/${id}`);
}

// 跳转到数据统计
function goToData(id: string | number, e: Event) {
  e.stopPropagation();
  router.push(`/community/vote/data/${id}`);
}

// 跳转到参与名单
function goToParticipation(id: string | number, e: Event) {
  e.stopPropagation();
  router.push(`/community/vote/participation/${id}`);
}

// 跳转到预览
function goToPreview(id: string | number, e: Event) {
  e.stopPropagation();
  router.push(`/community/vote/preview/${id}`);
}

// 发布投票
async function handlePublish(id: string | number, e: Event) {
  e.stopPropagation();
  try {
    await fetchVotePublish(id);
    window.$message.success('发布成功');
    handleRefresh();
  } catch {
    window.$message.error('发布失败');
  }
}

// 结束投票
async function handleEnd(id: string | number, e: Event) {
  e.stopPropagation();
  try {
    await fetchVoteEnd(id);
    window.$message.success('结束成功');
    handleRefresh();
  } catch {
    window.$message.error('结束失败');
  }
}

// 删除投票
async function handleDelete(id: string | number, e: Event) {
  e.stopPropagation();
  try {
    const dialog = window.$dialog;
    if (!dialog) {
      window.$message?.error('当前环境不支持确认弹窗');
      return;
    }
    await new Promise<void>((resolve, reject) => {
      dialog.warning({
        title: '确认删除',
        content: '确定要删除这个投票吗？此操作不可恢复。',
        positiveText: '确认删除',
        negativeText: '取消',
        onPositiveClick: () => resolve(),
        onNegativeClick: () => reject()
      });
    });
    loadingBar.start();
    await fetchVoteDelete(id);
    loadingBar.finish();
    window.$message.success('删除成功');
    handleRefresh();
  } catch {
    loadingBar.finish();
  }
}

// 获取状态标签
function getStatusTag(state: string | number) {
  const stateMap: Record<string, { type: string; text: string }> = {
    draft: { type: 'default', text: '草稿' },
    0: { type: 'default', text: '草稿' },
    published: { type: 'success', text: '进行中' },
    1: { type: 'success', text: '进行中' },
    ended: { type: 'warning', text: '已结束' },
    2: { type: 'warning', text: '已结束' },
    cancelled: { type: 'error', text: '已取消' },
    3: { type: 'error', text: '已取消' }
  };
  return stateMap[String(state)] || { type: 'default', text: '未知' };
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleDateString(getLocale());
}

// 判断是否过期
function isExpired(endTime?: string) {
  if (!endTime) return false;
  return new Date(endTime) < new Date();
}

// 获取操作按钮
function getActions(vote: CommunityVote) {
  const state = Number(vote.state);
  const actions: Array<{ key: string; label: string; type?: string; danger?: boolean }> = [];

  // 编辑 - 草稿和未发布状态可以编辑
  if (state === 0) {
    actions.push({ key: 'edit', label: '编辑' });
    actions.push({ key: 'publish', label: '发布', type: 'primary' });
  }
  // 已发布状态
  if (state === 1 || state === 2) {
    actions.push({ key: 'end', label: '结束', type: 'warning' });
  }
  // 查看数据 - 所有状态都可以
  actions.push({ key: 'data', label: '数据' });
  actions.push({ key: 'participation', label: '参与名单' });
  // 预览
  actions.push({ key: 'preview', label: '预览' });
  // 删除 - 草稿状态可以删除
  if (state === 0) {
    actions.push({ key: 'delete', label: '删除', danger: true });
  }

  return actions;
}

// 执行操作
async function handleAction(action: { key: string }, vote: CommunityVote, e: Event) {
  e.stopPropagation();
  switch (action.key) {
    case 'edit':
      goToEdit(vote.id, e);
      break;
    case 'publish':
      await handlePublish(vote.id, e);
      break;
    case 'end':
      await handleEnd(vote.id, e);
      break;
    case 'data':
      goToData(vote.id, e);
      break;
    case 'participation':
      goToParticipation(vote.id, e);
      break;
    case 'preview':
      goToPreview(vote.id, e);
      break;
    case 'delete':
      await handleDelete(vote.id, e);
      break;
  }
}

// 初始化
loadData();
</script>

<template>
  <div class="vote-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">投票中心</h1>
        <span class="desc">发起投票，收集意见</span>
      </div>
      <NButton type="primary" @click="goToCreate">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-checklist" /></NIcon>
        </template>
        创建投票
      </NButton>
    </div>

    <!-- 搜索区域 -->
    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchForm.keyword"
          placeholder="搜索投票..."
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="searchForm.state"
          placeholder="投票状态"
          :options="[
            { label: '全部', value: undefined },
            { label: '草稿', value: 0 },
            { label: '进行中', value: 1 },
            { label: '已结束', value: 2 }
          ]"
          style="width: 120px"
          clearable
        />
        <NButton @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
          搜索
        </NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </NCard>

    <!-- 投票列表 -->
    <NCard class="list-card">
      <!-- naive-ui 2.43 不再提供 n-pull-refresh，已替换为自研 PullRefresh 组件 -->
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <NSpin :show="loading && voteList.length === 0">
          <div v-if="voteList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-checklist" /></NIcon>
            <p>暂无投票，试试发起投票吧</p>
            <NButton type="primary" @click="goToCreate">创建投票</NButton>
          </div>
          <div v-else class="vote-grid">
            <div
              v-for="item in voteList"
              :key="item.id"
              class="vote-card"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div
                class="vote-cover"
                :style="{ backgroundImage: item.backgroundPhoto ? `url(${item.backgroundPhoto})` : undefined }"
              >
                <NTag :type="getStatusTag(item.state).type as any" class="vote-status">
                  {{ getStatusTag(item.state).text }}
                </NTag>
              </div>
              <div class="vote-info">
                <h3 class="vote-title">{{ item.title }}</h3>
                <p class="vote-desc">
                  {{ item.explainText?.substring(0, 60) }}{{ (item.explainText?.length || 0) > 60 ? '...' : '' }}
                </p>
                <div class="vote-meta">
                  <div class="meta-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
                    <span>{{ item.createUserName || '匿名' }}</span>
                  </div>
                  <div class="meta-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-people" /></NIcon>
                    <span>{{ item.voteCount || 0 }} 人投票</span>
                  </div>
                  <div class="meta-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-time" /></NIcon>
                    <span v-if="isExpired(item.endTime)">已结束</span>
                    <span v-else-if="item.endTime">截止 {{ formatTime(item.endTime) }}</span>
                    <span v-else>无截止时间</span>
                  </div>
                </div>
                <!-- 操作按钮 -->
                <div class="vote-actions" @click.stop>
                  <template v-for="action in getActions(item)" :key="action.key">
                    <NButton
                      size="small"
                      :type="action.type as any"
                      :danger="action.danger"
                      quaternary
                      @click="handleAction(action, item, $event)"
                    >
                      {{ action.label }}
                    </NButton>
                  </template>
                </div>
              </div>
            </div>
          </div>
          <div v-if="voteList.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </PullRefresh>
    </NCard>
  </div>
</template>

<style scoped>
.vote-index {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  flex-direction: column;
}

.title {
  font-size: 24px;
  font-weight: 600;
  margin: 0;
}

.desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.search-card {
  margin-bottom: 16px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.empty p {
  margin-bottom: 16px;
}

.vote-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.vote-card {
  border-radius: 8px;
  overflow: hidden;
  background: var(--n-card-color);
  border: 1px solid var(--n-border-color);
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.vote-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.vote-cover {
  height: 100px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  background-size: cover;
  background-position: center;
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 8px;
}

.vote-status {
  position: absolute;
  top: 8px;
  right: 8px;
}

.vote-info {
  padding: 12px;
}

.vote-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-desc {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 0 0 12px;
  line-height: 1.4;
  height: 36px;
  overflow: hidden;
}

.vote-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.vote-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>
