<script setup lang="ts">
/**
 * 文档管理标签页
 * 功能：项目文档管理页面，包含文档统计、分类树、文档列表
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NInput, NSpace, NTag, NTree, useMessage } from 'naive-ui';
import {
  AddCircleOutline,
  ArchiveOutline,
  CalendarOutline,
  CloudUploadOutline,
  DocumentTextOutline,
  EyeOutline,
  FileTrayFullOutline,
  FolderOutline,
  SearchOutline,
  ShareSocialOutline,
  SparklesOutline
} from '@vicons/ionicons5';

// Mock数据
import { documentCategoryTree, documentList, documentStats } from '../mock';

const message = useMessage();

/** 搜索关键词 */
const searchKeyword = ref('');

/** 选中的分类节点 */
const selectedCategoryKey = ref<string | null>(null);

/** 统计卡片数据 */
const statCardsData = computed(() => {
  const iconMap: Record<string, any> = {
    全部文档: DocumentTextOutline,
    图纸: FileTrayFullOutline,
    已归档: ArchiveOutline,
    本月新增: AddCircleOutline,
    本月归档: CalendarOutline,
    未共享: ShareSocialOutline
  };
  const colorMap: Record<string, string> = {
    全部文档: '#1890ff',
    图纸: '#722ed1',
    已归档: '#52c41a',
    本月新增: '#faad14',
    本月归档: '#13c2c2',
    未共享: '#f5222d'
  };
  return documentStats.map((item, index) => ({
    key: index,
    label: item.label,
    value: item.value,
    unit: '份',
    icon: iconMap[item.label] || DocumentTextOutline,
    color: colorMap[item.label] || '#1890ff'
  }));
});

/** 树形数据转换 - 添加标签 */
const treeData = computed(() => {
  return documentCategoryTree.map(node => ({
    ...node,
    label: renderTreeNode(node),
    children: node.children?.map(child => ({
      ...child,
      label: renderTreeNode(child, true)
    }))
  }));
});

/**
 * 渲染树节点（带标签）
 */
function renderTreeNode(node: any, isChild = false) {
  return h(
    'div',
    { style: 'display: flex; align-items: center; justify-content: space-between; width: 100%; padding-right: 8px;' },
    [
      h('span', { style: 'font-size: 13px; color: #374151;' }, node.name),
      isChild
        ? h(NTag, { size: 'tiny', type: 'info', style: 'margin-left: 8px;' }, { default: () => '权限隔离' })
        : null
    ]
  );
}

/** 过滤后的文档列表 */
const filteredDocumentList = computed(() => {
  let list = [...documentList];
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      item =>
        item.name.toLowerCase().includes(keyword) ||
        item.category.toLowerCase().includes(keyword) ||
        item.subCategory.toLowerCase().includes(keyword)
    );
  }
  return list;
});

/** 文档列表列定义 */
const documentColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '文档大类',
    key: 'category',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '文档中类',
    key: 'subCategory',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '文档名称',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: any) =>
      h('div', { style: 'display: flex; align-items: center; gap: 6px;' }, [
        h(NIcon, { size: 14, style: 'color: #1890ff; flex-shrink: 0;' }, { default: () => h(DocumentTextOutline) }),
        h('span', { style: 'font-size: 13px; color: #1f2937;' }, row.name)
      ])
  },
  {
    title: '文档描述',
    key: 'description',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: (row: any) => row.description || '—'
  },
  {
    title: '必传',
    key: 'required',
    width: 70,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        {
          size: 'small',
          type: row.required === '是' ? 'error' : 'default',
          round: true
        },
        { default: () => row.required || '否' }
      )
  },
  {
    title: '文档',
    key: 'file',
    width: 200,
    render: (row: any) =>
      h('div', { style: 'display: flex; flex-direction: column; gap: 2px;' }, [
        h('span', { style: 'font-size: 12px; color: #6b7280;' }, `大小：${row.size || '—'}`),
        h('span', { style: 'font-size: 12px; color: #9ca3af;' }, `上传：${row.uploader || '—'}`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        {
          size: 'small',
          type: row.status === '已归档' ? 'success' : 'warning',
          round: true
        },
        { default: () => row.status }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'primary',
                onClick: () => handleView(row)
              },
              {
                icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
                default: () => '查看'
              }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'success',
                onClick: () => handleUpload(row)
              },
              {
                icon: () => h(NIcon, { size: 14 }, { default: () => h(CloudUploadOutline) }),
                default: () => '上传'
              }
            )
          ]
        }
      )
  }
];

