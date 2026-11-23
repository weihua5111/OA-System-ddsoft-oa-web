<script setup>
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';

const msgs = useMessage();
const searchTypeOptions = [
  { label: '全部公告', value: 'all' },
  { label: '招标公告', value: 'tender' },
  { label: '中标公示', value: 'award' },
  { label: '供应商', value: 'supplier' }
];

const iconMap = {
  Bell: 'i-carbon-notification',
  Phone: 'i-carbon-phone',
  User: 'i-carbon-user',
  OfficeBuilding: 'i-carbon-building',
  QRCode: 'i-carbon-qr-code',
  Search: 'i-carbon-search',
  ArrowRight: 'i-carbon-arrow-right',
  DataLine: 'i-carbon-chart-line',
  DocumentChecked: 'i-carbon-document',
  Trophy: 'i-carbon-trophy',
  Users: 'i-carbon-user-multiple',
  Files: 'i-carbon-folder',
  Setting: 'i-carbon-settings',
  Warning: 'i-carbon-warning',
  Download: 'i-carbon-download',
  ChatDotRound: 'i-carbon-chat',
  Location: 'i-carbon-location',
  Building: 'i-carbon-building',
  Coin: 'i-carbon-currency-dollar',
  Calendar: 'i-carbon-calendar',
  View: 'i-carbon-view',
  Pointer: 'i-carbon-cursor-2',
  Star: 'i-carbon-star',
  Folder: 'i-carbon-folder',
  Document: 'i-carbon-document',
  DocumentCopy: 'i-carbon-copy',
  Upload: 'i-carbon-upload',
  Top: 'i-carbon-arrow-up'
};
const getIconClass = name => iconMap[name] || 'i-carbon-circle-dash';

// ==================== 全局状态 ====================
const currentPage = ref('home');
const currentNoticeType = ref('tender');
const currentDetailId = ref(1);
const searchType = ref('all');
const searchKeyword = ref('');
const hotWords = ['信息化建设', '医疗设备', '市政工程', '物业服务'];

// ==================== 通用映射 ====================
const typeMap = {
  tender: '招标公告',
  award: '中标公示',
  correction: '更正公告',
  cancellation: '废标公告'
};
const tagTypeMap = {
  tender: 'primary',
  award: 'success',
  correction: 'warning',
  cancellation: 'danger'
};

// ==================== 首页数据 ====================
const banners = ref([
  {
    title: '阳光交易 智慧采购',
    desc: '打造全流程电子化招投标平台，公开透明、高效便捷，助力公共资源交易数字化转型升级',
    btnText: '进入交易系统',
    accent: '全流程电子化',
    stats: [
      { label: '今日新增', value: '86' },
      { label: '待办事项', value: '24' },
      { label: '重点项目', value: '12' }
    ],
    bg: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 50%, #0284c7 100%)'
  },
  {
    title: '优化营商环境 降低制度成本',
    desc: '全面推行电子保函、不见面开标，减轻企业负担，激发市场主体活力',
    btnText: '了解电子保函',
    accent: '企业服务升级',
    stats: [
      { label: '在线办理', value: '7x24h' },
      { label: '办结率', value: '99.2%' },
      { label: '平均响应', value: '8 min' }
    ],
    bg: 'linear-gradient(135deg, #065f46 0%, #059669 50%, #10b981 100%)'
  }
]);

const quickEntries = ref([
  {
    name: '供应商入库',
    desc: '企业注册与资质审核',
    badge: 'APP',
    icon: 'Users',
    gradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    page: 'supplier'
  },
  {
    name: '项目备案',
    desc: '项目登记与流程发起',
    badge: 'FLOW',
    icon: 'Files',
    gradient: 'linear-gradient(135deg, #ef4444, #dc2626)',
    page: 'guide'
  },
  {
    name: '专家抽取',
    desc: '评标专家智能抽取',
    badge: 'SYS',
    icon: 'Setting',
    gradient: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
    page: 'guide'
  },
  {
    name: '异议投诉',
    desc: '在线提交与进度追踪',
    badge: 'SAFE',
    icon: 'Warning',
    gradient: 'linear-gradient(135deg, #ec4899, #db2777)',
    page: 'complaint'
  },
  {
    name: '资料下载',
    desc: '工具、模板与指南',
    badge: 'DOC',
    icon: 'Download',
    gradient: 'linear-gradient(135deg, #06b6d4, #0891b2)',
    page: 'guide'
  }
]);

const statsData = ref([
  {
    label: '累计公告项目',
    value: '15,862',
    icon: 'DocumentChecked',
    color: 'linear-gradient(135deg, #3b82f6, #1d4ed8)'
  },
  { label: '累计交易金额', value: '¥ 1286.5亿', icon: 'Coin', color: 'linear-gradient(135deg, #10b981, #059669)' },
  { label: '入库供应商', value: '4,528', icon: 'Users', color: 'linear-gradient(135deg, #f59e0b, #d97706)' },
  { label: '全程电子化率', value: '99.2%', icon: 'DataLine', color: 'linear-gradient(135deg, #8b5cf6, #7c3aed)' }
]);

const noticeTabs = ref([
  { key: 'tender', name: '招标公告' },
  { key: 'award', name: '中标公示' },
  { key: 'correction', name: '更正公告' }
]);
const activeNoticeTab = ref('tender');

// 公告基础数据
const noticeData = ref([
  {
    id: 1,
    title: '市政务服务中心信息化系统升级改造项目公开招标公告',
    type: 'tender',
    date: '2024-01-15',
    budget: '580.00万',
    area: '市辖区',
    purchaser: '市政务服务中心',
    views: 1526
  },
  {
    id: 2,
    title: '城市轨道交通3号线一期工程机电设备采购项目',
    type: 'tender',
    date: '2024-01-14',
    budget: '3,200.00万',
    area: '高新区',
    purchaser: '市轨道交通集团',
    views: 2341
  },
  {
    id: 3,
    title: '第一人民医院医疗设备集中采购项目中标公示',
    type: 'award',
    date: '2024-01-15',
    budget: '1,280.00万',
    area: '市辖区',
    purchaser: '第一人民医院',
    views: 1892
  },
  {
    id: 4,
    title: '市民公园景观提升工程施工监理服务项目',
    type: 'tender',
    date: '2024-01-13',
    budget: '260.00万',
    area: '城东区',
    purchaser: '市园林管理局',
    views: 876
  },
  {
    id: 5,
    title: '智慧校园建设项目（二期）更正公告',
    type: 'correction',
    date: '2024-01-14',
    budget: '890.00万',
    area: '大学城',
    purchaser: '市教育局',
    views: 1203
  },
  {
    id: 6,
    title: '污水处理厂改扩建工程勘察设计服务项目',
    type: 'tender',
    date: '2024-01-12',
    budget: '450.00万',
    area: '工业园区',
    purchaser: '市水务局',
    views: 954
  },
  {
    id: 7,
    title: '公安分局警用装备采购项目废标公告',
    type: 'cancellation',
    date: '2024-01-13',
    budget: '180.00万',
    area: '城西区',
    purchaser: '市公安局',
    views: 1087
  },
  {
    id: 8,
    title: '图书馆数字资源库建设项目中标结果公示',
    type: 'award',
    date: '2024-01-12',
    budget: '320.00万',
    area: '市辖区',
    purchaser: '市文化广电旅游局',
    views: 642
  }
]);

const currentNoticeList = computed(() => {
  return noticeData.value.filter(n => n.type === activeNoticeTab.value).slice(0, 6);
});

const featuredProjects = ref([
  {
    id: 1,
    title: '城市智慧大脑综合指挥平台建设项目',
    category: '信息化',
    area: '市辖区',
    budget: '2,580万',
    deadline: '01-28'
  },
  {
    id: 2,
    title: '滨江新区道路及配套基础设施工程',
    category: '工程建设',
    area: '滨江新区',
    budget: '8,600万',
    deadline: '02-05'
  },
  {
    id: 3,
    title: '三甲医院高端医疗影像设备采购',
    category: '设备采购',
    area: '高新区',
    budget: '3,200万',
    deadline: '01-30'
  },
  {
    id: 4,
    title: '全市政务云服务资源扩容项目',
    category: '服务采购',
    area: '市辖区',
    budget: '1,850万',
    deadline: '02-10'
  }
]);

const sysNotices = ref([
  { title: '关于2024年春节期间系统运维安排的通知', date: '01-15' },
  { title: '电子招投标交易平台V3.0升级公告', date: '01-12' },
  { title: '政府采购供应商信用评价结果公示', date: '01-10' },
  { title: '评标专家库年度考核工作启动通知', date: '01-08' },
  { title: '公共资源交易领域专项整治方案', date: '01-05' }
]);

// 今日开标
const todayDate = new Date().getDate();
const todayMonth = new Date().getMonth() + 1;
const todayBidCount = ref(8);
const todayBids = ref([
  { time: '09:00', name: '政务信息化系统升级改造项目' },
  { time: '09:30', name: '市政道路养护服务采购项目' },
  { time: '10:00', name: '医院医疗设备集中采购项目' },
  { time: '14:00', name: '校园智慧安防系统建设项目' }
]);

const topSuppliers = ref([
  { id: 1, name: '中建科技集团', rating: 5, bidCount: 186 },
  { id: 2, name: '华为技术有限公司', rating: 5, bidCount: 234 },
  { id: 3, name: '海尔集团公司', rating: 4.5, bidCount: 102 },
  { id: 4, name: '同济设计研究院', rating: 5, bidCount: 145 },
  { id: 5, name: '联想集团有限公司', rating: 4.5, bidCount: 178 },
  { id: 6, name: '中铁建设集团', rating: 5, bidCount: 215 }
]);

const hotRank = ref([
  { title: '滨江新区综合管廊工程PPP项目' },
  { title: '城市轨道交通3号线设备采购' },
  { title: '城市智慧大脑综合指挥平台' },
  { title: '三甲医院高端医疗设备采购' },
  { title: '全市政务云服务资源扩容' },
  { title: '智慧校园建设项目二期' },
  { title: '市民公园景观提升工程' },
  { title: '污水处理厂改扩建工程' },
  { title: '公安分局智慧警务系统' },
  { title: '政务服务中心信息化升级' }
]);

// ==================== 列表页数据 ====================
const pageTitle = computed(() => typeMap[currentNoticeType.value] || '招标公告');
const filters = ref({ type: 'all', area: 'all', time: 'all' });
const sortBy = ref('date');
const totalNotice = ref(286);

const typeOptions = [
  { label: '全部', value: 'all' },
  { label: '工程建设', value: 'engineering' },
  { label: '政府采购', value: 'government' },
  { label: '货物采购', value: 'goods' },
  { label: '服务类', value: 'service' }
];
const areaOptions = [
  { label: '全部地区', value: 'all' },
  { label: '市辖区', value: 'city' },
  { label: '高新区', value: 'high-tech' },
  { label: '城东区', value: 'east' },
  { label: '城西区', value: 'west' },
  { label: '滨江新区', value: 'riverside' },
  { label: '工业园区', value: 'industry' }
];

const timeOptions = [
  { label: '不限', value: 'all' },
  { label: '近三天', value: '3d' },
  { label: '近一周', value: '7d' },
  { label: '近一月', value: '30d' },
  { label: '近三月', value: '90d' }
];

const noticeList = computed(() => noticeData.value);

// ==================== 详情页数据 ====================
const currentDetail = computed(() => {
  return noticeData.value.find(n => n.id === currentDetailId.value) || noticeData.value[0];
});
const relatedNotices = [
  '本项目招标文件澄清与修改公告（一）',
  '本项目答疑纪要及补充通知',
  '类似项目：政务信息化建设项目招标',
  '政府采购信用评价管理办法解读'
];

