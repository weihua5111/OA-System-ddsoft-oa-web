/** * 问卷详情页面 * FlowEngine 社区问卷模块 * 功能：问卷详情展示、统计图表、参与名单、管理操作 * @author chenweihua */
<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPagination,
  NPopconfirm,
  NProgress,
  NResult,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, NTagType } from 'naive-ui';
import dayjs from 'dayjs';
import {
  fetchQuestionnaireClose,
  fetchQuestionnaireDetail,
  fetchQuestionnaireExport,
  fetchQuestionnaireParticipants,
  fetchQuestionnairePublish,
  fetchQuestionnaireRemove,
  fetchQuestionnaireStatistics
} from '@/service/api/community';
import type {
  CommunityQuestionnaire,
  CommunityQuestionnaireParticipant,
  CommunityQuestionnaireParticipantQuery,
  CommunityQuestionnaireQuestionStat,
  CommunityQuestionnaireStatisticsResp
} from '@/service/api/community/types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityQuestionnaireDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

/** 问卷ID */
const questionnaireId = computed(() => route.params.id as string);

/** 加载状态 */
const loading = ref(false);
const statisticsLoading = ref(false);
const participantsLoading = ref(false);

/** 问卷数据 */
const questionnaire = ref<CommunityQuestionnaire>({
  id: '',
  title: '',
  description: '',
  state: 'draft',
  startTime: '',
  endTime: '',
  anonymous: false,
  participantCount: 0,
  submittedCount: 0,
  createUser: '',
  createTime: '',
  questions: []
});

/** 统计数据 */
const statistics = ref<CommunityQuestionnaireStatisticsResp | null>(null);

/** 参与者列表 */
const participantList = ref<CommunityQuestionnaireParticipant[]>([]);
const participantTotal = ref(0);

/** 参与者分页 */
const participantPagination = reactive({
  page: 1,
  pageSize: 10
});

/** 搜索表单 */
const participantSearch = reactive({
  keyword: ''
});

/** 当前 Tab */
const activeTab = ref('info');

/** 是否为创建者/管理员 */
const isAdmin = computed(() => {
  return questionnaire.value.createUser === 'admin' || true; // TODO: 根据实际权限判断
});

/** 问卷状态文本 */
const stateText = computed(() => {
  const stateMap: Record<string, string> = {
    draft: '草稿',
    published: '收集中',
    closed: '已结束'
  };
  return stateMap[questionnaire.value.state] || '未知';
});

/** 问卷状态类型 */
const stateType = computed(() => {
  const typeMap: Record<string, 'default' | 'success' | 'warning'> = {
    draft: 'default',
    published: 'success',
    closed: 'warning'
  };
  return typeMap[questionnaire.value.state] || 'default';
});

/** 是否可以参与 */
const canParticipate = computed(() => {
  if (questionnaire.value.state !== 'published') return false;
  const now = dayjs();
  if (questionnaire.value.startTime && now.isBefore(dayjs(questionnaire.value.startTime))) return false;
  if (questionnaire.value.endTime && now.isAfter(dayjs(questionnaire.value.endTime))) return false;
  return true;
});

/** 格式化时间 */
function formatTime(time?: string) {
  if (!time) return '-';
  return dayjs(time).format('YYYY-MM-DD HH:mm');
}

/** 加载问卷详情 */
async function loadDetail() {
  if (!questionnaireId.value) {
    message.warning('缺少问卷ID');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchQuestionnaireDetail(questionnaireId.value);
    questionnaire.value = res.data || res;
  } catch (error) {
    console.error('加载问卷详情失败:', error);
    message.error('加载问卷详情失败');
  } finally {
    loading.value = false;
  }
}

/** 加载统计数据 */
async function loadStatistics() {
  if (!questionnaireId.value) return;

  statisticsLoading.value = true;
  try {
    const res = await fetchQuestionnaireStatistics(questionnaireId.value);
    statistics.value = res.data || res;
  } catch (error) {
    console.error('加载统计数据失败:', error);
  } finally {
    statisticsLoading.value = false;
  }
}

