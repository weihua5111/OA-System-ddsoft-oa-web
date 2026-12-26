<script lang="ts">
/**
 * 我的申请组件
 * 用于显示当前用户发起的流程列表
 *
 * @description 支持查看、撤回、删除我发起的流程
 * @example
 * <ProcessMyApply
 *   ref="processMyApplyRef"
 *   :showScreen="true"
 * />
 */
import { defineComponent, h, onMounted, reactive, ref } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NDataTable, NDatePicker, NIcon, NInput, NPopconfirm, NTag, useDialog, useMessage } from 'naive-ui';
import { fetchBackPrevStep, fetchDeleteProcess, fetchMyProcess } from '@/service/api/workflow';
import { buildFlowDetailUrl } from '@/views/_business/workflow/composables/flow-instance-display';
import { $t } from '@/locales';
import FilterColumn from './FilterColumn.vue';
const FilterColumnComponent = FilterColumn;

interface MyApplyRecord {
  /** 实例ID */
  instid: string;
  /** 流程定义ID */
  procid: string;
  /** 标题 */
  name: string;
  /** 流水号 */
  sn: string;
  /** 新建日期 */
  startdate: string;
  /** 紧急程度 */
  urgency: string;
  /** 当前办理人 */
  curhandler: string;
  /** 当前步骤 */
  curstep: string;
  /** 摘要信息 */
  abstractInFo?: string;
  /** 状态: 1-申请, 2-办理中, 3-结束, 9-已结束 */
  status: string;
  /** 步骤ID */
  stepid?: string;
  /** 表单ID */
  formid?: string;
  /** 表单版本 */
  frmver?: string;
  /** 任务ID */
  taskid?: string;
  /** 删除状态: 0-正常, 1-已删除 */
  deleteStatus?: string;
  /** 是否可撤回: 0-可撤回, 1-不可撤回 */
  takeBack?: number;
  /** 是否可删除 */
  deletePower?: boolean;
}

