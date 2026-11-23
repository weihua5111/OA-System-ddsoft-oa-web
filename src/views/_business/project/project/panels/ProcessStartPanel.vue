<script setup lang="ts">
/**
 * 新建流程面板组件
 * j前端参考: 旧tr/src/views/flow/ProcessStart.vue
 *
 * 功能说明：
 * 1. 流程分类树筛选
 * 2. Tab切换（最近/所有/收藏）
 * 3. 流程搜索
 * 4. 流程列表展示与操作
 */
import { h, onMounted, ref } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NIcon,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import {
  cancelFavoriteProcess,
  favoriteProcess,
  fetchProcessCategoryTree,
  fetchProcessDefinitionList,
  getProcessListNum
} from '@/service/api/processStart';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { ProcessCategory, ProcessDefinition, ProcessListNum } from '@/types/api/processStart';

const message = useMessage();

// 加载状态
const loading = ref(false);
const treeLoading = ref(false);

// Tab状态
const activeTab = ref<'recent' | 'all' | 'favorite'>('recent');
const searchKeyword = ref('');

// 分类树数据
const treeData = ref<TreeOption[]>([]);
const selectedCateKey = ref<string | null>(null);

// 流程列表数据
const tableData = ref<ProcessDefinition[]>([]);

// 统计数据
const countData = ref<ProcessListNum>({
  recent: 0,
  all: 0,
  favorite: 0
});

// 表格列定义
const columns: DataTableColumns<ProcessDefinition> = [
  {
    title: '#',
    key: 'index',
    width: 60,
    render(_, index) {
      return index + 1;
    }
  },
  {
    title: '流程名称',
    key: 'name',
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'process-name' }, row.name);
    }
  },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render(row) {
      return h(NTag, { size: 'small', type: 'info' }, () => `V${row.version}`);
    }
  },
  {
    title: '业务分类',
    key: 'categoryName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '管理部门',
    key: 'deptName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '描述',
    key: 'description',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      const desc = row.description || '-';
      // 流程描述由管理员在后台维护，仍需消毒后再以 innerHTML 渲染
      return h('span', {
        class: 'process-desc',
        innerHTML: sanitizeRichTextHtml(desc.length > 50 ? `${desc.substring(0, 50)}...` : desc)
      });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    render(row) {
      const actions = [];

      // 传统创建按钮
      if (row.traditionCreateStatus === 1) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              text: true,
              onClick: () => handleStartProcess(row)
            },
            () => row.traditionCreateValue || '发起'
          )
        );
      }

      // 引导创建按钮
      if (row.bootCreateStatus === 1) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleGuideProcess(row)
            },
            () => row.bootCreateValue || '引导'
          )
        );
      }

      // 查看按钮
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleViewProcess(row)
          },
          () => '查看'
        )
      );

      // 收藏按钮
      if (row.collection) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'warning',
              onClick: () => handleCancelFavorite(row)
            },
            () => '取消收藏'
          )
        );
      } else {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              onClick: () => handleFavorite(row)
            },
            () => '收藏'
          )
        );
      }

      return h(NSpace, { size: 'small' }, () => actions);
    }
  }
];

/**
 * 加载分类树
 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchProcessCategoryTree();
    if (res?.data) {
      treeData.value = transformTreeData(res.data);
    }
  } catch (error) {
    console.error('加载分类树失败:', error);
    message.error('加载分类树失败');
  } finally {
    treeLoading.value = false;
  }
}

/**
 * 转换树数据格式
 */
function transformTreeData(data: ProcessCategory[]): TreeOption[] {
  return data.map(item => ({
    key: item.id,
    label: item.title,
    children: item.children?.length ? transformTreeData(item.children) : undefined
  }));
}

/**
 * 加载统计数据
 */
