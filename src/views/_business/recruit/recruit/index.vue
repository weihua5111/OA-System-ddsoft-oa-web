<script setup lang="ts">
/**
 * 招聘管理 - 招聘信息列表页
 * @author chenweihua
 */
import { ref, reactive, onMounted, computed } from 'vue';
import type { RecruitPost, RecruitQuery } from '@/service/api/recruit';
import {
  fetchRecruitList,
  fetchPublicRecruitList,
  fetchHotRecruitList
} from '@/service/api/recruit';
import { useRouter } from 'vue-router';
import { useLoading } from '@/hooks';
import { NCard, NSpace, NButton, NInput, NSelect, NGrid, NGi, NEmpty, NTag, NPagination, NSpin } from 'naive-ui';

import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store/modules/app';
// 20260825-修复：SvgIcon 在模板中多处使用，恢复被误删的导入（@/components/common barrel 正常导出该组件）
import { SvgIcon } from '@/components/common';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'RecruitList' });

const router = useRouter();
const appStore = useAppStore();
const { t } = useI18n();

/** 视图模式 */
const viewMode = ref<'card' | 'list'>('card');

/** 搜索条件 */
const searchParams = reactive<RecruitQuery>({
  postName: '',
  postType: undefined,
  workAddress: '',
  salaryMin: undefined,
  salaryMax: undefined,
  status: '1'
});

/** 列表数据 */
const dataList = ref<RecruitPost[]>([]);

/** 总数 */
const total = ref(0);

/** 当前页 */
const page = ref(1);

/** 每页条数 */
const pageSize = ref(12);

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 职位类型选项 */
const postTypeOptions = [
  { label: '全部', value: '' },
  { label: '全职', value: '1' },
  { label: '兼职', value: '2' },
  { label: '实习', value: '3' }
];

/** 薪资范围选项 */
const salaryRangeOptions = [
  { label: '不限', value: '' },
  { label: '3K以下', value: '0-3000' },
  { label: '3K-5K', value: '3000-5000' },
  { label: '5K-10K', value: '5000-10000' },
  { label: '10K-20K', value: '10000-20000' },
  { label: '20K以上', value: '20000-999999' }
];

/** 工作地点选项 */
const addressOptions = [
  { label: '全部', value: '' },
  { label: '北京', value: '北京' },
  { label: '上海', value: '上海' },
  { label: '广州', value: '广州' },
  { label: '深圳', value: '深圳' },
  { label: '杭州', value: '杭州' },
  { label: '成都', value: '成都' },
  { label: '武汉', value: '武汉' }
];

/** 计算薪资显示文本 */
function getSalaryText(post: RecruitPost): string {
  const unit = post.salaryUnit === 'year' ? '/年' : '/月';
  if (post.salaryMin && post.salaryMax) {
    return `${post.salaryMin / 1000}K-${post.salaryMax / 1000}K${unit}`;
  } else if (post.salaryMin) {
    return `${post.salaryMin / 1000}K以上${unit}`;
  } else if (post.salaryMax) {
    return `${post.salaryMax / 1000}K以下${unit}`;
  }
  return '面议';
}

/** 获取岗位类型标签颜色 */
function getPostTypeTagType(type: string): 'success' | 'warning' | 'info' {
  switch (type) {
    case '1':
      return 'success';
    case '2':
      return 'warning';
    case '3':
      return 'info';
    default:
      return 'info';
  }
}

/** 获取岗位类型文本 */
function getPostTypeText(type: string): string {
  switch (type) {
    case '1':
      return '全职';
    case '2':
      return '兼职';
    case '3':
      return '实习';
    default:
      return type;
  }
}