export default defineComponent({
  name: 'ProcessMyApply',
  components: {},
  props: {
    /** 流程ID */
    procId: {
      type: String,
      default: ''
    },
    /** 步骤ID */
    stepId: {
      type: String,
      default: ''
    },
    /** 是否显示App */
    appShow: {
      type: String,
      default: 'true'
    },
    /** 是否为应用场景 */
    appLication: {
      type: String,
      default: ''
    },
    /** 是否显示筛选栏 */
    showScreen: {
      type: Boolean,
      default: true
    },
    /** 表单ID */
    formId: {
      type: String,
      default: ''
    }
  },
  emits: ['dataLoaded', 'refresh'],
  setup(props, { emit }) {
    const message = useMessage();
    const dialog = useDialog();

    // 状态
    const loading = ref(false);
    const tableData = ref<MyApplyRecord[]>([]);
    const total = ref(0);
    const qparams = reactive({
      name: '',
      sn: '',
      fromdate: '',
      todate: '',
      status: '',
      cateId: '',
      procId: props.procId,
      stepId: props.stepId,
      pageNo: 1,
      pageSize: 30
    });

    // 分页
    const pagination = reactive({
      page: 1,
      pageSize: 30,
      showSizePicker: true,
      pageSizes: [20, 30, 40, 100, 300, 500],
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

    // 列配置 - localStorage key
    const LOCAL_STORAGE_KEY = 'filterMyApplyColumn';

    // 默认列配置
    const defaultColumns = [
      {
        title: '#',
        key: 'index',
        width: 50,
        render: (_row: any, index: number) => index + 1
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
        ellipsis: { tooltip: true },
        render: (row: MyApplyRecord) =>
          h(
            'div',
            { style: { maxWidth: '450px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
            row.name
          )
      },
      {
        title: '新建日期',
        key: 'startdate',
        width: 160,
        ellipsis: { tooltip: true }
      },
      {
        title: '紧急程度',
        key: 'urgency',
        width: 100,
        render: (row: MyApplyRecord) => {
          const tagType = row.urgency === '一般' ? 'info' : 'error';
          return h(NTag, { type: tagType, size: 'small' }, () => row.urgency || '一般');
        }
      },
      {
        title: '当前办理人',
        key: 'curhandler',
        width: 140,
        ellipsis: { tooltip: true }
      },
      {
        title: '当前步骤',
        key: 'curstep',
        width: 180,
        ellipsis: { tooltip: true }
      },
      {
        title: '摘要',
        key: 'abstractInFo',
        width: 300,
        ellipsis: { tooltip: true },
        render: (row: MyApplyRecord) => {
          if (!row.abstractInFo) return '-';
          try {
            const arr = JSON.parse(row.abstractInFo);
            return h(
              'div',
              { style: { width: '280px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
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
        title: '状态',
        key: 'status',
        width: 90,
        render: (row: MyApplyRecord) => {
          // 20260803-统一状态映射：与 approval/index.vue 的 statusMap 对齐
          const statusMap: Record<string, string> = {
            '1': '申请',
            '2': '办理中',
            '3': '已完成',
            '9': '已结束',
            '99': '已作废'
          };
          const children: VNodeChild[] = [statusMap[row.status] || '未知'];
          if (row.deleteStatus === '1') {
            children.push(h('br'), h('span', { style: { color: 'red' } }, '已删除'));
          }
          return h('span', {}, children);
        }
      }
    ];

    // 操作列配置 - 动态创建以支持响应式更新
    const actionColumn = () => ({
      title: () =>
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center' } }, [
          h('span', {}, '操作'),
          h(FilterColumnComponent, {
            columns: columns.value,
            hasActionColumn: true,
            onChange: handleColumnsChange
          })
        ]),
      key: 'action',
      width: 220,
      fixed: 'right' as const,
      render: (row: MyApplyRecord) => {
        const buttons = [];

        // 撤回按钮
        if (row.takeBack === 0) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleBackPrevStep(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'warning' }, () => '收回'),
                default: () => '确定要收回吗？'
              }
            )
          );
        } else {
          buttons.push(
            h(NButton, { size: 'small', disabled: true, style: { color: '#ccc', cursor: 'not-allowed' } }, () => '收回')
          );
        }

        // 查看按钮
        buttons.push(h(NButton, { size: 'small', type: 'default', onClick: () => handleSeeMore(row) }, () => '查看'));

        // 删除按钮
        if (row.status === '1' || row.deletePower) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '删除'),
                default: () => '此操作将永久删除该数据, 是否继续?'
              }
            )
          );
        }

        return h('span', {}, buttons);
      }
    });

    // 从localStorage加载列配置
    function loadColumnsFromStorage(): any[] {
      try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          // 添加操作列
          parsed.push(actionColumn());
          return parsed;
        }
      } catch (e) {
        console.error('Failed to load columns from localStorage:', e);
      }
      return [...defaultColumns, actionColumn()];
    }

    // 列配置 - 使用ref以便支持响应式更新
    const columns = ref<any[]>(loadColumnsFromStorage());

    // 保存列配置到localStorage
    function saveColumnsToStorage(cols: any[]) {
      try {
        // 不保存操作列
        const colsToSave = cols.filter(col => col.key !== 'action');
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(colsToSave));
      } catch (e) {
        console.error('Failed to save columns to localStorage:', e);
      }
    }

    // 列配置变更处理
    function handleColumnsChange(cols: any[]) {
      columns.value = [...cols, actionColumn()];
      saveColumnsToStorage(cols);
    }

    // 防抖加载
    let _lastLoadTime = 0;

    /**
     * 加载数据
     */
    async function loadData() {
      const now = Date.now();
      if (_lastLoadTime && now - _lastLoadTime < 500) {
        return;
      }
      _lastLoadTime = now;

      loading.value = true;

      try {
        // 服务层查询参数类型未声明 name/sn/日期等筛选键，但函数原样转发 params 给后端，
        // 这里用交叉类型保留全部查询键，避免删参改变请求。
        const query = {
          page: qparams.pageNo,
          size: qparams.pageSize,
          name: qparams.name || undefined,
          sn: qparams.sn || undefined,
          fromdate: qparams.fromdate || undefined,
          todate: qparams.todate || undefined,
          status: qparams.status || undefined
        } as Parameters<typeof fetchMyProcess>[0] & Record<string, unknown>;
        const res = await fetchMyProcess(query);

        // 兼容分页对象 { list, total } 与旧数组两种载荷
        const payload = res.data as unknown as
          | MyApplyRecord[]
          | { list?: MyApplyRecord[]; total?: number }
          | null;
        if (Array.isArray(payload)) {
          tableData.value = payload;
          total.value = payload.length;
        } else if (payload && Array.isArray(payload.list)) {
          tableData.value = payload.list;
          total.value = Number(payload.total ?? payload.list.length) || 0;
        } else {
          tableData.value = [];
          total.value = 0;
        }
      } catch (error) {
        message.error('加载数据失败');
        console.error('Load my process error:', error);
      } finally {
        loading.value = false;
        emit('dataLoaded');
      }
    }

    /**
     * 收回流程
     */
    async function handleBackPrevStep(row: MyApplyRecord) {
      try {
        await fetchBackPrevStep({ instId: row.instid, stepId: row.stepid! });
        message.success('收回成功');
        loadData();
      } catch (error) {
        message.error('收回失败');
        console.error('BackPrevStep error:', error);
      }
    }

    /**
     * 查看详情
     */
    function handleSeeMore(row: MyApplyRecord) {
      window.open(
        buildFlowDetailUrl({
          instId: row.instid,
          procId: row.procid,
          stepId: row.stepid,
          taskId: row.taskid,
          formId: row.formid,
          frmVer: row.frmver
        })
      );
    }

    /**
     * 删除流程
     */
    async function handleDelete(row: MyApplyRecord) {
      try {
        await fetchDeleteProcess({ instId: row.instid });
        message.success('删除成功');
        loadData();
      } catch (error) {
        message.error('删除失败');
        console.error('Delete process error:', error);
      }
    }

    /**
     * 搜索
     */
    function handleSearch() {
      qparams.cateId = '';
      qparams.pageNo = 1;
      pagination.page = 1;
      loadData();
    }

    /**
     * 重置
     */
    function handleReset() {
      qparams.name = '';
      qparams.sn = '';
      qparams.fromdate = '';
      qparams.todate = '';
      qparams.status = '';
      qparams.cateId = '';
      qparams.pageNo = 1;
      pagination.page = 1;
      loadData();
    }

    /**
     * 日期范围变化
     */
    function handleDateChange(value: [number, number] | null) {
      if (value) {
        qparams.fromdate = new Date(value[0]).toISOString().split('T')[0];
        qparams.todate = new Date(value[1]).toISOString().split('T')[0];
      } else {
        qparams.fromdate = '';
        qparams.todate = '';
      }
    }

    /**
     * 刷新供父组件调用
     */
    function refresh(cateId?: string, procId?: string, stepId?: string) {
      if (cateId !== undefined) qparams.cateId = cateId;
      if (procId !== undefined) qparams.procId = procId;
      if (stepId !== undefined) qparams.stepId = stepId;
      qparams.pageNo = 1;
      pagination.page = 1;
      loadData();
    }

    // 生命周期
    onMounted(() => {
      loadData();
    });

    // 暴露方法
    defineExpose({
      refresh,
      loadData
    });

    return {
      loading,
      qparams,
      pagination,
      columns,
      tableData,
      total,
      handleSearch,
      handleReset,
      handleDateChange,
      handleColumnsChange,
      refresh,
      loadData
    };
  }
});
</script>
