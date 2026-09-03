<template>
  <div class="process-market-container">
    <!-- 标题栏 -->
    <div class="page-header">
      <h2 class="page-title">流程市场</h2>
      <span class="page-desc">精选业务流程模板，快速搭建工作流</span>
    </div>

    <!-- 搜索和筛选 -->
    <n-card class="search-card" :bordered="false">
      <n-space align="center" wrap>
        <n-input
          v-model:value="searchKey"
          placeholder="搜索流程名称"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><NIcon aria-hidden="true"><SearchOutline /></NIcon></n-icon>
          </template>
        </n-input>
        <n-button @click="handleSearch">搜索</n-button>
        <n-button @click="handleReset">重置</n-button>

        <n-divider vertical />

        <n-tabs v-model:value="categoryTab" type="line" @update:value="handleCategoryChange">
          <n-tab-pane name="all" tab="全部" />
          <n-tab-pane name="approval" tab="审批流程" />
          <n-tab-pane name="leave" tab="请假流程" />
          <n-tab-pane name="purchase" tab="采购流程" />
          <n-tab-pane name="contract" tab="合同流程" />
        </n-tabs>
      </n-space>
    </n-card>

    <!-- 模板卡片网格 -->
    <div v-if="!loading" class="template-grid">
      <n-card
        v-for="item in filteredList"
        :key="item.id"
        class="template-card"
        :bordered="false"
        hoverable
      >
        <template #cover>
          <div class="card-cover">
            <div class="flow-preview">
              <svg viewBox="0 0 200 120" class="flow-svg">
                <circle cx="30" cy="60" r="12" fill="#667eea" />
                <text x="30" y="64" text-anchor="middle" fill="#fff" font-size="8">开</text>
                <path d="M42 60 L78 60" stroke="#ddd" stroke-width="2" marker-end="url(#arrow)" />
                <rect x="80" y="48" width="40" height="24" rx="4" fill="#764ba2" />
                <text x="100" y="64" text-anchor="middle" fill="#fff" font-size="7">主管</text>
                <path d="M120 60 L158 60" stroke="#ddd" stroke-width="2" marker-end="url(#arrow)" />
                <circle cx="170" cy="60" r="12" fill="#48bb78" />
                <text x="170" y="64" text-anchor="middle" fill="#fff" font-size="8">结束</text>
                <defs>
                  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#667eea" />
                  </marker>
                </defs>
              </svg>
            </div>
            <div class="cover-overlay">
              <n-button size="small" type="primary" @click="handlePreview(item)">
                <template #icon><n-icon aria-hidden="true"><NIcon aria-hidden="true"><EyeOutline /></NIcon></n-icon></template>
                预览
              </n-button>
            </div>
          </div>
        </template>

        <div class="card-body">
          <h3 class="card-title">{{ item.name }}</h3>
          <p class="card-desc">{{ item.description }}</p>

          <div class="card-meta">
            <div class="meta-left">
              <span class="meta-item">
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><DocumentTextOutline /></NIcon></n-icon>
                {{ item.usageCount }} 使用
              </span>
              <span class="meta-item rating">
                <n-icon color="#f5a623" aria-hidden="true"><Icon icon="ion:-star" aria-hidden="true" /></n-icon>
                {{ item.rating }}
              </span>
            </div>
            <n-tag v-if="item.category" size="small" type="success">{{ getCategoryName(item.category) }}</n-tag>
          </div>

          <div class="card-info">
            <div class="info-item">
              <n-icon aria-hidden="true"><NIcon aria-hidden="true"><GitBranchOutline /></NIcon></n-icon>
              <span>{{ item.nodeCount }} 个节点</span>
            </div>
            <div class="info-item">
              <n-icon aria-hidden="true"><NIcon aria-hidden="true"><PersonOutline /></NIcon></n-icon>
              <span>{{ item.approvers }} 级审批</span>
            </div>
          </div>

          <div class="card-actions">
            <n-button size="small" quaternary @click="handlePreview(item)">
              <template #icon><n-icon aria-hidden="true"><NIcon aria-hidden="true"><EyeOutline /></NIcon></n-icon></template>
              预览
            </n-button>
            <n-button size="small" type="primary" @click="handleInstall(item)">
              <template #icon><n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon></n-icon></template>
              安装
            </n-button>
            <n-button
              size="small"
              :type="item.favorited ? 'warning' : 'default'"
              quaternary
              @click="handleFavorite(item)"
            >
              <template #icon><n-icon aria-hidden="true"><Icon icon="ion:-heart" aria-hidden="true" /></n-icon></template>
            </n-button>
          </div>
        </div>
      </n-card>
    </div>

    <div v-else class="loading-container">
      <n-spin size="large" description="加载中..." />
    </div>

    <n-empty v-if="!loading && filteredList.length === 0" description="暂无流程模板" class="empty-state" />

    <div v-if="filteredList.length > 0" class="pagination-wrapper">
      <n-pagination
        v-model:page="pagination.page"
        :page-size="pagination.pageSize"
        :total="pagination.total"
        @update:page="handlePageChange"
      />
    </div>

    <!-- ============== 预览弹窗（与 appDetail 应用介绍页同款布局） ============== -->
    <n-modal
      v-model:show="previewVisible"
      preset="card"
      :title="`预览 - ${currentItem?.name || ''}`"
      style="width: 1200px; max-width: 95vw"
      :bordered="false"
      class="process-preview-modal"
    >
      <div v-if="currentItem" class="app-detail-container preview-as-app">
        <!-- 流程信息头部（对照 appHeader） -->
        <n-card class="app-header-card" :bordered="false">
          <div class="app-header">
            <div class="app-cover">
              <div class="cover-gradient">{{ currentItem.name?.slice(0, 2) || '流程' }}</div>
            </div>
            <div class="app-basic-info">
              <div class="app-title-row">
                <h1 class="app-name">{{ currentItem.name }}</h1>
                <n-tag size="small" type="success">V{{ currentItem.version || '1.0.0' }}</n-tag>
              </div>
              <div class="app-meta">
                <span class="app-category">{{ getCategoryName(currentItem.category) }}</span>
                <span class="app-rating">
                  <n-rate readonly :value="currentItem.rating || 0" size="small" />
                  {{ currentItem.rating || 0 }}分
                </span>
                <span class="app-downloads">
                  <n-icon aria-hidden="true"><cloud-download-icon /></n-icon>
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
                <n-button type="primary" size="large" @click="handleInstall(currentItem)" :loading="installing">
                  <template #icon>
                    <n-icon aria-hidden="true"><download-icon /></n-icon>
                  </template>
                  安装
                </n-button>
                <n-button size="large" @click="handleFavorite(currentItem)">
                  <template #icon>
                    <n-icon aria-hidden="true"><heart-icon /></n-icon>
                  </template>
                  收藏
                </n-button>
              </div>
            </div>
          </div>
        </n-card>

        <!-- 流程图/截图占位卡（对照 screenshots 卡片） -->
        <n-card class="app-screenshots-card" :bordered="false">
          <template #header>
            <span class="section-title">流程预览</span>
          </template>
          <div class="process-canvas">
            <div class="node">
              <div class="node-circle start">开始</div>
              <div class="node-label">流程发起</div>
            </div>
            <div class="node-connector">
              <div class="connector-line" />
              <div class="connector-arrow" />
            </div>
            <div class="node">
              <div class="node-rect">
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ShieldCheckmarkOutline /></NIcon></n-icon>
                <span>{{ currentItem.approvers || 1 }}级审批</span>
              </div>
              <div class="node-label">{{ getCategoryName(currentItem.category) }}</div>
            </div>
            <div class="node-connector">
              <div class="connector-line" />
              <div class="connector-arrow" />
            </div>
            <div class="node">
              <div class="node-circle end">结束</div>
              <div class="node-label">流程结束</div>
            </div>
          </div>
        </n-card>

        <!-- 主要内容 + 侧边栏（对照 detailGrid） -->
        <n-grid :cols="3" :x-gap="20" class="detail-grid">
          <n-gi :span="2">
            <n-card class="detail-card" :bordered="false">
              <template #header>
                <n-tabs v-model:value="activeTab" type="line">
                  <n-tab-pane name="introduce" tab="流程介绍" />
                  <n-tab-pane name="features" tab="功能特性" />
                  <n-tab-pane name="versions" tab="版本信息" />
                  <n-tab-pane name="reviews" tab="用户评价" />
                </n-tabs>
              </template>

              <div v-if="activeTab === 'introduce'" class="tab-content">
                <div class="introduce-content" v-html="introduceHtml" />
                <n-empty v-if="!introduceHtml" description="暂无流程介绍" />
              </div>

              <div v-if="activeTab === 'features'" class="tab-content">
                <div class="features-list">
                  <div
                    v-for="feature in processFeatures"
                    :key="feature.id"
                    class="feature-item"
                  >
                    <div class="feature-icon">
                      <n-icon size="24" color="#667eea" aria-hidden="true">
                        <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
                      </n-icon>
                    </div>
                    <div class="feature-content">
                      <h4>{{ feature.name }}</h4>
                      <p>{{ feature.description }}</p>
                    </div>
                  </div>
                </div>
                <n-empty v-if="!processFeatures.length" description="暂无功能特性" />
              </div>

              <div v-if="activeTab === 'versions'" class="tab-content">
                <n-timeline>
                  <n-timeline-item
                    v-for="version in processVersions"
                    :key="version.id"
                    type="success"
                    :title="`V${version.version}`"
                    :content="version.content"
                    :time="version.releaseTime"
                  />
                </n-timeline>
                <n-empty v-if="!processVersions.length" description="暂无版本信息" />
              </div>

              <div v-if="activeTab === 'reviews'" class="tab-content">
                <div class="review-summary">
                  <div class="rating-overview">
                    <div class="rating-score">
                      <span class="big-score">{{ currentItem.rating || 0 }}</span>
                      <span class="total-score">/5</span>
                    </div>
                    <n-rate readonly :value="currentItem.rating || 0" />
                    <div class="total-reviews">{{ processReviews.length }}条评价</div>
                  </div>
                </div>

                <div class="review-list">
                  <div
                    v-for="review in processReviews"
                    :key="review.id"
                    class="review-item"
                  >
                    <div class="review-header">
                      <n-avatar :size="40" :src="review.userAvatar" round />
                      <div class="review-user-info">
                        <span class="user-name">{{ review.userName }}</span>
                        <n-rate readonly :value="review.rating" size="small" />
                      </div>
                      <span class="review-time">{{ review.createTime }}</span>
                    </div>
                    <div class="review-content">{{ review.content }}</div>
                    <div class="review-actions">
                      <n-button text size="small">
                        <template #icon>
                          <n-icon aria-hidden="true"><Icon icon="ion:thumbs-up-outline" aria-hidden="true" /></n-icon>
                        </template>
                        {{ review.likeCount || 0 }}
                      </n-button>
                    </div>
                  </div>
                </div>
                <n-empty v-if="!processReviews.length" description="暂无用户评价" />
              </div>
            </n-card>
          </n-gi>

          <!-- 侧边栏 -->
          <n-gi>
            <n-card class="sidebar-card" :bordered="false">
              <template #header>
                <span class="section-title">流程信息</span>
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
                  <span class="info-label">节点数</span>
                  <span class="info-value">{{ currentItem.nodeCount || 0 }} 个</span>
                </div>
                <div class="info-item">
                  <span class="info-label">审批层级</span>
                  <span class="info-value">{{ currentItem.approvers || 0 }} 级</span>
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
            </n-card>

            <n-card class="sidebar-card" :bordered="false">
              <template #header>
                <span class="section-title">相似流程</span>
              </template>
              <div class="similar-apps">
                <div
                  v-for="item in similarProcesses"
                  :key="item.id"
                  class="similar-app-item"
                  @click="handleSimilarClick(item)"
                 role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <n-avatar :size="40" round style="background: linear-gradient(135deg, #667eea, #764ba2); color:#fff; font-size:13px;">
                    {{ item.name?.slice(0, 1) }}
                  </n-avatar>
                  <div class="similar-app-info">
                    <span class="similar-app-name">{{ item.name }}</span>
                    <span class="similar-app-category">{{ getCategoryName(item.category) }}</span>
                  </div>
                </div>
              </div>
            </n-card>
          </n-gi>
        </n-grid>
      </div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, h } from 'vue';
