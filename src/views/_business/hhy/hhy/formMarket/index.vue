<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDatePicker,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import {
  CheckmarkCircleOutline,
  CloudDownloadOutline,
  DocumentTextOutline,
  EyeOutline,
  InformationCircleOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { Icon } from '@iconify/vue';
import { fetchFormMarketDetail, fetchFormMarketList } from '@/service/api/market';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

interface FormTemplate {
  id: number;
  name: string;
  description: string;
  cover: string;
  category: string;
  usageCount: number;
  rating: number;
  favorited: boolean;
  createTime: string;
  version?: string;
  fieldCount?: number;
}

const searchKey = ref('');
const categoryTab = ref('all');
const loading = ref(false);
const previewVisible = ref(false);
const installing = ref(false);
const currentItem = ref<FormTemplate | null>(null);
const templateList = ref<FormTemplate[]>([]);
const activeTab = ref('introduce');

const pagination = reactive({
  page: 1,
  pageSize: 12,
  total: 0
});

const categoryMap: Record<string, string> = {
  survey: '调查问卷',
  registration: '报名登记',
  feedback: '意见反馈',
  order: '订单管理'
};

const getCategoryName = (key: string) => categoryMap[key] || key;

const filteredList = computed(() => {
  let list = templateList.value;
  if (categoryTab.value !== 'all') {
    list = list.filter(item => item.category === categoryTab.value);
  }
  if (searchKey.value) {
    const keyword = searchKey.value.toLowerCase();
    list = list.filter(
      item => item.name.toLowerCase().includes(keyword) || item.description.toLowerCase().includes(keyword)
    );
  }
  return list;
});

// 模板名/分类等字段来自后端，拼接后交给 v-html，必须消毒后再返回
const introduceHtml = computed(() => {
  if (!currentItem.value) return '';
  const item = currentItem.value;
  return sanitizeRichTextHtml(`
    <p><strong>${item.name}</strong> 是一套开箱即用的表单模板，适用于${getCategoryName(item.category)}场景。</p>
    <p>模板包含 <strong>${item.fieldCount || 4}</strong> 个常用字段，支持单行文本、多行文本、下拉选择、日期选择等组件。</p>
    <p>特点：</p>
    <ul>
      <li>字段类型丰富，开箱即用</li>
      <li>支持自定义校验和联动规则</li>
      <li>可一键导出采集数据</li>
      <li>已累计被使用 <strong>${item.usageCount}</strong> 次</li>
    </ul>
  `);
});

const formFeatures = computed(() => {
  if (!currentItem.value) return [];
  return [
    { id: 1, name: '丰富字段类型', description: '覆盖单行/多行文本、下拉、日期、附件等常用组件' },
    { id: 2, name: '可视化配置', description: '字段拖拽排列，所见即所得的表单设计器' },
    { id: 3, name: '数据联动', description: '支持字段联动、显隐规则与提交校验' }
  ];
});

const formVersions = ref([
  { id: 1, version: '1.2.0', content: '新增字段联动规则，优化移动端布局', releaseTime: '2024-03-12' },
  { id: 2, version: '1.1.0', content: '增加下拉级联与校验提示', releaseTime: '2024-02-08' },
  { id: 3, version: '1.0.0', content: '初始版本发布', releaseTime: '2024-01-10' }
]);

const formReviews = ref([
  {
    id: 1,
    userName: '陈伟',
    userAvatar: '',
    rating: 5,
    content: '模板很全面，安装即用，省了不少搭建表单的时间。',
    likeCount: 22,
    createTime: '2024-03-10'
  },
  {
    id: 2,
    userName: '王丽',
    userAvatar: '',
    rating: 4,
    content: '整体不错，希望能支持更多自定义字段类型。',
    likeCount: 9,
    createTime: '2024-02-26'
  }
]);

const similarForms = computed(() => filteredList.value.filter(i => i.id !== currentItem.value?.id).slice(0, 3));

const handleSearch = () => {
  pagination.page = 1;
  loadData();
};

const handleReset = () => {
  searchKey.value = '';
  categoryTab.value = 'all';
  pagination.page = 1;
  loadData();
};

const handleCategoryChange = () => {
  pagination.page = 1;
};

const handlePageChange = (page: number) => {
  pagination.page = page;
  loadData();
};

const handlePreview = (item: FormTemplate) => {
  currentItem.value = item;
  activeTab.value = 'introduce';
  previewVisible.value = true;
};

const handleInstall = async (item: FormTemplate) => {
  installing.value = true;
  try {
    await fetchFormMarketDetail(item.id);
    window.$message.success(`"${item.name}" 模板安装成功！`);
    previewVisible.value = false;
  } catch (error) {
    window.$message.info(`正在安装 "${item.name}" 模板...`);
    setTimeout(() => {
      window.$message.success('安装成功！');
      previewVisible.value = false;
    }, 800);
  } finally {
    installing.value = false;
  }
};

const handleFavorite = (item: FormTemplate) => {
  item.favorited = !item.favorited;
  window.$message.success(item.favorited ? '已添加到收藏' : '已取消收藏');
};

const handleSimilarClick = (item: FormTemplate) => {
  currentItem.value = item;
  activeTab.value = 'introduce';
};

const loadData = async () => {
  loading.value = true;
  try {
    const res = await fetchFormMarketList({
      keyword: searchKey.value,
      category: categoryTab.value === 'all' ? '' : categoryTab.value,
      page: pagination.page,
      pageSize: pagination.pageSize
    });
    templateList.value = res.data?.list || mockData;
    pagination.total = res.data?.total || mockData.length;
  } catch (error) {
    templateList.value = mockData;
    pagination.total = mockData.length;
  } finally {
    loading.value = false;
  }
};

const mockData: FormTemplate[] = [
  {
    id: 1,
    name: '客户满意度调查表',
    version: '1.2.0',
    fieldCount: 8,
    description: '收集客户对产品或服务的满意度反馈，包含多项评分维度',
    cover: 'https://via.placeholder.com/400x240/667eea/ffffff?text=Survey+Form',
    category: 'survey',
    usageCount: 5680,
    rating: 4.8,
    favorited: false,
    createTime: '2024-01-10'
  },
  {
    id: 2,
    name: '活动报名表',
    version: '1.1.0',
    fieldCount: 6,
    description: '适用于会议、培训、展会等活动的在线报名',
    cover: 'https://via.placeholder.com/400x240/764ba2/ffffff?text=Registration',
    category: 'registration',
    usageCount: 8920,
    rating: 4.6,
    favorited: true,
    createTime: '2024-01-15'
  },
  {
    id: 3,
    name: '用户意见反馈',
    version: '1.0.0',
    fieldCount: 5,
    description: '收集用户对产品的建议和意见，帮助改进产品',
    cover: 'https://via.placeholder.com/400x240/667eea/ffffff?text=Feedback',
    category: 'feedback',
    usageCount: 12300,
    rating: 4.9,
    favorited: false,
    createTime: '2024-01-20'
  },
  {
    id: 4,
    name: '订单登记表',
    version: '1.0.0',
    fieldCount: 7,
    description: '记录客户下单信息，支持商品明细录入',
    cover: 'https://via.placeholder.com/400x240/764ba2/ffffff?text=Order+Form',
    category: 'order',
    usageCount: 4560,
    rating: 4.5,
    favorited: false,
    createTime: '2024-02-01'
  },
  {
    id: 5,
    name: '员工信息采集表',
    version: '1.0.0',
    fieldCount: 9,
    description: '用于新员工入职信息登记，包含个人信息和紧急联系人',
    cover: 'https://via.placeholder.com/400x240/667eea/ffffff?text=Employee+Form',
    category: 'registration',
    usageCount: 3200,
    rating: 4.7,
    favorited: false,
    createTime: '2024-02-05'
  },
  {
    id: 6,
    name: '产品使用调查',
    version: '1.0.0',
    fieldCount: 6,
    description: '了解用户对产品各项功能的使用情况和评价',
    cover: 'https://via.placeholder.com/400x240/764ba2/ffffff?text=Product+Survey',
    category: 'survey',
    usageCount: 2100,
    rating: 4.4,
    favorited: false,
    createTime: '2024-02-10'
  },
  {
    id: 7,
    name: '售后服务申请单',
    version: '1.0.0',
    fieldCount: 7,
    description: '客户提交售后服务请求，记录问题描述和期望',
    cover: 'https://via.placeholder.com/400x240/667eea/ffffff?text=Service+Request',
    category: 'feedback',
    usageCount: 6780,
    rating: 4.6,
    favorited: false,
    createTime: '2024-02-15'
  },
  {
    id: 8,
    name: '采购订单表单',
    version: '1.0.0',
    fieldCount: 8,
    description: '企业内部采购申请，支持商品清单和预算审批',
    cover: 'https://via.placeholder.com/400x240/764ba2/ffffff?text=Purchase+Order',
    category: 'order',
    usageCount: 1890,
    rating: 4.3,
    favorited: false,
    createTime: '2024-02-20'
  }
];

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="form-market-container">
    <!-- 标题栏 -->
    <div class="page-header">
      <h2 class="page-title">表单市场</h2>
      <span class="page-desc">精选表单模板，快速创建表单</span>
    </div>

    <!-- 搜索和筛选 -->
    <NCard class="search-card" :bordered="false">
      <NSpace align="center" wrap>
        <NInput
          v-model:value="searchKey"
          placeholder="搜索表单名称"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </NIcon>
          </template>
        </NInput>
        <NButton @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>

        <NDivider vertical />

        <NTabs v-model:value="categoryTab" type="line" @update:value="handleCategoryChange">
          <NTabPane name="all" tab="全部" />
          <NTabPane name="survey" tab="调查问卷" />
          <NTabPane name="registration" tab="报名登记" />
          <NTabPane name="feedback" tab="意见反馈" />
          <NTabPane name="order" tab="订单管理" />
        </NTabs>
      </NSpace>
    </NCard>

    <!-- 模板卡片网格 -->
    <div v-if="!loading" class="template-grid">
      <NCard v-for="item in filteredList" :key="item.id" class="template-card" :bordered="false" hoverable>
        <template #cover>
          <div class="card-cover">
            <img :src="item.cover" :alt="item.name" />
            <div class="cover-overlay">
              <NButton size="small" type="primary" @click="handlePreview(item)">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </NIcon>
                </template>
                预览
              </NButton>
            </div>
          </div>
        </template>

        <div class="card-body">
          <h3 class="card-title">{{ item.name }}</h3>
          <p class="card-desc">{{ item.description }}</p>

          <div class="card-meta">
            <div class="meta-left">
              <span class="meta-item">
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                </NIcon>
                {{ item.usageCount }} 使用
              </span>
              <span class="meta-item rating">
                <NIcon color="#f5a623" aria-hidden="true"><Icon icon="ion:-star" aria-hidden="true" /></NIcon>
                {{ item.rating }}
              </span>
            </div>
            <NTag v-if="item.category" size="small" type="info">{{ getCategoryName(item.category) }}</NTag>
          </div>

          <div class="card-actions">
            <NButton size="small" quaternary @click="handlePreview(item)">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
              </template>
              预览
            </NButton>
            <NButton size="small" type="primary" @click="handleInstall(item)">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
                </NIcon>
              </template>
              安装
            </NButton>
            <NButton
              size="small"
              :type="item.favorited ? 'warning' : 'default'"
              quaternary
              @click="handleFavorite(item)"
            >
              <template #icon>
                <NIcon aria-hidden="true"><Icon icon="ion:-heart" aria-hidden="true" /></NIcon>
              </template>
            </NButton>
          </div>
        </div>
      </NCard>
    </div>

    <div v-else class="loading-container">
      <NSpin size="large" description="加载中..." />
    </div>

    <NEmpty v-if="!loading && filteredList.length === 0" description="暂无模板" class="empty-state" />

    <div v-if="filteredList.length > 0" class="pagination-wrapper">
      <NPagination
        v-model:page="pagination.page"
        :page-size="pagination.pageSize"
        :total="pagination.total"
        @update:page="handlePageChange"
      />
    </div>

    <!-- ============== 预览弹窗（与应用介绍页同款布局） ============== -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="`预览 - ${currentItem?.name || ''}`"
      style="width: 1200px; max-width: 95vw"
      :bordered="false"
      class="form-preview-modal"
    >
      <div v-if="currentItem" class="app-detail-container preview-as-app">
        <!-- 头部：封面 + 信息 + 操作 -->
        <NCard class="app-header-card" :bordered="false">
          <div class="app-header">
            <div class="app-cover">
              <div class="cover-gradient">{{ currentItem.name?.slice(0, 1) || '表' }}</div>
            </div>
            <div class="app-basic-info">
              <div class="app-title-row">
                <h1 class="app-name">{{ currentItem.name }}</h1>
                <NTag size="small" type="success">V{{ currentItem.version || '1.0.0' }}</NTag>
              </div>
              <div class="app-meta">
                <span class="app-category">{{ getCategoryName(currentItem.category) }}</span>
                <span class="app-rating">
                  <NRate readonly :value="currentItem.rating || 0" size="small" />
                  {{ currentItem.rating || 0 }}分
                </span>
                <span class="app-downloads">
                  <NIcon aria-hidden="true"><CloudDownloadIcon /></NIcon>
                  {{ currentItem.usageCount || 0 }}次使用
                </span>
              </div>
              <p class="app-description">{{ currentItem.description }}</p>
            </div>
            <div class="app-actions">
              <div class="price-info">
                <span class="price free">免费</span>
                <span class="price-period">/永久</span>
              </div>
              <div class="action-buttons">
                <NButton type="primary" size="large" :loading="installing" @click="handleInstall(currentItem)">
                  <template #icon>
                    <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
                  </template>
                  安装
                </NButton>
                <NButton size="large" @click="handleFavorite(currentItem)">
                  <template #icon>
                    <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                  </template>
                  收藏
                </NButton>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 表单设计器预览区（对应应用详情的截图卡） -->
        <NCard class="app-screenshots-card" :bordered="false">
          <template #header>
            <span class="section-title">表单预览</span>
          </template>
          <div class="form-designer-placeholder">
            <div class="designer-header">
              <div class="drag-handle">
                <NIcon aria-hidden="true"><Icon icon="ion:-reorder-four" aria-hidden="true" /></NIcon>
              </div>
              <div class="field-input">
                <NInput placeholder="单行文本" disabled size="large" />
              </div>
            </div>
            <div class="designer-field">
              <div class="drag-handle">
                <NIcon aria-hidden="true"><Icon icon="ion:-reorder-four" aria-hidden="true" /></NIcon>
              </div>
              <div class="field-input">
                <NInput placeholder="多行文本" disabled />
              </div>
            </div>
            <div class="designer-field">
              <div class="drag-handle">
                <NIcon aria-hidden="true"><Icon icon="ion:-reorder-four" aria-hidden="true" /></NIcon>
              </div>
              <div class="field-input">
                <NSelect placeholder="下拉选择" disabled />
              </div>
            </div>
            <div class="designer-field">
              <div class="drag-handle">
                <NIcon aria-hidden="true"><Icon icon="ion:-reorder-four" aria-hidden="true" /></NIcon>
              </div>
              <div class="field-input">
                <NDatePicker type="date" placeholder="选择日期" disabled style="width: 100%" />
              </div>
            </div>
            <div class="preview-tip">
              <NIcon size="20" aria-hidden="true">
                <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
              </NIcon>
              <span>表单设计器预览区域 - 实际效果以安装后的为准</span>
            </div>
          </div>
        </NCard>

        <!-- 主要内容 + 侧边栏 -->
        <NGrid :cols="3" :x-gap="20" class="detail-grid">
          <NGi :span="2">
            <NCard class="detail-card" :bordered="false">
              <template #header>
                <NTabs v-model:value="activeTab" type="line">
                  <NTabPane name="introduce" tab="表单介绍" />
                  <NTabPane name="features" tab="功能特性" />
                  <NTabPane name="versions" tab="版本信息" />
                  <NTabPane name="reviews" tab="用户评价" />
                </NTabs>
              </template>

              <div v-if="activeTab === 'introduce'" class="tab-content">
                <div class="introduce-content" v-html="sanitizeRichTextHtml(introduceHtml)" />
                <NEmpty v-if="!introduceHtml" description="暂无表单介绍" />
              </div>

              <div v-if="activeTab === 'features'" class="tab-content">
                <div class="features-list">
                  <div v-for="feature in formFeatures" :key="feature.id" class="feature-item">
                    <div class="feature-icon">
                      <NIcon size="24" color="#667eea" aria-hidden="true">
                        <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
                      </NIcon>
                    </div>
                    <div class="feature-content">
                      <h4>{{ feature.name }}</h4>
                      <p>{{ feature.description }}</p>
                    </div>
                  </div>
                </div>
                <NEmpty v-if="!formFeatures.length" description="暂无功能特性" />
              </div>

              <div v-if="activeTab === 'versions'" class="tab-content">
                <NTimeline>
                  <NTimelineItem
                    v-for="version in formVersions"
                    :key="version.id"
                    type="success"
                    :title="`V${version.version}`"
                    :content="version.content"
                    :time="version.releaseTime"
                  />
                </NTimeline>
                <NEmpty v-if="!formVersions.length" description="暂无版本信息" />
              </div>

              <div v-if="activeTab === 'reviews'" class="tab-content">
                <div class="review-summary">
                  <div class="rating-overview">
                    <div class="rating-score">
                      <span class="big-score">{{ currentItem.rating || 0 }}</span>
                      <span class="total-score">/5</span>
                    </div>
                    <NRate readonly :value="currentItem.rating || 0" />
                    <div class="total-reviews">{{ formReviews.length }}条评价</div>
                  </div>
                </div>

                <div class="review-list">
                  <div v-for="review in formReviews" :key="review.id" class="review-item">
                    <div class="review-header">
                      <NAvatar :size="40" :src="review.userAvatar" round />
                      <div class="review-user-info">
                        <span class="user-name">{{ review.userName }}</span>
                        <NRate readonly :value="review.rating" size="small" />
                      </div>
                      <span class="review-time">{{ review.createTime }}</span>
                    </div>
                    <div class="review-content">{{ review.content }}</div>
                    <div class="review-actions">
                      <NButton text size="small">
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="ion:thumbs-up-outline" aria-hidden="true" /></NIcon>
                        </template>
                        {{ review.likeCount || 0 }}
                      </NButton>
                    </div>
                  </div>
                </div>
                <NEmpty v-if="!formReviews.length" description="暂无用户评价" />
              </div>
            </NCard>
          </NGi>

          <!-- 侧边栏 -->
          <NGi>
            <NCard class="sidebar-card" :bordered="false">
              <template #header>
                <span class="section-title">表单信息</span>
              </template>
              <div class="app-info-list">
                <div class="info-item">
                  <span class="info-label">分类</span>
                  <span class="info-value">{{ getCategoryName(currentItem.category) }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">版本</span>
                  <span class="info-value">V{{ currentItem.version || '1.0.0' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">字段数</span>
                  <span class="info-value">{{ currentItem.fieldCount || 4 }} 个</span>
                </div>
                <div class="info-item">
                  <span class="info-label">使用次数</span>
                  <span class="info-value">{{ currentItem.usageCount || 0 }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">更新时间</span>
                  <span class="info-value">{{ currentItem.createTime || '最近' }}</span>
                </div>
              </div>
            </NCard>

            <NCard class="sidebar-card" :bordered="false">
              <template #header>
                <span class="section-title">相似表单</span>
              </template>
              <div class="similar-apps">
                <div
                  v-for="item in similarForms"
                  :key="item.id"
                  class="similar-app-item"
                  role="button"
                  tabindex="0"
                  @click="handleSimilarClick(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NAvatar
                    :size="40"
                    round
                    style="background: linear-gradient(135deg, #667eea, #764ba2); color: #fff; font-size: 13px"
                  >
                    {{ item.name?.slice(0, 1) }}
                  </NAvatar>
                  <div class="similar-app-info">
                    <span class="similar-app-name">{{ item.name }}</span>
                    <span class="similar-app-category">{{ getCategoryName(item.category) }}</span>
                  </div>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.form-market-container {
  padding: 20px;
  border-radius: 12px;
  min-height: calc(100vh - 140px);
}

.page-header {
  margin-bottom: 20px;
}
.page-title {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}
.page-desc {
  font-size: 14px;
  color: var(--text-3);
}

.search-card {
  margin-bottom: 20px;
  border-radius: 12px;
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.template-card {
  border-radius: 12px;
  overflow: hidden;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}
.template-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.15);
}

.card-cover {
  position: relative;
  height: 160px;
  overflow: hidden;
}
.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  opacity: 0;
  transition: opacity 0.2s;
}
.card-cover:hover .cover-overlay {
  opacity: 1;
}

.card-body {
  padding: 16px;
}
.card-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-desc {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--text-2);
  height: 40px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.meta-left {
  display: flex;
  gap: 16px;
}
.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}
.meta-item.rating {
  color: #f5a623;
}

.card-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}
.empty-state {
  margin: 80px 0;
}
.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

/* ============== 预览弹窗内 app 介绍风格样式（与 processMarket / appDetail 完全一致） ============== */
.preview-as-app {
  max-width: 1400px;
  margin: 0 auto;
  padding: 8px;
  background-color: var(--hover-bg-color);
}
.app-detail-container {
  color: #34365f;
}

.app-header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}
.app-header {
  display: flex;
  gap: 24px;
}
.app-cover {
  flex-shrink: 0;
}

