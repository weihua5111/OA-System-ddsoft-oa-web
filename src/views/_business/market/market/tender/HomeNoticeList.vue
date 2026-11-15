<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NPagination, NTabPane, NTabs } from 'naive-ui';
import { fetchNoticeList } from '@/service/api/market';
import type { NoticeItem } from '@/service/api/market';
import NoticeCard from './components/NoticeCard.vue';

const router = useRouter();

// 类型列表
const typeList = [
  { id: 'all', name: '全部' },
  { id: 'system', name: '系统公告' },
  { id: 'policy', name: '政策文件' },
  { id: 'guide', name: '操作指南' }
];

// 当前选中类型
const activeType = ref('all');

// 列表数据
const noticeList = ref<NoticeItem[]>([]);
const loading = ref(false);

// 分页
const pageNo = ref(1);
const pageSize = ref(6);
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
};

// 卡片点击
const handleCardClick = (notice: NoticeItem) => {
  router.push(`/market/tender/notice/${notice.id}`);
};

// 初始化
onMounted(() => {
  loadList();
});
</script>

<template>
  <div class="home-notice-list">
    <!-- 公告类型标签 -->
    <div class="notice-tabs">
      <NTabs v-model:value="activeType" type="line" @update:value="handleTypeChange">
        <NTabPane v-for="item in typeList" :key="item.id" :name="item.id" :tab="item.name" />
      </NTabs>
    </div>

    <!-- 公告列表 -->
    <div v-loading="loading" class="notice-content">
      <div v-if="noticeList.length > 0" class="notice-list">
        <NoticeCard v-for="item in noticeList" :key="item.id" :notice="item" @click="handleCardClick" />
      </div>

      <!-- 空状态 -->
      <NEmpty v-else-if="!loading" description="暂无公告" />

      <!-- 分页 -->
      <div v-if="totalCount > pageSize" class="pagination">
        <NPagination
          v-model:page="pageNo"
          :page-count="totalPages"
          :page-slot="5"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-notice-list {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.notice-tabs {
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.notice-content {
  min-height: 300px;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>