/** 查看文档 */
function handleView(row: any) {
  message.info(`查看文档：${row.name}`);
}

/** 上传文档 */
function handleUpload(row: any) {
  message.info(`上传文档：${row.name}`);
}

/** 树节点选中 */
function handleSelect(keys: string[]) {
  selectedCategoryKey.value = keys[0] || null;
}

/** AI文档解析 */
function handleAIAnalysis() {
  message.info('AI文档解析功能启动中...');
}
</script>

<template>
  <div class="document-tab">
    <!-- 顶部AI标签栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="FolderOutline" size="20" style="color: #1890ff" aria-hidden="true" />
        <span>项目文档管理</span>
        <NTag type="info" size="small" class="ai-tag" @click="handleAIAnalysis">
          <template #icon>
            <NIcon :component="SparklesOutline" aria-hidden="true" />
          </template>
          AI文档解析
        </NTag>
      </div>
      <NSpace size="small">
        <NInput v-model:value="searchKeyword" placeholder="搜索文档名称..." size="small" clearable style="width: 200px">
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
      </NSpace>
    </div>

    <!-- 提示文字 -->
    <div class="tip-bar">
      <NIcon :component="DocumentTextOutline" size="14" style="color: #1890ff" aria-hidden="true" />
      <span class="tip-text">提示：文档的归档是指按照项目阶段及目录大类对项目全流程文档进行归档。</span>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in statCardsData" :key="card.key" class="stat-card">
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="stat-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 主体内容：左侧分类树 + 右侧文档列表 -->
    <div class="main-content">
      <!-- 左侧文档分类树 -->
      <NCard class="tree-card" content-style="padding: 8px 0;">
        <template #header>
          <div class="card-header">
            <div class="card-title-wrap">
              <NIcon :component="FolderOutline" size="16" style="color: #1890ff" aria-hidden="true" />
              <span class="card-title">文档分类</span>
            </div>
            <NTag type="info" size="small">自定义知识分类</NTag>
          </div>
        </template>
        <NTree
          :data="treeData"
          :default-expand-all="true"
          selectable
          block-line
          size="small"
          key-field="id"
          label-field="label"
          children-field="children"
          @update:selected-keys="handleSelect"
        />
      </NCard>

      <!-- 右侧文档列表 -->
      <NCard class="list-card" content-style="padding: 0;">
        <template #header>
          <div class="card-header">
            <div class="card-title-wrap">
              <NIcon :component="DocumentTextOutline" size="16" style="color: #1890ff" aria-hidden="true" />
              <span class="card-title">文档列表</span>
            </div>
            <NSpace size="small">
              <NTag type="success" size="small">已归档 2</NTag>
              <NTag type="warning" size="small">待归档 1</NTag>
            </NSpace>
          </div>
        </template>
        <NDataTable
          :columns="documentColumns"
          :data="filteredDocumentList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="{
            pageSize: 10,
            showSizePicker: true,
            pageSizes: [10, 20, 50]
          }"
        />
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.document-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
}

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.ai-tag {
  cursor: pointer;
  margin-left: 4px;
  background: linear-gradient(135deg, #e6f4ff, #f0f5ff);
  border: none;
}

/* 提示栏 */
.tip-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 8px;
  border: 1px solid #91caff;
}

.tip-text {
  font-size: 13px;
  color: #0050b3;
  line-height: 1.5;
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 3px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 11px;
  color: var(--text-3);
}

/* 主体内容 */
.main-content {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 12px;
}

.tree-card {
  border-radius: 8px;
}

.list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

/* 响应式 */
@media (max-width: 1200px) {
  .stat-cards {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .stat-cards {
    grid-template-columns: repeat(2, 1fr);
  }

  .main-content {
    grid-template-columns: 1fr;
  }
}
</style>
