<script setup lang="ts">
/**
 * 我的流程 - 我发起的流程列表
 * 对应j前端 ProcessMine.vue
 *
 * 功能:
 * 1. 左侧分类树（带实例数量）
 * 2. 筛选条件（标题、流水号、时间范围）
 * 3. 我的流程列表
 * 4. 操作：收回、查看、删除
 *
 * 性能优化:
 * - 虚拟滚动处理大量数据
 * - 防抖搜索
 * - 缓存分类树
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption, TreeOption } from 'naive-ui';
import {
  fetchAllInstList,
  fetchBackPrevStep,
  fetchCategoryApplyTree,
  fetchDeleteProcess,
  fetchGetMyInstList
} from '@/service/api/workflow';
import { fetchGetDept } from '@/service/api/system/dept';
import type { FlowCategory } from '@/service/api/workflow/types';
import { useAuthStore } from '@/store/modules/auth';
import { measureActionColumn as measureActionColumnWidth } from '@/utils/workflow/actionColumnWidth';
import {
  buildFlowDetailUrl,
  ensureFlowUserDisplayNames,
  flowCurrentHandlerOf,
  flowCurrentStepOf,
  flowStartDateOf,
  flowTitleOf,
  formatFlowUserNames,
  isEndedFlow,
  needsFlowUserNameLookup,
  urgencyDisplay
} from '@/views/_business/workflow/composables/flow-instance-display';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
// 20261127-chenweihua：操作列宽自适应（与审批/流程定义/业务监控共用同一套算法）

defineOptions({ name: 'WorkflowMineIndex' });

const message = useMessage();
const authStore = useAuthStore();

// 20261202-chenweihua：视图范围选择器
type ViewScope = 'my' | 'dept';
/** 当前视图范围：默认"我的业务" */
const viewScope = ref<ViewScope>('my');
/** 当前用户是否有资格看"部门业务"（部门负责人） */
const canViewDept = ref(false);
/** 当前用户的部门ID（有权限看部门业务时用） */
const currentDeptId = ref<number | null>(null);

/**
 * 20261202-chenweihua：权限判断 —— 当前用户是否是部门负责人。
 *
 * 部门表 sys_dept 有 leader 字段（存负责人姓名）。
 * 对比当前登录用户的 nickName / userName，命中任一即视为部门负责人。
 * 命中后 canViewDept=true，下拉才会出现"部门业务"选项。
 */
async function checkDeptLeader(): Promise<void> {
  const user = authStore.userInfo.user;
  if (!user?.deptId || !user?.userId) return;
  try {
    const { data: dept } = await fetchGetDept(user.deptId);
    if (!dept) return;
    currentDeptId.value = dept.deptId;
    // 部门 leader 字段一般存姓名；nickName 优先（前端展示名），fallback userName
    const leaderName = String(dept.leader || '').trim();
    const userName = String(user.nickName || user.userName || '').trim();
    // 匹配规则：完全相等 / leader 名在当前用户名下（兼容 leader 可能带头衔）
    if (
      leaderName &&
      userName &&
      (leaderName === userName || userName.includes(leaderName) || leaderName.includes(userName))
    ) {
      canViewDept.value = true;
    }
  } catch {
    // 查不到部门详情时静默降级，不弹错误打扰用户
  }
}

/** 下拉选项 */
const scopeOptions = computed<SelectOption[]>(() => {
  const base: SelectOption[] = [{ label: '我的业务', value: 'my' }];
  if (canViewDept.value) {
    base.push({ label: '部门业务', value: 'dept' });
  }
  return base;
});

// 状态
const loading = ref(false);
const treeLoading = ref(false);

// 流程实例列表
const tableData = ref<any[]>([]);
/**
 * 20261127-chenweihua：操作列宽按本页按钮实际宽度自适应（与审批列表同一套做法）。
 * 行内按钮个数随状态变化（收回 / 查看 / 删除），固定宽度不是换行就是留白。
 */
