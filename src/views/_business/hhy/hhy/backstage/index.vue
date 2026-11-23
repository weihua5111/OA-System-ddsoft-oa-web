<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NMenu,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NSwitch,
  NTag
} from 'naive-ui';
import type { DataTableColumns, FormInst } from 'naive-ui';
import {
  AddOutline,
  AppsOutline,
  ChatboxEllipsesOutline,
  DownloadOutline,
  HeadsetOutline,
  SearchOutline,
  SettingsOutline,
  StarOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import { fetchMarketAppDetail, fetchMarketAppList } from '@/service/api/market';

interface AppItem {
  id: number;
  name: string;
  icon: string;
  category: string;
  status: boolean;
  downloads: number;
  rating: number;
  createTime: string;
}

interface ReviewItem {
  id: number;
  userName: string;
  appName: string;
  rating: number;
  content: string;
  createTime: string;
  replied: boolean;
}

const activeMenu = ref('app');
const menuOptions = [
  { label: '应用管理', key: 'app', icon: () => h(NIcon, null, { default: () => h(AppsOutline) }) },
  { label: '数据统计', key: 'stats', icon: () => h(NIcon, null, { default: () => h(TrendingUpOutline) }) },
  { label: '评价管理', key: 'review', icon: () => h(NIcon, null, { default: () => h(ChatboxEllipsesOutline) }) },
  { label: '客服管理', key: 'service', icon: () => h(NIcon, null, { default: () => h(HeadsetOutline) }) }
];

// 应用管理
const appSearchKey = ref('');
const appStatusFilter = ref<number | null>(null);
const appLoading = ref(false);
const appList = ref<AppItem[]>([]);
const appPagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
});

const statusOptions = [
  { label: '已上架', value: 1 },
  { label: '已下架', value: 0 }
];

const categoryOptions = [
  { label: '办公工具', value: 'office' },
  { label: '图像处理', value: 'image' },
  { label: '数据分析', value: 'data' },
  { label: '协作办公', value: 'collab' }
];

const appColumns: DataTableColumns<AppItem> = [
  { title: '应用名称', key: 'name', width: 150 },
  {
    title: '图标',
    key: 'icon',
    width: 80,
    render: row => h('img', { src: row.icon, style: 'width: 32px; height: 32px; border-radius: 8px;' })
  },
  { title: '分类', key: 'category', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { type: row.status ? 'success' : 'default', size: 'small' },
        { default: () => (row.status ? '已上架' : '已下架') }
      )
  },
  { title: '下载量', key: 'downloads', width: 100 },
  { title: '评分', key: 'rating', width: 80 },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    render: row =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', quaternary: true, onClick: () => openAppModal('edit', row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'small',
                quaternary: true,
                type: row.status ? 'warning' : 'success',
                onClick: () => toggleAppStatus(row)
              },
              { default: () => (row.status ? '下架' : '上架') }
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => deleteApp(row.id) },
              {
                trigger: () =>
                  h(NButton, { size: 'small', quaternary: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该应用吗？'
              }
            )
          ]
        }
      )
  }
];

// 应用弹窗
const appModalVisible = ref(false);
const appModalTitle = ref('新增应用');
const appFormRef = ref<FormInst | null>(null);
const appForm = reactive({
  id: 0,
  name: '',
  icon: '',
  category: '',
  description: '',
  status: true
});

const appFormRules = {
  name: { required: true, message: '请输入应用名称', trigger: 'blur' },
  category: { required: true, message: '请选择分类', trigger: 'change' }
};

// 评价管理
const reviewSearchKey = ref('');
const reviewLoading = ref(false);
const reviewList = ref<ReviewItem[]>([]);
const replyModalVisible = ref(false);
const replyContent = ref('');
const currentReview = ref<ReviewItem | null>(null);

