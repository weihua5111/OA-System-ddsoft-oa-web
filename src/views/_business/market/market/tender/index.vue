<template>
  <div class="tender-list-container">
    <!-- 搜索区域 -->
    <div class="search-area">
      <n-input-group>
        <n-input
          v-model:value="searchKeyword"
          placeholder="搜索招标标题、关键词..."
          clearable
          @keyup.enter="handleSearch"
        />
        <n-select
          v-model:value="searchRegion"
          :options="regionOptions"
          placeholder="选择地区"
          clearable
          style="width: 140px"
        />
        <n-select
          v-model:value="searchIndustry"
          :options="industryOptions"
          placeholder="选择行业"
          clearable
          style="width: 140px"
        />
        <n-select
          v-model:value="searchStatus"
          :options="statusOptions"
          placeholder="选择状态"
          clearable
          style="width: 120px"
        />
        <n-button type="primary" @click="handleSearch">
          <template #icon>
            <n-icon aria-hidden="true"><search-icon /></n-icon>
          </template>
          搜索
        </n-button>
      </n-input-group>
    </div>

    <!-- 统计卡片 -->
    <n-grid :cols="4" :x-gap="16" :y-gap="16" class="stat-cards">
      <n-gi>
        <n-card class="stat-card" hoverable>
          <div class="stat-content">
            <n-icon size="32" color="#18a058" aria-hidden="true"><document-text-icon /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total }}</div>
              <div class="stat-label">招标总数</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" hoverable>
          <div class="stat-content">
            <n-icon size="32" color="#2080f0" aria-hidden="true"><time-icon /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.pending }}</div>
              <div class="stat-label">报名中</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" hoverable>
          <div class="stat-content">
            <n-icon size="32" color="#f0a020" aria-hidden="true"><checkmark-circle-icon /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.ongoing }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" hoverable>
          <div class="stat-content">
            <n-icon size="32" color="#d03050" aria-hidden="true"><star-icon /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.myFavorites }}</div>
              <div class="stat-label">我的收藏</div>
            </div>
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- 分类标签 -->
    <div class="category-tabs">
      <n-tabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
        <n-tab-pane name="all" tab="全部" />
        <n-tab-pane name="engineering" tab="工程类" />
        <n-tab-pane name="service" tab="服务类" />
        <n-tab-pane name="goods" tab="货物类" />
      </n-tabs>
    </div>

    <!-- 招标列表 -->
    <div class="tender-list" v-loading="loading">
      <n-empty v-if="!loading && tenderList.length === 0" description="暂无招标信息" />
      <div v-else class="list-grid">
        <n-card
          v-for="item in tenderList"
          :key="item.id"
          class="tender-card"
          hoverable
          @click="goToDetail(item.id)"
        >
          <template #header>
            <div class="card-header">
              <n-tag :type="getStatusType(item.status)" size="small">
                {{ getStatusText(item.status) }}
              </n-tag>
              <n-icon class="favorite-icon" @click.stop="handleFavorite(item.id)" aria-hidden="true">
                <heart-outline-icon />
              </n-icon>
            </div>
          </template>
          <div class="tender-content">
            <h3 class="tender-title">{{ item.tenderTitle }}</h3>
            <div class="tender-info">
              <div class="info-row">
                <n-icon size="14" aria-hidden="true"><location-icon /></n-icon>
                <span>{{ item.region || '全国' }}</span>
              </div>
              <div class="info-row">
                <n-icon size="14" aria-hidden="true"><cash-icon /></n-icon>
                <span>{{ item.budget || '面议' }}</span>
              </div>
              <div class="info-row">
                <n-icon size="14" aria-hidden="true"><calendar-icon /></n-icon>
                <span>截止: {{ item.deadline || '长期' }}</span>
              </div>
            </div>
            <div class="tender-tags">
              <n-tag v-if="item.industry" size="small" :bordered="false">{{ item.industry }}</n-tag>
              <n-tag v-if="item.category" size="small" :bordered="false" type="info">{{ item.category }}</n-tag>
            </div>
          </div>
          <template #footer>
            <div class="card-footer">
              <div class="publisher">
                <n-avatar size="small" :src="item.publisherAvatar" />
                <span>{{ item.publisherName || '系统发布' }}</span>
              </div>
              <div class="publish-time">{{ formatDate(item.createTime) }}</div>
            </div>
          </template>
        </n-card>
      </div>
    </div>

    <!-- 分页 -->
    <div class="pagination" v-if="totalCount > 0">
      <n-pagination
        v-model:page="pageNo"
        :page-count="totalPages"
        :page-slot="7"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>

    <!-- 发布按钮 -->
    <n-button type="primary" class="publish-btn" circle @click="goToPublish">
      <template #icon>
        <n-icon aria-hidden="true"><add-icon /></n-icon>
      </template>
    </n-button>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NInput, NInputGroup, NButton, NIcon, NSelect, NGrid, NGi, NCard,
  NTabs, NTabPane, NTag, NAvatar, NPagination, NEmpty, NSpin, useMessage
} from 'naive-ui';
;
import { fetchTenderList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

// 搜索条件
const searchKeyword = ref('');
const searchRegion = ref(null);
const searchIndustry = ref(null);
const searchStatus = ref(null);
const activeCategory = ref('all');

// 分页
const pageNo = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);