/** 加载参与者列表 */
async function loadParticipants() {
  if (!questionnaireId.value) return;

  participantsLoading.value = true;
  try {
    const params: CommunityQuestionnaireParticipantQuery = {
      pageNo: participantPagination.page,
      pageSize: participantPagination.pageSize,
      keyword: participantSearch.keyword || undefined
    };

    const res = await fetchQuestionnaireParticipants(questionnaireId.value, params);
    participantList.value = res.data?.list || res.list || [];
    participantTotal.value = res.data?.total || res.total || 0;
  } catch (error) {
    console.error('加载参与者列表失败:', error);
    message.error('加载参与者列表失败');
  } finally {
    participantsLoading.value = false;
  }
}

/** 发布问卷 */
async function handlePublish() {
  try {
    await fetchQuestionnairePublish(questionnaireId.value);
    message.success('发布成功');
    await loadDetail();
  } catch (error) {
    message.error('发布失败');
  }
}

/** 结束问卷 */
async function handleClose() {
  try {
    await fetchQuestionnaireClose(questionnaireId.value);
    message.success('问卷已结束');
    await loadDetail();
  } catch (error) {
    message.error('操作失败');
  }
}

/** 删除问卷 */
async function handleDelete() {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该问卷吗？此操作不可恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchQuestionnaireRemove(questionnaireId.value);
        message.success('删除成功');
        router.push('/community/questionnaire');
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

/** 编辑问卷 */
function handleEdit() {
  router.push({
    path: '/community/questionnaire/create',
    query: { id: questionnaireId.value }
  });
}

/** 导出结果 */
async function handleExport() {
  try {
    const blob = await fetchQuestionnaireExport(questionnaireId.value);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${questionnaire.value.title}_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (error) {
    message.error('导出失败');
  }
}

/** 参与问卷 */
function handleParticipate() {
  router.push({
    path: `/community/questionnaire/fill/${questionnaireId.value}`
  });
}

/** 参与名单分页 */
function handleParticipantPageChange(page: number) {
  participantPagination.page = page;
  loadParticipants();
}

/** 获取用户头像 */
function getAvatarUrl(photo?: string) {
  if (!photo) return undefined;
  if (photo.startsWith('http')) return photo;
  return `/api/${photo}`;
}

/** 参与者列表列定义 */
const participantColumns: DataTableColumns<CommunityQuestionnaireParticipant> = [
  {
    title: '用户',
    key: 'userName',
    width: 150,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h(NAvatar, {
          size: 'small',
          src: getAvatarUrl(row.userPhoto),
          round: true
        }),
        h('span', { class: 'user-name' }, row.userName || '匿名用户')
      ]);
    }
  },
  {
    title: '状态',
    key: 'submitState',
    width: 100,
    render(row) {
      const status = row.submitState === 1 ? { type: 'success', text: '已提交' } : { type: 'warning', text: '未提交' };
      return h(NTag, { type: status.type as NTagType, size: 'small' }, () => status.text);
    }
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 170,
    render(row) {
      return formatTime(row.submitTime);
    }
  },
  {
    title: '答题时长',
    key: 'duration',
    width: 100,
    render(row) {
      if (!row.duration) return '-';
      const minutes = Math.floor(row.duration / 60);
      const seconds = row.duration % 60;
      return `${minutes}分${seconds}秒`;
    }
  }
];

