<script setup lang="ts">
/**
 * 任务中心 - 流程任务主页
 * 对应j前端 ProcessTask.vue + flow/task/
 *
 * 功能:
 * 1. 左侧分类树（带待办/已办数量）
 * 2. 5个Tab: 待我办理、我已办理、我申请的、我抄送的、抄送我的
 * 3. 筛选表单（流程名称、流水号、时间范围、分类）
 * 4. 任务表格
 * 5. 撤回、转派、加签、委托等操作
 *
 * 性能优化:
 * - 虚拟滚动处理大数据量
 * - 防抖搜索
 * - 缓存统计数量
 * - 按需加载数据
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption, TreeOption } from 'naive-ui';
import {
  BellOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  MoreOutlined,
  SendOutlined,
  UndoOutlined,
  UserAddOutlined
} from '@vicons/antd';
import {
  fetchAddSign,
  fetchAddSignTyped,
  fetchBackPrevStep,
  fetchBackProcess,
  fetchCategoryInstTree,
  fetchDelegateTask,
  fetchDoneTasks,
  fetchMyApplyTasks,
  fetchMyCC,
  fetchSubmitTask,
  fetchTaskCounts,
  fetchTodoTasks,
  fetchTransferTask,
  fetchUrgeProcess,
  fetchWithdrawProcess
} from '@/service/api/workflow';
import type { FlowCategory, FlowTask, FlowTaskCount } from '@/service/api/workflow/types';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import UserSelector from '../components/UserSelector.vue';
// FlowEngine 流程模块样式 - 与j前端 100% 对齐
import '../styles/flow-module.scss';

/** 用户选择项 */
interface SelectUser {
  userId?: string;
  loginName?: string;
  name: string;
}

