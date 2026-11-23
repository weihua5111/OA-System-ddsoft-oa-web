<script lang="ts" setup>
import { computed, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = defineProps<{
  config?: any;
  width?: number;
  height?: number;
}>();

const activePage = ref('home');
const selectedCategory = ref(0);
const searchQuery = ref('');
const currentSlide = ref(0);
const currentPage = ref(1);
const pageSize = ref(16);
const activeTab = ref('help');
const hoveredItem = ref<null | string>(null);
const selectedDepartment = ref('all');
const selectedApprovalType = ref('all');
const leaveTimer = ref<null | ReturnType<typeof setTimeout>>(null);

const carouselTransform = computed(() => `translateX(-${currentSlide.value * 100}%)`);
const getBannerStyle = (img: string) => ({
  backgroundImage: `url(${img})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center'
});
const getTopicStyle = (img: string) => ({
  backgroundImage: `url(${img})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center'
});

const categories = [
  { id: 0, name: '首页' },
  { id: 1, name: '个人服务' },
  { id: 2, name: '法人服务' },
  { id: 3, name: '部门服务' },
  { id: 4, name: '市民服务' },
  { id: 5, name: '投资服务' },
  { id: 6, name: '政策服务' }
];

const specialTopics = [
  {
    id: 301,
    title: '企业开办一件事',
    desc: '一次提交、一表受领、一网联办',
    tag: '热门',
    tagType: 'hot',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="%23667eea"/><text x="200" y="100" text-anchor="middle" font-size="32" fill="white">企业开办</text></svg>'
  },
  {
    id: 302,
    title: '新生儿出生一件事',
    desc: '出生医学证明、户口登记、医保参保',
    tag: '推荐',
    tagType: 'new',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="%23764ba2"/><text x="200" y="100" text-anchor="middle" font-size="32" fill="white">新生儿出生</text></svg>'
  },
  {
    id: 303,
    title: '退休一件事',
    desc: '退休资格核定、医保退休、公积金提取',
    tag: '便捷',
    tagType: 'easy',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="%234facfe"/><text x="200" y="100" text-anchor="middle" font-size="32" fill="white">退休服务</text></svg>'
  },
  {
    id: 304,
    title: '军人退役一件事',
    desc: '退役安置、社保转移、就业推荐',
    tag: '专题',
    tagType: 'special',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="%2300f2fe"/><text x="200" y="100" text-anchor="middle" font-size="32" fill="white">军人退役</text></svg>'
  }
];

const banners = [
  {
    title: '优化营商环境',
    desc: '打造高效便捷的政务服务平台',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="%23667eea"/><text x="400" y="100" text-anchor="middle" font-size="36" fill="white">优化营商环境</text></svg>'
  },
  {
    title: '市民服务再升级',
    desc: '一窗通办，最多跑一次',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="%23764ba2"/><text x="400" y="100" text-anchor="middle" font-size="36" fill="white">市民服务再升级</text></svg>'
  },
  {
    title: '数字政务建设',
    desc: '推进政务服务数字化转型',
    backgroundImage:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="%234facfe"/><text x="400" y="100" text-anchor="middle" font-size="36" fill="white">数字政务建设</text></svg>'
  }
];

const gridItems = [
  {
    id: 201,
    name: '我要开店',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
  },
  {
    id: 202,
    name: '我要办事',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
  },
  {
    id: 203,
    name: '我要咨询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
  },
  {
    id: 204,
    name: '我要查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
  },
  {
    id: 205,
    name: '我要预约',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
  },
  {
    id: 206,
    name: '我要缴费',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>'
  }
];

const quickLinks = [
  {
    id: 101,
    name: '社保查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
  },
  {
    id: 102,
    name: '在线预约',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
  },
  {
    id: 103,
    name: '进度查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
  },
  {
    id: 104,
    name: '在线填表',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'
  },
  {
    id: 105,
    name: '资料下载',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
  },
  {
    id: 106,
    name: '咨询投诉',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"/></svg>'
  },
  {
    id: 107,
    name: '办事指南',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>'
  }
];

const services = [
  {
    id: 1,
    categoryId: 1,
    name: '居民身份证办理',
    description: '居民身份证申领、换领、补领',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    tags: ['即办件', '最多跑一次']
  },
  {
    id: 2,
    categoryId: 1,
    name: '社保信息查询',
    description: '养老、医保账户查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    tags: ['网上办理']
  },
  {
    id: 3,
    categoryId: 1,
    name: '公积金业务',
    description: '公积金查询、提取、贷款',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
    tags: ['网上办理', '自助服务']
  },
  {
    id: 4,
    categoryId: 2,
    name: '企业注册登记',
    description: '公司设立、变更、注销',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    tags: ['承诺件', '限时办理']
  },
  {
    id: 5,
    categoryId: 2,
    name: '税务申报',
    description: '增值税、所得税申报缴纳',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    tags: ['网上办理', '自助服务']
  },
  {
    id: 6,
    categoryId: 3,
    name: '建设项目审批',
    description: '投资项目核准、环境评估审批',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 20h20M5 20V10l7-7 7 7v10M9 20v-6h6v6"/></svg>',
    tags: ['承诺件', '并联审批']
  },
  {
    id: 7,
    categoryId: 4,
    name: '水电燃气办理',
    description: '水费、电费、燃气费缴纳',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    tags: ['即办件', '网上办理']
  },
  {
    id: 8,
    categoryId: 4,
    name: '家居家装',
    description: '家居装修、灯具、移机',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    tags: ['承诺件', '上门服务']
  },
  {
    id: 9,
    categoryId: 4,
    name: '有线电视',
    description: '有线电视安装、维修缴费',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    tags: ['即办件', '网上办理']
  },
  {
    id: 10,
    categoryId: 4,
    name: '快递服务',
    description: '快递评价、查询、投诉',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
    tags: ['上门服务', '即时服务']
  },
  {
    id: 11,
    categoryId: 4,
    name: '家政服务',
    description: '保洁、月嫂、保安服务',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>',
    tags: ['上门服务', '预约服务']
  },
  {
    id: 12,
    categoryId: 4,
    name: '健康医疗',
    description: '医院预约、体检报告、医保服务',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8H22V12H18V8ZM22 4H18V8H14V4H10V8H6V12H10V16H6V20H10V24H14V20H18V24H22V20H18V16H22V12H18V8H22V4Z"/></svg>',
    tags: ['网上办理', '预约服务']
  },
  {
    id: 13,
    categoryId: 4,
    name: '交通出行',
    description: '公交卡办理、车辆年检、保险查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    tags: ['即办件', '网上办理']
  },
  {
    id: 14,
    categoryId: 4,
    name: '教育培训',
    description: '职业培训、技能提升、考试报名',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
    tags: ['网上办理', '预约服务']
  },
  {
    id: 15,
    categoryId: 5,
    name: '投资项目核准',
    description: '项目核准、变更、延期',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    tags: ['承诺件', '并联审批']
  },
  {
    id: 16,
    categoryId: 5,
    name: '企业融资',
    description: '贷款申请、担保服务、融资咨询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    tags: ['承诺件', '咨询服务']
  },
  {
    id: 17,
    categoryId: 5,
    name: '招商引进资',
    description: '投资环境介绍、项目对接、政策咨询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    tags: ['咨询服务', '预约服务']
  },
  {
    id: 18,
    categoryId: 5,
    name: '土地使用权',
    description: '土地使用权出让、转让、使用权登记',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    tags: ['承诺件', '并联审批']
  },
  {
    id: 19,
    categoryId: 5,
    name: '产业政策',
    description: '产业发展规划、扶持政策、专项资金',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    tags: ['查询服务', '咨询服务']
  },
  {
    id: 20,
    categoryId: 6,
    name: '政策法规查询',
    description: '法规检索、政策解读',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    tags: ['查询服务']
  },
  {
    id: 21,
    categoryId: 6,
    name: '政策咨询',
    description: '政策解读、业务咨询、流程指引',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    tags: ['咨询服务']
  },
  {
    id: 22,
    categoryId: 6,
    name: '政策兑现',
    description: '优惠政策申请、资金兑现、政策认证',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    tags: ['承诺件', '限时办理']
  }
];

const interestItems = ['医保专区', '落户预约登记', '社保证明验证', '专业技术职务申请', '网上公安', '职业资格培训'];
const cyfwBtnItems = [
  {
    key: 'wyp',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>',
    label: '我要办'
  },
  {
    key: 'wyc',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>',
    label: '我要查'
  },
  {
    key: 'wyk',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>',
    label: '我要看'
  },
  {
    key: 'wyping',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    label: '我要评'
  }
];

const announcements = [
  {
    id: 1,
    title: '关于开展2026年度企业年报公示工作的通知的通告',
    type: 'notice',
    typeText: '通知',
    date: '2026-04-10'
  },
  { id: 2, title: '政务服务中心新增自助服务终端公告', type: 'news', typeText: '动态', date: '2026-04-09' },
  { id: 3, title: '营业执照办理流程优化公告', type: 'notice', typeText: '通知', date: '2026-04-08' },
  { id: 4, title: '清明节假期期间服务时间调整通知', type: 'notice', typeText: '通知', date: '2026-04-03' }
];

const tabs = [
  { id: 'help', name: '在线帮助' },
  { id: 'guide', name: '办事指南' },
  { id: 'policy', name: '政策解读' }
];

const departmentServices = [
  {
    id: 1,
    name: '建筑施工专业作业人员职业技能鉴定',
    department: '山西省住建和城乡建设厅',
    timeLimit: '10个工作日',
    subItems: [
      { name: '建筑施工专业作业人员职业技能鉴定(建筑钢筋)', type: '考核' },
      { name: '建筑施工专业作业人员职业技能鉴定(建筑砌筑)', type: '考核' },
      { name: '建筑施工专业作业人员职业技能鉴定(建筑抹灰)', type: '定期复核' }
    ]
  },
  {
    id: 2,
    name: '建筑施工专业作业人员职业技能鉴定',
    department: '山西省住建和城乡建设厅',
    timeLimit: '10个工作日',
    subItems: [
      { name: '建筑施工专业作业人员职业技能鉴定(建筑模板)', type: '定期复核' },
      { name: '建筑施工专业作业人员职业技能鉴定(建筑脚手架)', type: '注销' },
      { name: '建筑施工专业作业人员职业技能鉴定(建筑混凝土)', type: '注销' }
    ]
  }
];

const hotServices = [
  '公积金报告服务（无违法违纪证明事项）',
  '建设项目重大危险源评估事项',
  '出具证明事项',
  '社保基本信息查询',
  '城乡医保基本信息变更'
];
const socialServiceItems = [
  '公积金报告服务',
  '出具证明事项办件进度查询',
  '公证服务网上咨询',
  '法律咨询网上咨询',
  '网上预约法律咨询',
  '再签法律咨询结果查询',
  '社保基本信息查询',
  '出入国记录查询',
  '网上预约办事服务公证'
];
const highFreqServices = ['居民身份证办理', '社保信息查询', '公积金业务', '企业注册登记', '税务申报'];
const recommendServiceItems = [
  '建设项目审批',
  '水电燃气办理',
  '家居家装',
  '快递服务',
  '家政服务',
  '教育培训',
  '健康医疗',
  '交通出行',
  '投资项目核准',
  '企业融资'
];

const myCards = [
  { value: '0', title: '待办事项' },
  { value: '0', title: '办理中' },
  { value: '0', title: '已完成' },
  { value: '0', title: '全部待办' }
];
const myDocuments = [
  { icon: '📜', name: '身份证' },
  { icon: '📋', name: '营业执照' },
  { icon: '📄', name: '不动产权证' },
  { icon: '📔', name: '户籍证明' }
];
const myServices = [
  {
    name: '社保查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
  },
  {
    name: '医保服务',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8H22V12H18V8ZM22 4H18V8H14V4H10V8H6V12H10V16H6V20H10V24H14V20H18V24H22V20H18V16H22V12H18V8H22V4Z"/></svg>'
  },
  {
    name: '公积金',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>'
  },
  {
    name: '手机充值',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>'
  },
  {
    name: '电费缴纳',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>'
  },
  {
    name: '水费缴纳',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>'
  },
  {
    name: '话费查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"/></svg>'
  },
  {
    name: '快递查询',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
  }
];
const myMessages = [
  { icon: '📢', title: '系统通知', text: '您的待办已处理完成，请及时查看', time: '2026-04-12 10:30' },
  { icon: '🔔', title: '业务提醒', text: '您有一项待办事项即将到期', time: '2026-04-11 15:45' }
];
const mySettings = [
  { icon: '🔒', name: '账户安全' },
  { icon: '🎨', name: '主题设置' },
  { icon: '📱', name: '绑定手机' },
  { icon: 'ℹ️', name: '关于我们' }
];

const currentCategoryName = computed(() => {
  if (!selectedCategory.value) return '全部服务';
  const cat = categories.find(c => c.id === selectedCategory.value);
  return cat ? cat.name : '全部服务';
});

const filteredServices = computed(() => {
  let result = services;
  if (selectedCategory.value) {
    result = result.filter(s => s.categoryId === selectedCategory.value);
  }
  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(s => s.name.toLowerCase().includes(query) || s.description.toLowerCase().includes(query));
  }
  return result;
});