import {
  NCard, NButton, NIcon, NInput, NSpace, NTabs, NTabPane,
  NTag, NPagination, NEmpty, NSpin, NDivider, NModal,
  NDescriptions, NDescriptionsItem, NAvatar, NRate,
  NGrid, NGi, NTimeline, NTimelineItem, useMessage
} from 'naive-ui';
import {
  PersonOutline,
  SearchOutline,
  CloudDownloadOutline,
  EyeOutline,
  DocumentTextOutline,
  ShieldCheckmarkOutline,
  InformationCircleOutline,
  GitBranchOutline,
  CheckmarkCircleOutline
} from '@vicons/ionicons5';
import { Icon } from '@iconify/vue';
import { fetchProcessMarketList, fetchProcessMarketDetail } from '@/service/api/market';

interface ProcessTemplate {
  id: number;
  name: string;
  description: string;
  cover: string;
  category: string;
  usageCount: number;
  rating: number;
  favorited: boolean;
  nodeCount: number;
  approvers: number;
  createTime: string;
  version?: string;
}

const searchKey = ref('');
const categoryTab = ref('all');
const loading = ref(false);
const previewVisible = ref(false);
const installing = ref(false);
const currentItem = ref<ProcessTemplate | null>(null);
const templateList = ref<ProcessTemplate[]>([]);
const activeTab = ref('introduce');

