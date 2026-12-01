<script setup lang="ts">
/**
 * 流程监控 - 流程实例监控页面
 * 对应j前端 ProcessMonitor.vue
 *
 * 功能:
 * 1. 左侧分类树（带实例数量）
 * 2. 筛选条件（标题、流水号、时间范围、状态）
 * 3. 实例列表表格
 * 4. 操作：查看、转交、终止、删除、恢复、挂起、加签等
 * 5. 操作日志弹窗
 *
 * 性能优化:
 * - 虚拟滚动处理大量数据
 * - 防抖搜索
 * - 缓存分类树
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDropdown,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption, TreeOption } from 'naive-ui';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FileTextOutlined,
  MoreOutlined,
  PauseCircleOutlined,
  StopOutlined,
  UndoOutlined,
  UserAddOutlined
} from '@vicons/antd';
import {
  // 20261130-chenweihua：取消挂起必须走 activate，原来复用挂起接口会一直失败
  fetchActivateProcess,
  fetchCategoryMonitorTree,
  fetchMonitorInstList,
  fetchStopProcessInst,
  fetchDeleteProcessInst,
  fetchRestoreProcessInst,
  // 20261126-chenweihua：彻底删除改接物理删除接口（fetchDeleteLogicV2 → thorough-delete），
  // 原 fetchDeleteLogic（/logic）仅逻辑删除，监控列表仍返回该行，表现为"删了还有数据"
  fetchDeleteLogicV2,
  fetchGetFlowLogList,
  fetchProcessInstHoldUp,
  fetchAddTempSignUser,
  // 20261126-chenweihua：转交改接监控转交接口（主办+经办整体改派），
  // 原 fetchTransferInstUser 只改单人 assignee 且要求操作人是办理人，管理员监控场景不适用
  fetchMonitorTransfer,
  // 20260718-新增：监控页恢复已终止流程
  fetchRestartProcessInst
} from '@/service/api/workflow';
import type { FlowCategory } from '@/service/api/workflow/types';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { measureActionColumn as measureActionColumnWidth } from '@/utils/workflow/actionColumnWidth';
import {
  ensureFlowUserDisplayNames,
  flowCurrentHandlerOf,
  flowCurrentStepOf,
  flowStartDateOf,
  flowStarterOf,
  flowTitleOf,
  formatFlowUserNames,
  isEndedFlow,
  needsFlowUserNameLookup,
  urgencyDisplay
} from '@/views/_business/workflow/composables/flow-instance-display';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
// 20261127-chenweihua：操作列宽自适应（与审批/我的流程/流程定义共用同一套算法）
import UserSelector from '../components/UserSelector.vue';

/** 流程实例项 */
interface FlowInstanceItem {
  instid?: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  instId?: string;
  taskid?: string;
  sn?: string;
  name?: string;
  startuser?: string;
  startdate?: string;
  urgency?: string;
  curhandler?: string;
  curstep?: string;
  status?: number;
  deleteStatus?: number;
  holdUpStatus?: number;
}

/** 日志项 */
interface LogItem {
  userName?: string;
  content?: string;
  createDate?: string;
}

/** 用户选择项 */
interface SelectUser {
  userId?: string;
  loginName?: string;
  name: string;
}

defineOptions({ name: 'WorkflowMonitorIndex' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const treeLoading = ref(false);

// 流程实例列表
const tableData = ref<FlowInstanceItem[]>([]);
/**
 * 20261127-chenweihua：操作列实测宽度（与审批/我的流程/流程定义同一套做法）。
 * 表格渲染完成后测量本页操作单元格一行按钮的真实宽度并回填，不写死列宽。
 */
const actionColWidth = ref(320);
/** 表格容器 ref：测量只在本页表格内做，避免误测页面上其他表格 */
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
  status: null as string | null,
  dateRange: null as [number, number] | null
});

// 状态选项
const statusOptions = [
  { label: '全部', value: '' },
  { label: '申请', value: '1' },
  { label: '办理中', value: '2' },
  { label: '已结束', value: '3' }
];

