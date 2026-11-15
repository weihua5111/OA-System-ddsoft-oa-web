<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCarousel,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NSelect,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  BarChartOutline,
  BusinessOutline,
  CalendarOutline,
  CashOutline,
  DocumentTextOutline,
  HeartOutline,
  LocationOutline,
  RocketOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { fetchTenderFavorite, fetchTenderList, fetchTenderMyFavorites } from '@/service/api/market';
import { getLocale } from '@/utils/format';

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
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);

// 数据列表
const tenderList = ref<any[]>([]);
const favoriteList = ref<any[]>([]);

// 统计数据
const stats = ref({
  total: 0,
  pending: 0,
  ongoing: 0,
  favorites: 0
});

// Banner列表
const bannerList = ref([
  {
    image: 'https://picsum.photos/1200/400?random=1',
    title: '海量招标信息',
    subtitle: '覆盖各行各业的优质招标项目'
  },
  {
    image: 'https://picsum.photos/1200/400?random=2',
    title: '精准匹配',
    subtitle: '智能推荐最适合您的招标项目'
  },
  {
    image: 'https://picsum.photos/1200/400?random=3',
    title: '安全可靠',
    subtitle: '官方认证，信息真实有效'
  }
]);

// 公告列表
const noticeList = ref([
  { id: 1, title: '关于规范招标信息发布的通知' },
  { id: 2, title: '新增工程类招标分类公告' },
  { id: 3, title: '平台服务升级维护公告' }
]);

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

// 分页
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 初始化
onMounted(() => {
  loadTenderList();
  loadFavoriteList();
});