// ==================== 供应商库数据 ====================
const supplierTotal = ref(4528);
const supplierSort = ref('rating');
const supplierCategories = [
  { name: '工程建设', count: 1256 },
  { name: '信息化服务', count: 892 },
  { name: '设备物资', count: 1024 },
  { name: '设计咨询', count: 658 },
  { name: '运维服务', count: 486 },
  { name: '其他类别', count: 212 }
];
const supplierList = ref([
  {
    id: 1,
    name: '中建科技集团有限公司',
    category: '工程建设',
    score: 98.5,
    bidCount: 186,
    projectAmount: 86.5,
    years: 8,
    contact: '张经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 2,
    name: '华为技术有限公司',
    category: '信息化服务',
    score: 99.2,
    bidCount: 234,
    projectAmount: 128.3,
    years: 10,
    contact: '李经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 3,
    name: '海尔集团公司',
    category: '设备物资',
    score: 96.8,
    bidCount: 102,
    projectAmount: 45.6,
    years: 7,
    contact: '王经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 4,
    name: '同济建筑设计研究院',
    category: '设计咨询',
    score: 97.6,
    bidCount: 145,
    projectAmount: 32.8,
    years: 9,
    contact: '赵经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 5,
    name: '联想集团有限公司',
    category: '信息化服务',
    score: 95.4,
    bidCount: 178,
    projectAmount: 68.2,
    years: 6,
    contact: '孙经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 6,
    name: '中铁建设集团有限公司',
    category: '工程建设',
    score: 98.1,
    bidCount: 215,
    projectAmount: 156.8,
    years: 11,
    contact: '周经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 7,
    name: '西门子（中国）有限公司',
    category: '设备物资',
    score: 97.0,
    bidCount: 112,
    projectAmount: 52.4,
    years: 8,
    contact: '吴经理',
    phone: '0XXX-XXXXXXX'
  },
  {
    id: 8,
    name: '立信会计师事务所',
    category: '设计咨询',
    score: 94.5,
    bidCount: 56,
    projectAmount: 8.6,
    years: 5,
    contact: '郑经理',
    phone: '0XXX-XXXXXXX'
  }
]);

// ==================== 办事指南数据 ====================
const guideCategories = [
  {
    title: '供应商入库',
    desc: '企业信息注册、资质审核、信用评级',
    icon: 'User',
    color: 'linear-gradient(135deg, #3b82f6, #2563eb)'
  },
  {
    title: '项目招标',
    desc: '项目备案、公告发布、招标文件编制',
    icon: 'Document',
    color: 'linear-gradient(135deg, #10b981, #059669)'
  },
  {
    title: '投标参与',
    desc: '标书购买、文件制作、加密上传',
    icon: 'Files',
    color: 'linear-gradient(135deg, #f59e0b, #d97706)'
  },
  {
    title: '开标评标',
    desc: '不见面开标、在线评标、结果公示',
    icon: 'Trophy',
    color: 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
  }
];

// ==================== 开标日历数据 ====================
const selectedDate = ref(new Date());
const selectedDateStr = computed(() => {
  const d = selectedDate.value;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
});

const getBidCount = dayStr => {
  // 模拟：每个月10、15、20、25号开标较多
  const day = Number.parseInt(dayStr.split('-')[2]);
  if (day % 5 === 0) return 3 + (day % 3);
  if (day % 2 === 0) return 1 + (day % 2);
  return 0;
};

const dayBidList = ref([
  { time: '09:00', name: '政务信息化系统升级改造项目', room: '第一开标室' },
  { time: '09:30', name: '市政道路养护服务采购项目', room: '第二开标室' },
  { time: '10:00', name: '医院医疗设备集中采购项目', room: '第三开标室' },
  { time: '14:00', name: '校园智慧安防系统建设项目', room: '第一开标室' },
  { time: '14:30', name: '污水处理厂设备更新项目', room: '第二开标室' }
]);

// ==================== 政策法规数据 ====================
const policyTab = ref('national');
const policyKeyword = ref('');
const policyList = ref([
  {
    title: '中华人民共和国招标投标法',
    docNo: '主席令第86号',
    department: '全国人民代表大会常务委员会',
    date: '2017-12-28',
    desc: '规范招标投标活动，保护国家利益、社会公共利益和招标投标活动当事人的合法权益，提高经济效益，保证项目质量。'
  },
  {
    title: '中华人民共和国政府采购法',
    docNo: '主席令第68号',
    department: '全国人民代表大会常务委员会',
    date: '2014-08-31',
    desc: '规范政府采购行为，提高政府采购资金的使用效益，维护国家利益和社会公共利益，保护政府采购当事人的合法权益。'
  },
  {
    title: '招标投标法实施条例',
    docNo: '国务院令第613号',
    department: '国务院',
    date: '2019-03-02',
    desc: '根据《中华人民共和国招标投标法》制定，细化和补充招标投标法的相关规定，增强可操作性。'
  },
  {
    title: '政府采购法实施条例',
    docNo: '国务院令第658号',
    department: '国务院',
    date: '2015-01-30',
    desc: '细化政府采购法的相关规定，规范政府采购程序，加强政府采购监督管理，促进政府采购规范化、法治化。'
  },
  {
    title: '电子招标投标办法',
    docNo: '发改委令第20号',
    department: '国家发展改革委等八部委',
    date: '2013-02-04',
    desc: '规范电子招标投标活动，促进电子招标投标健康发展，根据相关法律法规制定本办法。'
  },
  {
    title: '政府采购货物和服务招标投标管理办法',
    docNo: '财政部令第87号',
    department: '财政部',
    date: '2017-07-11',
    desc: '规范政府采购货物和服务招标投标行为，维护国家利益、社会公共利益和政府采购招标投标当事人的合法权益。'
  }
]);

// ==================== 异议投诉数据 ====================
const complaintForm = ref({
  type: 'objection',
  projectNo: '',
  projectName: '',
  name: '',
  phone: '',
  content: ''
});
const queryCode = ref('');

// ==================== 方法函数 ====================
const handleSearch = () => {
  if (!searchKeyword.value.trim()) return;
  currentPage.value = 'noticeList';
  currentNoticeType.value = searchType.value === 'all' ? 'tender' : searchType.value;
  msgs.success(`正在搜索：${searchKeyword.value}`);
};

const quickSearch = word => {
  searchKeyword.value = word;
  handleSearch();
};

const goNoticeList = type => {
  currentNoticeType.value = type;
  currentPage.value = 'noticeList';
};

const goDetail = id => {
  currentDetailId.value = id;
  const item = noticeData.value.find(n => n.id === id);
  if (item) currentNoticeType.value = item.type;
  currentPage.value = 'noticeDetail';
};

const handleEntryClick = entry => {
  if (entry.page) {
    currentPage.value = entry.page;
    if (entry.type) currentNoticeType.value = entry.type;
  }
};

const submitComplaint = () => {
  if (!complaintForm.value.name || !complaintForm.value.phone || !complaintForm.value.content) {
    msgs.warning('请填写完整的投诉信息');
    return;
  }
  msgs.success('投诉已提交，查询码：TS20240115001，请注意查收');
  complaintForm.value = {
    type: 'objection',
    projectNo: '',
    projectName: '',
    name: '',
    phone: '',
    content: ''
  };
};

const scrollToTop = () => {
  // 页面在 .bidding-platform 容器内滚动（BlankLayout 锁死了 window 滚动）
  const el = document.querySelector('.bidding-platform');
  el?.scrollTo({ top: 0, behavior: 'smooth' });
};
</script>

