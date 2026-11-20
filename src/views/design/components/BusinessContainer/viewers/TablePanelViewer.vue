<script setup lang="ts">
import { computed, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const searchText = ref('');
const currentPage = ref(1);
const pageSize = ref(10);

interface TableRow {
  id: number;
  name: string;
  department: string;
  position: string;
  status: string;
  statusType: 'success' | 'warning' | 'info' | 'danger';
  score: number;
}

const tableData = ref<TableRow[]>([
  {
    id: 1001,
    name: '张明',
    department: '技术研发部',
    position: '高级工程师',
    status: '在职',
    statusType: 'success',
    score: 95
  },
  {
    id: 1002,
    name: '李华',
    department: '市场营销部',
    position: '市场经理',
    status: '在职',
    statusType: 'success',
    score: 88
  },
  {
    id: 1003,
    name: '王芳',
    department: '人力资源部',
    position: '招聘专员',
    status: '在职',
    statusType: 'success',
    score: 82
  },
  {
    id: 1004,
    name: '刘强',
    department: '财务部',
    position: '财务主管',
    status: '在职',
    statusType: 'success',
    score: 91
  },
  {
    id: 1005,
    name: '陈静',
    department: '技术研发部',
    position: '产品经理',
    status: '出差',
    statusType: 'warning',
    score: 86
  },
  {
    id: 1006,
    name: '赵伟',
    department: '技术研发部',
    position: '测试工程师',
    status: '在职',
    statusType: 'success',
    score: 78
  },
  {
    id: 1007,
    name: '周敏',
    department: '市场营销部',
    position: '文案策划',
    status: '休假',
    statusType: 'info',
    score: 84
  },
  {
    id: 1008,
    name: '吴涛',
    department: '技术研发部',
    position: '架构师',
    status: '在职',
    statusType: 'success',
    score: 96
  },
  {
    id: 1009,
    name: '孙丽',
    department: '人力资源部',
    position: '培训专员',
    status: '在职',
    statusType: 'success',
    score: 79
  },
  { id: 1010, name: '郑刚', department: '财务部', position: '会计', status: '离职', statusType: 'danger', score: 0 }
]);

const filteredData = computed(() => {
  if (!searchText.value) return tableData.value;
  const keyword = searchText.value.toLowerCase();
  return tableData.value.filter(
    item =>
      item.name.toLowerCase().includes(keyword) ||
      item.department.toLowerCase().includes(keyword) ||
      item.position.toLowerCase().includes(keyword)
  );
});

const total = computed(() => filteredData.value.length);
const totalPages = computed(() => Math.ceil(total.value / pageSize.value));

const getScoreClass = (score: number) => {
  if (score >= 90) return 'excellent';
  if (score >= 80) return 'good';
  if (score >= 70) return 'normal';
  return 'poor';
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="table-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '数据表格' }}</span>
      <div class="header-actions">
        <ElInput v-model="searchText" placeholder="搜索..." prefix-icon="Search" size="small" class="search-input" />
        <ElButton type="primary" size="small">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          导出
        </ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTable
        :data="filteredData"
        stripe
        border
        size="small"
        class="data-table"
        :header-cell-style="{ background: '#f5f7fa', color: '#333', fontWeight: '600' }"
      >
        <ElTableColumn prop="id" label="编号" width="80" align="center" />
        <ElTableColumn prop="name" label="姓名" min-width="100" />
        <ElTableColumn prop="department" label="部门" min-width="120" />
        <ElTableColumn prop="position" label="职位" min-width="100" />
        <ElTableColumn prop="status" label="状态" width="80" align="center">
          <template #default="{ row }">
            <ElTag :type="row.statusType" size="small">{{ row.status }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="score" label="评分" width="80" align="center">
          <template #default="{ row }">
            <span class="score-value" :class="getScoreClass(row.score)">{{ row.score }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="120" align="center">
          <template #default="{ row }">
            <ElButton type="primary" link size="small">查看</ElButton>
            <ElButton type="primary" link size="small">编辑</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

      <div class="table-footer">
        <div class="pagination-info">共 {{ total }} 条记录，第 {{ currentPage }} / {{ totalPages }} 页</div>
        <ElPagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next"
          size="small"
          background
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.table-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-input {
  width: 200px;
}

.panel-content {
  padding: 16px;
}

.data-table {
  overflow: hidden;

  :deep(.el-table__row) {
    &:hover > td {
      background: var(--fill-2, rgb(247, 248, 250)) !important;
    }
  }
}

.score-value {
  font-weight: 600;

  &.excellent {
    color: #52c41a;
  }

  &.good {
    color: #1890ff;
  }

  &.normal {
    color: #fa8c16;
  }

  &.poor {
    color: #999;
  }
}

.table-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
}

.pagination-info {
  font-size: 13px;
  color: #666;
}
</style>