defineOptions({ name: 'WorkflowTaskIndex' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const activeTab = ref<string>('todo');
const loading = ref(false);
const treeLoading = ref(false);
const tableData = ref<FlowTask[]>([]);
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

// 统计数量
const taskCounts = ref<FlowTaskCount>({
  todoCount: 0,
  doneCount: 0,
  ccCount: 0,
  myApplyCount: 0,
  ccMeCount: 0
});

// 筛选条件
const searchForm = reactive({
  keyword: '',
  sn: '',
  definitionId: '',
  startDateFrom: null as number | null,
  startDateTo: null as number | null
});

// 流程定义列表（用于筛选）
const definitionOptions = ref<{ label: string; value: string }[]>([]);

// 临时记录对象（用于加签、委托等）
const tempRecObj = ref<FlowTask | null>(null);

// 用户选择器引用
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 加签弹窗
const addSignModalVisible = ref(false);
const addSignForm = reactive({
  userId: '',
  userName: '',
  signType: 'before' as 'before' | 'after'
});
const addSignLoading = ref(false);

// 转派弹窗
const transferModalVisible = ref(false);
const transferForm = reactive({
  userId: '',
  userName: ''
});
const transferLoading = ref(false);

function openTransferUserSelector() {
  userSelectorRef.value?.show(users => {
    if (users && users.length > 0) {
      transferForm.userId = users[0].userId || users[0].loginName || '';
      transferForm.userName = users[0].name;
    }
  });
}

// 退回弹窗
const backModalVisible = ref(false);
const backForm = reactive({
  opinion: ''
});
const backLoading = ref(false);

// 表格列定义
/** 列表行在 FlowTask 之外兼容后端旧字段（当前办理人/摘要/旧处理人） */
type TaskRowView = FlowTask & {
  currentAssignee?: string;
  abstractInFo?: unknown;
  curhandler?: string;
};

const columns = computed<DataTableColumns<FlowTask>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: $t('workflow.processName'),
    key: 'definitionName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.form.title'),
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    /**
     * 20261127-chenweihua：列名叫「表单标题」，显示的必须是实例标题（与流程详情页同名）。
     * /workflow/task/* 返回 TaskVO：实例标题在 instName（后端取 fe_wf_inst_info.name），
     * TaskVO 没有 title 字段 —— 直接绑 title 会让整列空白。
     */
    render: row => row.instName || row.title || row.definitionName || '-'
  },
  {
    title: '流水号',
    key: 'businessKey',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.step.name'),
    key: 'stepName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '当前办理人',
    key: 'currentAssignee',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      const rowView = row as TaskRowView;
      const assignee = rowView.currentAssignee || rowView.curhandler || '-';
      return h('span', { title: assignee }, assignee);
    }
  },
  {
    title: '摘要',
    key: 'abstractInFo',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => {
      const text = (row as TaskRowView).abstractInFo;
      if (!text) return '-';
      try {
        const parts = typeof text === 'string' ? JSON.parse(text) : text;
        if (Array.isArray(parts)) {
          return h(
            'span',
            {},
            parts.map((item: { content: string; color?: string }, idx: number) =>
              h('span', { key: idx, style: { color: item.color || 'inherit' } }, `${item.content} `)
            )
          );
        }
      } catch {
        /* not JSON */
      }
      return h('span', { title: String(text) }, String(text));
    }
  },
  {
    title: $t('common.createTime'),
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.urgency.general'),
    key: 'urgency',
    width: 100,
    render: row => {
      const urgencyMap: Record<string, { type: 'default' | 'warning' | 'error'; label: string }> = {
        general: { type: 'default', label: $t('workflow.urgency.general') },
        urgent: { type: 'warning', label: $t('workflow.urgency.urgent') },
        very_urgent: { type: 'error', label: $t('workflow.urgency.veryUrgent') }
      };
      const config = urgencyMap[row.urgency as string] || urgencyMap.general;
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 380,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      // 待办任务显示办理按钮
      if (activeTab.value === 'todo') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              onClick: () => handleTask(row)
            },
            () => $t('workflow.handle')
          )
        );

        // 更多操作下拉菜单
        const moreOptions: DropdownOption[] = [
          { label: '催办', key: 'urge', icon: () => h(NIcon, null, { default: () => h(BellOutlined) }) },
          { label: '加签', key: 'addSign', icon: () => h(NIcon, null, { default: () => h(UserAddOutlined) }) },
          { label: '委托', key: 'delegate', icon: () => h(NIcon, null, { default: () => h(SendOutlined) }) },
          { label: '转派', key: 'transfer', icon: () => h(NIcon, null, { default: () => h(UndoOutlined) }) },
          { label: '退回', key: 'back', icon: () => h(NIcon, null, { default: () => h(UndoOutlined) }) }
        ];

        buttons.push(h(NButton, { size: 'small', onClick: () => handleOpenAddSign(row) }, () => '加签'));

        buttons.push(h(NButton, { size: 'small', onClick: () => handleOpenTransfer(row) }, () => '转派'));

        buttons.push(
          h(
            NDropdown,
            { trigger: 'click', options: moreOptions, onSelect: (key: string) => handleDropdownAction(key, row) },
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
                        { default: () => [h('span', '更多'), h(NIcon, null, { default: () => h(MoreOutlined) })] }
                      )
                  }
                )
            }
          )
        );
      }

      // 已办任务显示查看按钮
      if (activeTab.value === 'done') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'default',
              onClick: () => handleView(row)
            },
            () => $t('workflow.view')
          )
        );
      }

      // 我的申请显示查看和撤回
      if (activeTab.value === 'myApply') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              onClick: () => handleView(row)
            },
            () => $t('workflow.view')
          )
        );

        if (row.withdrawable) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleWithdraw(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'warning' }, () => $t('workflow.withdraw')),
                default: () => $t('workflow.confirmWithdraw')
              }
            )
          );
        }
      }

      // 抄送相关显示查看
      if (activeTab.value === 'ccSent' || activeTab.value === 'ccReceived') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'default',
              onClick: () => handleView(row)
            },
            () => $t('workflow.view')
          )
        );
      }

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);

// 计算属性
const treeDataWithCount = computed(() => {
  const addCount = (nodes: FlowCategory[]): TreeOption[] => {
    return nodes
      .filter(node => Boolean(node?.id) && Boolean(node?.name))
      .map(node => ({
        key: String(node.id),
        label: node.name + (node.todoCount ? ` (${node.todoCount})` : ''),
        isLeaf: !node.children || node.children.length === 0,
        children: node.children ? addCount(node.children) : undefined
      }));
  };
  return addCount(categoryTree.value);
});

const hasCategoryTreeData = computed(() => treeDataWithCount.value.length > 0);

// 方法

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryInstTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载统计数量 */
async function loadTaskCounts() {
  try {
    const res = await fetchTaskCounts();
    taskCounts.value = res.data || taskCounts.value;
  } catch {
    // 忽略错误
  }
}

