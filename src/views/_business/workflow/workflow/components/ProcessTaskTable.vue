<script setup lang="ts">
/**
 * 任务表格组件 - 待办/已办列表
 * @description 通用任务表格组件，严格对齐 tr 旧前端 processTable.vue 的按钮逻辑
 *
 * 按钮数据来源于后端返回的三个字段：
 * 1. linkageButton - 联动按钮（来自流程定义配置）
 * 2. appConventionButton - 常规按钮（固定顺序：办理/加签/委托/收回/查看）
 * 3. appConfigurationButton - 自定义按钮（管理员配置）
 *
 * @example
 * // 待办列表
 * <ProcessTaskTable ref="taskTableRef" :taskType="1" />
 *
 * // 已办列表
 * <ProcessTaskTable ref="taskTableRef" :taskType="2" />
 *
 * @author 2026-07-16
 */
import { computed, defineComponent, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NInput,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NTag,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';
import {
  fetchAddSign,
  fetchAppFindOne,
  fetchBackPrevStep,
  fetchDeleteInstTimingSubmit,
  fetchDoneTasks,
  fetchGetLinkButton,
  fetchTodoTasks
} from '@/service/api/workflow';
// 20261004-chenweihua：外链按钮/应用 appUrl 由后台配置，直开会执行 javascript:/data: 载荷，改走协议白名单
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import UserSelector from './UserSelector.vue';
import EntrustSelector from './EntrustSelector.vue';

// ============================================================
// 类型定义
// ============================================================

/** 联动按钮 - 来自流程定义配置的特殊跳转按钮 */
interface LinkageButton {
  button: string;
  value: string;
  tips?: string;
}

/** 常规按钮 - 固定的操作按钮 */
interface AppConventionButton {
  label: string;
  value: boolean;
}

/** 自定义按钮 - 管理员配置的自定义按钮 */
interface AppConfigurationButton {
  label: string;
  value: boolean;
  type: string;
  url?: string;
  appId?: string;
  appName?: string;
}

/** 任务记录 - 列表数据项 */
interface TaskRecord {
  instid: string;
  procid: string;
  name: string;
  sn: string;
  userName: string;
  userId: string;
  startdate: string;
  status: string;
  urgency: string;
  curstep: string;
  curhandler: string;
  abstractInFo?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  taskid?: string;
  deleteStatus?: string;
  /** 是否为需要当前用户办理的任务（isru） */
  isru?: boolean;
  /** 是否可收回: 0-可收回, 1-不可收回 */
  takeBack?: number;
  /** 定时提交时间，非空表示设定了定时提交 */
  timingSubmitValue?: string;
  /** 联动按钮 */
  linkageButton?: LinkageButton[];
  /** 常规按钮 [0]办理 [1]加签 [2]委托 [3]收回 [4]查看 */
  appConventionButton?: AppConventionButton[];
  /** 自定义按钮 */
  appConfigurationButton?: AppConfigurationButton[];
}

// ============================================================
// Props 定义
// ============================================================

const props = defineProps<{
  /** 任务类型: 1-待办, 2-已办 */
  taskType?: number;
  /** 流程ID */
  procId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 是否显示筛选栏 */
  showScreen?: boolean;
  /** 是否显示App */
  appShow?: string;
  /** 是否为应用场景 */
  appLication?: string;
  /** 分类ID */
  cateId?: string | number;
}>();

// ============================================================
// Emits 定义
// ============================================================

const emit = defineEmits<{
  dataLoaded: [];
  refresh: [];
  goDetail: [payload: { record: TaskRecord; readOnly: boolean }];
}>();

// ============================================================
// 组件引用
// ============================================================

/** 人员选择器引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 委托选择器引用 */
const entrustSelectorRef = ref<InstanceType<typeof EntrustSelector> | null>(null);

// ============================================================
// 状态
// ============================================================

const message = useMessage();
const dialog = useDialog();

/** 加载状态 */
const loading = ref(false);
/** 表格数据 */
const tableData = ref<TaskRecord[]>([]);
/** 总记录数 */
const total = ref(0);
/** 当前选中的行（用于按钮操作） */
const currentRow = ref<TaskRecord | null>(null);
/** 人员选择器显隐 */
const userSelectorVisible = ref(false);
/** 委托选择器显隐 */
const entrustSelectorVisible = ref(false);
/** 日期范围 */
const dateRange = ref<[number, number] | null>(null);
/** 防抖：记录上次加载时间 */
let _lastLoadTime = 0;

// ============================================================
// 查询参数
// ============================================================

const qparams = reactive({
  type: props.taskType || 1,
  procId: props.procId || '',
  stepId: props.stepId || '',
  name: '',
  sn: '',
  fromdate: '',
  todate: '',
  columns: [] as string[],
  pageNo: 1,
  pageSize: 20,
  status: null as string | null,
  cateId: props.cateId || ''
});

// ============================================================
// 分页配置
// ============================================================

const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 40, 100],
  onChange: (page: number) => {
    qparams.pageNo = page;
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    qparams.pageSize = size;
    pagination.pageSize = size;
    pagination.page = 1;
    qparams.pageNo = 1;
    loadData();
  }
});

