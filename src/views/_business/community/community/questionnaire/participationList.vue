/** * 问卷参与名单组件 * 功能：展示某个问卷的所有参与者列表 * @author chenweihua * @description 参考j前端
participationList.vue 实现，用于查看问卷的参与情况 */
<script setup lang="ts">
/**
 * 问卷参与名单
 * @description 展示问卷参与者的详细信息列表
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NPagination,
  NSpace,
  NSpin,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import { fetchQuestionnaireDetail, fetchQuestionnaireParticipants } from '@/service/api/community';
import type { CommunityQuestionnaire, CommunityQuestionnaireParticipant } from '@/service/api/community/types';

const props = defineProps<Props>();

/**
 * Emits 定义
 */
const emit = defineEmits<{
  (e: 'close'): void;
}>();

defineOptions({ name: 'CommunityQuestionnaireParticipationList' });

/**
 * Props 定义
 */
interface Props {
  /** 问卷ID */
  questionnaireId: string | number;
}

// 状态定义
const loading = ref(false);
const questionnaireInfo = ref<CommunityQuestionnaire | null>(null);
const participantList = ref<CommunityQuestionnaireParticipant[]>([]);
const total = ref(0);

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 10
});

// 计算属性 - 替换模板中的filter方法调用
const submittedCount = computed(() => participantList.value.filter(p => p.submitState === 1).length);
const unSubmittedCount = computed(() => participantList.value.filter(p => p.submitState === 0).length);

// 搜索表单
const searchForm = reactive({
  keyword: '',
  startTime: null as number | null,
  endTime: null as number | null
});

// 搜索防抖定时器
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 加载问卷基本信息
 */
async function loadQuestionnaireInfo() {
  try {
    const data = await fetchQuestionnaireDetail(props.questionnaireId);
    questionnaireInfo.value = data;
  } catch (error) {
    console.error('加载问卷信息失败:', error);
  }
}

/**
 * 加载参与者列表
 */
async function loadParticipants() {
  loading.value = true;
  try {
    const params = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchForm.keyword || undefined,
      startTime: searchForm.startTime ? dayjs(searchForm.startTime).format('YYYY-MM-DD HH:mm:ss') : undefined,
      endTime: searchForm.endTime ? dayjs(searchForm.endTime).format('YYYY-MM-DD HH:mm:ss') : undefined
    };

    const res = await fetchQuestionnaireParticipants(props.questionnaireId, params);
    if (res) {
      participantList.value = res.list || [];
      total.value = res.total || 0;
    }
  } catch (error) {
    console.error('加载参与者列表失败:', error);
    window.$message.error('加载参与者列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 分页变化
 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadParticipants();
}

/**
 * 每页数量变化
 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadParticipants();
}

/**
 * 搜索（带防抖）
 */
function handleSearch() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    loadParticipants();
  }, 300);
}

/**
 * 重置搜索
 */
function handleReset() {
  searchForm.keyword = '';
  searchForm.startTime = null;
  searchForm.endTime = null;
  pagination.page = 1;
  loadParticipants();
}

/**
 * 获取提交状态标签
 */
function getSubmitStatusTag(submitState: number) {
  return submitState === 0 ? { type: 'warning', text: '未提交' } : { type: 'success', text: '已提交' };
}

/**
 * 格式化时间
 */
function formatTime(time?: string) {
  if (!time) return '-';
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss');
}

/**
 * 获取用户头像
 */
function getAvatarUrl(photo?: string) {
  if (!photo) return undefined;
  if (photo.startsWith('http')) return photo;
  return `/api/${photo}`;
}

/**
 * 头像加载失败处理
 */
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src =
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23999"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>';
}

// 列定义
const columns: DataTableColumns<CommunityQuestionnaireParticipant> = [
  {
    title: '用户',
    key: 'userName',
    width: 150,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h(NAvatar, {
          size: 'small',
          src: getAvatarUrl(row.userPhoto),
          onError: handleAvatarError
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
      const status = getSubmitStatusTag(row.submitState);
      return h(NTag, { type: status.type as any, size: 'small' }, () => status.text);
    }
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 180,
    render(row) {
      return formatTime(row.submitTime);
    }
  },
  {
    title: 'IP地址',
    key: 'ipAddress',
    width: 140,
    ellipsis: { tooltip: true }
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
  },
  {
    title: '得分',
    key: 'score',
    width: 80,
    render(row) {
      if (row.score === undefined || row.score === null) return '-';
      return h('span', { class: 'score' }, `${row.score}分`);
    }
  }
];

// 初始化
onMounted(() => {
  loadQuestionnaireInfo();
  loadParticipants();
});
</script>

<template>
  <NCard
    class="participation-list-card"
    :title="`参与名单 - ${questionnaireInfo?.title || '加载中...'}`"
    :bordered="true"
    :segmented="{ content: true, footer: true }"
  >
    <template #header-extra>
      <NButton text @click="emit('close')">关闭</NButton>
    </template>

    <!-- 搜索区域 -->
    <div class="search-area">
      <NSpace wrap :size="[12, 12]">
        <NInput
          v-model:value="searchForm.keyword"
          placeholder="搜索用户名"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
          @update:value="() => handleSearch()"
        />
        <NDatePicker
          v-model:value="searchForm.startTime"
          type="datetime"
          placeholder="开始时间"
          clearable
          style="width: 180px"
          @update:value="handleSearch"
        />
        <NDatePicker
          v-model:value="searchForm.endTime"
          type="datetime"
          placeholder="结束时间"
          clearable
          style="width: 180px"
          @update:value="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </div>

    <!-- 统计数据 -->
    <div class="stats-summary">
      <span class="stat-item">
        总参与人数：
        <strong>{{ total }}</strong>
      </span>
      <span class="stat-item">
        已提交：
        <strong>{{ submittedCount }}</strong>
      </span>
      <span class="stat-item">
        未提交：
        <strong>{{ unSubmittedCount }}</strong>
      </span>
    </div>

    <!-- 参与者列表 -->
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="participantList"
        :pagination="false"
        :bordered="true"
        :row-key="(row: CommunityQuestionnaireParticipant) => row.id"
        striped
      />

      <div v-if="participantList.length === 0 && !loading" class="empty">
        <NEmpty description="暂无参与数据" />
      </div>
    </NSpin>

    <!-- 分页 -->
    <template #footer>
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          :page-sizes="[10, 20, 30, 50]"
          :page-size="pagination.pageSize"
          :item-count="total"
          show-size-changer
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </template>
  </NCard>
</template>

<style scoped>
.participation-list-card {
  max-height: 80vh;
  overflow: hidden;
}

.search-area {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.stats-summary {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--n-color);
  border-radius: 8px;
}

.stat-item {
  font-size: 14px;
  color: var(--n-text-color-3);
}

.stat-item strong {
  color: var(--n-text-color-1);
  font-weight: 600;
}

.empty {
  padding: 60px 20px;
  text-align: center;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
}

/* 用户单元格样式 */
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

/* 分数样式 */
:deep(.score) {
  color: var(--n-primary-color);
  font-weight: 600;
}
</style>