<template>
  <div class="bidding-platform">
    <!-- 顶部工具条 -->
    <div class="top-bar">
      <div class="container">
        <span class="welcome">
          <span class="iconify-icon" :class="getIconClass('Bell')"></span>
          欢迎访问公共资源招标采购交易平台
        </span>
        <div class="top-links">
          <a href="javascript:;">无障碍浏览</a>
          <a href="javascript:;">
            <span :class="getIconClass('Phone')" class="app-icon app-icon--inline"></span>
            服务热线：400-888-8888
          </a>
          <NDropdown
            trigger="click"
            :options="[
              { label: '供应商登录', key: 'supplier' },
              { label: '采购人登录', key: 'purchaser' },
              { label: '评标专家登录', key: 'expert' },
              { label: '免费注册', key: 'register' }
            ]"
            @select="k => msgs.success(`正在跳转到：${k}登录`)"
          >
            <span class="user-entry" style="cursor: pointer">
              <span :class="getIconClass('User')" class="app-icon app-icon--inline"></span>
              登录/注册
            </span>
          </NDropdown>
        </div>
      </div>
    </div>

    <!-- Logo + 搜索区 -->
    <div class="header-main">
      <div class="header-inner container">
        <div
          class="logo-area"
          role="button"
          tabindex="0"
          @click="currentPage = 'home'"
          @keydown.enter.prevent="$event.currentTarget.click()"
          @keydown.space.prevent="$event.currentTarget.click()"
        >
          <div class="logo-icon">
            <span :class="getIconClass('Building')" class="app-icon app-icon--xl"></span>
          </div>
          <div class="site-title">
            <h1>公共资源招标采购交易平台</h1>
            <p>Public Resources Bidding & Procurement Platform</p>
          </div>
        </div>

        <div class="search-bar">
          <NInputGroup>
            <NSelect v-model:value="searchType" :options="searchTypeOptions" style="width: 110px" />
            <NInput
              v-model:value="searchKeyword"
              placeholder="请输入项目名称、编号或关键词搜索..."
              style="flex: 1"
              @keyup.enter="handleSearch"
            />
            <NButton type="warning" @click="handleSearch">
              <span :class="getIconClass('Search')" class="app-icon app-icon--inline"></span>
              搜索
            </NButton>
          </NInputGroup>
          <div class="hot-search">
            <span>热搜：</span>
            <a v-for="word in hotWords" :key="word" @click="quickSearch(word)">{{ word }}</a>
          </div>
        </div>

        <div class="header-right">
          <div class="qr-code">
            <span :class="getIconClass('QRCode')" class="app-icon app-icon--lg"></span>
            <span>扫码关注</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 主导航 -->
    <nav class="main-nav">
      <div class="container">
        <ul class="nav-list">
          <li :class="{ active: currentPage === 'home' }" @click="currentPage = 'home'">
            <a>网站首页</a>
          </li>
          <li :class="{ active: currentPage === 'noticeList' }">
            <a @click="goNoticeList('tender')">交易信息</a>
            <ul class="sub-nav">
              <li @click="goNoticeList('tender')"><a>招标公告</a></li>
              <li @click="goNoticeList('award')"><a>中标公示</a></li>
              <li @click="goNoticeList('correction')"><a>更正公告</a></li>
              <li @click="goNoticeList('cancellation')"><a>废标公告</a></li>
            </ul>
          </li>
          <li :class="{ active: currentPage === 'supplier' }" @click="currentPage = 'supplier'">
            <a>供应商库</a>
          </li>
          <li :class="{ active: currentPage === 'calendar' }" @click="currentPage = 'calendar'">
            <a>开标日历</a>
          </li>
          <li :class="{ active: currentPage === 'guide' }" @click="currentPage = 'guide'">
            <a>办事指南</a>
          </li>
          <li :class="{ active: currentPage === 'policy' }" @click="currentPage = 'policy'">
            <a>政策法规</a>
          </li>
          <li :class="{ active: currentPage === 'complaint' }" @click="currentPage = 'complaint'">
            <a>异议投诉</a>
          </li>
        </ul>
      </div>
    </nav>

    <!-- 页面主体内容 -->
    <main class="page-content">
      <!-- ===================== 首页 ===================== -->
      <div v-if="currentPage === 'home'" class="home-page">
        <!-- Banner轮播 -->
        <NCarousel :show-dots="true" dot-type="line" arrow-hover="true" class="banner-carousel" style="height: 420px">
          <NCarouselItem v-for="(banner, idx) in banners" :key="idx" style="height: 420px">
            <div class="banner-item" :style="{ background: banner.bg }">
              <div class="banner-content container">
                <div class="banner-text">
                  <h2>{{ banner.title }}</h2>
                  <p>{{ banner.desc }}</p>
                  <div class="banner-actions">
                    <NButton type="warning" size="large" class="banner-primary-btn">
                      {{ banner.btnText }}
                      <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--sm"></span>
                    </NButton>
                    <NButton quaternary size="large" class="banner-secondary-btn">查看指引</NButton>
                  </div>
                </div>
                <div class="banner-aside">
                  <div class="banner-stats">
                    <div v-for="stat in banner.stats" :key="stat.label" class="banner-stat">
                      <div class="banner-stat__value">{{ stat.value }}</div>
                      <div class="banner-stat__label">{{ stat.label }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </NCarouselItem>
        </NCarousel>

        <div class="main-content container">
          <!-- 快捷入口 -->
          <section class="quick-entry">
            <div class="entry-grid">
              <div
                v-for="entry in quickEntries"
                :key="entry.name"
                class="entry-item"
                role="button"
                tabindex="0"
                @click="handleEntryClick(entry)"
                @keydown.enter.prevent="$event.currentTarget.click()"
                @keydown.space.prevent="$event.currentTarget.click()"
              >
                <div class="entry-icon" :style="{ background: entry.gradient }">
                  <span :class="getIconClass(entry.icon)" class="app-icon app-icon--entry"></span>
                </div>
                <div class="entry-meta">
                  <span class="entry-name">{{ entry.name }}</span>
                  <span class="entry-desc">{{ entry.desc }}</span>
                </div>
              </div>
            </div>
          </section>

          <!-- 数据统计 -->
          <section class="stats-section">
            <NGrid :cols="24" responsive="screen" :x-gap="20">
              <NGi v-for="stat in statsData" :key="stat.label" :span="6">
                <div class="stat-card">
                  <div class="stat-icon" :style="{ background: stat.color }">
                    <span :class="getIconClass(stat.icon)" class="app-icon app-icon--stat"></span>
                  </div>
                  <div class="stat-info">
                    <div class="stat-number">{{ stat.value }}</div>
                    <div class="stat-label">{{ stat.label }}</div>
                  </div>
                </div>
              </NGi>
            </NGrid>
          </section>

          <!-- 主内容三栏 -->
          <div class="row content-row" style="margin: 0 -12px">
            <div class="col col-17">
              <!-- 公告Tab -->
              <div class="panel">
                <div class="panel-header">
                  <div class="panel-tabs">
                    <span
                      v-for="tab in noticeTabs"
                      :key="tab.key"
                      :class="{ active: activeNoticeTab === tab.key }"
                      role="button"
                      tabindex="0"
                      @click="activeNoticeTab = tab.key"
                      @keydown.enter.prevent="$event.currentTarget.click()"
                      @keydown.space.prevent="$event.currentTarget.click()"
                    >
                      {{ tab.name }}
                    </span>
                  </div>
                  <a class="more-link" @click="goNoticeList(activeNoticeTab)">
                    更多
                    <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--tiny"></span>
                  </a>
                </div>
                <div class="panel-body">
                  <ul class="notice-list">
                    <li v-for="item in currentNoticeList" :key="item.id" class="notice-item" @click="goDetail(item.id)">
                      <div class="notice-title">
                        <NTag
                          size="small"
                          :type="
                            tagTypeMap[item.type] === 'danger'
                              ? 'error'
                              : tagTypeMap[item.type] === 'primary'
                                ? 'default'
                                : tagTypeMap[item.type]
                          "
                        >
                          {{ typeMap[item.type] }}
                        </NTag>
                        <span class="notice-text">{{ item.title }}</span>
                      </div>
                      <span class="notice-date">{{ item.date }}</span>
                    </li>
                  </ul>
                </div>
              </div>

              <!-- 重点项目 -->
              <div class="panel mt-24">
                <div class="panel-header">
                  <span class="panel-title">重点项目推荐</span>
                  <a class="more-link" @click="goNoticeList('tender')">
                    查看全部
                    <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--tiny"></span>
                  </a>
                </div>
                <div class="panel-body">
                  <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -8px">
                    <NGi v-for="project in featuredProjects" :key="project.id" :span="12">
                      <div
                        class="project-card"
                        role="button"
                        tabindex="0"
                        @click="goDetail(project.id)"
                        @keydown.enter.prevent="$event.currentTarget.click()"
                        @keydown.space.prevent="$event.currentTarget.click()"
                      >
                        <div class="project-tag">{{ project.category }}</div>
                        <h4 class="project-name">{{ project.title }}</h4>
                        <div class="project-meta">
                          <span>
                            <span :class="getIconClass('Location')" class="app-icon app-icon--inline"></span>
                            {{ project.area }}
                          </span>
                          <span class="budget">预算 ¥{{ project.budget }}</span>
                        </div>
                        <div class="project-footer">
                          <NTag type="success" size="small">正在报名</NTag>
                          <span class="deadline">截止：{{ project.deadline }}</span>
                        </div>
                      </div>
                    </NGi>
                  </NGrid>
                </div>
              </div>
            </div>

            <!-- 右侧边栏 -->
            <div class="col col-7">
              <div class="login-panel">
                <div class="login-panel__header">
                  <div>
                    <h4>交易主体登录</h4>
                    <p>登录后参与全流程电子化招投标</p>
                  </div>
                  <span :class="getIconClass('User')" class="app-icon app-icon--xl login-panel__icon"></span>
                </div>
                <div class="login-btns">
                  <NButton type="primary" size="large">
                    <span :class="getIconClass('User')" class="app-icon app-icon--inline"></span>
                    供应商登录
                  </NButton>
                  <NButton size="large">
                    <span :class="getIconClass('Building')" class="app-icon app-icon--inline"></span>
                    采购人登录
                  </NButton>
                  <NButton size="large">
                    <span :class="getIconClass('Trophy')" class="app-icon app-icon--inline"></span>
                    评标专家登录
                  </NButton>
                </div>
                <div class="register-tip">
                  还没有账号？
                  <a href="javascript:;">立即免费注册</a>
                </div>
              </div>

              <div class="panel mt-24">
                <div class="panel-header">
                  <span class="panel-title">通知公告</span>
                </div>
                <div class="panel-body">
                  <ul class="simple-list">
                    <li v-for="(item, i) in sysNotices" :key="i">
                      <span class="dot"></span>
                      <span class="text">{{ item.title }}</span>
                      <span class="date">{{ item.date }}</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div class="panel mt-24">
                <div class="panel-header">
                  <span class="panel-title">今日开标</span>
                  <a class="more-link" @click="currentPage = 'calendar'">
                    开标日历
                    <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--tiny"></span>
                  </a>
                </div>
                <div class="panel-body">
                  <div class="today-bid">
                    <div class="bid-date">
                      <span class="day">{{ todayDate }}</span>
                      <span class="month">{{ todayMonth }}月</span>
                    </div>
                    <div class="bid-count">
                      <div class="num">{{ todayBidCount }}</div>
                      <div class="label">个项目开标</div>
                    </div>
                  </div>
                  <div class="today-bid__summary">
                    <div class="summary-chip">
                      <span class="summary-chip__label">在线开标</span>
                      <span class="summary-chip__value">{{ todayBidCount }} 场</span>
                    </div>
                    <div class="summary-chip">
                      <span class="summary-chip__label">平均时长</span>
                      <span class="summary-chip__value">38 分钟</span>
                    </div>
                  </div>
                  <ul class="bid-list">
                    <li v-for="(item, i) in todayBids" :key="i">
                      <span class="time">{{ item.time }}</span>
                      <span class="name">{{ item.name }}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <!-- 诚信供应商 -->
          <section class="supplier-section">
            <div class="section-header">
              <h3 class="section-title">诚信供应商</h3>
              <a class="more-link" @click="currentPage = 'supplier'">
                查看全部
                <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--tiny"></span>
              </a>
            </div>
            <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -8px">
              <NGi v-for="supplier in topSuppliers" :key="supplier.id" :span="4">
                <div class="supplier-card">
                  <div class="supplier-logo">
                    <span :class="getIconClass('Building')" class="app-icon app-icon--lg"></span>
                  </div>
                  <div class="supplier-name">{{ supplier.name }}</div>
                  <div class="supplier-level">
                    <NRate :value="supplier.rating" readonly allow-half size="small" />
                  </div>
                  <div class="supplier-count">中标 {{ supplier.bidCount }} 次</div>
                </div>
              </NGi>
            </NGrid>

            <div class="supplier-spotlight">
              <div class="supplier-spotlight__item">
                <div class="supplier-spotlight__value">98.6%</div>
                <div class="supplier-spotlight__label">信用合规率</div>
              </div>
              <div class="supplier-spotlight__item">
                <div class="supplier-spotlight__value">1,286</div>
                <div class="supplier-spotlight__label">活跃企业</div>
              </div>
              <div class="supplier-spotlight__item">
                <div class="supplier-spotlight__value">24h</div>
                <div class="supplier-spotlight__label">审核响应</div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- ===================== 公告列表页 ===================== -->
      <div v-else-if="currentPage === 'noticeList'" class="list-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>{{ pageTitle }}</NBreadcrumbItem>
          </NBreadcrumb>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -12px">
            <div class="col col-19">
              <!-- 筛选区 -->
              <div class="filter-panel">
                <div class="filter-group">
                  <span class="filter-label">项目类型</span>
                  <div class="filter-options">
                    <span
                      v-for="item in typeOptions"
                      :key="item.value"
                      :type="filters.type === item.value ? 'default' : 'info'"
                      effect="plain"
                      size="small"
                      role="button"
                      tabindex="0"
                      @click="filters.type = item.value"
                      @keydown.enter.prevent="$event.currentTarget.click()"
                      @keydown.space.prevent="$event.currentTarget.click()"
                    >
                      {{ item.label }}
                    </span>
                  </div>
                </div>
                <div class="filter-group">
                  <span class="filter-label">所属地区</span>
                  <div class="filter-options">
                    <span
                      v-for="item in areaOptions"
                      :key="item.value"
                      :type="filters.area === item.value ? 'default' : 'info'"
                      effect="plain"
                      size="small"
                      role="button"
                      tabindex="0"
                      @click="filters.area = item.value"
                      @keydown.enter.prevent="$event.currentTarget.click()"
                      @keydown.space.prevent="$event.currentTarget.click()"
                    >
                      {{ item.label }}
                    </span>
                  </div>
                </div>
                <div class="filter-group">
                  <span class="filter-label">发布时间</span>
                  <div class="filter-options">
                    <span
                      v-for="item in timeOptions"
                      :key="item.value"
                      :type="filters.time === item.value ? 'default' : 'info'"
                      effect="plain"
                      size="small"
                      role="button"
                      tabindex="0"
                      @click="filters.time = item.value"
                      @keydown.enter.prevent="$event.currentTarget.click()"
                      @keydown.space.prevent="$event.currentTarget.click()"
                    >
                      {{ item.label }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- 列表区 -->
              <div class="list-panel">
                <div class="list-header">
                  <div class="result-info">
                    共找到
                    <span class="highlight">{{ totalNotice }}</span>
                    条{{ pageTitle }}
                  </div>
                  <div class="sort-bar">
                    <span class="sort-label">排序：</span>
                    <NRadioGroup v-model:value="sortBy" size="small">
                      <NRadioButton value="date">发布时间</NRadioButton>
                      <NRadioButton value="budget">预算金额</NRadioButton>
                      <NRadioButton value="view">浏览量</NRadioButton>
                    </NRadioGroup>
                  </div>
                </div>

                <div class="project-list">
                  <div
                    v-for="item in noticeList"
                    :key="item.id"
                    class="project-item"
                    role="button"
                    tabindex="0"
                    @click="goDetail(item.id)"
                    @keydown.enter.prevent="$event.currentTarget.click()"
                    @keydown.space.prevent="$event.currentTarget.click()"
                  >
                    <div class="item-left">
                      <NTag
                        size="small"
                        :type="
                          tagTypeMap[item.type] === 'danger'
                            ? 'error'
                            : tagTypeMap[item.type] === 'primary'
                              ? 'default'
                              : tagTypeMap[item.type]
                        "
                      >
                        {{ typeMap[item.type] }}
                      </NTag>
                      <h4 class="item-title">{{ item.title }}</h4>
                      <p class="item-desc">
                        项目概况：本项目位于{{
                          item.area
                        }}，主要建设内容包括土建工程、安装工程及配套设施等。招标范围为施工图及工程量清单范围内全部工程内容，计划工期180日历天。
                      </p>
                      <div class="item-meta">
                        <span>
                          <span :class="getIconClass('User')" class="app-icon app-icon--inline"></span>
                          {{ item.purchaser }}
                        </span>
                        <span>
                          <span :class="getIconClass('Location')" class="app-icon app-icon--inline"></span>
                          {{ item.area }}
                        </span>
                        <span>
                          <span :class="getIconClass('Calendar')" class="app-icon app-icon--inline"></span>
                          {{ item.date }}
                        </span>
                        <span>
                          <span :class="getIconClass('View')" class="app-icon app-icon--inline"></span>
                          {{ item.views }} 次浏览
                        </span>
                      </div>
                    </div>
                    <div class="item-right">
                      <div class="budget-label">项目预算</div>
                      <div class="budget-value">¥ {{ item.budget }}</div>
                      <NButton type="primary" size="small">查看详情</NButton>
                    </div>
                  </div>
                </div>

                <div class="pagination-wrap">
                  <NPagination
                    :total="totalNotice"
                    :page-size="10"
                    show-size-picker
                    layout="total, sizes, prev, pager, next, jumper"
                  />
                </div>
              </div>
            </div>

            <div class="col col-5">
              <div class="side-panel">
                <h4 class="side-title">热门排行 TOP10</h4>
                <ol class="rank-list">
                  <li v-for="(item, i) in hotRank" :key="i">
                    <span class="rank-num" :class="{ top: i < 3 }">{{ i + 1 }}</span>
                    <span class="rank-text">{{ item.title }}</span>
                  </li>
                </ol>
              </div>
              <div class="side-panel mt-20">
                <h4 class="side-title">最新公告</h4>
                <ul class="simple-list">
                  <li v-for="(item, i) in sysNotices" :key="i">
                    <span class="dot"></span>
                    <span class="text">{{ item.title }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </NGrid>
        </div>
      </div>

      <!-- ===================== 公告详情页 ===================== -->
      <div v-else-if="currentPage === 'noticeDetail'" class="detail-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="goNoticeList(currentNoticeType)">{{ pageTitle }}</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>详情</NBreadcrumbItem>
          </NBreadcrumb>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -12px">
            <div class="col col-18">
              <div class="detail-main">
                <h1 class="detail-title">{{ currentDetail.title }}</h1>
                <div class="detail-info">
                  <span>
                    <span :class="getIconClass('User')" class="app-icon app-icon--inline"></span>
                    采购人：{{ currentDetail.purchaser }}
                  </span>
                  <span>
                    <span :class="getIconClass('Location')" class="app-icon app-icon--inline"></span>
                    {{ currentDetail.area }}
                  </span>
                  <span>
                    <span :class="getIconClass('Calendar')" class="app-icon app-icon--inline"></span>
                    发布时间：{{ currentDetail.date }}
                  </span>
                  <span>
                    <span :class="getIconClass('View')" class="app-icon app-icon--inline"></span>
                    浏览：{{ currentDetail.views }}次
                  </span>
                </div>

                <div class="detail-content">
                  <h4>一、项目概况</h4>
                  <p>
                    本项目为{{ currentDetail.title }}，项目建设地点位于{{ currentDetail.area }}，项目总投资约{{
                      currentDetail.budget
                    }}元。项目已由相关部门批准建设，建设资金来自财政资金，资金已落实。招标人为{{
                      currentDetail.purchaser
                    }}，现对该项目进行公开招标，欢迎符合条件的潜在投标人参加投标。
                  </p>

                  <h4>二、招标范围</h4>
                  <p>
                    本次招标范围包括但不限于：项目方案设计、设备采购、安装调试、系统集成、人员培训及售后服务等全部内容。具体技术要求详见招标文件第三章"技术规格与要求"。
                  </p>

                  <h4>三、投标人资格要求</h4>
                  <p>1. 投标人须为在中华人民共和国境内注册，具有独立法人资格的企业或事业单位；</p>
                  <p>2. 具有与本项目相应的资质证书及履约能力；</p>
                  <p>3. 近三年内无重大违法违规记录，在经营活动中没有重大违法记录；</p>
                  <p>4. 具有良好的商业信誉和健全的财务会计制度；</p>
                  <p>5. 本项目不接受联合体投标。</p>

                  <h4>四、招标文件获取</h4>
                  <!--
 20261123-chenweihua：<tr> 必须挂在 <tbody> 下。浏览器会隐式补 tbody，
                       但 Vue 编译器按 HTML 规范校验，直接写 table > tr 会为每一行刷一条
                       「<tr> cannot be child of <table>」warning，整页编译一次就是一片刷屏。
                       .detail-table 的样式都是后代选择器（th/td），加 tbody 不影响外观。 
-->
                  <table class="detail-table">
                    <tbody>
                      <tr>
                        <th style="width: 30%">事项</th>
                        <th>说明</th>
                      </tr>
                      <tr>
                        <td>获取时间</td>
                        <td>2024年1月16日 09:00 至 2024年1月22日 17:00</td>
                      </tr>
                      <tr>
                        <td>获取方式</td>
                        <td>登录公共资源招标采购交易平台下载</td>
                      </tr>
                      <tr>
                        <td>文件售价</td>
                        <td>人民币 500 元/套，售后不退</td>
                      </tr>
                    </tbody>
                  </table>

                  <h4>五、投标文件递交</h4>
                  <p>
                    投标文件递交的截止时间（投标截止时间）为2024年2月6日上午9时30分，地点为公共资源交易中心开标大厅。逾期送达的或者未送达指定地点的投标文件，招标人不予受理。
                  </p>
                  <p>本项目采用全流程电子化招投标，投标人须在投标截止时间前完成电子投标文件的上传。</p>

                  <h4>六、发布公告的媒介</h4>
                  <p>本次招标公告同时在公共资源招标采购交易平台、中国招标投标公共服务平台、政府采购网上发布。</p>

                  <h4>七、联系方式</h4>
                  <p>招标人：{{ currentDetail.purchaser }}</p>
                  <p>地址：{{ currentDetail.area }}政务中心大厦</p>
                  <p>联系人：张工</p>
                  <p>电话：0XXX-XXXXXXXX</p>
                  <p style="margin-top: 20px">招标代理机构：XX招标咨询有限公司</p>
                  <p>联系人：李工</p>
                  <p>电话：0XXX-XXXXXXXX</p>
                </div>
              </div>
            </div>

            <div class="col col-6">
              <div class="side-panel sticky">
                <h4 class="side-title">项目信息</h4>
                <div class="info-row">
                  <span class="label">项目编号</span>
                  <span class="value">ZB2024-00{{ currentDetail.id }}</span>
                </div>
                <div class="info-row">
                  <span class="label">预算金额</span>
                  <span class="value price">¥ {{ currentDetail.budget }}</span>
                </div>
                <div class="info-row">
                  <span class="label">采购方式</span>
                  <span class="value">公开招标</span>
                </div>
                <div class="info-row">
                  <span class="label">报名截止</span>
                  <span class="value">2024-01-22</span>
                </div>
                <div class="info-row">
                  <span class="label">开标时间</span>
                  <span class="value">2024-02-06 09:30</span>
                </div>
                <div class="info-row">
                  <span class="label">项目状态</span>
                  <span class="value status">正在报名</span>
                </div>

                <div class="action-btns">
                  <button type="button" class="btn btn-primary btn-lg btn-block">
                    <span :class="getIconClass('Download')" class="app-icon app-icon--inline"></span>
                    下载招标文件
                  </button>
                  <button type="button" class="btn btn-default btn-lg btn-block">
                    <span :class="getIconClass('Pointer')" class="app-icon app-icon--inline"></span>
                    我要报名
                  </button>
                  <button type="button" class="btn btn-default btn-lg btn-block">
                    <span :class="getIconClass('Star')" class="app-icon app-icon--inline"></span>
                    收藏项目
                  </button>
                </div>
              </div>

              <div class="side-panel mt-20">
                <h4 class="side-title">相关公告</h4>
                <ul class="simple-list">
                  <li v-for="(item, i) in relatedNotices" :key="i">
                    <span class="dot"></span>
                    <span class="text">{{ item }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </NGrid>
        </div>
      </div>

      <!-- ===================== 供应商库 ===================== -->
      <div v-else-if="currentPage === 'supplier'" class="supplier-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>供应商库</NBreadcrumbItem>
          </NBreadcrumb>

          <div class="supplier-banner">
            <div class="banner-text">
              <h2>诚信供应商库</h2>
              <p>建立健全信用评价体系，实施守信联合激励和失信联合惩戒，打造阳光透明的采购环境</p>
              <NButton type="warning" size="large">申请入库</NButton>
            </div>
          </div>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 24px -12px 0 -12px">
            <div class="col col-5">
              <div class="side-panel">
                <h4 class="side-title">行业分类</h4>
                <ul class="category-list">
                  <li v-for="(item, i) in supplierCategories" :key="i" :class="{ active: i === 0 }">
                    <span :class="getIconClass('Folder')" class="app-icon app-icon--inline"></span>
                    {{ item.name }}
                    <span class="count">{{ item.count }}</span>
                  </li>
                </ul>
              </div>

              <div class="side-panel mt-20">
                <h4 class="side-title">信用等级</h4>
                <div class="level-filter">
                  <NTag type="error" size="small" class="level-tag">AAA级</NTag>
                  <NTag type="warning" size="small" class="level-tag">AA级</NTag>
                  <NTag type="success" size="small" class="level-tag">A级</NTag>
                  <NTag type="info" size="small" class="level-tag">B级</NTag>
                </div>
              </div>
            </div>

            <div class="col col-19">
              <div class="supplier-toolbar">
                <div class="toolbar-left">
                  <span>
                    共
                    <b>{{ supplierTotal }}</b>
                    家供应商
                  </span>
                </div>
                <div class="toolbar-right">
                  <div class="radio-group">
                    <label class="radio-btn">
                      <input v-model="supplierSort" type="radio" value="rating" />
                      信用等级
                    </label>
                    <label class="radio-btn">
                      <input v-model="supplierSort" type="radio" value="bidCount" />
                      中标次数
                    </label>
                    <label class="radio-btn">
                      <input v-model="supplierSort" type="radio" value="time" />
                      入驻时间
                    </label>
                  </div>
                </div>
              </div>

              <div class="supplier-grid">
                <div v-for="item in supplierList" :key="item.id" class="supplier-card-lg">
                  <div class="card-header">
                    <div class="supplier-avatar">
                      <span :class="getIconClass('Building')" class="app-icon app-icon--xl"></span>
                    </div>
                    <div class="supplier-info">
                      <h4 class="name">{{ item.name }}</h4>
                      <div class="tags">
                        <NTag type="error" size="small">AAA信用</NTag>
                        <NTag type="info" size="small">{{ item.category }}</NTag>
                      </div>
                    </div>
                    <div class="supplier-score">
                      <div class="score-num">{{ item.score }}分</div>
                      <div class="score-label">综合信用分</div>
                    </div>
                  </div>
                  <div class="card-body">
                    <div class="stat-row">
                      <div class="stat-item">
                        <div class="num">{{ item.bidCount }}</div>
                        <div class="label">中标项目</div>
                      </div>
                      <div class="stat-item">
                        <div class="num">{{ item.projectAmount }}亿</div>
                        <div class="label">累计中标金额</div>
                      </div>
                      <div class="stat-item">
                        <div class="num">{{ item.years }}年</div>
                        <div class="label">入驻时长</div>
                      </div>
                      <div class="stat-item">
                        <div class="num">0</div>
                        <div class="label">不良记录</div>
                      </div>
                    </div>
                  </div>
                  <div class="card-footer">
                    <span class="contact">联系人：{{ item.contact }} | 电话：{{ item.phone }}</span>
                    <NButton type="primary" size="small">查看详情</NButton>
                  </div>
                </div>
              </div>

              <div class="pagination-wrap">
                <NPagination
                  :total="supplierTotal"
                  :page-size="10"
                  show-size-picker
                  layout="total, sizes, prev, pager, next, jumper"
                />
              </div>
            </div>
          </NGrid>
        </div>
      </div>

      <!-- ===================== 办事指南 ===================== -->
      <div v-else-if="currentPage === 'guide'" class="guide-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>办事指南</NBreadcrumbItem>
          </NBreadcrumb>

          <NGrid class="guide-cards" :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -10px">
            <NGi v-for="guide in guideCategories" :key="guide.title" :span="6">
              <div class="guide-card">
                <div class="card-icon" :style="{ background: guide.color }">
                  <span :class="getIconClass(guide.icon)" class="app-icon app-icon--lg"></span>
                </div>
                <h4>{{ guide.title }}</h4>
                <p>{{ guide.desc }}</p>
                <NButton text type="primary">
                  查看办事流程
                  <span :class="getIconClass('ArrowRight')" class="app-icon app-icon--tiny"></span>
                </NButton>
              </div>
            </NGi>
          </NGrid>

          <div class="panel mt-24">
            <div class="panel-header">
              <span class="panel-title">办事流程</span>
            </div>
            <div class="panel-body">
              <NSteps :current="0" finish-status="process" size="medium">
                <NStep title="注册账号" description="提交企业信息完成实名认证" />
                <NStep title="申请入库" description="上传资质材料等待审核" />
                <NStep title="参与投标" description="浏览项目报名并下载标书" />
                <NStep title="递交标书" description="线上制作并加密递交投标文件" />
                <NStep title="开标评标" description="不见面开标全程在线监督" />
                <NStep title="结果公示" description="中标公示发放中标通知书" />
              </NSteps>
            </div>
          </div>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 24px -12px 0 -12px">
            <div class="col col-16">
              <div class="panel">
                <div class="panel-header">
                  <span class="panel-title">常见问题</span>
                </div>
                <div class="panel-body">
                  <NCollapse accordion>
                    <NCollapseItem title="如何办理供应商入库？需要哪些材料？" name="1">
                      <p>
                        答：企业需先在平台注册账号并完成实名认证，然后在"供应商入库"模块提交申请，上传营业执照、资质证书、财务报表等材料，审核通过后即可入库。审核时限为3个工作日。
                      </p>
                    </NCollapseItem>
                    <NCollapseItem title="电子投标文件如何制作？需要什么工具？" name="2">
                      <p>
                        答：请在平台"下载中心"下载电子投标文件制作工具，安装后按照招标文件要求编制投标文件，完成后使用CA数字证书进行加密并上传。操作手册可在帮助中心下载。
                      </p>
                    </NCollapseItem>
                    <NCollapseItem title="保证金如何缴纳和退还？" name="3">
                      <p>
                        答：投标保证金支持电汇、电子保函两种方式。项目结束后，未中标企业的保证金在中标通知书发出后5个工作日内原路退还，中标企业的保证金在签订合同后5个工作日内退还。
                      </p>
                    </NCollapseItem>
                    <NCollapseItem title="CA数字证书如何办理？" name="4">
                      <p>
                        答：可携带企业营业执照、法人身份证等材料到政务服务中心CA窗口办理，也可在线申请办理。CA证书用于电子签章、文件加密和解密，是参与电子招投标的必备工具。
                      </p>
                    </NCollapseItem>
                  </NCollapse>
                </div>
              </div>
            </div>

            <div class="col col-8">
              <div class="panel">
                <div class="panel-header">
                  <span class="panel-title">资料下载</span>
                </div>
                <div class="panel-body">
                  <ul class="download-list">
                    <li>
                      <span :class="getIconClass('Document')" class="app-icon app-icon--inline"></span>
                      <span>投标文件制作工具V3.2</span>
                      <NButton text type="primary" size="small">下载</NButton>
                    </li>
                    <li>
                      <span :class="getIconClass('Document')" class="app-icon app-icon--inline"></span>
                      <span>供应商入库申请模板</span>
                      <NButton text type="primary" size="small">下载</NButton>
                    </li>
                    <li>
                      <span :class="getIconClass('Document')" class="app-icon app-icon--inline"></span>
                      <span>CA证书办理指南</span>
                      <NButton text type="primary" size="small">下载</NButton>
                    </li>
                    <li>
                      <span :class="getIconClass('Document')" class="app-icon app-icon--inline"></span>
                      <span>电子开标操作手册</span>
                      <NButton text type="primary" size="small">下载</NButton>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </NGrid>
        </div>
      </div>

      <!-- ===================== 开标日历 ===================== -->
      <div v-else-if="currentPage === 'calendar'" class="calendar-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>开标日历</NBreadcrumbItem>
          </NBreadcrumb>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -12px">
            <div class="col col-18">
              <div class="panel">
                <div class="panel-header">
                  <span class="panel-title">开标日程安排</span>
                </div>
                <div class="panel-body">
                  <NCalendar v-model:value="selectedDate">
                    <template #date-cell="{ date }">
                      <div style="text-align: center">
                        <div>{{ date.getDate() }}</div>
                        <div
                          v-if="
                            getBidCount(
                              `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
                            )
                          "
                          style="font-size: 10px; color: #18a058"
                        >
                          {{
                            getBidCount(
                              `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
                            )
                          }}标
                        </div>
                      </div>
                    </template>
                  </NCalendar>
                </div>
              </div>
            </div>

            <div class="col col-6">
              <div class="side-panel sticky">
                <h4 class="side-title">{{ selectedDateStr }} 开标安排</h4>
                <div class="day-bid-count">
                  共
                  <span class="num">{{ dayBidList.length }}</span>
                  个项目
                </div>
                <ul class="day-bid-list">
                  <li v-for="(item, i) in dayBidList" :key="i">
                    <div class="bid-time">{{ item.time }}</div>
                    <div class="bid-name">{{ item.name }}</div>
                    <div class="bid-room">开标室：{{ item.room }}</div>
                  </li>
                </ul>
              </div>
            </div>
          </NGrid>
        </div>
      </div>

      <!-- ===================== 政策法规 ===================== -->
      <div v-else-if="currentPage === 'policy'" class="policy-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>政策法规</NBreadcrumbItem>
          </NBreadcrumb>

          <div class="panel">
            <div class="policy-tabs">
              <div class="panel-tabs" style="padding: 0 24px; border-bottom: 1px solid #f1f5f9">
                <span
                  :class="{ active: policyTab === 'national' }"
                  role="button"
                  tabindex="0"
                  @click="policyTab = 'national'"
                  @keydown.enter.prevent="$event.currentTarget.click()"
                  @keydown.space.prevent="$event.currentTarget.click()"
                >
                  国家法律法规
                </span>
                <span
                  :class="{ active: policyTab === 'department' }"
                  role="button"
                  tabindex="0"
                  @click="policyTab = 'department'"
                  @keydown.enter.prevent="$event.currentTarget.click()"
                  @keydown.space.prevent="$event.currentTarget.click()"
                >
                  部门规章
                </span>
                <span
                  :class="{ active: policyTab === 'local' }"
                  role="button"
                  tabindex="0"
                  @click="policyTab = 'local'"
                  @keydown.enter.prevent="$event.currentTarget.click()"
                  @keydown.space.prevent="$event.currentTarget.click()"
                >
                  地方法规
                </span>
                <span
                  :class="{ active: policyTab === 'normative' }"
                  role="button"
                  tabindex="0"
                  @click="policyTab = 'normative'"
                  @keydown.enter.prevent="$event.currentTarget.click()"
                  @keydown.space.prevent="$event.currentTarget.click()"
                >
                  规范性文件
                </span>
              </div>
            </div>

            <div class="policy-search">
              <NInputGroup style="max-width: 600px">
                <NInput v-model:value="policyKeyword" placeholder="请输入政策名称或文号搜索" style="flex: 1" />
                <NButton type="primary">搜索</NButton>
              </NInputGroup>
            </div>

            <div class="policy-list">
              <div v-for="(item, i) in policyList" :key="i" class="policy-item">
                <div class="policy-icon">
                  <span :class="getIconClass('DocumentCopy')" class="app-icon app-icon--stat"></span>
                </div>
                <div class="policy-info">
                  <h4 class="policy-title">{{ item.title }}</h4>
                  <div class="policy-meta">
                    <span>文号：{{ item.docNo }}</span>
                    <span>发布机构：{{ item.department }}</span>
                    <span>发布日期：{{ item.date }}</span>
                  </div>
                  <p class="policy-desc">{{ item.desc }}</p>
                </div>
                <NButton type="primary">查看全文</NButton>
              </div>
            </div>

            <div class="pagination-wrap">
              <NPagination
                :total="128"
                :page-size="10"
                show-size-picker
                layout="total, sizes, prev, pager, next, jumper"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- ===================== 异议投诉 ===================== -->
      <div v-else-if="currentPage === 'complaint'" class="complaint-page">
        <div class="container">
          <NBreadcrumb separator="/">
            <NBreadcrumbItem>
              <a style="cursor: pointer" @click="currentPage = 'home'">首页</a>
            </NBreadcrumbItem>
            <NBreadcrumbItem>异议投诉</NBreadcrumbItem>
          </NBreadcrumb>

          <NGrid :cols="24" responsive="screen" :x-gap="20" style="margin: 0 -12px">
            <div class="col col-16">
              <div class="panel">
                <div class="panel-header">
                  <span class="panel-title">异议与投诉提交</span>
                </div>
                <div class="panel-body">
                  <form class="complaint-form" @submit.prevent>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        投诉类型
                      </label>
                      <NRadioGroup
                        v-model:value="complaintForm.type"
                        style="display: inline-flex; gap: 16px; flex-wrap: wrap"
                      >
                        <NRadio value="objection">对招标公告异议</NRadio>
                        <NRadio value="process">对评标过程投诉</NRadio>
                        <NRadio value="result">对中标结果投诉</NRadio>
                        <NRadio value="other">其他问题</NRadio>
                      </NRadioGroup>
                    </div>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        项目编号
                      </label>
                      <input
                        v-model="complaintForm.projectNo"
                        type="text"
                        placeholder="请输入相关项目编号"
                        style="
                          width: calc(100% - 140px);
                          height: 36px;
                          padding: 0 12px;
                          border: 1px solid #d1d5db;
                          border-radius: 6px;
                        "
                      />
                    </div>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        项目名称
                      </label>
                      <input
                        v-model="complaintForm.projectName"
                        type="text"
                        placeholder="请输入相关项目名称"
                        style="
                          width: calc(100% - 140px);
                          height: 36px;
                          padding: 0 12px;
                          border: 1px solid #d1d5db;
                          border-radius: 6px;
                        "
                      />
                    </div>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        投诉人姓名
                      </label>
                      <input
                        v-model="complaintForm.name"
                        type="text"
                        placeholder="请输入真实姓名"
                        style="
                          width: calc(100% - 140px);
                          height: 36px;
                          padding: 0 12px;
                          border: 1px solid #d1d5db;
                          border-radius: 6px;
                        "
                      />
                    </div>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        联系电话
                      </label>
                      <NInput
                        v-model:value="complaintForm.phone"
                        placeholder="请输入联系电话"
                        style="width: calc(100% - 140px)"
                      />
                    </div>
                    <div class="form-item">
                      <label
                        style="
                          display: inline-block;
                          width: 120px;
                          text-align: right;
                          padding-right: 12px;
                          vertical-align: top;
                          padding-top: 8px;
                        "
                      >
                        投诉内容
                      </label>
                      <NInput
                        v-model:value="complaintForm.content"
                        type="textarea"
                        :rows="6"
                        placeholder="请详细描述投诉事由、事实依据及相关证明材料..."
                        style="width: calc(100% - 140px)"
                      />
                    </div>
                    <div class="form-item">
                      <label style="display: inline-block; width: 120px; text-align: right; padding-right: 12px">
                        附件上传
                      </label>
                      <div style="display: inline-block">
                        <NButton type="primary">
                          <span :class="getIconClass('Top')" class="app-icon app-icon--inline"></span>
                          上传证明材料
                        </NButton>
                        <div style="font-size: 12px; color: #64748b; margin-top: 6px">
                          支持jpg/png/pdf格式，单个文件不超过10MB
                        </div>
                      </div>
                    </div>
                    <div class="form-item">
                      <label
                        style="display: inline-block; width: 120px; text-align: right; padding-right: 12px"
                      ></label>
                      <NButton type="primary" size="large" @click="submitComplaint">提交投诉</NButton>
                      <NButton size="large">重置</NButton>
                    </div>
                  </form>
                </div>
              </div>
            </div>

            <div class="col col-8">
              <div class="side-panel">
                <h4 class="side-title">投诉进度查询</h4>
                <NInputGroup>
                  <NInput v-model:value="queryCode" placeholder="请输入查询码" style="flex: 1" />
                  <NButton type="primary">查询</NButton>
                </NInputGroup>
                <p class="query-tip">提交投诉后系统会生成查询码，可在此查询处理进度</p>
              </div>

              <div class="side-panel mt-20">
                <h4 class="side-title">投诉须知</h4>
                <ul class="notice-text-list">
                  <li>1. 投诉人应当提供真实姓名、有效联系方式和必要的证明材料</li>
                  <li>2. 投诉事项应当具体明确，并提供相关事实依据</li>
                  <li>3. 投诉处理时限为受理之日起30个工作日</li>
                  <li>4. 虚假投诉、恶意投诉将承担相应法律责任</li>
                  <li>5. 投诉电话：0XXX-XXXXXXXX</li>
                </ul>
              </div>
            </div>
          </NGrid>
        </div>
      </div>
    </main>

    <!-- 底部 -->
    <footer class="app-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-col footer-about">
            <h4>关于平台</h4>
            <p>
              公共资源招标采购交易平台是集信息发布、交易服务、监督管理于一体的专业化电子招投标平台，致力于为招投标活动提供公开、公平、公正的数字化服务环境。
            </p>
          </div>
          <div class="footer-col">
            <h4>快速入口</h4>
            <ul>
              <li><a @click="goNoticeList('tender')">招标公告</a></li>
              <li><a @click="goNoticeList('award')">中标公示</a></li>
              <li><a @click="currentPage = 'supplier'">供应商入库</a></li>
              <li><a @click="currentPage = 'guide'">办事指南</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>服务支持</h4>
            <ul>
              <li><a>常见问题</a></li>
              <li><a>下载中心</a></li>
              <li><a>系统帮助</a></li>
              <li><a>联系我们</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>联系方式</h4>
            <ul>
              <li>
                <i class="fa fa-phone"></i>
                服务热线：400-888-8888
              </li>
              <li>
                <i class="fa fa-envelope"></i>
                service@bidding.gov.cn
              </li>
              <li>
                <i class="fa fa-clock-o"></i>
                工作日 9:00-17:30
              </li>
              <li>
                <i class="fa fa-map-marker"></i>
                政务服务中心大厦
              </li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <p>© 2024 公共资源招标采购交易平台 版权所有 | 备案号：京ICP备XXXXXXXX号</p>
        </div>
      </div>
    </footer>

    <!-- 悬浮工具 -->
    <div class="float-tools">
      <NButton class="float-tools__btn" type="primary" @click="scrollToTop">
        <span :class="getIconClass('Top')" class="app-icon app-icon--inline"></span>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
/* ========== 全局基础 ========== */
.bidding-platform {
  /* 20260813-修复 /svc/bidding 无法滚动：
     BlankLayout 外层为 overflow-hidden + h-full，子页面必须自建滚动容器；
     这里把根容器锁定为视口高度并开启内部纵向滚动（与 backup/basic-settings 一致）。 */
  height: 100vh;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(circle at top, rgba(37, 99, 235, 0.08), transparent 38%),
    linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%);
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #334155;
}

.page-content {
  flex: 1;
}

.container {
  width: min(1280px, calc(100vw - 32px));
  margin: 0 auto;
}

.mt-20 {
  margin-top: 20px;
}
.mt-24 {
  margin-top: 24px;
}

.main-content {
  padding-bottom: 24px;
}

.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  line-height: 1;
}