// ============================================================
// 状态选项
// ============================================================

const statusOptions = [
  { label: '申请', value: '1' },
  { label: '办理中', value: '2' },
  { label: '已结束', value: '3' }
];

// ============================================================
// 表格列配置
// ============================================================

const columns = computed<DataTableColumns<TaskRecord>>(() => [
  {
    title: '#',
    key: 'index',
    width: 60,
    render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '流水号',
    key: 'sn',
    width: 190,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'name',
    minWidth: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '新建人',
    key: 'userName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '新建日期',
    key: 'startdate',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 的 statusMap 对齐
      const statusMap: Record<string, { color: string; text: string }> = {
        '1': { color: '#1890ff', text: '进行中' },
        '2': { color: '#faad14', text: '已挂起' },
        '3': { color: '#52c41a', text: '已完成' },
        '9': { color: '#fa8c16', text: '已退回' },
        '99': { color: '#f5222d', text: '已作废' }
      };
      const config = statusMap[row.status] || { color: '#999', text: '未知' };
      return h('span', { style: { color: config.color } }, config.text);
    }
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    render: row => {
      const color = row.urgency === '一般' ? 'info' : 'error';
      return h(NTag, { type: color, size: 'small' }, () => row.urgency || '一般');
    }
  },
  {
    title: '办理步骤',
    key: 'curstep',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => {
      const children = [row.curstep || '-'];
      if (row.deleteStatus === '1') {
        children.push(h('br'), h('span', { style: { color: 'red', fontSize: '12px' } }, '已删除'));
      }
      return h('span', {}, children);
    }
  },
  {
    title: '摘要',
    key: 'abstractInFo',
    width: 300,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.abstractInFo) return h('span', { style: { color: '#999' } }, '-');
      try {
        const arr = JSON.parse(row.abstractInFo);
        return h(
          'div',
          {
            style: { width: '280px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }
          },
          arr.map((item: { content: string; color: string }, index: number) =>
            h('span', { key: index, style: { color: item.color || 'inherit' } }, `${item.content} `)
          )
        );
      } catch {
        return row.abstractInFo;
      }
    }
  },
  {
    title: '当前办理人',
    key: 'curhandler',
    width: 140,
    ellipsis: { tooltip: true }
  },
  // ============================================================
  // 操作列 - 核心按钮渲染
  // ============================================================
  {
    title: '操作',
    key: 'action',
    width: 320,
    fixed: 'right',
    render: row => renderActionButtons(row)
  }
]);

// ============================================================
// 按钮渲染 - 核心逻辑
// ============================================================

/**
 * 渲染操作按钮
 * @description 对齐旧前端 processTable.vue line 129-197 的按钮渲染逻辑
 * @param row - 当前行数据
 */