const paginatedServices = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredServices.value.slice(start, end);
});

const totalPages = computed(() => Math.ceil(filteredServices.value.length / pageSize.value));

const nextSlide = () => {
  currentSlide.value = (currentSlide.value + 1) % banners.length;
};
const prevSlide = () => {
  currentSlide.value = (currentSlide.value - 1 + banners.length) % banners.length;
};

const selectCategory = (id: number) => {
  activePage.value = 'home';
  selectedCategory.value = selectedCategory.value === id ? 0 : id;
  currentPage.value = 1;
};

const goToMyPage = () => {
  activePage.value = 'my';
};
const goToHomePage = () => {
  activePage.value = 'home';
};
const handlePageChange = (page: number) => {
  currentPage.value = page;
};
const handleMouseEnter = (item: string) => {
  if (leaveTimer.value) {
    clearTimeout(leaveTimer.value);
    leaveTimer.value = null;
  }
  hoveredItem.value = item;
};
const handleMouseLeave = () => {
  leaveTimer.value = setTimeout(() => {
    hoveredItem.value = null;
  }, 2000);
};
const handlePopupMouseEnter = () => {
  if (leaveTimer.value) {
    clearTimeout(leaveTimer.value);
    leaveTimer.value = null;
  }
};
const handlePopupMouseLeave = () => {
  leaveTimer.value = setTimeout(() => {
    hoveredItem.value = null;
  }, 2000);
};

const getPopupTitle = (key: string) => {
  const titles: Record<string, string> = { wyp: '办事类型', wyc: '查询类型', wyk: '服务清单', wyping: '评价类型' };
  return titles[key] || '';
};

const getPopupItems = (key: string) => {
  const items: Record<string, Array<{ name: string; icon: string }>> = {
    wyp: [
      {
        name: '个人办事',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
      },
      {
        name: '法人办事',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 11V7a4 4 0 0 0-8 0v4M5 9h14l1 12H4L5 9z"/></svg>'
      },
      {
        name: '跨省通办',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>'
      },
      {
        name: '高效成一件事',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>'
      }
    ],
    wyc: [
      {
        name: '办事进度',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>'
      },
      {
        name: '快递进度',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
      }
    ],
    wyk: [
      {
        name: '权力清单',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
      },
      {
        name: '公共服务清单',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>'
      },
      {
        name: '中介服务清单',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>'
      },
      {
        name: '收费清单',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
      }
    ],
    wyping: [
      {
        name: '我要咨询',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/></svg>'
      },
      {
        name: '我要建议',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
      },
      {
        name: '我要投诉',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>'
      },
      {
        name: '办事"好评"服务',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
      }
    ]
  };
  return items[key] || [];
};

