<script setup lang="ts">
/**
 * 指标列表页面
 * @author chenweihua
 * @description 指标列表管理，包含分类树、搜索筛选、预警状态展示等功能
 */
import { ref, reactive, onMounted, h, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard,
  NInput,
  NInputGroup,
  NButton,
  NIcon,
  NSpace,
  NTree,
  NDataTable,
  NPagination,
  NSwitch,
  NTag,
  NText,
  NEmpty,
  NSpin,
  NModal,
  NTabs,
  NTabPane,
  useMessage,
  useDialog
} from 'naive-ui';
import type { TreeOption, DataTableColumns, PaginationProps } from 'naive-ui';
;
import {
  fetchIndicatorList,
  fetchIndicatorOverview,
  toggleIndicatorFollow,
  type IndicatorItem,
  type TreeNode
} from '@/service/api/onlineform/indicator';
import { $t } from '@/locales';

defineOptions({
  name: 'IndicatorList'
});

// ============ 状态定义 ============
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 加载状态
const loading = ref(false);
const treeLoading = ref(false);
const followLoading = ref<number | null>(null);

// Tab 类型
const activeTab = ref('1');

// 树形数据
const treeData = ref<TreeOption[]>([]);
const expandedKeys = ref<string[]>(['0']);
const selectedGroupId = ref<string | null>(null);

// 分类统计
const categoryCount = ref(0);
const followCount = ref(0);

// 列表数据
const tableData = ref<IndicatorItem[]>([]);
const totalCount = ref(0);

// 分页配置
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    fetchData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    fetchData();
  }
});

// 搜索条件
const searchParams = reactive({
  formName: '',
  personResponsibleName: '',
  responsibleDepartmentName: '',
  riskWarning: '',
  warningStatus: null as number | null
});

// 人员选择弹窗
const showUserSelector = ref(false);
const showDeptSelector = ref(false);

// 预警状态颜色
const warningStatusColor = computed(() => (status: number | undefined) => {
  if (status === 2) return '#f5222d'; // 超限 - 红色
  if (status === 1) return '#faad14'; // 预警 - 黄色
  return '#52c41a'; // 正常 - 绿色
});

const warningStatusText = computed(() => (status: number | undefined) => {
  if (status === 2) return '超限';
  if (status === 1) return '预警';
  return '正常';
});

// 表格列定义
const columns: DataTableColumns<IndicatorItem> = [
  {
    title: '#',
    key: 'index',
    width: 60,
    align: 'center',
    render(row, index) {
      return (pagination.page - 1) * (pagination.pageSize as number) + index + 1;
    }
  },
  {
    title: '指标名称',
    key: 'formName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '分类',
    key: 'formGroupName',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.formGroupName || '-';
    }
  },
  {
    title: '负责人',
    key: 'personResponsibleName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '责任部门',
    key: 'responsibleDepartmentName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '预警状态',
    key: 'warningStatus',
    width: 100,
    align: 'center',
    render(row) {
      const color = warningStatusColor.value(row.warningStatus);
      const text = warningStatusText.value(row.warningStatus);
      return h(
        NTag,
        {
          type: row.warningStatus === 2 ? 'error' : row.warningStatus === 1 ? 'warning' : 'success',
          size: 'small',
          round: true
        },
        { default: () => text }
      );
    }
  },
  {
    title: '风险提示',
    key: 'riskWarning',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return row.riskWarning || '-';
    }
  },
  {
    title: '关注',
    key: 'ifFollowWithInterest',
    width: 70,
    align: 'center',
    render(row) {
      return h(
        NButton,
        {
          text: true,
          loading: followLoading.value === row.id,
          onClick: () => handleToggleFollow(row)
        },
        {
          icon: () =>
            h(NIcon, null, {
              default: () =>
                h(row.ifFollowWithInterest ? HeartFilledIcon : HeartIcon, {
                  style: { color: row.ifFollowWithInterest ? '#f5222d' : '' }
                })
            })
        }
      );
    }
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render(row) {
      const buttons = [];

      // 指标开关开启时显示分析按钮
      if (row.startSwitch === 1) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'primary',
              onClick: () => handleAnalysis(row)
            },
            { default: () => '指标分析' }
          )
        );
        buttons.push(h('span', { style: { margin: '0 4px', color: '#e8e8e8' } }, '|'));
      }

      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'info',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        )
      );
      buttons.push(h('span', { style: { margin: '0 4px', color: '#e8e8e8' } }, '|'));
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleConfig(row)
          },
          { default: () => '配置' }
        )
      );
      buttons.push(h('span', { style: { margin: '0 4px', color: '#e8e8e8' } }, '|'));
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handlePermissions(row)
          },
          { default: () => '权限' }
        )
      );

      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
];

// ============ 生命周期 ============
onMounted(() => {
  fetchTreeData();
  fetchData();
});