/** 题目统计图表渲染 */
function renderQuestionStatChart(stat: CommunityQuestionnaireQuestionStat, index: number) {
  const total = stat.optionStats.reduce((sum, opt) => sum + opt.selectCount, 0);

  return h('div', { key: index, class: 'stat-question' }, [
    h('div', { class: 'stat-question-header' }, [
      h('span', { class: 'question-number' }, `${index + 1}.`),
      h('span', { class: 'question-content' }, stat.questionContent)
    ]),
    h(
      'div',
      { class: 'stat-options' },
      stat.optionStats.map((opt, optIndex) =>
        h('div', { key: optIndex, class: 'stat-option' }, [
          h('div', { class: 'option-label' }, [
            h('span', { class: 'option-name' }, opt.optionContent),
            h('span', { class: 'option-count' }, `${opt.selectCount}票 (${opt.percent}%)`)
          ]),
          h(NProgress, {
            type: 'line',
            percentage: opt.percent,
            height: 8,
            color: getOptionColor(optIndex),
            railColor: '#f0f0f0',
            showIndicator: false
          })
        ])
      )
    )
  ]);
}

/** 获取选项颜色 */
function getOptionColor(index: number) {
  const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
  return colors[index % colors.length];
}

/** Tab 切换 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  if (tab === 'statistics') {
    loadStatistics();
  } else if (tab === 'participants') {
    loadParticipants();
  }
}

/** 返回列表 */
function goBack() {
  router.push('/community/questionnaire');
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="questionnaire-detail">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton @click="goBack">
          <template #icon>
            <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
          </template>
          返回
        </NButton>
        <span class="toolbar-title">问卷详情</span>
      </NSpace>

      <NSpace>
        <!-- 管理员操作 -->
        <template v-if="isAdmin">
          <NButton @click="handleEdit">
            <template #icon>
              <Icon icon="material-symbols:edit" aria-hidden="true" />
            </template>
            编辑
          </NButton>
          <NButton v-if="questionnaire.state === 'draft'" type="success" @click="handlePublish">
            <template #icon>
              <Icon icon="material-symbols:publish" aria-hidden="true" />
            </template>
            发布
          </NButton>
          <NButton v-if="questionnaire.state === 'published'" type="warning" @click="handleClose">
            <template #icon>
              <Icon icon="material-symbols:stop" aria-hidden="true" />
            </template>
            结束
          </NButton>
          <NButton @click="handleExport">
            <template #icon>
              <Icon icon="material-symbols:download" aria-hidden="true" />
            </template>
            导出
          </NButton>
          <NPopconfirm @positive-click="handleDelete">
            <template #trigger>
              <NButton type="error">
                <template #icon>
                  <Icon icon="material-symbols:delete" aria-hidden="true" />
                </template>
                删除
              </NButton>
            </template>
            确定要删除该问卷吗？
          </NPopconfirm>
        </template>

        <!-- 参与按钮 -->
        <NButton v-if="canParticipate" type="primary" @click="handleParticipate">
          <template #icon>
            <Icon icon="material-symbols:how-to-reg" aria-hidden="true" />
          </template>
          参与问卷
        </NButton>
      </NSpace>
    </div>

    <!-- 加载状态 -->
    <NSpin :show="loading">
      <div v-if="questionnaire.id">
        <!-- 统计卡片 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
          <NGi>
            <NCard class="stat-card">
              <NStatistic label="问卷状态">
                <template #default>
                  <NTag :type="stateType" size="large">{{ stateText }}</NTag>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard class="stat-card">
              <NStatistic label="参与人数">
                <template #default>
                  {{ statistics?.submittedCount || questionnaire.submittedCount || 0 }}
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard class="stat-card">
              <NStatistic label="题目数量">
                <template #default>
                  {{ questionnaire.questions?.length || 0 }}
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard class="stat-card">
              <NStatistic label="完成率">
                <template #default>{{ statistics?.completionRate || 0 }}%</template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- Tab 内容 -->
        <NCard class="content-card">
          <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
            <!-- 基本信息 -->
            <NTabPane name="info" tab="基本信息">
              <div class="info-section">
                <!-- 问卷头部 -->
                <div
                  class="questionnaire-header"
                  :style="{
                    backgroundImage: questionnaire.description
                      ? 'url(https://picsum.photos/1200/300?random=' + questionnaire.id + ')'
                      : undefined
                  }"
                >
                  <div class="header-overlay">
                    <h1 class="questionnaire-title">{{ questionnaire.title }}</h1>
                    <div class="questionnaire-meta">
                      <span class="meta-item">
                        <Icon icon="material-symbols:person" aria-hidden="true" />
                        {{ questionnaire.createUser || '系统管理员' }}
                      </span>
                      <span class="meta-item">
                        <Icon icon="material-symbols:schedule" aria-hidden="true" />
                        {{ formatTime(questionnaire.startTime) }} - {{ formatTime(questionnaire.endTime) }}
                      </span>
                      <span v-if="questionnaire.anonymous" class="meta-item anonymous">
                        <Icon icon="material-symbols:visibility-off" aria-hidden="true" />
                        匿名参与
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 问卷说明 -->
                <div v-if="questionnaire.description" class="questionnaire-description">
                  <h3>问卷说明</h3>
                  <p>{{ questionnaire.description }}</p>
                </div>

                <!-- 题目列表 -->
                <div class="questions-list">
                  <h3>问卷题目</h3>
                  <div v-for="(question, index) in questionnaire.questions" :key="question.id" class="question-item">
                    <div class="question-header">
                      <span class="question-number">{{ index + 1 }}.</span>
                      <span class="question-content" v-html="sanitizeRichTextHtml(question.questionContent)"></span>
                      <NTag v-if="question.required" type="error" size="small">必填</NTag>
                      <NTag type="info" size="small">
                        {{
                          question.questionType === 'radio'
                            ? '单选题'
                            : question.questionType === 'checkbox'
                              ? '多选题'
                              : question.questionType === 'textarea'
                                ? '问答题'
                                : '填空题'
                        }}
                      </NTag>
                    </div>

                    <!-- 选择题选项 -->
                    <div
                      v-if="question.questionType === 'radio' || question.questionType === 'checkbox'"
                      class="options-list"
                    >
                      <div v-for="option in question.options" :key="option.id" class="option-item">
                        <span class="option-prefix">{{ question.questionType === 'radio' ? '○' : '□' }}</span>
                        <span class="option-content" v-html="sanitizeRichTextHtml(option.optionContent)"></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </NTabPane>

            <!-- 统计图表 -->
            <NTabPane name="statistics" tab="统计图表">
              <NSpin :show="statisticsLoading">
                <div v-if="statistics" class="statistics-section">
                  <!-- 总体统计 -->
                  <div class="stats-summary">
                    <div class="summary-item">
                      <span class="summary-label">总参与人数</span>
                      <span class="summary-value">{{ statistics.totalParticipants }}</span>
                    </div>
                    <div class="summary-item">
                      <span class="summary-label">已提交人数</span>
                      <span class="summary-value">{{ statistics.submittedCount }}</span>
                    </div>
                    <div class="summary-item">
                      <span class="summary-label">完成率</span>
                      <span class="summary-value">{{ statistics.completionRate }}%</span>
                    </div>
                  </div>

                  <!-- 题目统计 -->
                  <div v-if="statistics.questionStats?.length" class="question-stats">
                    <div
                      v-for="(stat, index) in statistics.questionStats"
                      :key="stat.questionId"
                      class="stat-question-card"
                    >
                      <RenderQuestionStatChart :stat="stat" :index="index" />
                    </div>
                  </div>

                  <NEmpty v-else description="暂无统计数据" />
                </div>
                <NEmpty v-else description="暂无统计数据" />
              </NSpin>
            </NTabPane>

            <!-- 参与名单 -->
            <NTabPane name="participants" tab="参与名单">
              <NSpin :show="participantsLoading">
                <!-- 搜索 -->
                <div class="search-bar">
                  <NInput
                    v-model:value="participantSearch.keyword"
                    placeholder="搜索用户名..."
                    clearable
                    style="width: 200px"
                    @keyup.enter="loadParticipants"
                  />
                  <NButton type="primary" @click="loadParticipants">搜索</NButton>
                </div>

                <!-- 参与者表格 -->
                <NDataTable
                  :columns="participantColumns"
                  :data="participantList"
                  :pagination="false"
                  :bordered="true"
                  :row-key="(row: CommunityQuestionnaireParticipant) => row.id"
                  striped
                />

                <NEmpty v-if="participantList.length === 0 && !participantsLoading" description="暂无参与数据" />

                <!-- 分页 -->
                <div v-if="participantTotal > 0" class="pagination">
                  <NPagination
                    v-model:page="participantPagination.page"
                    :page-count="Math.ceil(participantTotal / participantPagination.pageSize)"
                    :page-slot="5"
                    @update:page="handleParticipantPageChange"
                  />
                </div>
              </NSpin>
            </NTabPane>
          </NTabs>
        </NCard>
      </div>

      <NResult v-else status="info" title="问卷不存在" description="该问卷可能已被删除或您没有访问权限">
        <template #footer>
          <NButton @click="goBack">返回列表</NButton>
        </template>
      </NResult>
    </NSpin>
  </div>