.cover-gradient {
  width: 100px;
  height: 100px;
  border-radius: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  font-weight: 600;
  color: #fff;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.3);
}

.app-basic-info {
  flex: 1;
}
.app-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.app-name {
  font-size: 24px;
  font-weight: 600;
  color: #34365f;
  margin: 0;
}
.app-meta {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 12px;
}
.app-category {
  color: #d99a39;
  background: #fbf5e9;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
}
.app-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #f0a020;
}
.app-downloads {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-3);
}
.app-description {
  color: var(--text-3);
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
}

.app-actions {
  flex-shrink: 0;
  text-align: right;
}
.price-info {
  margin-bottom: 16px;
}
.price {
  font-size: 28px;
  font-weight: 600;
  color: #ff0000;
}
.price.free {
  color: #00a944;
}
.price-period {
  font-size: 14px;
  color: var(--text-3);
}
.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.app-screenshots-card {
  border-radius: 12px;
  margin-bottom: 20px;
}
.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #007bff;
}

.detail-grid {
  margin-bottom: 20px;
}
.detail-card,
.sidebar-card {
  border-radius: 12px;
}
.sidebar-card {
  margin-bottom: 20px;
}
.tab-content {
  padding: 16px 0;
}

.introduce-content {
  line-height: 1.8;
  color: var(--text-1);
}

