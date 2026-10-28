<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NButton, NIcon, NSpin, useDialog, useMessage } from 'naive-ui';
import { AddOutline, AppsOutline, FolderOutline } from '@vicons/ionicons5';
// 20261025-chenweihua-Docker 部署实测：这里原先写成 ./EBookBody.vue / ./EBookModal.vue /
// ./AddEBook.vue，与磁盘上的实际文件名（EbookBody.vue / EbookModal.vue / AddEbook.vue）**大小写不一致**。
// Windows 不区分大小写 → 本机 pnpm build 能过；Linux（Docker 多阶段构建、CI 的 node:alpine）
// 区分大小写 → 直接报 "Could not resolve './EBookBody.vue'"，构建中断。
// 组件的本地变量名保持原样（EBookBody 等），只把 import 路径改成与磁盘文件完全一致。
import EBookBody from './EbookBody.vue';
import EBookModal from './EbookModal.vue';
import AddEBook from './AddEbook.vue';
import EBookReader from './EBookReader.vue';
import type { EBook } from './api';
import { fetchEBookColumnList, fetchEBookList } from './api';

const message = useMessage();

const loading = ref(false);
const ebookList = ref<EBook[]>([]);
const classifyList = ref<{ id: string | number; name: string }[]>([]);
const columnList = ref<{ id: string | number; name: string }[]>([]);
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const currentColumn = ref('全部');
const currentColumnId = ref<string | number | null>(null);
const defaultKey = ref<string | number | null>(null);

const showReader = ref(false);
const currentEbookId = ref<string | number | null>(null);

const ebookBodyRef = ref();
const addEbookRef = ref();
const ebookModalRef = ref();

onMounted(() => {
  loadColumnList();
  loadEBookList();
});

const loadColumnList = async () => {
  try {
    const res = await fetchEBookColumnList();
    if (res && res.length > 0) {
      columnList.value = res;
    } else {
      columnList.value = generateMockColumns();
    }
  } catch (error) {
    columnList.value = generateMockColumns();
  }
};

const generateMockColumns = () => {
  return [
    { id: 6, name: '前端开发' },
    { id: 7, name: '后端开发' },
    { id: 8, name: '运维部署' },
    { id: 9, name: '数据科学' }
  ];
};

const loadEBookList = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      ...(currentColumnId.value && { columnId: currentColumnId.value })
    };

    const res = await fetchEBookList(params);
    if (res && res.records) {
      ebookList.value = res.records;
      totalCount.value = res.total || 0;
    } else {
      ebookList.value = generateMockList();
      totalCount.value = 12;
    }
  } catch (error) {
    ebookList.value = generateMockList();
    totalCount.value = 12;
  } finally {
    loading.value = false;
  }
};

const generateMockList = (): EBook[] => {
  const books = [
    { title: 'Vue.js 3 实战教程', subTitle: '从入门到精通', class: '前端电子书', count: 1234 },
    { title: 'Spring Boot 权威指南', subTitle: '微服务架构实战', class: '后端电子书', count: 2345 },
    { title: 'TypeScript 入门与进阶', subTitle: '类型安全的 JavaScript', class: '前端电子书', count: 3456 },
    { title: 'Python 数据分析', subTitle: 'Pandas 与 NumPy 实战', class: '数据电子书', count: 4567 },
    { title: 'React 18 完全指南', subTitle: 'Hooks 与函数式组件', class: '前端电子书', count: 5678 },
    { title: 'Docker 容器化部署', subTitle: '微服务部署最佳实践', class: '运维电子书', count: 6789 },
    { title: 'Kubernetes 进阶实战', subTitle: '集群管理与运维', class: '运维电子书', count: 7890 },
    { title: 'Redis 设计与优化', subTitle: '高性能缓存实战', class: '后端电子书', count: 8901 },
    { title: 'Go 语言编程', subTitle: '简洁并发之道', class: '后端电子书', count: 9012 },
    { title: 'Flutter 移动开发', subTitle: '跨平台实战', class: '前端电子书', count: 1234 },
    { title: '机器学习入门', subTitle: '算法与实践', class: '数据电子书', count: 2345 },
    { title: '算法竞赛入门', subTitle: '竞赛算法详解', class: '数据电子书', count: 3456 }
  ];

  return books.map((book, index) => ({
    id: index + 1,
    title: book.title,
    subTitle: book.subTitle,
    columnName: currentColumn.value,
    className: book.class,
    coverPath: '',
    readCount: book.count,
    favoriteCount: Math.floor(book.count / 10),
    createBy: { name: `作者${index + 1}` }
  }));
};