const handleClick = (item: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const handleFloatingClick = (type: string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="service-hall">
    <!-- 顶部 -->
    <div class="sh-header">
      <div class="header-inner">
        <div class="logo">
          <svg class="logo-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span class="logo-text">政务服务大厅</span>
        </div>
        <nav class="header-nav">
          <div class="nav-tabs">
            <button
              v-for="cat in categories"
              :key="cat.id"
              class="nav-item"
              :class="[{ active: selectedCategory === cat.id }]"
              @click="selectCategory(cat.id)"
            >
              {{ cat.name }}
            </button>
          </div>
        </nav>
        <div class="header-right">
          <div class="header-search-group">
            <input v-model="searchQuery" placeholder="搜索..." class="header-search-input" />
            <button class="header-search-btn">搜索</button>
          </div>
          <div class="header-actions">
            <div class="action-item" title="您有3条新消息">
              <div class="sh-badge">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span class="badge-count">3</span>
              </div>
            </div>
            <div
              class="action-item sh-avatar"
              title="个人中心"
              role="button"
              tabindex="0"
              @click="goToMyPage"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 首页内容 -->
    <div v-if="activePage === 'home'" class="sh-content">
      <div class="container">
        <!-- Hero 区域（首页分类显示） -->
        <div v-if="selectedCategory === 0" class="hero-section">
          <div class="hero-content-wrapper">
            <!-- 左侧：用户卡片 + 畅享有你 + 我要办查等 -->
            <div class="cyfw">
              <div class="user-card">
                <div class="maninfo">
                  <div class="sh-avatar-large">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="28" height="28">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                  <div class="manM">
                    <div class="man-name-nologin">您好！请登录</div>
                    <div class="man-card">
                      <span class="man-tag">
                        我的待办
                        <span class="bsnum zznum">0</span>
                      </span>
                      <span class="man-tag man-tag-warn">
                        正在办理
                        <span class="bsnum bsnumm">0</span>
                      </span>
                    </div>
                  </div>
                  <div class="manR-nologin">
                    <button class="sh-btn-primary small">登录</button>
                  </div>
                </div>
              </div>
              <div class="habbit-card">
                <div class="habbit_title">
                  <span class="gradient-text">畅享有你</span>
                </div>
                <div class="habbit-list">
                  <div v-for="item in interestItems" :key="item" class="list_item">
                    <span>•</span>
                    <span class="servicename">{{ item }}</span>
                  </div>
                </div>
              </div>
              <div class="cyfwBtn">
                <div
                  v-for="item in cyfwBtnItems"
                  :key="item.key"
                  class="cyfwBtnItem"
                  @mouseenter="handleMouseEnter(item.key)"
                  @mouseleave="handleMouseLeave"
                >
                  <div class="btn-icon" v-html="sanitizeRichTextHtml(item.icon)"></div>
                  <p>{{ item.label }}</p>
                  <div
                    v-show="hoveredItem === item.key"
                    class="itemBox"
                    @mouseenter="handlePopupMouseEnter"
                    @mouseleave="handlePopupMouseLeave"
                  >
                    <h4>{{ getPopupTitle(item.key) }}</h4>
                    <ul class="itemUl clearfix">
                      <li v-for="popupItem in getPopupItems(item.key)" :key="popupItem.name">
                        <a href="#" :title="popupItem.name">
                          <span class="item-icon" v-html="sanitizeRichTextHtml(popupItem.icon)"></span>
                          {{ popupItem.name }}
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <!-- 右侧：搜索区 + 快捷入口 -->
            <div class="hero-right">
              <div class="search-section">
                <div class="search-section-inner">
                  <div class="gradient-text-large">市民服务</div>
                  <p class="sub-title">一站式办理各类政务服务事项</p>
                  <div class="search-box">
                    <input v-model="searchQuery" placeholder="输入关键词搜索服务..." class="search-input-large" />
                    <button class="search-button">搜索</button>
                  </div>
                </div>
              </div>
              <div class="quick-access">
                <div v-for="item in quickLinks" :key="item.id" class="quick-item">
                  <div class="quick-item-inner">
                    <div class="quick-icon" v-html="sanitizeRichTextHtml(item.icon)"></div>
                    <span class="quick-text">{{ item.name }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Banner 区域 -->
        <div v-if="selectedCategory === 0" class="banner-section">
          <div class="banner-carousel">
            <div class="carousel-track" :style="{ transform: carouselTransform }">
              <div v-for="(banner, index) in banners" :key="index" class="carousel-slide">
                <div class="banner-content" :style="getBannerStyle(banner.backgroundImage)">
                  <div class="banner-text">
                    <div class="gradient-text-large" style="color: white !important">{{ banner.title }}</div>
                    <p class="banner-desc">{{ banner.desc }}</p>
                    <button
                      class="banner-btn"
                      style="background-color: #18a058; color: white; padding: 8px 20px; border: none"
                    >
                      了解更多
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <button class="carousel-btn carousel-btn-prev" @click.stop="prevSlide">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <button class="carousel-btn carousel-btn-next" @click.stop="nextSlide">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
          <div class="banner-notice">
            <div class="notice-header">
              <span class="gradient-text-warn">通知公告</span>
              <button class="notice-more-btn">查看更多</button>
            </div>
            <div class="notice-list">
              <div v-for="item in announcements" :key="item.id" class="notice-item">
                <span class="notice-tag" :class="[item.type]">{{ item.typeText }}</span>
                <span class="notice-text">{{ item.title }}</span>
                <span class="notice-date">{{ item.date }}</span>
              </div>
            </div>
          </div>
          <div class="quick-grid">
            <div v-for="item in gridItems" :key="item.id" class="grid-item">
              <div class="grid-icon" v-html="sanitizeRichTextHtml(item.icon)"></div>
              <span class="grid-name">{{ item.name }}</span>
            </div>
          </div>
        </div>

        <!-- 特色专题 -->
        <section v-if="selectedCategory === 0" class="special-topics">
          <div class="special-topics-container">
            <div class="special-topics-header">
              <div class="title-space">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                <span class="title-text">特色专题</span>
              </div>
              <span class="content-count">查看更多</span>
            </div>
            <div class="topics-grid">
              <div v-for="topic in specialTopics" :key="topic.id" class="topic-card">
                <div class="topic-image" :style="getTopicStyle(topic.backgroundImage)"></div>
                <div class="topic-info">
                  <div class="topic-tag-row">
                    <span class="topic-tag" :class="[topic.tagType]">{{ topic.tag }}</span>
                    <span class="topic-title">{{ topic.title }}</span>
                  </div>
                </div>
                <span class="topic-desc">{{ topic.desc }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 内容区域 -->
        <!-- 内容区域 -->
        <div class="main-content">
          <!-- 分类横条（分类页显示） -->
          <div v-if="selectedCategory >= 4" class="service-category-banner">
            <div class="service-category-banner-content">
              <div class="service-category-banner-title">{{ currentCategoryName }}</div>
              <div class="service-category-banner-sub-title">
                让群众和企业少跑路、好办事，持续改善营商环境，共享"互联网+"政务服务发展成果。
              </div>
            </div>
          </div>

          <!-- 服务列表（首页 + 分类页） -->
          <div v-if="selectedCategory === 0 || selectedCategory >= 4" class="content-area">
            <div class="content-header">
              <div class="content-title-wrapper">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path
                    d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
                  />
                </svg>
                <h2 class="content-title">{{ currentCategoryName }}</h2>
              </div>
              <span class="content-count">{{ filteredServices.length }} 个服务事项</span>
            </div>

            <div class="service-cards">
              <div v-for="service in paginatedServices" :key="service.id" class="service-card">
                <div class="card-content">
                  <div class="card-icon" v-html="sanitizeRichTextHtml(service.icon)"></div>
                  <div class="card-body">
                    <h3 class="card-title">{{ service.name }}</h3>
                    <p class="card-desc">{{ service.description }}</p>
                  </div>
                </div>
                <div class="card-footer">
                  <div class="card-tags">
                    <span v-for="tag in service.tags" :key="tag" class="card-tag">{{ tag }}</span>
                  </div>
                  <button class="card-btn">在线申报</button>
                </div>
              </div>
            </div>

            <div v-if="totalPages > 1" class="pagination">
              <div class="pagination-controls">
                <button class="page-btn" :disabled="currentPage === 1" @click="handlePageChange(currentPage - 1)">
                  上一页
                </button>
                <span class="page-info">{{ currentPage }} / {{ totalPages }}</span>
                <button
                  class="page-btn"
                  :disabled="currentPage === totalPages"
                  @click="handlePageChange(currentPage + 1)"
                >
                  下一页
                </button>
              </div>
            </div>

            <div v-if="filteredServices.length === 0" class="empty-box">
              <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path
                  d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7m16 0v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5m16 0H4m8-6v6m-8-6v6"
                />
              </svg>
              <p>暂无相关服务事项</p>
            </div>

            <!-- 社会服务（首页显示） -->
            <div v-if="selectedCategory === 0" class="service-hot-content">
              <div class="service-header">
                <div class="title-wrapper">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                  </svg>
                  <div class="title">社会服务</div>
                </div>
                <a class="service-link" href="#" target="_blank">
                  <span class="more-image">查看更多</span>
                </a>
              </div>
              <div class="service-hot-content-body shfw-bg">
                <div class="service-left shfe-left">
                  <div class="service-title">热门服务</div>
                  <ul class="service-list">
                    <li v-for="svc in hotServices" :key="svc">
                      <div class="ellipsis-current a-txt shfw-rm click">
                        <div class="ellipsis-current a-txt">{{ svc }}</div>
                      </div>
                    </li>
                  </ul>
                </div>
                <div class="service-right">
                  <div class="shfw-list">
                    <div v-for="(svc, idx) in socialServiceItems" :key="idx" class="shfw-item ellipsis-current">
                      {{ svc }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 推荐服务（首页显示） -->
            <div v-if="selectedCategory === 0" class="service-hot-content">
              <div class="service-header">
                <div class="title-wrapper">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon
                      points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                    />
                  </svg>
                  <div class="title">推荐服务</div>
                </div>
                <a class="service-link" href="#" target="_blank">
                  <span class="more-image">查看更多</span>
                </a>
              </div>
              <div class="service-hot-content-body shfw-bg">
                <div class="service-left shfe-left">
                  <div class="service-title">高频服务</div>
                  <ul class="service-list">
                    <li v-for="svc in highFreqServices" :key="svc">
                      <div class="ellipsis-current a-txt shfw-rm click">
                        <div class="ellipsis-current a-txt">{{ svc }}</div>
                      </div>
                    </li>
                  </ul>
                </div>
                <div class="service-right">
                  <div class="shfw-list">
                    <div v-for="(svc, idx) in recommendServiceItems" :key="idx" class="shfw-item ellipsis-current">
                      {{ svc }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 部门服务页面（分类ID = 3） -->
            <div v-else-if="selectedCategory === 3" class="department-service-page">
              <div class="zty-top-banner">
                <div class="zty-top-banner-content">
                  <div class="zty-top-banner-title">部门专栏</div>
                  <div class="zty-top-banner-sub-title">
                    让群众和企业少跑路、好办事，持续改善营商环境，共享"互联网+"政务服务发展成果。
                  </div>
                </div>
              </div>
              <div class="sxzwfw_classification">
                <div class="clearfix sxzwfw_theme_content">
                  <span class="dib fl sxzwfw_classification_title">部门：</span>
                  <ul class="fl sxzwfw_classification_box">
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === 'all' }"
                      @click="selectedDepartment = 'all'"
                    >
                      全部
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '11140000012150188H' }"
                      @click="selectedDepartment = '11140000012150188H'"
                    >
                      省住建厅
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '1114000001215017XH' }"
                      @click="selectedDepartment = '1114000001215017XH'"
                    >
                      省人社厅
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '1114000001215025X5' }"
                      @click="selectedDepartment = '1114000001215025X5'"
                    >
                      省交通厅
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '11140000012150129E' }"
                      @click="selectedDepartment = '11140000012150129E'"
                    >
                      省公安厅
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '1114000001215009XX' }"
                      @click="selectedDepartment = '1114000001215009XX'"
                    >
                      省教育厅
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '11140000012150356K' }"
                      @click="selectedDepartment = '11140000012150356K'"
                    >
                      省卫健委
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedDepartment === '11140000012150065G' }"
                      @click="selectedDepartment = '11140000012150065G'"
                    >
                      省发改委
                    </li>
                  </ul>
                </div>
                <div class="clearfix sxzwfw_theme_content">
                  <span class="dib fl sxzwfw_classification_title">行政审批：</span>
                  <ul class="fl sxzwfw_classification_box">
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === 'all' }"
                      @click="selectedApprovalType = 'all'"
                    >
                      全部
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '01' }"
                      @click="selectedApprovalType = '01'"
                    >
                      行政审批许可
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '05' }"
                      @click="selectedApprovalType = '05'"
                    >
                      行政审批给付
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '07' }"
                      @click="selectedApprovalType = '07'"
                    >
                      行政审批确认
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '08' }"
                      @click="selectedApprovalType = '08'"
                    >
                      行政审批奖励
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '09' }"
                      @click="selectedApprovalType = '09'"
                    >
                      行政审批裁决
                    </li>
                    <li
                      class="fl tc sxzwfw_classification_theme"
                      :class="{ active: selectedApprovalType === '02' }"
                      @click="selectedApprovalType = '02'"
                    >
                      行政审批处罚
                    </li>
                  </ul>
                </div>
              </div>
              <div class="department-services-list">
                <div class="services-list-header">
                  <div class="header-content">
                    <h3>部门服务事项</h3>
                    <div class="search-box-small">
                      <input type="text" placeholder="搜索事项..." class="search-input-small" />
                      <button class="search-button-small">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <circle cx="11" cy="11" r="8" />
                          <path d="M21 21l-4.35-4.35" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
                <div class="services-table">
                  <table>
                    <thead>
                      <tr>
                        <th>事项名称</th>
                        <th>办理机构</th>
                        <th>承诺时限</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      <template v-for="item in departmentServices" :key="item.id">
                        <tr v-for="(subItem, index) in item.subItems" :key="index">
                          <td class="service-name">
                            <div class="service-info">
                              <div class="service-title">
                                {{ subItem.name }}
                                <span class="service-subtitle">{{ subItem.type }}</span>
                              </div>
                            </div>
                          </td>
                          <td>{{ item.department }}</td>
                          <td>{{ item.timeLimit }}</td>
                          <td class="service-actions">
                            <a href="#" class="action-btn guide">办事指南</a>
                            <a href="#" class="action-btn apply">在线办理</a>
                          </td>
                        </tr>
                      </template>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 公告区（首页底部） -->
        <div v-if="selectedCategory === 0" class="announcements">
          <div class="ann-tabs">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              class="ann-tab-item"
              :class="[{ active: activeTab === tab.id }]"
              @click="activeTab = tab.id"
            >
              {{ tab.name }}
            </button>
          </div>
          <div class="ann-list">
            <div v-for="item in announcements" :key="item.id" class="ann-item">
              <span class="ann-tag" :class="[item.type]">{{ item.typeText }}</span>
              <span class="ann-text">{{ item.title }}</span>
              <span class="ann-date">{{ item.date }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div v-if="activePage === 'home'" class="sh-footer">
      <div>© 2026 政务服务平台 让服务更便捷</div>
    </div>

    <!-- 我的页面 -->
    <div v-if="activePage === 'my'" class="my-page">
      <div class="container">
        <div class="my-section-row">
          <div class="my-section half-width">
            <h3 class="section-title">
              <div class="section-icon">📋</div>
              我的待办
            </h3>
            <div class="my-cards">
              <div v-for="card in myCards" :key="card.title" class="my-card">
                <div class="card-content">
                  <div class="card-value">{{ card.value }}</div>
                  <div class="card-title">{{ card.title }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="my-section half-width">
            <h3 class="section-title">
              <div class="section-icon">📜</div>
              我的证件
            </h3>
            <div class="my-documents">
              <div v-for="doc in myDocuments" :key="doc.name" class="document-item">
                <div class="document-icon">{{ doc.icon }}</div>
                <span class="document-name">{{ doc.name }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="my-section-row">
          <div class="my-section one-fifth">
            <h3 class="section-title">
              <div class="section-icon">⭐</div>
              常用服务
            </h3>
            <div class="my-services">
              <div v-for="svc in myServices" :key="svc.name" class="service-item">
                <div class="service-icon" v-html="sanitizeRichTextHtml(svc.icon)"></div>
                <span class="service-name">{{ svc.name }}</span>
              </div>
            </div>
          </div>
          <div class="my-section two-fifths">
            <h3 class="section-title">
              <div class="section-icon">📢</div>
              消息通知
            </h3>
            <div class="my-messages">
              <div v-for="msg in myMessages" :key="msg.title" class="message-item">
                <div class="message-icon">{{ msg.icon }}</div>
                <div class="message-content">
                  <div class="message-title">{{ msg.title }}</div>
                  <div class="message-text">{{ msg.text }}</div>
                  <div class="message-time">{{ msg.time }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="my-section three-fifths">
            <h3 class="section-title">
              <div class="section-icon">⚙️</div>
              设置
            </h3>
            <div class="my-settings">
              <div v-for="setting in mySettings" :key="setting.name" class="setting-item">
                <div class="setting-icon">{{ setting.icon }}</div>
                <span class="setting-name">{{ setting.name }}</span>
                <div class="setting-arrow">→</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 悬浮面板 -->
    <div v-if="activePage === 'home'" class="floating-panel">
      <div
        class="floating-item"
        role="button"
        tabindex="0"
        @click="handleFloatingClick('government')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 21h18M9 8h1M9 12h1M9 16h1M14 8h1M14 12h1M14 16h1M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
        </svg>
        <span>找政府</span>
      </div>
      <div
        class="floating-item"
        role="button"
        tabindex="0"
        @click="handleFloatingClick('fund')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
        <span>找资金</span>
      </div>
      <div
        class="floating-item"
        role="button"
        tabindex="0"
        @click="handleFloatingClick('app')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path
            d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
          />
        </svg>
        <span>找应用</span>
      </div>
      <div
        class="floating-item"
        role="button"
        tabindex="0"
        @click="handleFloatingClick('policy')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        </svg>
        <span>找政策</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
a {
  text-decoration: none;
}

.service-hall {
  width: 100%;
  height: 100%;
  background: #f8f9fb;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--text-1, rgb(26, 26, 26));
  line-height: 1.5;
  overflow-y: auto;
}

/* 顶部 */
.sh-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.header-inner {
  /*max-width: 1400px;*/
  margin: 0 auto;
  padding: 0 24px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.logo-icon {
  width: 28px;
  height: 28px;
  color: #1890ff;
}
.logo-text {
  font-size: 18px;
  font-weight: 600;
  color: #1890ff;
}

.header-nav {
  display: flex;
  align-items: center;
  gap: 8px;
}
.nav-tabs {
  display: flex;
  gap: 4px;
}
.nav-item {
  padding: 8px 16px;
  font-size: 18px;
  color: #000000;
  font-weight: 400;
  cursor: pointer;
  transition: all 0.2s;
  background: none;
  border: none;
}
.nav-item:hover {
  color: #0084ff;
}
.nav-item.active {
  color: #0084ff;
  font-weight: 500;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}
.header-search-group {
  display: flex;
  align-items: center;
  justify-content: center;
}
.header-search-input {
  display: flex;
  align-items: center;
  width: 200px;
  padding: 6px 12px;
  border: 1px solid #d9d9d9;
  border-right: none;
  font-size: 14px;
  outline: none;
  height: 34px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.header-search-input:focus {
  border-color: #40a9ff;
}
.header-search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  background: #1890ff;
  color: #fff;
  border: none;
  cursor: pointer;
  height: 34px;
  font-size: 14px;
  margin-left: 0 !important;
}
.header-search-btn:hover {
  background: #40a9ff;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}
.action-item {
  font-size: 14px;
  color: #666;
  cursor: pointer;
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.2s;
}
.action-item:hover {
  color: #1890ff;
}
.sh-badge {
  position: relative;
  display: inline-flex;
}
.badge-count {
  position: absolute;
  top: -8px;
  right: -10px;
  background: #ff4d4f;
  color: #fff;
  font-size: 10px;
  padding: 2px 5px;
  min-width: 16px;
  text-align: center;
}
.sh-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  cursor: pointer;
}
.sh-avatar-large {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.3);
  transition: all 0.3s ease;
  border: 2px solid rgba(255, 255, 255, 0.3);
  flex-shrink: 0;
}
.sh-avatar-large:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 16px rgba(24, 144, 255, 0.4);
  border-color: rgba(255, 255, 255, 0.6);
}

/* 内容区 */
.sh-content {
  padding: 24px 0;
  background: #f8f9fb;
}
.container {
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 1px;
}

/* Hero */
.hero-section {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  background-color: #f8f9fb;
  padding: 40px;
  margin-bottom: 24px;
  position: relative;
  display: flex;
  gap: 24px;
  align-items: flex-start;
  width: 100vw;
  margin-left: calc(-50vw + 50%);
  margin-right: calc(-50vw + 50%);
  box-sizing: border-box;
}
.hero-content-wrapper {
  max-width: 1440px;
  margin: 0 auto;
  display: flex;
  gap: 24px;
  align-items: flex-start;
  width: 100%;
}

.cyfw {
  position: relative;
  z-index: 10;
  background: transparent;
  padding: 0;
  height: 388px;
  box-shadow: none;
  border: none;
  width: 350px;
  flex-shrink: 0;
  margin-top: 8px;
}
.user-card,
.habbit-card {
  border-radius: 0 !important;
  margin-bottom: 12px;
  background: rgb(var(--container-bg-color, 255 255 255)) !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06) !important;
  padding: 16px !important;
  border: none !important;
}
.maninfo {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.manM {
  flex: 1;
}
.man-name-nologin {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}
.man-card {
  display: flex;
  gap: 16px;
  font-size: 14px;
  color: #666;
}
.man-tag {
  font-size: 12px;
  padding: 2px 8px;
  background: #e6f7ff;
  color: #1890ff;
  border-radius: 10px;
}
.man-tag-warn {
  background: #fff7e6;
  color: #fa8c16;
}
.bsnum {
  font-weight: 600;
  color: #1890ff;
}
.manR-nologin {
  display: flex;
  gap: 12px;
  font-size: 14px;
  flex-shrink: 0;
}
.man-login,
.man-reg {
  cursor: pointer;
  padding: 4px 12px;
  border-radius: 4px;
  transition: all 0.3s ease;
}
.man-login {
  background: #1890ff;
  color: #fff;
}
.man-login:hover {
  background: #40a9ff;
}
.man-reg {
  border: 1px solid #1890ff;
  color: #1890ff;
}
.man-reg:hover {
  background: #e6f7ff;
}
.sh-btn-primary {
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 4px 12px;
  cursor: pointer;
  font-size: 14px;
}
.sh-btn-primary:hover {
  background: #40a9ff;
}
.sh-btn-primary.small {
  padding: 4px 12px;
  font-size: 13px;
}

.habbit_title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
}
.gradient-text {
  background: linear-gradient(252deg, rgba(32, 128, 240, 0.6), #2080f0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-weight: 600;
}
.gradient-text-large {
  background: linear-gradient(252deg, rgba(32, 128, 240, 0.6), #2080f0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-weight: 600;
  font-size: 28px;
}
.gradient-text-warn {
  background: linear-gradient(252deg, rgba(32, 128, 240, 0.6), #2080f0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-weight: 500;
  font-size: 14px;
}
.habbit-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 8px;
}
.list_item {
  font-size: 13px;
  color: #666;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.3s ease;
}
.list_item:hover {
  color: #1890ff;
}
.servicename {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cyfwBtn {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-top: 12px;
}
.cyfwBtnItem {
  position: relative;
  cursor: pointer;
  text-align: center;
  padding: 8px 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  transition: all 0.25s;
}
.cyfwBtnItem:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.btn-icon {
  width: 42px;
  height: 42px;
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  margin: 0 auto;
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.3);
  transition: all 0.3s ease;
  border: 2px solid rgba(255, 255, 255, 0.3);
}
.btn-icon:hover {
  transform: translateY(-4px) scale(1.05);
  box-shadow: 0 6px 16px rgba(24, 144, 255, 0.4);
  border-color: rgba(255, 255, 255, 0.6);
}
.btn-icon :deep(svg) {
  width: 16px;
  height: 16px;
}
.cyfwBtnItem p {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 4px 0 0 0;
  white-space: nowrap;
}

.itemBox {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 320px;
  max-width: 420px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  padding: 16px;
  z-index: 9999;
  margin-top: 8px;
  pointer-events: auto;
  transition: all 0.3s ease;
  white-space: nowrap;
  display: block;
}
.cyfwBtnItem:nth-child(3) .itemBox,
.cyfwBtnItem:nth-child(4) .itemBox {
  left: auto;
  right: 0;
}
.itemBox h4 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 0 0 12px 0;
}
.itemUl {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.itemUl li {
  width: calc(50% - 6px);
}
.itemUl a {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #666;
  padding: 8px;
  border-radius: 4px;
  text-decoration: none;
  transition: all 0.3s ease;
}
.itemUl a:hover {
  background: #f5f5f5;
  color: #1890ff;
}
.item-icon {
  font-size: 16px;
  width: 24px;
  height: 24px;
  text-align: center;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #1890ff;
  margin-right: 8px;
  flex-shrink: 0;
}
.item-icon :deep(svg) {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  fill: none;
}

.hero-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.search-section {
  text-align: center;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: transparent;
  padding: 24px;
  box-shadow: none;
  border: none;
  width: 686px;
  margin: 0 auto;
}
.search-section-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.main-title {
  font-size: 32px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 8px;
}
.sub-title {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.9);
  margin-bottom: 28px;
}
.search-box {
  display: flex;
  justify-content: center;
  gap: 8px;
  width: 686px;
  margin: 0 auto;
}
.search-input-large {
  flex: 1;
  padding: 4px 12px;
  border: 1px solid #d9d9d9;
  font-size: 12px;
  outline: none;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
  height: 34px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.search-input-large:focus {
  border-color: #40a9ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}
.search-button {
  padding: 4px 16px;
  background: linear-gradient(135deg, #008cffff 0%, #008cffff 100%);
  color: #fff;
  border: none;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(79, 70, 229, 0.3);
  height: 34px;
}
.search-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.4);
}

.quick-access {
  display: flex;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
  position: relative;
  z-index: 1;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  transition: all 0.25s;
  min-width: 70px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.quick-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  background: rgb(var(--container-bg-color, 255 255 255));
}
.quick-item-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  gap: 6px;
}
.quick-icon {
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, #e6f4ff 0%, #d4edfc 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1890ff;
  font-size: 20px;
  margin-bottom: 4px;
  flex-shrink: 0;
}
.quick-icon :deep(svg) {
  width: 24px;
  height: 24px;
}
.quick-text {
  font-size: 13px;
  color: #595959;
  white-space: nowrap;
  text-align: center;
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
}

/* Banner */
.banner-section {
  display: flex;
  gap: 16px;
  margin-bottom: 32px;
  align-items: stretch;
  position: relative;
  left: 50%;
  transform: translateX(-50%);
  width: 1440px;
  max-width: 100%;
}
.banner-carousel {
  width: 34%;
  min-height: 220px;
  overflow: hidden;
  position: relative;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.25s;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.banner-carousel:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.carousel-track {
  display: flex;
  transition: transform 0.5s ease;
  height: 100%;
}
.carousel-slide {
  min-width: 100%;
  height: 100%;
}
.banner-content {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  color: #fff;
}
.banner-text {
  flex: 1;
  margin-left: 40px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
}
.banner-text .gradient-text-large {
  color: white !important;
}
.banner-title {
  font-size: 28px;
  font-weight: 600;
  margin-bottom: 12px;
}
.banner-desc {
  font-size: 15px;
  opacity: 0.9;
  margin: 8px 0;
  color: #fff;
}
.banner-btn {
  padding: 8px 20px;
  background-color: #18a058;
  color: white;
  border: none;
  cursor: pointer;
  font-size: 13px;
  align-self: flex-start;
  transition: all 0.3s;
}
.banner-btn:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}
.banner-image {
  font-size: 72px;
  opacity: 0.8;
}

.carousel-dots {
  position: absolute;
  bottom: 40px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: all 0.3s;
}
.dot.active {
  width: 24px;
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
}

.carousel-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-1, rgb(26, 26, 26));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  transition: all 0.25s;
  z-index: 10;
}
.carousel-btn:hover {
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}
.carousel-btn svg {
  width: 20px;
  height: 20px;
}
.carousel-btn-prev {
  left: 6px;
}
.carousel-btn-next {
  right: 6px;
}

.banner-notice {
  width: 34%;
  height: 220px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Ccircle cx='280' cy='20' r='80' fill='none' stroke='%231890ff' stroke-width='0.5' opacity='0.15'/%3E%3Ccircle cx='280' cy='20' r='50' fill='none' stroke='%231890ff' stroke-width='0.5' opacity='0.1'/%3E%3Ccircle cx='20' cy='180' r='60' fill='none' stroke='%23667eea' stroke-width='0.5' opacity='0.1'/%3E%3C/svg%3E")
    right bottom/cover no-repeat #fff;
  padding: 0%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: all 0.25s;
  min-width: 0;
  cursor: pointer;
  flex-shrink: 0;
}
.banner-notice:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  transform: translateY(-4px);
}
.notice-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
  padding: 4px 0;
}
.notice-more-btn {
  font-size: 14px;
  color: #57606a;
  background: #f6f8fa;
  padding: 6px 16px;
  border: 1px solid #e1e4e8;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.notice-more-btn:hover {
  background: #eaecef;
  border-color: #d0d7de;
  color: #24292e;
}
.notice-list {
  overflow-y: auto;
  flex: 1;
  padding: 0 16px 0 0;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.notice-list::-webkit-scrollbar {
  display: none;
}
.notice-item {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}
.notice-item:hover {
  background: #f5f8ff;
  padding-left: 8px;
}
.notice-item:last-child {
  border-bottom: none;
}
.notice-tag {
  font-size: 10px;
  padding: 2px 8px;
  margin-right: 8px;
  flex-shrink: 0;
}
.notice-tag.notice {
  background: #e6f7ff;
  color: #1890ff;
}
.notice-tag.news {
  background: #f6ffed;
  color: #52c41a;
}
.notice-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 13px;
  line-height: 1.3;
}
.notice-date {
  font-size: 12px;
  color: #666;
  margin-left: 12px;
  white-space: nowrap;
  flex-shrink: 0;
  padding-right: 16px;
}