// ============ 数据获取 ============
async function fetchTreeData() {
  treeLoading.value = true;
  try {
    const res = await fetchIndicatorOverview({ type: 1 });
    if (res?.data) {
      const data = res.data;
      // 转换树形数据
      treeData.value = convertToTreeOptions(data.treeData || []);
      categoryCount.value = data.categoryCount || 0;
      followCount.value = data.followCount || 0;
      if (treeData.value.length > 0 && !expandedKeys.value.includes(treeData.value[0].key as string)) {
        expandedKeys.value.push(treeData.value[0].key as string);
      }
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    treeLoading.value = false;
  }
}

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      formName: searchParams.formName || undefined,
      personResponsible: searchParams.personResponsibleName || undefined,
      formGroupId: selectedGroupId.value || undefined,
      responsibleDepartment: searchParams.responsibleDepartmentName || undefined,
      riskWarning: searchParams.riskWarning || undefined,
      warningStatus: searchParams.warningStatus || undefined,
      type: activeTab.value === '1' ? 1 : 2,
      pageNo: pagination.page as number,
      pageSize: pagination.pageSize as number
    };
    const res = await fetchIndicatorList(params);
    if (res?.data) {
      const data = res.data;
      tableData.value = data.list || [];
      totalCount.value = data.count || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

// 转换树形数据
function convertToTreeOptions(data: TreeNode[]): TreeOption[] {
  return data.map(item => ({
    key: item.value || item.key,
    label: item.title,
    num: item.num,
    children: item.children ? convertToTreeOptions(item.children) : undefined
  }));
}

// ============ 搜索与操作 ============
function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.formName = '';
  searchParams.personResponsibleName = '';
  searchParams.responsibleDepartmentName = '';
  searchParams.riskWarning = '';
  searchParams.warningStatus = null;
  pagination.page = 1;
  fetchData();
}

function handleRefresh() {
  fetchTreeData();
  fetchData();
}

function handleTreeSelect(keys: string[]) {
  selectedGroupId.value = keys[0] || null;
  pagination.page = 1;
  fetchData();
}

function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  fetchData();
}

// ============ 指标操作 ============
function handleCreate() {
  router.push({ name: 'IndicatorCreate' });
}

function handleEdit(row: IndicatorItem) {
  router.push({ name: 'TargetConfig', query: { id: row.id } });
}

function handleConfig(row: IndicatorItem) {
  router.push({ name: 'TargetConfig', query: { id: row.id, mode: 'config' } });
}

function handlePermissions(row: IndicatorItem) {
  router.push({ name: 'IndicatorPermissions', query: { id: row.id } });
}

function handleAnalysis(row: IndicatorItem) {
  router.push({ name: 'ReportDashboard', query: { formId: row.id } });
}

async function handleToggleFollow(row: IndicatorItem) {
  if (!row.id) return;
  followLoading.value = row.id;
  try {
    const res = await toggleIndicatorFollow(row.id);
    if (res?.data !== undefined) {
      row.ifFollowWithInterest = res.data;
      message.success(res.data ? '关注成功' : '取消关注');
    }
  } catch {
    message.error('操作失败');
  } finally {
    followLoading.value = null;
  }
}