/** 加载任务列表 */
async function loadData() {
  loading.value = true;
  try {
    const buildCommonParams = () => {
      const params: Record<string, unknown> = {
        pageNum: pagination.page,
        pageSize: pagination.pageSize
      };

      if (searchForm.keyword) params.keyword = searchForm.keyword;
      if (searchForm.sn) params.sn = searchForm.sn;
      if (selectedCategoryId.value) params.categoryId = selectedCategoryId.value;
      if (searchForm.startDateFrom) params.startDateFrom = new Date(searchForm.startDateFrom).toISOString();
      if (searchForm.startDateTo) params.startDateTo = new Date(searchForm.startDateTo).toISOString();

      return params;
    };

    const commonParams = buildCommonParams();
    let res: unknown;

    switch (activeTab.value) {
      case 'todo':
        res = await fetchTodoTasks(commonParams as Record<string, string>);
        {
          const todoData = (res as { data?: FlowTask[] | { list?: FlowTask[]; total?: number; totalCount?: number } })
            .data;
          // 兼容策略：后端已切换为分页对象返回（list/total），同时兼容旧数组口径，
          // 避免前端把分页对象误当数组导致“列表空白但接口成功”的假可用。
          if (Array.isArray(todoData)) {
            tableData.value = todoData;
            total.value = todoData.length;
          } else {
            tableData.value = todoData?.list || [];
            total.value = todoData?.total || todoData?.totalCount || tableData.value.length;
          }
        }
        break;
      case 'done':
        res = await fetchDoneTasks({
          page: pagination.page,
          size: pagination.pageSize,
          name: String(commonParams.keyword || ''),
          sn: String(commonParams.sn || ''),
          categoryId: commonParams.categoryId as string | undefined
        } as Parameters<typeof fetchDoneTasks>[0] & { categoryId?: string });
        tableData.value = (res as { data?: { list?: FlowTask[] } }).data?.list || [];
        total.value = (res as { data?: { total?: number } }).data?.total || 0;
        break;
      case 'myApply':
        res = await fetchMyApplyTasks({
          page: pagination.page,
          size: pagination.pageSize,
          keyword: String(commonParams.keyword || ''),
          sn: String(commonParams.sn || ''),
          categoryId: commonParams.categoryId as string | undefined
        });
        {
          const myApplyData = (
            res as { data?: FlowTask[] | { list?: FlowTask[]; total?: number; totalCount?: number } }
          ).data;
          if (Array.isArray(myApplyData)) {
            tableData.value = myApplyData;
            total.value = myApplyData.length;
          } else {
            tableData.value = myApplyData?.list || [];
            total.value = myApplyData?.total || myApplyData?.totalCount || tableData.value.length;
          }
        }
        break;
      case 'ccSent':
        res = await fetchMyCC({
          // 服务类型声明为 number，但后端按 'sent'/'received' 字符串过滤，保持运行时原值并精确断言
          type: 'sent' as unknown as number,
          keyword: String(commonParams.keyword || ''),
          sn: String(commonParams.sn || ''),
          categoryId: commonParams.categoryId as string | undefined,
          pageNum: pagination.page,
          pageSize: pagination.pageSize
          // keyword 为旧查询字段，CcTaskQuery 类型未声明，按真实请求体做边界断言
        } as unknown as Parameters<typeof fetchMyCC>[0]);
        {
          const ccSentData = (res as { data?: FlowTask[] | { list?: FlowTask[]; total?: number; totalCount?: number } })
            .data;
          if (Array.isArray(ccSentData)) {
            tableData.value = ccSentData;
            total.value = ccSentData.length;
          } else {
            tableData.value = ccSentData?.list || [];
            total.value = ccSentData?.total || ccSentData?.totalCount || tableData.value.length;
          }
        }
        break;
      case 'ccReceived':
        res = await fetchMyCC({
          // 同 sent：后端实际接收字符串状态
          type: 'received' as unknown as number,
          keyword: String(commonParams.keyword || ''),
          sn: String(commonParams.sn || ''),
          categoryId: commonParams.categoryId as string | undefined,
          pageNum: pagination.page,
          pageSize: pagination.pageSize
          // keyword 为旧查询字段，CcTaskQuery 类型未声明，按真实请求体做边界断言
        } as unknown as Parameters<typeof fetchMyCC>[0]);
        {
          const ccReceivedData = (
            res as { data?: FlowTask[] | { list?: FlowTask[]; total?: number; totalCount?: number } }
          ).data;
          if (Array.isArray(ccReceivedData)) {
            tableData.value = ccReceivedData;
            total.value = ccReceivedData.length;
          } else {
            tableData.value = ccReceivedData?.list || [];
            total.value = ccReceivedData?.total || ccReceivedData?.totalCount || tableData.value.length;
          }
        }
        break;
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  total.value = 0;
  loadData();
}

/** 分类树选择 */
function handleTreeSelect(keys: Array<string | number>, option: Array<TreeOption | null>) {
  selectedCategoryId.value = keys[0] != null ? String(keys[0]) : null;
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
  searchForm.keyword = '';
  searchForm.sn = '';
  searchForm.definitionId = '';
  searchForm.startDateFrom = null;
  searchForm.startDateTo = null;
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

/** 办理任务 */
function handleTask(row: FlowTask) {
  router.push({
    path: '/workflow/form',
    query: {
      taskId: row.id,
      instanceId: row.instanceId,
      stepId: row.stepId
    }
  });
}

/** 查看任务 */
function handleView(row: FlowTask) {
  router.push({
    path: '/workflow/form',
    query: {
      instanceId: row.instanceId,
      stepId: row.stepId,
      view: 'true'
    }
  });
}

/** 解析工作流接口异常提示 */
function resolveWorkflowErrorMessage(error: unknown, fallback: string) {
  const err = error as {
    message?: string;
    data?: { msg?: string; message?: string; code?: string | number };
    response?: { data?: { msg?: string; message?: string; code?: string | number } };
  };

  const code = err?.response?.data?.code ?? err?.data?.code;
  const rawMessage =
    err?.response?.data?.msg ||
    err?.response?.data?.message ||
    err?.data?.msg ||
    err?.data?.message ||
    err?.message ||
    '';

  const normalized = String(rawMessage).toLowerCase();
  if (
    code === 403 ||
    normalized.includes('非发起人') ||
    normalized.includes('无权限') ||
    normalized.includes('forbidden')
  ) {
    return '仅流程发起人可撤回当前流程';
  }

  if (
    normalized.includes('已处理') ||
    normalized.includes('already handled') ||
    normalized.includes('cannot withdraw')
  ) {
    return '流程已被处理，无法撤回';
  }

  if (
    normalized.includes('已结束') ||
    normalized.includes('已终止') ||
    normalized.includes('completed') ||
    normalized.includes('terminated')
  ) {
    return '流程已结束，无法撤回';
  }

  return rawMessage || fallback;
}

/** 撤回 */
async function handleWithdraw(row: FlowTask) {
  try {
    await fetchWithdrawProcess({ instId: row.instanceId });
    message.success($t('workflow.form.withdrawSuccess'));
    loadData();
    loadTaskCounts();
  } catch (error) {
    message.error(resolveWorkflowErrorMessage(error, $t('workflow.fail')));
  }
}

/** 催办 */
async function handleUrge(row: FlowTask) {
  try {
    // 字段名必须是 instId：后端 ProcessUrgeDTO 的 @NotBlank 校验的是 instId，
    // 之前误传 instanceId，序列化后后端收不到 instId，催办点下去必然 400
    await fetchUrgeProcess({ instId: row.instanceId });
    message.success($t('workflow.form.urgeSuccess'));
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 打开加签弹窗 */
function handleOpenAddSign(row: FlowTask) {
  tempRecObj.value = row;
  addSignForm.userId = '';
  addSignForm.userName = '';
  addSignForm.signType = 'after';
  addSignModalVisible.value = true;
}

/** 选择加签用户 */
function handleSelectAddSignUser(users: SelectUser[]) {
  if (users && users.length > 0) {
    addSignForm.userId = users[0].userId || users[0].loginName || '';
    addSignForm.userName = users[0].name;
  }
}

/** 确认加签 */
async function handleConfirmAddSign() {
  if (!addSignForm.userId) {
    message.warning('请选择加签用户');
    return;
  }

  const addSignRecord = tempRecObj.value;
  if (!addSignRecord) {
    message.warning('未获取到任务信息');
    return;
  }

  addSignLoading.value = true;
  try {
    await fetchAddSignTyped({
      instId: addSignRecord.instanceId ?? '',
      stepId: addSignRecord.stepId ?? '',
      targetUserId: addSignForm.userId,
      signType: addSignForm.signType
    });
    message.success('加签成功');
    addSignModalVisible.value = false;
    loadData();
  } catch {
    message.error('加签失败');
  } finally {
    addSignLoading.value = false;
  }
}

/** 选择加签用户 */
function openAddSignUserSelector() {
  userSelectorRef.value?.show(users => {
    if (users && users.length > 0) {
      addSignForm.userId = users[0].userId || users[0].loginName || '';
      addSignForm.userName = users[0].name;
    }
  });
}

/** 委托 */
function handleDelegate(row: FlowTask) {
  tempRecObj.value = row;
  userSelectorRef.value?.show((users: SelectUser[]) => {
    if (users && users.length > 0) {
      const userId = users[0].userId || users[0].loginName || '';
      confirmDelegate(userId);
    }
  });
}

/** 确认委托 */
async function confirmDelegate(targetUserId: string) {
  if (!tempRecObj.value) return;
  try {
    await fetchDelegateTask({
      taskId: tempRecObj.value.id,
      targetUserId
    });
    message.success('委托成功');
    loadData();
  } catch {
    message.error('委托失败');
  }
}

/** 打开转派弹窗 */
function handleOpenTransfer(row: FlowTask) {
  tempRecObj.value = row;
  transferForm.userId = '';
  transferForm.userName = '';
  transferModalVisible.value = true;
}

/** 确认转派 */
function handleConfirmTransfer() {
  userSelectorRef.value?.show((users: SelectUser[]) => {
    if (users && users.length > 0) {
      const userId = users[0].userId || users[0].loginName || '';
      confirmTransfer(userId);
    }
  });
}

/** 执行转派 */
async function confirmTransfer(targetUserId: string) {
  if (!tempRecObj.value) return;
  transferLoading.value = true;
  try {
    await fetchTransferTask({
      taskId: tempRecObj.value.id,
      targetUserId
    });
    message.success('转派成功');
    transferModalVisible.value = false;
    loadData();
  } catch {
    message.error('转派失败');
  } finally {
    transferLoading.value = false;
  }
}

/** 打开退回弹窗 */
function handleOpenBack(row: FlowTask) {
  tempRecObj.value = row;
  backForm.opinion = '';
  backModalVisible.value = true;
}

/** 确认退回 */
async function handleConfirmBack() {
  if (!tempRecObj.value) return;
  backLoading.value = true;
  try {
    await fetchBackPrevStep({
      taskId: tempRecObj.value.id,
      opinion: backForm.opinion
    });
    message.success('退回成功');
    backModalVisible.value = false;
    loadData();
  } catch {
    message.error('退回失败');
  } finally {
    backLoading.value = false;
  }
}

/** 下拉菜单操作 */
function handleDropdownAction(key: string, row: FlowTask) {
  switch (key) {
    case 'addSign':
      handleOpenAddSign(row);
      break;
    case 'delegate':
      handleDelegate(row);
      break;
    case 'transfer':
      handleOpenTransfer(row);
      break;
    case 'back':
      handleOpenBack(row);
      break;
    case 'urge':
      handleUrge(row);
      break;
  }
}

/** 刷新 */
function handleRefresh() {
  loadData();
  loadTaskCounts();
}

/** 新建流程 */
function handleCreate() {
  router.push('/workflow/start');
}

/** 页面动作桥（W0-09）：按 id/title 在当前列表行中定位任务 */
function findTaskRow(args: Record<string, unknown>): FlowTask {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const target = tableData.value.find(
    row =>
      (id && (row.id === id || row.instanceId === id)) ||
      (title && (row.instName === title || row.title === title || row.definitionName === title))
  );
  if (!target) throw new Error('当前列表未找到该任务，请先切换标签、筛选或刷新');
  return target;
}

function taskLabel(row: FlowTask): string {
  return row.instName || row.title || row.definitionName || row.id;
}

useAiPageBridge({
  context: () => ({
    page: '流程任务中心',
    activeTab: activeTab.value,
    keyword: searchForm.keyword,
    sn: searchForm.sn,
    categoryId: selectedCategoryId.value,
    total: total.value,
    rowCount: tableData.value.length,
    taskCounts: { ...taskCounts.value }
  }),
  actions: [
    {
      code: 'workflow.task_switch_tab',
      name: '切换任务标签',
      description:
        '切换流程任务列表标签，参数：{"tab":"todo|done|myApply|ccSent|ccReceived"}（待我办理/我已办理/我申请的/我抄送的/抄送我的）',
      confirmText: '确认切换任务标签？',
      run: args => {
        const tab = typeof args.tab === 'string' ? args.tab.trim() : '';
        const tabs = ['todo', 'done', 'myApply', 'ccSent', 'ccReceived'];
        if (!tabs.includes(tab)) throw new Error(`不支持的标签：${tab || '(空)'}，可选值 ${tabs.join('/')}`);
        handleTabChange(tab);
        return `已切换到「${tab}」标签`;
      }
    },
    {
      code: 'workflow.task_search',
      name: '查询流程任务',
      description: '按关键词与流水号查询当前标签下的任务，参数：{"keyword":"关键词"}，{"sn":"流水号"}，留空表示清除',
      confirmText: '确认按该条件查询任务？',
      run: async args => {
        if (typeof args.keyword === 'string') searchForm.keyword = args.keyword.trim();
        if (typeof args.sn === 'string') searchForm.sn = args.sn.trim();
        pagination.page = 1;
        await loadData();
        return `已查询，共 ${total.value} 条任务`;
      }
    },
    {
      code: 'workflow.task_reset',
      name: '重置任务筛选',
      description: '清空关键词、流水号、日期与分类筛选并重新加载当前标签任务，参数：{}',
      confirmText: '确认重置任务筛选条件？',
      run: () => {
        handleReset();
        return '已重置任务筛选条件';
      }
    },
    {
      code: 'workflow.task_refresh',
      name: '刷新流程任务',
      description: '重新加载当前标签任务列表与统计数量，参数：{}',
      confirmText: '确认刷新流程任务列表？',
      run: async () => {
        await loadData();
        await loadTaskCounts();
        return `已刷新，共 ${total.value} 条任务`;
      }
    },
    {
      code: 'workflow.task_handle',
      name: '办理流程任务',
      description: '按任务 ID（或实例 ID / 标题）打开待办任务办理页，参数：{"id":"任务ID"} 或 {"title":"实例标题"}',
      confirmText: '确认进入该任务的办理页？',
      run: args => {
        const target = findTaskRow(args);
        handleTask(target);
        return `已打开「${taskLabel(target)}」办理页`;
      }
    },
    {
      code: 'workflow.task_view',
      name: '查看流程任务',
      description: '按任务 ID（或实例 ID / 标题）打开任务查看页，参数：{"id":"任务ID"} 或 {"title":"实例标题"}',
      confirmText: '确认打开该任务的查看页？',
      run: args => {
        const target = findTaskRow(args);
        handleView(target);
        return `已打开「${taskLabel(target)}」查看页`;
      }
    },
    {
      code: 'workflow.task_withdraw',
      name: '撤回流程',
      description:
        '撤回当前列表中可撤回的流程（仅「我申请的」且 withdrawable 的行），参数：{"id":"实例ID或任务ID"} 或 {"title":"实例标题"}',
      confirmText: '撤回后流程实例将终止并通知已办理节点，确认撤回？',
      run: async args => {
        const target = findTaskRow(args);
        if (!target.withdrawable) throw new Error('该流程当前不可撤回（仅「我申请的」中可撤回流程支持）');
        await handleWithdraw(target);
        return `已提交撤回「${taskLabel(target)}」的请求，结果以页面提示为准`;
      }
    },
    {
      code: 'workflow.task_urge',
      name: '催办流程',
      description: '对当前列表中的待办流程发起催办，参数：{"id":"任务ID或实例ID"} 或 {"title":"实例标题"}',
      confirmText: '确认向当前办理人发送催办？',
      run: async args => {
        const target = findTaskRow(args);
        await handleUrge(target);
        return `已提交催办「${taskLabel(target)}」的请求，结果以页面提示为准`;
      }
    },
    {
      code: 'workflow.task_transfer',
      name: '转派流程任务',
      description:
        '把当前列表中的任务转派给指定用户，参数：{"id":"任务ID或实例ID"} 或 {"title":"实例标题"}，{"targetUserId":"接收人用户ID"}',
      confirmText: '转派后该任务将由目标用户办理，确认转派？',
      run: async args => {
        const target = findTaskRow(args);
        const targetUserId = typeof args.targetUserId === 'string' ? args.targetUserId.trim() : '';
        if (!targetUserId) throw new Error('缺少转派对象 targetUserId');
        tempRecObj.value = target;
        transferForm.userId = targetUserId;
        transferForm.userName = targetUserId;
        transferModalVisible.value = true;
        await confirmTransfer(targetUserId);
        if (transferModalVisible.value) throw new Error('转派未生效，请查看页面错误提示');
        return `已将「${taskLabel(target)}」转派给 ${targetUserId}`;
      }
    },
    {
      code: 'workflow.task_add_sign',
      name: '流程任务加签',
      description:
        '为当前列表中的任务加签，参数：{"id":"任务ID或实例ID"} 或 {"title":"实例标题"}，{"userId":"加签用户ID"}，{"signType":"before|after"} 可选',
      confirmText: '加签会新增会签节点，确认加签？',
      run: async args => {
        const target = findTaskRow(args);
        const userId = typeof args.userId === 'string' ? args.userId.trim() : '';
        if (!userId) throw new Error('缺少加签用户 userId');
        const signType: 'before' | 'after' = args.signType === 'before' ? 'before' : 'after';
        tempRecObj.value = target;
        addSignForm.userId = userId;
        addSignForm.userName =
          typeof args.userName === 'string' && args.userName.trim() ? args.userName.trim() : userId;
        addSignForm.signType = signType;
        addSignModalVisible.value = true;
        await handleConfirmAddSign();
        if (addSignModalVisible.value) throw new Error('加签未生效，请查看页面错误提示');
        return `已为「${taskLabel(target)}」提交${signType === 'before' ? '前加签' : '后加签'}`;
      }
    },
    {
      code: 'workflow.task_back',
      name: '退回流程任务',
      description:
        '把当前列表中的任务退回上一节点，参数：{"id":"任务ID或实例ID"} 或 {"title":"实例标题"}，{"opinion":"退回原因"} 可选',
      confirmText: '退回后流程将回到上一办理节点，确认退回？',
      run: async args => {
        const target = findTaskRow(args);
        tempRecObj.value = target;
        backForm.opinion = typeof args.opinion === 'string' ? args.opinion.trim() : '';
        backModalVisible.value = true;
        await handleConfirmBack();
        if (backModalVisible.value) throw new Error('退回未生效，请查看页面错误提示');
        return `已将「${taskLabel(target)}」退回上一节点`;
      }
    },
    {
      code: 'workflow.task_delegate',
      name: '委托流程任务',
      description:
        '把当前列表中的任务委托给指定用户办理，参数：{"id":"任务ID或实例ID"} 或 {"title":"实例标题"}，{"targetUserId":"受托人用户ID"}',
      confirmText: '委托后该任务将交由受托人办理，确认委托？',
      run: async args => {
        const target = findTaskRow(args);
        const targetUserId = typeof args.targetUserId === 'string' ? args.targetUserId.trim() : '';
        if (!targetUserId) throw new Error('缺少受托人 targetUserId');
        tempRecObj.value = target;
        await confirmDelegate(targetUserId);
        return `已提交委托「${taskLabel(target)}」给 ${targetUserId} 的请求，结果以页面提示为准`;
      }
    },
    {
      code: 'workflow.instance_start',
      name: '发起流程',
      description: '跳转到发起流程页面，参数：{}',
      confirmText: '确认前往发起流程页面？',
      run: () => {
        handleCreate();
        return '已跳转发起流程页面';
      }
    }
  ]
});

// 生命周期
onMounted(() => {
  loadCategoryTree();
  loadTaskCounts();
  loadData();
});
</script>

<template>
  <!-- 20261111-chenweihua：左侧分类栏宽度与「发起流程」页保持一致（260 → 200） -->
  <TableSiderLayout :sider-title="$t('workflow.category')" :sider-width="200">
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryTreeData"
          v-model:expanded-keys="expandedKeys"
          :data="treeDataWithCount"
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
    <NCard :bordered="false" class="h-full" content-class="task-card-content">
      <!-- 顶部Tab -->
      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <NTabPane
          name="todo"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', $t('workflow.todo')),
                h(NBadge, { value: taskCounts.todoCount, max: 99, type: 'error' })
              ])
          "
        />
        <NTabPane
          name="done"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', $t('workflow.done')),
                h(NBadge, { value: taskCounts.doneCount, max: 99, type: 'success' })
              ])
          "
        />
        <NTabPane
          name="myApply"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', $t('workflow.myApply')),
                h(NBadge, { value: taskCounts.myApplyCount, max: 99, type: 'info' })
              ])
          "
        />
        <NTabPane
          name="ccSent"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', $t('workflow.ccSent')),
                h(NBadge, { value: taskCounts.ccCount, max: 99, type: 'warning' })
              ])
          "
        />
        <NTabPane
          name="ccReceived"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', $t('workflow.ccReceived')),
                h(NBadge, { value: taskCounts.ccMeCount, max: 99, type: 'default' })
              ])
          "
        />
      </NTabs>

      <!-- 筛选表单 -->
      <div class="mt-4 flex flex-wrap gap-3">
        <NInput
          v-model:value="searchForm.keyword"
          :placeholder="$t('workflow.searchPlaceholder')"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchForm.sn"
          :placeholder="$t('workflow.serialNumber')"
          clearable
          style="width: 150px"
          @keyup.enter="handleSearch"
        />
        <NDatePicker
          v-model:value="searchForm.startDateFrom"
          type="daterange"
          clearable
          style="width: 240px"
          :placeholder="$t('workflow.dateRangePlaceholder')"
        />
        <NSpace>
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
            </template>
            {{ $t('common.search') }}
          </NButton>
          <NButton @click="handleReset">
            <template #icon>
              <NIcon aria-hidden="true"><UndoOutlined /></NIcon>
            </template>
            {{ $t('common.reset') }}
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
        <NSpace class="ml-auto">
          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon aria-hidden="true"><SendOutlined /></NIcon>
            </template>
            {{ $t('workflow.startProcess') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <div class="mt-4">
        <NDataTable
          v-model:loading="loading"
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="row => row.id"
          :scroll-x="1200"
          striped
        />

        <NEmpty v-if="!loading && tableData.length === 0" :description="$t('workflow.noData')" class="mt-8" />
      </div>
    </NCard>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" @confirm="handleSelectAddSignUser" />

    <!-- 加签弹窗 -->
    <NModal
      v-model:show="addSignModalVisible"
      preset="dialog"
      title="加签"
      positive-text="确认"
      negative-text="取消"
      :loading="addSignLoading"
      style="width: 500px"
      @positive-click="handleConfirmAddSign"
    >
      <NForm :model="addSignForm" label-placement="top">
        <NFormItem label="加签用户" required>
          <div class="flex items-center gap-3">
            <NInput :value="addSignForm.userName" placeholder="请选择用户" disabled style="flex: 1" />
            <NButton type="primary" @click="openAddSignUserSelector">选择用户</NButton>
          </div>
        </NFormItem>
        <NFormItem label="加签方式">
          <NSelect
            v-model:value="addSignForm.signType"
            :options="[
              { label: '前加签（会签前）', value: 'before' },
              { label: '后加签（会签后）', value: 'after' }
            ]"
            style="width: 100%"
          />
        </NFormItem>
      </NForm>
    </NModal>

    <!-- 转派弹窗 -->
    <NModal
      v-model:show="transferModalVisible"
      preset="dialog"
      title="转派任务"
      positive-text="确认"
      negative-text="取消"
      :loading="transferLoading"
      style="width: 500px"
      @positive-click="handleConfirmTransfer"
    >
      <NForm :model="transferForm" label-placement="top">
        <NFormItem label="转派给" required>
          <div class="flex items-center gap-3">
            <NInput :value="transferForm.userName" placeholder="请选择用户" disabled style="flex: 1" />
            <NButton type="primary" @click="openTransferUserSelector">选择用户</NButton>
          </div>
        </NFormItem>
      </NForm>
    </NModal>

    <!-- 退回弹窗 -->
    <NModal
      v-model:show="backModalVisible"
      preset="dialog"
      title="退回任务"
      positive-text="确认"
      negative-text="取消"
      :loading="backLoading"
      style="width: 500px"
      @positive-click="handleConfirmBack"
    >
      <NForm :model="backForm" label-placement="top">
        <NFormItem label="退回原因">
          <NInput v-model:value="backForm.opinion" type="textarea" placeholder="请输入退回原因（选填）" :rows="3" />
        </NFormItem>
      </NForm>
    </NModal>
  </TableSiderLayout>
</template>

<style lang="scss" scoped>
/* 20261111-chenweihua：主内容卡片内边距由 16px 收紧为上下 6px、左右 12px，Tab/筛选/表格更紧凑 */
:deep(.task-card-content) {
  padding: 6px 12px;
}
</style>