.quick-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 12px;
  min-height: 220px;
  flex-shrink: 0;
}
.grid-item {
  background: rgb(var(--container-bg-color, 255 255 255));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.25s;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.grid-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.grid-icon {
  width: 45px;
  height: 45px;
  color: #1890ff;
  background: linear-gradient(135deg, #e6f4ff 0%, #d4edfc 100%);
  padding: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.grid-icon :deep(svg) {
  width: 100%;
  height: 100%;
}
.grid-name {
  font-size: 14px;
  color: #595959;
  text-align: center;
}

/* 用户信息悬浮 */
.user-info-inline {
  position: absolute;
  top: 16px;
  left: 16px;
  width: 20%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0);
  border-radius: 8px;
  color: #fff;
  z-index: 10;
}
.user-avatar-small {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}
.user-info-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}
.user-name-small {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.user-welcome {
  font-size: 11px;
  color: #666;
}
.user-quick-stats {
  display: flex;
  gap: 12px;
  margin-left: auto;
  flex-shrink: 0;
}
.quick-stat {
  font-size: 11px;
  color: #666;
}
.stat-red {
  font-size: 14px;
  color: #ff4d4f;
  margin-right: 2px;
}
.stat-blue {
  font-size: 14px;
  color: #1890ff;
  margin-right: 2px;
}
.stat-green {
  font-size: 14px;
  color: #52c41a;
  margin-right: 2px;
}

/* 特色专题 */
.special-topics {
  margin-bottom: 32px;
}
.special-topics-container {
  width: 100%;
}
.special-topics-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #eaecef;
}
.special-topics .section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.special-topics .section-title {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a1a;
  display: flex;
  align-items: center;
  gap: 8px;
}
.title-space {
  display: flex;
  align-items: center;
  gap: 12px;
}
.title-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  font-size: 24px;
}
.title-icon :deep(svg) {
  width: 24px;
  height: 24px;
}
.title-text {
  line-height: 1;
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.more-link {
  font-size: 14px;
  color: #57606a;
  background: #f6f8fa;
  padding: 6px 16px;
  border-radius: 16px;
  border: 1px solid #e1e4e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  cursor: pointer;
  transition: all 0.2s ease;
}
.more-link:hover {
  background: #eaecef;
  border-color: #d0d7de;
  color: #24292e;
}

.topics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}
.topic-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  cursor: pointer;
  transition: all 0.25s;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.topic-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.topic-image {
  height: 100px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background-size: cover;
  background-position: center;
}
.topic-icon {
  font-size: 40px;
}
.topic-content {
  padding: 16px;
}
.topic-tag {
  display: inline-block;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 500;
  margin-bottom: 8px;
}
.topic-tag.hot {
  background: #fff2e6;
  color: #fa541c;
}
.topic-tag.new {
  background: #e6f7ff;
  color: #1890ff;
}
.topic-tag.easy {
  background: #f6ffed;
  color: #52c41a;
}
.topic-tag.special {
  background: #f9f0ff;
  color: #722ed1;
}
.topic-title {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 6px;
}
.topic-desc {
  font-size: 12px;
  color: #8c8c8c;
  line-height: 1.5;
}