function renderActionButtons(row: TaskRecord) {
  const buttons: ReturnType<typeof h>[] = [];

  // ============================================================
  // 1. 联动按钮（来自流程定义配置）
  // ============================================================
  if (row.linkageButton?.length) {
    row.linkageButton.forEach((item, index) => {
      buttons.push(
        h(
          NButton,
          {
            key: `linkage-${index}`,
            size: 'small',
            type: 'default',
            onClick: () => handleLinkageButton(item, row)
          },
          () => item.button
        ),
        h('span', { key: `space-linkage-${index}` }, '\u00A0')
      );
    });
  }

  // ============================================================
  // 2. 常规按钮配置
  // ============================================================
  if (row.appConventionButton?.length) {
    /**
     * appConventionButton 顺序固定：
     * [0] = 办理, [1] = 加签, [2] = 委托, [3] = 收回, [4] = 查看
     */

    // 主办人/经办人时（isru=true）
    if (row.isru) {
      // 办理按钮 [0]
      if (row.appConventionButton[0]?.value) {
        buttons.push(
          h(
            NButton,
            {
              key: 'handle',
              size: 'small',
              type: 'primary',
              onClick: () => handleTask(row)
            },
            () => row.appConventionButton![0].label || '办理'
          ),
          h('span', { key: 'space-handle' }, '\u00A0')
        );
      }

      // 定时提交状态
      if (row.timingSubmitValue) {
        buttons.push(
          h(
            NPopover,
            {
              key: 'timing-tip',
              trigger: 'hover',
              placement: 'top'
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    key: 'cancel-timing',
                    size: 'small',
                    type: 'warning',
                    onClick: () => handleCancelTimingSubmit(row)
                  },
                  () => '取消提交'
                ),
              default: () => h('div', {}, [`提交时间：${row.timingSubmitValue}`])
            }
          ),
          h('span', { key: 'space-timing' }, '\u00A0')
        );
      } else {
        // 加签 [1]
        if (row.appConventionButton[1]?.value) {
          buttons.push(
            h(
              NButton,
              {
                key: 'transfer',
                size: 'small',
                type: 'default',
                onClick: () => handleTransfer(row)
              },
              () => row.appConventionButton![1].label || '加签'
            ),
            h('span', { key: 'space-transfer' }, '\u00A0')
          );
        }
        // 委托 [2]
        if (row.appConventionButton[2]?.value) {
          buttons.push(
            h(
              NButton,
              {
                key: 'entrust',
                size: 'small',
                type: 'default',
                onClick: () => handleEntrust(row)
              },
              () => row.appConventionButton![2].label || '委托'
            ),
            h('span', { key: 'space-entrust' }, '\u00A0')
          );
        }
      }
    }

    // 已办时（taskType === 2）：收回 [3]
    if (props.taskType === 2) {
      if (row.takeBack === 0 && row.appConventionButton[3]?.value) {
        buttons.push(
          h(
            NPopconfirm,
            {
              key: 'recover-confirm',
              onPositiveClick: () => handleBackPrevStep(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    key: 'recover',
                    size: 'small',
                    type: 'warning'
                  },
                  () => row.appConventionButton![3].label || '收回'
                ),
              default: () => '确定要收回吗？'
            }
          ),
          h('span', { key: 'space-recover' }, '\u00A0')
        );
      } else if (row.appConventionButton[3]?.value) {
        buttons.push(
          h(
            NButton,
            {
              key: 'recover-disabled',
              size: 'small',
              disabled: true,
              style: { color: '#ccc', cursor: 'not-allowed' }
            },
            () => row.appConventionButton![3].label || '收回'
          ),
          h('span', { key: 'space-recover-disabled' }, '\u00A0')
        );
      }
    }

    // 非主办人时：查看 [4]
    if (!row.isru) {
      if (row.appConventionButton[4]?.value) {
        buttons.push(
          h(
            NButton,
            {
              key: 'view',
              size: 'small',
              type: 'default',
              onClick: () => handleSeeMore(row)
            },
            () => row.appConventionButton![4].label || '查看'
          ),
          h('span', { key: 'space-view' }, '\u00A0')
        );
      }
    }
  }
  // ============================================================
  // 3. 无配置时使用默认按钮
  // ============================================================
  else {
    if (row.isru) {
      // 办理
      buttons.push(
        h(
          NButton,
          {
            key: 'handle-default',
            size: 'small',
            type: 'primary',
            onClick: () => handleTask(row)
          },
          () => '办理'
        ),
        h('span', { key: 'space-handle-default' }, '\u00A0')
      );

      if (row.timingSubmitValue) {
        // 取消提交
        buttons.push(
          h(
            NPopover,
            {
              key: 'timing-tip-default',
              trigger: 'hover',
              placement: 'top'
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    key: 'cancel-timing-default',
                    size: 'small',
                    type: 'warning',
                    onClick: () => handleCancelTimingSubmit(row)
                  },
                  () => '取消提交'
                ),
              default: () => h('div', {}, [`提交时间：${row.timingSubmitValue}`])
            }
          ),
          h('span', { key: 'space-timing-default' }, '\u00A0')
        );
      } else {
        // 加签和委托
        buttons.push(
          h(
            NButton,
            {
              key: 'transfer-default',
              size: 'small',
              type: 'default',
              onClick: () => handleTransfer(row)
            },
            () => '加签'
          ),
          h('span', { key: 'space-transfer-default' }, '\u00A0'),
          h(
            NButton,
            {
              key: 'entrust-default',
              size: 'small',
              type: 'default',
              onClick: () => handleEntrust(row)
            },
            () => '委托'
          ),
          h('span', { key: 'space-entrust-default' }, '\u00A0')
        );
      }
    }

    // 已办：收回
    if (props.taskType === 2) {
      if (row.takeBack === 0) {
        buttons.push(
          h(
            NPopconfirm,
            {
              key: 'recover-confirm-default',
              onPositiveClick: () => handleBackPrevStep(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    key: 'recover-default',
                    size: 'small',
                    type: 'warning'
                  },
                  () => '收回'
                ),
              default: () => '确定要收回吗？'
            }
          ),
          h('span', { key: 'space-recover-default' }, '\u00A0')
        );
      } else {
        buttons.push(
          h(
            NButton,
            {
              key: 'recover-disabled-default',
              size: 'small',
              disabled: true,
              style: { color: '#ccc', cursor: 'not-allowed' }
            },
            () => '收回'
          ),
          h('span', { key: 'space-recover-disabled-default' }, '\u00A0')
        );
      }
    }

    // 非主办人：查看
    if (!row.isru) {
      buttons.push(
        h(
          NButton,
          {
            key: 'view-default',
            size: 'small',
            type: 'default',
            onClick: () => handleSeeMore(row)
          },
          () => '查看'
        ),
        h('span', { key: 'space-view-default' }, '\u00A0')
      );
    }
  }

  // ============================================================
  // 4. 自定义按钮
  // ============================================================
  if (row.appConfigurationButton?.length) {
    row.appConfigurationButton.forEach((item, index) => {
      if (item.value) {
        buttons.push(
          h(
            NButton,
            {
              key: `custom-${index}`,
              size: 'small',
              type: 'default',
              onClick: () => handleCustomButton(item, row)
            },
            () => item.label
          ),
          h('span', { key: `space-custom-${index}` }, '\u00A0')
        );
      }
    });
  }

  return h('span', { class: 'action-buttons' }, buttons);
}

