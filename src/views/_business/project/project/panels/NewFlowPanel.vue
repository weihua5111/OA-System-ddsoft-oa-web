<script setup lang="ts">
/**
 * 新建流程面板组件 - NewFlowPanel
 * j前端参考: 旧tr/src/views/flow/ProcessStart.vue
 *
 * 功能说明：
 * 1. 展示流程分类树形结构（左侧）
 * 2. 支持最近/所有/收藏流程切换（Tab）
 * 3. 支持流程搜索
 * 4. 支持流程启动和收藏操作
 *
 * 注意：此组件与 FlowAllListPanel 功能有重叠，FlowAllListPanel 已实现更完善的功能
 * 此组件保留作为快捷入口，提供简化的流程启动功能
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import type { FlowInstance } from '@/types/api/project';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const treeLoading = ref(false);
const searchKeyword = ref('');

// 当前Tab: 1-最近 2-所有 3-收藏
const activeTab = ref('1');

// 流程分类树数据
const procates = ref<TreeOption[]>([]);

// 当前选中的分类
const selectedCateId = ref<string | number | null>(null);

// 统计数据
const stats = ref({
  recent: 0,
  all: 0,
  favorite: 0
});

// 表格数据
const tableData = ref<FlowInstance[]>([]);

// Mock流程定义数据
interface ProcDefinition {
  id: string;
  name: string;
  version: string;
  catename: string;
  deptName: string;
  description: string;
  instNum: number;
  collection: boolean;
  traditionCreateStatus: number;
  traditionCreateValue: string;
  bootCreateStatus: number;
  bootCreateValue: string;
  startFlowAppButton?: string;
  customButton?: Array<{ label: string; type: number; appId: string; url: string; scene: number }>;
}

// Mock数据
const mockProcDefinitions: ProcDefinition[] = [
  {
    id: '1',
    name: '请假申请',
    version: 'v1.0',
    catename: '人事流程',
    deptName: '人力资源部',
    description: '员工请假申请流程，支持年假、病假、事假等',
    instNum: 5,
    collection: true,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '2',
    name: '费用报销',
    version: 'v2.1',
    catename: '财务流程',
    deptName: '财务部',
    description: '日常费用报销流程，支持差旅费、业务招待费等',
    instNum: 12,
    collection: false,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '3',
    name: '用章申请',
    version: 'v1.2',
    catename: '行政流程',
    deptName: '综合管理部',
    description: '公司印章使用申请流程',
    instNum: 3,
    collection: false,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '4',
    name: '采购申请',
    version: 'v1.5',
    catename: '采购流程',
    deptName: '采购部',
    description: '办公用品、设备等采购申请流程',
    instNum: 8,
    collection: true,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '5',
    name: '合同审批',
    version: 'v1.1',
    catename: '法务流程',
    deptName: '法务部',
    description: '合同审批流程，支持采购合同、销售合同等',
    instNum: 2,
    collection: false,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '6',
    name: '员工转正',
    version: 'v1.0',
    catename: '人事流程',
    deptName: '人力资源部',
    description: '新员工转正申请流程',
    instNum: 1,
    collection: false,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  },
  {
    id: '7',
    name: '用车申请',
    version: 'v1.3',
    catename: '行政流程',
    deptName: '综合管理部',
    description: '公司车辆使用申请流程',
    instNum: 0,
    collection: true,
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导发起'
  }
];

// Mock分类树
const mockProcates: TreeOption[] = [
  {
    key: '1',
    label: '人事流程',
    children: [
      { key: '1-1', label: '请假管理' },
      { key: '1-2', label: '员工关怀' }
    ]
  },
  {
    key: '2',
    label: '财务流程',
    children: [
      { key: '2-1', label: '报销管理' },
      { key: '2-2', label: '付款管理' }
    ]
  },
  {
    key: '3',
    label: '行政流程',
    children: [
      { key: '3-1', label: '用章管理' },
      { key: '3-2', label: '物资管理' }
    ]
  },
  {
    key: '4',
    label: '采购流程',
    children: [
      { key: '4-1', label: '采购申请' },
      { key: '4-2', label: '供应商管理' }
    ]
  },
  {
    key: '5',
    label: '法务流程',
    children: [{ key: '5-1', label: '合同管理' }]
  }
];

// 根据Tab和筛选条件过滤数据
const filteredData = computed(() => {
  let result = [...mockProcDefinitions];

  // Tab筛选
  if (activeTab.value === '3') {
    // 收藏
    result = result.filter(item => item.collection);
  }

  // 分类筛选
  if (selectedCateId.value) {
    const cateId = selectedCateId.value as string;
    // 根据分类ID筛选（这里简单处理）
    result = result.filter(
      item => item.catename.includes(cateId) || item.catename.includes(cateId.replace(/-\d+$/, ''))
    );
  }

  // 搜索筛选
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      item =>
        item.name.toLowerCase().includes(keyword) ||
        item.description.toLowerCase().includes(keyword) ||
        item.catename.toLowerCase().includes(keyword)
    );
  }

  return result;
});

// 表格列配置
const columns: DataTableColumns<ProcDefinition> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => index + 1
  },
  {
    title: '流程名称',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => {
      const children: ReturnType<typeof h>[] = [
        h(
          'span',
          {
            style: { color: '#0088fe', cursor: 'pointer', fontWeight: 500 },
            onClick: () => showGuide(row)
          },
          row.name
        )
      ];
      if (row.instNum > 0) {
        children.push(
          h(NBadge, {
            value: row.instNum,
            max: 99,
            type: 'error',
            style: { marginLeft: '8px' }
          })
        );
      }
      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, children);
    }
  },
  {
    title: '版本',
    key: 'version',
    width: 80
  },
  {
    title: '业务分类',
    key: 'catename',
    width: 120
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
    ellipsis: { tooltip: true },
    render: row => row.description || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => {
      const buttons = [];

      if (row.traditionCreateStatus === 1) {
        buttons.push(
          h(
            NButton,
            {
              text: true,
              type: 'primary',
              size: 'small',
              style: { marginRight: '8px' },
              onClick: () => startProcess(row)
            },
            { default: () => row.traditionCreateValue }
          )
        );
      }

      if (row.bootCreateStatus === 1) {
        buttons.push(
          h(
            NButton,
            {
              text: true,
              type: 'info',
              size: 'small',
              style: { marginRight: '8px' },
              onClick: () => showGuide(row)
            },
            { default: () => row.bootCreateValue }
          )
        );
      }

      buttons.push(
        h(
          NButton,
          {
            text: true,
            size: 'small',
            style: { marginRight: '8px' },
            onClick: () => viewProcess(row)
          },
          { default: () => '查看' }
        )
      );

      buttons.push(
        h(
          NButton,
          {
            text: true,
            size: 'small',
            onClick: () => toggleFavorite(row)
          },
          {
            default: () => (row.collection ? '取消收藏' : '收藏')
          }
        )
      );

      return h('div', { style: { display: 'flex', alignItems: 'center' } }, buttons);
    }
  }
];

// Tab配置
const tabOptions = [
  { label: '最近', value: '1', statKey: 'recent' },
  { label: '所有', value: '2', statKey: 'all' },
  { label: '收藏', value: '3', statKey: 'favorite' }
];

// 获取统计数字
function getStatCount(key: string): number {
  return stats.value[key as keyof typeof stats.value] || 0;
}

// Tab切换
function handleTabChange(tab: string) {
  activeTab.value = tab;
  loadTableData();
}

// 分类树选择
function handleTreeSelect(keys: Array<string | number>) {
  selectedCateId.value = keys[0] || null;
  loadTableData();
}

// 搜索
function handleSearch(keyword: string) {
  searchKeyword.value = keyword;
  loadTableData();
}

// 加载分类树
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    // 实际项目中调用API获取分类树
    procates.value = mockProcates;
  } catch (error) {
    console.error('加载分类树失败:', error);
    message.error('加载分类树失败');
  } finally {
    treeLoading.value = false;
  }
}

// 加载表格数据
async function loadTableData() {
  loading.value = true;
  try {
    // 实际项目中调用API获取流程定义列表
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 300));

    // 更新统计数据
    stats.value = {
      recent: mockProcDefinitions.filter(p => p.instNum > 0).length,
      all: mockProcDefinitions.length,
      favorite: mockProcDefinitions.filter(p => p.collection).length
    };
  } catch (error) {
    console.error('加载数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 发起流程
function startProcess(proc: ProcDefinition) {
  message.success(`发起流程: ${proc.name}`);
  // 实际项目中调用API启动流程，然后跳转到流程详情页
  // 示例: window.open(`/flow/task/detail?procId=${proc.id}`, '_blank');
}

// 引导发起
function showGuide(proc: ProcDefinition) {
  message.info(`引导发起: ${proc.name}`);
  // 实际项目中跳转到引导发起页面
  // 示例: window.open(`/flow/processApp?flowId=${proc.id}`, '_blank');
}

// 查看流程
function viewProcess(proc: ProcDefinition) {
  message.info(`查看流程: ${proc.name}`);
  // 实际项目中可以打开流程图弹窗
}

// 切换收藏
function toggleFavorite(proc: ProcDefinition) {
  proc.collection = !proc.collection;
  if (proc.collection) {
    message.success('收藏成功');
  } else {
    message.success('已取消收藏');
  }
}

// 刷新
function handleRefresh() {
  loadCategoryTree();
  loadTableData();
  message.success('刷新成功');
}

// 跳转到流程中心
function gotoFlowCenter() {
  router.push({ name: 'ProcessCenter' });
}

onMounted(() => {
  loadCategoryTree();
  loadTableData();
});
</script>

<template>
  <div class="new-flow-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <NTabs :value="activeTab" type="line" size="medium" @update:value="handleTabChange">
            <NTabPane
              v-for="tab in tabOptions"
              :key="tab.value"
              :name="tab.value"
              :tab="
                () =>
                  h('span', { class: 'tab-label' }, [
                    h('span', { class: 'tab-text' }, tab.label),
                    h(NBadge, {
                      value: getStatCount(tab.statKey),
                      max: 99,
                      type: 'error',
                      style: { marginLeft: '6px' }
                    })
                  ])
              "
            />
          </NTabs>

          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              placeholder="流程名称"
              size="small"
              clearable
              style="width: 180px; margin-right: 8px"
              @keyup.enter="handleSearch(searchKeyword)"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" :size="16" aria-hidden="true" />
              </template>
            </NInput>
            <NButton text type="primary" size="small" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" :size="16" aria-hidden="true" />
              </template>
              刷新
            </NButton>
          </div>
        </div>
      </template>

      <div class="panel-content">
        <!-- 左侧分类树 -->
        <div class="category-tree">
          <div class="tree-header">
            <span>流程分类</span>
          </div>
          <NSpin :show="treeLoading">
            <NTree
              v-if="procates.length > 0"
              :data="procates"
              block-line
              expand-on-click
              :selected-keys="selectedCateId ? [selectedCateId] : []"
              class="category-tree-content"
              @update:selected-keys="handleTreeSelect"
            />
            <NEmpty v-else description="暂无分类" size="small" />
          </NSpin>
        </div>

        <!-- 右侧流程列表 -->
        <div class="flow-list">
          <NSpin :show="loading">
            <NEmpty v-if="filteredData.length === 0" description="暂无流程" />
            <NDataTable
              v-else
              :columns="columns"
              :data="filteredData"
              :pagination="false"
              :bordered="false"
              size="small"
              :row-key="(row: ProcDefinition) => row.id"
              :scroll-x="1200"
              striped
            />
          </NSpin>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.new-flow-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  position: relative;
}

.tab-label {
  display: flex;
  align-items: center;
  padding: 8px 16px;
}

.tab-text {
  margin-right: 4px;
}

.header-actions {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
}

.panel-content {
  display: flex;
  min-height: 400px;
  max-height: 500px;
}

.category-tree {
  width: 200px;
  border-right: 1px solid var(--line-color);
  flex-shrink: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.tree-header {
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}

.category-tree-content {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.flow-list {
  flex: 1;
  padding: 16px;
  overflow-x: auto;
}

:deep(.n-card__header) {
  padding-bottom: 0;
}

:deep(.n-tabs-nav) {
  padding-left: 0;
}

:deep(.n-tabs-tab) {
  padding: 8px 16px;
}

:deep(.n-tree-node) {
  padding: 4px 8px;
}

:deep(.n-tree-node-content) {
  border-radius: 4px;
}

:deep(.n-tree-node-content--selected) {
  background-color: rgb(var(--primary-color) / 0.06);
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
  font-weight: 500;
}

:deep(.n-data-table-td) {
  padding: 10px 12px !important;
}

@media (max-width: 1024px) {
  .panel-content {
    flex-direction: column;
  }

  .category-tree {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--line-color);
    max-height: 150px;
  }

  .flow-list {
    min-height: 300px;
  }
}
</style>
