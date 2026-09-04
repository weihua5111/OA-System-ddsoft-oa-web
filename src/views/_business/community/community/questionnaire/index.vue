<script setup lang="ts">
/**
 * 问卷列表页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
import { NIcon } from 'naive-ui';

import { useRouter } from 'vue-router';
import type { CommunityQuestionnaire } from '@/service/api/community/types';
import PullRefresh from '@/components/common/PullRefresh.vue';
import { getLocale } from '@/utils/format';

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
      <n-button type="primary" @click="goToCreate">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-file-search" /></NIcon>
        </template>
        创建问卷
      </n-button>
    </div>

    <!-- 搜索区域 -->
    <n-card class="search-card">
      <n-space>
        <n-input
          v-model:value="searchForm.keyword"
          placeholder="搜索问卷..."
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
        </n-input>
        <n-select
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
        <n-button @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
          搜索
        </n-button>
        <n-button @click="handleReset">重置</n-button>
      </n-space>
    </n-card>

    <!-- 问卷列表 -->
    <n-card class="list-card">
      <!-- naive-ui 2.43 不再提供 n-pull-refresh，已替换为自研 PullRefresh 组件 -->
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <n-spin :show="loading && questionnaireList.length === 0">
          <div v-if="questionnaireList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-file-search" /></NIcon>
            <p>暂无问卷，试试创建问卷吧</p>
            <n-button type="primary" @click="goToCreate">创建问卷</n-button>
          </div>
          <div v-else class="questionnaire-list">
            <div
              v-for="item in questionnaireList"
              :key="item.id"
              class="questionnaire-item"
              @click="goToDetail(item.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="item-header">
                <h3 class="item-title">{{ item.title }}</h3>
                <n-tag
                  :type="getStatusTag(item.state).type as any"
                  size="small"
                >
                  {{ getStatusTag(item.state).text }}
                </n-tag>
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
                  <n-button
                    v-if="canParticipate(item)"
                    type="primary"
                    size="tiny"
                    @click.stop="goToDetail(item.id)"
                  >
                    立即参与
                  </n-button>
                </div>
              </div>
            </div>
          </div>
          <div v-if="questionnaireList.length < total" class="load-more">
            <n-button :loading="loading" @click="handleLoadMore">加载更多</n-button>
          </div>
        </n-spin>
      </PullRefresh>
    </n-card>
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
  transition: border-color 0.2s, box-shadow 0.2s;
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
