<script setup lang="ts">
/**
 * 客户 / 合作伙伴网上办事大厅 - Customer & Partner Online Service Hall
 *
 * 定位：以「在线服务、在线办事」为中心，面向客户、供应商、合作伙伴、渠道商、
 *       上下游办事员等外部与协同人员，提供「我要办事、服务事项、办件进度、
 *       办事流程、在线客服支持」的一站式网上办事大厅（前端静态页面，后台数据对接留待下一步）。
 *
 * 页面结构（自上而下，均围绕「办事」主线）：
 *   1. 顶部导航栏（吸顶）：Logo + 平台名、锚点导航、搜索框、通知、登录
 *   2. 办事大厅 Hero：欢迎语 + 「我要办事」搜索入口 + 办事统计 + 快速入口
 *   3. 服务事项分类：按业务域划分的事项入口（合同 / 对账 / 订单 / 售后 / 资质 / 培训 ...）
 *   4. 热门服务事项：可在线办理的事项卡片网格（含办理时限 / 材料数 / 在线办理按钮）
 *   5. 我的办件：办事进度跟踪（状态统计 + 办件列表 + 进度条）
 *   6. 办事流程指引：标准四步办事流程说明
 *   7. 服务支持：在线客服 / 服务热线 / 帮助文档 / 意见反馈
 *   8. 页脚
 *   （最新公告已上移至 Hero 右侧：与「办事能力总览」并排（公告左、总览右）并收窄展示，「日期卡」置于下方）
 *
 * 技术栈：Vue3 Composition API + TypeScript + @iconify/vue（图标，全部为已验证存在的 mdi 图标）
 *         纯 CSS 布局，无第三方 UI 依赖，保证稳定与加载速度。
 *
 * ⚠️ 数据说明：本页当前全部为「静态演示数据」，后续对接后台时只需替换下方各数据数组
 *              （categories / serviceItems / myAffairs / steps / supportChannels / notices ...），
 *              并保留界面结构与交互即可。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Icon } from '@iconify/vue';

defineOptions({ name: 'CustomerPortal' });

/* ==========================================================================
 * 一、工具函数
 * ========================================================================== */

/** 根据当前小时返回问候语 */
function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 9) return '早上好';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