.app-icon--inline {
  width: 1em;
  height: 1em;
  font-size: 1em;
}

.app-icon--tiny {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-left: 4px;
  color: inherit;
}

.app-icon--sm {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: inherit;
}

.app-icon--entry {
  width: 28px;
  height: 28px;
  font-size: 28px;
  color: #fff;
  filter: drop-shadow(0 4px 10px rgba(15, 23, 42, 0.12));
}

.app-icon--stat {
  width: 28px;
  height: 28px;
  font-size: 28px;
  color: #fff;
}

.app-icon--lg {
  width: 32px;
  height: 32px;
  font-size: 32px;
}

.app-icon--xl {
  width: 40px;
  height: 40px;
  font-size: 40px;
}

.banner-graphic {
  width: 180px;
  height: 180px;
  font-size: 180px;
  color: rgba(255, 255, 255, 0.2);
  filter: drop-shadow(0 16px 30px rgba(15, 23, 42, 0.14));
}

.float-tools__btn {
  width: 52px;
  height: 52px;
  border-radius: 18px;
  box-shadow: 0 14px 30px rgba(37, 99, 235, 0.28);
}

.float-tools__btn :deep(.n-button__content) {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ========== 顶部工具条 ========== */
.top-bar {
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(10px);
  color: #cbd5e0;
  font-size: 13px;
  line-height: 36px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.top-bar .container {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.top-bar .welcome {
  display: flex;
  align-items: center;
  gap: 6px;
}

.top-bar .top-links {
  display: flex;
  align-items: center;
  gap: 20px;
}

.top-bar .top-links a {
  color: #cbd5e0;
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.3s;
}

.top-bar .top-links a:hover {
  color: #fff;
}

.top-bar .top-links .user-entry {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}

.top-bar .top-links .user-entry:hover {
  color: #fff;
}

.top-bar .top-links .user-entry :deep(.app-icon) {
  margin-right: 4px;
}

/* ========== Logo+搜索区 ========== */
.header-main {
  background:
    linear-gradient(135deg, rgba(15, 23, 42, 0.68), rgba(15, 23, 42, 0.28)),
    linear-gradient(135deg, #1e40af 0%, #2563eb 100%);
  color: #fff;
  padding: 28px 0;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.16);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 40px;
}

.logo-area {
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
}

.logo-area .logo-icon {
  width: 64px;
  height: 64px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--primary-color));
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.18);
}