// ============================================================
// 按钮点击处理函数
// ============================================================

/**
 * 办理任务 - 跳转到详情页（可编辑）
 * @description 对齐旧前端 handle() 函数
 */
function handleTask(row: TaskRecord) {
  currentRow.value = row;
  const url = `/flow/task/detail?flowId=${row.procid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${row.frmver}&instId=${row.instid}&taskId=${row.taskid}&stepName=${encodeURIComponent(row.curstep || '')}&readOnly=false`;
  window.open(url, '_blank');
}

/**
 * 查看详情 - 跳转到详情页（只读）
 * @description 对齐旧前端 seemore() 函数
 */
function handleSeeMore(row: TaskRecord) {
  currentRow.value = row;
  const url = `/flow/task/detail?flowId=${row.procid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${row.frmver}&instId=${row.instid}&taskId=${row.taskid}&stepName=${encodeURIComponent(row.curstep || '')}&readOnly=true`;
  window.open(url, '_blank');
}

/**
 * 收回任务
 * @description 对齐旧前端 backPrevStep() 函数
 */
async function handleBackPrevStep(row: TaskRecord) {
  try {
    loading.value = true;
    const res = await fetchBackPrevStep({
      taskId: row.taskid || '',
      opinion: ''
    });
    if (res) {
      message.success('收回成功');
      loadData();
    }
  } catch (error) {
    console.error('收回失败:', error);
    message.error('收回失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加签 - 弹出人员选择器
 * @description 对齐旧前端 transfer() 函数
 */
function handleTransfer(row: TaskRecord) {
  currentRow.value = row;
  userSelectorVisible.value = true;
  userSelectorRef.value?.show();
}

/**
 * 加签回调 - 人员选择器确认后调用
 * @description 对齐旧前端 userSelectorFun() 函数
 */
async function handleUserSelectorConfirm(users: Array<{ key: string; name: string; loginName?: string }>) {
  if (!currentRow.value || !users?.length) return;

  try {
    loading.value = true;
    const user = users[0];
    await fetchAddSign({
      instId: currentRow.value.instid,
      stepId: currentRow.value.stepid || '',
      targetUserId: user.key || user.loginName || ''
    });
    message.success('加签成功');
    loadData();
  } catch (error) {
    console.error('加签失败:', error);
    message.error('加签失败');
  } finally {
    loading.value = false;
    currentRow.value = null;
  }
}

/**
 * 委托 - 弹出委托选择器
 * @description 对齐旧前端 entrust() 函数
 */
function handleEntrust(row: TaskRecord) {
  currentRow.value = row;
  entrustSelectorVisible.value = true;
}

/**
 * 委托成功回调
 * @description 对齐旧前端 submitEntrustUser() 函数
 */
function handleEntrustSuccess() {
  message.success('委托成功');
  loadData();
  currentRow.value = null;
}

/**
 * 取消定时提交
 * @description 对齐旧前端 cancelTimingSubmit() 函数
 */
function handleCancelTimingSubmit(row: TaskRecord) {
  dialog.warning({
    title: '提示',
    content: '确定取消计划提交吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        loading.value = true;
        await fetchDeleteInstTimingSubmit(row.taskid || '');
        message.success('取消成功');
        row.timingSubmitValue = undefined;
        loadData();
      } catch (error) {
        console.error('取消失败:', error);
        message.error('取消失败');
      } finally {
        loading.value = false;
      }
    }
  });
}

/**
 * 联动按钮点击处理
 * @description 对齐旧前端 changeBtn() 函数
 */
async function handleLinkageButton(item: LinkageButton, row: TaskRecord) {
  dialog.warning({
    title: '提示',
    content: item.tips || '确定执行此操作？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        loading.value = true;
        const res = await fetchGetLinkButton({
          startFlowId: item.value,
          instId: row.instid,
          procid: row.procid,
          stepid: row.stepid
        });
        if (res?.code === 0 && res.data) {
          const data = res.data;
          const url = `/flow/task/detail?flowId=${data.procId}&stepId=${data.stepId}&formId=${data.formId}&frmVer=${data.formVersion}&instId=${data.instId}&taskId=${data.taskId}&stepName=${encodeURIComponent(data.stepName || '')}&readOnly=false`;
          window.open(url, '_blank');
        }
      } catch (error) {
        console.error('联动按钮执行失败:', error);
        message.error('操作失败');
      } finally {
        loading.value = false;
      }
    }
  });
}

