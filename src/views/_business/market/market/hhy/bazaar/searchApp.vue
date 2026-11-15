<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NInput, NInputGroup, NRate, NTag, useMessage } from 'naive-ui';
import {
  CustomerServiceOutlined,
  DashboardOutlined,
  FundOutlined,
  ScheduleOutlined,
  SearchOutlined as SearchIcon,
  TeamOutlined,
  ToolOutlined
} from '@vicons/antd';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const searchHistory = ref<string[]>(['CRM系统', '报表', '客服']);
const hasSearched = ref(false);
const searchResults = ref<any[]>([]);

const hotSearch = [
  { keyword: 'CRM系统', count: 156 },
  { keyword: '数据报表', count: 142 },
  { keyword: '客服机器人', count: 128 },
  { keyword: '低代码', count: 115 },
  { keyword: '项目管理', count: 98 },
  { keyword: '人力资源', count: 87 }
];

const mockApps = [
  {
    id: 'a1',
    name: '企业CRM系统',
    icon: DashboardOutlined,
    iconColor: '#5566d4',
    summary: '客户关系管理全流程解决方案',
    rating: 4.8,
    installCount: 1256
  },
  {
    id: 'a2',
    name: '智能客服机器人',
    icon: CustomerServiceOutlined,
    iconColor: '#42a050',
    summary: 'AI驱动的7x24智能客服',
    rating: 4.6,
    installCount: 876
  },
  {
    id: 'a3',
    name: '数据报表平台',
    icon: FundOutlined,
    iconColor: '#e8740c',
    summary: '可视化数据分析报表工具',
    rating: 4.9,
    installCount: 2341
  },
  {
    id: 'a4',
    name: '低代码开发平台',
    icon: ToolOutlined,
    iconColor: '#5b6b7b',
    summary: '拖拽式快速应用构建',
    rating: 4.7,
    installCount: 1893
  },
  {
    id: 'a5',
    name: '人力资源管理系统',
    icon: TeamOutlined,
    iconColor: '#2b7de9',
    summary: '一站式HR管理解决方案',
    rating: 4.5,
    installCount: 967
  },
  {
    id: 'a6',
    name: '项目管理系统',
    icon: ScheduleOutlined,
    iconColor: '#7b5fc0',
    summary: '敏捷项目协作管理平台',
    rating: 4.7,
    installCount: 1543
  }
];

const handleSearch = () => {
  if (!searchKeyword.value.trim()) {
    return message.warning('请输入搜索关键词');
  }

  if (!searchHistory.value.includes(searchKeyword.value)) {
    searchHistory.value.unshift(searchKeyword.value);
  }

  hasSearched.value = true;
  const keyword = searchKeyword.value.toLowerCase();
  searchResults.value = mockApps.filter(
    app => app.name.toLowerCase().includes(keyword) || app.summary.toLowerCase().includes(keyword)
  );
};

const clearHistory = () => {
  searchHistory.value = [];
  message.success('已清空搜索历史');
};

const removeHistory = (idx: number) => {
  searchHistory.value.splice(idx, 1);
};

const searchFromHistory = (keyword: string) => {
  searchKeyword.value = keyword;
  handleSearch();
};

const searchFromHot = (keyword: string) => {
  searchKeyword.value = keyword;
  handleSearch();
};

const goToDetail = (id: string) => {
  router.push(`/market/hhy/bazaar/detail?id=${id}`);
};
</script>

<template>
  <div class="search-container">
    <!-- 搜索框 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索应用..."
          size="large"
          clearable
          @keyup.enter="handleSearch"
        />
        <NButton type="primary" size="large" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>
    </NCard>

    <!-- 搜索历史 -->
    <NCard v-if="searchHistory.length > 0 && !hasSearched" class="history-card" :bordered="false">
      <div class="section-header">
        <span class="section-title">搜索历史</span>
        <NButton text type="error" @click="clearHistory">清空</NButton>
      </div>
      <div class="tag-list">
        <NTag
          v-for="(keyword, idx) in searchHistory"
          :key="idx"
          closable
          @close="removeHistory(idx)"
          @click="searchFromHistory(keyword)"
        >
          {{ keyword }}
        </NTag>
      </div>
    </NCard>

    <!-- 热门搜索 -->
    <NCard v-if="!hasSearched" class="hot-card" :bordered="false">
      <div class="section-header">
        <span class="section-title">热门搜索</span>
      </div>
      <div class="tag-list">
        <NTag
          v-for="(item, idx) in hotSearch"
          :key="idx"
          :type="idx < 3 ? 'error' : 'default'"
          round
          @click="searchFromHot(item.keyword)"
        >
          <template #avatar>
            <span class="rank-icon">{{ idx + 1 }}</span>
          </template>
          {{ item.keyword }}
        </NTag>
      </div>
    </NCard>

    <!-- 搜索结果 -->
    <NCard v-if="hasSearched" class="results-card" :bordered="false">
      <div class="results-header">
        <span class="results-count">找到 {{ searchResults.length }} 个结果</span>
      </div>
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi v-for="app in searchResults" :key="app.id">
          <NCard class="app-card" hoverable @click="goToDetail(app.id)">
            <div class="app-icon">
              <NIcon size="40" :color="app.iconColor" aria-hidden="true">
                <component :is="app.icon" />
              </NIcon>
            </div>
            <div class="app-name">{{ app.name }}</div>
            <div class="app-summary">{{ app.summary }}</div>
            <div class="app-meta">
              <NRate :value="app.rating" readonly size="small" />
              <span>{{ app.installCount }}次安装</span>
            </div>
          </NCard>
        </NGi>
      </NGrid>
      <NEmpty v-if="searchResults.length === 0" description="未找到相关应用" />
    </NCard>
  </div>
</template>

<style scoped>
.search-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.search-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.history-card,
.hot-card,
.results-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rank-icon {
  font-size: 10px;
  font-weight: 700;
}

.results-header {
  margin-bottom: 16px;
}

.results-count {
  color: #667eea;
  font-weight: 600;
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
  font-size: 12px;
  color: var(--text-3);
}
</style>