/** 格式化当前日期（YYYY-MM-DD 星期X） */
function formatToday(): string {
  const d = new Date();
  const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 星期${week}`;
}

/* ==========================================================================
 * 二、响应式状态
 * ========================================================================== */

/** 当前日期文本 */
const todayText = ref(formatToday());

/** 问候语 */
const greeting = ref(getGreeting());

/** 是否已登录（演示数据：false；后续对接登录态） */
const isLogin = ref(false);
const userName = ref('访客');

/** 顶部导航是否吸顶高亮（滚动超过阈值时） */
const headerScrolled = ref(false);

/** 是否显示“返回顶部”按钮 */
const showBackTop = ref(false);

/** 当前激活的锚点区块 id（用于导航高亮） */
const activeSection = ref('home');

/** 页面滚动容器引用：本页高度 100% 且内部滚动，滚动事件/位移均以该元素为准 */
const portalRef = ref<HTMLElement | null>(null);

/** 服务事项搜索关键词（Hero 大搜索框 + 顶部小搜索框共用） */
const searchText = ref('');

/* ==========================================================================
 * 三、静态演示数据（后续对接后台时替换）
 * ========================================================================== */

/** 顶部导航项（锚点跳转到对应区块） */
const navItems = [
  { key: 'home', label: '首页' },
  { key: 'category', label: '服务事项' },
  { key: 'affairs', label: '我的办件' },
  { key: 'process', label: '办事流程' },
  { key: 'support', label: '服务支持' }
] as const;

/** 服务事项分类（按业务域划分，点击锚点跳转到对应区块） */
const categories = [
  {
    key: 'contract',
    name: '合同服务',
    desc: '合同签订 / 变更 / 续约',
    icon: 'mdi:file-sign',
    color: '#4f7cff',
    bg: '#eef4ff',
    count: 12
  },
  {
    key: 'settlement',
    name: '对账结算',
    desc: '账单核对 / 结算 / 付款',
    icon: 'mdi:calculator-variant-outline',
    color: '#10b981',
    bg: '#ecfdf5',
    count: 8
  },
  {
    key: 'order',
    name: '订单物流',
    desc: '下单 / 发货 / 物流跟踪',
    icon: 'mdi:truck-outline',
    color: '#f59e0b',
    bg: '#fffbeb',
    count: 9
  },
  {
    key: 'after',
    name: '售后服务',
    desc: '退换货 / 维修 / 投诉',
    icon: 'mdi:tools',
    color: '#ef4444',
    bg: '#fef2f2',
    count: 6
  },
  {
    key: 'qualify',
    name: '资质认证',
    desc: '资质申请 / 年审 / 备案',
    icon: 'mdi:certificate-outline',
    color: '#8b5cf6',
    bg: '#f5f3ff',
    count: 5
  },
  {
    key: 'training',
    name: '培训认证',
    desc: '在线培训 / 考试认证',
    icon: 'mdi:school-outline',
    color: '#06b6d4',
    bg: '#ecfeff',
    count: 7
  },
  {
    key: 'invoice',
    name: '费用发票',
    desc: '费用申报 / 发票开具',
    icon: 'mdi:receipt-text-outline',
    color: '#ec4899',
    bg: '#fdf2f8',
    count: 4
  },
  {
    key: 'data',
    name: '数据服务',
    desc: '数据查询 / 报表下载',
    icon: 'mdi:chart-box-outline',
    color: '#64748b',
    bg: '#f1f5f9',
    count: 11
  }
];

/** 热门服务事项（可在线办理，含办理时限 / 材料数） */
const serviceItems = [
  {
    icon: 'mdi:file-sign',
    color: '#4f7cff',
    bg: '#eef4ff',
    name: '合同签订申请',
    desc: '在线发起商务合同签订流程',
    tag: '在线办理',
    time: '3 个工作日',
    materials: 4,
    category: '合同服务',
    hot: true
  },
  {
    icon: 'mdi:calculator-variant-outline',
    color: '#10b981',
    bg: '#ecfdf5',
    name: '月度对账确认',
    desc: '核对本月往来账单并在线确认',
    tag: '在线办理',
    time: '1 个工作日',
    materials: 2,
    category: '对账结算',
    hot: true
  },
  {
    icon: 'mdi:truck-outline',
    color: '#f59e0b',
    bg: '#fffbeb',
    name: '发货物流查询',
    desc: '查看订单发货及物流进度',
    tag: '实时查询',
    time: '即时',
    materials: 0,
    category: '订单物流',
    hot: true
  },
  {
    icon: 'mdi:tools',
    color: '#ef4444',
    bg: '#fef2f2',
    name: '售后维修申请',
    desc: '提交售后维修 / 退换货申请',
    tag: '在线办理',
    time: '2 个工作日',
    materials: 3,
    category: '售后服务',
    hot: true
  },
  {
    icon: 'mdi:certificate-outline',
    color: '#8b5cf6',
    bg: '#f5f3ff',
    name: '合作资质年审',
    desc: '提交合作资质年度审核材料',
    tag: '材料申报',
    time: '5 个工作日',
    materials: 6,
    category: '资质认证',
    hot: false
  },
  {
    icon: 'mdi:school-outline',
    color: '#06b6d4',
    bg: '#ecfeff',
    name: '供应商在线培训',
    desc: '参加产品质量与合规培训',
    tag: '在线学习',
    time: '3 学时',
    materials: 0,
    category: '培训认证',
    hot: false
  },
  {
    icon: 'mdi:receipt-text-outline',
    color: '#ec4899',
    bg: '#fdf2f8',
    name: '费用发票申请',
    desc: '在线申请费用报销与开票',
    tag: '在线办理',
    time: '2 个工作日',
    materials: 2,
    category: '费用发票',
    hot: false
  },
  {
    icon: 'mdi:chart-box-outline',
    color: '#64748b',
    bg: '#f1f5f9',
    name: '往来数据报表',
    desc: '查询并下载往来业务报表',
    tag: '实时查询',
    time: '即时',
    materials: 0,
    category: '数据服务',
    hot: false
  }
];

/**
 * 我的办件（办事进度跟踪）
 * status: processing=办理中 approved=已受理 finished=已办结
 */
const myAffairs = [
  {
    title: '2026 年 8 月对账确认单',
    no: 'DJ202608150001',
    type: '对账结算',
    date: '2026-08-15',
    status: 'processing',
    progress: 60
  },
  {
    title: '经销商合作协议续签',
    no: 'HT202608120008',
    type: '合同服务',
    date: '2026-08-12',
    status: 'approved',
    progress: 35
  },
  {
    title: '售后维修工单（设备 #A210）',
    no: 'SH202608100003',
    type: '售后服务',
    date: '2026-08-10',
    status: 'finished',
    progress: 100
  },
  {
    title: '供应商资质年审材料',
    no: 'ZZ202608080012',
    type: '资质认证',
    date: '2026-08-08',
    status: 'processing',
    progress: 75
  }
];

/** 办事流程指引：标准四步 */
const steps = [
  {
    icon: 'mdi:account-check-outline',
    title: '登录认证',
    desc: '使用企业账号或手机号登录，完成身份认证'
  },
  {
    icon: 'mdi:clipboard-text-search-outline',
    title: '选择事项',
    desc: '在服务事项中查找并选择需要办理的业务'
  },
  {
    icon: 'mdi:file-send-outline',
    title: '填写提交',
    desc: '在线填写表单并上传材料，一键提交'
  },
  {
    icon: 'mdi:chart-timeline-variant',
    title: '在线跟踪',
    desc: '在「我的办件」中实时跟踪办理进度'
  }
];

/** 服务支持通道 */
const supportChannels = [
  {
    icon: 'mdi:headset',
    name: '在线客服',
    desc: '工作日 8:30-18:00 实时沟通',
    color: '#4f7cff',
    bg: '#eef4ff'
  },
  {
    icon: 'mdi:phone-outline',
    name: '服务热线',
    desc: '400-800-1234',
    color: '#10b981',
    bg: '#ecfdf5'
  },
  {
    icon: 'mdi:help-circle-outline',
    name: '帮助中心',
    desc: '办事指南与常见问题',
    color: '#f59e0b',
    bg: '#fffbeb'
  },
  {
    icon: 'mdi:message-outline',
    name: '意见反馈',
    desc: '反馈问题与优化建议',
    color: '#8b5cf6',
    bg: '#f5f3ff'
  }
];

/** 最新公告 */
const notices = [
  { type: '通知', text: '关于 2026 年 9 月起供应商对账周期调整的通知', date: '2026-08-14' },
  { type: '更新', text: '「合同签订申请」事项材料清单优化升级', date: '2026-08-12' },
  { type: '通知', text: '平台将于 2026-08-20 23:00-24:00 进行系统升级维护', date: '2026-08-11' },
  { type: '公告', text: '关于规范合作方数据查询权限使用的公告', date: '2026-08-08' },
  { type: '更新', text: '新增「往来数据报表」自助下载服务', date: '2026-08-05' }
];

/* ==========================================================================
 * 四、交互逻辑
 * ========================================================================== */

/** 服务事项搜索过滤：名称 / 描述 / 分类任一命中即匹配 */
const filteredServices = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  if (!kw) return serviceItems;
  return serviceItems.filter(
    s => s.name.toLowerCase().includes(kw) || s.desc.toLowerCase().includes(kw) || s.category.toLowerCase().includes(kw)
  );
});

/** 办件状态统计（用于「我的办件」顶部统计卡） */
const affairStats = computed(() => {
  const list = myAffairs;
  return [
    {
      key: 'all',
      label: '全部办件',
      count: list.length,
      icon: 'mdi:file-document-multiple-outline',
      color: '#4f7cff',
      bg: '#eef4ff'
    },
    {
      key: 'processing',
      label: '办理中',
      count: list.filter(a => a.status === 'processing').length,
      icon: 'mdi:progress-clock',
      color: '#f59e0b',
      bg: '#fffbeb'
    },
    {
      key: 'approved',
      label: '已受理',
      count: list.filter(a => a.status === 'approved').length,
      icon: 'mdi:clipboard-check-outline',
      color: '#06b6d4',
      bg: '#ecfeff'
    },
    {
      key: 'finished',
      label: '已办结',
      count: list.filter(a => a.status === 'finished').length,
      icon: 'mdi:check-circle-outline',
      color: '#10b981',
      bg: '#ecfdf5'
    }
  ];
});

/** 办事大厅统计（Hero 展示） */
const hallStats = [
  { label: '服务事项', value: 62, icon: 'mdi:apps' },
  { label: '今日办结', value: 128, icon: 'mdi:check-decagram-outline' },
  { label: '平均办理时长', value: '1.8天', icon: 'mdi:clock-outline' },
  { label: '服务满意度', value: '98.6%', icon: 'mdi:thumb-up-outline' }
];

/** 滚动监听：控制吸顶高亮 / 返回顶部 / 导航高亮 */
function handleScroll() {
  const el = portalRef.value;
  if (!el) return;
  const y = el.scrollTop;
  headerScrolled.value = y > 8;
  showBackTop.value = y > 600;

  // 计算当前激活区块：遍历各锚点区块，找到最后一个顶部位移 < 视口 1/3 的区块
  const keys = ['home', 'category', 'affairs', 'process', 'support', 'notice'];
  let current = 'home';
  for (const key of keys) {
    const sec = document.getElementById(key);
    if (sec && sec.getBoundingClientRect().top <= window.innerHeight * 0.35) {
      current = key;
    }
  }
  activeSection.value = current;
}

/** 点击导航：在滚动容器内平滑滚动到对应区块 */
function scrollToSection(id: string) {
  const el = portalRef.value;
  if (!el) return;
  const target = document.getElementById(id);
  if (!target) return;
  // 顶部导航约 64px 高，减去避免被吸顶遮挡
  const top = target.getBoundingClientRect().top + el.scrollTop - 72;
  el.scrollTo({ top, behavior: 'smooth' });
}

/** 返回顶部（在滚动容器内平滑回顶） */
function backToTop() {
  portalRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
}

/** 登录 / 进入工作台（演示：占位提示，后续接入登录） */
function handleLogin() {
  // TODO: 对接统一登录 / 单点登录
  window.$message?.info?.('演示环境：登录功能待接入后台登录服务');
}

/** 在线办理（演示：占位提示，后续对接具体办理表单流程） */
function handleStartService(name: string) {
  // TODO: 对接事项办理流程 / 表单引擎
  window.$message?.info?.(`演示环境：「${name}」办理流程待接入`);
}

/** 查看办件详情（演示：占位提示，后续对接办件详情接口） */
function handleViewAffair(title: string) {
  // TODO: 对接办件详情接口
  window.$message?.info?.(`演示环境：「${title}」详情待接入`);
}

/** Hero「我要办事」：带关键词跳转到服务事项区并聚焦 */
function handleGoDo() {
  if (searchText.value.trim()) {
    // 有搜索词：直接展示过滤结果
    scrollToSection('category');
  } else {
    // 无搜索词：滚动到服务事项区
    scrollToSection('category');
  }
}

onMounted(() => {
  // 滚动事件绑定在内部滚动容器上（而非 window）
  portalRef.value?.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
});

onUnmounted(() => {
  portalRef.value?.removeEventListener('scroll', handleScroll);
});
</script>

<template>
  <!-- 页面根容器：撑满高度并内部滚动（BlankLayout 已把本页加入无内边距白名单，全屏铺满） -->
  <!-- ref="portalRef"：本页滚动发生在该容器内部而非 window，滚动相关逻辑都基于它计算 -->
  <div ref="portalRef" class="customer-portal">
    <!-- ═══════════ 1. 顶部导航（吸顶） ═══════════ -->
    <header class="cp-header" :class="{ scrolled: headerScrolled }">
      <div class="cp-header-inner">
        <!-- Logo + 平台名 -->
        <div
          class="cp-logo"
          role="button"
          tabindex="0"
          @click="scrollToSection('home')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="cp-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span class="cp-logo-text">客户服务与合作平台</span>
        </div>

        <!-- 锚点导航 -->
        <nav class="cp-nav">
          <template v-for="item in navItems" :key="item.key">
            <a
              v-if="item"
              class="cp-nav-item"
              :class="{ active: activeSection === item.key }"
              @click.prevent="scrollToSection(item.key)"
            >
              {{ item.label }}
            </a>
          </template>
        </nav>

        <!-- 右侧：搜索 / 通知 / 用户 -->
        <div class="cp-header-actions">
          <!-- 搜索框（输入回车聚焦服务事项） -->
          <div class="cp-search">
            <Icon icon="mdi:magnify" :width="16" class="cp-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="cp-search-input"
              placeholder="搜索事项 / 业务..."
              @keyup.enter="handleGoDo"
            />
          </div>
          <!-- 通知铃铛 -->
          <button class="cp-header-icon-btn" title="通知" @click="scrollToSection('notice')">
            <Icon icon="mdi:bell-outline" :width="20" aria-hidden="true" />
          </button>
          <!-- 登录 / 用户 -->
          <button v-if="!isLogin" class="cp-login-btn" @click="handleLogin">
            <Icon icon="mdi:login" :width="16" aria-hidden="true" />
            登录 / 注册
          </button>
          <div v-else class="cp-user">
            <span class="cp-avatar"><Icon icon="mdi:account" :width="18" aria-hidden="true" /></span>
            <span class="cp-user-name">{{ userName }}</span>
          </div>
        </div>
      </div>
    </header>

    <!-- ═══════════ 2. 办事大厅 Hero ═══════════ -->
    <section id="home" class="cp-hero">
      <div class="cp-hero-inner cp-main">
        <div class="cp-hero-left">
          <span class="cp-hero-badge">
            <Icon icon="mdi:star-four-points-outline" :width="14" aria-hidden="true" />
            网上办事大厅
          </span>
          <h1 class="cp-hero-title">{{ greeting }}，欢迎使用客户服务与合作平台</h1>
          <p class="cp-hero-sub">
            为客户、供应商、合作伙伴、渠道商及上下游办事员提供在线服务与办事——
            <br />
            合同签订、对账结算、订单物流、售后服务、资质认证等事项一站办理。
          </p>

          <!-- 办事大搜索框 -->
          <div class="cp-hero-search">
            <Icon icon="mdi:magnify" :width="20" class="cp-hero-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="cp-hero-search-input"
              placeholder="输入事项名称，如：合同签订、对账确认、售后维修..."
              @keyup.enter="handleGoDo"
            />
            <button class="cp-hero-search-btn" @click="handleGoDo">
              <Icon icon="mdi:arrow-right" :width="16" aria-hidden="true" />
              我要办事
            </button>
          </div>

          <!-- 快速入口 -->
          <div class="cp-hero-quick">
            <button class="cp-quick-btn" @click="scrollToSection('affairs')">
              <Icon icon="mdi:progress-clock" :width="16" aria-hidden="true" />
              办事进度查询
            </button>
            <button class="cp-quick-btn" @click="scrollToSection('process')">
              <Icon icon="mdi:clipboard-text-search-outline" :width="16" aria-hidden="true" />
              办事流程指南
            </button>
            <button class="cp-quick-btn" @click="scrollToSection('support')">
              <Icon icon="mdi:headset" :width="16" aria-hidden="true" />
              在线客服支持
            </button>
          </div>

          <!-- 办事大厅统计 -->
          <div class="cp-hero-stats">
            <template v-for="s in hallStats" :key="s.label">
              <div v-if="s" class="cp-hero-stat">
                <Icon :icon="s.icon" :width="18" class="cp-hero-stat-icon" aria-hidden="true" />
                <div class="cp-hero-stat-num">{{ s.value }}</div>
                <div class="cp-hero-stat-label">{{ s.label }}</div>
              </div>
            </template>
          </div>
        </div>

        <!-- Hero 右侧：最新公告 + 办事能力总览（并排收窄）+ 日期卡（纯 CSS 装饰，无外部图片依赖） -->
        <div class="cp-hero-right">
          <!-- 行 1：最新公告（左）｜ 办事能力总览（右），两卡并排、宽度收窄 -->
          <div class="cp-hero-cards-row">
            <!-- 最新公告（自原「最新公告」区块上移而来，保留 id="notice" 供顶栏铃铛锚点） -->
            <div id="notice" class="cp-hero-card cp-hero-card-notice">
              <div class="cp-hero-card-head">
                <Icon icon="mdi:bullhorn-outline" :width="18" aria-hidden="true" />
                最新公告
                <span
                  class="cp-hero-card-more"
                  title="查看全部公告"
                  role="button"
                  tabindex="0"
                  @click="scrollToSection('home')"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <Icon icon="mdi:chevron-right" :width="14" aria-hidden="true" />
                </span>
              </div>
              <div class="cp-notice-compact">
                <template v-for="n in notices.slice(0, 4)" :key="'hero-' + (n?.text || '')">
                  <div
                    v-if="n"
                    class="cp-notice-item"
                    role="button"
                    tabindex="0"
                    @click="window.$message?.info?.('演示环境：公告详情待接入')"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <span class="cp-notice-type">{{ n.type }}</span>
                    <span class="cp-notice-title">{{ n.text }}</span>
                    <span class="cp-notice-date">{{ n.date }}</span>
                  </div>
                </template>
              </div>
            </div>

            <!-- 办事能力总览（原卡保留，置于公告右侧、收窄展示） -->
            <div class="cp-hero-card cp-hero-card-main">
              <div class="cp-hero-card-head">
                <Icon icon="mdi:apps" :width="18" aria-hidden="true" />
                办事能力总览
              </div>
              <div class="cp-hero-card-body">
                <div class="cp-hero-ring">
                  <span class="cp-hero-ring-num">62</span>
                  <span class="cp-hero-ring-label">服务事项</span>
                </div>
                <ul class="cp-hero-card-list">
                  <li>
                    <Icon icon="mdi:file-sign" :width="15" aria-hidden="true" />
                    合同服务
                    <em>12</em>
                  </li>
                  <li>
                    <Icon icon="mdi:calculator-variant-outline" :width="15" aria-hidden="true" />
                    对账结算
                    <em>8</em>
                  </li>
                  <li>
                    <Icon icon="mdi:truck-outline" :width="15" aria-hidden="true" />
                    订单物流
                    <em>9</em>
                  </li>
                  <li>
                    <Icon icon="mdi:certificate-outline" :width="15" aria-hidden="true" />
                    资质认证
                    <em>5</em>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <!-- 行 2：日期卡 -->
          <div class="cp-hero-card cp-hero-card-side">
            <div class="cp-hero-card-head">
              <Icon icon="mdi:calendar-month-outline" :width="18" aria-hidden="true" />
              {{ todayText }}
            </div>
            <div class="cp-hero-card-side-body">
              <div>
                <Icon icon="mdi:check-decagram-outline" :width="15" aria-hidden="true" />
                今日已办结
                <b>128</b>
                件
              </div>
              <div>
                <Icon icon="mdi:clock-outline" :width="15" aria-hidden="true" />
                平均办理时长
                <b>1.8</b>
                天
              </div>
              <div>
                <Icon icon="mdi:thumb-up-outline" :width="15" aria-hidden="true" />
                服务满意度
                <b>98.6%</b>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════ 3. 服务事项分类 ═══════════ -->
    <section id="category" class="cp-section">
      <div class="cp-main">
        <div class="cp-section-head">
          <div>
            <h2 class="cp-section-title">服务事项分类</h2>
            <p class="cp-section-sub">按业务域快速定位所需服务，点击进入对应事项</p>
          </div>
          <span class="cp-section-tip">
            <Icon icon="mdi:information-outline" :width="14" aria-hidden="true" />
            共 {{ categories.length }} 大类
          </span>
        </div>

        <div class="cp-category-grid">
          <template v-for="c in categories" :key="c.key">
            <button v-if="c" class="cp-category-card" @click="scrollToSection('service')">
              <span class="cp-category-icon" :style="{ color: c.color, background: c.bg }">
                <Icon :icon="c.icon" :width="26" aria-hidden="true" />
              </span>
              <div class="cp-category-info">
                <span class="cp-category-name">{{ c.name }}</span>
                <span class="cp-category-desc">{{ c.desc }}</span>
              </div>
              <span class="cp-category-count">{{ c.count }} 项</span>
              <Icon icon="mdi:chevron-right" :width="18" class="cp-category-arrow" aria-hidden="true" />
            </button>
          </template>
        </div>
      </div>
    </section>

    <!-- ═══════════ 4. 热门服务事项 ═══════════ -->
    <section id="service" class="cp-section cp-section-gray">
      <div class="cp-main">
        <div class="cp-section-head">
          <div>
            <h2 class="cp-section-title">热门服务事项</h2>
            <p class="cp-section-sub">常用办事事项，点击「在线办理」即刻发起</p>
          </div>
          <span class="cp-section-tip">
            <Icon icon="mdi:magnify" :width="14" aria-hidden="true" />
            已显示 {{ filteredServices.length }} 项
          </span>
        </div>

        <div class="cp-service-grid">
          <template v-for="s in filteredServices" :key="s?.name || ''">
            <div v-if="s" class="cp-service-card">
              <div class="cp-service-top">
                <span class="cp-service-icon" :style="{ color: s.color, background: s.bg }">
                  <Icon :icon="s.icon" :width="24" aria-hidden="true" />
                </span>
                <span v-if="s.hot" class="cp-service-hot">
                  <Icon icon="mdi:fire" :width="12" aria-hidden="true" />
                  热门
                </span>
              </div>
              <h4 class="cp-service-name">{{ s.name }}</h4>
              <p class="cp-service-desc">{{ s.desc }}</p>
              <div class="cp-service-meta">
                <span>
                  <Icon icon="mdi:tag-outline" :width="13" aria-hidden="true" />
                  {{ s.category }}
                </span>
                <span>
                  <Icon icon="mdi:clock-outline" :width="13" aria-hidden="true" />
                  {{ s.time }}
                </span>
                <span>
                  <Icon icon="mdi:file-document-outline" :width="13" aria-hidden="true" />
                  {{ s.materials }} 份材料
                </span>
              </div>
              <div class="cp-service-foot">
                <span class="cp-service-tag" :class="'cp-tag-' + s.tag">{{ s.tag }}</span>
                <button class="cp-service-btn" @click="handleStartService(s.name)">
                  在线办理
                  <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>
        </div>

        <!-- 无搜索结果占位 -->
        <div v-if="filteredServices.length === 0" class="cp-empty">
          <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
          <p>未找到相关服务事项，换个关键词试试</p>
        </div>
      </div>
    </section>

    <!-- ═══════════ 5. 我的办件（进度跟踪） ═══════════ -->
    <section id="affairs" class="cp-section">
      <div class="cp-main">
        <div class="cp-section-head">
          <div>
            <h2 class="cp-section-title">我的办件</h2>
            <p class="cp-section-sub">实时跟踪办事进度，办结情况一目了然</p>
          </div>
          <button class="cp-section-link" @click="handleLogin">
            查看全部办件
            <Icon icon="mdi:chevron-right" :width="16" aria-hidden="true" />
          </button>
        </div>

        <!-- 办件状态统计 -->
        <div class="cp-affair-stats">
          <template v-for="st in affairStats" :key="st.key">
            <div v-if="st" class="cp-affair-stat">
              <span class="cp-affair-stat-icon" :style="{ color: st.color, background: st.bg }">
                <Icon :icon="st.icon" :width="20" aria-hidden="true" />
              </span>
              <div class="cp-affair-stat-num">{{ st.count }}</div>
              <div class="cp-affair-stat-label">{{ st.label }}</div>
            </div>
          </template>
        </div>

        <!-- 办件列表 -->
        <div class="cp-affair-list">
          <template v-for="a in myAffairs" :key="a.no">
            <div
              v-if="a"
              class="cp-affair-item"
              role="button"
              tabindex="0"
              @click="handleViewAffair(a.title)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="cp-affair-info">
                <div class="cp-affair-title-row">
                  <span class="cp-affair-title">{{ a.title }}</span>
                  <span class="cp-affair-status" :class="'cp-status-' + a.status">
                    {{ a.status === 'processing' ? '办理中' : a.status === 'approved' ? '已受理' : '已办结' }}
                  </span>
                </div>
                <div class="cp-affair-meta">
                  <span>单号：{{ a.no }}</span>
                  <span>类型：{{ a.type }}</span>
                  <span>提交：{{ a.date }}</span>
                </div>
                <div class="cp-affair-progress">
                  <div class="cp-affair-progress-track">
                    <div
                      class="cp-affair-progress-bar"
                      :class="'cp-progress-' + a.status"
                      :style="{ width: a.progress + '%' }"
                    ></div>
                  </div>
                  <span class="cp-affair-progress-num">{{ a.progress }}%</span>
                </div>
              </div>
              <Icon icon="mdi:chevron-right" :width="20" class="cp-affair-arrow" aria-hidden="true" />
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- ═══════════ 6. 办事流程指引 ═══════════ -->
    <section id="process" class="cp-section cp-section-gray">
      <div class="cp-main">
        <div class="cp-section-head">
          <div>
            <h2 class="cp-section-title">办事流程指引</h2>
            <p class="cp-section-sub">标准四步，轻松完成在线办事</p>
          </div>
        </div>

        <div class="cp-process-flow">
          <template v-for="(step, idx) in steps" :key="step?.title || idx">
            <div v-if="step" class="cp-process-step">
              <span class="cp-process-icon">
                <Icon :icon="step.icon" :width="26" aria-hidden="true" />
              </span>
              <span class="cp-process-stepno">STEP {{ idx + 1 }}</span>
              <h4 class="cp-process-title">{{ step.title }}</h4>
              <p class="cp-process-desc">{{ step.desc }}</p>
            </div>
            <span v-if="idx < steps.length - 1" class="cp-process-arrow">
              <Icon icon="mdi:arrow-right" :width="22" aria-hidden="true" />
            </span>
          </template>
        </div>
      </div>
    </section>

    <!-- ═══════════ 7. 服务支持 ═══════════ -->
    <section id="support" class="cp-section">
      <div class="cp-main">
        <div class="cp-section-head">
          <div>
            <h2 class="cp-section-title">服务支持</h2>
            <p class="cp-section-sub">多种渠道随时为您提供服务</p>
          </div>
        </div>

        <div class="cp-support-grid">
          <template v-for="ch in supportChannels" :key="ch?.name || ''">
            <div v-if="ch" class="cp-support-card">
              <span class="cp-support-icon" :style="{ color: ch.color, background: ch.bg }">
                <Icon :icon="ch.icon" :width="24" aria-hidden="true" />
              </span>
              <div class="cp-support-info">
                <h4 class="cp-support-name">{{ ch.name }}</h4>
                <p class="cp-support-desc">{{ ch.desc }}</p>
              </div>
              <Icon icon="mdi:chevron-right" :width="18" class="cp-support-arrow" aria-hidden="true" />
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- ═══════════ 8. 页脚 ═══════════ -->
    <footer class="cp-footer">
      <div class="cp-footer-inner cp-main">
        <div class="cp-footer-brand">
          <span class="cp-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span>客户服务与合作平台</span>
        </div>
        <div class="cp-footer-links">
          <a href="javascript:void(0)">平台介绍</a>
          <a href="javascript:void(0)">服务条款</a>
          <a href="javascript:void(0)">隐私政策</a>
          <a href="javascript:void(0)">帮助中心</a>
          <a href="javascript:void(0)">联系我们</a>
        </div>
        <div class="cp-footer-copy">© {{ new Date().getFullYear() }} 客户服务与合作平台 · 服务热线 400-800-1234</div>
      </div>
    </footer>

    <!-- 返回顶部 -->
    <Transition name="cp-fade">
      <button v-if="showBackTop" class="cp-backtop" title="返回顶部" @click="backToTop">
        <Icon icon="mdi:arrow-up" :width="20" aria-hidden="true" />
      </button>
    </Transition>
  </div>
</template>

<style scoped>
/* ============================================================
 * 全局容器：撑满高度并内部滚动（参照 icon-generator 修复方案）
 * ============================================================ */
.customer-portal {
  /* 2026-11-08 chenweihua：本页统一的视觉令牌。卡片圆角与内容宽度都只认这两个变量，
     避免各处卡片圆角大小不一、各区块内容容器宽度对不齐。
     圆角取 12px 值：全局 --app-radius 依赖主题运行时注入，未注入时（实测为空值）
     var(--app-radius) 会解析失败退化成直角，这里用本页显式值兜底，保证始终有圆角。
     页头登录按钮、搜索框与其搜索按钮同属本页控件，也复用该令牌（见对应规则）。 */
  --cp-card-radius: 12px;
  --cp-content-width: 1240px;
  height: 100%;
  overflow-y: auto;
  font-family:
    'PingFang SC',
    'Microsoft YaHei',
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  color: #1f2937;
}
.customer-portal::-webkit-scrollbar {
  width: 6px;
}
.customer-portal::-webkit-scrollbar-thumb {
  background: #d7dbe4;
  border-radius: 4px;
}

/* 通用：内容最大宽度并居中 —— 页头、Hero、各 section、页脚共用同一宽度与左右内边距，
   保证所有区块左右边界严格对齐；width:100% 防止在 flex/grid 父级里被压缩 */
.cp-main,
.cp-header-inner,
.cp-footer-inner {
  width: 100%;
  max-width: var(--cp-content-width);
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

/* ============================================================
 * 1. 顶部导航（吸顶）
 * ============================================================ */
.cp-header {
  position: sticky;
  top: 0;
  z-index: 100;
  /* 2026-11-08 chenweihua：页头高度由 64px 收到 56px，仍比单个导航项（约 38px）高，
     上下各留约 9px 余量包住导航项；只压缩纵向留白，不改字号与吸顶逻辑 */
  height: 56px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid transparent;
  transition:
    box-shadow 0.25s,
    border-color 0.25s;
}
.cp-header.scrolled {
  border-bottom-color: #eef0f4;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}
.cp-header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 28px;
}

/* Logo */
.cp-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  flex-shrink: 0;
}
.cp-logo-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: linear-gradient(135deg, #4f7cff 0%, #2f5fe6 100%);
  box-shadow: 0 4px 10px rgba(79, 124, 255, 0.3);
}
.cp-logo-text {
  font-size: 17px;
  font-weight: 700;
  color: #111827;
  letter-spacing: 0.5px;
}

/* 锚点导航 */
.cp-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.cp-nav-item {
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 14px;
  color: #4b5563;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
  user-select: none;
}
.cp-nav-item:hover {
  color: #4f7cff;
  background: #eef4ff;
}
.cp-nav-item.active {
  color: #4f7cff;
  background: #eef4ff;
  font-weight: 600;
}

/* 右侧操作区 */
.cp-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.cp-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 200px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  background: #f9fafb;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-search:focus-within {
  border-color: #4f7cff;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 0 0 3px rgba(79, 124, 255, 0.12);
}
.cp-search-icon {
  color: #9ca3af;
  flex-shrink: 0;
}
.cp-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: #1f2937;
}
.cp-header-icon-btn {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #4b5563;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.cp-header-icon-btn:hover {
  background: #eef4ff;
  color: #4f7cff;
}
.cp-login-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: var(--cp-card-radius);
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #4f7cff 0%, #2f5fe6 100%);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 4px 12px rgba(79, 124, 255, 0.28);
}
.cp-login-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(79, 124, 255, 0.34);
}
.cp-user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.cp-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #eef4ff;
  color: #4f7cff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cp-user-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}

/* ============================================================
 * 2. 办事大厅 Hero
 * ============================================================ */
.cp-hero {
  background:
    radial-gradient(900px 420px at 85% -10%, rgba(79, 124, 255, 0.16), transparent 60%),
    radial-gradient(700px 380px at -10% 20%, rgba(139, 92, 246, 0.12), transparent 60%),
    linear-gradient(180deg, #f0f5ff 0%, #f5f6fa 100%);
  padding: 56px 0 64px;
}
.cp-hero-inner {
  display: flex;
  align-items: center;
  gap: 48px;
}
.cp-hero-left {
  flex: 1.2;
  min-width: 0;
}
.cp-hero-right {
  flex: 0.95;
  min-width: 0;
}

.cp-hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: #4f7cff;
  background: rgba(79, 124, 255, 0.1);
  border: 1px solid rgba(79, 124, 255, 0.22);
  margin-bottom: 16px;
}
.cp-hero-title {
  font-size: 34px;
  line-height: 1.3;
  font-weight: 800;
  color: #111827;
  margin: 0 0 12px;
}
.cp-hero-sub {
  font-size: 14px;
  line-height: 1.8;
  color: #6b7280;
  margin: 0 0 24px;
}

/* 大搜索框 */
.cp-hero-search {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 560px;
  height: 52px;
  padding: 0 8px 0 18px;
  border-radius: var(--cp-card-radius);
  background: rgb(var(--container-bg-color));
  border: 1px solid #e5e7eb;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-hero-search:focus-within {
  border-color: #4f7cff;
  box-shadow: 0 10px 30px rgba(79, 124, 255, 0.18);
}
.cp-hero-search-icon {
  color: #9ca3af;
  flex-shrink: 0;
}
.cp-hero-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font-size: 14px;
  color: #1f2937;
  background: transparent;
}
.cp-hero-search-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 18px;
  border: none;
  border-radius: var(--cp-card-radius);
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #4f7cff 0%, #2f5fe6 100%);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-hero-search-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(79, 124, 255, 0.35);
}

/* 快速入口 */
.cp-hero-quick {
  display: flex;
  gap: 12px;
  margin-top: 18px;
  flex-wrap: wrap;
}
.cp-quick-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  font-size: 13px;
  color: #4b5563;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.cp-quick-btn:hover {
  border-color: #4f7cff;
  color: #4f7cff;
  background: #eef4ff;
}

/* 大厅统计 */
.cp-hero-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-top: 28px;
}
.cp-hero-stat {
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-hero-stat:hover {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  transform: translateY(-2px);
}
.cp-hero-stat-icon {
  color: #4f7cff;
}
.cp-hero-stat-num {
  font-size: 24px;
  font-weight: 800;
  color: #111827;
  line-height: 1.2;
}
.cp-hero-stat-label {
  font-size: 12px;
  color: #9ca3af;
}

/* Hero 右侧卡片（整体收窄：左公告 / 右总览并排，日期卡置下） */
.cp-hero-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cp-hero-cards-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.cp-hero-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 20px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.07);
}
.cp-hero-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: #1f2937;
  margin-bottom: 12px;
}
.cp-hero-card-more {
  margin-left: auto;
  display: flex;
  align-items: center;
  color: #c3c8d2;
  cursor: pointer;
  transition: color 0.15s;
}
.cp-hero-card-more:hover {
  color: #4f7cff;
}

/* 办事能力总览：窄卡下压缩圆环与列表 */
.cp-hero-card-main {
  display: flex;
  flex-direction: column;
  padding: 16px;
  border-radius: var(--cp-card-radius);
}
.cp-hero-card-body {
  display: flex;
  align-items: center;
  gap: 14px;
}
.cp-hero-ring {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: conic-gradient(#4f7cff 0 72%, #eef0f4 72% 100%);
  position: relative;
}
.cp-hero-ring::after {
  content: '';
  position: absolute;
  inset: 8px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
}
.cp-hero-ring-num,
.cp-hero-ring-label {
  position: relative;
  z-index: 1;
}
.cp-hero-ring-num {
  font-size: 22px;
  font-weight: 800;
  color: #111827;
  line-height: 1.1;
}
.cp-hero-ring-label {
  font-size: 11px;
  color: #9ca3af;
}
.cp-hero-card-list {
  flex: 1;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cp-hero-card-list li {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: #4b5563;
  white-space: nowrap;
  overflow: hidden;
}
.cp-hero-card-list li svg {
  color: #4f7cff;
  flex-shrink: 0;
}
.cp-hero-card-list em {
  margin-left: auto;
  font-style: normal;
  font-weight: 700;
  color: #1f2937;
  background: #f3f4f6;
  border-radius: 6px;
  padding: 1px 7px;
  font-size: 11px;
  flex-shrink: 0;
}

/* 最新公告（Hero 内嵌紧凑版） */
.cp-hero-card-notice {
  padding: 16px;
}
.cp-notice-compact {
  display: flex;
  flex-direction: column;
}
.cp-notice-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 4px;
  border-bottom: 1px solid #f2f4f8;
  cursor: pointer;
  transition: background 0.15s;
}
.cp-notice-item:last-child {
  border-bottom: none;
}
.cp-notice-item:hover {
  background: #f6f8fd;
}
.cp-notice-type {
  font-size: 11px;
  font-weight: 600;
  color: #4f7cff;
  background: #eef4ff;
  border-radius: 6px;
  padding: 2px 8px;
  flex-shrink: 0;
}
.cp-notice-title {
  flex: 1;
  font-size: 12.5px;
  color: #1f2937;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-notice-date {
  font-size: 11px;
  color: #9ca3af;
  flex-shrink: 0;
}

/* 日期卡（置下） */
.cp-hero-card-side-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cp-hero-card-side-body div {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #4b5563;
}
.cp-hero-card-side-body div svg {
  color: #10b981;
}
.cp-hero-card-side-body b {
  color: #111827;
  font-size: 15px;
}

/* ============================================================
 * 通用区块
 * ============================================================ */
.cp-section {
  padding: 44px 0;
}
.cp-section-gray {
  background: rgb(var(--container-bg-color));
}
.cp-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.cp-section-title {
  font-size: 22px;
  font-weight: 800;
  color: #111827;
  margin: 0 0 6px;
}
.cp-section-sub {
  font-size: 13px;
  color: #9ca3af;
  margin: 0;
}
.cp-section-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #9ca3af;
  background: #f3f4f6;
  border-radius: 999px;
  padding: 5px 12px;
  flex-shrink: 0;
}
.cp-section-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: #4f7cff;
  cursor: pointer;
  font-weight: 600;
  flex-shrink: 0;
}
.cp-section-link:hover {
  text-decoration: underline;
}

/* ============================================================
 * 3. 服务事项分类
 * ============================================================ */
.cp-category-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.cp-category-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  text-align: left;
  transition:
    transform 0.22s,
    opacity 0.22s,
    background-color 0.22s,
    border-color 0.22s,
    color 0.22s,
    box-shadow 0.22s;
}
.cp-category-card:hover {
  border-color: #4f7cff;
  box-shadow: 0 12px 26px -8px rgba(79, 124, 255, 0.18);
  transform: translateY(-3px);
}
.cp-category-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.cp-category-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.cp-category-name {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
}
.cp-category-desc {
  font-size: 12px;
  color: #9ca3af;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-category-count {
  font-size: 11px;
  font-weight: 600;
  color: #6b7280;
  background: #f3f4f6;
  border-radius: 999px;
  padding: 3px 9px;
  flex-shrink: 0;
}
.cp-category-arrow {
  color: #d1d5db;
  flex-shrink: 0;
}

/* ============================================================
 * 4. 热门服务事项
 * ============================================================ */
.cp-service-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.cp-service-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 20px;
  display: flex;
  flex-direction: column;
  transition:
    transform 0.22s,
    opacity 0.22s,
    background-color 0.22s,
    border-color 0.22s,
    color 0.22s,
    box-shadow 0.22s;
}
.cp-service-card:hover {
  border-color: #4f7cff;
  box-shadow: 0 14px 30px -10px rgba(15, 23, 42, 0.14);
  transform: translateY(-4px);
}
.cp-service-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
}
.cp-service-icon {
  width: 48px;
  height: 48px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cp-service-hot {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: #ef4444;
  background: #fef2f2;
  border-radius: 999px;
  padding: 3px 9px;
}
.cp-service-name {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 6px;
}
.cp-service-desc {
  font-size: 12px;
  color: #9ca3af;
  line-height: 1.6;
  margin: 0 0 14px;
  flex: 1;
}
.cp-service-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f9fafb;
  margin-bottom: 14px;
}
.cp-service-meta span {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;
}
.cp-service-meta span svg {
  color: #9ca3af;
}
.cp-service-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.cp-service-tag {
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 8px;
}
.cp-tag-在线办理 {
  color: #4f7cff;
  background: #eef4ff;
}
.cp-tag-材料申报 {
  color: #f59e0b;
  background: #fffbeb;
}
.cp-tag-实时查询 {
  color: #10b981;
  background: #ecfdf5;
}
.cp-tag-在线学习 {
  color: #06b6d4;
  background: #ecfeff;
}
.cp-service-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: #4f7cff;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.cp-service-btn:hover {
  gap: 7px;
}

/* 空结果 */
.cp-empty {
  text-align: center;
  color: #9ca3af;
  padding: 48px 0;
  font-size: 14px;
}
.cp-empty svg {
  color: #d1d5db;
  margin-bottom: 8px;
}
.cp-empty p {
  margin: 0;
}

/* ============================================================
 * 5. 我的办件
 * ============================================================ */
.cp-affair-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}
.cp-affair-stat {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 16px 18px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-affair-stat:hover {
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  transform: translateY(-2px);
}
.cp-affair-stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.cp-affair-stat-num {
  font-size: 22px;
  font-weight: 800;
  color: #111827;
  line-height: 1.2;
}
.cp-affair-stat-label {
  font-size: 12px;
  color: #9ca3af;
}

.cp-affair-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cp-affair-item {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 18px 20px;
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.cp-affair-item:hover {
  border-color: #4f7cff;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.07);
}
.cp-affair-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cp-affair-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.cp-affair-title {
  font-size: 14px;
  font-weight: 700;
  color: #1f2937;
}
.cp-affair-status {
  font-size: 11px;
  font-weight: 600;
  border-radius: 999px;
  padding: 3px 10px;
  flex-shrink: 0;
}
.cp-status-processing {
  color: #f59e0b;
  background: #fffbeb;
}
.cp-status-approved {
  color: #06b6d4;
  background: #ecfeff;
}
.cp-status-finished {
  color: #10b981;
  background: #ecfdf5;
}
.cp-affair-meta {
  display: flex;
  gap: 18px;
  font-size: 12px;
  color: #9ca3af;
  flex-wrap: wrap;
}
.cp-affair-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 420px;
}
.cp-affair-progress-track {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: #f0f1f4;
  overflow: hidden;
}
.cp-affair-progress-bar {
  height: 100%;
  border-radius: 999px;
  transition: width 0.5s;
}
.cp-progress-processing {
  background: linear-gradient(90deg, #fbbf24, #f59e0b);
}
.cp-progress-approved {
  background: linear-gradient(90deg, #22d3ee, #06b6d4);
}
.cp-progress-finished {
  background: linear-gradient(90deg, #34d399, #10b981);
}
.cp-affair-progress-num {
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
  flex-shrink: 0;
}
.cp-affair-arrow {
  color: #d1d5db;
  flex-shrink: 0;
}

/* ============================================================
 * 6. 办事流程指引
 * ============================================================ */
.cp-process-flow {
  display: flex;
  align-items: stretch;
  gap: 16px;
  justify-content: space-between;
}
.cp-process-step {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 26px 20px;
  text-align: center;
  position: relative;
  transition:
    transform 0.22s,
    opacity 0.22s,
    background-color 0.22s,
    border-color 0.22s,
    color 0.22s,
    box-shadow 0.22s;
}
.cp-process-step:hover {
  border-color: #4f7cff;
  box-shadow: 0 12px 26px -8px rgba(79, 124, 255, 0.16);
  transform: translateY(-3px);
}
.cp-process-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: linear-gradient(135deg, #4f7cff 0%, #2f5fe6 100%);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(79, 124, 255, 0.3);
  margin-bottom: 14px;
}
.cp-process-stepno {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #4f7cff;
  display: block;
  margin-bottom: 6px;
}
.cp-process-title {
  font-size: 16px;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 8px;
}
.cp-process-desc {
  font-size: 12px;
  line-height: 1.7;
  color: #9ca3af;
  margin: 0;
}
.cp-process-arrow {
  display: flex;
  align-items: center;
  color: #cbd5e1;
  flex-shrink: 0;
}

/* ============================================================
 * 7. 服务支持
 * ============================================================ */
.cp-support-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.cp-support-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #eef0f4;
  border-radius: var(--cp-card-radius);
  padding: 18px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-support-card:hover {
  border-color: #4f7cff;
  box-shadow: 0 10px 24px -8px rgba(79, 124, 255, 0.16);
  transform: translateY(-3px);
}
.cp-support-icon {
  width: 48px;
  height: 48px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.cp-support-info {
  flex: 1;
  min-width: 0;
}
.cp-support-name {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 3px;
}
.cp-support-desc {
  font-size: 12px;
  color: #9ca3af;
  margin: 0;
}
.cp-support-arrow {
  color: #d1d5db;
  flex-shrink: 0;
}

/* ============================================================
 * 8. 页脚
 * ============================================================ */
.cp-footer {
  background: #111827;
  color: #9ca3af;
  padding: 36px 0 28px;
}
.cp-footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}
.cp-footer-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #e5e7eb;
}
.cp-footer-links {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
  justify-content: center;
}
.cp-footer-links a {
  color: #9ca3af;
  font-size: 13px;
  text-decoration: none;
  transition: color 0.15s;
}
.cp-footer-links a:hover {
  color: #fff;
}
.cp-footer-copy {
  font-size: 12px;
  color: #6b7280;
}

/* ============================================================
 * 返回顶部
 * ============================================================ */
.cp-backtop {
  position: fixed;
  right: 32px;
  bottom: 40px;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  color: #4f7cff;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.16);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.cp-backtop:hover {
  background: #4f7cff;
  color: #fff;
  transform: translateY(-2px);
}
.cp-fade-enter-active,
.cp-fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.cp-fade-enter-from,
.cp-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* ============================================================
 * 响应式适配（主流浏览器 + 常见分辨率）
 * ============================================================ */
@media (max-width: 1080px) {
  .cp-nav {
    display: none;
  }
  .cp-category-grid,
  .cp-service-grid,
  .cp-support-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .cp-affair-stats,
  .cp-hero-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .cp-hero-inner {
    flex-direction: column;
  }
  .cp-process-flow {
    flex-direction: column;
  }
  .cp-process-arrow {
    display: none;
  }
}
@media (max-width: 720px) {
  .cp-search {
    display: none;
  }
  .cp-category-grid,
  .cp-service-grid,
  .cp-support-grid,
  .cp-affair-stats,
  .cp-hero-stats {
    grid-template-columns: 1fr;
  }
  .cp-hero-cards-row {
    grid-template-columns: 1fr;
  }
  .cp-hero {
    padding: 32px 0 40px;
  }
  .cp-hero-title {
    font-size: 24px;
  }
  .cp-section {
    padding: 32px 0;
  }
}
</style>