// 列表显示值归一化（ID→姓名、枚举→中文、字段兜底）见
// @/views/_business/workflow/composables/flow-instance-display
// 监控页与「我的流程」页共用一份实现与一份用户姓名缓存。

// 操作日志弹窗
const logModalVisible = ref(false);
const logLoading = ref(false);
const logList = ref<LogItem[]>([]);
const logPagination = reactive({
  page: 1,
  pageSize: 20
});
const logTotal = ref(0);
const logSearchForm = reactive({
  userName: '',
  content: '',
  startDate: null as number | null,
  endDate: null as number | null
});

// 临时记录对象
const tempRecObj = ref<FlowInstanceItem | null>(null);

// 用户选择器引用
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 20261126-chenweihua：转交弹窗状态——主办单选、经办多选，确定后整体改派
const transferModalVisible = ref(false);
const transferHost = ref<SelectUser | null>(null);
const transferHandlers = ref<SelectUser[]>([]);
const hostSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const handlerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/**
 * 20261104-chenweihua：写操作「按钮级」在途互斥。
 *
 * 请求层的防重提交已整体删除（它只比对 url + 请求体，参数挂在 query 上的写接口
 * 请求体恒为空，正常连续操作也会被误拦），这里补回真正有意义的那一层：同一个动作上一条
 * 请求还没回来就再点，直接忽略，并把 submitting 绑到对应按钮的 loading 上。
 * 按动作各开一份，避免「终止 A 的同时没法挂起 B」这类误伤；声明放在表格列之前，
 * 列渲染里要用到 submitting 与下面这些受保护的处理器。
 */
const { submitting: transferSubmitting, guard: guardTransfer } = useSubmitGuard();
const { submitting: stopSubmitting, guard: guardStop } = useSubmitGuard();
const { submitting: restartSubmitting, guard: guardRestart } = useSubmitGuard();
const { submitting: restoreSubmitting, guard: guardRestore } = useSubmitGuard();
const { guard: guardDelete } = useSubmitGuard();
const { guard: guardDeleteThorough } = useSubmitGuard();
const { guard: guardSuspend } = useSubmitGuard();
const { guard: guardTempSign } = useSubmitGuard();

/**
 * 确认转交
 * 20261126-chenweihua：改调监控转交接口，把当前步骤待办整体改派为「主办+经办」。
 * 主办必选；经办列表把主办放在首位并去重（后端也会按主办优先再去重一次）。
 */
const confirmTransfer = guardTransfer(async () => {
  if (!tempRecObj.value) return;
  const hostId = transferHost.value?.userId || transferHost.value?.loginName || '';
  if (!hostId) {
    message.error('请选择主办人');
    return;
  }
  const handlerIds = [
    ...new Set([hostId, ...transferHandlers.value.map(u => u.userId || u.loginName || '').filter(Boolean)])
  ];
  try {
    await fetchMonitorTransfer({
      instId: tempRecObj.value.instid,
      stepId: tempRecObj.value.stepid,
      hostUserId: hostId,
      handlerUserIds: handlerIds
    });
    message.success('转交成功');
    transferModalVisible.value = false;
    loadData();
  } catch {
    message.error('转交失败');
  }
});