</template>

<style scoped>
.questionnaire-detail {
  padding: 16px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 16px;
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
}

/* 内容卡片 */
.content-card {
  margin-bottom: 16px;
}

/* 基本信息 */
.info-section {
  padding: 0 8px;
}

.questionnaire-header {
  position: relative;
  height: 180px;
  background-size: cover;
  background-position: center;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 20px;
}

.header-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.9) 0%, rgba(118, 75, 162, 0.9) 100%);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  color: white;
  padding: 24px;
}

.questionnaire-title {
  font-size: 28px;
  font-weight: 600;
  margin: 0 0 16px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.questionnaire-meta {
  display: flex;
  gap: 24px;
  font-size: 14px;
  opacity: 0.9;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.meta-item.anonymous {
  background: rgba(255, 255, 255, 0.2);
  padding: 4px 12px;
  border-radius: 20px;
}

.questionnaire-description {
  padding: 16px 20px;
  background: #f9f9f9;
  border-radius: 8px;
  margin-bottom: 20px;
}

.questionnaire-description h3 {
  margin: 0 0 12px;
  font-size: 16px;
  color: var(--text-1);
}

.questionnaire-description p {
  margin: 0;
  line-height: 1.6;
  color: var(--text-2);
}

.questions-list h3 {
  margin: 0 0 16px;
  font-size: 16px;
  color: var(--text-1);
}

.questions-list {
  margin-bottom: 24px;
}

.question-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 8px;
  margin-bottom: 12px;
}

.question-header {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 12px;
}

.question-number {
  color: #667eea;
  font-weight: 600;
  font-size: 16px;
}

.question-content {
  flex: 1;
  font-size: 15px;
  line-height: 1.6;
}

.options-list {
  padding-left: 24px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.option-item:last-child {
  border-bottom: none;
}

.option-prefix {
  color: var(--text-3);
  font-size: 16px;
}

.option-content {
  font-size: 14px;
  color: var(--text-1);
}

/* 统计图表 */
.statistics-section {
  padding: 0 8px;
}

.stats-summary {
  display: flex;
  gap: 24px;
  padding: 16px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  margin-bottom: 20px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  color: white;
}

.summary-label {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 4px;
}

.summary-value {
  font-size: 24px;
  font-weight: 600;
}

.question-stats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stat-question-card {
  padding: 20px;
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 12px;
}

.stat-question-header {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16px;
}

.stat-question-header .question-number {
  color: #667eea;
  font-weight: 600;
  margin-right: 8px;
}

.stat-question-header .question-content {
  flex: 1;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.6;
}

.stat-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-left: 24px;
}

.stat-option {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.option-label {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
}

.option-name {
  color: var(--text-1);
}

.option-count {
  color: var(--text-2);
}

/* 参与名单 */
.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

/* 用户单元格 */
:deep(.user-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.user-name) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