/* 服务列表 */
.main-content {
  width: 100%;
}
.content-area {
  flex: 1;
  min-width: 0;
}
.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #eaecef;
}
.content-title-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}
.content-title-wrapper svg {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}
.content-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  margin: 0;
}
.content-count {
  font-size: 14px;
  color: #57606a;
  background: #f6f8fa;
  padding: 6px 16px;
  border-radius: 16px;
  border: 1px solid #e1e4e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  cursor: pointer;
  transition: all 0.2s ease;
}

.service-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.service-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  cursor: pointer;
  transition: all 0.3s ease;
  border: 1px solid #e0e0e0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.service-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #d0d7de;
}
.card-content {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.card-icon {
  width: 56px;
  height: 56px;
  color: #1890ff;
  background: #f0f9ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 4px rgba(24, 144, 255, 0.1);
}
.card-icon :deep(svg) {
  width: 28px;
  height: 28px;
}
.card-body {
  flex: 1;
}
.card-title {
  font-size: 16px;
  color: #57606a;
  font-weight: 600;
  margin-bottom: 8px;
  line-height: 1.5;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.card-desc {
  font-size: 14px;
  color: #7d7d7d;
  line-height: 1.4;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 6px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.card-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.card-tag {
  font-size: 12px;
  padding: 4px 12px;
  background: #f6f8fa;
  color: #57606a;
  border: 1px solid #e1e4e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.card-btn {
  padding: 8px 24px;
  background: #0969da;
  color: #fff;
  border: none;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  opacity: 0;
  transform: translateY(5px);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.card-btn:hover {
  background: #065cc3;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(9, 105, 218, 0.3);
}
.service-card:hover .card-btn {
  opacity: 1;
  transform: translateY(0);
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 30px;
  padding: 0;
  background: none;
  border-radius: 0;
  box-shadow: none;
}
.pagination-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.page-btn {
  padding: 10px 20px;
  border: 1px solid #1890ff;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #1890ff;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 14px;
  font-weight: 500;
}
.page-btn:hover:not(:disabled) {
  background: #e6f7ff;
  border-color: #40a9ff;
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.2);
}
.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  border-color: #d9d9d9;
  color: #d9d9d9;
}
.page-info {
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 14px;
  font-weight: 500;
  min-width: 80px;
  text-align: center;
  background: #f5f5f5;
  padding: 10px 16px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.empty-box {
  text-align: center;
  padding: 60px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.empty-icon {
  width: 48px;
  height: 48px;
  margin: 0 auto 12px;
  color: #bfbfbf;
  display: block;
}
.empty-box p {
  color: #8c8c8c;
  font-size: 14px;
}

/* 社会服务 & 推荐服务 */
.service-hot-content {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px 24px;
  margin-top: 32px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.25s;
}
.service-hot-content:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.service-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.title-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}
.service-link {
  font-size: 14px;
  color: #1890ff;
  text-decoration: none;
}
.service-link:hover {
  text-decoration: underline;
}
.more-image {
  font-size: 14px;
  color: #57606a;
  background: #f6f8fa;
  padding: 6px 16px;
  border: 1px solid #e1e4e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  cursor: pointer;
  transition: all 0.2s ease;
}
.more-image:hover {
  background: #eaecef;
  border-color: #d0d7de;
  color: #24292e;
}
.service-hot-content-body {
  display: flex;
  gap: 24px;
}
.service-left {
  flex: 1;
  min-width: 0;
}
.shfw-bg {
  display: flex;
  gap: 0;
  border-radius: 8px;
  overflow: hidden;
}
.shfe-left {
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-right: 20px;
  flex: 0 0 20%;
  max-width: 30%;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  padding: 20px;
  border-radius: 8px 0 0 8px;
  color: white;
  background-size: cover;
}
.shfe-left .service-title {
  color: white;
  font-weight: bold;
  margin-bottom: 16px;
  font-size: 16px;
}
.shfe-left .a-txt {
  color: white;
  text-decoration: none;
}
.shfe-left .click:hover .a-txt {
  color: #e6e6e6;
}
.service-right {
  flex: 1;
  min-width: 0;
  background: linear-gradient(135deg, #f5f5f5 0%, #e8e8e8 100%);
  background-size: auto 100%;
  padding: 20px;
  border-radius: 0 8px 8px 0;
}
.service-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}
.service-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.service-list li {
  margin-bottom: 8px;
}
.service-item {
  font-size: 14px;
  color: #666;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.service-item:hover {
  color: #1890ff;
}
.service-item:last-child {
  border-bottom: none;
}
.ellipsis-current {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.a-txt {
  text-decoration: none;
  color: var(--text-1, rgb(26, 26, 26));
}
.click {
  cursor: pointer;
  transition: all 0.2s ease;
}
.click:hover .a-txt {
  color: #1890ff;
}
.shfw-rm {
  margin-bottom: 10px;
}
.shfw-list {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.shfw-item {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 10px 16px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  text-align: center;
}
.shfw-item:hover {
  color: #1890ff;
  border-color: #1890ff;
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.15);
}

/* 分类横条 */
.service-category-banner {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 40px 0;
  margin-bottom: 32px;
  border-radius: 8px;
}
.service-category-banner-content {
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 24px;
  color: #fff;
}
.service-category-banner-title {
  font-size: 28px;
  font-weight: 600;
  margin-bottom: 12px;
}
.service-category-banner-sub-title {
  font-size: 16px;
  line-height: 1.5;
  opacity: 0.9;
  font-weight: 400;
}
.zty-top-banner-sub-title {
  font-size: 14px;
  opacity: 0.9;
  line-height: 1.6;
  font-weight: 400;
}
.zty-top-banner-content {
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 24px;
  color: #fff;
}
.zty-top-banner-title {
  font-size: 28px;
  font-weight: 600;
  margin-bottom: 12px;
}

/* 部门服务 */
.department-service-page {
  width: 100%;
}
.zty-top-banner {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  padding: 40px 0;
  margin-bottom: 24px;
  border-radius: 8px;
}

.sxzwfw_classification {
  background: #f5f5f5;
  padding: 20px 24px;
  border-radius: 8px;
  margin-bottom: 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sxzwfw_theme_content {
  display: flex;
  align-items: center;
  gap: 12px;
}
.fl {
  display: block;
}
.tc {
  text-align: center;
}
.dib {
  display: inline-block;
}
.fr {
  float: right;
}
.clearfix::after {
  content: '';
  display: table;
  clear: both;
}
.sxzwfw_classification_title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-right: 12px;
  line-height: 34px;
  width: 80px;
  text-align: right;
  flex-shrink: 0;
}
.sxzwfw_classification_box {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sxzwfw_classification_theme {
  padding: 6px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.sxzwfw_classification_theme:hover {
  border-color: #1890ff;
  color: #1890ff;
}
.sxzwfw_classification_theme.active {
  background: #1890ff;
  color: #fff;
  border-color: #1890ff;
}
.sxzwfw_theme_more_box {
  margin-left: 12px;
  line-height: 34px;
  color: #1890ff;
  cursor: pointer;
}
.sxzwfw_theme_more {
  margin-right: 4px;
}

.department-services-list {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  padding: 24px;
}
.services-list-header {
  margin-bottom: 24px;
}
.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.header-content h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 0;
}
.search-box-small {
  display: flex;
  align-items: center;
  gap: 8px;
}
.search-input-small {
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 14px;
  width: 200px;
  outline: none;
}
.search-button-small {
  padding: 8px 12px;
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}
.search-button-small:hover {
  background: #40a9ff;
}
.search-button-small svg {
  width: 16px;
  height: 16px;
}

.services-table {
  width: 100%;
  overflow-x: auto;
}
.services-table table {
  width: 100%;
  border-collapse: collapse;
}
.services-table th {
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 12px 16px;
  text-align: left;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.services-table td {
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 16px;
  font-size: 15px;
  color: #666;
}
.service-name {
  width: 60%;
}
.service-info {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
}
.service-title {
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
  flex: 1;
  word-wrap: break-word;
  white-space: normal;
  text-align: left;
}
.service-title .service-subtitle {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 2px;
  font-size: 12px;
  background: #e6f7ff;
  color: #1890ff;
  white-space: nowrap;
  vertical-align: middle;
}
.service-actions {
  text-align: right;
  width: 15%;
}
.action-btn {
  display: inline-block;
  padding: 4px 12px;
  margin-right: 8px;
  border: 1px solid #1890ff;
  border-radius: 4px;
  font-size: 12px;
  text-decoration: none;
  transition: all 0.2s;
}
.action-btn.guide {
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #1890ff;
}
.action-btn.apply {
  background: #1890ff;
  color: #fff;
}
.action-btn:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}
.action-btn:last-child {
  margin-right: 0;
}

/* 公告区 */
.announcements {
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Ccircle cx='280' cy='20' r='80' fill='none' stroke='%231890ff' stroke-width='0.5' opacity='0.15'/%3E%3Ccircle cx='280' cy='20' r='50' fill='none' stroke='%231890ff' stroke-width='0.5' opacity='0.1'/%3E%3Ccircle cx='20' cy='180' r='60' fill='none' stroke='%23667eea' stroke-width='0.5' opacity='0.1'/%3E%3C/svg%3E")
    right bottom/cover no-repeat #fff;
  padding: 12px 16px;
  margin-top: 16px;
  cursor: pointer;
  transition: all 0.25s;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  height: 220px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.announcements:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.ann-tabs {
  display: flex;
  gap: 20px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-bottom: 8px;
  font-size: 14px;
}
.ann-tab-item {
  padding: 8px 16px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  border: none;
  background: none;
  transition: all 0.2s;
}
.ann-tab-item.active {
  color: #1890ff;
  background: #e6f7ff;
  font-weight: 500;
}
.ann-tab-item:hover {
  color: #1890ff;
}
.ann-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}
.ann-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 13px;
}
.ann-tag {
  padding: 1px 6px;
  font-size: 10px;
  flex-shrink: 0;
}
.ann-tag.notice {
  background: #fff2e6;
  color: #fa8c16;
}
.ann-tag.news {
  background: #e6f7ff;
  color: #1890ff;
}
.ann-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-1, rgb(26, 26, 26));
}
.ann-date {
  color: #999;
  flex-shrink: 0;
}

/* Tabs */
.tabs-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.tabs {
  display: flex;
  gap: 16px;
  margin-bottom: 0;
}
.tab-item {
  padding: 8px 16px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}
.tab-item:hover {
  color: #1890ff;
  border-color: #e6f7ff;
  background: #f0f9ff;
}
.tab-item.active {
  color: #1890ff;
  border-color: #1890ff;
  background: #e6f7ff;
  font-weight: 500;
}
.tab-content {
  min-height: 200px;
}
.tab-pane {
  animation: fadeIn 0.3s ease;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.section-header {
  margin-bottom: 16px;
}
.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
}
.more {
  font-size: 14px;
  color: #57606a;
  background: #f6f8fa;
  padding: 6px 16px;
  border-radius: 16px;
  border: 1px solid #e1e4e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  cursor: pointer;
  transition: all 0.2s ease;
}
.more:hover {
  background: #eaecef;
  border-color: #d0d7de;
  color: #24292e;
}

.announcement-list {
  list-style: none;
}
.announcement-item {
  display: flex;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  font-size: 14px;
}
.announcement-item:last-child {
  border-bottom: none;
}
.announcement-tag {
  padding: 2px 8px;
  border-radius: 2px;
  font-size: 12px;
  margin-right: 12px;
}
.announcement-tag.notice {
  background: #fff2e8;
  color: #fa8c16;
}
.announcement-tag.news {
  background: #e6f7ff;
  color: #1890ff;
}
.announcement-tag.guide {
  background: #f6ffed;
  color: #52c41a;
}
.announcement-tag.policy {
  background: #f9f0ff;
  color: #722ed1;
}
.announcement-text {
  flex: 1;
  color: var(--text-1, rgb(26, 26, 26));
}
.announcement-date {
  color: #bfbfbf;
  font-size: 13px;
  margin-left: 16px;
}

.footer {
  text-align: center;
  padding: 24px;
  color: #8c8c8c;
  font-size: 13px;
}

/* Footer */
.sh-footer {
  background: rgb(var(--container-bg-color, 255 255 255));
  text-align: center;
  padding: 16px;
  color: #8c8c8c;
  font-size: 12px;
}

/* 悬浮面板 */
.floating-panel {
  position: fixed;
  right: 30px;
  bottom: 50px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  z-index: 9999;
}
.floating-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 7px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 70px;
}
.floating-item span {
  font-size: 12px;
  color: #666;
}
.floating-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
  background: linear-gradient(135deg, #40a9ff 0%, #1890ff 100%);
  color: #fff;
}
.floating-item:hover span {
  color: #fff;
}

/* 我的页面 */
.my-page {
  min-height: 100vh;
  background: #fbfbfb;
  padding: 16px 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}
.my-section-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}
.my-section {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  transition: all 0.3s ease;
  flex: 1;
}
.my-section:hover {
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
  transform: translateY(-1px);
}
.half-width {
  flex: 1;
  margin-bottom: 0;
}
.one-third {
  flex: 1;
  margin-bottom: 0;
}
.two-thirds {
  flex: 2;
  margin-bottom: 0;
}
.one-fifth {
  flex: 2;
  margin-bottom: 0;
}
.two-fifths {
  flex: 1;
  margin-bottom: 0;
}
.three-fifths {
  flex: 1;
  margin-bottom: 0;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 600;
  color: #1a1a1a;
  margin: 0 0 20px 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}