// 加载列表
const loadTenderList = async () => {
  loading.value = true;
  try {
    const res = await fetchTenderList({
      keyword: searchKeyword.value || undefined,
      region: searchRegion.value as string | undefined,
      industry: searchIndustry.value as string | undefined,
      status: searchStatus.value as any,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      tenderList.value = res.list || res.records || [];
      totalCount.value = res.total || 0;
      stats.value.total = res.total || 0;
      stats.value.pending = Math.floor((res.total || 0) * 0.3);
      stats.value.ongoing = Math.floor((res.total || 0) * 0.5);
    }
  } catch (error) {
    message.error('加载招标列表失败');
  } finally {
    loading.value = false;
  }
};

// 加载收藏列表
const loadFavoriteList = async () => {
  try {
    const res = await fetchTenderMyFavorites({ pageNo: 1, pageSize: 5 });
    if (res) {
      favoriteList.value = res.list || [];
      stats.value.favorites = res.total || 0;
    }
  } catch (error) {
    console.error('加载收藏列表失败', error);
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
const goToDetail = (id: string | number) => {
  router.push(`/market/tender/detail/${id}`);
};

// 跳转发布
const goToPublish = () => {
  router.push('/market/tender/publish');
};

// 跳转我的招标
const goToMyTenders = () => {
  message.info('我的招标页面开发中');
};

// 跳转收藏管理
const goToMyFavorites = () => {
  message.info('收藏管理页面开发中');
};

// 收藏/取消收藏
const handleFavorite = async (item: any) => {
  try {
    if (item.favorited) {
      message.info('已取消收藏');
      item.favorited = false;
    } else {
      await fetchTenderFavorite(item.id);
      item.favorited = true;
      message.success('收藏成功');
      loadFavoriteList();
    }
  } catch (error) {
    message.error('操作失败');
  }
};

// 状态相关
const getStatusType = (status: string) => {
  const map: Record<string, any> = {
    pending: 'warning',
    ongoing: 'success',
    finished: 'default',
    published: 'success',
    ended: 'default',
    cancelled: 'error'
  };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '报名中',
    ongoing: '进行中',
    finished: '已结束',
    published: '已发布',
    ended: '已结束',
    cancelled: '已取消'
  };
  return map[status] || '未知';
};

// 工具函数
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};

const formatMoney = (amount: number) => {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(1)}万`;
  }
  return amount.toLocaleString(getLocale());
};

const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};
</script>

<template>
  <div class="tender-home-container">
    <!-- Banner轮播 -->
    <div class="banner-section">
      <NCarousel :interval="4000" autoplay show-arrow>
        <div v-for="(banner, index) in bannerList" :key="index" class="banner-item">
          <img :src="banner.image" :alt="banner.title" />
          <div class="banner-content">
            <h2>{{ banner.title }}</h2>
            <p>{{ banner.subtitle }}</p>
          </div>
        </div>
      </NCarousel>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <NCard class="search-card" :bordered="false">
        <NInputGroup>
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索招标标题、关键词..."
            clearable
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="searchRegion"
            :options="regionOptions"
            placeholder="选择地区"
            clearable
            style="width: 140px"
          />
          <NSelect
            v-model:value="searchIndustry"
            :options="industryOptions"
            placeholder="选择行业"
            clearable
            style="width: 140px"
          />
          <NSelect
            v-model:value="searchStatus"
            :options="statusOptions"
            placeholder="选择状态"
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </NIcon>
            </template>
            搜索
          </NButton>
        </NInputGroup>
      </NCard>
    </div>

    <!-- 分类Tab -->
    <div class="category-section">
      <NTabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
        <NTabPane name="all" tab="全部" />
        <NTabPane name="engineering" tab="工程类" />
        <NTabPane name="service" tab="服务类" />
        <NTabPane name="goods" tab="货物类" />
        <NTabPane name="other" tab="其他" />
      </NTabs>
    </div>

    <!-- 主内容 -->
    <div class="content-section">
      <NGrid :cols="3" :x-gap="24" :y-gap="24">
        <!-- 招标列表 -->
        <NGi :span="2">
          <NCard class="list-card" :bordered="false">
            <template #header>
              <div class="list-header">
                <span class="list-title">
                  <NIcon size="20" color="#667eea" aria-hidden="true">
                    <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                  </NIcon>
                  招标信息
                </span>
                <span class="list-count">共 {{ totalCount }} 条</span>
              </div>
            </template>

            <div v-loading="loading" class="tender-list">
              <NEmpty v-if="!loading && tenderList.length === 0" description="暂无招标信息" />

              <div v-else class="tender-grid">
                <div
                  v-for="item in tenderList"
                  :key="item.id"
                  class="tender-card"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item.id)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <!-- 卡片头部 -->
                  <div class="card-header">
                    <NTag :type="getStatusType(item.status)" size="small">
                      {{ getStatusText(item.status) }}
                    </NTag>
                    <NButton text class="favorite-btn" @click.stop="handleFavorite(item)">
                      <NIcon size="20" :color="item.favorited ? '#667eea' : '#999'" aria-hidden="true">
                        <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                      </NIcon>
                    </NButton>
                  </div>

                  <!-- 卡片内容 -->
                  <h3 class="card-title">{{ item.tenderTitle }}</h3>

                  <div class="card-info">
                    <div class="info-row">
                      <NIcon size="14" color="#999" aria-hidden="true">
                        <NIcon aria-hidden="true"><LocationOutline /></NIcon>
                      </NIcon>
                      <span>{{ item.region || '全国' }}</span>
                    </div>
                    <div class="info-row">
                      <NIcon size="14" color="#999" aria-hidden="true">
                        <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
                      </NIcon>
                      <span>{{ item.industry || '-' }}</span>
                    </div>
                    <div class="info-row">
                      <NIcon size="14" color="#999" aria-hidden="true">
                        <NIcon aria-hidden="true"><CashOutline /></NIcon>
                      </NIcon>
                      <span class="budget">
                        {{ item.budgetAmount ? `¥${formatMoney(item.budgetAmount)}` : '面议' }}
                      </span>
                    </div>
                    <div class="info-row deadline">
                      <NIcon size="14" color="#999" aria-hidden="true">
                        <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                      </NIcon>
                      <span>截止: {{ item.deadline || '长期' }}</span>
                    </div>
                  </div>

                  <!-- 卡片标签 -->
                  <div class="card-tags">
                    <NTag v-if="item.tenderType" size="small" :bordered="false" type="info">
                      {{ item.tenderType }}
                    </NTag>
                  </div>

                  <!-- 卡片底部 -->
                  <div class="card-footer">
                    <div class="publisher">
                      <NAvatar size="small" :src="item.publisherAvatar" round>
                        {{ getAvatarText(item.publisherName) }}
                      </NAvatar>
                      <span>{{ item.publisherName || '系统发布' }}</span>
                    </div>
                    <span class="publish-time">{{ formatDate(item.createTime) }}</span>
                  </div>

                  <!-- 操作按钮 -->
                  <div class="card-actions">
                    <NButton size="small" type="primary" @click.stop="goToDetail(item.id)">查看详情</NButton>
                  </div>
                </div>
              </div>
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
          </NCard>
        </NGi>

        <!-- 右侧边栏 -->
        <NGi :span="1">
          <!-- 统计信息 -->
          <NCard class="stat-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </NIcon>
                <span>招标统计</span>
              </div>
            </template>
            <div class="stat-grid">
              <div class="stat-item">
                <div class="stat-value">{{ stats.total }}</div>
                <div class="stat-label">招标总数</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ stats.pending }}</div>
                <div class="stat-label">报名中</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ stats.ongoing }}</div>
                <div class="stat-label">进行中</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ stats.favorites }}</div>
                <div class="stat-label">我的收藏</div>
              </div>
            </div>
          </NCard>

          <!-- 我的收藏 -->
          <NCard class="favorite-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                </NIcon>
                <span>我的收藏</span>
              </div>
            </template>
            <div class="favorite-list">
              <div
                v-for="item in favoriteList"
                :key="item.id"
                class="favorite-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <NTag :type="getStatusType(item.status)" size="small">
                  {{ getStatusText(item.status) }}
                </NTag>
                <span class="favorite-title">{{ item.tenderTitle }}</span>
              </div>
              <NEmpty v-if="favoriteList.length === 0" description="暂无收藏" size="small" />
            </div>
          </NCard>

          <!-- 快速入口 -->
          <NCard class="quick-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><RocketOutline /></NIcon>
                </NIcon>
                <span>快速入口</span>
              </div>
            </template>
            <div class="quick-actions">
              <NButton type="primary" block @click="goToPublish">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </NIcon>
                </template>
                发布招标
              </NButton>
              <NButton block @click="goToMyTenders">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                  </NIcon>
                </template>
                我的招标
              </NButton>
              <NButton block @click="goToMyFavorites">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                  </NIcon>
                </template>
                收藏管理
              </NButton>
            </div>
          </NCard>

          <!-- 最新公告 -->
          <NCard class="notice-card" :bordered="false">
            <template #header>
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <Icon icon="ion:-notifications-outline" aria-hidden="true" />
                </NIcon>
                <span>最新公告</span>
              </div>
            </template>
            <div class="notice-list">
              <div v-for="item in noticeList" :key="item.id" class="notice-item">
                <NIcon size="14" color="#667eea" aria-hidden="true">
                  <Icon icon="ion:-megaphone-outline" aria-hidden="true" />
                </NIcon>
                <span class="notice-title">{{ item.title }}</span>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </div>

    <!-- 发布按钮 -->
    <NButton type="primary" class="publish-fab" circle @click="goToPublish">
      <template #icon>
        <NIcon size="24" aria-hidden="true">
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </NIcon>
      </template>
    </NButton>
  </div>
</template>

<style scoped>
.tender-home-container {
  min-height: calc(100vh - 120px);
  padding-bottom: 24px;
}

.banner-section {
  margin-bottom: 24px;
}

.banner-item {
  position: relative;
  width: 100%;
  height: 400px;
  overflow: hidden;
}

.banner-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.banner-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 40px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
}

.banner-content h2 {
  font-size: 32px;
  margin: 0 0 8px;
}

.banner-content p {
  font-size: 16px;
  margin: 0;
  opacity: 0.9;
}

.search-section {
  margin-bottom: 24px;
}

.search-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.category-section {
  background: rgb(var(--container-bg-color));
  padding: 0 24px;
  margin-bottom: 24px;
  border-radius: 12px;
}

.content-section {
  padding: 0 24px;
}

.list-card,
.stat-card,
.favorite-card,
.quick-card,
.notice-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.list-card {
  margin-bottom: 0;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.list-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.list-count {
  font-size: 13px;
  color: var(--text-3);
}

.tender-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.tender-card {
  background: var(--fill-2);
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
  position: relative;
}

.tender-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.favorite-btn {
  opacity: 0;
  transition: opacity 0.3s;
}

.tender-card:hover .favorite-btn {
  opacity: 1;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 45px;
}

.card-info {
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
  color: var(--text-2);
}

.info-row.deadline {
  color: #d03050;
  font-weight: 500;
}

.budget {
  color: #18a058;
  font-weight: 600;
}

.card-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.publisher {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.publish-time {
  font-size: 12px;
  color: var(--text-3);
}

.card-actions {
  position: absolute;
  bottom: 20px;
  right: 20px;
  opacity: 0;
  transition: opacity 0.3s;
}

.tender-card:hover .card-actions {
  opacity: 1;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.stat-card {
  margin-bottom: 16px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.stat-item {
  text-align: center;
  padding: 16px;
  background: var(--fill-2);
  border-radius: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: #667eea;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
}

.favorite-card,
.quick-card,
.notice-card {
  margin-bottom: 16px;
}

.favorite-list,
.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.favorite-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.favorite-item:hover {
  background: var(--surface-bg-color);
}

.favorite-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
}

.notice-item:last-child {
  border-bottom: none;
}

.notice-title {
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.publish-fab {
  position: fixed;
  right: 40px;
  bottom: 80px;
  width: 56px;
  height: 56px;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.4);
}
</style>