// 加载状态
const loading = ref(false);

// 列表数据
const tenderList = ref([]);

// 统计
const stats = reactive({
  total: 0,
  pending: 0,
  ongoing: 0,
  myFavorites: 0
});

// 选项
const regionOptions = [
  { label: '北京市', value: 'beijing' },
  { label: '上海市', value: 'shanghai' },
  { label: '广东省', value: 'guangdong' },
  { label: '浙江省', value: 'zhejiang' },
  { label: '江苏省', value: 'jiangsu' }
];

const industryOptions = [
  { label: '建筑工程', value: 'engineering' },
  { label: 'IT服务', value: 'it' },
  { label: '咨询服务', value: 'consulting' },
  { label: '设备采购', value: 'equipment' }
];

const statusOptions = [
  { label: '报名中', value: 'pending' },
  { label: '进行中', value: 'ongoing' },
  { label: '已结束', value: 'finished' }
];

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 初始化
onMounted(() => {
  loadTenderList();
});

// 加载列表
const loadTenderList = async () => {
  loading.value = true;
  try {
    const res = await fetchTenderList({
      keyword: searchKeyword.value,
      region: searchRegion.value,
      industry: searchIndustry.value,
      status: searchStatus.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      tenderList.value = res.records || [];
      totalCount.value = res.total || 0;
      stats.total = res.total || 0;
    }
  } catch (error) {
    message.error('加载招标列表失败');
  } finally {
    loading.value = false;
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadTenderList();
};

// 分类切换
const handleCategoryChange = (category: string) => {
  activeCategory.value = category;
  pageNo.value = 1;
  loadTenderList();
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadTenderList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 跳转详情
const goToDetail = (id: string) => {
  router.push(`/market/tender/detail/${id}`);
};

// 跳转发布
const goToPublish = () => {
  router.push('/market/tender/publish');
};

// 收藏
const handleFavorite = async (id: string) => {
  message.success('收藏成功');
};

// 状态相关
const getStatusType = (status: string) => {
  const map: Record<string, any> = {
    pending: 'warning',
    ongoing: 'success',
    finished: 'default'
  };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '报名中',
    ongoing: '进行中',
    finished: '已结束'
  };
  return map[status] || '未知';
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};
</script>

<style scoped>
.tender-list-container {
  width: 1440px;
  max-width: 100%;
  min-width: unset;
  padding: 20px;
  margin: 0 auto;
}

.search-area {
  background: rgb(var(--container-bg-color));
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  text-align: left;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #666;
}

.category-tabs {
  background: rgb(var(--container-bg-color));
  padding: 0 20px;
  border-radius: 8px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.tender-list {
  min-height: 400px;
}

.list-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.tender-card {
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.tender-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.favorite-icon {
  cursor: pointer;
  color: #999;
  transition: color 0.3s;
}

.favorite-icon:hover {
  color: #d03050;
}

.tender-content {
  min-height: 120px;
}

.tender-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 12px 0;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.tender-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
}

.tender-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.publisher {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #666;
}

.publish-time {
  font-size: 12px;
  color: #999;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

.publish-btn {
  position: fixed;
  right: 40px;
  bottom: 80px;
  width: 56px;
  height: 56px;
  box-shadow: 0 4px 16px rgba(24, 160, 88, 0.4);
}
</style>
