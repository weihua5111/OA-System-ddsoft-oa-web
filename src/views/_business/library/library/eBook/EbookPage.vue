<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NSpin } from 'naive-ui';
import type { EbookClass, EbookColumn, EbookItem } from './api/ebook';
import { mockFetchClassList, mockFetchColumnList, mockFetchEbookList } from './api/ebook';
import EbookBody from './EbookBody.vue';

const imgPrefix = '/api';

// 状态
const leftLoading = ref(false);
const contentLoading = ref(false);
const currentColumn = ref<string>('全部');
const defaultKey = ref<string | number | null>(null);

// 数据
const columnList = ref<EbookColumn[]>([]);
const classifyList = ref<EbookClass[]>([]);
const ebookList = ref<EbookItem[]>([]);

// 分页
const pageSize = ref(8);
const pageNo = ref(1);
const totalCount = ref(0);

// 加载栏目列表
const loadColumns = async () => {
  leftLoading.value = true;
  try {
    const res = await mockFetchColumnList();
    columnList.value = [
      { id: 'all', name: '全部', label: '全部' },
      ...res.map(item => ({ ...item, label: item.name }))
    ];
  } catch (error) {
    console.error('加载栏目失败', error);
  } finally {
    setTimeout(() => {
      leftLoading.value = false;
    }, 500);
  }
};

// 加载电子书列表（全部）
const loadAllEbookList = async () => {
  contentLoading.value = true;
  try {
    const res = await mockFetchEbookList({
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    ebookList.value = res.data;
    totalCount.value = res.totalCount;
    classifyList.value = [];
  } catch (error) {
    console.error('加载电子书列表失败', error);
  } finally {
    setTimeout(() => {
      contentLoading.value = false;
    }, 500);
  }
};

// 加载指定栏目的电子书列表
const loadEbookListByColumn = async (columnId: number | string) => {
  contentLoading.value = true;
  try {
    const res = await mockFetchEbookList({
      columnId,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    ebookList.value = res.data;
    totalCount.value = res.totalCount;
  } catch (error) {
    console.error('加载电子书列表失败', error);
  } finally {
    contentLoading.value = false;
  }
};

// 加载指定分类的电子书列表
const loadEbookListByClass = async (classId: number | string) => {
  contentLoading.value = true;
  try {
    const res = await mockFetchEbookList({
      classId,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    ebookList.value = res.data;
    totalCount.value = res.totalCount;
  } catch (error) {
    console.error('加载电子书列表失败', error);
  } finally {
    contentLoading.value = false;
  }
};

// 加载分类列表
const loadClassify = async (columnId: number | string) => {
  try {
    const res = await mockFetchClassList({ columnId });
    classifyList.value = res;
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

// 栏目切换
const handleColumnChange = (column: EbookColumn) => {
  currentColumn.value = column.name;
  pageNo.value = 1;
  defaultKey.value = null;

  if (column.id === 'all' || column.name === '全部') {
    loadAllEbookList();
  } else {
    loadEbookListByColumn(column.id);
    loadClassify(column.id);
  }
};

// 分类切换
const handleClassChange = (classId: number | string) => {
  defaultKey.value = classId;
  pageNo.value = 1;
  loadEbookListByClass(classId);
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  if (currentColumn.value === '全部') {
    loadAllEbookList();
  } else {
    const currentCol = columnList.value.find(c => c.name === currentColumn.value);
    if (currentCol && defaultKey.value) {
      loadEbookListByClass(defaultKey.value);
    } else if (currentCol) {
      loadEbookListByColumn(currentCol.id);
    }
  }
};

// 获取栏目图标
const getColumnIcon = (name: string): string => {
  const iconMap: Record<string, string> = {
    全部: '📚',
    技术文档: '📖',
    开发教程: '💻',
    架构设计: '🏗️',
    运维部署: '🚀',
    精选文档: '⭐',
    技术干货: '🔥',
    品牌内容: '🏷️',
    收藏排行: '🏆'
  };
  return iconMap[name] || '📄';
};

// 初始化
onMounted(() => {
  loadColumns();
  loadAllEbookList();
});
</script>

<template>
  <div class="ebook-page">
    <div class="ebook-layout">
      <!-- 左侧菜单 -->
      <div class="ebook-left">
        <div v-if="leftLoading" class="loading-container">
          <NSpin size="large" />
        </div>
        <div v-else class="left-menu">
          <div class="menu-header">
            <span class="menu-title">栏目</span>
          </div>
          <div class="menu-list">
            <div
              v-for="column in columnList"
              :key="column.id"
              class="menu-item"
              :class="[{ active: currentColumn === column.name }]"
              role="button"
              tabindex="0"
              @click="handleColumnChange(column)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <span class="menu-icon">{{ getColumnIcon(column.name) }}</span>
              <span class="menu-text">{{ column.name }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 中间内容区域 -->
      <div class="ebook-mid">
        <div v-if="contentLoading" class="loading-container">
          <NSpin size="large" />
        </div>
        <EbookBody
          v-else
          :ebook-list="ebookList"
          :classify-list="classifyList"
          :total-count="totalCount"
          :page-no="pageNo"
          :page-size="pageSize"
          :default-key="defaultKey"
          @changePage="handlePageChange"
          @getClassEbookList="handleClassChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.ebook-page {
  width: 100%;
  margin: 10px 0;
}

.ebook-layout {
  width: 100%;
  display: flex;
  gap: 16px;
}

.ebook-left {
  flex-shrink: 0;
  width: 140px;
}

.ebook-mid {
  flex: 1;
  min-width: 0;
}

.loading-container {
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.left-menu {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
}

.menu-header {
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
}

.menu-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.menu-list {
  padding: 8px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: #666;
}

.menu-item:hover {
  background: var(--hover-bg-color);
  color: #1890ff;
}

.menu-item.active {
  background: #e6f4ff;
  color: #1890ff;
  font-weight: 500;
}

.menu-icon {
  font-size: 16px;
}

.menu-text {
  font-size: 14px;
}
</style>