.logo-area .site-title h1 {
  font-size: 26px;
  font-weight: 600;
  letter-spacing: 1px;
  margin: 0 0 4px 0;
}

.logo-area .site-title p {
  font-size: 12px;
  opacity: 0.86;
  margin: 0;
  letter-spacing: 0.5px;
}

.search-bar {
  flex: 1;
  max-width: 680px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 22px;
  padding: 14px 16px 12px;
  backdrop-filter: blur(12px);
  box-shadow: 0 16px 30px rgba(15, 23, 42, 0.12);
}

.search-bar .type-select {
  margin-right: -1px;
  width: 118px;
}

.search-bar .type-select :deep(.n-base-selection),
.search-bar .search-input :deep(.n-input) {
  border-radius: 12px;
}

.search-bar .search-input :deep(.n-input__state-border) {
  border-radius: 12px;
}

.search-bar .search-input :deep(.el-input-group__append) {
  padding: 0;
  border: none;
}

.search-bar .search-input :deep(.el-input-group__append) .el-button {
  height: 100%;
  border: none;
  border-radius: 0 12px 12px 0;
}

.search-bar .search-input :deep(.el-input__wrapper) {
  border-radius: 12px 0 0 12px;
  box-shadow: none;
}

.search-bar .hot-search {
  margin-top: 10px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.84);
}