.features-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.feature-item {
  display: flex;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
.feature-icon {
  flex-shrink: 0;
}
.feature-content h4 {
  margin: 0 0 4px 0;
  font-size: 16px;
  font-weight: 600;
  color: #34365f;
}
.feature-content p {
  margin: 0;
  font-size: 14px;
  color: var(--text-3);
}

.review-summary {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 20px;
}
.rating-overview {
  text-align: center;
}
.rating-score {
  margin-bottom: 8px;
}
.big-score {
  font-size: 48px;
  font-weight: 600;
  color: #f0a020;
}
.total-score {
  font-size: 24px;
  color: var(--text-3);
}
.total-reviews {
  margin-top: 8px;
  color: var(--text-3);
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.review-item {
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}
.review-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.review-user-info {
  flex: 1;
}
.user-name {
  display: block;
  font-weight: 600;
  color: #34365f;
  margin-bottom: 4px;
}
.review-time {
  color: var(--text-3);
  font-size: 12px;
}
.review-content {
  color: var(--text-1);
  line-height: 1.6;
  margin-bottom: 12px;
}
.review-actions {
  display: flex;
  gap: 12px;
}

.app-info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.info-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}
.info-label {
  color: var(--text-3);
}
.info-value {
  color: #34365f;
  font-weight: 500;
}

.similar-apps {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.similar-app-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.3s;
}
.similar-app-item:hover {
  background: var(--hover-bg-color);
}
.similar-app-info {
  display: flex;
  flex-direction: column;
}
.similar-app-name {
  font-weight: 500;
  color: #34365f;
}
.similar-app-category {
  font-size: 12px;
  color: var(--text-3);
}

/* 表单设计器预览区 */
.form-designer-placeholder {
  background: linear-gradient(180deg, #f8f9fc 0%, #f0f2f8 100%);
  border-radius: 12px;
  padding: 24px;
  min-height: 300px;
  border: 1px solid var(--line-color);
}
.designer-header,
.designer-field {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.drag-handle {
  cursor: move;
  color: var(--text-3);
}
.field-input {
  flex: 1;
}
.preview-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  color: var(--text-3);
  font-size: 14px;
  margin-top: 16px;
  border: 2px dashed #e0e0e0;
  border-radius: 8px;
  background: rgba(102, 126, 234, 0.05);
  border-color: #667eea;
}

@media (max-width: 1200px) {
  .template-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
@media (max-width: 900px) {
  .template-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 600px) {
  .template-grid {
    grid-template-columns: 1fr;
  }
}
</style>
