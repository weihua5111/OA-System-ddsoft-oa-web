<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NInput,
  NList,
  NListItem,
  NPagination,
  NSelect,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchCollegeCourseList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const filterType = ref(null);
const filterStatus = ref(null);
const pageNo = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const loading = ref(false);
const courseList = ref<any[]>([]);
const materials = ref<any[]>([]);

const announcement = ref<any>({
  id: 1,
  title: '2026年度培训计划已发布',
  content: '2026年度全员培训计划已正式发布，请各部门员工根据实际需要选择合适的培训课程。',
  createTime: '2026-01-01'
});

const typeOptions = [
  { label: '新人培训', value: 'new' },
  { label: '技能提升', value: 'skill' },
  { label: '管理培训', value: 'management' },
  { label: '专题培训', value: 'special' }
];

const statusOptions = [
  { label: '报名中', value: 'signup' },
  { label: '进行中', value: 'ongoing' },
  { label: '已结束', value: 'ended' }
];

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

const loadCourseList = async () => {
  loading.value = true;
  try {
    const res = await fetchCollegeCourseList({
      keyword: searchKeyword.value || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      courseList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载培训课程失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadCourseList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadCourseList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToDetail = (course: any) => {
  router.push(`/college/inner/detail/${course.id}`);
};

const getStatusClass = (status: string) => {
  return (
    {
      signup: 'status-signup',
      ongoing: 'status-ongoing',
      ended: 'status-ended'
    }[status] || 'status-signup'
  );
};

const getStatusText = (status: string) => {
  return (
    {
      signup: '报名中',
      ongoing: '进行中',
      ended: '已结束'
    }[status] || '报名中'
  );
};

const getTypeTag = (type: string) => {
  return (
    {
      new: 'success',
      skill: 'info',
      management: 'warning',
      special: 'error'
    }[type] || 'info'
  );
};

const getTypeText = (type: string) => {
  return (
    {
      new: '新人培训',
      skill: '技能提升',
      management: '管理培训',
      special: '专题培训'
    }[type] || '专题培训'
  );
};

const canSignup = (item: any) => {
  return item.status === 'signup' && (item.studentCount || 0) < (item.maxStudents || 50);
};

const getSignupText = (item: any) => {
  if (item.status === 'ended') return '已结束';
  if ((item.studentCount || 0) >= (item.maxStudents || 50)) return '已满员';
  if (item.signed) return '已报名';
  return '立即报名';
};

const handleSignup = (item: any) => {
  if (canSignup(item)) {
    message.success('报名成功');
    item.signed = true;
    item.studentCount = (item.studentCount || 0) + 1;
  }
};

const handleDownload = (item: any) => {
  message.success(`开始下载：${item.name}`);
};

onMounted(() => {
  loadCourseList();
  materials.value = [
    { id: 1, name: '新员工培训手册.pdf', size: '2.5 MB' },
    { id: 2, name: '企业文化培训资料.pptx', size: '5.8 MB' },
    { id: 3, name: '职业技能提升指南.pdf', size: '3.2 MB' }
  ];
});
</script>

<template>
  <div class="inner-page">
    <!-- 顶部 Banner -->
    <div class="page-banner">
      <div class="banner-content">
        <h1>内部培训</h1>
        <p>企业内训 · 技能提升 · 团队成长</p>
      </div>
    </div>

    <div class="page-container">
      <!-- 内部培训公告 -->
      <NCard v-if="announcement" class="announcement-card">
        <template #header>
          <div class="announcement-header">
            <NIcon size="20" color="#faad14" aria-hidden="true"><MegaphoneIcon /></NIcon>
            <span>培训公告</span>
          </div>
        </template>
        <div class="announcement-content">
          <h3 class="announcement-title">{{ announcement.title }}</h3>
          <p class="announcement-desc">{{ announcement.content }}</p>
          <div class="announcement-meta">
            <span>
              <NIcon size="14" aria-hidden="true"><TimeIcon /></NIcon>
              发布时间：{{ announcement.createTime }}
            </span>
          </div>
        </div>
      </NCard>

      <!-- 筛选和搜索 -->
      <div class="filter-bar">
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索培训课程..."
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="filterType"
          :options="typeOptions"
          placeholder="培训类型"
          clearable
          style="width: 140px"
        />
        <NSelect
          v-model:value="filterStatus"
          :options="statusOptions"
          placeholder="培训状态"
          clearable
          style="width: 140px"
        />
      </div>

      <!-- 内训课程列表 -->
      <div class="course-list">
        <NCard v-for="item in courseList" :key="item.id" class="inner-course-card" hoverable @click="goToDetail(item)">
          <div class="course-content">
            <div class="course-cover">
              <img :src="item.coverImage || '/placeholder.png'" :alt="item.courseName" />
              <div class="status-badge" :class="getStatusClass(item.status)">
                {{ getStatusText(item.status) }}
              </div>
            </div>
            <div class="course-info">
              <h3 class="course-title">{{ item.courseName }}</h3>
              <p class="course-desc">{{ item.courseDesc || '暂无简介' }}</p>
              <div class="course-meta">
                <div class="meta-item">
                  <NIcon size="16" aria-hidden="true"><CalendarIcon /></NIcon>
                  <span>{{ item.trainingDate || '待定' }}</span>
                </div>
                <div class="meta-item">
                  <NIcon size="16" aria-hidden="true"><LocationIcon /></NIcon>
                  <span>{{ item.trainingLocation || '线上' }}</span>
                </div>
                <div class="meta-item">
                  <NIcon size="16" aria-hidden="true"><PersonIcon /></NIcon>
                  <span>{{ item.teacherName || '内部讲师' }}</span>
                </div>
              </div>
              <div class="course-stats">
                <span class="stat-item">
                  <NIcon size="14" aria-hidden="true"><PeopleIcon /></NIcon>
                  {{ item.studentCount || 0 }}/{{ item.maxStudents || 50 }} 人
                </span>
                <NTag v-if="item.type" :type="getTypeTag(item.type)" size="small">
                  {{ getTypeText(item.type) }}
                </NTag>
              </div>
            </div>
            <div class="course-action">
              <div class="action-content">
                <span v-if="item.isFree === false" class="price">￥{{ item.price || 0 }}</span>
                <span v-else class="price free">免费</span>
                <NButton
                  :type="canSignup(item) ? 'primary' : 'default'"
                  :disabled="!canSignup(item)"
                  @click.stop="handleSignup(item)"
                >
                  {{ getSignupText(item) }}
                </NButton>
              </div>
            </div>
          </div>
        </NCard>

        <NEmpty v-if="!loading && courseList.length === 0" description="暂无培训课程" />
      </div>

      <!-- 分页 -->
      <div v-if="totalCount > 0" class="pagination">
        <NPagination
          v-model:page="pageNo"
          :page-count="totalPages"
          :page-slot="7"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>

      <!-- 培训资料下载 -->
      <NCard class="materials-card" title="培训资料下载">
        <NList hoverable clickable>
          <NListItem v-for="item in materials" :key="item.id">
            <div class="material-item">
              <div class="material-icon">
                <NIcon size="24" color="#667eea" aria-hidden="true"><DocumentIcon /></NIcon>
              </div>
              <div class="material-info">
                <span class="material-name">{{ item.name }}</span>
                <span class="material-size">{{ item.size }}</span>
              </div>
              <NButton size="small" @click="handleDownload(item)">
                <template #icon>
                  <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
                </template>
                下载
              </NButton>
            </div>
          </NListItem>
        </NList>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.inner-page {
  min-height: 100vh;
}

.page-banner {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 48px 20px;
  border-radius: 0 0 12px 12px;
  margin-bottom: 24px;
}

.banner-content {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
  color: #fff;
}

.banner-content h1 {
  font-size: 32px;
  font-weight: 600;
  margin: 0 0 8px 0;
}

.banner-content p {
  font-size: 16px;
  opacity: 0.9;
  margin: 0;
}

.page-container {
  max-width: 1000px;
  margin: 0 auto;
  padding: 0 20px 40px;
}

.announcement-card {
  border-radius: 12px;
  margin-bottom: 24px;
  background: linear-gradient(135deg, #fff9e6 0%, #fffbe6 100%);
  border: 1px solid #ffe58f;
}

.announcement-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.announcement-title {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.announcement-desc {
  margin: 0 0 8px 0;
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
}

.announcement-meta {
  font-size: 12px;
  color: var(--text-3);
}

.filter-bar {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.course-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

.inner-course-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.inner-course-card:hover {
  transform: translateX(4px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

.course-content {
  display: flex;
  gap: 20px;
}

.course-cover {
  width: 200px;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  position: relative;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.status-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  color: #fff;
}

.status-signup {
  background: #52c41a;
}

.status-ongoing {
  background: rgb(var(--primary-color));
}

.status-ended {
  background: #999;
}

.course-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.course-title {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.course-desc {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: var(--text-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.course-meta {
  display: flex;
  gap: 20px;
  margin-bottom: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-2);
}

.course-stats {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-3);
}

.course-action {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.action-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.price {
  font-size: 20px;
  font-weight: 600;
  color: #f5222d;
}

.price.free {
  color: #52c41a;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-bottom: 32px;
}

.materials-card {
  border-radius: 12px;
}

.material-item {
  display: flex;
  align-items: center;
  gap: 16px;
}

.material-icon {
  flex-shrink: 0;
}

.material-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.material-name {
  font-size: 14px;
  color: var(--text-1);
}

.material-size {
  font-size: 12px;
  color: var(--text-3);
}
</style>