/**
 * 自定义按钮点击处理
 * @description 对齐旧前端 changeCustomBtn() 函数
 */
async function handleCustomButton(item: AppConfigurationButton, row: TaskRecord) {
  if (item.type === '0') {
    // 选择应用类型
    if (!item.appId) {
      message.warning('应用ID不存在');
      return;
    }
    try {
      loading.value = true;
      const res = await fetchAppFindOne({ id: item.appId });
      if (res?.code === 0 && res.data) {
        openApp(res.data, row);
      }
    } catch (error) {
      console.error('获取应用信息失败:', error);
      message.error('操作失败');
    } finally {
      loading.value = false;
    }
  } else if (item.type === '1' && item.url) {
    // URL类型
    const urlParts = item.url.split('=');
    if (urlParts[0] === 'showIm') {
      message.info(`显示消息: ${urlParts[1]}`);
    } else if (!safeOpenUrl(item.url, '_blank')) {
      message.error('外链地址不合法，已拦截');
    }
  }
}

/**
 * 打开应用
 */
function openApp(appData: any, row: TaskRecord) {
  if (appData.appType === 'iframe') {
    if (!safeOpenUrl(appData.appUrl, '_self')) {
      message.error('应用地址不合法，已拦截');
    }
  } else if (appData.appType === 'modal') {
    message.info(`打开应用: ${appData.appName}`);
  } else {
    const url = `${appData.appUrl}?instId=${row.instid}&procId=${row.procid}`;
    if (!safeOpenUrl(url, '_blank')) {
      message.error('应用地址不合法，已拦截');
    }
  }
}

// ============================================================
// 数据加载
// ============================================================

async function loadData() {
  // 防抖
  const now = Date.now();
  if (_lastLoadTime && now - _lastLoadTime < 500) return;
  _lastLoadTime = now;

  loading.value = true;

  try {
    let res: any;

    if (props.taskType === 1) {
      // 待办任务
      res = await fetchTodoTasks({
        procId: qparams.procId || undefined,
        stepId: qparams.stepId || undefined,
        name: qparams.name || undefined,
        sn: qparams.sn || undefined,
        fromdate: qparams.fromdate || undefined,
        todate: qparams.todate || undefined,
        page: qparams.pageNo,
        size: qparams.pageSize
      });
    } else if (props.taskType === 2) {
      // 已办任务
      res = await fetchDoneTasks({
        page: qparams.pageNo,
        size: qparams.pageSize,
        name: qparams.name || undefined,
        sn: qparams.sn || undefined,
        fromdate: qparams.fromdate || undefined,
        todate: qparams.todate || undefined
      });
    }

    if (res) {
      if (res.data) {
        tableData.value = res.data || [];
        total.value = res.totalCount || res.data.length || 0;
      } else if (Array.isArray(res)) {
        tableData.value = res;
        total.value = res.length;
      } else {
        tableData.value = [];
        total.value = 0;
      }
    } else {
      tableData.value = [];
      total.value = 0;
    }
  } catch (error) {
    console.error('加载数据失败:', error);
    message.error('加载数据失败');
    tableData.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
    emit('dataLoaded');
  }
}