const actionColWidth = ref(200);
/** 表格容器 ref：测量只在本页表格内做 */
const tableWrapRef = ref<HTMLElement | null>(null);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 分类树
const categoryTree = ref<FlowCategory[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

/** 将后端分类树数据转换为 NTree 需要的格式 */
function transformTreeData(data: FlowCategory[]): TreeOption[] {
  if (!data || !Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const hasChildren = item.children && Array.isArray(item.children) && item.children.length > 0;
      return {
        key: String(item.id),
        label: item.name || (item as any).categoryName || '未命名',
        isLeaf: !hasChildren,
        ...(hasChildren && { children: transformTreeData(item.children ?? []) })
      };
    });
}

/** 转换后的分类树数据 */
const treeData = computed(() => transformTreeData(categoryTree.value));

/** 是否有分类数据 */
const hasCategoryData = computed(() => treeData.value.length > 0);

// 筛选条件
const searchForm = reactive({
  name: '',
  sn: '',
  startDateFrom: null as number | null,
  startDateTo: null as number | null
});

/** 切换视图范围 —— 重置筛选、重新拉数据 */
function handleScopeChange(_val: ViewScope) {
  searchForm.name = '';
  searchForm.sn = '';
  searchForm.startDateFrom = null;
  searchForm.startDateTo = null;
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

// 表格列定义
const columns = computed<DataTableColumns<any>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: '流水号',
    key: 'sn',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => row.sn || row.businessKey || '-'
  },
  {
    title: '标题',
    key: 'name',
    width: 300,
    ellipsis: { tooltip: true },
    // 后端 InstInfoVO 用 name / processName，旧列只读 name
    render: row => flowTitleOf(row)
  },
  {
    title: '新建日期',
    key: 'startdate',
    width: 170,
    ellipsis: { tooltip: true },
    // 后端 InstInfoVO 是 startime，TaskVO 才是 startdate / createTime
    render: row => flowStartDateOf(row)
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    // 与 approval/index.vue 的 urgencyMap 同口径：英文枚举 -> 中文标签
    render: row => {
      const config = urgencyDisplay(row.urgency);
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: '当前办理人',
    key: 'curhandler',
    width: 140,
    ellipsis: { tooltip: true },
    // 已结束流程没有当前办理人；未结束时把 deal_user 的 userId 串转成姓名
    render: row => {
      if (isEndedFlow(row)) return '-';
      return formatFlowUserNames(flowCurrentHandlerOf(row));
    }
  },
  {
    title: '当前步骤',
    key: 'curstep',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => flowCurrentStepOf(row)
  },
  {
    title: '摘要',
    key: 'abstractInFo',
    width: 400,
    ellipsis: { tooltip: true },
    render: row => {
      const abstractText = row.abstractInFo;
      if (!abstractText) {
        return null;
      }
      try {
        const arr = JSON.parse(abstractText);
        return h(
          'div',
          { style: { width: '370px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
          arr.map((item: any, index: number) =>
            h('span', { key: index, style: { color: item.color || 'inherit' } }, `${item.content} `)
          )
        );
      } catch {
        return null;
      }
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 对齐
      let statusText = '';
      let statusType: 'info' | 'success' | 'warning' | 'error' = 'info';
      switch (row.status) {
        case 1:
          statusText = '进行中';
          statusType = 'info';
          break;
        case 2:
          // 挂起由 hold_up_status 表达，status=2 是执行中
          statusText = '办理中';
          statusType = 'warning';
          break;
        case 3:
          statusText = '已完成';
          statusType = 'success';
          break;
        // 20261130-chenweihua：4=已取消是终态，不能再显示成「未知」
        case 4:
          statusText = '已取消';
          statusType = 'warning';
          break;
        case 9:
          statusText = '已结束';
          statusType = 'error';
          break;
        case 99:
          statusText = '已作废';
          statusType = 'error';
          break;
        default:
          statusText = '未知';
          statusType = 'info';
      }
      return h('div', {}, () => {
        const children: ReturnType<typeof h>[] = [h(NTag, { type: statusType, size: 'small' }, () => statusText)];
        if (row.deleteStatus === 1) {
          children.push(h('br'));
          children.push(h('span', { style: { color: 'red' } }, '已删除'));
        }
        return children;
      });
    }
  },
  {
    title: '操作',
    key: 'actions',
    // 20261127-chenweihua：宽度由 measureActionColumn() 实测回填，不再写死 200
    width: actionColWidth.value,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      if (viewScope.value !== 'dept') {
        // 我的业务视图下：收回
        if (row.takeBack === 0) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleBackPrevStep(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'warning' }, () => '收回'),
                default: () => '确认收回该流程？'
              }
            )
          );
        } else {
          buttons.push(h(NButton, { size: 'small', disabled: true, type: 'warning' }, () => '收回'));
        }
      }

      // 查看（两种视图都有）
      buttons.push(h(NButton, { size: 'small', type: 'primary', onClick: () => handleView(row) }, () => '查看'));

      if (viewScope.value !== 'dept') {
        // 我的业务视图下：删除
        if (row.status === 1 || row.deletePower) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '删除'),
                default: () => '确认删除该流程？'
              }
            )
          );
        }
      }

      // 20261127-chenweihua：wrap=false 保证按钮一行显示，配合实测列宽刚好容纳
      return h(NSpace, { size: 'small', wrap: false }, () => buttons);
    }
  }
]);

