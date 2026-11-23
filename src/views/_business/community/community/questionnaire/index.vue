<script setup lang="ts">
/**
 * 问卷列表页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import type { CommunityQuestionnaire } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import PullRefresh from '@/components/common/PullRefresh.vue';

defineOptions({ name: 'CommunityQuestionnaireIndex' });

const router = useRouter();

const loading = ref(false);
const refreshing = ref(false);
const questionnaireList = ref<CommunityQuestionnaire[]>([]);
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
    const res = await fetchQuestionnaireList({
      ...searchForm,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (pageNo.value === 1) {
      questionnaireList.value = res.list;
    } else {
      questionnaireList.value.push(...res.list);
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
  questionnaireList.value = [];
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
  if (questionnaireList.value.length >= total.value) return;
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
  router.push(`/community/questionnaire/detail/${id}`);
}

// 跳转到创建
function goToCreate() {
  router.push('/community/questionnaire/create');
}

// 获取状态标签
function getStatusTag(state: string | number) {
  const stateMap: Record<string, { type: string; text: string }> = {
    draft: { type: 'default', text: '草稿' },
    0: { type: 'default', text: '草稿' },
    published: { type: 'success', text: '收集中' },
    1: { type: 'success', text: '收集中' },
    closed: { type: 'warning', text: '已结束' },
    2: { type: 'warning', text: '已结束' }
  };
  return stateMap[String(state)] || { type: 'default', text: '未知' };
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleDateString(getLocale());
}

// 判断是否可参与
function canParticipate(item: CommunityQuestionnaire) {
  if (item.state !== 'published') return false;
  const now = new Date();
  if (item.startTime && new Date(item.startTime) > now) return false;
  if (item.endTime && new Date(item.endTime) < now) return false;
  return true;
}

// 初始化
loadData();
</script>

<template>
  <div class="questionnaire-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">问卷调查</h1>
        <span class="desc">创建问卷，收集反馈</span>
      </div>
      <NButton type="primary" @click="goToCreate">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-file-search" /></NIcon>
        </template>
        创建问卷
      </NButton>
    </div>

    <!-- 搜索区域 -->
    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchForm.keyword"
          placeholder="搜索问卷..."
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
          placeholder="问卷状态"
          :options="[
            { label: '全部', value: undefined },
            { label: '草稿', value: 0 },
            { label: '收集中', value: 1 },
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

    <!-- 问卷列表 -->
    <NCard class="list-card">
      <!-- naive-ui 2.43 不再提供 n-pull-refresh，已替换为自研 PullRefresh 组件 -->
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <NSpin :show="loading && questionnaireList.length === 0">
          <div v-if="questionnaireList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-file-search" /></NIcon>
            <p>暂无问卷，试试创建问卷吧</p>
            <NButton type="primary" @click="goToCreate">创建问卷</NButton>
          </div>
          <div v-else class="questionnaire-list">
            <div
              v-for="item in questionnaireList"
              :key="item.id"
              class="questionnaire-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="item-header">
                <h3 class="item-title">{{ item.title }}</h3>
                <NTag :type="getStatusTag(item.state).type as any" size="small">
                  {{ getStatusTag(item.state).text }}
                </NTag>
              </div>
              <p class="item-desc">
                {{ item.description?.substring(0, 100) }}{{ (item.description?.length || 0) > 100 ? '...' : '' }}
              </p>
              <div class="item-meta">
                <div class="meta-left">
                  <span class="meta-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-calendar" /></NIcon>
                    {{ formatTime(item.startTime) }} - {{ formatTime(item.endTime) || '无限制' }}
                  </span>
                </div>
                <div class="meta-right">
                  <span class="meta-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-people" /></NIcon>
                    {{ item.submittedCount || 0 }} 人已填写
                  </span>
                  <NButton v-if="canParticipate(item)" type="primary" size="tiny" @click.stop="goToDetail(item.id)">
                    立即参与
                  </NButton>
                </div>
              </div>
            </div>
          </div>
          <div v-if="questionnaireList.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </PullRefresh>
    </NCard>
  </div>
</template>

<style scoped>
.questionnaire-index {
  padding: 16px;
  max-width: 1000px;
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

.questionnaire-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.questionnaire-item {
  padding: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.questionnaire-item:hover {
  border-color: var(--n-primary-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.item-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.item-desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin: 0 0 12px;
  line-height: 1.5;
}

.item-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.meta-left {
  display: flex;
  gap: 16px;
}

.meta-right {
  display: flex;
  gap: 16px;
  align-items: center;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>
