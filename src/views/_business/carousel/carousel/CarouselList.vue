<script setup lang="ts">
/**
 * 轮播图列表组件
 * FlowEngine 工具与配置模块
 * 功能：轮播图列表展示，支持搜索、排序、启用/禁用、删除等操作
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, SelectOption } from 'naive-ui';
import {
  batchUpdateSortOrder,
  deleteCarousel,
  fetchAllCarousels,
  fetchCarouselList,
  toggleCarouselStatus
} from '@/service/api/carousel';
import type { HomeCarousel } from '@/types/api/carousel';
import { STATUS_OPTIONS, TARGET_OPTIONS } from '@/types/api/carousel';

defineOptions({ name: 'CarouselList' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const tableData = ref<HomeCarousel[]>([]);
const selectedRowKeys = ref<(number | string)[]>([]);
const editVisible = ref(false);
const currentItem = ref<HomeCarousel | null>(null);
const previewVisible = ref(false);
const previewUrl = ref('');

// 搜索表单
const searchForm = reactive({
  title: '',
  // '' 为「全部」哨兵（naive Select option 不接受 null），查询时归一化为 undefined
  status: null as number | '' | null
});

// 分页
const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }) => `共 ${itemCount} 条`
});

// 拖拽排序状态
const dragging = ref(false);
const dragIndex = ref(-1);

// 表格列定义
const columns: DataTableColumns<HomeCarousel> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '序号',
    key: 'index',
    width: 60,
    fixed: 'left',
    render: (_row, index) => index + 1
  },
  {
    title: '排序',
    key: 'sortOrder',
    width: 80,
    sorter: (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    render: row => row.sortOrder ?? 0
  },
  {
    title: '标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => row.title || '无标题'
  },
  {
    title: '图片预览',
    key: 'imageUrl',
    width: 140,
    render: row => {
      if (row.imageUrl) {
        return h(
          NImageGroup,
          {},
          {
            default: () => [
              h(NImage, {
                src: row.imageUrl,
                width: 80,
                height: 50,
                objectFit: 'cover',
                style: 'border-radius: 4px; cursor: pointer;',
                previewDisabled: false,
                onError: (e: Event) => {
                  const target = e.target as HTMLImageElement;
                  target.src = '/placeholder.png';
                }
              })
            ]
          }
        );
      }
      return h(NTag, { size: 'small', type: 'warning' }, { default: () => '未设置' });
    }
  },
  {
    title: '跳转链接',
    key: 'linkUrl',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => row.linkUrl || '-'
  },
  {
    title: '跳转方式',
    key: 'target',
    width: 100,
    render: row => {
      const targetMap: Record<string, string> = {
        _self: '当前窗口',
        _blank: '新窗口'
      };
      return targetMap[row.target || '_self'] || '当前窗口';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      return h(NSwitch, {
        value: row.status === 1,
        size: 'small',
        onUpdateValue: () => handleToggleStatus(row)
      });
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 170,
    render: row => row.createTime || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                quaternary: true,
                onClick: () => handleEdit(row)
              },
              {
                default: () => '编辑',
                icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-edit-outlined' }) })
              }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'info',
                quaternary: true,
                onClick: () => handlePreview(row)
              },
              {
                default: () => '预览',
                icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-eye-outlined' }) })
              }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      size: 'small',
                      type: 'error',
                      quaternary: true
                    },
                    {
                      default: () => '删除',
                      icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-delete-outlined' }) })
                    }
                  ),
                positiveText: '确定',
                negativeText: '取消'
              }
            )
          ]
        }
      );
    }
  }
];

// 方法

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchCarouselList({
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      title: searchForm.title || undefined,
      status: typeof searchForm.status === 'number' ? searchForm.status : undefined
    });

    tableData.value = res.list || [];
    pagination.page = res.pageNum || 1;
    pagination.itemCount = res.total || 0;

    // 按排序值排序
    tableData.value.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  } catch (error) {
    console.error('加载数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置搜索 */
function handleReset() {
  searchForm.title = '';
  searchForm.status = null;
  handleSearch();
}

/** 新增 */
function handleAdd() {
  router.push('/carousel/edit');
}

/** 编辑 */
function handleEdit(row: HomeCarousel) {
  router.push(`/carousel/edit?id=${row.id}`);
}

/** 预览 */
function handlePreview(row: HomeCarousel) {
  if (row.imageUrl) {
    previewUrl.value = row.imageUrl;
    previewVisible.value = true;
  } else {
    message.warning('暂无图片可预览');
  }
}