.search-bar .hot-search span {
  margin-right: 8px;
}

.search-bar .hot-search a {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.94);
  margin: 6px 8px 0 0;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.search-bar .hot-search a:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  transform: translateY(-1px);
}

.header-right .qr-code {
  text-align: center;
  font-size: 12px;
  opacity: 0.9;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

/* ========== 主导航 ========== */
.main-nav {
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(37, 99, 235, 0.12);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.nav-list {
  list-style: none;
  display: flex;
  margin: 0;
  padding: 0;
  position: relative;
  gap: 4px;
}

.nav-list > li {
  position: relative;
}

.nav-list > li > a {
  display: block;
  padding: 0 26px;
  line-height: 54px;
  color: #334155;
  text-decoration: none;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 0;
}

.nav-list > li > a:hover {
  background: rgba(37, 99, 235, 0.08);
  color: #1d4ed8;
}

.nav-list > li.active > a {
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
  box-shadow: 0 8px 16px rgba(37, 99, 235, 0.2);
  border-radius: 0;
}

.nav-list > li .sub-nav {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 160px;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.12);
  list-style: none;
  padding: 8px 0;
  margin: 0;
  opacity: 0;
  visibility: hidden;
  transform: translateY(10px);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  z-index: 100;
  border-radius: 0 0 0 0;
}

.nav-list > li .sub-nav li a {
  display: block;
  padding: 10px 20px;
  color: #475569;
  text-decoration: none;
  font-size: 14px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.nav-list > li .sub-nav li a:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.nav-list > li:hover .sub-nav {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

/* ========== 通用面板 ========== */
.panel {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 20px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.08);
  overflow: hidden;
  backdrop-filter: blur(8px);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 24px;
  border-bottom: 1px solid #eef2f7;
  background: linear-gradient(180deg, rgba(248, 251, 255, 0.92), rgba(255, 255, 255, 0.95));
}

.panel-title {
  font-size: 18px;
  font-weight: 600;
  color: #0f172a;
  position: relative;
  padding-left: 12px;
}

.panel-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 4px;
  height: 18px;
  background: linear-gradient(180deg, #2563eb, #1d4ed8);
  border-radius: 999px;
}

.panel-tabs {
  display: flex;
  gap: 24px;
}

.panel-tabs span {
  cursor: pointer;
  font-size: 16px;
  color: var(--text-3);
  padding-bottom: 4px;
  border-bottom: 2px solid transparent;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.panel-tabs span.active {
  color: rgb(var(--primary-color));
  border-bottom-color: rgb(var(--primary-color));
  font-weight: 500;
}

.more-link {
  color: var(--text-3);
  font-size: 13px;
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  transition: color 0.3s;
}

.more-link:hover {
  color: rgb(var(--primary-color));
}

.panel-body {
  padding: 16px 24px;
}

/* ========== 首页 ========== */
.banner-carousel :deep(.el-carousel__item) {
  overflow: hidden;
}

.banner-item {
  width: 100%;
  height: 100%;
  color: #fff;
}

.banner-item .banner-content {
  height: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 48px;
  padding: 0 40px;
  position: relative;
}

.banner-item .banner-text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 560px;
}

.banner-item .banner-text h2 {
  font-size: 42px;
  font-weight: 700;
  margin-bottom: 16px;
  line-height: 1.12;
  letter-spacing: 0.2px;
  text-shadow: 0 10px 24px rgba(15, 23, 42, 0.18);
}

.banner-item .banner-text p {
  font-size: 16px;
  line-height: 1.9;
  opacity: 0.92;
  margin-bottom: 28px;
  max-width: 520px;
  color: rgba(255, 255, 255, 0.92);
}

.banner-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 22px;
}

.banner-primary-btn :deep(.n-button__content) {
  gap: 8px;
}

.banner-secondary-btn {
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
}

.banner-secondary-btn:hover {
  background: rgba(255, 255, 255, 0.14);
}

.banner-aside {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.banner-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
  max-width: 460px;
  margin-top: 0;
}

.banner-stat {
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(8px);
  text-align: left;
}

.banner-stat__value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.1;
  margin-bottom: 4px;
}