/** 加载列表数据 */
async function loadData() {
  startLoading();
  try {
    const params: RecruitQuery = {
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: searchParams.postName || undefined,
      postType: searchParams.postType || undefined,
      workAddress: searchParams.workAddress || undefined
    };

    const res = await fetchPublicRecruitList(params);
    if (res.code === 200 && res.data) {
      dataList.value = res.data.list || res.data.rows || [];
      total.value = res.data.total || res.data.totalCount || 0;
    }
  } catch (error) {
    console.error('加载招聘信息失败:', error);
  } finally {
    endLoading();
  }
}

/** 搜索 */
function handleSearch() {
  page.value = 1;
  loadData();
}

/** 重置搜索 */
function handleReset() {
  searchParams.postName = '';
  searchParams.postType = undefined;
  searchParams.workAddress = '';
  searchParams.salaryMin = undefined;
  searchParams.salaryMax = undefined;
  handleSearch();
}

/** 分页变化 */
function handlePageChange(newPage: number) {
  page.value = newPage;
  loadData();
}

/** 每页条数变化 */
function handlePageSizeChange(newSize: number) {
  pageSize.value = newSize;
  page.value = 1;
  loadData();
}

/** 查看详情 */
function handleViewDetail(post: RecruitPost) {
  router.push(`/recruit/detail/${post.id}`);
}

/** 投递简历 */
function handleApply(post: RecruitPost) {
  router.push(`/recruit/apply/${post.id}`);
}

/** 切换视图模式 */
function toggleViewMode(mode: 'card' | 'list') {
  viewMode.value = mode;
}