const handleColumnChange = (name: string, id?: string | number) => {
  currentColumn.value = name;
  currentColumnId.value = id || null;
  pageNo.value = 1;
  classifyList.value = [];
  loadEBookList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadEBookList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handleClassEbookList = async (classId: string | number) => {
  defaultKey.value = classId;
  loading.value = true;
  try {
    const params: any = {
      pageNo: 1,
      pageSize: pageSize.value,
      classId
    };

    const res = await fetchEBookList(params);
    if (res && res.records) {
      ebookList.value = res.records;
      totalCount.value = res.total || 0;
    } else {
      ebookList.value = generateMockList();
      totalCount.value = 8;
    }
  } catch (error) {
    ebookList.value = generateMockList();
    totalCount.value = 8;
  } finally {
    loading.value = false;
  }
};

const handleAddEbook = () => {
  addEbookRef.value?.show();
};

const handleAddEbookSuccess = () => {
  message.success('操作成功');
  loadEBookList();
};

const handlePreview = (ebook: EBook) => {
  ebookModalRef.value?.show(ebook.id);
};

const handleRead = (ebook: EBook) => {
  currentEbookId.value = ebook.id;
  showReader.value = true;
};
</script>

<template>
  <div class="ebook-index">
    <div class="ebook-container">
      <!-- 左侧菜单 -->
      <div class="ebook-sidebar">
        <div class="sidebar-header">
          <h3>电子书库</h3>
        </div>
        <div class="sidebar-menu">
          <div
            class="menu-item"
            :class="[{ active: currentColumn === '全部' }]"
            role="button"
            tabindex="0"
            @click="handleColumnChange('全部')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon size="18" aria-hidden="true">
              <NIcon aria-hidden="true"><AppsOutline /></NIcon>
            </NIcon>
            <span>全部</span>
          </div>
          <div
            v-for="item in columnList"
            :key="item.id"
            class="menu-item"
            :class="[{ active: currentColumn === item.name }]"
            role="button"
            tabindex="0"
            @click="handleColumnChange(item.name, item.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon size="18" aria-hidden="true">
              <NIcon aria-hidden="true"><FolderOutline /></NIcon>
            </NIcon>
            <span>{{ item.name }}</span>
          </div>
        </div>
      </div>

      <!-- 右侧内容 -->
      <div class="ebook-main">
        <div class="main-header">
          <div class="header-title">
            <h2>{{ currentColumn === '全部' ? '全部电子书' : currentColumn }}</h2>
            <span class="count">共 {{ totalCount }} 本</span>
          </div>
          <div class="header-actions">
            <NButton type="primary" @click="handleAddEbook">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </NIcon>
              </template>
              新建电子书
            </NButton>
          </div>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="main-content">
          <div class="loading-wrapper">
            <NSpin size="large" />
            <p>加载中...</p>
          </div>
        </div>

        <!-- 电子书列表 -->
        <template v-else>
          <EBookBody
            ref="ebookBodyRef"
            :ebook-list="ebookList"
            :classify-list="classifyList"
            :total-count="totalCount"
            :page-no="pageNo"
            :page-size="pageSize"
            :default-key="defaultKey"
            @change-page="handlePageChange"
            @get-class-ebook-list="handleClassEbookList"
            @preview="handlePreview"
          />
        </template>
      </div>
    </div>

    <!-- 新增/编辑弹窗 -->
    <AddEBook ref="addEbookRef" @ok="handleAddEbookSuccess" />

    <!-- 电子书详情弹窗 -->
    <EBookModal ref="ebookModalRef" @read="handleRead" />

    <!-- 阅读器 -->
    <EBookReader v-if="showReader" :ebook-id="currentEbookId" @back="showReader = false" />
  </div>
</template>

<style scoped>
.ebook-index {
  min-height: calc(100vh - 120px);
  padding: 20px;
}

.ebook-container {
  display: flex;
  gap: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.ebook-sidebar {
  width: 200px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  height: fit-content;
  position: sticky;
  top: 20px;
}

.sidebar-header {
  padding: 16px 20px;
  border-bottom: 1px solid #f0f0f0;
}

.sidebar-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.sidebar-menu {
  padding: 12px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: #666;
  font-size: 14px;
}

.menu-item:hover {
  background: var(--hover-bg-color);
  color: #1890ff;
}

.menu-item.active {
  background: #e6f4ff;
  color: #1890ff;
  border-left: 3px solid #1890ff;
}

.ebook-main {
  flex: 1;
  min-width: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.main-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.header-title {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.header-title h2 {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.count {
  font-size: 14px;
  color: #999;
}

.loading-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

.loading-wrapper p {
  margin: 16px 0 0;
  color: #999;
}

@media (max-width: 1024px) {
  .ebook-container {
    flex-direction: column;
  }

  .ebook-sidebar {
    width: 100%;
    position: static;
  }

  .sidebar-menu {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .menu-item {
    padding: 8px 16px;
    border-radius: 20px;
    border: 1px solid #f0f0f0;
  }

  .menu-item.active {
    border-left: none;
    background: #e6f4ff;
  }
}
</style>
