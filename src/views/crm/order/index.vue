<script setup lang="ts">
/**
 * 客户订单页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGrid,
  NGridItem,
  NInput,
  NScrollbar,
  NSelect,
  NSpace,
  NStep,
  NSteps,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import OrderForm from '../components/OrderForm.vue';
import { demoMode } from '../demo/mode';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

/* ================ Types ================ */
type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'completed' | 'cancelled' | 'refunded';
type PaymentStatus = 'unpaid' | 'paid' | 'refunding' | 'refunded';

interface OrderItem {
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface Order {
  id: string;
  orderNo: string;
  customerName: string;
  customerId: string;
  orderDate: string;
  deliveryDate: string;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  createBy: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  remark: string;
  timeline: Array<{ time: string; title: string; content: string; type: 'default' | 'success' | 'warning' | 'error' }>;
}

/* ================ Constants ================ */
const OrderStatusMap: Record<
  OrderStatus,
  { label: string; color: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待处理', color: '#f59e0b', type: 'warning' },
  paid: { label: '已付款', color: '#3b82f6', type: 'info' },
  shipped: { label: '已发货', color: '#8b5cf6', type: 'info' },
  delivered: { label: '已收货', color: '#06b6d4', type: 'info' },
  completed: { label: '已完成', color: '#10b981', type: 'success' },
  cancelled: { label: '已取消', color: '#6b7280', type: 'default' },
  refunded: { label: '已退款', color: '#ef4444', type: 'error' }
};

const PaymentStatusMap: Record<
  PaymentStatus,
  { label: string; color: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  unpaid: { label: '待付款', color: '#f59e0b', type: 'warning' },
  paid: { label: '已付款', color: '#10b981', type: 'success' },
  refunding: { label: '退款中', color: '#8b5cf6', type: 'info' },
  refunded: { label: '已退款', color: '#ef4444', type: 'error' }
};

const OrderStatusOptions = [
  { label: '全部', value: '' },
  ...Object.entries(OrderStatusMap).map(([k, v]) => ({ label: v.label, value: k }))
];

const PaymentStatusOptions = [
  { label: '全部', value: '' },
  ...Object.entries(PaymentStatusMap).map(([k, v]) => ({ label: v.label, value: k }))
];

const customerOptions = [
  { label: '深圳市腾讯科技有限公司', value: 'cust_1' },
  { label: '广州市阿里巴巴网络技术有限公司', value: 'cust_2' },
  { label: '北京市字节跳动科技有限公司', value: 'cust_3' },
  { label: '杭州市华为技术有限公司', value: 'cust_4' },
  { label: '上海市小米科技有限公司', value: 'cust_5' }
];

/* ================ Mock Data ================ */
const mockOrders: Order[] = [
  {
    id: '1',
    orderNo: 'ORD202604001',
    customerName: '深圳市腾云科技有限公司',
    customerId: 'C001',
    orderDate: '2026-04-01 09:30:00',
    deliveryDate: '2026-04-05 14:00:00',
    totalAmount: 158000,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '张伟',
    receiverName: '李明',
    receiverPhone: '13800138001',
    receiverAddress: '广东省深圳市南山区科技园路1号',
    remark: '加急配送',
    items: [
      { productName: '企业服务器', quantity: 2, unitPrice: 45000, subtotal: 90000 },
      { productName: '网络交换机', quantity: 3, unitPrice: 12000, subtotal: 36000 },
      { productName: 'UPS不间断电源', quantity: 2, unitPrice: 16000, subtotal: 32000 }
    ],
    timeline: [
      { time: '2026-04-01 09:30', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-01 10:15', title: '付款成功', content: '在线支付 ¥158,000', type: 'success' },
      { time: '2026-04-02 08:00', title: '仓库配货', content: '商品已配货，准备出库', type: 'default' },
      { time: '2026-04-03 14:30', title: '已发货', content: '顺丰快递 SF1234567890', type: 'default' },
      { time: '2026-04-05 14:00', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-10 17:00', title: '订单完成', content: '系统自动确认完成', type: 'success' }
    ]
  },
  {
    id: '2',
    orderNo: 'ORD202604002',
    customerName: '广州华联实业集团',
    customerId: 'C002',
    orderDate: '2026-04-02 14:20:00',
    deliveryDate: '-',
    totalAmount: 86500,
    status: 'paid',
    paymentStatus: 'paid',
    createBy: '李娜',
    receiverName: '王芳',
    receiverPhone: '13900139002',
    receiverAddress: '广东省广州市天河区珠江新城花城大道88号',
    remark: '',
    items: [
      { productName: '办公桌椅套装', quantity: 10, unitPrice: 3500, subtotal: 35000 },
      { productName: '会议投影仪', quantity: 2, unitPrice: 15750, subtotal: 31500 },
      { productName: '文件柜', quantity: 4, unitPrice: 5000, subtotal: 20000 }
    ],
    timeline: [
      { time: '2026-04-02 14:20', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-02 15:00', title: '付款成功', content: '银行转账 ¥86,500', type: 'success' }
    ]
  },
  {
    id: '3',
    orderNo: 'ORD202604003',
    customerName: '北京中科创新研究院',
    customerId: 'C003',
    orderDate: '2026-04-03 08:45:00',
    deliveryDate: '2026-04-08 10:30:00',
    totalAmount: 320000,
    status: 'shipped',
    paymentStatus: 'paid',
    createBy: '赵强',
    receiverName: '刘洋',
    receiverPhone: '18600118603',
    receiverAddress: '北京市海淀区中关村大街1号院',
    remark: '需签收前电话联系',
    items: [
      { productName: '高性能工作站', quantity: 5, unitPrice: 28000, subtotal: 140000 },
      { productName: '专业显示器', quantity: 10, unitPrice: 12000, subtotal: 120000 },
      { productName: '机械键盘套装', quantity: 10, unitPrice: 6000, subtotal: 60000 }
    ],
    timeline: [
      { time: '2026-04-03 08:45', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-03 09:30', title: '付款成功', content: '对公转账 ¥320,000', type: 'success' },
      { time: '2026-04-04 11:00', title: '仓库配货', content: '商品已配货出库', type: 'default' },
      { time: '2026-04-07 09:00', title: '已发货', content: '德邦物流 DB9876543210', type: 'default' }
    ]
  },
  {
    id: '4',
    orderNo: 'ORD202604004',
    customerName: '上海启明信息技术有限公司',
    customerId: 'C004',
    orderDate: '2026-04-03 16:00:00',
    deliveryDate: '-',
    totalAmount: 42800,
    status: 'pending',
    paymentStatus: 'unpaid',
    createBy: '周敏',
    receiverName: '陈静',
    receiverPhone: '13100113104',
    receiverAddress: '上海市浦东新区张江高科技园区碧波路690号',
    remark: '客户要求月结',
    items: [
      { productName: '激光打印机', quantity: 4, unitPrice: 7200, subtotal: 28800 },
      { productName: 'A4复印纸（箱）', quantity: 20, unitPrice: 700, subtotal: 14000 }
    ],
    timeline: [{ time: '2026-04-03 16:00', title: '订单创建', content: '客户提交订单，待付款', type: 'warning' }]
  },
  {
    id: '5',
    orderNo: 'ORD202604005',
    customerName: '杭州云端数据服务有限公司',
    customerId: 'C005',
    orderDate: '2026-04-04 10:10:00',
    deliveryDate: '2026-04-09 15:45:00',
    totalAmount: 256000,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '张伟',
    receiverName: '孙磊',
    receiverPhone: '15800115805',
    receiverAddress: '浙江省杭州市滨江区物联网街888号',
    remark: '',
    items: [
      { productName: '企业级存储阵列', quantity: 2, unitPrice: 98000, subtotal: 196000 },
      { productName: '光纤通道卡', quantity: 4, unitPrice: 15000, subtotal: 60000 }
    ],
    timeline: [
      { time: '2026-04-04 10:10', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-04 11:00', title: '付款成功', content: '在线支付 ¥256,000', type: 'success' },
      { time: '2026-04-06 08:30', title: '已发货', content: '专业物流配送', type: 'default' },
      { time: '2026-04-09 15:45', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-15 12:00', title: '订单完成', content: '服务评价：非常满意', type: 'success' }
    ]
  },
  {
    id: '6',
    orderNo: 'ORD202604006',
    customerName: '成都天府智能科技有限公司',
    customerId: 'C006',
    orderDate: '2026-04-05 11:30:00',
    deliveryDate: '-',
    totalAmount: 67500,
    status: 'refunded',
    paymentStatus: 'refunded',
    createBy: '李娜',
    receiverName: '吴涛',
    receiverPhone: '17700117706',
    receiverAddress: '四川省成都市高新区天府大道中段666号',
    remark: '商品质量问题已退款',
    items: [{ productName: '智能会议平板', quantity: 3, unitPrice: 22500, subtotal: 67500 }],
    timeline: [
      { time: '2026-04-05 11:30', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-05 12:00', title: '付款成功', content: '在线支付 ¥67,500', type: 'success' },
      { time: '2026-04-06 09:00', title: '退款申请', content: '客户申请退款-商品质量问题', type: 'error' },
      { time: '2026-04-08 16:00', title: '退款完成', content: '退款 ¥67,500 已原路返回', type: 'error' }
    ]
  },
  {
    id: '7',
    orderNo: 'ORD202604007',
    customerName: '武汉光谷科技股份有限公司',
    customerId: 'C007',
    orderDate: '2026-04-05 14:00:00',
    deliveryDate: '2026-04-11 09:20:00',
    totalAmount: 189000,
    status: 'delivered',
    paymentStatus: 'paid',
    createBy: '赵强',
    receiverName: '黄薇',
    receiverPhone: '13300113307',
    receiverAddress: '湖北省武汉市洪山区光谷大道77号光谷金融港',
    remark: '请开箱验货后签收',
    items: [
      { productName: '工业级服务器机柜', quantity: 3, unitPrice: 28000, subtotal: 84000 },
      { productName: 'PDU电源分配单元', quantity: 6, unitPrice: 3500, subtotal: 21000 },
      { productName: '机房精密空调', quantity: 2, unitPrice: 42000, subtotal: 84000 }
    ],
    timeline: [
      { time: '2026-04-05 14:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-05 14:30', title: '付款成功', content: '对公转账 ¥189,000', type: 'success' },
      { time: '2026-04-07 10:00', title: '已发货', content: '专线物流配送', type: 'default' },
      { time: '2026-04-11 09:20', title: '已收货', content: '客户已确认收货', type: 'success' }
    ]
  },
  {
    id: '8',
    orderNo: 'ORD202604008',
    customerName: '南京紫金山软件园',
    customerId: 'C008',
    orderDate: '2026-04-06 09:15:00',
    deliveryDate: '-',
    totalAmount: 35200,
    status: 'cancelled',
    paymentStatus: 'unpaid',
    createBy: '周敏',
    receiverName: '马丽',
    receiverPhone: '15200115208',
    receiverAddress: '江苏省南京市玄武区玄武大道999号',
    remark: '客户主动取消',
    items: [
      { productName: '商用笔记本', quantity: 4, unitPrice: 6800, subtotal: 27200 },
      { productName: '无线鼠标键盘套装', quantity: 4, unitPrice: 2000, subtotal: 8000 }
    ],
    timeline: [
      { time: '2026-04-06 09:15', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-06 16:30', title: '订单取消', content: '客户主动取消订单', type: 'error' }
    ]
  },
  {
    id: '9',
    orderNo: 'ORD202604009',
    customerName: '西安古都信息技术集团',
    customerId: 'C009',
    orderDate: '2026-04-06 15:45:00',
    deliveryDate: '2026-04-12 11:10:00',
    totalAmount: 124600,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '张伟',
    receiverName: '郑伟',
    receiverPhone: '13500113509',
    receiverAddress: '陕西省西安市雁塔区雁塔路南段99号',
    remark: '',
    items: [
      { productName: '企业路由器', quantity: 2, unitPrice: 18500, subtotal: 37000 },
      { productName: '企业防火墙', quantity: 1, unitPrice: 38600, subtotal: 38600 },
      { productName: 'POE交换机', quantity: 3, unitPrice: 16333, subtotal: 49000 }
    ],
    timeline: [
      { time: '2026-04-06 15:45', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-06 16:00', title: '付款成功', content: '在线支付 ¥124,600', type: 'success' },
      { time: '2026-04-08 09:00', title: '已发货', content: '韵达快递 YD5678901234', type: 'default' },
      { time: '2026-04-12 11:10', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-18 10:00', title: '订单完成', content: '系统自动确认完成', type: 'success' }
    ]
  },
  {
    id: '10',
    orderNo: 'ORD202604010',
    customerName: '天津滨海新区智慧城市研究院',
    customerId: 'C010',
    orderDate: '2026-04-07 10:30:00',
    deliveryDate: '-',
    totalAmount: 520000,
    status: 'pending',
    paymentStatus: 'unpaid',
    createBy: '李娜',
    receiverName: '冯雪',
    receiverPhone: '18600118610',
    receiverAddress: '天津市滨海新区响螺湾商务区迎宾大道1号',
    remark: '大额订单需签合同',
    items: [
      { productName: '智慧城市综合管理平台', quantity: 1, unitPrice: 280000, subtotal: 280000 },
      { productName: '数据中心建设服务', quantity: 1, unitPrice: 120000, subtotal: 120000 },
      { productName: '运维服务年包', quantity: 2, unitPrice: 60000, subtotal: 120000 }
    ],
    timeline: [{ time: '2026-04-07 10:30', title: '订单创建', content: '客户提交订单，待签署合同', type: 'warning' }]
  },
  {
    id: '11',
    orderNo: 'ORD202604011',
    customerName: '苏州工业园区智造科技',
    customerId: 'C011',
    orderDate: '2026-04-07 13:00:00',
    deliveryDate: '2026-04-13 16:30:00',
    totalAmount: 75600,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '赵强',
    receiverName: '曹阳',
    receiverPhone: '15100115111',
    receiverAddress: '江苏省苏州市工业园区星湖街328号',
    remark: '',
    items: [
      { productName: '工业机器人手臂', quantity: 2, unitPrice: 28000, subtotal: 56000 },
      { productName: '视觉识别系统', quantity: 1, unitPrice: 19600, subtotal: 19600 }
    ],
    timeline: [
      { time: '2026-04-07 13:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-07 13:30', title: '付款成功', content: '银行转账 ¥75,600', type: 'success' },
      { time: '2026-04-10 08:00', title: '已发货', content: '专业设备物流', type: 'default' },
      { time: '2026-04-13 16:30', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-20 09:00', title: '订单完成', content: '安装调试完成', type: 'success' }
    ]
  },
  {
    id: '12',
    orderNo: 'ORD202604012',
    customerName: '重庆两江新区大数据中心',
    customerId: 'C012',
    orderDate: '2026-04-08 09:00:00',
    deliveryDate: '-',
    totalAmount: 385000,
    status: 'paid',
    paymentStatus: 'paid',
    createBy: '周敏',
    receiverName: '田甜',
    receiverPhone: '13600113612',
    receiverAddress: '重庆市渝北区金开大道西段106号',
    remark: '需要上门安装',
    items: [
      { productName: '超融合一体机', quantity: 3, unitPrice: 85000, subtotal: 255000 },
      { productName: '存储扩展柜', quantity: 2, unitPrice: 65000, subtotal: 130000 }
    ],
    timeline: [
      { time: '2026-04-08 09:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-08 10:00', title: '付款成功', content: '对公转账 ¥385,000', type: 'success' },
      { time: '2026-04-09 09:00', title: '等待发货', content: '安排发货和上门安装事宜', type: 'default' }
    ]
  },
  {
    id: '13',
    orderNo: 'ORD202604013',
    customerName: '青岛海尔智能家居体验中心',
    customerId: 'C013',
    orderDate: '2026-04-08 11:20:00',
    deliveryDate: '2026-04-14 08:45:00',
    totalAmount: 89200,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '张伟',
    receiverName: '蒋华',
    receiverPhone: '13700113713',
    receiverAddress: '山东省青岛市崂山区海尔路1号',
    remark: '',
    items: [
      { productName: '智能家居控制系统', quantity: 1, unitPrice: 45000, subtotal: 45000 },
      { productName: '智能传感器套装', quantity: 10, unitPrice: 3200, subtotal: 32000 },
      { productName: '无线网关', quantity: 3, unitPrice: 4066, subtotal: 12200 }
    ],
    timeline: [
      { time: '2026-04-08 11:20', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-08 12:00', title: '付款成功', content: '在线支付 ¥89,200', type: 'success' },
      { time: '2026-04-11 09:00', title: '已发货', content: '安能物流 AN5678901', type: 'default' },
      { time: '2026-04-14 08:45', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-15 14:00', title: '订单完成', content: '安装调试完成', type: 'success' }
    ]
  },
  {
    id: '14',
    orderNo: 'ORD202604014',
    customerName: '长沙高新区人工智能实验室',
    customerId: 'C014',
    orderDate: '2026-04-09 08:30:00',
    deliveryDate: '-',
    totalAmount: 168000,
    status: 'pending',
    paymentStatus: 'unpaid',
    createBy: '李娜',
    receiverName: '谭芳',
    receiverPhone: '13900113914',
    receiverAddress: '湖南省长沙市高新区麓谷大道628号',
    remark: '等待科研经费审批',
    items: [
      { productName: 'GPU计算服务器', quantity: 2, unitPrice: 68000, subtotal: 136000 },
      { productName: '高速互联网络设备', quantity: 2, unitPrice: 16000, subtotal: 32000 }
    ],
    timeline: [{ time: '2026-04-09 08:30', title: '订单创建', content: '客户提交订单，待审批', type: 'warning' }]
  },
  {
    id: '15',
    orderNo: 'ORD202604015',
    customerName: '福州马尾自贸区跨境电商基地',
    customerId: 'C015',
    orderDate: '2026-04-09 14:00:00',
    deliveryDate: '2026-04-15 10:00:00',
    totalAmount: 56400,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '赵强',
    receiverName: '姚强',
    receiverPhone: '13300113315',
    receiverAddress: '福建省福州市马尾区罗星西路88号',
    remark: '',
    items: [
      { productName: '跨境电商ERP系统', quantity: 1, unitPrice: 28000, subtotal: 28000 },
      { productName: '多店铺管理系统', quantity: 1, unitPrice: 18000, subtotal: 18000 },
      { productName: '数据分析模块', quantity: 1, unitPrice: 10400, subtotal: 10400 }
    ],
    timeline: [
      { time: '2026-04-09 14:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-09 14:30', title: '付款成功', content: '在线支付 ¥56,400', type: 'success' },
      { time: '2026-04-12 09:00', title: '已发货', content: '系统授权码已发送', type: 'default' },
      { time: '2026-04-15 10:00', title: '已收货', content: '客户已验收', type: 'success' },
      { time: '2026-04-15 10:00', title: '订单完成', content: '客户已验收', type: 'success' }
    ]
  },
  {
    id: '16',
    orderNo: 'ORD202604016',
    customerName: '哈尔滨工业大学智能研究院',
    customerId: 'C016',
    orderDate: '2026-04-10 09:00:00',
    deliveryDate: '-',
    totalAmount: 295000,
    status: 'refunded',
    paymentStatus: 'refunded',
    createBy: '周敏',
    receiverName: '崔敏',
    receiverPhone: '15500115516',
    receiverAddress: '黑龙江省哈尔滨市南岗区西大直街92号',
    remark: '合同变更已退款',
    items: [
      { productName: '高性能计算集群', quantity: 1, unitPrice: 220000, subtotal: 220000 },
      { productName: '集群管理软件', quantity: 1, unitPrice: 45000, subtotal: 45000 },
      { productName: '技术支持服务', quantity: 1, unitPrice: 30000, subtotal: 30000 }
    ],
    timeline: [
      { time: '2026-04-10 09:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-10 09:30', title: '付款成功', content: '对公转账 ¥295,000', type: 'success' },
      { time: '2026-04-11 10:00', title: '退款申请', content: '合同内容变更申请退款', type: 'error' },
      { time: '2026-04-14 16:00', title: '退款完成', content: '退款 ¥295,000 已原路返回', type: 'error' }
    ]
  },
  {
    id: '17',
    orderNo: 'ORD202604017',
    customerName: '郑州航空港经济综合实验区',
    customerId: 'C017',
    orderDate: '2026-04-10 11:30:00',
    deliveryDate: '2026-04-16 14:20:00',
    totalAmount: 142000,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '张伟',
    receiverName: '梁健',
    receiverPhone: '15800115817',
    receiverAddress: '河南省郑州市新郑市航空港实验区远航路99号',
    remark: '',
    items: [
      { productName: '智慧园区管理平台', quantity: 1, unitPrice: 88000, subtotal: 88000 },
      { productName: '安防监控系统', quantity: 1, unitPrice: 54000, subtotal: 54000 }
    ],
    timeline: [
      { time: '2026-04-10 11:30', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-10 12:00', title: '付款成功', content: '对公转账 ¥142,000', type: 'success' },
      { time: '2026-04-13 09:00', title: '已发货', content: '专业设备物流', type: 'default' },
      { time: '2026-04-16 14:20', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-22 10:00', title: '订单完成', content: '验收通过', type: 'success' }
    ]
  },
  {
    id: '18',
    orderNo: 'ORD202604018',
    customerName: '佛山顺德智能制造产业园',
    customerId: 'C018',
    orderDate: '2026-04-11 10:00:00',
    deliveryDate: '-',
    totalAmount: 218000,
    status: 'shipped',
    paymentStatus: 'paid',
    createBy: '李娜',
    receiverName: '谢军',
    receiverPhone: '13400113418',
    receiverAddress: '广东省佛山市顺德区北滘镇美的创新中心A座',
    remark: '需配合产线调试',
    items: [
      { productName: '智能产线控制系统', quantity: 1, unitPrice: 120000, subtotal: 120000 },
      { productName: 'MES生产执行系统', quantity: 1, unitPrice: 68000, subtotal: 68000 },
      { productName: '数据采集模块', quantity: 5, unitPrice: 6000, subtotal: 30000 }
    ],
    timeline: [
      { time: '2026-04-11 10:00', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-11 10:30', title: '付款成功', content: '银行转账 ¥218,000', type: 'success' },
      { time: '2026-04-13 08:00', title: '仓库配货', content: '商品已配货出库', type: 'default' },
      { time: '2026-04-15 09:00', title: '已发货', content: '专线物流配送', type: 'default' }
    ]
  },
  {
    id: '19',
    orderNo: 'ORD202604019',
    customerName: '东莞松山湖高新区科技企业',
    customerId: 'C019',
    orderDate: '2026-04-11 15:30:00',
    deliveryDate: '-',
    totalAmount: 48600,
    status: 'paid',
    paymentStatus: 'paid',
    createBy: '赵强',
    receiverName: '何婷',
    receiverPhone: '15300115319',
    receiverAddress: '广东省东莞市松山湖高新区工业西路1号',
    remark: '月结客户',
    items: [
      { productName: '企业NAS存储', quantity: 2, unitPrice: 18000, subtotal: 36000 },
      { productName: '数据备份软件', quantity: 2, unitPrice: 6300, subtotal: 12600 }
    ],
    timeline: [
      { time: '2026-04-11 15:30', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-11 16:00', title: '付款成功', content: '在线支付 ¥48,600', type: 'success' },
      { time: '2026-04-12 10:00', title: '等待发货', content: '安排发货中', type: 'default' }
    ]
  },
  {
    id: '20',
    orderNo: 'ORD202604020',
    customerName: '厦门自贸区数字经济产业园',
    customerId: 'C020',
    orderDate: '2026-04-12 09:15:00',
    deliveryDate: '2026-04-18 11:30:00',
    totalAmount: 316000,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '周敏',
    receiverName: '苏涛',
    receiverPhone: '13200113220',
    receiverAddress: '福建省厦门市湖里区象屿路99号厦门国际航运中心',
    remark: '',
    items: [
      { productName: '区块链服务平台', quantity: 1, unitPrice: 160000, subtotal: 160000 },
      { productName: '大数据分析引擎', quantity: 1, unitPrice: 98000, subtotal: 98000 },
      { productName: 'API网关服务', quantity: 1, unitPrice: 58000, subtotal: 58000 }
    ],
    timeline: [
      { time: '2026-04-12 09:15', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-12 09:45', title: '付款成功', content: '对公转账 ¥316,000', type: 'success' },
      { time: '2026-04-14 10:00', title: '已发货', content: '云服务授权交付', type: 'default' },
      { time: '2026-04-18 11:30', title: '已收货', content: '客户已验收', type: 'success' },
      { time: '2026-04-22 09:00', title: '订单完成', content: '系统上线运行', type: 'success' }
    ]
  },
  {
    id: '21',
    orderNo: 'ORD202604021',
    customerName: '合肥高新区量子计算实验室',
    customerId: 'C021',
    orderDate: '2026-04-12 14:00:00',
    deliveryDate: '-',
    totalAmount: 880000,
    status: 'pending',
    paymentStatus: 'unpaid',
    createBy: '张伟',
    receiverName: '史琳',
    receiverPhone: '15900115921',
    receiverAddress: '安徽省合肥市高新区创新大道88号',
    remark: '政府科研项目采购',
    items: [
      { productName: '量子计算模拟器', quantity: 1, unitPrice: 580000, subtotal: 580000 },
      { productName: '量子算法开发平台', quantity: 1, unitPrice: 300000, subtotal: 300000 }
    ],
    timeline: [
      { time: '2026-04-12 14:00', title: '订单创建', content: '客户提交订单，等待政府采购审批', type: 'warning' }
    ]
  },
  {
    id: '22',
    orderNo: 'ORD202604022',
    customerName: '南昌红谷滩新区VR产业园',
    customerId: 'C022',
    orderDate: '2026-04-13 10:30:00',
    deliveryDate: '2026-04-19 15:00:00',
    totalAmount: 76500,
    status: 'completed',
    paymentStatus: 'paid',
    createBy: '李娜',
    receiverName: '方磊',
    receiverPhone: '15000115022',
    receiverAddress: '江西省南昌市红谷滩新区学府大道999号',
    remark: '',
    items: [
      { productName: 'VR开发套件', quantity: 5, unitPrice: 9800, subtotal: 49000 },
      { productName: '动作捕捉设备', quantity: 1, unitPrice: 27500, subtotal: 27500 }
    ],
    timeline: [
      { time: '2026-04-13 10:30', title: '订单创建', content: '客户提交订单', type: 'default' },
      { time: '2026-04-13 11:00', title: '付款成功', content: '在线支付 ¥76,500', type: 'success' },
      { time: '2026-04-16 09:00', title: '已发货', content: '顺丰快递 SF2468013579', type: 'default' },
      { time: '2026-04-19 15:00', title: '已收货', content: '客户已确认收货', type: 'success' },
      { time: '2026-04-19 16:00', title: '订单完成', content: '客户已验收', type: 'success' }
    ]
  }
];

/* ================ Component ================ */
defineOptions({ name: 'CrmOrder' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

/* ---- State ---- */
const searchKeyword = ref('');
const filterStatus = ref<string | null>('');
const filterPayment = ref<string | null>('');
const filterDateRange = ref<[number, number] | null>(null);
const loading = ref(false);

const dataList = ref<Order[]>([]);
const total = ref(0);
const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const detailVisible = ref(false);
const currentOrder = ref<Order | null>(null);

const orderFormVisible = ref(false);
const orderFormData = ref<Record<string, any>>({});

const currentStep = computed(() => {
  if (!currentOrder.value) return 0;
  const status = currentOrder.value.status;
  const stepMap: Record<OrderStatus, number> = {
    pending: 0,
    paid: 1,
    shipped: 2,
    delivered: 3,
    completed: 4,
    cancelled: -1,
    refunded: -1
  };
  return stepMap[status] ?? 0;
});

/* ---- Columns ---- */
const columns: DataTableColumns<Order> = [
  {
    title: '订单编号',
    key: 'orderNo',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row)
        },
        row.orderNo
      );
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 220,
    ellipsis: { tooltip: true }
  },
  {
    title: '下单时间',
    key: 'orderDate',
    width: 160,
    render(row) {
      return row.orderDate.substring(0, 16);
    }
  },
  {
    title: '订单金额',
    key: 'totalAmount',
    width: 130,
    render(row) {
      return h('span', { class: 'font-semibold text-orange-600' }, `¥${row.totalAmount.toLocaleString(getLocale())}`);
    }
  },
  {
    title: '支付状态',
    key: 'paymentStatus',
    width: 100,
    render(row) {
      const cfg = PaymentStatusMap[row.paymentStatus];
      return h(
        NTag,
        {
          type: cfg.type,
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${cfg.color}18`, color: cfg.color }
        },
        { default: () => cfg.label }
      );
    }
  },
  {
    title: '订单状态',
    key: 'status',
    width: 100,
    render(row) {
      const cfg = OrderStatusMap[row.status];
      return h(
        NTag,
        {
          type: cfg.type,
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${cfg.color}18`, color: cfg.color }
        },
        { default: () => cfg.label }
      );
    }
  },
  {
    title: '创建人',
    key: 'createBy',
    width: 90
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row) },
          { default: () => '查看详情' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            ghost: true,
            disabled: row.status === 'completed' || row.status === 'cancelled' || row.status === 'refunded',
            onClick: () => handleCancel(row)
          },
          { default: () => '取消' }
        )
      ]);
    }
  }
];

/* ---- Computed stats ---- */
const stats = computed(() => {
  // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（订单接口尚未接入后台）
  const list = demoMode.value ? mockOrders : [];
  return {
    total: list.length,
    pending: list.filter(o => o.paymentStatus === 'unpaid').length,
    completed: list.filter(o => o.status === 'completed').length,
    refunded: list.filter(o => o.paymentStatus === 'refunding' || o.paymentStatus === 'refunded').length
  };
});

/* ---- Methods ---- */
function formatMoney(amount: number): string {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}万`;
  return amount.toLocaleString(getLocale());
}

function loadData() {
  loading.value = true;
  setTimeout(() => {
    let result = demoMode.value ? [...mockOrders] : [];
    if (searchKeyword.value) {
      const kw = searchKeyword.value.toLowerCase();
      result = result.filter(o => o.orderNo.toLowerCase().includes(kw) || o.customerName.toLowerCase().includes(kw));
    }
    if (filterStatus.value) {
      result = result.filter(o => o.status === filterStatus.value);
    }
    if (filterPayment.value) {
      result = result.filter(o => o.paymentStatus === filterPayment.value);
    }
    dataList.value = result;
    total.value = result.length;
    loading.value = false;
  }, 300);
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = '';
  filterPayment.value = '';
  filterDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

function openDetail(order: Order) {
  currentOrder.value = order;
  detailVisible.value = true;
}

function closeDetail() {
  detailVisible.value = false;
  currentOrder.value = null;
}

function openNewOrder() {
  orderFormData.value = {};
  orderFormVisible.value = true;
}

function handleOrderFormSubmit(formData: any) {
  const customer = customerOptions.find((c: any) => c.value === formData.customerId);
  const newOrder: Order = {
    id: `new_${Date.now()}`,
    orderNo: `ORD${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(Date.now()).slice(-6)}`,
    customerId: formData.customerId,
    customerName: customer?.label || '',
    orderDate: new Date(formData.orderDate).toLocaleString(getLocale()),
    deliveryDate: formData.deliveryDate ? new Date(formData.deliveryDate).toLocaleString(getLocale()) : '',
    totalAmount: formData.totalAmount,
    status: formData.status || 'pending',
    paymentStatus: formData.paymentStatus || 'unpaid',
    receiverName: formData.receiverName,
    receiverPhone: formData.receiverPhone,
    receiverAddress: formData.receiverAddress,
    remark: formData.remark || '',
    items: formData.items || [],
    createBy: '当前用户',
    timeline: [
      { time: new Date().toLocaleString(getLocale()), title: '订单创建', content: '订单已创建', type: 'default' }
    ]
  };
  mockOrders.unshift(newOrder);
  dataList.value = [...mockOrders];
  total.value = mockOrders.length;
  orderFormVisible.value = false;
  message.success('订单创建成功');
}

function handleCancel(order: Order) {
  dialog.warning({
    title: '确认取消订单',
    content: `确定要取消订单"${order.orderNo}"吗？此操作不可恢复。`,
    positiveText: '确定取消',
    negativeText: '返回',
    onPositiveClick: () => {
      const idx = mockOrders.findIndex(o => o.id === order.id);
      if (idx !== -1) {
        mockOrders[idx] = { ...mockOrders[idx], status: 'cancelled' };
      }
      message.success('订单已取消');
      loadData();
    }
  });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="order-container">
    <div class="!p-0">
      <!-- Page Header -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户订单
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户订单，跟踪订单状态与物流</span>
        </h1>
      </div>

      <!-- Stat Cards -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGridItem>
          <div class="cursor-pointer rounded-xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm text-gray-500 font-medium">订单总数</p>
                <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.total }}</p>
              </div>
              <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-blue-50">
                <svg class="h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
              </div>
            </div>
            <p class="mt-2 text-xs text-gray-400">全部订单</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="cursor-pointer rounded-xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm text-gray-500 font-medium">待付款</p>
                <p class="mt-1 text-2xl text-orange-500 font-bold">{{ stats.pending }}</p>
              </div>
              <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-orange-50">
                <svg class="h-5 w-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
            <p class="mt-2 text-xs text-gray-400">待客户付款</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="cursor-pointer rounded-xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm text-gray-500 font-medium">已完成</p>
                <p class="mt-1 text-2xl text-green-600 font-bold">{{ stats.completed }}</p>
              </div>
              <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-green-50">
                <svg class="h-5 w-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
            <p class="mt-2 text-xs text-gray-400">交易成功</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="cursor-pointer rounded-xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm text-gray-500 font-medium">退款中/已退款</p>
                <p class="mt-1 text-2xl text-red-500 font-bold">{{ stats.refunded }}</p>
              </div>
              <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-red-50">
                <svg class="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z"
                  />
                </svg>
              </div>
            </div>
            <p class="mt-2 text-xs text-gray-400">退款订单</p>
          </div>
        </NGridItem>
      </NGrid>

      <!-- Table Card -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- Search / Filter Bar -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索订单号、客户名称..."
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="OrderStatusOptions"
            placeholder="订单状态"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterPayment"
            :options="PaymentStatusOptions"
            placeholder="支付状态"
            clearable
            style="width: 130px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="openNewOrder">新建订单</NButton>
          <NButton type="info" ghost @click="message.info('导出功能开发中')">导出</NButton>
        </div>

        <!-- Data Table -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Order) => row.id"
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

        <!-- Empty State -->
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无订单数据" class="mt-8" />
      </div>
    </div>

    <!-- Order Detail Drawer -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent v-if="currentOrder" :title="`订单详情 - ${currentOrder.orderNo}`" closable @close="closeDetail">
        <NScrollbar style="max-height: calc(100vh - 80px)">
          <!-- Order Status Steps -->
          <div class="mb-6">
            <p class="mb-3 text-sm text-gray-700 font-semibold">订单进度</p>
            <NSteps v-if="currentStep >= 0" :current="currentStep">
              <NStep title="待处理" description="订单已创建" />
              <NStep title="已付款" description="等待发货" />
              <NStep title="已发货" description="配送中" />
              <NStep title="已收货" description="客户确认" />
              <NStep title="已完成" description="交易完成" />
            </NSteps>
            <div v-else class="flex items-center gap-2 text-red-500">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span class="font-medium">{{ currentOrder.status === 'cancelled' ? '订单已取消' : '订单已退款' }}</span>
            </div>
          </div>

          <!-- Order Info -->
          <NCard title="订单信息" :bordered="false" size="small" class="mb-4">
            <NGrid :cols="2" :x-gap="16" :y-gap="10">
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">订单编号</p>
                  <p class="text-sm font-medium">{{ currentOrder.orderNo }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">订单金额</p>
                  <p class="text-sm text-orange-500 font-bold">¥{{ formatNumber(currentOrder.totalAmount) }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">下单时间</p>
                  <p class="text-sm font-medium">{{ currentOrder.orderDate }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">预计发货日期</p>
                  <p class="text-sm font-medium">{{ currentOrder.deliveryDate }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">订单状态</p>
                  <NTag
                    size="small"
                    :type="OrderStatusMap[currentOrder.status].type"
                    :style="{
                      backgroundColor: OrderStatusMap[currentOrder.status].color + '18',
                      color: OrderStatusMap[currentOrder.status].color
                    }"
                  >
                    {{ OrderStatusMap[currentOrder.status].label }}
                  </NTag>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">支付状态</p>
                  <NTag
                    size="small"
                    :type="PaymentStatusMap[currentOrder.paymentStatus].type"
                    :style="{
                      backgroundColor: PaymentStatusMap[currentOrder.paymentStatus].color + '18',
                      color: PaymentStatusMap[currentOrder.paymentStatus].color
                    }"
                  >
                    {{ PaymentStatusMap[currentOrder.paymentStatus].label }}
                  </NTag>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">创建人</p>
                  <p class="text-sm font-medium">{{ currentOrder.createBy }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">客户ID</p>
                  <p class="text-sm font-medium">{{ currentOrder.customerId }}</p>
                </div>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- Customer Info -->
          <NCard title="客户信息" :bordered="false" size="small" class="mb-4">
            <NGrid :cols="2" :x-gap="16" :y-gap="10">
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">客户名称</p>
                  <p class="text-sm font-medium">{{ currentOrder.customerName }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">收货人</p>
                  <p class="text-sm font-medium">{{ currentOrder.receiverName }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">联系电话</p>
                  <p class="text-sm text-blue-500 font-medium">{{ currentOrder.receiverPhone }}</p>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-3">
                  <p class="mb-1 text-xs text-gray-500">收货地址</p>
                  <p class="text-sm font-medium">{{ currentOrder.receiverAddress }}</p>
                </div>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- Product Items -->
          <NCard title="商品明细" :bordered="false" size="small" class="mb-4">
            <NDataTable
              :columns="[
                { title: '商品名称', key: 'productName', width: 200 },
                { title: '数量', key: 'quantity', width: 80, align: 'center' },
                {
                  title: '单价',
                  key: 'unitPrice',
                  width: 120,
                  render: row => `¥${row.unitPrice.toLocaleString(getLocale())}`
                },
                {
                  title: '小计',
                  key: 'subtotal',
                  width: 120,
                  render: row =>
                    h(
                      'span',
                      { class: 'font-semibold text-orange-500' },
                      `¥${row.subtotal.toLocaleString(getLocale())}`
                    )
                }
              ]"
              :data="currentOrder.items"
              :bordered="true"
              size="small"
            />
            <div class="mt-3 flex justify-end pr-4">
              <div class="text-right">
                <p class="text-sm text-gray-500">订单总金额</p>
                <p class="text-xl text-orange-500 font-bold">¥{{ formatNumber(currentOrder.totalAmount) }}</p>
              </div>
            </div>
          </NCard>

          <!-- Remark -->
          <NCard v-if="currentOrder.remark" title="订单备注" :bordered="false" size="small" class="mb-4">
            <p class="rounded-lg bg-yellow-50 p-3 text-sm text-gray-600">{{ currentOrder.remark }}</p>
          </NCard>

          <!-- Timeline -->
          <NCard title="订单时间线" :bordered="false" size="small" class="mb-6">
            <div class="space-y-0">
              <div
                v-for="(item, index) in currentOrder.timeline"
                :key="index"
                class="relative pb-5 pl-6"
                :class="{ 'pb-0': index === currentOrder.timeline.length - 1 }"
              >
                <div
                  class="absolute left-0 mt-1.5 h-3 w-3 rounded-full"
                  :class="{
                    'bg-gray-300': item.type === 'default',
                    'bg-green-500': item.type === 'success',
                    'bg-yellow-500': item.type === 'warning',
                    'bg-red-500': item.type === 'error'
                  }"
                ></div>
                <div
                  v-if="index !== currentOrder.timeline.length - 1"
                  class="absolute left-[5px] top-5 h-full w-0.5 -mb-5"
                  :class="{
                    'bg-gray-200': item.type === 'default',
                    'bg-green-200': item.type === 'success',
                    'bg-yellow-200': item.type === 'warning',
                    'bg-red-200': item.type === 'error'
                  }"
                ></div>
                <div class="ml-2">
                  <div class="flex items-center gap-2">
                    <span class="text-xs text-gray-400">{{ item.time }}</span>
                    <span class="text-sm text-gray-700 font-semibold">{{ item.title }}</span>
                  </div>
                  <p class="mt-0.5 text-sm text-gray-500">{{ item.content }}</p>
                </div>
              </div>
            </div>
          </NCard>
        </NScrollbar>

        <!-- Drawer Footer -->
        <div class="flex gap-3 border-t border-gray-100 px-6 pb-2 pt-4">
          <NButton
            v-if="
              currentOrder.status !== 'completed' &&
              currentOrder.status !== 'cancelled' &&
              currentOrder.status !== 'refunded'
            "
            type="error"
            @click="
              handleCancel(currentOrder);
              closeDetail();
            "
          >
            取消订单
          </NButton>
          <NButton @click="closeDetail">关闭</NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建订单抽屉 -->
    <NDrawer v-model:show="orderFormVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="新建订单" closable @close="orderFormVisible = false">
        <div class="p-4">
          <OrderForm :initial-data="orderFormData" @submit="handleOrderFormSubmit" @cancel="orderFormVisible = false" />
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.order-container {
  height: 100%;
  overflow: auto;
}
</style>