/** 终止流程 */
const handleStop = guardStop(async (row: FlowInstanceItem) => {
  try {
    await fetchStopProcessInst({ instId: row.instid, stepId: row.stepid });
    // 20261201-chenweihua：先改本地行再对账，避免刷新请求失败时列表仍停在终止前的状态
    row.status = 9;
    row.holdUpStatus = 0;
    message.success('终止成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/** 20260718-新增：恢复已终止流程 */
const handleRestart = guardRestart(async (row: FlowInstanceItem) => {
  try {
    await fetchRestartProcessInst({ instId: row.instid });
    message.success('恢复成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/** 删除流程 */
const handleDelete = guardDelete(async (row: FlowInstanceItem) => {
  try {
    await fetchDeleteProcessInst({ instId: row.instid });
    message.success('删除成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/** 恢复流程 */
const handleRestore = guardRestore(async (row: FlowInstanceItem) => {
  try {
    await fetchRestoreProcessInst({ instId: row.instid });
    message.success('恢复成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/** 彻底删除：确认框确定按钮返回受保护的 Promise，naive-ui 自带 loading，在途重复点击由 guard 忽略 */
const submitDeleteThorough = guardDeleteThorough(async (instId?: string) => {
  try {
    // 20261126-chenweihua：thorough-delete 为物理删除，删后 loadData 列表不再返回该实例；
    // 普通"删除"（fetchDeleteProcessInst）与逻辑删除（/logic）都只标记 deleteStatus，行仍保留
    await fetchDeleteLogicV2({ instId });
    message.success('删除成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/**
 * 20261130-chenweihua：逻辑删除的行仍留在监控列表供管理员恢复，
 * 灰显后才能与正常实例区分，避免「提示删除成功但看起来没变化」。
 */
function monitorRowProps(row: FlowInstanceItem) {
  return row.deleteStatus === 1 ? { style: { color: '#999', backgroundColor: '#f5f5f5' } } : {};
}

/** 挂起/取消挂起 */
const handleSuspend = guardSuspend(async (row: FlowInstanceItem) => {
  // 20261130-chenweihua：instid 在类型上是可选的，两个接口都要求 string，先收窄避免误发空请求
  if (!row.instid) return;
  try {
    // 挂起/取消挂起是两个接口，原先两个方向都调 suspend 导致解冻永远失败
    if (row.holdUpStatus === 1) {
      await fetchActivateProcess(row.instid);
    } else {
      await fetchProcessInstHoldUp({ instId: row.instid, stepId: row.stepid });
    }
    message.success(row.holdUpStatus === 1 ? '取消挂起成功' : '挂起成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/**
 * 确认增加临时经办人
 * 20261126-chenweihua：支持多选批量添加——后端接口是单人添加，这里逐个串行调用，
 * 汇总成功数与失败名单分别提示，避免多选时"一人失败整批看起来都失败"的歧义。
 */
const confirmAddTempSignUser = guardTempSign(async (users: SelectUser[]) => {
  if (!tempRecObj.value || !users || users.length === 0) return;
  const instId = tempRecObj.value.instid || '';
  const stepId = tempRecObj.value.stepid || '';
  let successCount = 0;
  const failedNames: string[] = [];
  for (const u of users) {
    const userId = u.userId || u.loginName || '';
    if (!userId) continue; // 无有效 ID 的条目直接跳过
    try {
      await fetchAddTempSignUser({ instId, stepId, userId });
      successCount += 1;
    } catch {
      // 请求层已自动弹出后端错误信息，这里只汇总失败人员姓名
      failedNames.push(u.name || userId);
    }
  }
  if (successCount > 0) {
    message.success(`成功增加${successCount}名临时经办人`);
    loadData();
  }
  if (failedNames.length > 0) {
    message.error(`以下人员增加失败：${failedNames.join('、')}`);
  }
});

// 表格列定义
/**
 * 20261127-chenweihua：测量并自适应「操作」列宽度。
 * 具体算法见 @/utils/workflow/actionColumnWidth（四个列表页共用，含残余空白纠正）。
 */
function measureActionColumn() {
  measureActionColumnWidth(tableWrapRef, actionColWidth);
}

const columns = computed<DataTableColumns<FlowInstanceItem>>(() => [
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
    ellipsis: { tooltip: true }
  },
  {
    title: '工作名称',
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => flowTitleOf(row)
  },
  {
    title: '发起人',
    key: 'startuser',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => formatFlowUserNames(flowStarterOf(row))
  },
  {
    title: '创建日期',
    key: 'startdate',
    width: 170,
    ellipsis: { tooltip: true },
    render: row => flowStartDateOf(row)
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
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
    // 已完成/已终止/已作废的实例没有「当前办理人」，不再展示残留的步骤办理人
    render: row => {
      if (isEndedFlow(row)) return '-';
      return formatFlowUserNames(flowCurrentHandlerOf(row));
    }
  },
  {
    title: '当前步骤',
    key: 'curstep',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      const children: ReturnType<typeof h>[] = [h('span', {}, flowCurrentStepOf(row))];
      if (row.deleteStatus === 1) {
        children.push(h('br'));
        children.push(h('span', { style: { color: 'red' } }, '已删除'));
      }
      return h('div', {}, children);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 对齐
      let statusText: string;
      let statusType: 'success' | 'warning' | 'error' | 'info' = 'info';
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
        // 20261130-chenweihua：4=已取消是终态，漏掉会把它显示成「进行中」
        case 4:
          statusText = '已取消';
          statusType = 'warning';
          break;
        case 9:
          statusText = '已终止';
          statusType = 'error';
          break;
        case 99:
          statusText = '已作废';
          statusType = 'error';
          break;
        default:
          statusText = '进行中';
          statusType = 'info';
      }
      return h(NTag, { type: statusType, size: 'small' }, () => statusText);
    }
  },
  {
    title: '操作',
    key: 'actions',
    /**
     * 20261127-chenweihua：操作列宽改为按本页按钮实际宽度自适应（不再写死 320）。
     * 行内按钮随状态变化（查看 / 终止 / 更多 等），固定宽度要么把按钮挤换行、
     * 要么右侧留一大片空白。宽度由 measureActionColumn() 实测回填。
     */
    width: actionColWidth.value,
    fixed: 'right',
    render: row => {
      const buttons = [];
      const dropdownOptions: DropdownOption[] = [];

      // 查看
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleView(row)
          },
          () => '查看'
        )
      );

      // 转交
      // 20261126-chenweihua：仅「办理中」实例可转交。后端 fe_wf_inst_info status=2 即办理中
      // （见监控 /restart 接口注释），原 status!==3 会把已终止(9)/已作废(99)也放进来
      if (row.status === 2 && row.deleteStatus !== 1) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              loading: transferSubmitting.value,
              onClick: () => handleTransfer(row)
            },
            () => '转交'
          )
        );
      }

      // 终止（已结束或已终止的实例不允许再终止）
      if (row.status !== 3 && row.status !== 9 && row.deleteStatus !== 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleStop(row)
            },
            {
              trigger: () =>
                h(NButton, { size: 'small', type: 'warning', loading: stopSubmitting.value }, () => '终止'),
              default: () => '确认要终止该业务实例吗？'
            }
          )
        );
      }

      // 20260718-新增：已终止(status=9)实例显示"恢复"按钮，将状态恢复为办理中
      if (row.status === 9 && row.deleteStatus !== 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleRestart(row)
            },
            {
              trigger: () =>
                h(NButton, { size: 'small', type: 'success', loading: restartSubmitting.value }, () => '恢复'),
              default: () => '确认恢复该已终止的流程实例？'
            }
          )
        );
      }

      // 删除/恢复
      if (row.deleteStatus === 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleRestore(row)
            },
            {
              trigger: () =>
                h(NButton, { size: 'small', type: 'success', loading: restoreSubmitting.value }, () => '恢复'),
              default: () => '确认恢复该流程实例？'
            }
          )
        );
      } else {
        dropdownOptions.push({
          label: '删除',
          key: 'delete',
          icon: () => h(NIcon, null, { default: () => h(DeleteOutlined) })
        });
      }

      // 更多操作下拉菜单
      dropdownOptions.push({
        label: '彻底删除',
        key: 'deleteThorough',
        icon: () => h(NIcon, null, { default: () => h(DeleteOutlined) })
      });

      if (row.status !== 3 && row.status !== 9 && row.deleteStatus !== 1) {
        dropdownOptions.push({
          label: row.holdUpStatus === 1 ? '取消挂起' : '挂起',
          key: 'suspend',
          // 20261130-chenweihua：slot 必须返回 VNode，直接返回组件对象会被渲染成 [object Object]
          icon: () => h(NIcon, null, { default: () => h(row.holdUpStatus === 1 ? UndoOutlined : PauseCircleOutlined) })
        });
        dropdownOptions.push({
          label: '增加临时经办人',
          key: 'addTempSign',
          icon: () => h(NIcon, null, { default: () => h(UserAddOutlined) })
        });
      }

      buttons.push(
        h(
          NDropdown,
          {
            trigger: 'click',
            options: dropdownOptions,
            onSelect: (key: string) => handleDropdownAction(key, row)
          },
          {
            default: () =>
              h(
                NButton,
                { size: 'small' },
                {
                  default: () =>
                    h(
                      NSpace,
                      { align: 'center', size: 'small' },
                      {
                        default: () => [h('span', '更多'), h(NIcon, null, { default: () => h(MoreOutlined) })]
                      }
                    )
                }
              )
          }
        )
      );

      // 20261127-chenweihua：wrap=false 保证按钮一行显示，配合实测列宽刚好容纳
      return h(NSpace, { size: 'small', wrap: false }, () => buttons);
    }
  }
]);

// 方法

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryMonitorTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载实例列表 */
async function loadData() {
  loading.value = true;
  try {
    const params: Record<string, unknown> = {
      page: pagination.page,
      size: pagination.pageSize
    };

    if (selectedCategoryId.value) {
      params.categoryId = selectedCategoryId.value;
    }
    if (searchForm.name) {
      params.name = searchForm.name;
    }
    if (searchForm.sn) {
      params.sn = searchForm.sn;
    }
    if (searchForm.status) {
      params.status = searchForm.status;
    }
    if (searchForm.dateRange && searchForm.dateRange.length === 2) {
      params.fromdate = new Date(searchForm.dateRange[0]).toISOString().split('T')[0];
      params.todate = new Date(searchForm.dateRange[1]).toISOString().split('T')[0];
    }

    const res = await fetchMonitorInstList(params);
    // 监控接口同时下发 data/list 与 totalCount/total 两套别名，用宽松取值避免旧类型收窄成 {}
    const payload = (res.data || {}) as Record<string, any>;
    const rows: FlowInstanceItem[] = payload.data || payload.list || [];
    // 仅当确实存在 ID/登录名形态的值时才拉姓名映射；映射就绪后再写 tableData，
    // 保证首屏渲染就能取到姓名。后端若已返回中文姓名，则完全不发这次请求。
    if (
      rows.some(
        row =>
          needsFlowUserNameLookup(flowStarterOf(row)) ||
          (!isEndedFlow(row) && needsFlowUserNameLookup(flowCurrentHandlerOf(row)))
      )
    ) {
      await ensureFlowUserDisplayNames();
    }
    tableData.value = rows;
    total.value = Number(payload.totalCount ?? payload.total ?? 0) || 0;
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
  pagination.page = 1;
  loadData();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置筛选 */
function handleReset() {
  searchForm.name = '';
  searchForm.sn = '';
  searchForm.status = null;
  searchForm.dateRange = null;
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

/** 查看流程 */
function handleView(row: FlowInstanceItem) {
  const url = `/flow/task/detail?flowId=${row.procid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${
    row.frmver
  }&instId=${row.instid}&taskId=${row.taskid}&stepName=${encodeURIComponent(row.curstep || '')}&readOnly=true`;
  window.open(url, '_blank');
}

/** 转交流程：20261126-chenweihua 打开转交弹窗，选主办(单选)+经办(多选)后提交 */
function handleTransfer(row: FlowInstanceItem) {
  tempRecObj.value = row;
  transferHost.value = null;
  transferHandlers.value = [];
  transferModalVisible.value = true;
}

/** 选择转交主办人（单选） */
function pickTransferHost() {
  hostSelectorRef.value?.show((users: SelectUser[]) => {
    transferHost.value = users && users.length > 0 ? users[0] : null;
  });
}

/** 选择转交经办人（多选） */
function pickTransferHandlers() {
  handlerSelectorRef.value?.show((users: SelectUser[]) => {
    transferHandlers.value = users || [];
  });
}

/** 彻底删除 */
function handleDeleteThorough(row: FlowInstanceItem) {
  dialog.warning({
    title: '彻底删除',
    content: '删除后数据将彻底不可恢复，将永久删除。确认是否删除？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => submitDeleteThorough(row.instid)
  });
}

/** 增加临时经办人 */
function handleAddTempSignUser(row: FlowInstanceItem) {
  tempRecObj.value = row;
  // 20261126-chenweihua：选择器默认多选，把整个用户数组交给批量添加逻辑
  userSelectorRef.value?.show((users: SelectUser[]) => {
    if (users && users.length > 0) {
      confirmAddTempSignUser(users);
    }
  });
}

/** 下拉菜单操作 */
function handleDropdownAction(key: string, row: FlowInstanceItem) {
  switch (key) {
    case 'delete':
      handleDelete(row);
      break;
    case 'deleteThorough':
      handleDeleteThorough(row);
      break;
    case 'suspend':
      handleSuspend(row);
      break;
    case 'addTempSign':
      handleAddTempSignUser(row);
      break;
  }
}

/** 显示操作日志弹窗 */
function showOperateLog() {
  logModalVisible.value = true;
  logSearchForm.userName = '';
  logSearchForm.content = '';
  logSearchForm.startDate = null;
  logSearchForm.endDate = null;
  logPagination.page = 1;
  loadLogList();
}

/** 加载操作日志列表 */
async function loadLogList() {
  logLoading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageNo: logPagination.page,
      pageSize: logPagination.pageSize
    };
    if (logSearchForm.userName) {
      params.userName = logSearchForm.userName;
    }
    if (logSearchForm.content) {
      params.content = logSearchForm.content;
    }
    if (logSearchForm.startDate) {
      params.startDate = new Date(logSearchForm.startDate).toISOString().split('T')[0];
    }
    if (logSearchForm.endDate) {
      params.endDate = new Date(logSearchForm.endDate).toISOString().split('T')[0];
    }

    const res = await fetchGetFlowLogList(params);
    const payload = res.data || {};
    logList.value = (payload.data as LogItem[]) || (payload.list as LogItem[]) || [];
    logTotal.value = (payload.totalCount as number) || (payload.total as number) || 0;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    logLoading.value = false;
  }
}

/** 搜索日志 */
function handleLogSearch() {
  logPagination.page = 1;
  loadLogList();
}

/** 重置日志筛选 */
function handleLogReset() {
  logSearchForm.userName = '';
  logSearchForm.content = '';
  logSearchForm.startDate = null;
  logSearchForm.endDate = null;
  logPagination.page = 1;
  loadLogList();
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
      <NButton size="tiny" quaternary @click="loadCategoryTree">
        <template #icon>
          <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="h-full">
      <!-- 20261126-chenweihua：标题、筛选控件与操作按钮合并为同一行展示，flex-wrap 允许窄屏自动换行 -->
      <template #header>
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-base font-medium">{{ $t('workflow.monitor') }}</span>
          <NInput
            v-model:value="searchForm.name"
            placeholder="工作名称"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
          <NInput
            v-model:value="searchForm.sn"
            placeholder="流水号"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="searchForm.status"
            :options="statusOptions"
            placeholder="业务状态"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="searchForm.dateRange"
            type="daterange"
            clearable
            style="width: 240px"
            placeholder="开始日期 ~ 结束日期"
          />
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
              </template>
              {{ $t('common.search') }}
            </NButton>
            <NButton @click="handleReset">
              {{ $t('common.reset') }}
            </NButton>
          </NSpace>
          <!-- 20261126-chenweihua：操作日志/刷新按钮靠右，与标题、筛选同行 -->
          <NSpace class="ml-auto">
            <NButton @click="showOperateLog">
              <template #icon>
                <NIcon aria-hidden="true"><FileTextOutlined /></NIcon>
              </template>
              操作日志
            </NButton>
            <NButton @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
              </template>
              {{ $t('common.refresh') }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 数据表格 -->
      <!-- 20261127-chenweihua：外层 div 只用于给操作列宽测量限定作用域 -->
      <div ref="tableWrapRef">
        <NDataTable
          v-model:loading="loading"
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: FlowInstanceItem) => row.instid"
          :row-props="monitorRowProps"
          :scroll-x="1400"
          striped
        />
      </div>

      <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" class="mt-8" />
    </NCard>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" />

    <!-- 20261126-chenweihua：转交弹窗——主办单选+经办多选，确定后调监控转交接口整体改派 -->
    <NModal v-model:show="transferModalVisible" preset="card" title="转交" :style="{ width: '480px' }">
      <NSpace vertical>
        <NSpace align="center">
          <span>主办人：</span>
          <NTag v-if="transferHost" size="small">{{ transferHost.name }}</NTag>
          <span v-else>未选择</span>
          <NButton size="small" @click="pickTransferHost">选择</NButton>
        </NSpace>
        <NSpace align="center">
          <span>经办人：</span>
          <NTag v-for="u in transferHandlers" :key="u.userId || u.loginName || u.name" size="small">{{ u.name }}</NTag>
          <NButton size="small" @click="pickTransferHandlers">选择</NButton>
        </NSpace>
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="transferModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="transferSubmitting" @click="confirmTransfer">确定</NButton>
        </NSpace>
      </template>
    </NModal>
    <!-- 转交专用选择器：主办单选(:limit=1)、经办多选(默认) -->
    <UserSelector ref="hostSelectorRef" :limit="1" />
    <UserSelector ref="handlerSelectorRef" />

    <!-- 操作日志弹窗 -->
    <NModal v-model:show="logModalVisible" preset="card" title="流程监控操作日志" :style="{ width: '1000px' }">
      <!-- 搜索栏 -->
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <NInput
          v-model:value="logSearchForm.userName"
          placeholder="操作人"
          clearable
          style="width: 120px"
          @keyup.enter="handleLogSearch"
        />
        <NInput
          v-model:value="logSearchForm.content"
          placeholder="操作内容"
          clearable
          style="width: 150px"
          @keyup.enter="handleLogSearch"
        />
        <NDatePicker
          v-model:value="logSearchForm.startDate"
          type="date"
          clearable
          style="width: 140px"
          placeholder="开始日期"
        />
        <NDatePicker
          v-model:value="logSearchForm.endDate"
          type="date"
          clearable
          style="width: 140px"
          placeholder="结束日期"
        />
        <NSpace>
          <NButton type="primary" @click="handleLogSearch">
            <template #icon>
              <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
            </template>
            查询
          </NButton>
          <NButton @click="handleLogReset">重置</NButton>
        </NSpace>
      </div>

      <!-- 日志表格 -->
      <NDataTable
        v-model:loading="logLoading"
        :columns="[
          {
            title: '序号',
            key: 'index',
            width: 60,
            render: (_row, index) => (logPagination.page - 1) * logPagination.pageSize + index + 1
          },
          { title: '操作人', key: 'userName', width: 120 },
          { title: '操作内容', key: 'content', ellipsis: { tooltip: true } },
          { title: '操作时间', key: 'createDate', width: 180 }
        ]"
        :data="logList"
        :pagination="false"
        :scroll-x="900"
      />

      <!-- 分页 -->
      <div class="mt-4 flex justify-end">
        <NPagination
          v-model:page="logPagination.page"
          :page-size="logPagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="logTotal"
          @update:page="loadLogList"
          @update:page-size="
            size => {
              logPagination.pageSize = size;
              loadLogList();
            }
          "
        />
      </div>
    </NModal>
  </TableSiderLayout>
</template>
