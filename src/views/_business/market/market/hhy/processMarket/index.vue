<script setup lang="ts">
import { onMounted, ref } from 'vue';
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

const router = useRouter();
const message = useMessage();

const categoryList = [
  { label: '全部', value: 'all' },
  { label: '行政审批', value: 'approval' },
  { label: '人事流程', value: 'hr' },
  { label: '财务审批', value: 'finance' },
  { label: '采购流程', value: 'purchase' },
  { label: '项目流程', value: 'project' }
];

const mockProcesses = [
  { id: 'p1', name: '请假申请流程', icon: '📝', industry: '通用', nodeCount: 5, usageCount: 1256 },
  { id: 'p2', name: '费用报销流程', icon: '💰', industry: '财务', nodeCount: 7, usageCount: 987 },
  { id: 'p3', name: '采购审批流程', icon: '🛒', industry: '采购', nodeCount: 8, usageCount: 654 },
  { id: 'p4', name: '合同签署流程', icon: '📄', industry: '法务', nodeCount: 6, usageCount: 432 },
  { id: 'p5', name: '入职办理流程', icon: '👤', industry: '人事', nodeCount: 9, usageCount: 789 },
  { id: 'p6', name: '项目立项流程', icon: '📋', industry: '项目', nodeCount: 10, usageCount: 543 },
  { id: 'p7', name: '用车申请流程', icon: '🚗', industry: '行政', nodeCount: 4, usageCount: 876 },
  { id: 'p8', name: '会议申请流程', icon: '🏢', industry: '行政', nodeCount: 3, usageCount: 1098 }
];

const searchKeyword = ref('');
const selectedCategory = ref('all');
const pageNo = ref(1);
const pageSize = ref(8);
const totalCount = ref(0);
const processList = ref<any[]>([]);

const loadProcessList = () => {
  let filtered = [...mockProcesses];

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    filtered = filtered.filter(p => p.name.toLowerCase().includes(keyword));
  }

  totalCount.value = filtered.length;
  const start = (pageNo.value - 1) * pageSize.value;
  processList.value = filtered.slice(start, start + pageSize.value);
};

const handleSearch = () => {
  pageNo.value = 1;
  loadProcessList();
};

const handleCategoryChange = (category: string) => {
  selectedCategory.value = category;
  pageNo.value = 1;
  loadProcessList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadProcessList();
};

const goToDetail = (id: string) => {
  router.push(`/market/hhy/processMarket/detail?id=${id}`);
};

const useProcess = (process: any) => {
  message.success(`正在使用流程「${process.name}」创建实例...`);
};

const handleFavorite = (process: any) => {
  message.info('已添加到收藏');
};

onMounted(() => {
  loadProcessList();
});
</script>

<template>
  <div class="process-market-container">
    <!-- 顶部搜索 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput v-model:value="searchKeyword" placeholder="搜索流程名称..." clearable @keyup.enter="handleSearch" />
        <NButton type="primary" @click="handleSearch">
          <!-- 修复：正确闭合图标插槽，避免按钮模板编译失败 -->
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>

      <!-- 流程分类 -->
      <div class="category-tags">
        <NTag
          v-for="cat in categoryList"
          :key="cat.value"
          :type="selectedCategory === cat.value ? 'primary' : 'default'"
          checkable
          @update:checked="handleCategoryChange(cat.value)"
        >
          {{ cat.label }}
        </NTag>
      </div>
    </NCard>

    <!-- 流程模板网格 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="process-grid">
      <NGi v-for="process in processList" :key="process.id">
        <NCard class="process-card" hoverable @click="goToDetail(process.id)">
          <div class="process-icon">{{ process.icon }}</div>
          <div class="process-name">{{ process.name }}</div>
          <div class="process-industry">
            <NTag type="info" size="small">{{ process.industry }}</NTag>
          </div>
          <div class="process-meta">
            <span class="meta-item">
              <!-- 修复：使用已导入的 PascalCase 图标组件，避免模板解析异常 -->
              <NIcon size="14" aria-hidden="true"><NodesIcon /></NIcon>
              {{ process.nodeCount }} 节点
            </span>
            <span class="meta-item">
              <!-- 修复：使用已导入的 PascalCase 图标组件，避免模板解析异常 -->
              <NIcon size="14" aria-hidden="true"><PeopleIcon /></NIcon>
              {{ process.usageCount }} 使用
            </span>
          </div>
          <div class="process-footer">
            <NButton type="primary" size="small" @click.stop="useProcess(process)">立即使用</NButton>
            <NButton size="small" @click.stop="handleFavorite(process)">
              <!-- 修复：正确闭合图标插槽并使用已导入图标组件 -->
              <template #icon>
                <NIcon aria-hidden="true"><HeartIcon /></NIcon>
              </template>
            </NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 空状态 -->
    <NEmpty v-if="processList.length === 0" description="暂无流程模板" class="empty-state" />

    <!-- 分页 -->
    <div v-if="processList.length > 0" class="pagination-wrapper">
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
.process-market-container {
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

.process-grid {
  margin-bottom: 20px;
}

.process-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.process-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.2);
}

.process-icon {
  font-size: 48px;
  text-align: center;
  margin-bottom: 12px;
}

.process-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  text-align: center;
  margin-bottom: 8px;
}

.process-industry {
  text-align: center;
  margin-bottom: 12px;
}

.process-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.process-footer {
  display: flex;
  justify-content: space-between;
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
