<template>
  <div class="course-list-container">
    <!-- 筛选工具栏 -->
    <div class="filter-toolbar">
      <n-input
        v-model:value="searchKeyword"
        placeholder="搜索课程..."
        clearable
        @keyup.enter="handleSearch"
        style="width: 240px"
      >
        <template #prefix>
          <n-icon aria-hidden="true"><search-icon /></n-icon>
        </template>
      </n-input>

      <n-select
        v-model:value="filterCategory"
        :options="categoryOptions"
        placeholder="课程分类"
        clearable
        style="width: 140px"
      />

      <n-select
        v-model:value="filterSort"
        :options="sortOptions"
        placeholder="排序方式"
        style="width: 130px"
      />

      <n-select
        v-model:value="filterFree"
        :options="freeOptions"
        placeholder="价格筛选"
        clearable
        style="width: 110px"
      />

      <n-button @click="handleReset">重置</n-button>
    </div>

    <!-- 课程数量统计 -->
    <div class="course-count">
      共找到 <span class="count-number">{{ totalCount }}</span> 个课程
    </div>

    <!-- 课程网格 -->
    <div class="course-grid" v-loading="loading">
      <n-empty v-if="!loading && courseList.length === 0" description="暂无课程" />
      <div v-else class="grid-container">
        <CourseCard
          v-for="item in courseList"
          :key="item.id"
          :course="item"
          @click="handleCardClick(item)"
        />
      </div>
    </div>

    <!-- 分页 -->
    <div class="pagination-wrapper" v-if="totalCount > 0">
      <n-pagination
        v-model:page="pageNo"
        :page-count="totalPages"
        :page-slot="7"
        show-quick-jumper
        show-size-picker
        :page-sizes="[12, 24, 36, 48]"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NInput, NIcon, NSelect, NButton, NEmpty, NPagination, useMessage
} from 'naive-ui';
;
import { fetchCollegeCourseList } from '@/service/api/market';
import CourseCard from './CourseCard.vue';

interface Props {
  categoryId?: string;
  courseType?: string;
}

const props = withDefaults(defineProps<Props>(), {
  categoryId: '',
  courseType: 'professional'
});

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const filterCategory = ref<string | null>(null);
const filterSort = ref('default');
const filterFree = ref<boolean | null>(null);
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);
const courseList = ref<any[]>([]);

const categoryOptions = [
  { label: '前端开发', value: 'frontend' },
  { label: '后端开发', value: 'backend' },
  { label: '运维部署', value: 'devops' },
  { label: '产品设计', value: 'product' },
  { label: '测试工程', value: 'test' }
];

const sortOptions = [
  { label: '默认排序', value: 'default' },
  { label: '最新发布', value: 'new' },
  { label: '最热门的', value: 'hot' },
  { label: '价格升序', value: 'price_asc' },
  { label: '价格降序', value: 'price_desc' }
];

const freeOptions = [
  { label: '全部', value: null },
  { label: '免费', value: true },
  { label: '付费', value: false }
];

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

const loadCourseList = async () => {
  loading.value = true;
  try {
    const res = await fetchCollegeCourseList({
      keyword: searchKeyword.value || undefined,
      categoryId: filterCategory.value || props.categoryId || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      courseList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载课程列表失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadCourseList();
};

const handleReset = () => {
  searchKeyword.value = '';
  filterCategory.value = null;
  filterSort.value = 'default';
  filterFree.value = null;
  pageNo.value = 1;
  loadCourseList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadCourseList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handlePageSizeChange = (pageSize: number) => {
  pageSize.value = pageSize;
  pageNo.value = 1;
  loadCourseList();
};

const handleCardClick = (course: any) => {
  router.push(`/college/${props.courseType}/detail/${course.id}`);
};

watch([filterCategory, filterSort, filterFree], () => {
  pageNo.value = 1;
  loadCourseList();
});

watch(() => props.categoryId, () => {
  filterCategory.value = props.categoryId as string | null;
  loadCourseList();
});

onMounted(() => {
  if (props.categoryId) {
    filterCategory.value = props.categoryId as string | null;
  }
  loadCourseList();
});
</script>

<style scoped>
.course-list-container {
  padding: 0;
}

.filter-toolbar {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  align-items: center;
}

.course-count {
  font-size: 14px;
  color: #666;
  margin-bottom: 16px;
}

.count-number {
  color: #667eea;
  font-weight: 600;
}

.course-grid {
  min-height: 400px;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}
</style>