/** 格式化日期 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(getLocale());
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="recruit-list-container p-6">
    <!-- 搜索区域 -->
    <NCard class="mb-4" :bordered="false">
      <NGrid :cols="5" :x-gap="16" :y-gap="12" item-responsive>
        <NGi span="5 m:2 l:2">
          <NInput
            v-model:value="searchParams.postName"
            :placeholder="t('recruit.searchPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <SvgIcon icon="carbon:search" class="text-gray-400" />
            </template>
          </NInput>
        </NGi>
        <NGi span="5 m:1 l:1">
          <NSelect
            v-model:value="searchParams.postType"
            :options="postTypeOptions"
            :placeholder="t('recruit.postType')"
            clearable
          />
        </NGi>
        <NGi span="5 m:1 l:1">
          <NSelect
            v-model:value="searchParams.workAddress"
            :options="addressOptions"
            :placeholder="t('recruit.workAddress')"
            clearable
          />
        </NGi>
        <NGi span="5 m:1 l:1">
          <NSpace justify="end">
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <SvgIcon icon="carbon:search" />
              </template>
              {{ t('common.search') }}
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <SvgIcon icon="carbon:reset" />
              </template>
              {{ t('common.reset') }}
            </NButton>
          </NSpace>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 视图切换和统计 -->
    <div class="flex justify-between items-center mb-4">
      <div class="text-gray-500">
        {{ t('recruit.totalPositions') }}: <span class="text-primary font-bold">{{ total }}</span>
      </div>
      <NSpace>
        <NButton
          :type="viewMode === 'card' ? 'primary' : 'default'"
          quaternary
          @click="toggleViewMode('card')"
        >
          <template #icon>
            <SvgIcon icon="carbon:app" />
          </template>
        </NButton>
        <NButton
          :type="viewMode === 'list' ? 'primary' : 'default'"
          quaternary
          @click="toggleViewMode('list')"
        >
          <template #icon>
            <SvgIcon icon="carbon:list" />
          </template>
        </NButton>
      </NSpace>
    </div>

    <!-- 加载状态 -->
    <NSpin :show="loading">
      <!-- 卡片视图 -->
      <NGrid v-if="viewMode === 'card'" :cols="4" :x-gap="16" :y-gap="16" item-responsive>
        <NGi
          v-for="post in dataList"
          :key="post.id"
          span="4 m:2 l:3"
        >
          <NCard
            class="recruit-card cursor-pointer hover:shadow-lg transition-shadow"
            :bordered="true"
            hoverable
            @click="handleViewDetail(post)"
          >
            <div class="flex flex-col h-full">
              <!-- 头部：岗位名称和类型 -->
              <div class="flex justify-between items-start mb-3">
                <h3 class="text-lg font-bold text-gray-800 truncate flex-1 mr-2">
                  {{ post.postName }}
                </h3>
                <NTag :type="getPostTypeTagType(post.postType || '')" size="small">
                  {{ getPostTypeText(post.postType || '') }}
                </NTag>
              </div>

              <!-- 薪资 -->
              <div class="salary text-xl font-bold text-red-500 mb-3">
                {{ getSalaryText(post) }}
              </div>

              <!-- 要求信息 -->
              <div class="flex flex-wrap gap-2 mb-3 text-sm text-gray-500">
                <span v-if="post.workAddress" class="flex items-center">
                  <SvgIcon icon="carbon:location" class="mr-1" />
                  {{ post.workAddress }}
                </span>
                <span v-if="post.education" class="flex items-center">
                  <SvgIcon icon="carbon:education" class="mr-1" />
                  {{ post.education }}
                </span>
              </div>

              <!-- 招聘人数和投递人数 -->
              <div class="flex justify-between text-sm text-gray-500 mb-4">
                <span>{{ t('recruit.recruitNum') }}: {{ post.recruitNum || 0 }}</span>
                <span>{{ t('recruit.applyNum') }}: {{ post.applyNum || 0 }}</span>
              </div>

              <!-- 发布时间 -->
              <div class="text-xs text-gray-400 mt-auto">
                {{ t('recruit.publishTime') }}: {{ formatDate(post.createTime) }}
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 列表视图 -->
      <NCard v-else :bordered="false" class="mb-4">
        <div v-if="dataList.length === 0" class="py-8">
          <NEmpty :description="t('common.noData')" />
        </div>
        <div v-else class="recruit-list">
          <div
            v-for="post in dataList"
            :key="post.id"
            class="recruit-list-item flex items-center p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors"
            @click="handleViewDetail(post)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <!-- 岗位名称 -->
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-3 mb-2">
                <h3 class="text-lg font-bold text-gray-800 truncate">
                  {{ post.postName }}
                </h3>
                <NTag :type="getPostTypeTagType(post.postType || '')" size="small">
                  {{ getPostTypeText(post.postType || '') }}
                </NTag>
              </div>
              <div class="flex flex-wrap gap-4 text-sm text-gray-500">
                <span v-if="post.workAddress" class="flex items-center">
                  <SvgIcon icon="carbon:location" class="mr-1" />
                  {{ post.workAddress }}
                </span>
                <span v-if="post.education" class="flex items-center">
                  <SvgIcon icon="carbon:education" class="mr-1" />
                  {{ post.education }}
                </span>
                <span v-if="post.workExperience" class="flex items-center">
                  <SvgIcon icon="carbon:time" class="mr-1" />
                  {{ post.workExperience }}
                </span>
              </div>
            </div>

            <!-- 薪资 -->
            <div class="salary text-xl font-bold text-red-500 mx-8 whitespace-nowrap">
              {{ getSalaryText(post) }}
            </div>

            <!-- 投递按钮 -->
            <NButton type="primary" size="small" @click.stop="handleApply(post)">
              {{ t('recruit.applyNow') }}
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 空状态 -->
      <div v-if="!loading && dataList.length === 0" class="py-12">
        <NEmpty :description="t('common.noData')" />
      </div>
    </NSpin>

    <!-- 分页 -->
    <div v-if="dataList.length > 0" class="flex justify-center mt-6">
      <NPagination
        v-model:page="page"
        v-model:page-size="pageSize"
        :page-sizes="[12, 24, 36, 48]"
        :page-count="Math.ceil(total / pageSize)"
        :total="total"
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped>
.recruit-card {
  height: 100%;
  min-height: 220px;
}

.recruit-list-item:last-child {
  border-bottom: none;
}

.salary {
  font-size: 1.125rem;
  line-height: 1.75rem;
}
</style>
