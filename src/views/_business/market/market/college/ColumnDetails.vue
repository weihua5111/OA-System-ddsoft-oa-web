<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { LockClosedOutline, TimeOutline } from '@vicons/ionicons5';

// 栏目接口
interface Column {
  name?: string;
  desc?: string;
  duration?: string;
  countDown?: number;
}

// 课程项接口
interface CourseItem {
  articleTitle: string;
  homePageImag?: string;
  locked?: boolean;
  buyCount?: number;
  price?: number;
  data?: string;
  classHour?: string;
  lectureList?: string[];
  level?: string;
  infoId?: string;
  id?: string;
}

const router = useRouter();
const message = useMessage();
const loading = ref(false);
const coursesLoading = ref(false);
const currentColumn = ref<Column | null>(null);
const courseList = ref<CourseItem[]>([]);

function goContent(item: CourseItem) {
  if (item.locked) {
    message.warning('请先解锁前置课程');
    return;
  }
  router.push({ path: '/market/college/teachVideoContent', query: { id: item.infoId, setid: item.id } });
}

onMounted(() => {
  currentColumn.value = {
    name: '第一阶段 表格基础',
    desc: '10分钟上手电子表格',
    duration: '30分钟'
  };
  courseList.value = [
    {
      articleTitle: '与表格初相识',
      level: '基础',
      locked: false,
      buyCount: 690,
      price: 0,
      data: '2024-01-01',
      classHour: '10课时',
      lectureList: ['讲师A']
    },
    {
      articleTitle: '数据录入与格式',
      level: '基础',
      locked: false,
      buyCount: 580,
      price: 0,
      data: '2024-01-02',
      classHour: '12课时',
      lectureList: ['讲师B']
    },
    {
      articleTitle: '公式入门',
      level: '进阶',
      locked: true,
      buyCount: 300,
      price: 99,
      data: '',
      classHour: '8课时',
      lectureList: ['讲师C']
    },
    {
      articleTitle: '函数详解',
      level: '进阶',
      locked: true,
      buyCount: 250,
      price: 199,
      data: '',
      classHour: '15课时',
      lectureList: ['讲师D']
    }
  ];
});
</script>

<template>
  <div class="column-details-container">
    <div class="nav-breadcrumb">
      <NBreadcrumb>
        <NBreadcrumbItem>
          <RouterLink to="/market/college/home">培训学院</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>
          <RouterLink to="/market/college/column">栏目列表</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>{{ currentColumn?.name || '栏目详情' }}</NBreadcrumbItem>
      </NBreadcrumb>
    </div>
    <NSpin :show="loading">
      <div class="details-main">
        <div class="details-title">
          <span class="title-bar"></span>
          <span class="title-text">{{ currentColumn?.name }}</span>
          <NTag type="info">{{ currentColumn?.desc }}</NTag>
        </div>
        <NSpace class="time-hint" align="center">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          <span>{{ currentColumn?.duration || '30分钟' }}</span>
          <NTag v-if="currentColumn?.countDown" size="small" type="warning">
            距开始 {{ currentColumn.countDown }} 天
          </NTag>
        </NSpace>
        <NSpin :show="coursesLoading">
          <NGrid :cols="4" :x-gap="16" :y-gap="16" class="course-grid">
            <NGi v-for="(item, i) in courseList" :key="i">
              <NCard hoverable class="course-card" @click="goContent(item)">
                <div class="card-cover">
                  <img :src="item.homePageImag || '/placeholder.png'" :alt="item.articleTitle" />
                  <div v-if="item.locked" class="lock-overlay">
                    <NIcon aria-hidden="true"><LockClosedOutline /></NIcon>
                  </div>
                </div>
                <div class="card-body">
                  <div class="card-level">
                    <NTag size="tiny" :type="item.level === '基础' ? 'success' : 'warning'">
                      {{ item.level || '基础' }}
                    </NTag>
                    <span class="card-time">{{ item.data || '' }}</span>
                    <span class="card-class-hour">{{ item.classHour || '' }}</span>
                  </div>
                  <div class="card-title">{{ item.articleTitle }}</div>
                  <div class="card-lecturer">
                    <span>讲师：</span>
                    <span v-for="(l, li) in item.lectureList || []" :key="li">
                      {{ l }}{{ li < item.lectureList.length - 1 ? ', ' : '' }}
                    </span>
                  </div>
                  <div class="card-footer">
                    <span class="buy-count">{{ item.buyCount || 0 }}人已购买</span>
                    <span class="price" :class="{ free: !item.price || item.price === 0 }">
                      {{ !item.price || item.price === 0 ? '免费' : '¥' + item.price }}
                    </span>
                  </div>
                </div>
                <div class="start-btn">
                  <NButton type="primary" size="small" block :disabled="item.locked">
                    {{ item.locked ? '未解锁' : '开始学习' }}
                  </NButton>
                </div>
              </NCard>
            </NGi>
          </NGrid>
          <NEmpty v-if="courseList.length === 0 && !coursesLoading" description="暂无课程" />
        </NSpin>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.column-details-container {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}
.nav-breadcrumb {
  margin-bottom: 20px;
}
.details-main {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 24px;
}
.details-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.title-bar {
  width: 4px;
  height: 28px;
  background: #1684fc;
  border-radius: 2px;
}
.title-text {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
}
.time-hint {
  margin-bottom: 20px;
  color: var(--text-2);
  font-size: 14px;
}
.course-grid {
  margin-top: 16px;
}
.course-card {
  border-radius: 6px;
  cursor: pointer;
}
.card-cover {
  position: relative;
  height: 150px;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 10px;
  background: #e0e0e0;
}
.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.lock-overlay {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.card-body {
  padding: 0 4px;
}
.card-level {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.card-time,
.card-class-hour {
  font-size: 12px;
  color: var(--text-3);
}
.card-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-lecturer {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 6px;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}
.buy-count {
  font-size: 12px;
  color: var(--text-3);
}
.price {
  font-size: 16px;
  color: #f0022a;
  font-weight: 600;
}
.price.free {
  color: #18a058;
}
.start-btn {
  margin-top: 10px;
}
</style>
