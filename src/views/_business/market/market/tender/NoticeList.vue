<template>
  <div class="notice-list-container">
    <!-- 公告类型标签 -->
    <div class="type-tabs">
      <n-tabs v-model:value="activeType" type="line" @update:value="handleTypeChange">
        <n-tab-pane name="all" tab="全部公告" />
        <n-tab-pane name="system" tab="系统公告" />
        <n-tab-pane name="policy" tab="政策文件" />
        <n-tab-pane name="guide" tab="操作指南" />
      </n-tabs>
    </div>

    <!-- 公告列表 -->
    <div class="notice-content" v-loading="loading">
      <div class="notice-grid" v-if="noticeList.length > 0">
        <NoticeCard
          v-for="item in noticeList"
          :key="item.id"
          :notice="item"
          @click="handleCardClick"
        />
      </div>

      <!-- 空状态 -->
      <n-empty v-else-if="!loading" description="暂无公告" class="empty-state">
        <template #extra>
          <n-button type="primary" @click="goToHome">返回首页</n-button>
        </template>
      </n-empty>

      <!-- 分页 -->
      <div class="pagination" v-if="totalCount > pageSize">
        <n-pagination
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

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { NTabs, NTabPane, NEmpty, NPagination, NButton } from 'naive-ui';

import NoticeCard from './components/NoticeCard.vue';
import { fetchNoticeList } from '@/service/api/market';
import type { NoticeItem } from '@/service/api/market';

const router = useRouter();

// 当前选中类型
const activeType = ref('all');

// 列表数据
const noticeList = ref<NoticeItem[]>([]);
const loading = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

// 加载列表
const loadList = async (reset = false) => {
  if (reset) {
    pageNo.value = 1;
  }

  loading.value = true;

  try {
    const res = await fetchNoticeList({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      type: activeType.value !== 'all' ? activeType.value : undefined
    });

    if (res) {
      noticeList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    console.error('加载公告列表失败', error);
  } finally {
    loading.value = false;
  }
};

// 类型切换
const handleTypeChange = (type: string) => {
  activeType.value = type;
  loadList(true);
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 卡片点击
const handleCardClick = (notice: NoticeItem) => {
  router.push(`/market/tender/notice/${notice.id}`);
};

// 返回首页
const goToHome = () => {
  router.push('/market/tender');
};

// 初始化
onMounted(() => {
  loadList();
});
</script>

<style scoped>
.notice-list-container {
  padding: 24px;
  min-height: calc(100vh - 120px);
}

.type-tabs {
  background: rgb(var(--container-bg-color));
  padding: 0 24px;
  margin-bottom: 16px;
  border-radius: 12px;
}

.notice-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 400px;
}

.notice-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.empty-state {
  padding: 60px 0;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