const reviewColumns: DataTableColumns<ReviewItem> = [
  { title: '用户', key: 'userName', width: 120 },
  { title: '应用', key: 'appName', width: 150 },
  {
    title: '评分',
    key: 'rating',
    width: 100,
    render: row => h('span', { style: 'color: #f5a623' }, '★'.repeat(row.rating))
  },
  { title: '内容', key: 'content', ellipsis: { tooltip: true } },
  { title: '时间', key: 'createTime', width: 180 },
  {
    title: '状态',
    key: 'replied',
    width: 90,
    render: row =>
      h(
        NTag,
        { type: row.replied ? 'success' : 'warning', size: 'small' },
        { default: () => (row.replied ? '已回复' : '待回复') }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      h(
        NButton,
        { size: 'small', type: 'primary', quaternary: true, onClick: () => openReplyModal(row) },
        { default: () => '回复' }
      )
  }
];

// 统计数据
const stats = reactive({
  totalApps: 0,
  totalDownloads: 0,
  avgRating: 0,
  pendingReviews: 0
});

const loadAppList = async () => {
  appLoading.value = true;
  try {
    const res = await fetchMarketAppList({ keyword: appSearchKey.value, status: appStatusFilter.value });
    appList.value = res.data?.list || mockAppList;
    appPagination.total = appList.value.length;
  } catch (error) {
    appList.value = mockAppList;
    appPagination.total = mockAppList.length;
  } finally {
    appLoading.value = false;
  }
};

const openAppModal = (type: 'add' | 'edit', row?: AppItem) => {
  if (type === 'add') {
    appModalTitle.value = '新增应用';
    Object.assign(appForm, { id: 0, name: '', icon: '', category: '', description: '', status: true });
  } else {
    appModalTitle.value = '编辑应用';
    Object.assign(appForm, row);
  }
  appModalVisible.value = true;
};

const handleSaveApp = () => {
  appFormRef.value?.validate(errors => {
    if (!errors) {
      window.$message.success('保存成功');
      appModalVisible.value = false;
      loadAppList();
    }
  });
};

const toggleAppStatus = (row: AppItem) => {
  row.status = !row.status;
  window.$message.success(row.status ? '上架成功' : '下架成功');
};

const deleteApp = (id: number) => {
  appList.value = appList.value.filter(item => item.id !== id);
  window.$message.success('删除成功');
};

const openReplyModal = (row: ReviewItem) => {
  currentReview.value = row;
  replyContent.value = '';
  replyModalVisible.value = true;
};

const handleSubmitReply = () => {
  if (!replyContent.value.trim()) {
    window.$message.warning('请输入回复内容');
    return;
  }
  if (currentReview.value) {
    currentReview.value.replied = true;
  }
  window.$message.success('回复成功');
  replyModalVisible.value = false;
};

// 模拟数据
const mockAppList: AppItem[] = [
  {
    id: 1,
    name: '智能排班系统',
    icon: 'https://via.placeholder.com/32',
    category: '办公工具',
    status: true,
    downloads: 12580,
    rating: 4.8,
    createTime: '2024-01-15 10:30:00'
  },
  {
    id: 2,
    name: '报表生成器',
    icon: 'https://via.placeholder.com/32',
    category: '数据分析',
    status: true,
    downloads: 8960,
    rating: 4.5,
    createTime: '2024-01-20 14:20:00'
  },
  {
    id: 3,
    name: '图像识别工具',
    icon: 'https://via.placeholder.com/32',
    category: '图像处理',
    status: false,
    downloads: 5620,
    rating: 4.2,
    createTime: '2024-02-01 09:15:00'
  },
  {
    id: 4,
    name: '团队协作平台',
    icon: 'https://via.placeholder.com/32',
    category: '协作办公',
    status: true,
    downloads: 15890,
    rating: 4.9,
    createTime: '2024-02-10 16:45:00'
  }
];

const mockReviewList: ReviewItem[] = [
  {
    id: 1,
    userName: '用户001',
    appName: '智能排班系统',
    rating: 5,
    content: '非常好用的排班工具，大大提高了工作效率！',
    createTime: '2024-03-01 10:30:00',
    replied: true
  },
  {
    id: 2,
    userName: '用户002',
    appName: '报表生成器',
    rating: 4,
    content: '功能很全面，但希望能增加更多图表类型',
    createTime: '2024-03-02 14:20:00',
    replied: false
  },
  {
    id: 3,
    userName: '用户003',
    appName: '图像识别工具',
    rating: 5,
    content: '识别准确率很高，推荐使用！',
    createTime: '2024-03-03 09:15:00',
    replied: false
  }
];

onMounted(async () => {
  loadAppList();
  reviewList.value = mockReviewList;

  // 加载统计数据
  stats.totalApps = 156;
  stats.totalDownloads = 458920;
  stats.avgRating = 4.6;
  stats.pendingReviews = 12;

  try {
    const detail = await fetchMarketAppDetail(1);
  } catch (error) {
    console.error('Failed to fetch app detail:', error);
  }
});
</script>

<template>
  <div class="backstage-wrapper">
    <div class="backstage-container">
      <!-- 左侧菜单 -->
      <aside class="left-menu">
        <div class="menu-header">
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><SettingsOutline /></NIcon>
          </NIcon>
          <span>管理中心</span>
        </div>
        <NMenu v-model:value="activeMenu" :options="menuOptions" :indent="20" />
      </aside>

      <!-- 右侧内容区 -->
      <main class="content-area">
        <!-- 应用管理 -->
        <div v-if="activeMenu === 'app'" class="tab-content">
          <div class="content-header">
            <div class="header-left">
              <NInput
                v-model:value="appSearchKey"
                placeholder="搜索应用名称"
                clearable
                style="width: 240px"
                @keyup.enter="loadAppList"
              >
                <template #prefix>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                  </NIcon>
                </template>
              </NInput>
              <NSelect
                v-model:value="appStatusFilter"
                :options="statusOptions"
                placeholder="状态筛选"
                style="width: 120px; margin-left: 12px"
                clearable
              />
            </div>
            <NButton type="primary" @click="openAppModal('add')">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </NIcon>
              </template>
              新增应用
            </NButton>
          </div>

          <NDataTable
            :columns="appColumns"
            :data="appList"
            :loading="appLoading"
            :pagination="appPagination"
            :bordered="false"
          />
        </div>

        <!-- 数据统计 -->
        <div v-else-if="activeMenu === 'stats'" class="tab-content">
          <div class="stats-cards">
            <NCard class="stat-card">
              <NStatistic label="总应用数" :value="stats.totalApps">
                <template #prefix>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><AppsOutline /></NIcon>
                  </NIcon>
                </template>
              </NStatistic>
            </NCard>
            <NCard class="stat-card">
              <NStatistic label="总下载量" :value="stats.totalDownloads">
                <template #prefix>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                  </NIcon>
                </template>
              </NStatistic>
            </NCard>
            <NCard class="stat-card">
              <NStatistic label="平均评分" :value="stats.avgRating">
                <template #prefix>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><StarOutline /></NIcon>
                  </NIcon>
                </template>
              </NStatistic>
            </NCard>
            <NCard class="stat-card">
              <NStatistic label="待审核" :value="stats.pendingReviews">
                <template #prefix>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  </NIcon>
                </template>
              </NStatistic>
            </NCard>
          </div>

          <NCard title="近7天趋势" class="chart-card">
            <div class="chart-placeholder">
              <NIcon size="48" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-trending-up-outline" aria-hidden="true" />
              </NIcon>
              <p>近7天应用下载趋势图</p>
              <p class="chart-tip">ECharts / N-ECharts 图表区域</p>
            </div>
          </NCard>
        </div>

        <!-- 评价管理 -->
        <div v-else-if="activeMenu === 'review'" class="tab-content">
          <div class="content-header">
            <NInput v-model:value="reviewSearchKey" placeholder="搜索评价内容" clearable style="width: 280px">
              <template #prefix>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                </NIcon>
              </template>
            </NInput>
          </div>

          <NDataTable :columns="reviewColumns" :data="reviewList" :loading="reviewLoading" :bordered="false" />
        </div>

        <!-- 客服管理 -->
        <div v-else-if="activeMenu === 'service'" class="tab-content">
          <NEmpty description="客服管理功能开发中...">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><HeadsetOutline /></NIcon>
              </NIcon>
            </template>
          </NEmpty>
        </div>
      </main>
    </div>

    <!-- 应用编辑弹窗 -->
    <NModal v-model:show="appModalVisible" preset="card" :title="appModalTitle" style="width: 600px" :bordered="false">
      <NForm ref="appFormRef" :model="appForm" :rules="appFormRules" label-placement="left" label-width="100">
        <NFormItem label="应用名称" path="name">
          <NInput v-model:value="appForm.name" placeholder="请输入应用名称" />
        </NFormItem>
        <NFormItem label="应用图标" path="icon">
          <NInput v-model:value="appForm.icon" placeholder="请输入图标URL" />
        </NFormItem>
        <NFormItem label="应用分类" path="category">
          <NSelect v-model:value="appForm.category" :options="categoryOptions" placeholder="请选择分类" />
        </NFormItem>
        <NFormItem label="应用描述" path="description">
          <NInput v-model:value="appForm.description" type="textarea" placeholder="请输入应用描述" :rows="3" />
        </NFormItem>
        <NFormItem label="应用状态" path="status">
          <NSwitch v-model:value="appForm.status" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="appModalVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveApp">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 评价回复弹窗 -->
    <NModal v-model:show="replyModalVisible" preset="card" title="回复评价" style="width: 500px" :bordered="false">
      <NFormItem label="评价内容">
        <div class="review-content">{{ currentReview?.content }}</div>
      </NFormItem>
      <NFormItem label="回复内容">
        <NInput v-model:value="replyContent" type="textarea" placeholder="请输入回复内容" :rows="4" />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="replyModalVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSubmitReply">提交回复</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.backstage-wrapper {
  display: contents;
}

.backstage-container {
  display: flex;
  height: calc(100vh - 140px);
  border-radius: 12px;
  overflow: hidden;
}

.left-menu {
  width: 220px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
  padding: 16px 0;
}

.menu-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px 16px;
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 12px;
}

.content-area {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.tab-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 100%;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: center;
}

.stats-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
  text-align: center;
}

.chart-card {
  border-radius: 12px;
}

.chart-placeholder {
  height: 300px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
  color: var(--text-2);
}

.chart-placeholder p {
  margin: 12px 0 4px;
}

.chart-tip {
  font-size: 12px;
  color: var(--text-3);
}

.review-content {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  color: var(--text-2);
}
</style>
