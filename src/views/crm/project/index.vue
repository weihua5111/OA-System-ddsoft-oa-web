<script setup lang="ts">
/**
 * 客户项目管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NAvatarGroup,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { DeleteOutlined, FlagOutlined, PlusOutlined, SearchOutlined, TeamOutlined } from '@vicons/antd';
import { getLocale } from '@/utils/format';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmProject' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// ==================== 类型定义 ====================

type ProjectStatus = 'planning' | 'in_progress' | 'paused' | 'completed' | 'cancelled';

interface ProjectMember {
  id: string;
  name: string;
  avatar?: string;
  role: string;
}

interface Milestone {
  id: string;
  title: string;
  deadline: string;
  status: 'pending' | 'completed' | 'overdue';
  completedAt?: string;
}

interface Project {
  id: string;
  projectName: string;
  customerName: string;
  customerId: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: ProjectStatus;
  managerName: string;
  memberCount: number;
  budget: number;
  spentAmount: number;
  description: string;
  members: ProjectMember[];
  milestones: Milestone[];
}

// ==================== 常量定义 ====================

const statusOptions = [
  { label: '全部', value: null },
  { label: '规划中', value: 'planning' },
  { label: '进行中', value: 'in_progress' },
  { label: '已暂停', value: 'paused' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

const statusConfig: Record<ProjectStatus, { label: string; color: string }> = {
  planning: { label: '规划中', color: '#8b5cf6' },
  in_progress: { label: '进行中', color: '#3b82f6' },
  paused: { label: '已暂停', color: '#f59e0b' },
  completed: { label: '已完成', color: '#22c55e' },
  cancelled: { label: '已取消', color: '#94a3b8' }
};

// ==================== 模拟数据 ====================

const mockMembers: ProjectMember[] = [
  { id: 'm1', name: '张明', role: '项目经理' },
  { id: 'm2', name: '李华', role: '技术负责人' },
  { id: 'm3', name: '王芳', role: 'UI设计师' },
  { id: 'm4', name: '刘强', role: '前端开发' },
  { id: 'm5', name: '陈静', role: '后端开发' },
  { id: 'm6', name: '赵伟', role: '测试工程师' },
  { id: 'm7', name: '孙丽', role: '产品经理' }
];

const mockDataList: Project[] = [
  {
    id: 'p1',
    projectName: '企业数字化转型项目',
    customerName: '华为技术有限公司',
    customerId: 'c1',
    startDate: '2026-01-15',
    endDate: '2026-06-30',
    progress: 65,
    status: 'in_progress',
    managerName: '张明',
    memberCount: 8,
    budget: 5000000,
    spentAmount: 2850000,
    description: '帮助企业实现全面的数字化转型，包括业务流程优化、数据治理、系统集成等。',
    members: [mockMembers[0], mockMembers[1], mockMembers[3], mockMembers[4]],
    milestones: [
      { id: 'ms1', title: '需求调研与分析', deadline: '2026-02-15', status: 'completed', completedAt: '2026-02-12' },
      { id: 'ms2', title: '系统架构设计', deadline: '2026-03-15', status: 'completed', completedAt: '2026-03-10' },
      { id: 'ms3', title: '核心模块开发', deadline: '2026-05-15', status: 'in_progress' as any },
      { id: 'ms4', title: '系统集成测试', deadline: '2026-06-15', status: 'pending' },
      { id: 'ms5', title: '上线部署', deadline: '2026-06-30', status: 'pending' }
    ]
  },
  {
    id: 'p2',
    projectName: '智慧园区管理系统',
    customerName: '万科集团',
    customerId: 'c2',
    startDate: '2026-02-01',
    endDate: '2026-08-31',
    progress: 35,
    status: 'in_progress',
    managerName: '李华',
    memberCount: 6,
    budget: 3500000,
    spentAmount: 980000,
    description: '打造智能化园区管理平台，实现设施管理、安防监控、能耗管理等一体化。',
    members: [mockMembers[1], mockMembers[2], mockMembers[3]],
    milestones: [
      { id: 'ms6', title: 'IoT设备接入方案', deadline: '2026-03-01', status: 'completed', completedAt: '2026-02-28' },
      { id: 'ms7', title: '数据中台搭建', deadline: '2026-04-30', status: 'in_progress' as any },
      { id: 'ms8', title: '移动应用开发', deadline: '2026-07-31', status: 'pending' }
    ]
  },
  {
    id: 'p3',
    projectName: '供应链金融平台',
    customerName: '阿里巴巴',
    customerId: 'c3',
    startDate: '2025-11-01',
    endDate: '2026-04-30',
    progress: 100,
    status: 'completed',
    managerName: '王芳',
    memberCount: 10,
    budget: 8000000,
    spentAmount: 7650000,
    description: '构建基于区块链的供应链金融平台，提供融资、结算、风控等服务。',
    members: [mockMembers[2], mockMembers[4], mockMembers[6]],
    milestones: [
      { id: 'ms9', title: '区块链网络部署', deadline: '2025-12-15', status: 'completed', completedAt: '2025-12-10' },
      { id: 'ms10', title: '核心功能开发', deadline: '2026-02-28', status: 'completed', completedAt: '2026-02-25' },
      { id: 'ms11', title: '正式上线', deadline: '2026-04-30', status: 'completed', completedAt: '2026-04-28' }
    ]
  },
  {
    id: 'p4',
    projectName: '智能客服系统升级',
    customerName: '京东科技',
    customerId: 'c4',
    startDate: '2026-03-01',
    endDate: '2026-09-30',
    progress: 15,
    status: 'in_progress',
    managerName: '刘强',
    memberCount: 5,
    budget: 2800000,
    spentAmount: 320000,
    description: '基于大语言模型的智能客服系统，实现7x24小时智能问答和服务。',
    members: [mockMembers[3], mockMembers[1]],
    milestones: [
      { id: 'ms12', title: 'LLM模型选型', deadline: '2026-03-31', status: 'completed', completedAt: '2026-03-25' },
      { id: 'ms13', title: '知识库构建', deadline: '2026-05-31', status: 'in_progress' as any },
      { id: 'ms14', title: '系统集成', deadline: '2026-08-31', status: 'pending' }
    ]
  },
  {
    id: 'p5',
    projectName: '数据中心迁移项目',
    customerName: '腾讯云',
    customerId: 'c5',
    startDate: '2026-01-01',
    endDate: '2026-05-31',
    progress: 80,
    status: 'in_progress',
    managerName: '陈静',
    memberCount: 12,
    budget: 12000000,
    spentAmount: 8900000,
    description: '将传统数据中心迁移至云原生架构，提升资源利用率和弹性伸缩能力。',
    members: [mockMembers[4], mockMembers[5], mockMembers[0]],
    milestones: [
      { id: 'ms15', title: '环境评估与规划', deadline: '2026-01-31', status: 'completed', completedAt: '2026-01-28' },
      { id: 'ms16', title: '数据迁移', deadline: '2026-03-31', status: 'completed', completedAt: '2026-04-05' },
      { id: 'ms17', title: '灰度发布', deadline: '2026-05-15', status: 'in_progress' as any },
      { id: 'ms18', title: '全量切换', deadline: '2026-05-31', status: 'pending' }
    ]
  },
  {
    id: 'p6',
    projectName: '新零售会员系统',
    customerName: '美团',
    customerId: 'c6',
    startDate: '2025-12-01',
    endDate: '2026-04-15',
    progress: 100,
    status: 'completed',
    managerName: '赵伟',
    memberCount: 7,
    budget: 4200000,
    spentAmount: 4100000,
    description: '整合线上线下会员体系，实现全渠道会员运营和精准营销。',
    members: [mockMembers[5], mockMembers[2], mockMembers[6]],
    milestones: [
      { id: 'ms19', title: '会员体系设计', deadline: '2025-12-31', status: 'completed', completedAt: '2025-12-28' },
      { id: 'ms20', title: '系统开发', deadline: '2026-03-15', status: 'completed', completedAt: '2026-03-12' },
      { id: 'ms21', title: '正式上线', deadline: '2026-04-15', status: 'completed', completedAt: '2026-04-14' }
    ]
  },
  {
    id: 'p7',
    projectName: '工业互联网平台',
    customerName: '海尔集团',
    customerId: 'c7',
    startDate: '2026-02-15',
    endDate: '2026-12-31',
    progress: 20,
    status: 'in_progress',
    managerName: '孙丽',
    memberCount: 15,
    budget: 15000000,
    spentAmount: 2100000,
    description: '构建面向制造业的工业互联网平台，实现设备互联、数据分析和智能决策。',
    members: [mockMembers[6], mockMembers[1], mockMembers[4]],
    milestones: [
      { id: 'ms22', title: '需求调研', deadline: '2026-03-15', status: 'completed', completedAt: '2026-03-10' },
      { id: 'ms23', title: '平台架构设计', deadline: '2026-04-30', status: 'in_progress' as any },
      { id: 'ms24', title: '边缘网关开发', deadline: '2026-08-31', status: 'pending' }
    ]
  },
  {
    id: 'p8',
    projectName: '医疗健康大数据平台',
    customerName: '平安好医生',
    customerId: 'c8',
    startDate: '2026-01-20',
    endDate: '2026-07-31',
    progress: 45,
    status: 'in_progress',
    managerName: '张明',
    memberCount: 9,
    budget: 6800000,
    spentAmount: 2750000,
    description: '整合医疗健康数据，构建数据分析平台，支持临床决策和健康管理。',
    members: [mockMembers[0], mockMembers[2], mockMembers[3]],
    milestones: [
      { id: 'ms25', title: '数据采集与清洗', deadline: '2026-03-31', status: 'completed', completedAt: '2026-03-28' },
      { id: 'ms26', title: '数据分析引擎', deadline: '2026-05-31', status: 'in_progress' as any },
      { id: 'ms27', title: '可视化报表', deadline: '2026-07-31', status: 'pending' }
    ]
  },
  {
    id: 'p9',
    projectName: '智能制造MES系统',
    customerName: '比亚迪',
    customerId: 'c9',
    startDate: '2025-10-01',
    endDate: '2026-03-31',
    progress: 100,
    status: 'completed',
    managerName: '李华',
    memberCount: 11,
    budget: 9500000,
    spentAmount: 9200000,
    description: '部署制造执行系统，实现生产计划、工艺管理、质量追溯全流程覆盖。',
    members: [mockMembers[1], mockMembers[4], mockMembers[5]],
    milestones: [
      { id: 'ms28', title: '设备对接', deadline: '2025-11-30', status: 'completed', completedAt: '2025-11-25' },
      { id: 'ms29', title: '系统部署', deadline: '2026-01-31', status: 'completed', completedAt: '2026-01-28' },
      { id: 'ms30', title: '培训上线', deadline: '2026-03-31', status: 'completed', completedAt: '2026-03-30' }
    ]
  },
  {
    id: 'p10',
    projectName: '智慧物流调度系统',
    customerName: '顺丰速运',
    customerId: 'c10',
    startDate: '2026-03-10',
    endDate: '2026-11-30',
    progress: 10,
    status: 'planning',
    managerName: '王芳',
    memberCount: 8,
    budget: 7200000,
    spentAmount: 150000,
    description: '构建AI驱动的物流调度平台，优化配送路线和资源调度。',
    members: [mockMembers[2], mockMembers[0]],
    milestones: [
      { id: 'ms31', title: '需求分析', deadline: '2026-04-15', status: 'in_progress' as any },
      { id: 'ms32', title: '算法设计', deadline: '2026-06-30', status: 'pending' }
    ]
  },
  {
    id: 'p11',
    projectName: '跨境电商平台',
    customerName: '拼多多',
    customerId: 'c11',
    startDate: '2026-02-20',
    endDate: '2026-08-20',
    progress: 30,
    status: 'in_progress',
    managerName: '刘强',
    memberCount: 6,
    budget: 4500000,
    spentAmount: 1100000,
    description: '打造支持多语言、多币种的跨境电商系统，对接主流支付和物流渠道。',
    members: [mockMembers[3], mockMembers[6]],
    milestones: [
      { id: 'ms33', title: '海外支付对接', deadline: '2026-04-30', status: 'in_progress' as any },
      { id: 'ms34', title: '海关申报模块', deadline: '2026-06-30', status: 'pending' }
    ]
  },
  {
    id: 'p12',
    projectName: '教育云平台升级',
    customerName: '好未来',
    customerId: 'c12',
    startDate: '2025-11-15',
    endDate: '2026-04-30',
    progress: 100,
    status: 'completed',
    managerName: '陈静',
    memberCount: 8,
    budget: 3800000,
    spentAmount: 3650000,
    description: '升级在线教育云平台，支持万人并发直播和互动课堂。',
    members: [mockMembers[4], mockMembers[2]],
    milestones: [
      { id: 'ms35', title: '直播技术升级', deadline: '2026-01-31', status: 'completed', completedAt: '2026-01-28' },
      { id: 'ms36', title: '互动功能开发', deadline: '2026-03-31', status: 'completed', completedAt: '2026-03-28' },
      { id: 'ms37', title: '压力测试上线', deadline: '2026-04-30', status: 'completed', completedAt: '2026-04-29' }
    ]
  },
  {
    id: 'p13',
    projectName: '政务云服务平台',
    customerName: '国家电网',
    customerId: 'c13',
    startDate: '2026-01-10',
    endDate: '2026-10-31',
    progress: 25,
    status: 'in_progress',
    managerName: '赵伟',
    memberCount: 14,
    budget: 18000000,
    spentAmount: 3800000,
    description: '建设统一的政务云服务平台，实现跨部门数据共享和业务协同。',
    members: [mockMembers[5], mockMembers[1], mockMembers[4]],
    milestones: [
      { id: 'ms38', title: '安全合规评估', deadline: '2026-02-28', status: 'completed', completedAt: '2026-02-25' },
      { id: 'ms39', title: '基础设施部署', deadline: '2026-05-31', status: 'in_progress' as any },
      { id: 'ms40', title: '应用迁移', deadline: '2026-09-30', status: 'pending' }
    ]
  },
  {
    id: 'p14',
    projectName: '智慧社区解决方案',
    customerName: '碧桂园',
    customerId: 'c14',
    startDate: '2026-02-01',
    endDate: '2026-07-31',
    progress: 40,
    status: 'in_progress',
    managerName: '孙丽',
    memberCount: 7,
    budget: 5200000,
    spentAmount: 1850000,
    description: '为住宅社区提供智慧化改造方案，包括门禁、停车、物业服务等。',
    members: [mockMembers[6], mockMembers[3], mockMembers[2]],
    milestones: [
      { id: 'ms41', title: '硬件设备选型', deadline: '2026-03-15', status: 'completed', completedAt: '2026-03-12' },
      { id: 'ms42', title: '平台软件开发', deadline: '2026-06-30', status: 'in_progress' as any },
      { id: 'ms43', title: '社区试点部署', deadline: '2026-07-31', status: 'pending' }
    ]
  },
  {
    id: 'p15',
    projectName: '车联网平台开发',
    customerName: '上汽集团',
    customerId: 'c15',
    startDate: '2026-03-15',
    endDate: '2026-12-31',
    progress: 8,
    status: 'planning',
    managerName: '张明',
    memberCount: 10,
    budget: 11000000,
    spentAmount: 380000,
    description: '构建车联网服务平台，实现车辆远程监控、故障诊断和OTA升级。',
    members: [mockMembers[0], mockMembers[1]],
    milestones: [
      { id: 'ms44', title: '车载终端对接', deadline: '2026-05-15', status: 'pending' },
      { id: 'ms45', title: '平台架构设计', deadline: '2026-06-30', status: 'pending' }
    ]
  },
  {
    id: 'p16',
    projectName: '保险科技中台',
    customerName: '中国平安',
    customerId: 'c16',
    startDate: '2026-01-05',
    endDate: '2026-08-31',
    progress: 55,
    status: 'in_progress',
    managerName: '李华',
    memberCount: 12,
    budget: 9800000,
    spentAmount: 5100000,
    description: '构建保险业务中台，统一产品、渠道、核保、理赔等服务能力。',
    members: [mockMembers[1], mockMembers[5], mockMembers[6]],
    milestones: [
      { id: 'ms46', title: '微服务拆分', deadline: '2026-02-28', status: 'completed', completedAt: '2026-02-25' },
      { id: 'ms47', title: '核心服务开发', deadline: '2026-05-31', status: 'in_progress' as any },
      { id: 'ms48', title: '性能优化', deadline: '2026-08-31', status: 'pending' }
    ]
  },
  {
    id: 'p17',
    projectName: '智慧农业平台',
    customerName: '中化集团',
    customerId: 'c17',
    startDate: '2026-02-10',
    endDate: '2026-09-30',
    progress: 18,
    status: 'in_progress',
    managerName: '王芳',
    memberCount: 6,
    budget: 3200000,
    spentAmount: 450000,
    description: '应用物联网和大数据技术，打造智慧农业种植管理平台。',
    members: [mockMembers[2], mockMembers[4]],
    milestones: [
      { id: 'ms49', title: '传感器部署方案', deadline: '2026-03-31', status: 'completed', completedAt: '2026-03-28' },
      { id: 'ms50', title: '数据采集平台', deadline: '2026-06-30', status: 'in_progress' as any }
    ]
  }
];

// ==================== 响应式数据 ====================

const loading = ref(false);
// 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（项目接口尚未接入后台）
const hasDemoProject = demoMode.value;
const dataList = ref<Project[]>(hasDemoProject ? [...mockDataList] : []);
const total = ref(hasDemoProject ? mockDataList.length : 0);

const searchProjectName = ref('');
const searchCustomerName = ref('');
const filterStatus = ref<ProjectStatus | null>(null);

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const detailVisible = ref(false);
const currentProject = ref<Project | null>(null);

const formVisible = ref(false);
const formData = ref<Partial<Project>>({});
const isEdit = ref(false);

// ==================== 计算属性 ====================

const stats = computed(() => {
  const list = dataList.value;
  return {
    total: list.length,
    inProgress: list.filter(p => p.status === 'in_progress').length,
    completed: list.filter(p => p.status === 'completed').length,
    atRisk: list.filter(p => {
      const endDate = new Date(p.endDate);
      const now = new Date();
      const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return p.status === 'in_progress' && p.progress < 70 && daysLeft < 30;
    }).length
  };
});

const filteredData = computed(() => {
  let result = [...dataList.value];

  if (searchProjectName.value) {
    result = result.filter(p => p.projectName.toLowerCase().includes(searchProjectName.value.toLowerCase()));
  }

  if (searchCustomerName.value) {
    result = result.filter(p => p.customerName.toLowerCase().includes(searchCustomerName.value.toLowerCase()));
  }

  if (filterStatus.value) {
    result = result.filter(p => p.status === filterStatus.value);
  }

  return result;
});

// ==================== 表格列定义 ====================

function formatMoney(amount: number): string {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(0)}万`;
  return amount.toLocaleString(getLocale());
}

const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'projectName',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row)
        },
        row.projectName
      );
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '负责人',
    key: 'managerName',
    width: 90,
    align: 'center'
  },
  {
    title: '进度',
    key: 'progress',
    width: 140,
    render(row) {
      const color = row.progress >= 80 ? '#22c55e' : row.progress >= 50 ? '#3b82f6' : '#f59e0b';
      return h('div', { class: 'flex items-center gap-2' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          height: 6,
          color,
          railColor: '#e5e7eb',
          showIndicator: false,
          style: { width: '80px' }
        }),
        h('span', { class: 'text-xs text-gray-500' }, `${row.progress}%`)
      ]);
    }
  },
  {
    title: '开始日期',
    key: 'startDate',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '截止日期',
    key: 'endDate',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    render(row) {
      const config = statusConfig[row.status];
      return h(
        NTag,
        {
          size: 'small',
          style: { backgroundColor: `${config.color}20`, color: config.color, border: 'none' }
        },
        { default: () => config.label }
      );
    }
  },
  {
    title: '预算/已花',
    key: 'budget',
    width: 120,
    align: 'right',
    render(row) {
      return h('div', { class: 'text-right' }, [
        h('div', { class: 'text-xs text-gray-500' }, `预算: ¥${formatMoney(row.budget)}`),
        h('div', { class: 'text-xs text-orange-500' }, `已花: ¥${formatMoney(row.spentAmount)}`)
      ]);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row) },
          { default: () => '详情' }
        ),
        h(
          NButton,
          { size: 'small', type: 'warning', ghost: true, onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { size: 'small', type: 'error', ghost: true, onClick: () => handleDelete(row) },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

// ==================== 方法 ====================

function openDetail(project: Project) {
  currentProject.value = project;
  detailVisible.value = true;
}

function closeDetail() {
  detailVisible.value = false;
  currentProject.value = null;
}

function handleSearch() {
  pagination.value.page = 1;
  total.value = filteredData.value.length;
}

function handleReset() {
  searchProjectName.value = '';
  searchCustomerName.value = '';
  filterStatus.value = null;
  pagination.value.page = 1;
}

function handleAdd() {
  formData.value = {
    status: 'planning',
    progress: 0,
    budget: 0,
    spentAmount: 0
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(row: Project) {
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

async function handleSave(data: Partial<Project>) {
  if (isEdit.value) {
    const index = dataList.value.findIndex(p => p.id === data.id);
    if (index > -1) {
      dataList.value[index] = { ...dataList.value[index], ...data };
    }
    message.success('修改成功');
  } else {
    const newProject: Project = {
      ...(data as Project),
      id: `p${Date.now()}`,
      members: [],
      milestones: []
    };
    dataList.value.unshift(newProject);
    total.value = dataList.value.length;
    message.success('新建成功');
  }
  formVisible.value = false;
}

function handleDelete(row: Project) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除项目"${row.projectName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      dataList.value = dataList.value.filter(p => p.id !== row.id);
      total.value = dataList.value.length;
      message.success('删除成功');
    }
  });
}

function getMilestoneStatusType(status: string) {
  switch (status) {
    case 'completed':
      return 'success';
    case 'in_progress':
      return 'info';
    case 'overdue':
      return 'error';
    default:
      return 'default';
  }
}

function getMilestoneStatusLabel(status: string) {
  switch (status) {
    case 'completed':
      return '已完成';
    case 'in_progress':
      return '进行中';
    case 'overdue':
      return '已逾期';
    default:
      return '待开始';
  }
}

onMounted(() => {
  // 初始化加载
});
</script>

<template>
  <div class="project-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户项目
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户项目，跟踪项目进度和里程碑</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-1 mb-4 gap-4 lg:grid-cols-4 sm:grid-cols-2">
        <div class="rounded-xl bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-gray-500">项目总数</p>
              <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.total }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-blue-100">
              <NIcon size="20" color="#3b82f6" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="#3b82f6">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </NIcon>
            </div>
          </div>
        </div>

        <div class="rounded-xl bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-gray-500">进行中</p>
              <p class="mt-1 text-2xl text-blue-600 font-bold">{{ stats.inProgress }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-blue-100">
              <NIcon size="20" color="#3b82f6" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="#3b82f6">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </NIcon>
            </div>
          </div>
        </div>

        <div class="rounded-xl bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-gray-500">已完成</p>
              <p class="mt-1 text-2xl text-green-600 font-bold">{{ stats.completed }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-green-100">
              <NIcon size="20" color="#22c55e" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="#22c55e">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </NIcon>
            </div>
          </div>
        </div>

        <div class="rounded-xl bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-gray-500">延期风险</p>
              <p class="mt-1 text-2xl text-orange-600 font-bold">{{ stats.atRisk }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-orange-100">
              <NIcon size="20" color="#f59e0b" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="#f59e0b">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </NIcon>
            </div>
          </div>
        </div>
      </div>

      <!-- 搜索和操作栏 -->
      <div class="mb-4 rounded-xl bg-white p-4 shadow-sm">
        <div class="flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchProjectName"
            placeholder="搜索项目名称..."
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutlined" aria-hidden="true" />
            </template>
          </NInput>
          <NInput
            v-model:value="searchCustomerName"
            placeholder="搜索客户名称..."
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="项目状态"
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon :component="PlusOutlined" aria-hidden="true" />
            </template>
            新建项目
          </NButton>
        </div>
      </div>

      <!-- 数据表格 -->
      <div class="rounded-xl bg-white p-4 shadow-sm">
        <NDataTable
          :columns="columns"
          :data="filteredData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Project) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          @update:page="
            (page: number) => {
              pagination.page = page;
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
            }
          "
        />
      </div>
    </div>

    <!-- 项目详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="项目详情" closable @close="closeDetail">
        <template v-if="currentProject">
          <div class="space-y-6">
            <!-- 基本信息 -->
            <NCard title="基本信息" size="small">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-sm text-gray-500">项目名称</div>
                  <div class="mt-1 text-base font-medium">{{ currentProject.projectName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">客户名称</div>
                  <div class="mt-1 text-base font-medium">{{ currentProject.customerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">负责人</div>
                  <div class="mt-1 text-base font-medium">{{ currentProject.managerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">项目状态</div>
                  <div class="mt-1">
                    <NTag
                      size="small"
                      :style="{
                        backgroundColor: statusConfig[currentProject.status].color + '20',
                        color: statusConfig[currentProject.status].color,
                        border: 'none'
                      }"
                    >
                      {{ statusConfig[currentProject.status].label }}
                    </NTag>
                  </div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">开始日期</div>
                  <div class="mt-1 text-base font-medium">{{ currentProject.startDate }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">截止日期</div>
                  <div class="mt-1 text-base font-medium">{{ currentProject.endDate }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">预算金额</div>
                  <div class="mt-1 text-base text-blue-600 font-medium">¥{{ formatMoney(currentProject.budget) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-sm text-gray-500">已花费</div>
                  <div class="mt-1 text-base text-orange-600 font-medium">
                    ¥{{ formatMoney(currentProject.spentAmount) }}
                  </div>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-sm text-gray-500">项目描述</div>
                  <div class="mt-1 text-base text-gray-700">{{ currentProject.description }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 项目进度 -->
            <NCard title="项目进度" size="small">
              <div class="flex items-center gap-4">
                <div class="flex-1">
                  <NProgress
                    type="line"
                    :percentage="currentProject.progress"
                    :height="12"
                    :color="
                      currentProject.progress >= 80 ? '#22c55e' : currentProject.progress >= 50 ? '#3b82f6' : '#f59e0b'
                    "
                    rail-color="#e5e7eb"
                    :show-indicator="false"
                  />
                </div>
                <span
                  class="text-lg font-bold"
                  :class="
                    currentProject.progress >= 80
                      ? 'text-green-600'
                      : currentProject.progress >= 50
                        ? 'text-blue-600'
                        : 'text-orange-600'
                  "
                >
                  {{ currentProject.progress }}%
                </span>
              </div>
              <div class="mt-2 flex justify-between text-sm text-gray-500">
                <span>已花费 ¥{{ formatMoney(currentProject.spentAmount) }}</span>
                <span>预算 ¥{{ formatMoney(currentProject.budget) }}</span>
              </div>
            </NCard>

            <!-- 团队成员 -->
            <NCard title="团队成员" size="small">
              <div class="flex items-center gap-4">
                <NAvatarGroup :size="36" :max="5">
                  <NAvatar
                    v-for="member in currentProject.members"
                    :key="member.id"
                    round
                    :style="{ backgroundColor: '#3b82f6' }"
                  >
                    {{ member.name.charAt(0) }}
                  </NAvatar>
                </NAvatarGroup>
                <div class="text-sm text-gray-500">共 {{ currentProject.memberCount }} 人</div>
              </div>
              <div class="mt-3 flex flex-wrap gap-2">
                <div
                  v-for="member in currentProject.members"
                  :key="member.id"
                  class="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-sm"
                >
                  <NAvatar round size="small" :style="{ backgroundColor: '#3b82f6' }">
                    {{ member.name.charAt(0) }}
                  </NAvatar>
                  <span>{{ member.name }}</span>
                  <span class="text-xs text-gray-400">{{ member.role }}</span>
                </div>
              </div>
            </NCard>

            <!-- 里程碑 -->
            <NCard title="里程碑" size="small">
              <div v-if="currentProject.milestones.length > 0" class="space-y-3">
                <div
                  v-for="(milestone, index) in currentProject.milestones"
                  :key="milestone.id"
                  class="flex items-center gap-3 rounded-lg p-2 hover:bg-gray-50"
                >
                  <div
                    class="h-6 w-6 flex items-center justify-center rounded-full text-xs font-bold"
                    :class="
                      milestone.status === 'completed'
                        ? 'bg-green-100 text-green-600'
                        : milestone.status === 'in_progress'
                          ? 'bg-blue-100 text-blue-600'
                          : 'bg-gray-100 text-gray-400'
                    "
                  >
                    <NIcon
                      v-if="milestone.status === 'completed'"
                      :component="FlagOutlined"
                      :size="14"
                      aria-hidden="true"
                    />
                    <span v-else>{{ index + 1 }}</span>
                  </div>
                  <div class="flex-1">
                    <div class="text-sm font-medium">{{ milestone.title }}</div>
                    <div class="text-xs text-gray-400">截止: {{ milestone.deadline }}</div>
                  </div>
                  <NTag size="tiny" :type="getMilestoneStatusType(milestone.status) as any">
                    {{ getMilestoneStatusLabel(milestone.status) }}
                  </NTag>
                </div>
              </div>
              <NEmpty v-else description="暂无里程碑" />
            </NCard>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑项目' : '新建项目'"
      style="width: 90%; max-width: 700px"
    >
      <NForm label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="16">
          <NGridItem class="col-span-2">
            <NFormItem label="项目名称" required>
              <NInput v-model:value="formData.projectName" placeholder="请输入项目名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户名称">
              <NInput v-model:value="formData.customerName" placeholder="请输入客户名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人">
              <NInput v-model:value="formData.managerName" placeholder="请输入负责人姓名" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="项目状态">
              <NSelect
                v-model:value="formData.status"
                :options="statusOptions.filter(o => o.value !== null)"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="团队人数">
              <NInputNumber
                v-model:value="formData.memberCount"
                :min="1"
                :max="100"
                style="width: 100%"
                placeholder="人数"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="开始日期">
              <NDatePicker v-model:value="formData.startDate" type="date" style="width: 100%" placeholder="选择日期" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="截止日期">
              <NDatePicker v-model:value="formData.endDate" type="date" style="width: 100%" placeholder="选择日期" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="项目进度">
              <NInputNumber
                v-model:value="formData.progress"
                :min="0"
                :max="100"
                style="width: 100%"
                placeholder="0-100%"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预算金额">
              <NInputNumber
                v-model:value="formData.budget"
                :min="0"
                :precision="0"
                style="width: 100%"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="项目描述">
              <NInput v-model:value="formData.description" type="textarea" :rows="3" placeholder="请输入项目描述" />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <div class="mt-4 flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSave(formData)">保存</NButton>
        </div>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.project-container {
  height: 100%;
  overflow: auto;
}

.col-span-2 {
  grid-column: span 2;
}
</style>
