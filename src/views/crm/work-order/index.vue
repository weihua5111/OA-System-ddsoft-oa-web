<script setup lang="ts">
/**
 * CRM工单管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NPagination,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, UploadFileInfo } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { getLocale } from '@/utils/format';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { demoMode } from '../demo/mode';
defineOptions({ name: 'CrmWorkOrder' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// ==================== 类型定义 ====================

type WorkOrderStatus = 'created' | 'assigned' | 'processing' | 'pending_confirm' | 'completed' | 'cancelled';
type WorkOrderPriority = 'low' | 'medium' | 'high' | 'urgent';
type WorkOrderCategory = 'installation' | 'repair' | 'inspection' | 'consulting' | 'other';

interface WorkOrder {
  id: string;
  orderNo: string;
  customerName: string;
  customerId: string;
  category: WorkOrderCategory;
  title: string;
  description: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  creatorName: string;
  handlerName: string;
  handlerId: string;
  createTime: string;
  assignTime: string;
  completeTime: string;
  images: string[];
  attachments: string[];
  customerRating: number;
  feedback: string;
}

// ==================== Mock数据 ====================

const mockWorkOrders: WorkOrder[] = [
  {
    id: '1',
    orderNo: 'WO20260422001',
    customerName: '北京科技有限公司',
    customerId: 'C001',
    category: 'installation',
    title: '服务器部署安装',
    description: '需要在新机房部署2台Web服务器，包括系统安装、网络配置和应用部署。',
    priority: 'high',
    status: 'processing',
    creatorName: '张三',
    handlerName: '李四',
    handlerId: 'U002',
    createTime: '2026-04-22 09:00:00',
    assignTime: '2026-04-22 09:30:00',
    completeTime: '',
    images: ['https://picsum.photos/200/150?random=1'],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '2',
    orderNo: 'WO20260422002',
    customerName: '上海网络科技',
    customerId: 'C002',
    category: 'repair',
    title: '网络故障排查',
    description: '办公区域网络不稳定，部分电脑无法连接内网。',
    priority: 'urgent',
    status: 'pending_confirm',
    creatorName: '王五',
    handlerName: '赵六',
    handlerId: 'U003',
    createTime: '2026-04-21 14:20:00',
    assignTime: '2026-04-21 14:35:00',
    completeTime: '2026-04-22 10:15:00',
    images: [],
    attachments: ['故障报告.pdf'],
    customerRating: 5,
    feedback: '处理非常及时，问题已解决，非常满意！'
  },
  {
    id: '3',
    orderNo: 'WO20260422003',
    customerName: '广州智能制造',
    customerId: 'C003',
    category: 'inspection',
    title: '年度设备巡检',
    description: '需要对生产车间的10台设备进行年度巡检，包括机械、电气、安全等全面检查。',
    priority: 'medium',
    status: 'assigned',
    creatorName: '孙七',
    handlerName: '周八',
    handlerId: 'U004',
    createTime: '2026-04-20 10:00:00',
    assignTime: '2026-04-20 11:00:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '4',
    orderNo: 'WO20260422004',
    customerName: '深圳创新科技',
    customerId: 'C004',
    category: 'consulting',
    title: '系统升级方案咨询',
    description: '现有系统需要升级到最新版本，希望了解升级方案和注意事项。',
    priority: 'low',
    status: 'completed',
    creatorName: '吴九',
    handlerName: '郑十',
    handlerId: 'U005',
    createTime: '2026-04-19 08:30:00',
    assignTime: '2026-04-19 09:00:00',
    completeTime: '2026-04-20 16:00:00',
    images: [],
    attachments: ['升级方案.docx'],
    customerRating: 4,
    feedback: '方案很专业，期待后续实施。'
  },
  {
    id: '5',
    orderNo: 'WO20260422005',
    customerName: '成都软件园',
    customerId: 'C005',
    category: 'installation',
    title: '监控系统安装调试',
    description: '办公楼宇监控系统安装，包含16个摄像头和存储设备。',
    priority: 'high',
    status: 'created',
    creatorName: '冯十一',
    handlerName: '',
    handlerId: '',
    createTime: '2026-04-22 11:00:00',
    assignTime: '',
    completeTime: '',
    images: ['https://picsum.photos/200/150?random=2', 'https://picsum.photos/200/150?random=3'],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '6',
    orderNo: 'WO20260422006',
    customerName: '杭州电子商务',
    customerId: 'C006',
    category: 'repair',
    title: '数据库性能优化',
    description: '数据库响应缓慢，需要进行性能分析和优化。',
    priority: 'high',
    status: 'processing',
    creatorName: '陈十二',
    handlerName: '林十三',
    handlerId: 'U006',
    createTime: '2026-04-18 15:00:00',
    assignTime: '2026-04-18 15:30:00',
    completeTime: '',
    images: [],
    attachments: ['慢查询日志.log'],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '7',
    orderNo: 'WO20260422007',
    customerName: '武汉医疗科技',
    customerId: 'C007',
    category: 'other',
    title: '会议室设备调试',
    description: '新会议室的投影仪和音响系统需要调试。',
    priority: 'low',
    status: 'completed',
    creatorName: '杨十四',
    handlerName: '黄十五',
    handlerId: 'U007',
    createTime: '2026-04-17 09:00:00',
    assignTime: '2026-04-17 09:15:00',
    completeTime: '2026-04-17 11:30:00',
    images: [],
    attachments: [],
    customerRating: 5,
    feedback: '调试很专业，设备使用正常。'
  },
  {
    id: '8',
    orderNo: 'WO20260422008',
    customerName: '南京工业集团',
    customerId: 'C008',
    category: 'inspection',
    title: '消防安全检查',
    description: '按照消防法规要求，进行年度消防安全检查。',
    priority: 'medium',
    status: 'pending_confirm',
    creatorName: '许十六',
    handlerName: '何十七',
    handlerId: 'U008',
    createTime: '2026-04-16 10:00:00',
    assignTime: '2026-04-16 10:30:00',
    completeTime: '2026-04-21 17:00:00',
    images: ['https://picsum.photos/200/150?random=4'],
    attachments: ['消防检查报告.pdf'],
    customerRating: 4,
    feedback: '检查细致，发现了几个隐患点。'
  },
  {
    id: '9',
    orderNo: 'WO20260422009',
    customerName: '西安能源公司',
    customerId: 'C009',
    category: 'installation',
    title: 'UPS不间断电源安装',
    description: '机房需要安装新的UPS电源系统，确保服务器稳定运行。',
    priority: 'urgent',
    status: 'processing',
    creatorName: '罗十八',
    handlerName: '胡十九',
    handlerId: 'U009',
    createTime: '2026-04-15 08:00:00',
    assignTime: '2026-04-15 08:20:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '10',
    orderNo: 'WO20260422010',
    customerName: '天津港务集团',
    customerId: 'C010',
    category: 'repair',
    title: '门禁系统故障修复',
    description: '大楼门禁系统部分读卡器失灵，需要更换和调试。',
    priority: 'medium',
    status: 'cancelled',
    creatorName: '高峰',
    handlerName: '刘洋',
    handlerId: 'U010',
    createTime: '2026-04-14 14:00:00',
    assignTime: '2026-04-14 14:30:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '11',
    orderNo: 'WO20260422011',
    customerName: '苏州工业园区',
    customerId: 'C011',
    category: 'consulting',
    title: '智能化改造方案',
    description: '工厂智能化改造的初步方案咨询和预算评估。',
    priority: 'medium',
    status: 'assigned',
    creatorName: '李明',
    handlerName: '张伟',
    handlerId: 'U011',
    createTime: '2026-04-13 10:00:00',
    assignTime: '2026-04-13 11:00:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '12',
    orderNo: 'WO20260422012',
    customerName: '青岛海洋研究',
    customerId: 'C012',
    category: 'installation',
    title: '实验室网络建设',
    description: '新建实验室的局域网建设和设备接入。',
    priority: 'high',
    status: 'completed',
    creatorName: '王芳',
    handlerName: '赵强',
    handlerId: 'U012',
    createTime: '2026-04-12 09:00:00',
    assignTime: '2026-04-12 09:30:00',
    completeTime: '2026-04-18 18:00:00',
    images: [],
    attachments: ['网络拓扑图.vsd'],
    customerRating: 5,
    feedback: '网络质量很好，完全满足需求。'
  },
  {
    id: '13',
    orderNo: 'WO20260422013',
    customerName: '重庆物流公司',
    customerId: 'C013',
    category: 'repair',
    title: '货架条码扫描异常',
    description: '仓库货架的条码扫描系统部分标签无法识别。',
    priority: 'low',
    status: 'processing',
    creatorName: '陈军',
    handlerName: '周琳',
    handlerId: 'U013',
    createTime: '2026-04-11 16:00:00',
    assignTime: '2026-04-11 16:20:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '14',
    orderNo: 'WO20260422014',
    customerName: '福州制造业',
    customerId: 'C014',
    category: 'inspection',
    title: '设备预防性维护',
    description: '按照维护计划，对生产设备进行预防性检查和保养。',
    priority: 'medium',
    status: 'pending_confirm',
    creatorName: '吴磊',
    handlerName: '郑浩',
    handlerId: 'U014',
    createTime: '2026-04-10 08:00:00',
    assignTime: '2026-04-10 08:30:00',
    completeTime: '2026-04-15 17:30:00',
    images: [],
    attachments: [],
    customerRating: 4,
    feedback: '保养很到位，设备运行平稳。'
  },
  {
    id: '15',
    orderNo: 'WO20260422015',
    customerName: '长沙网络服务',
    customerId: 'C015',
    category: 'other',
    title: '办公软件授权续费',
    description: '办公软件的年度授权即将到期，需要续费处理。',
    priority: 'low',
    status: 'completed',
    creatorName: '孙静',
    handlerName: '马超',
    handlerId: 'U015',
    createTime: '2026-04-09 10:00:00',
    assignTime: '2026-04-09 10:15:00',
    completeTime: '2026-04-09 14:00:00',
    images: [],
    attachments: [],
    customerRating: 5,
    feedback: '续费流程顺畅，服务很好。'
  },
  {
    id: '16',
    orderNo: 'WO20260422016',
    customerName: '南昌建设集团',
    customerId: 'C016',
    category: 'installation',
    title: '视频会议系统部署',
    description: '总部和分公司之间视频会议系统的安装调试。',
    priority: 'medium',
    status: 'created',
    creatorName: '冯磊',
    handlerName: '',
    handlerId: '',
    createTime: '2026-04-22 13:00:00',
    assignTime: '',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '17',
    orderNo: 'WO20260422017',
    customerName: '昆明旅游集团',
    customerId: 'C017',
    category: 'consulting',
    title: 'WiFi覆盖方案',
    description: '景区WiFi全覆盖的方案设计和预算评估。',
    priority: 'low',
    status: 'assigned',
    creatorName: '钱伟',
    handlerName: '孙涛',
    handlerId: 'U016',
    createTime: '2026-04-08 11:00:00',
    assignTime: '2026-04-08 13:00:00',
    completeTime: '',
    images: ['https://picsum.photos/200/150?random=5'],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '18',
    orderNo: 'WO20260422018',
    customerName: '兰州能源',
    customerId: 'C018',
    category: 'repair',
    title: '空调系统故障',
    description: '机房空调不制冷，需要紧急维修。',
    priority: 'urgent',
    status: 'processing',
    creatorName: '徐鹏',
    handlerName: '韩冰',
    handlerId: 'U017',
    createTime: '2026-04-07 07:00:00',
    assignTime: '2026-04-07 07:30:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '19',
    orderNo: 'WO20260422019',
    customerName: '郑州制造',
    customerId: 'C019',
    category: 'inspection',
    title: '电气安全检测',
    description: '车间电气设备的安全检测和隐患排查。',
    priority: 'high',
    status: 'pending_confirm',
    creatorName: '朱华',
    handlerName: '姜涛',
    handlerId: 'U018',
    createTime: '2026-04-06 09:00:00',
    assignTime: '2026-04-06 09:30:00',
    completeTime: '2026-04-10 16:00:00',
    images: [],
    attachments: ['电气检测报告.pdf'],
    customerRating: 5,
    feedback: '非常专业，发现并解决了多个安全隐患。'
  },
  {
    id: '20',
    orderNo: 'WO20260422020',
    customerName: '海口贸易',
    customerId: 'C020',
    category: 'installation',
    title: 'POS系统安装',
    description: '门店POS收银系统的安装和培训。',
    priority: 'medium',
    status: 'completed',
    creatorName: '谢军',
    handlerName: '卢刚',
    handlerId: 'U019',
    createTime: '2026-04-05 10:00:00',
    assignTime: '2026-04-05 10:30:00',
    completeTime: '2026-04-06 15:00:00',
    images: [],
    attachments: ['使用手册.pdf'],
    customerRating: 4,
    feedback: '培训很详细，员工已掌握操作。'
  },
  {
    id: '21',
    orderNo: 'WO20260422021',
    customerName: '石家庄物流',
    customerId: 'C021',
    category: 'other',
    title: '车辆GPS安装',
    description: '运输车辆GPS定位系统的安装和调试。',
    priority: 'low',
    status: 'assigned',
    creatorName: '贺磊',
    handlerName: '田伟',
    handlerId: 'U020',
    createTime: '2026-04-22 08:00:00',
    assignTime: '2026-04-22 08:30:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  },
  {
    id: '22',
    orderNo: 'WO20260422022',
    customerName: '太原矿业',
    customerId: 'C022',
    category: 'repair',
    title: '井下通信设备',
    description: '矿井通信设备故障，需要紧急维修。',
    priority: 'urgent',
    status: 'processing',
    creatorName: '丁伟',
    handlerName: '熊杰',
    handlerId: 'U021',
    createTime: '2026-04-04 06:00:00',
    assignTime: '2026-04-04 06:30:00',
    completeTime: '',
    images: [],
    attachments: [],
    customerRating: 0,
    feedback: ''
  }
];

// 合同Mock数据（按客户ID关联）
const mockContracts = [
  {
    id: 'CT001',
    contractNo: 'HT-2026-001',
    name: '年度服务合同',
    customerId: 'C001',
    amount: 50000,
    status: 'effective'
  },
  {
    id: 'CT002',
    contractNo: 'HT-2026-002',
    name: '设备采购合同',
    customerId: 'C001',
    amount: 120000,
    status: 'effective'
  },
  {
    id: 'CT003',
    contractNo: 'HT-2026-003',
    name: '运维服务合同',
    customerId: 'C002',
    amount: 36000,
    status: 'effective'
  },
  {
    id: 'CT004',
    contractNo: 'HT-2026-004',
    name: '系统集成合同',
    customerId: 'C003',
    amount: 200000,
    status: 'effective'
  },
  {
    id: 'CT005',
    contractNo: 'HT-2025-005',
    name: '技术咨询合同',
    customerId: 'C004',
    amount: 80000,
    status: 'expired'
  },
  {
    id: 'CT006',
    contractNo: 'HT-2026-006',
    name: '监控安装合同',
    customerId: 'C005',
    amount: 150000,
    status: 'effective'
  },
  {
    id: 'CT007',
    contractNo: 'HT-2026-007',
    name: '数据库优化合同',
    customerId: 'C006',
    amount: 45000,
    status: 'effective'
  },
  {
    id: 'CT008',
    contractNo: 'HT-2025-008',
    name: '设备维保合同',
    customerId: 'C007',
    amount: 20000,
    status: 'expired'
  },
  {
    id: 'CT009',
    contractNo: 'HT-2026-009',
    name: '消防检测合同',
    customerId: 'C008',
    amount: 30000,
    status: 'effective'
  },
  {
    id: 'CT010',
    contractNo: 'HT-2026-010',
    name: 'UPS安装合同',
    customerId: 'C009',
    amount: 95000,
    status: 'effective'
  },
  {
    id: 'CT011',
    contractNo: 'HT-2026-011',
    name: '门禁系统合同',
    customerId: 'C010',
    amount: 55000,
    status: 'effective'
  },
  {
    id: 'CT012',
    contractNo: 'HT-2026-012',
    name: '智能化改造合同',
    customerId: 'C011',
    amount: 300000,
    status: 'effective'
  },
  {
    id: 'CT013',
    contractNo: 'HT-2026-013',
    name: '网络建设合同',
    customerId: 'C012',
    amount: 180000,
    status: 'effective'
  },
  {
    id: 'CT014',
    contractNo: 'HT-2026-014',
    name: '条码系统合同',
    customerId: 'C013',
    amount: 28000,
    status: 'effective'
  },
  {
    id: 'CT015',
    contractNo: 'HT-2026-015',
    name: '设备维护合同',
    customerId: 'C014',
    amount: 42000,
    status: 'effective'
  },
  {
    id: 'CT016',
    contractNo: 'HT-2026-016',
    name: '软件授权合同',
    customerId: 'C015',
    amount: 65000,
    status: 'effective'
  },
  {
    id: 'CT017',
    contractNo: 'HT-2026-017',
    name: '视频会议合同',
    customerId: 'C016',
    amount: 75000,
    status: 'effective'
  },
  {
    id: 'CT018',
    contractNo: 'HT-2026-018',
    name: 'WiFi覆盖合同',
    customerId: 'C017',
    amount: 88000,
    status: 'effective'
  },
  {
    id: 'CT019',
    contractNo: 'HT-2026-019',
    name: '空调维修合同',
    customerId: 'C018',
    amount: 32000,
    status: 'effective'
  },
  {
    id: 'CT020',
    contractNo: 'HT-2026-020',
    name: '电气检测合同',
    customerId: 'C019',
    amount: 38000,
    status: 'effective'
  },
  {
    id: 'CT021',
    contractNo: 'HT-2026-021',
    name: 'POS系统合同',
    customerId: 'C020',
    amount: 48000,
    status: 'effective'
  },
  {
    id: 'CT022',
    contractNo: 'HT-2026-022',
    name: 'GPS安装合同',
    customerId: 'C021',
    amount: 22000,
    status: 'effective'
  },
  {
    id: 'CT023',
    contractNo: 'HT-2026-023',
    name: '通信设备合同',
    customerId: 'C022',
    amount: 130000,
    status: 'effective'
  }
];

// 根据选中的客户ID获取关联合同选项
const contractOptions = computed(() => {
  if (!createForm.value.customerId) return [];
  return mockContracts
    .filter(c => c.customerId === createForm.value.customerId)
    .map(c => ({ label: `${c.contractNo} - ${c.name}`, value: c.id }));
});

// 客户列表
const customerOptions = mockWorkOrders.reduce(
  (acc, wo) => {
    if (!acc.find(c => c.value === wo.customerId)) {
      acc.push({ label: wo.customerName, value: wo.customerId });
    }
    return acc;
  },
  [] as { label: string; value: string }[]
);

// 员工列表
const employeeOptions = [
  { label: '李四', value: 'U002' },
  { label: '赵六', value: 'U003' },
  { label: '周八', value: 'U004' },
  { label: '郑十', value: 'U005' },
  { label: '林十三', value: 'U006' },
  { label: '黄十五', value: 'U007' },
  { label: '何十七', value: 'U008' },
  { label: '胡十九', value: 'U009' },
  { label: '刘洋', value: 'U010' },
  { label: '张伟', value: 'U011' }
];

// ==================== 状态定义 ====================

const loading = ref(false);
const dataList = ref<WorkOrder[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 筛选条件
const searchKeyword = ref('');
const filterCategory = ref<WorkOrderCategory | null>(null);
const filterPriority = ref<WorkOrderPriority | null>(null);
const filterStatus = ref<WorkOrderStatus | null>(null);
const filterHandler = ref<string | null>(null);

// 详情抽屉
const detailVisible = ref(false);
const currentOrder = ref<WorkOrder | null>(null);

// 创建工单抽屉
const createVisible = ref(false);
const createForm = ref({
  customerId: '',
  contractId: '',
  category: 'other' as WorkOrderCategory,
  title: '',
  description: '',
  priority: 'medium' as WorkOrderPriority,
  handlerId: '',
  attachments: [] as string[]
});

// 附件上传
const uploadFileList = ref<UploadFileInfo[]>([]);
const uploading = ref(false);

function handleUploadFinish({ file }: { file: UploadFileInfo }) {
  // 模拟上传成功，返回文件URL
  const url = `https://picsum.photos/seed/${Date.now()}/400/300`;
  const idx = uploadFileList.value.findIndex(f => f.id === file.id);
  if (idx !== -1) {
    uploadFileList.value[idx] = { ...uploadFileList.value[idx], url, status: 'finished' };
  }
  createForm.value.attachments = uploadFileList.value
    .filter(f => f.status === 'finished' && f.url)
    .map(f => f.url as string);
  message.success(`${file.name} 上传成功`);
  return false;
}

function handleUploadRemove({ file }: { file: UploadFileInfo }) {
  uploadFileList.value = uploadFileList.value.filter(f => f.id !== file.id);
  createForm.value.attachments = uploadFileList.value
    .filter(f => f.status === 'finished' && f.url)
    .map(f => f.url as string);
}

// 分配负责人
const assignVisible = ref(false);
const assignForm = ref({
  orderId: '',
  handlerId: ''
});

// ==================== 选项定义 ====================

const categoryOptions = [
  { label: '安装服务', value: 'installation' },
  { label: '维修服务', value: 'repair' },
  { label: '巡检服务', value: 'inspection' },
  { label: '咨询服务', value: 'consulting' },
  { label: '其他服务', value: 'other' }
];

const priorityOptions = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' },
  { label: '紧急', value: 'urgent' }
];

const statusOptions = [
  { label: '已创建', value: 'created' },
  { label: '已分配', value: 'assigned' },
  { label: '处理中', value: 'processing' },
  { label: '待确认', value: 'pending_confirm' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

// ==================== 计算属性 ====================

const statusLabels: Record<WorkOrderStatus, string> = {
  created: '已创建',
  assigned: '已分配',
  processing: '处理中',
  pending_confirm: '待确认',
  completed: '已完成',
  cancelled: '已取消'
};

const priorityLabels: Record<WorkOrderPriority, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急'
};

const categoryLabels: Record<WorkOrderCategory, string> = {
  installation: '安装服务',
  repair: '维修服务',
  inspection: '巡检服务',
  consulting: '咨询服务',
  other: '其他服务'
};

const priorityColors: Record<WorkOrderPriority, { bg: string; text: string }> = {
  low: { bg: '#dbeafe', text: '#2563eb' },
  medium: { bg: '#fef3c7', text: '#d97706' },
  high: { bg: '#fed7aa', text: '#ea580c' },
  urgent: { bg: '#fee2e2', text: '#dc2626' }
};

const statusColors: Record<WorkOrderStatus, { bg: string; text: string }> = {
  created: { bg: '#e5e7eb', text: '#6b7280' },
  assigned: { bg: '#dbeafe', text: '#2563eb' },
  processing: { bg: '#fef3c7', text: '#d97706' },
  pending_confirm: { bg: '#e0e7ff', text: '#4f46e5' },
  completed: { bg: '#dcfce7', text: '#16a34a' },
  cancelled: { bg: '#f3f4f6', text: '#9ca3af' }
};

// 统计数据
const stats = computed(() => {
  const list = demoMode.value ? mockWorkOrders : [];
  return {
    total: list.length,
    pendingAssign: list.filter(w => w.status === 'created').length,
    processing: list.filter(w => w.status === 'processing' || w.status === 'assigned').length,
    pendingConfirm: list.filter(w => w.status === 'pending_confirm').length,
    completed: list.filter(w => w.status === 'completed').length
  };
});

// ==================== 表格列定义 ====================

const columns: DataTableColumns<WorkOrder> = [
  {
    title: '工单编号',
    key: 'orderNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '工单标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '工单分类',
    key: 'category',
    width: 100,
    render(row) {
      return categoryLabels[row.category];
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render(row) {
      const colors = priorityColors[row.priority];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: colors.bg, color: colors.text }
        },
        { default: () => priorityLabels[row.priority] }
      );
    }
  },
  {
    title: '负责人',
    key: 'handlerName',
    width: 90,
    render(row) {
      return row.handlerName || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render(row) {
      const colors = statusColors[row.status];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: colors.bg, color: colors.text }
        },
        { default: () => statusLabels[row.status] }
      );
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    render(row) {
      return row.createTime.substring(0, 16);
    }
  },
  {
    title: '客户评分',
    key: 'customerRating',
    width: 100,
    render(row) {
      if (row.customerRating === 0) return '-';
      const stars = '★'.repeat(row.customerRating) + '☆'.repeat(5 - row.customerRating);
      return h('span', { class: 'text-yellow-500' }, stars);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 230,
    fixed: 'right',
    render(row) {
      const buttons = [];

      if (row.status === 'created') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              ghost: true,
              onClick: () => openAssign(row)
            },
            { default: () => '分配' }
          )
        );
      }

      if (row.status === 'assigned' || row.status === 'processing') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'warning',
              ghost: true,
              onClick: () => handleProcess(row)
            },
            { default: () => '处理中' }
          )
        );
      }

      if (row.status === 'processing') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              ghost: true,
              onClick: () => handleComplete(row)
            },
            { default: () => '完成' }
          )
        );
      }

      if (row.status === 'pending_confirm') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              ghost: true,
              onClick: () => confirmComplete(row)
            },
            { default: () => '确认' }
          )
        );
      }

      if (row.status !== 'completed' && row.status !== 'cancelled') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'error',
              ghost: true,
              onClick: () => handleCancel(row)
            },
            { default: () => '取消' }
          )
        );
      }

      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => openDetail(row)
          },
          { default: () => '详情' }
        )
      );

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
];

// ==================== 数据加载 ====================

function loadData() {
  loading.value = true;
  try {
    // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（工单接口尚未接入后台）
    let filtered = demoMode.value ? [...mockWorkOrders] : [];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        w => w.orderNo.toLowerCase().includes(keyword) || w.title.toLowerCase().includes(keyword)
      );
    }

    if (filterCategory.value) {
      filtered = filtered.filter(w => w.category === filterCategory.value);
    }

    if (filterPriority.value) {
      filtered = filtered.filter(w => w.priority === filterPriority.value);
    }

    if (filterStatus.value) {
      filtered = filtered.filter(w => w.status === filterStatus.value);
    }

    if (filterHandler.value) {
      filtered = filtered.filter(w => w.handlerId === filterHandler.value);
    }

    total.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    dataList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } finally {
    loading.value = false;
  }
}

// ==================== 搜索和重置 ====================

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterCategory.value = null;
  filterPriority.value = null;
  filterStatus.value = null;
  filterHandler.value = null;
  pagination.value.page = 1;
  loadData();
}

// ==================== 工单操作 ====================

function openDetail(order: WorkOrder) {
  currentOrder.value = order;
  detailVisible.value = true;
}

function openCreate() {
  createForm.value = {
    customerId: '',
    contractId: '',
    category: 'other',
    title: '',
    description: '',
    priority: 'medium',
    handlerId: '',
    attachments: []
  };
  uploadFileList.value = [];
  createVisible.value = true;
}

async function handleCreate() {
  if (!createForm.value.customerId || !createForm.value.title) {
    message.warning('请填写必填项');
    return;
  }

  try {
    await new Promise<void>(resolve => setTimeout(resolve, 500));
    message.success('工单创建成功');
    createVisible.value = false;
    loadData();
  } catch {
    message.error('创建失败');
  }
}

function openAssign(order: WorkOrder) {
  assignForm.value = {
    orderId: order.id,
    handlerId: ''
  };
  assignVisible.value = true;
}

async function handleAssign() {
  if (!assignForm.value.handlerId) {
    message.warning('请选择负责人');
    return;
  }

  try {
    await new Promise<void>(resolve => setTimeout(resolve, 300));
    message.success('工单分配成功');
    assignVisible.value = false;
    loadData();
  } catch {
    message.error('分配失败');
  }
}

function handleProcess(order: WorkOrder) {
  const index = mockWorkOrders.findIndex(w => w.id === order.id);
  if (index !== -1) {
    mockWorkOrders[index].status = 'processing';
    message.info('工单已标记为处理中');
    loadData();
  }
}

function handleComplete(order: WorkOrder) {
  dialog.info({
    title: '完成工单',
    content: '确认该工单已完成，等待客户确认？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      const index = mockWorkOrders.findIndex(w => w.id === order.id);
      if (index !== -1) {
        mockWorkOrders[index].status = 'pending_confirm';
        mockWorkOrders[index].completeTime = new Date().toLocaleString(getLocale());
        message.success('工单已完成，等待客户确认');
        loadData();
      }
    }
  });
}

function confirmComplete(order: WorkOrder) {
  dialog.info({
    title: '确认完成',
    content: '客户已确认工单完成？',
    positiveText: '确认完成',
    negativeText: '待评价',
    onPositiveClick: () => {
      const index = mockWorkOrders.findIndex(w => w.id === order.id);
      if (index !== -1) {
        mockWorkOrders[index].status = 'completed';
        mockWorkOrders[index].customerRating = 5;
        mockWorkOrders[index].feedback = '服务满意，五星好评！';
        message.success('工单已确认完成');
        loadData();
      }
    },
    onNegativeClick: () => {
      message.info('等待客户评价');
    }
  });
}

function handleCancel(order: WorkOrder) {
  dialog.warning({
    title: '取消工单',
    content: `确定要取消工单"${order.orderNo}"吗？`,
    positiveText: '确认取消',
    negativeText: '返回',
    onPositiveClick: () => {
      const index = mockWorkOrders.findIndex(w => w.id === order.id);
      if (index !== -1) {
        mockWorkOrders[index].status = 'cancelled';
        message.success('工单已取消');
        loadData();
      }
    }
  });
}

// 获取状态时间线
function getStatusTimeline(order: WorkOrder) {
  const timeline = [
    { status: 'created', label: '工单创建', time: order.createTime, color: '#6b7280' },
    { status: 'assigned', label: '分配负责人', time: order.assignTime, color: '#2563eb' }
  ];

  if (order.status === 'processing' || order.status === 'pending_confirm' || order.status === 'completed') {
    timeline.push({ status: 'processing', label: '开始处理', time: order.assignTime, color: '#d97706' });
  }

  if (order.status === 'pending_confirm' || order.status === 'completed') {
    timeline.push({ status: 'pending_confirm', label: '工单完成', time: order.completeTime, color: '#4f46e5' });
  }

  if (order.status === 'completed') {
    timeline.push({ status: 'completed', label: '客户确认', time: order.completeTime, color: '#16a34a' });
  }

  if (order.status === 'cancelled') {
    timeline.push({
      status: 'cancelled',
      label: '工单取消',
      time: new Date().toLocaleString(getLocale()),
      color: '#9ca3af'
    });
  }

  return timeline;
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="workorder-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          工单管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户服务工单，跟踪处理进度</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-5">
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <div class="text-sm text-gray-500">工单总数</div>
          <div class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.total }}</div>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <div class="text-sm text-gray-500">待分配</div>
          <div class="mt-1 text-2xl text-orange-600 font-bold">{{ stats.pendingAssign }}</div>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <div class="text-sm text-gray-500">处理中</div>
          <div class="mt-1 text-2xl text-blue-600 font-bold">{{ stats.processing }}</div>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <div class="text-sm text-gray-500">待确认</div>
          <div class="mt-1 text-2xl text-indigo-600 font-bold">{{ stats.pendingConfirm }}</div>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <div class="text-sm text-gray-500">已完成</div>
          <div class="mt-1 text-2xl text-green-600 font-bold">{{ stats.completed }}</div>
        </div>
      </div>

      <!-- 主内容卡片 -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="按工单编号、标题搜索..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterCategory"
            :options="categoryOptions"
            placeholder="工单分类"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterPriority"
            :options="priorityOptions"
            placeholder="优先级"
            clearable
            style="width: 100px"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="状态"
            clearable
            style="width: 110px"
          />
          <NSelect
            v-model:value="filterHandler"
            :options="employeeOptions"
            placeholder="负责人"
            filterable
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="openCreate">创建工单</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: WorkOrder) => row.id"
          striped
          scroll-x="1500"
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />

        <!-- 空状态 -->
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无工单数据" class="py-8" />
      </div>
    </div>

    <!-- 创建工单抽屉 -->
    <NDrawer v-model:show="createVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="创建工单" closable>
        <div class="px-2">
          <NForm :model="createForm" label-placement="top">
            <!-- 第一行：三列布局（工单标题+优先级） -->
            <div class="grid grid-cols-3 gap-x-6 gap-y-2">
              <!-- 工单标题 -->
              <NFormItem label="工单标题" required class="col-span-2">
                <NInput v-model:value="createForm.title" placeholder="请输入工单标题" :maxlength="100" show-count />
              </NFormItem>

              <!-- 优先级 -->
              <NFormItem label="优先级" required>
                <NRadioGroup v-model:value="createForm.priority" class="flex flex-wrap gap-2">
                  <NRadio value="low">低</NRadio>
                  <NRadio value="medium">中</NRadio>
                  <NRadio value="high">高</NRadio>
                  <NRadio value="urgent">紧急</NRadio>
                </NRadioGroup>
              </NFormItem>
            </div>

            <!-- 第二行：四列布局（客户名称+相关合同+工单分类+负责人） -->
            <div class="grid grid-cols-4 gap-x-6 gap-y-2">
              <!-- 客户名称 -->
              <NFormItem label="客户名称" required>
                <NSelect
                  v-model:value="createForm.customerId"
                  :options="customerOptions"
                  placeholder="请选择客户"
                  filterable
                />
              </NFormItem>

              <!-- 相关合同 -->
              <NFormItem label="相关合同">
                <NSelect
                  v-model:value="createForm.contractId"
                  :options="contractOptions"
                  placeholder="可搜索关联合同"
                  filterable
                  clearable
                  :disabled="!createForm.customerId"
                />
              </NFormItem>

              <!-- 工单分类 -->
              <NFormItem label="工单分类" required>
                <NSelect v-model:value="createForm.category" :options="categoryOptions" placeholder="请选择分类" />
              </NFormItem>

              <!-- 责任人 -->
              <NFormItem label="责任人">
                <NSelect
                  v-model:value="createForm.handlerId"
                  :options="employeeOptions"
                  placeholder="请选择责任人（可选）"
                  filterable
                  clearable
                />
              </NFormItem>
            </div>

            <!-- 第三行：工单描述（通栏） -->
            <div>
              <NFormItem label="工单描述">
                <RichTextEditor v-model="createForm.description" placeholder="请详细描述工单内容..." :height="180" />
              </NFormItem>
            </div>

            <!-- 第四行：附件上传 -->
            <div>
              <NFormItem label="附件上传">
                <NUpload
                  v-model:file-list="uploadFileList"
                  multiple
                  :max="10"
                  :on-finish="handleUploadFinish"
                  :on-remove="handleUploadRemove"
                >
                  <NButton quaternary size="small">
                    <template #icon>
                      <Icon icon="ion:-attach-outline" aria-hidden="true" />
                    </template>
                    添加附件
                  </NButton>
                </NUpload>
              </NFormItem>
            </div>
          </NForm>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="createVisible = false">取消</NButton>
            <NButton type="primary" @click="handleCreate">创建</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 分配负责人抽屉 -->
    <NDrawer v-model:show="assignVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="分配负责人" closable>
        <div class="px-2">
          <NForm :model="assignForm" label-placement="top">
            <NFormItem label="负责人" required>
              <NSelect
                v-model:value="assignForm.handlerId"
                :options="employeeOptions"
                placeholder="请选择负责人"
                filterable
              />
            </NFormItem>
          </NForm>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="assignVisible = false">取消</NButton>
            <NButton type="primary" @click="handleAssign">确认分配</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 工单详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent v-if="currentOrder" :title="`工单详情 - ${currentOrder.orderNo}`" closable>
        <div class="px-2">
          <!-- 基本信息 -->
          <div class="mb-6">
            <h3 class="mb-3 border-b pb-2 text-base text-gray-800 font-semibold">基本信息</h3>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <span class="text-sm text-gray-500">工单编号：</span>
                <span class="text-gray-800">{{ currentOrder.orderNo }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">工单分类：</span>
                <NTag size="small">{{ categoryLabels[currentOrder.category] }}</NTag>
              </div>
              <div>
                <span class="text-sm text-gray-500">优先级：</span>
                <NTag
                  size="small"
                  :style="{
                    backgroundColor: priorityColors[currentOrder.priority].bg,
                    color: priorityColors[currentOrder.priority].text
                  }"
                >
                  {{ priorityLabels[currentOrder.priority] }}
                </NTag>
              </div>
              <div>
                <span class="text-sm text-gray-500">状态：</span>
                <NTag
                  size="small"
                  :style="{
                    backgroundColor: statusColors[currentOrder.status].bg,
                    color: statusColors[currentOrder.status].text
                  }"
                >
                  {{ statusLabels[currentOrder.status] }}
                </NTag>
              </div>
              <div>
                <span class="text-sm text-gray-500">创建人：</span>
                <span class="text-gray-800">{{ currentOrder.creatorName }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">负责人：</span>
                <span class="text-gray-800">{{ currentOrder.handlerName || '-' }}</span>
              </div>
            </div>
          </div>

          <!-- 客户信息 -->
          <div class="mb-6">
            <h3 class="mb-3 border-b pb-2 text-base text-gray-800 font-semibold">客户信息</h3>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <span class="text-sm text-gray-500">客户名称：</span>
                <span class="text-gray-800">{{ currentOrder.customerName }}</span>
              </div>
            </div>
          </div>

          <!-- 工单内容 -->
          <div class="mb-6">
            <h3 class="mb-3 border-b pb-2 text-base text-gray-800 font-semibold">工单内容</h3>
            <div class="rounded-lg bg-gray-50 p-4">
              <div class="mb-2 text-gray-800 font-medium">{{ currentOrder.title }}</div>
              <div class="whitespace-pre-wrap text-sm text-gray-600">{{ currentOrder.description || '暂无描述' }}</div>

              <!-- 图片 -->
              <div v-if="currentOrder.images.length > 0" class="mt-4">
                <div class="mb-2 text-sm text-gray-500">附件图片：</div>
                <NImageGroup>
                  <NSpace>
                    <NImage
                      v-for="(img, idx) in currentOrder.images"
                      :key="idx"
                      :src="img"
                      width="100"
                      height="100"
                      object-fit="cover"
                      class="cursor-pointer rounded hover:opacity-80"
                    />
                  </NSpace>
                </NImageGroup>
              </div>

              <!-- 附件 -->
              <div v-if="currentOrder.attachments.length > 0" class="mt-4">
                <div class="mb-2 text-sm text-gray-500">文件附件：</div>
                <div class="flex flex-wrap gap-2">
                  <div
                    v-for="(file, idx) in currentOrder.attachments"
                    :key="idx"
                    class="cursor-pointer border rounded bg-white px-3 py-1 text-sm text-blue-600 hover:bg-blue-50"
                  >
                    {{ file }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 时间线 -->
          <div class="mb-6">
            <h3 class="mb-3 border-b pb-2 text-base text-gray-800 font-semibold">处理进度</h3>
            <NTimeline>
              <NTimelineItem
                v-for="(item, idx) in getStatusTimeline(currentOrder)"
                :key="idx"
                :color="item.color"
                :title="item.label"
                :content="item.time"
              />
            </NTimeline>
          </div>

          <!-- 客户评价 -->
          <div v-if="currentOrder.customerRating > 0" class="mb-6">
            <h3 class="mb-3 border-b pb-2 text-base text-gray-800 font-semibold">客户评价</h3>
            <div class="rounded-lg bg-yellow-50 p-4">
              <div class="mb-2 flex items-center gap-2">
                <span class="text-sm text-gray-600">评分：</span>
                <span class="text-lg text-yellow-500">
                  {{ '★'.repeat(currentOrder.customerRating) }}{{ '☆'.repeat(5 - currentOrder.customerRating) }}
                </span>
              </div>
              <div v-if="currentOrder.feedback" class="text-sm text-gray-700">
                {{ currentOrder.feedback }}
              </div>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="detailVisible = false">关闭</NButton>
            <NButton
              v-if="currentOrder.status === 'created'"
              type="primary"
              @click="
                () => {
                  detailVisible = false;
                  openAssign(currentOrder!);
                }
              "
            >
              分配负责人
            </NButton>
            <NButton
              v-if="currentOrder.status === 'pending_confirm'"
              type="success"
              @click="
                () => {
                  detailVisible = false;
                  confirmComplete(currentOrder!);
                }
              "
            >
              确认完成
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.workorder-container {
  height: 100%;
  overflow: auto;
  background: var(--hover-bg-color);
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}

:deep(.n-drawer-body) {
  padding: 0;
}
</style>
