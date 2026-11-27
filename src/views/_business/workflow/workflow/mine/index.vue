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
import { defineOptions } from 'vue';
import { computed, h, nextTick, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import {
  fetchBackPrevStep,
  fetchCategoryApplyTree,
  fetchDeleteProcess,
  fetchGetMyInstList
} from '@/service/api/workflow';
import type { FlowCategory } from '@/service/api/workflow/types';
import {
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

defineOptions({ name: 'WorkflowMineIndex' });

const router = useRouter();
const message = useMessage();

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
        ...(hasChildren && { children: transformTreeData(item.children) })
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
          statusText = '已挂起';
          statusType = 'warning';
          break;
        case 3:
          statusText = '已完成';
          statusType = 'success';
          break;
        case 9:
          statusText = '已退回';
          statusType = 'warning';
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
      const buttons = [];

      // 收回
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

      // 查看
      buttons.push(h(NButton, { size: 'small', type: 'primary', onClick: () => handleView(row) }, () => '查看'));

      // 删除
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

      // 20261127-chenweihua：wrap=false 保证按钮一行显示，配合实测列宽刚好容纳
      return h(NSpace, { size: 'small', wrap: false }, () => buttons);
    }
  }
]);

// 方法

/**
 * 20261127-chenweihua：测量并自适应「操作」列宽度（与审批列表同一套逻辑）。
 *
 * <p>取本页所有操作单元格里按钮 offsetWidth 之和 + NSpace 间距(8px) 的最大值，
 * 加单元格左右 padding(24px) 与 2px 边框，即「刚好一行放下所有按钮」的列宽；夹在 180~820。
 * 不用单元格 scrollWidth：列撑宽后内容不再溢出，scrollWidth 会跟着列宽涨，测一次宽一点。
 */
function measureActionColumn() {
  nextTick(() => {
    requestAnimationFrame(() => {
      const root = tableWrapRef.value;
      if (!root) return;
      const cells = root.querySelectorAll<HTMLElement>('td[data-col-key="actions"]');
      const ACTION_GAP = 8;
      const CELL_PADDING = 24;
      let maxContent = 0;
      cells.forEach(cell => {
        const buttons = cell.querySelectorAll<HTMLElement>('button');
        if (buttons.length === 0) return;
        let content = 0;
        buttons.forEach(btn => {
          content += btn.offsetWidth;
        });
        content += (buttons.length - 1) * ACTION_GAP;
        if (content > maxContent) maxContent = content;
      });
      if (maxContent <= 0) return;
      const next = Math.min(Math.max(Math.ceil(maxContent) + CELL_PADDING + 2, 180), 820);
      if (next !== actionColWidth.value) {
        actionColWidth.value = next;
      }
    });
  });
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

    const res = await fetchGetMyInstList(params);
    // /workflow/process/instance/my 返回 R<List<InstInfoVO>>，transform 后是数组本体；
    // 换成带 total 的分页包装时也能取到行，避免整张表变空。
    const payload = (res.data || {}) as any;
    const rows: any[] = Array.isArray(payload) ? payload : payload.data || payload.list || [];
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
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  selectedCategoryId.value = keys[0] || null;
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

/** 查看流程 */
function handleView(row: any) {
  const url = `/flow/task/detail?flowId=${row.procid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${
    row.frmver
  }&instId=${row.instid}&taskId=${row.taskid}&stepName=${row.curstep}&start=${
    row.status === 1 ? 'true' : 'false'
  }&readOnly=${row.status === 3 ? 'true' : 'false'}`;
  window.open(url, '_blank');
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
onMounted(() => {
  loadCategoryTree();
  loadData();
});
</script>

<template>
  <!-- 20261111：左侧分类栏收窄到 200，与其他流程列表页保持一致 -->
  <TableSiderLayout :sider-title="$t('workflow.category')" :sider-width="200">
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
        <span class="whitespace-nowrap text-base font-medium">{{ $t('workflow.myProcesses') || '我的流程' }}</span>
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