// ============================================================
// 筛选操作
// ============================================================

function handleSearch() {
  qparams.pageNo = 1;
  pagination.page = 1;
  loadData();
}

function handleReset() {
  qparams.name = '';
  qparams.sn = '';
  qparams.status = null;
  qparams.fromdate = '';
  qparams.todate = '';
  dateRange.value = null;
  qparams.pageNo = 1;
  pagination.page = 1;
  loadData();
}

function handleDateChange(value: [number, number] | null) {
  if (value && value[0] && value[1]) {
    qparams.fromdate = new Date(value[0]).toISOString().split('T')[0];
    qparams.todate = new Date(value[1]).toISOString().split('T')[0];
  } else {
    qparams.fromdate = '';
    qparams.todate = '';
  }
}

// ============================================================
// 生命周期
// ============================================================

onMounted(() => {
  loadData();
});

// ============================================================
// 暴露方法
// ============================================================

defineExpose({
  refresh: (params?: { cateId?: string | number; procId?: string; stepId?: string; type?: number }) => {
    if (params?.cateId !== undefined) qparams.cateId = params.cateId as any;
    if (params?.procId !== undefined) qparams.procId = params.procId;
    if (params?.stepId !== undefined) qparams.stepId = params.stepId;
    if (params?.type !== undefined) qparams.type = params.type;
    qparams.pageNo = 1;
    pagination.page = 1;
    loadData();
  },
  loadData
});
</script>

<template>
  <div class="process-task-table">
    <!-- 筛选栏 -->
    <div v-if="showScreen" class="filter-bar">
      <NInput
        v-model:value="qparams.name"
        placeholder="标题"
        style="width: 150px"
        clearable
        @keydown.enter="handleSearch"
      />
      <NInput
        v-model:value="qparams.sn"
        placeholder="流水号"
        style="width: 200px; margin-left: 10px"
        clearable
        @keydown.enter="handleSearch"
      />
      <NSelect
        v-model:value="qparams.status"
        placeholder="状态"
        style="width: 120px; margin-left: 10px"
        clearable
        :options="statusOptions"
      />
      <NDatePicker
        v-model:value="dateRange"
        type="daterange"
        style="width: 240px; margin-left: 10px"
        clearable
        @update:value="handleDateChange"
      />
      <NButton type="primary" style="margin-left: 10px" @click="handleSearch">
        <template #icon><Icon icon="ri:search-line" aria-hidden="true" /></template>
        查询
      </NButton>
      <NButton style="margin-left: 10px" @click="handleReset">
        <template #icon><Icon icon="ri:refresh-line" aria-hidden="true" /></template>
        重置
      </NButton>
    </div>

    <!-- 数据表格 -->
    <NDataTable
      :loading="loading"
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :row-key="(row: TaskRecord) => row.instid || row.id"
      scroll-x="1200"
      :scroll-y="400"
    />

    <!--
 ============================================================
         人员选择器 - 用于加签操作
         ============================================================ 
-->
    <UserSelector
      ref="userSelectorRef"
      v-model:visible="userSelectorVisible"
      multiple
      :limit="10"
      @confirm="handleUserSelectorConfirm"
    />

    <!--
 ============================================================
         委托选择器 - 用于委托操作
         ============================================================ 
-->
    <EntrustSelector
      ref="entrustSelectorRef"
      v-model:visible="entrustSelectorVisible"
      :inst-id="currentRow?.instid"
      :task-id="currentRow?.taskid"
      :step-id="currentRow?.stepid"
      :bus-name="currentRow?.name"
      @ok="handleEntrustSuccess"
    />
  </div>
</template>

<style scoped>
.process-task-table {
  width: 100%;
}

.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

:deep(.action-buttons) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

:deep(.action-buttons .n-button) {
  margin-right: 4px;
}
</style>
