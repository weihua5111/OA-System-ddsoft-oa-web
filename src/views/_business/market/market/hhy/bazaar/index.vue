<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AccountBookOutlined,
  BookOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  FundOutlined,
  ScheduleOutlined,
  SearchOutlined as SearchIcon,
  StarOutlined as StarIcon,
  TeamOutlined,
  ToolOutlined
} from '@vicons/antd';

const router = useRouter();
const message = useMessage();

// Mock数据
const mockApps = [
  {
    id: 'a1',
    name: '企业CRM系统',
    icon: DashboardOutlined,
    iconColor: '#5566d4',
    summary: '客户关系管理全流程解决方案',
    rating: 4.8,
    installCount: 1256,
    price: 0,
    category: '企业管理'
  },
  {
    id: 'a2',
    name: '智能客服机器人',
    icon: CustomerServiceOutlined,
    iconColor: '#42a050',
    summary: 'AI驱动的7x24智能客服',
    rating: 4.6,
    installCount: 876,
    price: 299,
    category: '客户服务'
  },
  {
    id: 'a3',
    name: '数据报表平台',
    icon: FundOutlined,
    iconColor: '#e8740c',
    summary: '可视化数据分析报表工具',
    rating: 4.9,
    installCount: 2341,
    price: 0,
    category: '数据分析'
  },
  {
    id: 'a4',
    name: '低代码开发平台',
    icon: ToolOutlined,
    iconColor: '#5b6b7b',
    summary: '拖拽式快速应用构建',
    rating: 4.7,
    installCount: 1893,
    price: 599,
    category: '开发工具'
  },
  {
    id: 'a5',
    name: '人力资源管理系统',
    icon: TeamOutlined,
    iconColor: '#2b7de9',
    summary: '一站式HR管理解决方案',
    rating: 4.5,
    installCount: 967,
    price: 0,
    category: '企业管理'
  },
  {
    id: 'a6',
    name: '项目管理系统',
    icon: ScheduleOutlined,
    iconColor: '#7b5fc0',
    summary: '敏捷项目协作管理平台',
    rating: 4.7,
    installCount: 1543,
    price: 199,
    category: '项目管理'
  },
  {
    id: 'a7',
    name: '财务报销系统',
    icon: AccountBookOutlined,
    iconColor: '#cf4520',
    summary: '智能财务报销管理',
    rating: 4.4,
    installCount: 789,
    price: 399,
    category: '财务管理'
  },
  {
    id: 'a8',
    name: '知识库管理',
    icon: BookOutlined,
    iconColor: '#1890a0',
    summary: '企业知识沉淀与分享',
    rating: 4.6,
    installCount: 1123,
    price: 0,
    category: '知识管理'
  }
];

const categoryList = [
  { label: '全部', value: 'all' },
  { label: '企业管理', value: '企业管理' },
  { label: '客户服务', value: '客户服务' },
  { label: '数据分析', value: '数据分析' },
  { label: '开发工具', value: '开发工具' },
  { label: '项目管理', value: '项目管理' },
  { label: '财务管理', value: '财务管理' },
  { label: '知识管理', value: '知识管理' }
];

const searchKeyword = ref('');
const selectedCategories = ref<string[]>([]);
const pageNo = ref(1);
const pageSize = ref(8);
const totalCount = ref(0);
const appList = ref<any[]>([]);

const loadAppList = () => {
  let filtered = [...mockApps];

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    filtered = filtered.filter(
      app => app.name.toLowerCase().includes(keyword) || app.summary.toLowerCase().includes(keyword)
    );
  }

  if (selectedCategories.value.length > 0) {
    filtered = filtered.filter(app => selectedCategories.value.includes(app.category));
  }

  totalCount.value = filtered.length;
  const start = (pageNo.value - 1) * pageSize.value;
  appList.value = filtered.slice(start, start + pageSize.value);
};

const handleSearch = () => {
  pageNo.value = 1;
  loadAppList();
};

const handleCategoryChange = (category: string) => {
  if (category === 'all') {
    selectedCategories.value = [];
  } else {
    const idx = selectedCategories.value.indexOf(category);
    if (idx > -1) {
      selectedCategories.value.splice(idx, 1);
    } else {
      selectedCategories.value.push(category);
    }
  }
  pageNo.value = 1;
  loadAppList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadAppList();
};

const goToDetail = (id: string) => {
  router.push(`/market/hhy/bazaar/detail?id=${id}`);
};

onMounted(() => {
  loadAppList();
});
</script>

<template>
  <div class="bazaar-container">
    <!-- 顶部搜索 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索应用名称、分类..."
          clearable
          @keyup.enter="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>

      <!-- 分类标签 -->
      <div class="category-tags">
        <NTag
          v-for="cat in categoryList"
          :key="cat.value"
          :type="selectedCategories.includes(cat.value) ? 'primary' : 'default'"
          checkable
          @update:checked="handleCategoryChange(cat.value)"
        >
          {{ cat.label }}
        </NTag>
      </div>
    </NCard>

    <!-- 应用卡片网格 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="app-grid">
      <NGi v-for="app in appList" :key="app.id">
        <NCard class="app-card" hoverable @click="goToDetail(app.id)">
          <div class="app-icon">
            <NIcon size="40" :color="app.iconColor" aria-hidden="true">
              <component :is="app.icon" />
            </NIcon>
          </div>
          <div class="app-name">{{ app.name }}</div>
          <div class="app-summary">{{ app.summary }}</div>
          <div class="app-meta">
            <span class="app-rating">
              <NIcon size="14" color="#f0a020" aria-hidden="true"><StarIcon /></NIcon>
              {{ app.rating }}
            </span>
            <span class="app-installs">{{ app.installCount }}次安装</span>
          </div>
          <div class="app-footer">
            <NTag :type="app.price === 0 ? 'success' : 'warning'" size="small">
              {{ app.price === 0 ? '免费' : `¥${app.price}` }}
            </NTag>
            <NTag type="info" size="small">{{ app.category }}</NTag>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 空状态 -->
    <NEmpty v-if="appList.length === 0" description="暂无应用" class="empty-state" />

    <!-- 分页 -->
    <div v-if="appList.length > 0" class="pagination-wrapper">
      <NPagination
        v-model:page="pageNo"
        :page-size="pageSize"
        :item-count="totalCount"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped>
.bazaar-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.search-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.app-grid {
  margin-bottom: 20px;
}

.app-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.2);
}

.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f0f4ff 0%, #e8edf7 100%);
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
  text-align: center;
}

.app-summary {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 12px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.app-rating {
  display: flex;
  align-items: center;
  gap: 4px;
}

.app-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.empty-state {
  margin: 60px 0;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>