.section-icon {
  font-size: 24px;
  color: #4361ee;
}
.my-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.my-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  transition: all 0.3s ease;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  min-height: 120px;
  justify-content: center;
}
.my-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(67, 97, 238, 0.3);
  border-color: rgba(67, 97, 238, 0.3);
}
.card-icon {
  font-size: 24px;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}
.my-card:hover .card-icon {
  background: rgba(255, 255, 255, 0.2);
  transform: scale(1.05);
}
.my-card .card-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}
.my-card .card-title {
  font-size: 16px;
  color: #444242;
  margin: 0;
  font-weight: 600;
  white-space: nowrap;
}
.my-card .card-value {
  font-size: 24px;
  font-weight: 700;
  color: #1a1a1a;
  margin: 0;
  line-height: 1.2;
}

.my-documents {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.document-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  transition: all 0.3s ease;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  min-height: 120px;
  justify-content: center;
}
.document-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(67, 97, 238, 0.3);
  border-color: rgba(67, 97, 238, 0.3);
}
.document-icon {
  font-size: 28px;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}
.document-item:hover .document-icon {
  transform: scale(1.05) rotate(3deg);
  box-shadow: 0 4px 12px rgba(67, 97, 238, 0.3);
}
.document-name {
  font-size: 12px;
  color: #666;
  font-weight: 500;
  transition: all 0.3s ease;
  text-align: center;
}
.document-item:hover .document-name {
  color: #4361ee;
  font-weight: 600;
}