.banner-stat__label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.82);
}

.banner-item .banner-visual {
  display: none;
}

.banner-item .banner-graphic {
  display: none;
}

/* 快捷入口 */
.quick-entry {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 22px;
  margin-top: -40px;
  position: relative;
  z-index: 10;
  box-shadow: 0 20px 46px rgba(15, 23, 42, 0.08);
  padding: 28px 24px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  backdrop-filter: blur(10px);
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.entry-item {
  display: grid;
  grid-template-columns: 60px 1fr;
  align-items: center;
  gap: 12px;
  padding: 14px 12px;
  border-radius: 18px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid rgba(148, 163, 184, 0.14);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.88), rgba(248, 251, 255, 0.92));
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
}

.entry-item:hover {
  background: linear-gradient(180deg, #ffffff, #f8fbff);
  transform: translateY(-4px);
  box-shadow: 0 16px 32px rgba(37, 99, 235, 0.12);
  border-color: rgba(37, 99, 235, 0.2);
}

.entry-item .entry-icon {
  width: 56px;
  height: 56px;
  position: relative;
  margin: 0;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.12);
}

.entry-item .entry-badge {
  position: absolute;
  top: -8px;
  right: -8px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgb(var(--container-bg-color));
  color: #1d4ed8;
  font-size: 10px;
  line-height: 18px;
  font-weight: 700;
  box-shadow: 0 6px 14px rgba(15, 23, 42, 0.12);
}

.entry-item .entry-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.entry-item .entry-name {
  font-size: 14px;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.3;
}

.entry-item .entry-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 统计卡片 */
.stats-section {
  margin: 28px 0;
}

.stat-card {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 18px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.08);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 20px 46px rgba(15, 23, 42, 0.12);
}

.stat-card .stat-icon {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.12);
}

.stat-card .stat-number {
  font-size: 28px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.2;
  margin-bottom: 4px;
}

.stat-card .stat-label {
  font-size: 13px;
  color: var(--text-3);
}

.content-row {
  margin-bottom: 0;
}

/* 公告列表 */
.notice-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.notice-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  margin-bottom: 10px;
  border: 1px solid rgba(226, 232, 240, 0.9);
  border-radius: 14px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: linear-gradient(180deg, #ffffff, #fbfdff);
}

.notice-item:last-child {
  margin-bottom: 0;
}
.notice-item:hover {
  transform: translateX(4px);
  border-color: rgba(37, 99, 235, 0.22);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
}

.notice-item .notice-title {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
}

.notice-item .notice-text {
  font-size: 14px;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}

.notice-item:hover .notice-text {
  color: rgb(var(--primary-color));
}

.notice-item .notice-date {
  color: var(--text-3);
  font-size: 13px;
  flex-shrink: 0;
  margin-left: 16px;
}

/* 项目卡片 */
.project-card {
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 18px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  position: relative;
  background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
}

.project-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 16px 32px rgba(37, 99, 235, 0.12);
  transform: translateY(-2px);
}

.project-card .project-tag {
  position: absolute;
  top: 0;
  right: 16px;
  background: linear-gradient(135deg, #dbeafe, #bfdbfe);
  color: #1d4ed8;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 0 0 8px 8px;
}

.project-card .project-name {
  font-size: 15px;
  color: #0f172a;
  margin: 0 0 10px 0;
  font-weight: 500;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 42px;
}

.project-card .project-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.project-card .project-meta .budget {
  color: #dc2626;
  font-weight: 600;
}

.project-card .project-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px dashed #e2e8f0;
}

.project-card .project-footer .deadline {
  font-size: 12px;
  color: var(--text-3);
}