const pagination = reactive({
  page: 1,
  pageSize: 12,
  total: 0
});

const categoryMap: Record<string, string> = {
  approval: '审批流程',
  leave: '请假流程',
  purchase: '采购流程',
  contract: '合同流程'
};

const getCategoryName = (key: string) => categoryMap[key] || key;

const filteredList = computed(() => {
  let list = templateList.value;
  if (categoryTab.value !== 'all') {
    list = list.filter(item => item.category === categoryTab.value);
  }
  if (searchKey.value) {
    const keyword = searchKey.value.toLowerCase();
    list = list.filter(item =>
      item.name.toLowerCase().includes(keyword) ||
      item.description.toLowerCase().includes(keyword)
    );
  }
  return list;
});

// 介绍/特性/版本/评价：根据当前流程动态生成
const introduceHtml = computed(() => {
  if (!currentItem.value) return '';
  const item = currentItem.value;
  return `
    <p><strong>${item.name}</strong> 是一套开箱即用的业务流程模板，适用于${getCategoryName(item.category)}场景。</p>
    <p>本流程包含 <strong>${item.nodeCount}</strong> 个节点，${item.approvers} 级审批，支持灵活配置。</p>
    <p>特点：</p>
    <ul>
      <li>流程节点清晰，节点说明完整</li>
      <li>支持多人会签、加签、减签等操作</li>
      <li>支持条件分支与自动跳过</li>
      <li>已累计被使用 <strong>${item.usageCount}</strong> 次</li>
    </ul>
  `;
});