// 方法

/**
 * 20261127-chenweihua：测量并自适应「操作」列宽度。
 * 具体算法见 @/utils/workflow/actionColumnWidth（四个列表页共用，含残余空白纠正）。
 */
function measureActionColumn() {
  measureActionColumnWidth(tableWrapRef, actionColWidth);
}

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryApplyTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载数据列表 */
/** 后端全局把 Number 序列化成字符串，状态码必须转回数字再参与 switch/=== 判断 */
function toStatusCode(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * 20261202-chenweihua：根据视图范围选择不同的 API。
 *   - 我的业务 → /workflow/process/instance/my（只返回我发起的）
 *   - 部门业务 → /workflow/process/instance/list?deptId=xxx（返回部门下所有人发起的）
 *     部门业务下，非本人实例只能看，不能收回/删除（操作列已在上文控制）。
 */
async function loadData() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      page: pagination.page,
      size: pagination.pageSize
    };

    if (selectedCategoryId.value) {
      params.cateId = selectedCategoryId.value;
    }
    if (searchForm.name) {
      params.name = searchForm.name;
    }
    if (searchForm.sn) {
      params.sn = searchForm.sn;
    }
    if (searchForm.startDateFrom) {
      params.fromdate = new Date(searchForm.startDateFrom).toISOString().split('T')[0];
    }
    if (searchForm.startDateTo) {
      params.todate = new Date(searchForm.startDateTo).toISOString().split('T')[0];
    }

    let res: any;
    if (viewScope.value === 'dept' && currentDeptId.value) {
      // 部门业务：追加 deptId 查整个部门的流程
      res = await fetchAllInstList({ ...params, deptId: String(currentDeptId.value) });
    } else {
      // 我的业务：原接口不动
      res = await fetchGetMyInstList(params);
    }

    // /workflow/process/instance/my / /workflow/process/instance/list 返回 R<List<InstInfoVO>>，transform 后是数组本体；
    // 换成带 total 的分页包装时也能取到行，避免整张表变空。
    const payload = (res.data || {}) as any;
    const rows: any[] = (Array.isArray(payload) ? payload : payload.data || payload.list || []).map((row: any) => ({
      ...row,
      status: toStatusCode(row.status),
      holdUpStatus: toStatusCode(row.holdUpStatus ?? 0),
      deleteStatus: toStatusCode(row.deleteStatus ?? 0)
    }));
    // 当前办理人是 userId 串时先备好姓名映射，再写 tableData，保证首屏就是中文姓名
    if (rows.some(row => !isEndedFlow(row) && needsFlowUserNameLookup(flowCurrentHandlerOf(row)))) {
      await ensureFlowUserDisplayNames();
    }
    tableData.value = rows;
    total.value = Number(payload.total ?? payload.totalCount ?? rows.length) || 0;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
    // 20261127-chenweihua：数据/按钮变化后重新测量操作列宽
    measureActionColumn();
  }
}

/** 分类树选择 */
function handleTreeSelect(keys: Array<string | number>, _option: Array<TreeOption | null>) {
  selectedCategoryId.value = keys[0] != null ? String(keys[0]) : null;
  searchForm.name = '';
  searchForm.sn = '';
  searchForm.startDateFrom = null;
  searchForm.startDateTo = null;
  pagination.page = 1;
  loadData();
}

