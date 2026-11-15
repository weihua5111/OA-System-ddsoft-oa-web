<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCarousel,
  NCarouselItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { PersonOutline, TimeOutline } from '@vicons/ionicons5';

// Banner项接口
interface BannerItem {
  articleTitle?: string;
  childTitle?: string;
  homePageImag?: string;
  infoId?: string;
}

// 分类项接口
interface ClassifyItem {
  name: string;
  id: string;
}

// 课程项接口
interface CourseItem {
  articleTitle: string;
  homePageImag?: string;
  buyCount?: number;
  price?: number;
  data?: string;
  classHour?: string;
  lectureList?: string[];
  labelList?: string[];
  infoId: string;
}

const router = useRouter();
const message = useMessage();
const loading = ref(false);
const bannerList = ref<BannerItem[]>([]);
const classifyList = ref<ClassifyItem[]>([
  { name: '全部', id: '' },
  { name: '表格基础', id: '1' },
  { name: '数据分析', id: '2' },
  { name: '函数应用', id: '3' },
  { name: '实战进阶', id: '4' }
]);
const activeClassify = ref(0);
const currentSort = ref(3);
const sortOptions = [
  { label: '人气', value: 1 },
  { label: '评分', value: 2 },
  { label: '最新', value: 3 }
];
const liveList = ref<CourseItem[]>([]);

function handleCarouselChange(index: number) {
  // banner index change
}

function handleBannerClick(item: BannerItem) {
  router.push({ path: '/market/college/teachVideoContent', query: { id: item.infoId } });
}

function handleClassifyClick(index: number, item: ClassifyItem) {
  activeClassify.value = index;
  loadCourses(item.id);
}

function handleSort(sort: number) {
  currentSort.value = sort;
  loadCourses(classifyList.value[activeClassify.value]?.id || '');
}

function goContent(item: CourseItem) {
  router.push({ path: '/market/college/teachVideoContent', query: { id: item.infoId } });
}

function loadCourses(classId?: string) {
  loading.value = true;
  // Mock data
  liveList.value = [
    {
      articleTitle: 'WPS表格零基础入门',
      homePageImag: '',
      buyCount: 690,
      price: 0,
      data: '2024-01-01',
      classHour: '10课时',
      lectureList: ['讲师A'],
      labelList: ['热门', '推荐'],
      infoId: '1'
    },
    {
      articleTitle: '电子表格高效办公技巧',
      homePageImag: '',
      buyCount: 520,
      price: 99,
      data: '2024-01-05',
      classHour: '8课时',
      lectureList: ['讲师B'],
      labelList: ['进阶'],
      infoId: '2'
    },
    {
      articleTitle: '数据分析从入门到精通',
      homePageImag: '',
      buyCount: 480,
      price: 199,
      data: '2024-01-10',
      classHour: '15课时',
      lectureList: ['讲师C', '讲师D'],
      labelList: ['实战'],
      infoId: '3'
    },
    {
      articleTitle: 'Excel函数大全',
      homePageImag: '',
      buyCount: 350,
      price: 0,
      data: '2024-01-15',
      classHour: '12课时',
      lectureList: ['讲师E'],
      labelList: ['热门'],
      infoId: '4'
    },
    {
      articleTitle: '图表可视化实战',
      homePageImag: '',
      buyCount: 280,
      price: 129,
      data: '2024-01-20',
      classHour: '6课时',
      lectureList: ['讲师F'],
      labelList: ['进阶'],
      infoId: '5'
    },
    {
      articleTitle: 'VLOOKUP深度应用',
      homePageImag: '',
      buyCount: 210,
      price: 89,
      data: '2024-02-01',
      classHour: '5课时',
      lectureList: ['讲师G'],
      labelList: ['实战'],
      infoId: '6'
    },
    {
      articleTitle: '数据透视表完全指南',
      homePageImag: '',
      buyCount: 180,
      price: 0,
      data: '2024-02-05',
      classHour: '7课时',
      lectureList: ['讲师H'],
      labelList: ['推荐'],
      infoId: '7'
    },
    {
      articleTitle: 'Power Query数据处理',
      homePageImag: '',
      buyCount: 150,
      price: 299,
      data: '2024-02-10',
      classHour: '10课时',
      lectureList: ['讲师I'],
      labelList: ['高级'],
      infoId: '8'
    }
  ];
  loading.value = false;
}

onMounted(() => {
  bannerList.value = [
    { articleTitle: 'WPS一站式考试通关平台', childTitle: '站式考试通关平台', homePageImag: '' },
    { articleTitle: '数据分析实战课程', childTitle: '企业级数据处理技巧', homePageImag: '' },
    { articleTitle: '函数应用大师', childTitle: '从入门到精通', homePageImag: '' }
  ];
  loadCourses();
});
</script>