.my-services {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.service-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  transition: all 0.3s ease;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  min-height: 120px;
  justify-content: center;
}
.service-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(67, 97, 238, 0.3);
  border-color: rgba(67, 97, 238, 0.3);
}
.service-icon {
  color: #4cc9f0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #4cc9f0 0%, #4361ee 100%);
  border-radius: 8px;
  padding: 6px;
  box-shadow: 0 4px 12px rgba(76, 201, 240, 0.3);
}
.service-icon :deep(svg) {
  width: 100%;
  height: 100%;
  color: #fff;
}
.service-name {
  font-size: 12px;
  color: #666;
  text-align: center;
}

.my-messages {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.message-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  transition: all 0.3s;
}
.message-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(67, 97, 238, 0.3);
  border-color: rgba(67, 97, 238, 0.3);
}
.message-icon {
  font-size: 16px;
  flex-shrink: 0;
  margin-top: 2px;
}
.message-content {
  flex: 1;
}
.message-title {
  font-size: 13px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 2px;
}
.message-text {
  font-size: 11px;
  color: #666;
  margin-bottom: 2px;
}
.message-time {
  font-size: 10px;
  color: #999;
}

.my-settings {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.setting-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  transition: all 0.3s;
  min-height: 70px;
}
.setting-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(247, 37, 133, 0.3);
  border-color: rgba(247, 37, 133, 0.3);
}
.setting-icon {
  font-size: 16px;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, #f72585 0%, #7209b7 100%);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}
.setting-name {
  flex: 1;
  font-size: 13px;
  color: #666;
}
.setting-arrow {
  color: #999;
  font-size: 16px;
}

/* 响应式 */
@media (max-width: 768px) {
  .header-inner {
    flex-wrap: wrap;
    height: auto;
    padding: 12px 16px;
    gap: 12px;
  }
  .header-right {
    order: 3;
    width: 100%;
    justify-content: center;
  }
  .search-bar .search-input {
    width: 100%;
  }
  .main-title {
    font-size: 24px;
  }
  .search-box {
    flex-direction: column;
  }
  .service-cards {
    grid-template-columns: 1fr;
  }
  .quick-access {
    gap: 10px;
  }
  .quick-item {
    min-width: 80px;
    padding: 14px 16px;
  }
  .banner-section {
    flex-direction: column;
  }
  .banner-carousel {
    flex: none;
    width: 100%;
  }
  .topics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .service-hot-content-body {
    flex-direction: column;
  }
  .service-left,
  .service-right {
    flex: none;
    width: 100%;
  }
  .service-right {
    margin-top: 20px;
  }
  .shfe-left {
    border-right: none;
    border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    padding-right: 0;
    padding-bottom: 20px;
    flex: none;
    max-width: 100%;
  }
  .shfw-list {
    grid-template-columns: 1fr;
  }
  .shfw-bg {
    background-position: center bottom;
    background-size: auto 50%;
  }
  .floating-panel {
    right: 20px;
    bottom: 40px;
  }
  .floating-item {
    padding: 12px;
    min-width: 80px;
  }
  .department-services-list {
    padding: 16px;
  }
  .services-table th,
  .services-table td {
    padding: 12px;
    font-size: 13px;
  }
}
</style>
