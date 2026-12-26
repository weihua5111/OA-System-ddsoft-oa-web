<script lang="ts">
/**
 * 抄送任务组件
 * 用于显示抄送给当前用户的任务列表
 *
 * @description 支持查看抄送任务、标记已读
 * @example
 * <ProcessCcTask
 *   ref="processCcTaskRef"
 *   :showScreen="true"
 *   :taskType="3"
 * />
 */
import { computed, defineComponent, h, onMounted, reactive, ref } from 'vue';
import type { VNodeChild } from 'vue';
import { NBadge, NButton, NCard, NDataTable, NDatePicker, NEmpty, NInput, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type CcTaskRecord, fetchMarkCCRead, fetchMyCC } from '@/service/api/workflow';
import { buildFlowDetailUrl } from '@/views/_business/workflow/composables/flow-instance-display';
import { $t } from '@/locales';

export default defineComponent({
  name: 'ProcessCcTask',
  components: {},
  props: {
    /** 是否显示筛选栏 */
    showScreen: {
      type: Boolean,
      default: true
    },
    /** 任务类型: 3-我抄送的, 4-抄送我的 */
    taskType: {
      type: Number,
      default: 3
    },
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
    /** 表单ID */
    formId: {
      type: String,
      default: ''
    }
  },
  emits: ['dataLoaded', 'refresh'],
  setup(props, { emit }) {
    const message = useMessage();

    /**
     * 视图行：服务层 CcTaskRecord 为 camelCase 新契约，
     * 旧后端/旧表格仍可能回传 curstep/abstractInFo/stepid 等小写字段，这里兼容两套。
     */
    type CcTaskRow = CcTaskRecord & {
      curstep?: string;
      abstractInFo?: string;
      stepid?: string;
      taskid?: string;
      formid?: string;
      frmver?: string;
    };

    // 状态
    const loading = ref(false);
    const tableData = ref<CcTaskRow[]>([]);
    const total = ref(0);
    const qparams = reactive({
      type: props.taskType,
      name: '',
      sn: '',
      fromdate: '',
      todate: '',
      startUser: '',
      stepId: '',
      procId: '',
      columns: [] as string[],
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

    // 列配置
    const columns = computed<DataTableColumns<CcTaskRow>>(() => [
      {
        title: '#',
        key: 'index',
        width: 50,
        render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
      },
      {
        title: '流水号',
        key: 'sn',
        width: 190,
        ellipsis: { tooltip: true }
      },
      {
        title: '工作名称',
        key: 'name',
        minWidth: 200,
        ellipsis: { tooltip: true },
        render: row => {
          // 抄送我的显示未读标识
          if (props.taskType === 4 && !row.readTime) {
            return h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
              h(NBadge, { status: 'processing' }),
              h('span', { style: { fontWeight: 'bold' } }, row.name)
            ]);
          }
          return h('span', {}, row.name);
        }
      },
      {
        title: '发起人',
        key: 'userName',
        width: 100,
        ellipsis: { tooltip: true }
      },
      {
        title: '紧急程度',
        key: 'urgency',
        width: 100,
        render: row => {
          const tagType = row.urgency === '一般' ? 'info' : 'error';
          return h(NTag, { type: tagType, size: 'small' }, () => row.urgency || '一般');
        }
      },
      {
        title: '状态',
        key: 'status',
        width: 100,
        render: row => {
          // 20260803-统一状态映射：与 approval/index.vue 的 statusMap 对齐
          const statusMap: Record<string, { color: string; text: string }> = {
            '1': { color: '#1890ff', text: '进行中' },
            '2': { color: '#faad14', text: '办理中' },
            '3': { color: '#52c41a', text: '已完成' },
            '9': { color: '#f5222d', text: '已结束' },
            '99': { color: '#f5222d', text: '已作废' }
          };
          const config = statusMap[row.status] || statusMap['1'];
          return h('span', { style: { color: config.color } }, config.text);
        }
      },
      {
        title: props.taskType === 4 ? '抄送日期' : '发起日期',
        key: props.taskType === 4 ? 'ccTime' : 'startdate',
        width: 160,
        ellipsis: { tooltip: true }
      },
      {
        title: '当前办理人',
        key: 'curhandler',
        width: 140,
        ellipsis: { tooltip: true }
      },
      {
        title: props.taskType === 4 ? '抄送步骤' : '当前步骤',
        key: 'curstep',
        width: 140,
        ellipsis: { tooltip: true },
        render: row => {
          const currentStep = row.curstep || row.curStep || '-';
          const children: VNodeChild[] = [currentStep];
          if (String(row.deleteStatus) === '1') {
            children.push(h('br'), h('span', { style: { color: 'red' } }, '已删除'));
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
          const abstractInfo = row.abstractInFo || row.abstractInfo;
          if (!abstractInfo) return '-';
          try {
            const arr = JSON.parse(abstractInfo);
            return h(
              'div',
              { style: { width: '280px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
              arr.map((item: { content: string; color: string }, index: number) =>
                h('span', { key: index, style: { color: item.color || 'inherit' } }, `${item.content} `)
              )
            );
          } catch {
            return abstractInfo;
          }
        }
      },
      {
        title: '操作',
        key: 'action',
        width: 80,
        fixed: 'right',
        render: row => {
          return h(
            NButton,
            {
              size: 'small',
              type: 'default',
              onClick: () => handleSeeMore(row)
            },
            () => '查看'
          );
        }
      }
    ]);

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
        const res = await fetchMyCC({
          type: qparams.type,
          name: qparams.name || undefined,
          sn: qparams.sn || undefined,
          fromdate: qparams.fromdate || undefined,
          todate: qparams.todate || undefined,
          startUser: qparams.startUser || undefined,
          stepId: qparams.stepId || undefined,
          procId: qparams.procId || undefined,
          pageNo: qparams.pageNo,
          pageSize: qparams.pageSize
        });

        // 兼容两种后端载荷：数组，或 Ruoyi 风格 { rows, total/totalCount }（transform 对 rows 分支原样返回 R）
        const payload = res.data as unknown as
          | CcTaskRow[]
          | { rows?: CcTaskRow[]; total?: number; totalCount?: number }
          | null;
        if (Array.isArray(payload)) {
          tableData.value = payload;
          total.value = payload.length;
        } else if (payload && Array.isArray(payload.rows)) {
          tableData.value = payload.rows;
          total.value = Number(payload.totalCount ?? payload.total ?? payload.rows.length) || 0;
        } else {
          tableData.value = [];
          total.value = 0;
        }
      } catch (error) {
        message.error('加载数据失败');
        console.error('Load CC tasks error:', error);
      } finally {
        loading.value = false;
        emit('dataLoaded');
      }
    }

    /**
     * 查看详情
     */
    function handleSeeMore(row: CcTaskRow) {
      // 打开流程详情页面（兼容旧小写字段与新 camelCase 字段）
      window.open(
        buildFlowDetailUrl({
          instId: row.instId,
          procId: row.procId,
          stepId: row.stepid || row.stepId,
          taskId: row.taskid || row.taskId,
          formId: row.formid || row.formId,
          frmVer: row.frmver || row.formVersion
        }),
        '_blank'
      );

      // 标记已读（如果是抄送我的且未读）
      if (props.taskType === 4 && !row.readTime && row.id) {
        handleMarkRead(String(row.id));
      }
    }

    /**
     * 标记抄送已读
     */
    async function handleMarkRead(ccId: string) {
      try {
        await fetchMarkCCRead(ccId);
        // 更新本地数据
        const index = tableData.value.findIndex(item => item.id === ccId);
        if (index !== -1) {
          tableData.value[index].readTime = new Date().toISOString();
        }
      } catch (error) {
        console.error('Mark CC read error:', error);
      }
    }

    /**
     * 搜索
     */
    function handleSearch() {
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
      qparams.startUser = '';
      qparams.fromdate = '';
      qparams.todate = '';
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
    function refresh(keys?: string, type?: number, procId?: string, stepId?: string) {
      if (type !== undefined) qparams.type = type;
      if (keys !== undefined) qparams.stepId = keys;
      if (procId !== undefined) qparams.procId = procId;
      if (stepId !== undefined) qparams.stepId = stepId;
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
      refresh,
      loadData
    };
  }
});
</script>