/* 登录面板 */
.login-panel {
  background:
    radial-gradient(circle at top right, rgba(255, 255, 255, 0.16), transparent 42%),
    linear-gradient(135deg, #1e40af, #3b82f6);
  border-radius: 22px;
  padding: 24px;
  color: #fff;
  box-shadow: 0 20px 40px rgba(37, 99, 235, 0.16);
}

.login-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.login-panel h4 {
  font-size: 17px;
  margin: 0 0 6px 0;
  font-weight: 600;
}

.login-panel p {
  font-size: 13px;
  opacity: 0.88;
  margin: 0;
}

.login-panel__icon {
  opacity: 0.28;
  filter: drop-shadow(0 10px 18px rgba(15, 23, 42, 0.16));
}

.login-panel .login-btns {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.login-panel .login-btns :deep(.n-button) {
  width: 100%;
  border-radius: 14px;
  height: 42px;
  backdrop-filter: blur(6px);
}

.login-panel .login-btns :deep(.n-button:not(.n-button--primary)) {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.login-panel .login-btns :deep(.n-button:not(.n-button--primary):hover) {
  background: rgba(255, 255, 255, 0.2);
}

.login-panel .register-tip {
  text-align: center;
  margin-top: 14px;
  font-size: 13px;
}

.login-panel .register-tip a {
  color: #fcd34d;
  text-decoration: none;
  cursor: pointer;
}

/* 简易列表 */
.simple-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.simple-list li {
  display: flex;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line-color);
  cursor: pointer;
  font-size: 13px;
}

.simple-list li:last-child {
  border-bottom: none;
}
.simple-list li:hover .text {
  color: rgb(var(--primary-color));
}

.simple-list li .dot {
  width: 4px;
  height: 4px;
  background: #cbd5e1;
  border-radius: 50%;
  margin-right: 10px;
  flex-shrink: 0;
}

.simple-list li .text {
  flex: 1;
  color: #475569;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}

.simple-list li .date {
  color: var(--text-3);
  flex-shrink: 0;
  margin-left: 10px;
}

/* 今日开标 */
.today-bid {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 16px;
  background: linear-gradient(180deg, #f8fafc, #f1f5f9);
  border-radius: 16px;
  margin-bottom: 14px;
  border: 1px solid rgba(226, 232, 240, 0.9);
}

.today-bid .bid-date {
  text-align: center;
  padding-right: 20px;
  border-right: 1px solid #e2e8f0;
}

.today-bid .bid-date .day {
  display: block;
  font-size: 32px;
  font-weight: 700;
  color: rgb(var(--primary-color));
  line-height: 1;
}

.today-bid .bid-date .month {
  font-size: 12px;
  color: var(--text-3);
}

.today-bid .bid-count .num {
  font-size: 24px;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.2;
}

.today-bid .bid-count .label {
  font-size: 12px;
  color: var(--text-3);
}

.bid-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.bid-list li {
  display: flex;
  align-items: center;
  padding: 8px 0;
  font-size: 13px;
}

.bid-list li .time {
  color: rgb(var(--primary-color));
  font-weight: 500;
  width: 50px;
  flex-shrink: 0;
}

.bid-list li .name {
  color: #475569;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 供应商区域 */
.supplier-section {
  margin: 32px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}

.section-title {
  font-size: 20px;
  font-weight: 600;
  color: #0f172a;
  margin: 0;
  position: relative;
  padding-left: 12px;
}

.section-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 4px;
  height: 20px;
  background: linear-gradient(180deg, #2563eb, #1d4ed8);
  border-radius: 999px;
}

.supplier-card {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 18px;
  padding: 20px 12px;
  text-align: center;
  border: 1px solid rgba(148, 163, 184, 0.16);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.supplier-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 16px 30px rgba(37, 99, 235, 0.12);
  transform: translateY(-4px);
}

.supplier-card .supplier-logo {
  width: 64px;
  height: 64px;
  margin: 0 auto 12px;
  background: linear-gradient(135deg, #eff6ff, #dbeafe);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.supplier-card .supplier-name {
  font-size: 14px;
  color: #0f172a;
  font-weight: 500;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.supplier-card .supplier-level {
  margin-bottom: 6px;
}

.supplier-card .supplier-count {
  font-size: 12px;
  color: var(--text-3);
}

/* ========== 侧边栏通用 ========== */
.side-panel {
  background: rgb(var(--container-bg-color));
  border-radius: 18px;
  padding: 20px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.14);
}

.side-panel.sticky {
  position: sticky;
  top: 20px;
}

.side-title {
  font-size: 16px;
  font-weight: 600;
  color: #1e293b;
  margin: 0 0 14px 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-color);
}

/* 排行榜 */
.rank-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.rank-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line-color);
  cursor: pointer;
}

.rank-list li:last-child {
  border-bottom: none;
}
.rank-list li:hover .rank-text {
  color: rgb(var(--primary-color));
}

.rank-list .rank-num {
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  background: #e2e8f0;
  color: var(--text-3);
  font-size: 12px;
  border-radius: 4px;
  flex-shrink: 0;
  font-weight: 600;
}

.rank-list .rank-num.top {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #fff;
}

.rank-list .rank-text {
  font-size: 13px;
  color: #475569;
  line-height: 1.5;
  transition: color 0.2s;
}

/* ========== 列表页 ========== */
.list-page {
  padding: 24px 0 40px;
}

.breadcrumb {
  background: rgb(var(--container-bg-color));
  padding: 14px 20px;
  border-radius: 8px;
  margin-bottom: 20px;
}

.breadcrumb :deep(.el-breadcrumb__item) {
  cursor: pointer;
}

/* 筛选面板 */
.filter-panel {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px 24px;
  margin-bottom: 20px;
}

.filter-group {
  display: flex;
  align-items: flex-start;
  padding: 12px 0;
  border-bottom: 1px dashed var(--line-color);
}

.filter-group:last-child {
  border-bottom: none;
}

.filter-label {
  width: 80px;
  color: var(--text-3);
  font-size: 14px;
  flex-shrink: 0;
  padding-top: 4px;
}

.filter-options {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.filter-tag {
  cursor: pointer;
  border-radius: 4px;
}

/* 列表区 */
.list-panel {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  border-bottom: 1px solid var(--line-color);
}

.list-header .result-info {
  font-size: 14px;
  color: var(--text-3);
}

.list-header .result-info .highlight {
  color: rgb(var(--primary-color));
  font-weight: 600;
  font-size: 16px;
  margin: 0 4px;
}

.list-header .sort-bar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.list-header .sort-bar .sort-label {
  font-size: 13px;
  color: var(--text-3);
}

.project-list {
  padding: 0 24px;
}

.project-item {
  display: flex;
  justify-content: space-between;
  padding: 22px 0;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.project-item:last-child {
  border-bottom: none;
}

.project-item:hover {
  padding-left: 8px;
}

.project-item:hover .item-title {
  color: rgb(var(--primary-color));
}

.item-left {
  flex: 1;
  padding-right: 24px;
}

.item-tag {
  margin-bottom: 10px;
}

.item-title {
  font-size: 16px;
  color: #1e293b;
  font-weight: 500;
  margin: 0 0 10px 0;
  line-height: 1.5;
  transition: color 0.2s;
}

.item-desc {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.6;
  margin: 0 0 12px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.item-meta {
  display: flex;
  gap: 20px;
  font-size: 12px;
  color: var(--text-3);
}

.item-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.item-right {
  width: 160px;
  text-align: center;
  border-left: 1px solid var(--line-color);
  padding-left: 24px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex-shrink: 0;
}

.budget-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 6px;
}

.budget-value {
  font-size: 20px;
  font-weight: 700;
  color: #dc2626;
  margin-bottom: 12px;
}

.pagination-wrap {
  padding: 24px;
  display: flex;
  justify-content: center;
  border-top: 1px solid var(--line-color);
}

/* ========== 详情页 ========== */
.detail-page {
  padding: 24px 0 40px;
}

.detail-main {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 18px;
  padding: 30px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.08);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.detail-title {
  font-size: 24px;
  color: #0f172a;
  font-weight: 600;
  text-align: center;
  margin-bottom: 16px;
  line-height: 1.5;
}

.detail-info {
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
  padding-bottom: 20px;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 24px;
}

.detail-info span {
  margin: 0 12px;
}

.detail-content {
  line-height: 2;
  color: #334155;
  font-size: 15px;
}

.detail-content h4 {
  font-size: 16px;
  color: #0f172a;
  margin: 20px 0 10px 0;
  font-weight: 600;
}

.detail-content p {
  margin-bottom: 12px;
  text-indent: 2em;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  margin: 16px 0;
}

.detail-table th,
.detail-table td {
  border: 1px solid #e2e8f0;
  padding: 10px 14px;
  text-align: left;
  font-size: 14px;
}

.detail-table th {
  background: var(--fill-2);
  font-weight: 500;
}

/* 详情侧边栏 */
.info-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  font-size: 13px;
  border-bottom: 1px dashed var(--line-color);
}

.info-row:last-child {
  border-bottom: none;
}

.info-row .label {
  color: var(--text-3);
}

.info-row .value {
  color: #1e293b;
  font-weight: 500;
}

.info-row .value.price {
  color: #dc2626;
  font-size: 16px;
}
.info-row .value.status {
  color: #059669;
}

.action-btns {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ========== 供应商库 ========== */
.supplier-page {
  padding: 24px 0 40px;
}

.supplier-banner {
  background:
    linear-gradient(135deg, rgba(15, 23, 42, 0.5), rgba(15, 23, 42, 0.18)),
    linear-gradient(135deg, #0c4a6e 0%, #0369a1 50%, #0284c7 100%);
  border-radius: 20px;
  padding: 40px;
  color: #fff;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12);
}

.supplier-banner .banner-text {
  max-width: 600px;
}

.supplier-banner .banner-text h2 {
  font-size: 32px;
  font-weight: 600;
  margin: 0 0 12px 0;
}

.supplier-banner .banner-text p {
  font-size: 15px;
  line-height: 1.8;
  opacity: 0.9;
  margin: 0 0 20px 0;
}

.category-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.category-list li {
  display: flex;
  align-items: center;
  padding: 12px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  color: #475569;
  margin-bottom: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.category-list li:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.category-list li.active {
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
}

.category-list li .count {
  margin-left: auto;
  font-size: 12px;
  opacity: 0.8;
}

.level-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.level-filter .level-tag {
  cursor: pointer;
}

.supplier-toolbar {
  background: rgba(255, 255, 255, 0.92);
  padding: 14px 20px;
  border-radius: 16px;
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.supplier-toolbar b {
  color: rgb(var(--primary-color));
  font-size: 16px;
}

.supplier-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.supplier-card-lg {
  background: rgba(255, 255, 255, 0.94);
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  box-shadow: 0 16px 32px rgba(15, 23, 42, 0.06);
}

.supplier-card-lg:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 20px 40px rgba(37, 99, 235, 0.12);
  transform: translateY(-2px);
}

.supplier-card-lg .card-header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  border-bottom: 1px solid var(--line-color);
}

.supplier-card-lg .card-header .supplier-avatar {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.supplier-card-lg .card-header .supplier-info {
  flex: 1;
}

.supplier-card-lg .card-header .supplier-info .name {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
  margin: 0 0 8px 0;
}

.supplier-card-lg .card-header .supplier-info .tags {
  display: flex;
  gap: 8px;
}

.supplier-card-lg .card-header .supplier-score {
  text-align: center;
}

.supplier-card-lg .card-header .supplier-score .score-num {
  font-size: 24px;
  font-weight: 700;
  color: #f59e0b;
  line-height: 1.2;
}

.supplier-card-lg .card-header .supplier-score .score-label {
  font-size: 12px;
  color: var(--text-3);
}

.supplier-card-lg .card-body {
  padding: 16px 20px;
}

.supplier-card-lg .card-body .stat-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  text-align: center;
}

.supplier-card-lg .card-body .stat-row .stat-item .num {
  font-size: 18px;
  font-weight: 600;
  color: #0f172a;
  margin-bottom: 4px;
}

.supplier-card-lg .card-body .stat-row .stat-item .label {
  font-size: 12px;
  color: var(--text-3);
}

.supplier-card-lg .card-footer {
  padding: 12px 20px;
  background: var(--fill-2);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
}

/* ========== 办事指南 ========== */
.guide-page {
  padding: 24px 0 40px;
}

.guide-cards {
  margin-bottom: 24px;
}

.guide-card {
  background: rgba(255, 255, 255, 0.94);
  border-radius: 18px;
  padding: 24px;
  text-align: center;
  box-shadow: 0 16px 32px rgba(15, 23, 42, 0.08);
  border: 1px solid rgba(148, 163, 184, 0.16);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.guide-card :deep(.n-button) {
  margin-top: 4px;
  color: rgb(var(--primary-color));
}

.guide-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.12);
}

.guide-card .card-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.guide-card h4 {
  font-size: 18px;
  color: #0f172a;
  margin: 0 0 8px 0;
  font-weight: 600;
}

.guide-card p {
  font-size: 13px;
  color: var(--text-3);
  margin: 0 0 12px 0;
  line-height: 1.6;
}

.download-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.download-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px dashed var(--line-color);
}

.download-list li:last-child {
  border-bottom: none;
}

.download-list li span {
  flex: 1;
  font-size: 14px;
  color: #475569;
}

/* ========== 开标日历 ========== */
.calendar-page {
  padding: 24px 0 40px;
}

.calendar-cell {
  height: 100%;
  padding: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
}

.calendar-cell .date-num {
  font-size: 14px;
  color: #334155;
  margin-bottom: 4px;
}

.calendar-cell .bid-dot {
  font-size: 11px;
  color: rgb(var(--primary-color));
  background: #dbeafe;
  padding: 1px 6px;
  border-radius: 10px;
}

.day-bid-count {
  text-align: center;
  padding: 14px;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 16px;
  margin-bottom: 14px;
  font-size: 14px;
  color: var(--text-3);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.day-bid-count .num {
  color: rgb(var(--primary-color));
  font-size: 20px;
  font-weight: 600;
  margin: 0 4px;
}

.day-bid-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.day-bid-list li {
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 10px;
  background: rgba(255, 255, 255, 0.92);
  border-left: 3px solid rgb(var(--primary-color));
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.day-bid-list li .bid-time {
  font-size: 13px;
  color: rgb(var(--primary-color));
  font-weight: 600;
  margin-bottom: 4px;
}

.day-bid-list li .bid-name {
  font-size: 14px;
  color: #0f172a;
  margin-bottom: 4px;
  font-weight: 500;
}

.day-bid-list li .bid-room {
  font-size: 12px;
  color: var(--text-3);
}

/* ========== 政策法规 ========== */
.policy-page {
  padding: 24px 0 40px;
}

.policy-tabs {
  padding: 0 24px;
  border-bottom: 1px solid var(--line-color);
}

.policy-search {
  padding: 20px 24px;
  max-width: 500px;
}

.policy-list {
  padding: 0 24px;
}

.policy-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 20px 0;
  border-bottom: 1px solid var(--line-color);
}

.policy-item:last-child {
  border-bottom: none;
}

.policy-item .policy-icon {
  width: 48px;
  height: 48px;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 4px;
}

.policy-item .policy-info {
  flex: 1;
}

.policy-item .policy-info .policy-title {
  font-size: 16px;
  color: #0f172a;
  margin: 0 0 8px 0;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.2s;
}

.policy-item .policy-info .policy-title:hover {
  color: rgb(var(--primary-color));
}

.policy-item .policy-info .policy-meta {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.policy-item .policy-info .policy-meta span {
  margin-right: 20px;
}

.policy-item .policy-info .policy-desc {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.6;
  margin: 0;
}

/* ========== 异议投诉 ========== */
.complaint-page {
  padding: 24px 0 40px;
}

.complaint-form {
  padding: 10px 0;
}

.complaint-form .form-item {
  margin-bottom: 16px;
}

.query-tip {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 8px;
  line-height: 1.5;
}

.notice-text-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.notice-text-list li {
  font-size: 13px;
  color: var(--text-3);
  line-height: 2;
  padding-left: 4px;
}

/* ========== 底部 ========== */
.app-footer {
  background: #1e293b;
  color: var(--text-3);
  padding: 40px 0 20px;
  margin-top: 40px;
}

.footer-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 40px;
  margin-bottom: 30px;
}

.footer-col h4 {
  color: #e2e8f0;
  font-size: 15px;
  margin-bottom: 16px;
  font-weight: 500;
}

.footer-col ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.footer-col ul li {
  margin-bottom: 10px;
  font-size: 13px;
}

.footer-col ul li a {
  color: var(--text-3);
  text-decoration: none;
  cursor: pointer;
  transition: color 0.3s;
}

.footer-col ul li a:hover {
  color: #fff;
}

.footer-about p {
  font-size: 13px;
  line-height: 1.8;
  margin-bottom: 12px;
}

.footer-bottom {
  border-top: 1px solid #334155;
  padding-top: 20px;
  text-align: center;
  font-size: 12px;
}

/* ========== 悬浮工具 ========== */
.float-tools {
  position: fixed;
  right: 24px;
  bottom: 80px;
  z-index: 999;
}

.float-tools__btn {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  box-shadow: 0 14px 30px rgba(37, 99, 235, 0.28);
}

.float-tools__btn :deep(.n-button__content) {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