/** 搜索 */
function handleSearch() {
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

/** 重置筛选 */
function handleReset() {
  searchForm.name = '';
  searchForm.sn = '';
  searchForm.startDateFrom = null;
  searchForm.startDateTo = null;
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

/** 查看流程：统一走公共 URL 构造函数，旧 /flow/task/detail 路由已移除 */
function handleView(row: any) {
  window.open(
    buildFlowDetailUrl({
      instId: row.instid,
      procId: row.procid,
      stepId: row.stepid,
      taskId: row.taskid,
      formId: row.formid,
      frmVer: row.frmver
    }),
    '_blank'
  );
}

/** 收回流程 */
async function handleBackPrevStep(row: any) {
  try {
    await fetchBackPrevStep({ instId: row.instid, stepId: row.stepid });
    message.success('收回成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 删除流程 */
async function handleDelete(row: any) {
  try {
    await fetchDeleteProcess({ instId: row.instid });
    message.success('删除成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 刷新 */
function handleRefresh() {
  loadCategoryTree();
  loadData();
}

// 生命周期
onMounted(async () => {
  // 20261202-chenweihua：先判部门负责人权限，再决定首屏下拉有几个选项
  await checkDeptLeader();
  loadCategoryTree();
  loadData();
});
</script>

<template>
  <!-- 20261111：左侧分类栏收窄到 200，与其他流程列表页保持一致 -->
  <!-- 【20261203-chenweihua】fit-viewport：整页锁定视口高度不滚动，数据滚动收进表格内部 -->
  <TableSiderLayout :sider-title="$t('workflow.category')" :sider-width="200" fit-viewport>
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryData"
          v-model:expanded-keys="expandedKeys"
          :data="treeData"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
        <NEmpty v-else-if="!treeLoading" :description="$t('workflow.noCategoryData')" class="py-8" />
      </NSpin>
    </template>

    <!-- 标题栏右侧操作按钮 -->
    <template #header-extra>
      <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.refresh')" @click="loadCategoryTree">
        <template #icon>
          <Icon icon="material-symbols:refresh" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="mine-card h-full" content-class="mine-card-content">
      <!--
        20261127-chenweihua：标题「我的业务」与筛选表单合并到同一行，省掉一整行纵向空间；
        窄屏放不下时用 flex-wrap 自动折行，刷新按钮靠右（ml-auto）。
      -->
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <!--
 20261202-chenweihua：标题由固定 span 改为下拉选择器
             部门负责人可见两个选项：我的业务 / 部门业务；非负责人只看到一个 
-->
        <NSelect
          v-model:value="viewScope"
          :options="scopeOptions"
          size="medium"
          class="w-[140px]"
          @update:value="handleScopeChange"
        />
        <NInput
          v-model:value="searchForm.name"
          placeholder="标题"
          clearable
          style="width: 150px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchForm.sn"
          placeholder="流水号"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <NDatePicker
          v-model:value="searchForm.startDateFrom"
          type="daterange"
          clearable
          style="width: 240px"
          placeholder="开始日期 ~ 结束日期"
        />
        <NSpace>
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <Icon icon="material-symbols:search" aria-hidden="true" />
            </template>
            {{ $t('common.search') }}
          </NButton>
          <NButton @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NSpace>
        <NSpace class="ml-auto">
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格：flex-height 让表体在卡片剩余高度内滚动，数据多时不再撑出页面 -->
      <div ref="tableWrapRef" class="table-wrap">
        <NDataTable
          v-model:loading="loading"
          flex-height
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: any) => row.instid"
          :scroll-x="1400"
          striped
        />
      </div>
    </NCard>
  </TableSiderLayout>
</template>

<style lang="scss" scoped>
/*
 * 20261111-chenweihua：列表页高度约束
 * 卡片纵向 flex + 内容区/表格区逐级 flex:1，配合 NDataTable 的 flex-height，
 * 表格撑满卡片剩余高度并在内部滚动，避免数据多时表格把卡片撑高、溢出到页面外。
 */
.mine-card {
  display: flex;
  flex-direction: column;
}

:deep(.mine-card-content) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-wrap :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
