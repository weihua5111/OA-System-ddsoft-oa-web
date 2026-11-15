<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NIcon, NPagination, NTabPane, NTabs, NTag } from 'naive-ui';
import { EyeOutline, PersonOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchInfoList } from '@/service/api/market';
import type { InfoItem } from '@/service/api/market';

const router = useRouter();

const defaultCover = 'https://picsum.photos/400/200?random=100';

// 当前选中分类
const activeCategory = ref('all');

// 列表数据
const infoList = ref<InfoItem[]>([]);
const loading = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(9);
const totalCount = ref(0);
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 分类类型映射
const getCategoryType = (category: string) => {
  const map: Record<string, any> = {
    policy: 'success',
    law: 'info',
    practice: 'warning',
    guide: 'default'
  };
  return map[category] || 'default';
};

// 加载列表
const loadList = async (reset = false) => {
  if (reset) {
    pageNo.value = 1;
  }

  loading.value = true;

  try {
    const res = await fetchInfoList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      category: activeCategory.value !== 'all' ? activeCategory.value : undefined
    });

    if (res) {
      infoList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    console.error('加载资讯列表失败', error);
  } finally {
    loading.value = false;
  }
};

// 分类切换
const handleCategoryChange = (category: string) => {
  activeCategory.value = category;
  loadList(true);
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 卡片点击
const handleCardClick = (item: InfoItem) => {
  router.push(`/market/tender/info/${item.id}`);
};

// 返回首页
const goToHome = () => {
  router.push('/market/tender');
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};

// 初始化
onMounted(() => {
  loadList();
});
</script>

<template>
  <div class="info-list-container">
    <!-- 资讯分类标签 -->
    <div class="category-tabs">
      <NTabs v-model:value="activeCategory" type="line" @update:value="handleCategoryChange">
        <NTabPane name="all" tab="全部资讯" />
        <NTabPane name="policy" tab="政策法规" />
        <NTabPane name="law" tab="法律法规" />
        <NTabPane name="practice" tab="实务操作" />
        <NTabPane name="guide" tab="操作指南" />
      </NTabs>
    </div>

    <!-- 资讯列表 -->
    <div v-loading="loading" class="info-content">
      <div v-if="infoList.length > 0" class="info-grid">
        <div
          v-for="item in infoList"
          :key="item.id"
          class="info-card"
          role="button"
          tabindex="0"
          @click="handleCardClick(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <!-- 封面图 -->
          <div class="card-cover">
            <img :src="item.coverImage || defaultCover" :alt="item.title" />
            <div class="category-tag">
              <NTag :type="getCategoryType(item.category)" size="small" :bordered="false">
                {{ item.categoryName }}
              </NTag>
            </div>
          </div>

          <!-- 内容 -->
          <div class="card-body">
            <h3 class="card-title">{{ item.title }}</h3>
            <p v-if="item.summary" class="card-summary">{{ item.summary }}</p>

            <div class="card-footer">
              <div v-if="item.author" class="author">
                <NIcon size="14" color="#999" aria-hidden="true">
                  <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                </NIcon>
                <span>{{ item.author }}</span>
              </div>
              <div class="publish-time">
                <NIcon size="14" color="#999" aria-hidden="true">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                </NIcon>
                <span>{{ formatDate(item.publishTime) }}</span>
              </div>
              <div class="read-count">
                <NIcon size="14" color="#999" aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
                <span>{{ item.readCount || 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <NEmpty v-else-if="!loading" description="暂无资讯" class="empty-state">
        <template #extra>
          <NButton type="primary" @click="goToHome">返回首页</NButton>
        </template>
      </NEmpty>

      <!-- 分页 -->
      <div v-if="totalCount > pageSize" class="pagination">
        <NPagination
          v-model:page="pageNo"
          :page-count="totalPages"
          :page-slot="7"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-list-container {
  padding: 24px;
  min-height: calc(100vh - 120px);
}

.category-tabs {
  background: rgb(var(--container-bg-color));
  padding: 0 24px;
  margin-bottom: 16px;
  border-radius: 12px;
}

.info-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 500px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

.info-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid var(--line-color);
}

.info-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-cover {
  position: relative;
  width: 100%;
  height: 160px;
  overflow: hidden;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.info-card:hover .card-cover img {
  transform: scale(1.05);
}

.category-tag {
  position: absolute;
  top: 12px;
  left: 12px;
}

.card-body {
  padding: 16px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 45px;
}

.card-summary {
  font-size: 13px;
  color: var(--text-2);
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.author,
.publish-time,
.read-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.author {
  flex: 1;
}

.empty-state {
  padding: 60px 0;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

@media (max-width: 1200px) {
  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