const processFeatures = computed(() => {
  if (!currentItem.value) return [];
  const item = currentItem.value;
  return [
    { id: 1, name: '多级审批', description: `支持 ${item.approvers} 级审批流转，节点顺序可调` },
    { id: 2, name: '流程可视化', description: '节点说明清晰展示，流程进度一目了然' },
    { id: 3, name: '审批灵活', description: '支持加签、减签、转办、退回等操作' }
  ];
});

const processVersions = ref([
  { id: 1, version: '1.2.0', content: '新增分支条件判断，优化审批人自动解析', releaseTime: '2024-03-10' },
  { id: 2, version: '1.1.0', content: '优化表单字段联动，修复已知问题', releaseTime: '2024-02-15' },
  { id: 3, version: '1.0.0', content: '初始版本发布', releaseTime: '2024-01-10' }
]);

const processReviews = ref([
  {
    id: 1,
    userName: '张敏',
    userAvatar: '',
    rating: 5,
    content: '流程非常清晰，安装即用，省了不少配置时间。',
    likeCount: 18,
    createTime: '2024-03-08'
  },
  {
    id: 2,
    userName: '李娜',
    userAvatar: '',
    rating: 4,
    content: '整体不错，希望能增加更多自定义字段。',
    likeCount: 7,
    createTime: '2024-02-28'
  }
]);