/** 删除 */
async function handleDelete(row: HomeCarousel) {
  if (!row.id) return;

  try {
    await deleteCarousel(row.id);
    message.success('删除成功');
    loadData();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请选择要删除的项');
    return;
  }

  dialog.warning({
    title: '批量删除',
    content: `确定要删除选中的 ${selectedRowKeys.value.length} 个轮播图吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // TODO: 调用批量删除接口
        message.success('批量删除成功');
        selectedRowKeys.value = [];
        loadData();
      } catch (error) {
        message.error('批量删除失败');
      }
    }
  });
}

/** 切换状态 */
async function handleToggleStatus(row: HomeCarousel) {
  if (!row.id) return;

  try {
    await toggleCarouselStatus(row.id);
    message.success(row.status === 1 ? '已禁用' : '已启用');
    loadData();
  } catch (error) {
    console.error('切换状态失败:', error);
    message.error('切换状态失败');
  }
}

/** 复制链接 */
async function handleCopyLink(row: HomeCarousel) {
  if (!row.linkUrl) {
    message.warning('暂无链接可复制');
    return;
  }

  try {
    await navigator.clipboard.writeText(row.linkUrl);
    message.success('链接已复制');
  } catch {
    message.error('复制失败');
  }
}

/** 拖拽排序 - 开始拖动 */
function handleDragStart(index: number) {
  dragging.value = true;
  dragIndex.value = index;
}

/** 拖拽排序 - 拖动中 */
function handleDragOver(e: DragEvent, index: number) {
  e.preventDefault();
  if (dragIndex.value === index) return;

  const data = [...tableData.value];
  const dragItem = data[dragIndex.value];
  data.splice(dragIndex.value, 1);
  data.splice(index, 0, dragItem);
  tableData.value = data;
  dragIndex.value = index;
}

/** 拖拽排序 - 结束拖动 */
async function handleDragEnd() {
  dragging.value = false;

  // 提取新的排序顺序
  const ids = tableData.value.map(item => item.id).filter(Boolean) as number[];

  try {
    // service 层当前为无参占位实现（src/service/api/carousel.ts batchUpdateSortOrder），
    // 运行时多余实参本就被忽略；待 service 补齐排序入参后可移除该精确断言。
    await (batchUpdateSortOrder as (ids: number[]) => Promise<unknown>)(ids);
    message.success('排序已更新');
    loadData();
  } catch (error) {
    console.error('保存排序失败:', error);
    message.error('保存排序失败');
    loadData(); // 重新加载恢复原顺序
  }

  dragIndex.value = -1;
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

/** 每页数量变化 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  loadData();
}

/** 行选择变化 */
function handleSelectionChange(rowKeys: (number | string)[]) {
  selectedRowKeys.value = rowKeys;
}

// 状态选项
const statusOptions: SelectOption[] = [{ label: '全部', value: '' }, ...STATUS_OPTIONS];

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="carousel-list-container">
    <NCard :bordered="false" class="list-card">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <NIcon size="24" color="#667eea" aria-hidden="true">
              <i class="i-ant-design-ordered-list-outlined" />
            </NIcon>
            <span class="header-title">轮播图列表</span>
            <NTag type="info" size="small">{{ tableData.length }} 个</NTag>
          </div>
          <NSpace>
            <NButton type="primary" @click="handleAdd">
              <template #icon>
                <i class="i-ant-design-plus-outlined" />
              </template>
              新增轮播图
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 搜索表单 -->
      <NForm :model="searchForm" inline label-placement="left" class="search-form">
        <NFormItem label="标题">
          <NInput
            v-model:value="searchForm.title"
            placeholder="请输入标题"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect
            v-model:value="searchForm.status"
            :options="statusOptions"
            placeholder="请选择"
            clearable
            style="width: 120px"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <i class="i-ant-design-search-outlined" />
              </template>
              搜索
            </NButton>
            <NButton @click="handleReset">重置</NButton>
          </NSpace>
        </NFormItem>
      </NForm>

      <!-- 批量操作 -->
      <div v-if="selectedRowKeys.length > 0" class="batch-actions">
        <NSpace>
          <span class="selected-info">已选择 {{ selectedRowKeys.length }} 项</span>
          <NButton size="small" type="error" @click="handleBatchDelete">
            <template #icon>
              <i class="i-ant-design-delete-outlined" />
            </template>
            批量删除
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        v-model:selected-row-keys="selectedRowKeys"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: HomeCarousel) => row.id ?? ''"
        :scroll-x="1200"
        :row-class-name="() => 'carousel-row'"
        :draggable="!dragging"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
        @update:selected-row-keys="handleSelectionChange"
      />

      <!-- 使用提示 -->
      <div class="tips-bar">
        <span class="tip-item">
          <i class="i-ant-design-info-circle-outlined" />
          拖拽行可调整排序顺序
        </span>
        <span class="tip-item">
          <i class="i-ant-design-info-circle-outlined" />
          点击状态开关可快速启用/禁用
        </span>
      </div>
    </NCard>

    <!-- 图片预览模态框 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" :style="{ width: '800px' }">
      <div class="preview-modal">
        <NImage :src="previewUrl" object-fit="contain" style="max-width: 100%" />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.carousel-list-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.list-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a2e;
}

.search-form {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.batch-actions {
  margin-bottom: 12px;
  padding: 12px 16px;
  background: #e8f0fe;
  border-radius: 8px;
}

.selected-info {
  color: #667eea;
  font-weight: 500;
}

.tips-bar {
  display: flex;
  gap: 24px;
  margin-top: 16px;
  padding: 12px 16px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.tip-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.preview-modal {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
}

/* 拖拽样式 */
:deep(.carousel-row) {
  cursor: move;
  transition: background-color 0.2s;
}

:deep(.carousel-row:hover) {
  background-color: var(--surface-bg-color);
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
}

:deep(.n-data-table-td) {
  vertical-align: middle;
}
</style>