function handleDelete(row: IndicatorItem) {
  dialog.warning({
    title: '删除确认',
    content: `确定要删除指标"${row.formName}"吗？删除后将无法恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // TODO: 调用删除接口
      message.success('删除成功');
      fetchData();
    }
  });
}

function handleViewDetail(row: IndicatorItem) {
  router.push({ name: 'IndicatorDetail', query: { id: row.id } });
}

// 选中人员回调
function handleUserSelected(users: { id: string; name: string }[]) {
  if (users.length > 0) {
    searchParams.personResponsibleName = users[0].name;
  } else {
    searchParams.personResponsibleName = '';
  }
  showUserSelector.value = false;
}

// 选中部门回调
function handleDeptSelected(depts: { key: string; title: string }[]) {
  if (depts.length > 0) {
    searchParams.responsibleDepartmentName = depts[0].title;
  } else {
    searchParams.responsibleDepartmentName = '';
  }
  showDeptSelector.value = false;
}
</script>

<template>
  <div class="indicator-list-container">
    <!-- 左侧分类树 -->
    <n-card class="left-panel" :content-style="{ padding: '12px' }">
      <template #header>
        <n-tabs v-model:value="activeTab" type="segment" @update:value="handleTabChange" size="small">
          <n-tab-pane name="1">
            <template #tab>
              指标分类
              <n-badge
                v-if="categoryCount > 0"
                :value="categoryCount"
                :max="99"
                :offset="[10, -5]"
                type="info"
              />
            </template>
          </n-tab-pane>
          <n-tab-pane name="2">
            <template #tab>
              关注
              <n-badge
                v-if="followCount > 0"
                :value="followCount"
                :max="99"
                :offset="[10, -5]"
                type="error"
              />
            </template>
          </n-tab-pane>
        </n-tabs>
      </template>

      <n-spin :show="treeLoading">
        <n-tree
          v-model:expanded-keys="expandedKeys"
          v-model:selected-keys="selectedGroupId"
          :data="treeData"
          :selectable="true"
          block-line
          expand-on-click
          virtual-scroll
          :style="{ maxHeight: 'calc(100vh - 260px)', overflow: 'auto' }"
          @update:selected-keys="handleTreeSelect"
        />
      </n-spin>

      <template #action>
        <n-space justify="center">
          <n-button size="small" @click="handleRefresh">
            <template #icon>
              <n-icon aria-hidden="true"><refresh-icon /></n-icon>
            </template>
            {{ $t('common.refresh') }}
          </n-button>
        </n-space>
      </template>
    </n-card>

    <!-- 右侧列表区域 -->
    <div class="right-panel">
      <!-- 搜索栏 -->
      <n-card class="search-card">
        <n-space vertical :size="12">
          <n-space align="center" justify="space-between">
            <n-space align="center" :size="12" wrap>
              <n-input-group>
                <n-input
                  v-model:value="searchParams.formName"
                  :placeholder="'指标名称'"
                  clearable
                  style="width: 160px"
                  @keyup.enter="handleSearch"
                >
                  <template #prefix>
                    <n-icon aria-hidden="true"><search-icon /></n-icon>
                  </template>
                </n-input>
              </n-input-group>

              <n-input-group>
                <n-input
                  v-model:value="searchParams.personResponsibleName"
                  :placeholder="'负责人'"
                  clearable
                  style="width: 120px"
                  readonly
                  @click="showUserSelector = true"
                />
              </n-input-group>

              <n-input-group>
                <n-input
                  v-model:value="searchParams.responsibleDepartmentName"
                  :placeholder="'责任部门'"
                  clearable
                  style="width: 150px"
                  readonly
                  @click="showDeptSelector = true"
                />
              </n-input-group>

              <n-select
                v-model:value="searchParams.warningStatus"
                :options="[
                  { label: '全部', value: null },
                  { label: '正常', value: 0 },
                  { label: '预警', value: 1 },
                  { label: '超限', value: 2 }
                ]"
                placeholder="预警状态"
                clearable
                style="width: 120px"
              />

              <n-button type="primary" @click="handleSearch">
                {{ $t('common.search') }}
              </n-button>
            </n-space>

            <n-button type="primary" @click="handleCreate">
              <template #icon>
                <n-icon aria-hidden="true"><add-icon /></n-icon>
              </template>
              新建指标
            </n-button>
          </n-space>

          <n-space justify="end">
            <n-button text type="primary" @click="handleReset">
              {{ $t('common.reset') }}
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <!-- 数据表格 -->
      <n-card class="table-card">
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: IndicatorItem) => row.id"
          :scroll-x="1400"
          striped
        />

        <div class="stats-info">
          <n-text depth="3">
            {{ $t('common.total') }}: {{ totalCount }} {{ $t('common.items') }}
          </n-text>
        </div>
      </n-card>
    </div>

    <!-- 人员选择弹窗 (placeholder) -->
    <n-modal
      v-model:show="showUserSelector"
      preset="card"
      title="选择人员"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <div class="modal-content">
        <n-alert type="info" :show-icon="false">
          人员选择组件 - 请在下方集成实际的人员选择器
        </n-alert>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showUserSelector = false">取消</n-button>
          <n-button type="primary" @click="handleUserSelected([])">确定</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 部门选择弹窗 (placeholder) -->
    <n-modal
      v-model:show="showDeptSelector"
      preset="card"
      title="选择部门"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <div class="modal-content">
        <n-alert type="info" :show-icon="false">
          部门选择组件 - 请在下方集成实际的部门选择器
        </n-alert>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showDeptSelector = false">取消</n-button>
          <n-button type="primary" @click="handleDeptSelected([])">确定</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.indicator-list-container {
  display: flex;
  gap: 16px;
  padding: 16px;
  height: calc(100vh - 120px);
  overflow: hidden;
}

.left-panel {
  width: 280px;
  min-width: 280px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
}

.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: auto;
}

.search-card {
  border-radius: 8px;
}

.table-card {
  border-radius: 8px;
  flex: 1;
}

.stats-info {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
  text-align: right;
}

.modal-content {
  min-height: 200px;
}

:deep(.n-tree) {
  font-size: 14px;
}

:deep(.n-tree-node) {
  padding: 4px 0;
}

:deep(.n-tree-node--selected) {
  background-color: var(--primary-color-hover, #18a05820);
}
</style>