<template>
  <div class="professional-container">
    <!-- 轮播图 -->
    <div class="banner-wrap">
      <NCard :bordered="false" class="banner-card">
        <NCarousel class="main-carousel" effect="card" :interval="4000" @update:current-index="handleCarouselChange">
          <NCarouselItem v-for="(item, i) in bannerList" :key="i">
            <div
              class="banner-slide"
              role="button"
              tabindex="0"
              @click="handleBannerClick(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <img :src="'/api' + item.homePageImag" :alt="item.articleTitle" class="banner-img" />
              <div class="banner-desc">
                <div class="banner-main-title">{{ item.articleTitle }}</div>
                <div class="banner-sub-title">{{ item.childTitle }}</div>
              </div>
            </div>
          </NCarouselItem>
          <NCarouselItem v-for="(item, i) in bannerList.slice(0, 2)" :key="'ext' + i">
            <div class="banner-slide stub">
              <div class="banner-img-placeholder">
                <span>暂无封面</span>
              </div>
            </div>
          </NCarouselItem>
        </NCarousel>
      </NCard>
    </div>
    <!-- 分类筛选 -->
    <div class="filter-wrap">
      <NCard :bordered="false" class="filter-card">
        <div class="filter-header">
          <span class="filter-title">分类</span>
        </div>
        <NSpace class="filter-tags">
          <NTag
            v-for="(item, i) in classifyList"
            :key="i"
            :type="activeClassify === i ? 'primary' : 'default'"
            :bordered="activeClassify !== i"
            round
            clickable
            @click="handleClassifyClick(i, item)"
          >
            {{ item.name }}
          </NTag>
        </NSpace>
      </NCard>
    </div>
    <!-- 排序 -->
    <div class="sort-wrap">
      <NSpace align="center">
        <span class="sort-label">综合</span>
        <NButton
          v-for="s in sortOptions"
          :key="s.value"
          text
          :style="{
            color: currentSort === s.value ? '#1684fc' : '#666',
            fontWeight: currentSort === s.value ? 600 : 400
          }"
          @click="handleSort(s.value)"
        >
          {{ s.label }}
          <template v-if="currentSort === s.value" #icon>
            <Icon icon="ion:-caret-down-outline" aria-hidden="true" />
          </template>
        </NButton>
      </NSpace>
    </div>
    <!-- 课程列表 -->
    <div class="course-list-wrap">
      <NSpin :show="loading">
        <NGrid :cols="4" :x-gap="20" :y-gap="20">
          <NGi v-for="(item, i) in liveList" :key="i">
            <NCard hoverable class="course-card" @click="goContent(item)">
              <div class="card-cover">
                <img :src="'/api' + item.homePageImag" :alt="item.articleTitle" class="cover-img" />
                <div class="cover-labels">
                  <NTag
                    v-for="(tag, ti) in item.labelList || []"
                    :key="ti"
                    size="tiny"
                    color="#1684fc"
                    :bordered="false"
                  >
                    {{ tag }}
                  </NTag>
                </div>
              </div>
              <div class="card-body">
                <div class="card-title">{{ item.articleTitle }}</div>
                <div class="card-meta">
                  <span class="meta-item">
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                    {{ item.data || '' }} {{ item.classHour ? item.classHour + '课时' : '' }}
                  </span>
                </div>
                <div class="card-lecturer">
                  <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                  讲师：
                  <span v-for="(l, li) in item.lectureList || []" :key="li">
                    {{ l }}{{ li < item.lectureList.length - 1 ? ', ' : '' }}
                  </span>
                </div>
                <div class="card-footer">
                  <span class="buy-count">{{ item.buyCount || 0 }}人购买</span>
                  <span class="price" :class="{ free: !item.price }">
                    {{ !item.price ? '免费' : '¥' + item.price }}
                  </span>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
        <NEmpty v-if="liveList.length === 0 && !loading" description="暂无课程" />
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.professional-container {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}
.banner-card {
  border-radius: 8px;
  margin-bottom: 16px;
}
.main-carousel {
  text-align: center;
}
.banner-slide {
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}
.banner-img {
  width: 100%;
  height: 260px;
  object-fit: cover;
  background: linear-gradient(135deg, #1684fc, #4da6ff);
}
.banner-desc {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
}
.banner-main-title {
  font-size: 18px;
  font-weight: 600;
}
.banner-sub-title {
  font-size: 14px;
  opacity: 0.9;
  margin-top: 4px;
}
.banner-img-placeholder {
  width: 100%;
  height: 260px;
  background: #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  font-size: 14px;
}
.filter-card {
  border-radius: 8px;
  margin-bottom: 16px;
}
.filter-header {
  margin-bottom: 12px;
}
.filter-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}
.sort-wrap {
  margin-bottom: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px 16px;
}
.sort-label {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 600;
  margin-right: 16px;
}
.course-list-wrap {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}
.course-card {
  border-radius: 6px;
  cursor: pointer;
}
.card-cover {
  position: relative;
  height: 163px;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 12px;
  background: #e0e0e0;
}
.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cover-labels {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 4px;
}
.card-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}
.card-lecturer {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px solid #f5f5f5;
}
.buy-count {
  font-size: 12px;
  color: var(--text-3);
}
.price {
  font-size: 16px;
  font-weight: 600;
  color: #f0022a;
}
.price.free {
  color: #18a058;
}
</style>