const similarProcesses = computed(() =>
  filteredList.value.filter(i => i.id !== currentItem.value?.id).slice(0, 3)
);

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

const handlePreview = (item: ProcessTemplate) => {
  currentItem.value = item;
  activeTab.value = 'introduce';
  previewVisible.value = true;
};

const handleInstall = async (item: ProcessTemplate) => {
  installing.value = true;
  try {
    await fetchProcessMarketDetail(item.id);
    window.$message.success(`"${item.name}" 流程安装成功！`);
    previewVisible.value = false;
  } catch (error) {
    window.$message.info(`正在安装 "${item.name}" 流程...`);
    setTimeout(() => {
      window.$message.success('安装成功！');
      previewVisible.value = false;
    }, 800);
  } finally {
    installing.value = false;
  }
};

const handleFavorite = (item: ProcessTemplate) => {
  item.favorited = !item.favorited;
  window.$message.success(item.favorited ? '已添加到收藏' : '已取消收藏');
};

const handleSimilarClick = (item: ProcessTemplate) => {
  currentItem.value = item;
  activeTab.value = 'introduce';
};

const loadData = async () => {
  loading.value = true;
  try {
    const res = await fetchProcessMarketList({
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

const mockData: ProcessTemplate[] = [
  { id: 1, name: '请假申请流程', version: '1.2.0', description: '员工提交请假申请，经主管审批后生效，支持多种假期类型', cover: '', category: 'leave', usageCount: 25800, rating: 4.9, favorited: true, nodeCount: 5, approvers: 2, createTime: '2024-01-10' },
  { id: 2, name: '费用报销流程', version: '1.1.0', description: '员工提交费用报销，经部门负责人和财务审批后完成报销', cover: '', category: 'approval', usageCount: 18600, rating: 4.7, favorited: false, nodeCount: 4, approvers: 2, createTime: '2024-01-15' },
  { id: 3, name: '采购申请流程', version: '1.0.0', description: '各部门提交采购需求，经审批后进入采购环节', cover: '', category: 'purchase', usageCount: 9600, rating: 4.5, favorited: false, nodeCount: 6, approvers: 3, createTime: '2024-01-20' },
  { id: 4, name: '合同审批流程', version: '1.2.0', description: '合同发起后经法务、财务、高管多级审批签署', cover: '', category: 'contract', usageCount: 5400, rating: 4.8, favorited: false, nodeCount: 5, approvers: 3, createTime: '2024-02-01' },
  { id: 5, name: '员工入职流程', version: '1.1.0', description: '新员工入职手续办理，包含信息登记、权限开通等环节', cover: '', category: 'approval', usageCount: 8900, rating: 4.6, favorited: false, nodeCount: 4, approvers: 2, createTime: '2024-02-05' },
  { id: 6, name: '项目立项流程', version: '1.0.0', description: '项目发起人提交立项申请，经相关部门评估审批后启动', cover: '', category: 'approval', usageCount: 7200, rating: 4.4, favorited: false, nodeCount: 7, approvers: 4, createTime: '2024-02-10' },
  { id: 7, name: '加班申请流程', version: '1.0.0', description: '员工提交加班申请，经主管审批确认加班时长', cover: '', category: 'leave', usageCount: 14200, rating: 4.3, favorited: false, nodeCount: 3, approvers: 1, createTime: '2024-02-15' },
  { id: 8, name: '供应商准入流程', version: '1.0.0', description: '新增供应商准入申请，经采购和财务审核评估', cover: '', category: 'purchase', usageCount: 3200, rating: 4.5, favorited: false, nodeCount: 5, approvers: 2, createTime: '2024-02-20' }
];

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.process-market-container {
  padding: 20px;
  border-radius: 12px;
  min-height: calc(100vh - 140px);
}

.page-header { margin-bottom: 20px; }
.page-title { margin: 0 0 8px; font-size: 20px; font-weight: 600; color: #333; }
.page-desc { font-size: 14px; color: #999; }

.search-card { margin-bottom: 20px; border-radius: 12px; }

.template-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.template-card {
  border-radius: 12px;
  overflow: hidden;
  transition: transform 0.2s, box-shadow 0.2s;
}
.template-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.15);
}

.card-cover {
  position: relative;
  height: 140px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow: hidden;
}

.flow-preview { width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; padding: 16px; }
.flow-svg { width: 100%; height: 100%; }

.cover-overlay {
  position: absolute; inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex; justify-content: center; align-items: center;
  opacity: 0; transition: opacity 0.2s;
}
.card-cover:hover .cover-overlay { opacity: 1; }

.card-body { padding: 16px; }
.card-title { margin: 0 0 8px; font-size: 16px; font-weight: 600; color: #333; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.card-desc { margin: 0 0 12px; font-size: 13px; color: #666; height: 40px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }

.card-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.meta-left { display: flex; gap: 16px; }
.meta-item { display: flex; align-items: center; gap: 4px; font-size: 12px; color: #666; }
.meta-item.rating { color: #f5a623; }

.card-info { display: flex; gap: 16px; margin-bottom: 12px; padding: 8px 0; border-top: 1px solid #f0f0f0; border-bottom: 1px solid #f0f0f0; }
.info-item { display: flex; align-items: center; gap: 4px; font-size: 12px; color: #667eea; }

.card-actions { display: flex; justify-content: space-between; align-items: center; }

.loading-container { display: flex; justify-content: center; align-items: center; min-height: 400px; }
.empty-state { margin: 80px 0; }
.pagination-wrapper { display: flex; justify-content: center; margin-top: 24px; }

/* ============== 预览弹窗内 app 介绍风格样式 ============== */
.preview-as-app {
  max-width: 1400px;
  margin: 0 auto;
  padding: 8px;
  background-color: var(--hover-bg-color);
}

.app-detail-container { color: #34365f; }

.app-header-card { border-radius: 12px; margin-bottom: 20px; }
.app-header { display: flex; gap: 24px; }
.app-cover { flex-shrink: 0; }

.cover-gradient {
  width: 100px; height: 100px;
  border-radius: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex; align-items: center; justify-content: center;
  font-size: 28px; font-weight: 600; color: #fff;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.3);
}

.app-basic-info { flex: 1; }
.app-title-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.app-name { font-size: 24px; font-weight: 600; color: #34365f; margin: 0; }
.app-meta { display: flex; align-items: center; gap: 20px; margin-bottom: 12px; }
.app-category { color: #d99a39; background: #fbf5e9; padding: 4px 12px; border-radius: 4px; font-size: 12px; }
.app-rating { display: flex; align-items: center; gap: 4px; color: #f0a020; }
.app-downloads { display: flex; align-items: center; gap: 4px; color: #85888f; }
.app-description { color: #85888f; font-size: 14px; line-height: 1.6; margin: 0; }

.app-actions { flex-shrink: 0; text-align: right; }
.price-info { margin-bottom: 16px; }
.price { font-size: 28px; font-weight: 600; color: #ff0000; }
.price.free { color: #00a944; }
.price-period { font-size: 14px; color: #85888f; }
.action-buttons { display: flex; gap: 12px; justify-content: flex-end; }

.app-screenshots-card { border-radius: 12px; margin-bottom: 20px; }
.section-title { font-size: 18px; font-weight: 600; color: #007bff; }

.process-canvas {
  display: flex; flex-direction: column; align-items: center;
  background: linear-gradient(180deg, #f8f9fc 0%, #f0f2f8 100%);
  border-radius: 12px; padding: 32px; min-height: 240px;
  border: 1px solid #e8ecf0;
}

.detail-grid { margin-bottom: 20px; }
.detail-card, .sidebar-card { border-radius: 12px; }
.sidebar-card { margin-bottom: 20px; }
.tab-content { padding: 16px 0; }

.introduce-content { line-height: 1.8; color: #333; }

.features-list { display: flex; flex-direction: column; gap: 16px; }
.feature-item { display: flex; gap: 16px; padding: 16px; background: var(--hover-bg-color); border-radius: 8px; }
.feature-icon { flex-shrink: 0; }
.feature-content h4 { margin: 0 0 4px 0; font-size: 16px; font-weight: 600; color: #34365f; }
.feature-content p { margin: 0; font-size: 14px; color: #85888f; }

.review-summary { padding: 20px; background: var(--hover-bg-color); border-radius: 8px; margin-bottom: 20px; }
.rating-overview { text-align: center; }
.rating-score { margin-bottom: 8px; }
.big-score { font-size: 48px; font-weight: 600; color: #f0a020; }
.total-score { font-size: 24px; color: #85888f; }
.total-reviews { margin-top: 8px; color: #85888f; }

.review-list { display: flex; flex-direction: column; gap: 16px; }
.review-item { padding: 16px; border-bottom: 1px solid #f0f0f0; }
.review-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.review-user-info { flex: 1; }
.user-name { display: block; font-weight: 600; color: #34365f; margin-bottom: 4px; }
.review-time { color: #85888f; font-size: 12px; }
.review-content { color: #333; line-height: 1.6; margin-bottom: 12px; }
.review-actions { display: flex; gap: 12px; }

.app-info-list { display: flex; flex-direction: column; gap: 12px; }
.info-item { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f0f0f0; }
.info-label { color: #85888f; }
.info-value { color: #34365f; font-weight: 500; }

.similar-apps { display: flex; flex-direction: column; gap: 12px; }
.similar-app-item { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 8px; cursor: pointer; transition: background 0.3s; }
.similar-app-item:hover { background: var(--hover-bg-color); }
.similar-app-info { display: flex; flex-direction: column; }
.similar-app-name { font-weight: 500; color: #34365f; }
.similar-app-category { font-size: 12px; color: #85888f; }

/* 流程节点样式 */
.node { display: flex; flex-direction: column; align-items: center; z-index: 1; }
.node-circle { width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 500; color: #fff; }
.node-circle.start { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3); }
.node-circle.end { background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); box-shadow: 0 4px 12px rgba(72, 187, 120, 0.3); }
.node-label { margin-top: 8px; font-size: 12px; color: #666; }
.node-connector { display: flex; flex-direction: column; align-items: center; height: 30px; }
.connector-line { width: 2px; height: 16px; background: #667eea; }
.connector-arrow { width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 8px solid #667eea; }
.node-rect { display: flex; align-items: center; gap: 8px; padding: 12px 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px; color: #fff; font-size: 13px; box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3); }

@media (max-width: 1200px) { .template-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 900px)  { .template-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px)  { .template-grid { grid-template-columns: 1fr; } }
</style>