async function loadCountData() {
  try {
    const res = await getProcessListNum();
    if (res?.data) {
      countData.value = res.data;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/**
 * 加载流程列表
 */
async function loadProcessList() {
  loading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageSize: 20
    };

    // Tab类型
    if (activeTab.value === 'recent') {
      params.kind = 'recent';
    } else if (activeTab.value === 'all') {
      params.kind = 'query';
    } else if (activeTab.value === 'favorite') {
      params.kind = 'favorite';
    }

    // 分类筛选
    if (selectedCateKey.value) {
      params.cateId = selectedCateKey.value;
    }

    // 搜索关键词
    if (searchKeyword.value) {
      params.name = searchKeyword.value;
    }

    const res = await fetchProcessDefinitionList(params as any);
    if (res?.data) {
      tableData.value = res.data;
    }
  } catch (error) {
    console.error('加载流程列表失败:', error);
    message.error('加载流程列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * Tab切换
 */
function handleTabChange(key: string) {
  activeTab.value = key as 'recent' | 'all' | 'favorite';
  loadProcessList();
}

/**
 * 分类树选择
 */
function handleTreeSelect(keys: string[]) {
  selectedCateKey.value = keys[0] || null;
  loadProcessList();
}

/**
 * 搜索
 */
function handleSearch() {
  loadProcessList();
}

/**
 * 刷新
 */
function handleRefresh() {
  loadProcessList();
  loadCountData();
}

/**
 * 发起流程
 */
function handleStartProcess(row: ProcessDefinition) {
  message.info(`正在发起流程: ${row.name}`);
  // 实际实现需要调用API并跳转到表单页面
  const url = `/flow/task/detail?flowId=${row.id}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${row.frmver}&start=true`;
  window.open(url);
}

/**
 * 引导流程
 */
function handleGuideProcess(row: ProcessDefinition) {
  message.info(`引导流程: ${row.name}`);
  const url = `/flow/processApp?flowId=${row.id}&modelid=${row.modelid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${row.frmver}`;
  window.open(url);
}

/**
 * 查看流程图
 */
function handleViewProcess(row: ProcessDefinition) {
  const url = `/flow/process/image?modelId=${row.id}`;
  window.open(url);
}

/**
 * 收藏流程
 */
async function handleFavorite(row: ProcessDefinition) {
  try {
    await favoriteProcess(row.id);
    message.success('收藏成功');
    loadProcessList();
  } catch (error) {
    message.error('收藏失败');
  }
}

/**
 * 取消收藏
 */
async function handleCancelFavorite(row: ProcessDefinition) {
  try {
    await cancelFavoriteProcess(row.id);
    message.success('取消收藏成功');
    loadProcessList();
  } catch (error) {
    message.error('取消收藏失败');
  }
}

onMounted(() => {
  loadCategoryTree();
  loadCountData();
  loadProcessList();
});
</script>

<template>
  <div class="process-start-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <div class="panel-content">
        <!-- 左侧分类树 -->
        <div class="category-sidebar">
          <div class="sidebar-header">
            <span>流程分类</span>
          </div>
          <NSpin :show="treeLoading">
            <NTree
              v-if="treeData.length"
              :data="treeData"
              block-line
              expand-on-click
              :default-expanded-keys="['root']"
              selectable
              @update:selected-keys="handleTreeSelect"
            />
            <NEmpty v-else description="暂无分类" />
          </NSpin>
        </div>

        <!-- 右侧流程列表 -->
        <div class="process-main">
          <div class="toolbar">
            <NTabs :value="activeTab" type="line" @update:value="handleTabChange">
              <NTabPane name="recent">
                <template #tab>
                  <NBadge :value="countData.recent" :max="99" :show="countData.recent > 0">
                    <span>最近</span>
                  </NBadge>
                </template>
              </NTabPane>
              <NTabPane name="all">
                <template #tab>
                  <NBadge :value="countData.all" :max="99" :show="countData.all > 0">
                    <span>所有</span>
                  </NBadge>
                </template>
              </NTabPane>
              <NTabPane name="favorite">
                <template #tab>
                  <NBadge :value="countData.favorite" :max="99" :show="countData.favorite > 0">
                    <span>收藏</span>
                  </NBadge>
                </template>
              </NTabPane>
            </NTabs>

            <div class="toolbar-actions">
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索流程名称"
                clearable
                style="width: 200px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon :component="SearchOutline" aria-hidden="true" />
                </template>
              </NInput>
              <NButton quaternary circle @click="handleRefresh">
                <template #icon>
                  <NIcon :component="RefreshOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>

          <NSpin :show="loading">
            <div class="table-container">
              <NDataTable
                :columns="columns"
                :data="tableData"
                :loading="loading"
                :pagination="{ pageSize: 10 }"
                :row-key="(row: ProcessDefinition) => row.id"
                size="small"
                striped
              />

              <NEmpty v-if="!loading && tableData.length === 0" description="暂无流程" />
            </div>
          </NSpin>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.process-start-panel {
  width: 100%;
  height: 100%;
}

.panel-content {
  display: flex;
  min-height: 500px;
}

.category-sidebar {
  width: 200px;
  border-right: 1px solid var(--line-color);
  padding: 16px;
  background: var(--hover-bg-color);
}

.sidebar-header {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.process-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  gap: 16px;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-container {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  max-height: 450px;
}

.process-name {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.process-name:hover {
  text-decoration: underline;
}

.process-desc {
  font-size: 12px;
  color: var(--text-2);
}

:deep(.n-tree) {
  font-size: 13px;
}

:deep(.n-tree-node) {
  padding: 6px 0;
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-tab-pane) {
  padding: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
