<script setup lang="ts">
/**
 * 客户 / 合作伙伴网上办事大厅（一网通办风格） - Customer & Partner Online Service Hall
 *
 * 定位：参照「政务一网通办」的交互范式，以「给客户或合作伙伴提供在线服务、在线办事」为唯一中心。
 *       去掉营销化元素，突出「我要办事、事项清单、办件进度查询、办事指南、咨询投诉」这条办事主线，
 *       让外部人员进入页面后能第一时间完成「找事项 → 在线办理 → 查进度 → 得结果」。
 *
 * 页面结构（自上而下）：
 *   1. 顶部导航（吸顶）：Logo + 平台名、锚点导航、搜索框、通知、登录
 *   2. 办事大厅横幅：欢迎语 + 「我要办事」大搜索 + 快捷入口 + 办理数据
 *      （右侧：通知公告卡片（原「热门事项」位置，已上移至此）+ 今日办理数据卡片）
 *   3. 办事服务（核心）：左侧业务分类导航 + 右侧事项清单表（序号/事项/时限/材料/办理方式/在线办理）
 *   4. 办事指南：标准办事流程
 *   5. 咨询与投诉：在线客服 / 服务热线 / 意见信箱 / 窗口服务
 *   6. 页脚
 *
 * 说明：办件进度查询已独立为 /affair-progress 单页（BlankLayout 全屏、免登录），
 *       本页仅保留快捷入口按钮跳转到该页。
 *
 * 技术栈：Vue3 Composition API + TypeScript + @iconify/vue（图标全部为已验证存在的 mdi 图标）
 *         CSS 布局为主，仅「通知公告」卡片的三栏 tab 使用 naive-ui NTabs（line 档），
 *         与 /wecom/workbench 等页面共用同一份 tab 观感片段，见文件末尾的 scoped src 引入。
 *
 * ⚠️ 数据说明：本页当前全部为「静态演示数据」，后续对接后台时替换下方数据数组
 *              （categories / services / steps / noticeList / contactChannels ...）
 *              并保留界面结构与交互即可。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import { NTab, NTabs } from 'naive-ui';
import { onTabChange, syncTabsBar } from '@/composables/use-line-tabs';

defineOptions({ name: 'ServiceHall' });

/** 路由实例：用于跳转到独立的「办件进度」页 */
const route = useRoute();
const router = useRouter();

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

/* ==========================================================================
 * 二、响应式状态
 * ========================================================================== */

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
const hallRef = ref<HTMLElement | null>(null);

/** 办事搜索关键词（Hero 大搜索框 + 顶部小搜索框共用） */
const searchText = ref('');

/** 当前选中的服务分类 key（'all' 表示全部；默认选中热门） */
const activeCategory = ref('all');

/** 通知公告卡片当前激活的 tab（todo=待办消息 / notice=通知公告 / important=重要信息） */
const activeNoticeTab = ref<'todo' | 'notice' | 'important'>('todo');
/** NTabs 的 update:value 回调：把框架的 string|number 收窄回上面的字面量联合类型 */
const onNoticeTabChange = onTabChange(activeNoticeTab);

/* ==========================================================================
 * 三、静态演示数据（后续对接后台时替换）
 * ========================================================================== */

/** 顶部导航项（锚点跳转到对应区块） */
const navItems = [
  { key: 'home', label: '首页' },
  { key: 'service', label: '办事服务' },
  { key: 'guide', label: '办事指南' },
  { key: 'notice', label: '通知公告' },
  { key: 'contact', label: '咨询投诉' }
] as const;

/** 左侧业务分类导航（政务一网通办常按业务域/对象划分） */
const categories = [
  { key: 'all', name: '全部事项', icon: 'mdi:apps', desc: '' },
  {
    key: 'contract',
    name: '合同服务',
    desc: '签订 / 变更 / 续约',
    icon: 'mdi:file-sign',
    color: '#2563eb',
    bg: '#eff6ff'
  },
  {
    key: 'settlement',
    name: '对账结算',
    desc: '账单核对 / 结算',
    icon: 'mdi:calculator-variant-outline',
    color: '#059669',
    bg: '#ecfdf5'
  },
  {
    key: 'order',
    name: '订单物流',
    desc: '下单 / 物流跟踪',
    icon: 'mdi:truck-outline',
    color: '#d97706',
    bg: '#fffbeb'
  },
  {
    key: 'after',
    name: '售后服务',
    desc: '退换货 / 维修',
    icon: 'mdi:tools',
    color: '#dc2626',
    bg: '#fef2f2'
  },
  {
    key: 'qualify',
    name: '资质认证',
    desc: '申请 / 年审 / 备案',
    icon: 'mdi:certificate-outline',
    color: '#7c3aed',
    bg: '#f5f3ff'
  },
  {
    key: 'training',
    name: '培训认证',
    desc: '在线培训 / 考试',
    icon: 'mdi:school-outline',
    color: '#0891b2',
    bg: '#ecfeff'
  },
  {
    key: 'invoice',
    name: '费用发票',
    desc: '费用申报 / 开票',
    icon: 'mdi:receipt-text-outline',
    color: '#db2777',
    bg: '#fdf2f8'
  },
  {
    key: 'data',
    name: '数据服务',
    desc: '查询 / 报表下载',
    icon: 'mdi:chart-box-outline',
    color: '#475569',
    bg: '#f1f5f9'
  }
];

/**
 * 办事事项清单（政务一网通办风格的核心数据）
 * type: 办理方式 online=在线办理 material=材料申报 window=窗口/线下对接 query=自助查询
 */
const services = [
  {
    no: '01',
    name: '合同签订申请',
    desc: '在线发起商务合同签订流程，全程电子化',
    category: 'contract',
    type: 'online',
    time: '3 个工作日',
    materials: 4,
    hot: true
  },
  {
    no: '02',
    name: '月度对账确认',
    desc: '核对本月往来账单并在线确认，自动生成对账单',
    category: 'settlement',
    type: 'online',
    time: '1 个工作日',
    materials: 2,
    hot: true
  },
  {
    no: '03',
    name: '发货物流查询',
    desc: '查看订单发货状态与物流轨迹',
    category: 'order',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: true
  },
  {
    no: '04',
    name: '售后维修申请',
    desc: '提交售后维修 / 退换货申请并跟踪处理',
    category: 'after',
    type: 'online',
    time: '2 个工作日',
    materials: 3,
    hot: true
  },
  {
    no: '05',
    name: '合作资质年审',
    desc: '提交合作资质年度审核材料，在线预审',
    category: 'qualify',
    type: 'material',
    time: '5 个工作日',
    materials: 6,
    hot: false
  },
  {
    no: '06',
    name: '供应商在线培训',
    desc: '参加产品质量与合规培训，在线考试认证',
    category: 'training',
    type: 'online',
    time: '3 学时',
    materials: 0,
    hot: false
  },
  {
    no: '07',
    name: '费用发票申请',
    desc: '在线申请费用报销与发票开具',
    category: 'invoice',
    type: 'online',
    time: '2 个工作日',
    materials: 2,
    hot: false
  },
  {
    no: '08',
    name: '往来数据报表',
    desc: '查询并下载往来业务统计报表',
    category: 'data',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: false
  },
  {
    no: '09',
    name: '合同变更申请',
    desc: '在线提交合同变更事项与证明材料',
    category: 'contract',
    type: 'online',
    time: '3 个工作日',
    materials: 3,
    hot: false
  },
  {
    no: '10',
    name: '结算付款进度查询',
    desc: '跟踪对账结算后的付款节点状态',
    category: 'settlement',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: false
  },
  {
    no: '11',
    name: '订单退货申请',
    desc: '提交订单退货 / 换货申请',
    category: 'after',
    type: 'online',
    time: '2 个工作日',
    materials: 2,
    hot: false
  },
  {
    no: '12',
    name: '资质备案登记',
    desc: '新资质信息备案登记',
    category: 'qualify',
    type: 'material',
    time: '3 个工作日',
    materials: 4,
    hot: false
  }
];

/** 办事指南：标准四步流程 */
const steps = [
  {
    icon: 'mdi:account-check-outline',
    title: '登录认证',
    desc: '使用企业账号或手机号登录，完成身份认证'
  },
  {
    icon: 'mdi:clipboard-text-search-outline',
    title: '选择事项',
    desc: '在办事服务中查找并选择需要办理的业务'
  },
  {
    icon: 'mdi:file-send-outline',
    title: '填写提交',
    desc: '在线填写表单并上传材料，一键提交'
  },
  {
    icon: 'mdi:chart-timeline-variant',
    title: '在线跟踪',
    desc: '在「办件进度」中实时跟踪办理结果'
  }
];

/** 通知公告 */
const noticeList = [
  { type: '通知', text: '关于 2026 年 9 月起供应商对账周期调整的通知', date: '2026-08-14' },
  { type: '更新', text: '「合同签订申请」事项材料清单优化升级', date: '2026-08-12' },
  { type: '通知', text: '平台将于 2026-08-20 23:00-24:00 进行系统升级维护', date: '2026-08-11' },
  { type: '公告', text: '关于规范合作方数据查询权限使用的公告', date: '2026-08-08' },
  { type: '更新', text: '新增「往来数据报表」自助下载服务', date: '2026-08-05' }
];

/**
 * 通知公告卡片顶部 tab 定义（待办消息 / 通知公告 / 重要信息）
 * count：各 tab 的未读/条目数量，以标签右侧的红色胶囊角标展示（数量为 0 时不显示）
 */
const noticeTabs = [
  { key: 'todo', label: '待办消息', count: 4, icon: 'mdi:bell-badge-outline' },
  { key: 'notice', label: '通知公告', count: 5, icon: 'mdi:bullhorn-outline' },
  { key: 'important', label: '重要信息', count: 4, icon: 'mdi:star-outline' }
] as const;

/** 待办消息（tab 一：待我处理的事项） */
const todoList = [
  { type: '待办', text: '合同 HT2026-088 待您在线确认签署', date: '2026-08-16' },
  { type: '待办', text: '8 月对账单已生成，请核对确认', date: '2026-08-15' },
  { type: '待办', text: '合作资质年审材料请补充提交', date: '2026-08-14' },
  { type: '待办', text: '售后维修工单 #A210 处理反馈待查看', date: '2026-08-13' }
];

/** 重要信息（tab 三：高优先级通知） */
const importantList = [
  { type: '重要', text: '对账周期调整：9 月起改半月对账', date: '2026-08-14' },
  { type: '重要', text: '平台 08-20 23:00-24:00 维护升级', date: '2026-08-11' },
  { type: '重要', text: '服务热线更新为 400-800-1234', date: '2026-08-09' },
  { type: '重要', text: '数据查询权限规范已更新', date: '2026-08-06' }
];

/**
 * 轮播图数据（与通知公告整合为同一卡片，位于卡片上方）
 * bg: 纯 CSS 渐变背景（无需外部图片，保证加载快、高清）；后续可替换为真实图片 URL
 */
const carouselSlides = [
  {
    tag: '办事',
    title: '网上办事大厅全新升级',
    sub: '合同、对账、订单、售后等事项一站式在线办理',
    bg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 70%, #1e40af 100%)'
  },
  {
    tag: '服务',
    title: '供应商对账周期调整',
    sub: '2026 年 9 月起对账周期由月改半月，请提前关注',
    bg: 'linear-gradient(135deg, #059669 0%, #047857 70%, #065f46 100%)'
  },
  {
    tag: '公告',
    title: '系统升级维护通知',
    sub: '平台将于 08-20 23:00-24:00 升级维护，影响短暂',
    bg: 'linear-gradient(135deg, #d97706 0%, #b45309 70%, #92400e 100%)'
  }
];

/** 当前轮播索引 */
const carouselIndex = ref(0);

/** 轮播自动播放定时器句柄 */
let carouselTimer: ReturnType<typeof setInterval> | null = null;

/** 轮播自动播放间隔（毫秒） */
const CAROUSEL_INTERVAL = 4000;

/** 轮播切换：go(i) 跳转到第 i 张（支持首尾循环） */
function carouselGo(i: number) {
  const len = carouselSlides.length;
  carouselIndex.value = ((i % len) + len) % len;
}

/** 轮播上一张 */
function carouselPrev() {
  carouselGo(carouselIndex.value - 1);
}

/** 轮播下一张 */
function carouselNext() {
  carouselGo(carouselIndex.value + 1);
}

/** 启动/重置自动播放（进入卡片或切换后调用） */
function startCarousel() {
  stopCarousel();
  carouselTimer = setInterval(() => carouselNext(), CAROUSEL_INTERVAL);
}

/** 停止自动播放（鼠标移入卡片时暂停） */
function stopCarousel() {
  if (carouselTimer) {
    clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

/** 咨询与投诉通道 */
const contactChannels = [
  {
    icon: 'mdi:headset',
    name: '在线客服',
    desc: '工作日 8:30-18:00 实时沟通',
    value: '点击进入',
    color: '#2563eb',
    bg: '#eff6ff'
  },
  {
    icon: 'mdi:phone-outline',
    name: '服务热线',
    desc: '电话咨询 / 投诉建议',
    value: '400-800-1234',
    color: '#059669',
    bg: '#ecfdf5'
  },
  {
    icon: 'mdi:email-outline',
    name: '意见信箱',
    desc: '书面反馈问题与建议',
    value: 'service@example.com',
    color: '#d97706',
    bg: '#fffbeb'
  },
  {
    icon: 'mdi:storefront-outline',
    name: '窗口服务',
    desc: '线下办事窗口预约',
    value: '在线预约',
    color: '#7c3aed',
    bg: '#f5f3ff'
  }
];

/* ==========================================================================
 * 四、计算属性
 * ========================================================================== */

/** 当前分类名称（用于事项列表标题展示） */
const activeCategoryName = computed(() => categories.find(c => c.key === activeCategory.value)?.name || '全部事项');

/** 服务事项过滤：按分类 + 关键词（名称/描述任一命中） */
const filteredServices = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  return services.filter(s => {
    const matchCat = activeCategory.value === 'all' || s.category === activeCategory.value;
    if (!matchCat) return false;
    if (!kw) return true;
    return s.name.toLowerCase().includes(kw) || s.desc.toLowerCase().includes(kw);
  });
});

/** 通知公告卡片当前 tab 对应的消息列表（待办消息 / 通知公告 / 重要信息） */
const activeNoticeList = computed(() => {
  if (activeNoticeTab.value === 'todo') return todoList;
  if (activeNoticeTab.value === 'important') return importantList;
  return noticeList;
});

/** 办理大厅数据（Hero 横幅展示） */
const hallStats = [
  { label: '服务事项', value: 62, icon: 'mdi:apps' },
  { label: '今日办结', value: 128, icon: 'mdi:check-decagram-outline' },
  { label: '平均办理时长', value: '1.8天', icon: 'mdi:clock-outline' },
  { label: '服务满意度', value: '98.6%', icon: 'mdi:thumb-up-outline' }
];

/** 办理方式标签文案映射 */
const typeLabelMap: Record<string, string> = {
  online: '在线办理',
  material: '材料申报',
  query: '自助查询',
  window: '窗口办理'
};

/* ==========================================================================
 * 五、交互逻辑
 * ========================================================================== */

/** 滚动监听：控制吸顶高亮 / 返回顶部 / 导航高亮 */
function handleScroll() {
  const el = hallRef.value;
  if (!el) return;
  const y = el.scrollTop;
  headerScrolled.value = y > 8;
  showBackTop.value = y > 600;

  // 计算当前激活区块：遍历各锚点区块，找到最后一个顶部位移 < 视口 1/3 的区块
  // 注：通知公告已上移至 Hero 右侧卡片（页面顶部），不再参与滚动高亮
  const keys = ['home', 'service', 'guide', 'contact'];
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
  const el = hallRef.value;
  if (!el) return;
  const target = document.getElementById(id);
  if (!target) return;
  // 顶部导航约 64px 高，减去避免被吸顶遮挡
  const top = target.getBoundingClientRect().top + el.scrollTop - 72;
  el.scrollTo({ top, behavior: 'smooth' });
}

/** 返回顶部（在滚动容器内平滑回顶） */
function backToTop() {
  hallRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
}

/** 选择服务分类（点击左侧分类后，跳转到事项列表区） */
function selectCategory(key: string) {
  activeCategory.value = key;
  scrollToSection('service');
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

/** Hero「我要办事」：带关键词跳转到事项列表区 */
function handleGoDo() {
  scrollToSection('service');
}

/** 跳转到独立的「办件进度」页（受理编号查询 + 办件状态统计 + 我的办件列表） */
function goAffairProgress() {
  // 20260816-双模式路由：/affair-progress 从菜单带 _nav=1 打开时，页面内跳转需透传 _nav
  // 保持完整框架 + 多页签标签栏；直接访问（无 _nav）则保持全屏
  router.push(route.query._nav ? { path: '/affair-progress', query: { _nav: '1' } } : '/affair-progress');
}

onMounted(() => {
  // 滚动事件绑定在内部滚动容器上（而非 window）
  hallRef.value?.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
  // 启动轮播自动播放
  startCarousel();
});

onUnmounted(() => {
  hallRef.value?.removeEventListener('scroll', handleScroll);
  // 清理轮播定时器，避免内存泄漏
  stopCarousel();
});
</script>

<template>
  <!-- 页面根容器：撑满高度并内部滚动（BlankLayout 已把本页加入无内边距白名单，全屏铺满） -->
  <!-- ref="hallRef"：本页滚动发生在该容器内部而非 window，滚动相关逻辑都基于它计算 -->
  <div ref="hallRef" class="service-hall">
    <!-- ═══════════ 1. 顶部导航（吸顶） ═══════════ -->
    <header class="sh-header" :class="{ scrolled: headerScrolled }">
      <div class="sh-header-inner">
        <!-- Logo + 平台名 -->
        <div
          class="sh-logo"
          role="button"
          tabindex="0"
          @click="scrollToSection('home')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="sh-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span class="sh-logo-text">客户网上办事大厅</span>
          <span class="sh-logo-tag">一网通办</span>
        </div>

        <!-- 锚点导航 -->
        <nav class="sh-nav">
          <a
            v-for="item in navItems"
            :key="item.key"
            class="sh-nav-item"
            :class="{ active: activeSection === item.key }"
            @click.prevent="scrollToSection(item.key)"
          >
            {{ item.label }}
          </a>
        </nav>

        <!-- 右侧：搜索 / 通知 / 用户 -->
        <div class="sh-header-actions">
          <div class="sh-search">
            <Icon icon="mdi:magnify" :width="16" class="sh-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="sh-search-input"
              placeholder="搜索事项 / 业务..."
              @keyup.enter="handleGoDo"
            />
          </div>
          <button class="sh-header-icon-btn" title="通知" @click="scrollToSection('notice')">
            <Icon icon="mdi:bell-outline" :width="20" aria-hidden="true" />
          </button>
          <button v-if="!isLogin" class="sh-login-btn" @click="handleLogin">
            <Icon icon="mdi:login" :width="16" aria-hidden="true" />
            登录 / 注册
          </button>
          <div v-else class="sh-user">
            <span class="sh-avatar"><Icon icon="mdi:account" :width="18" aria-hidden="true" /></span>
            <span class="sh-user-name">{{ userName }}</span>
          </div>
        </div>
      </div>
    </header>

    <!-- ═══════════ 2. 办事大厅横幅（政务风，办事为核心） ═══════════ -->
    <section id="home" class="sh-hero">
      <div class="sh-hero-inner sh-main">
        <div class="sh-hero-left">
          <span class="sh-hero-badge">
            <Icon icon="mdi:star-four-points-outline" :width="14" aria-hidden="true" />
            网上办事大厅 · 一网通办
          </span>
          <h1 class="sh-hero-title">{{ greeting }}，欢迎登录客户网上办事大厅</h1>
          <p class="sh-hero-sub">
            面向客户、供应商、合作伙伴、渠道商及上下游办事员，提供合同、对账、订单、售后、资质等事项
            <br />
            一站式在线办理 —— 让数据多跑路，让大家少跑腿。
          </p>

          <!-- 我要办事大搜索 -->
          <div class="sh-hero-search">
            <Icon icon="mdi:magnify" :width="20" class="sh-hero-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="sh-hero-search-input"
              placeholder="输入事项名称，如：合同签订、对账确认、售后维修..."
              @keyup.enter="handleGoDo"
            />
            <button class="sh-hero-search-btn" @click="handleGoDo">
              <Icon icon="mdi:arrow-right" :width="16" aria-hidden="true" />
              我要办事
            </button>
          </div>

          <!-- 快捷入口 -->
          <div class="sh-hero-quick">
            <button class="sh-quick-btn" @click="goAffairProgress">
              <Icon icon="mdi:progress-clock" :width="16" aria-hidden="true" />
              办件进度查询
            </button>
            <button class="sh-quick-btn" @click="scrollToSection('guide')">
              <Icon icon="mdi:clipboard-text-search-outline" :width="16" aria-hidden="true" />
              办事指南
            </button>
            <button class="sh-quick-btn" @click="scrollToSection('contact')">
              <Icon icon="mdi:headset" :width="16" aria-hidden="true" />
              咨询与投诉
            </button>
          </div>

          <!-- 办理数据 -->
          <div class="sh-hero-stats">
            <div v-for="s in hallStats" :key="s.label" class="sh-hero-stat">
              <!-- 图标与数值同一行 -->
              <div class="sh-hero-stat-top">
                <Icon :icon="s.icon" :width="28" class="sh-hero-stat-icon" aria-hidden="true" />
                <div class="sh-hero-stat-num">{{ s.value }}</div>
              </div>
              <!-- 标签：单独一行，与图标左对齐（开始位置一致） -->
              <div class="sh-hero-stat-label">{{ s.label }}</div>
            </div>
          </div>
        </div>

        <!-- 右侧：轮播图 + 通知公告 整合为同一张卡片（占满 Hero 右侧整列高度） -->
        <div class="sh-hero-right">
          <div
            id="notice"
            class="sh-hero-card sh-hero-combo-card"
            @mouseenter="stopCarousel"
            @mouseleave="startCarousel"
          >
            <!-- 轮播图（无标题，不与标题占空间） -->
            <div class="sh-carousel">
              <div class="sh-carousel-viewport">
                <div class="sh-carousel-track" :style="{ transform: `translateX(-${carouselIndex * 100}%)` }">
                  <div
                    v-for="(slide, i) in carouselSlides"
                    :key="i"
                    class="sh-carousel-slide"
                    :style="{ background: slide.bg }"
                    role="button"
                    tabindex="0"
                    @click="window.$message?.info?.(`演示环境：「${slide.title}」详情待接入`)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <div class="sh-carousel-slide-text">
                      <span class="sh-carousel-slide-tag">{{ slide.tag }}</span>
                      <h4 class="sh-carousel-slide-title">{{ slide.title }}</h4>
                      <p class="sh-carousel-slide-sub">{{ slide.sub }}</p>
                    </div>
                  </div>
                </div>
                <button class="sh-carousel-arrow sh-carousel-prev" title="上一张" @click.stop="carouselPrev">
                  <Icon icon="mdi:chevron-left" :width="18" aria-hidden="true" />
                </button>
                <button class="sh-carousel-arrow sh-carousel-next" title="下一张" @click.stop="carouselNext">
                  <Icon icon="mdi:chevron-right" :width="18" aria-hidden="true" />
                </button>
                <!-- 指示点：覆盖在轮播图 slide 底部中央（随轮播图整体显示，不再位于其下方） -->
                <div class="sh-carousel-dots">
                  <span
                    v-for="(s, i) in carouselSlides"
                    :key="i"
                    class="sh-carousel-dot"
                    :class="{ active: i === carouselIndex }"
                    role="button"
                    tabindex="0"
                    @click="carouselGo(i)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  ></span>
                </div>
              </div>
            </div>

            <!--
              通知公告卡片顶部：三栏 tab（待办消息 / 通知公告 / 重要信息）
              20261029-chenweihua：原来是自研按钮组（.sh-hero-tab + 硬编码 #2563eb），
              改用 naive-ui NTabs（type="line" size="small"），与 /wecom/workbench 五组 tab
              共用同一份观感；计数由行文式「文字( 数字 )」改为行内红色胶囊角标 .wecom-tab-badge。
              标签结构统一为「图标 + 文字 + 角标」，见 composables/use-line-tabs 与 styles/css/wecom-tabs.css。
            -->
            <NTabs
              :ref="syncTabsBar"
              :value="activeNoticeTab"
              type="line"
              size="small"
              class="sh-hero-tabs wecom-tabs"
              @update:value="onNoticeTabChange"
            >
              <NTab v-for="t in noticeTabs" :key="t.key" :name="t.key">
                <span class="wecom-tab-label">
                  <Icon :icon="t.icon" :width="15" aria-hidden="true" />
                  <span>{{ t.label }}</span>
                  <span v-if="t.count > 0" class="wecom-tab-badge">{{ t.count }}</span>
                </span>
              </NTab>
            </NTabs>
            <div class="sh-hero-notice-list">
              <div
                v-for="n in activeNoticeList"
                :key="n.text"
                class="sh-notice-item"
                role="button"
                tabindex="0"
                @click="window.$message?.info?.('演示环境：消息详情待接入')"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <span class="sh-notice-type">{{ n.type }}</span>
                <span class="sh-notice-title">{{ n.text }}</span>
                <span class="sh-notice-date">{{ n.date }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════ 3. 办事服务（核心：左侧分类 + 右侧事项清单） ═══════════ -->
    <section id="service" class="sh-section sh-section-inset">
      <div class="sh-main sh-main-card">
        <div class="sh-section-head">
          <div>
            <h2 class="sh-section-title">办事服务</h2>
            <p class="sh-section-sub">按业务分类查找事项，点击「在线办理」即刻发起</p>
          </div>
          <span class="sh-section-tip">
            <Icon icon="mdi:information-outline" :width="14" aria-hidden="true" />
            当前显示 {{ filteredServices.length }} 项
          </span>
        </div>

        <div class="sh-service-wrap">
          <!-- 左侧：业务分类导航 -->
          <aside class="sh-service-side">
            <button
              v-for="c in categories"
              :key="c.key"
              class="sh-cat-item"
              :class="{ active: activeCategory === c.key }"
              @click="selectCategory(c.key)"
            >
              <span
                class="sh-cat-icon"
                :style="
                  activeCategory === c.key
                    ? { color: '#fff', background: '#2563eb' }
                    : c.color
                      ? { color: c.color, background: c.bg }
                      : { color: '#2563eb', background: '#eff6ff' }
                "
              >
                <Icon :icon="c.icon" :width="18" aria-hidden="true" />
              </span>
              <span class="sh-cat-info">
                <span class="sh-cat-name">{{ c.name }}</span>
                <span v-if="c.desc" class="sh-cat-desc">{{ c.desc }}</span>
              </span>
            </button>
          </aside>

          <!-- 右侧：事项清单（政务表格式） -->
          <div class="sh-service-list">
            <!-- 列表标题行 -->
            <div class="sh-list-head">
              <span class="sh-list-col-no">序号</span>
              <span class="sh-list-col-name">事项名称</span>
              <span class="sh-list-col-time">办理时限</span>
              <span class="sh-list-col-material">所需材料</span>
              <span class="sh-list-col-type">办理方式</span>
              <span class="sh-list-col-op">操作</span>
            </div>

            <div v-for="s in filteredServices" :key="s.no" class="sh-list-row">
              <span class="sh-list-col-no sh-row-no">{{ s.no }}</span>
              <span class="sh-list-col-name sh-row-name">
                <b>{{ s.name }}</b>
                <i>{{ s.desc }}</i>
              </span>
              <span class="sh-list-col-time sh-row-time">{{ s.time }}</span>
              <span class="sh-list-col-material sh-row-material">{{ s.materials }} 份</span>
              <span class="sh-list-col-type">
                <span class="sh-type-badge" :class="'sh-type-' + s.type">{{ typeLabelMap[s.type] }}</span>
              </span>
              <span class="sh-list-col-op">
                <button class="sh-go-btn" @click="handleStartService(s.name)">
                  在线办理
                  <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                </button>
              </span>
            </div>

            <!-- 无结果占位 -->
            <div v-if="filteredServices.length === 0" class="sh-empty">
              <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
              <p>未找到相关服务事项，换个关键词或分类试试</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════ 5. 办事指南 ═══════════ -->
    <section id="guide" class="sh-section sh-section-inset">
      <div class="sh-main sh-main-card">
        <div class="sh-section-head">
          <div>
            <h2 class="sh-section-title">办事指南</h2>
            <p class="sh-section-sub">标准四步，轻松完成在线办事</p>
          </div>
        </div>

        <div class="sh-process-flow">
          <template v-for="(step, idx) in steps" :key="step.title">
            <div class="sh-process-step">
              <span class="sh-process-icon">
                <Icon :icon="step.icon" :width="26" aria-hidden="true" />
              </span>
              <span class="sh-process-stepno">STEP {{ idx + 1 }}</span>
              <h4 class="sh-process-title">{{ step.title }}</h4>
              <p class="sh-process-desc">{{ step.desc }}</p>
            </div>
            <span v-if="idx < steps.length - 1" class="sh-process-arrow">
              <Icon icon="mdi:arrow-right" :width="22" aria-hidden="true" />
            </span>
          </template>
        </div>
      </div>
    </section>

    <!-- ═══════════ 6. 咨询与投诉 ═══════════ -->
    <section id="contact" class="sh-section sh-section-inset">
      <div class="sh-main sh-main-card">
        <div class="sh-section-head">
          <div>
            <h2 class="sh-section-title">咨询与投诉</h2>
            <p class="sh-section-sub">多种渠道随时为您答疑、受理投诉建议</p>
          </div>
        </div>

        <div class="sh-contact-grid">
          <div
            v-for="ch in contactChannels"
            :key="ch.name"
            class="sh-contact-card"
            role="button"
            tabindex="0"
            @click="handleLogin"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="sh-contact-icon" :style="{ color: ch.color, background: ch.bg }">
              <Icon :icon="ch.icon" :width="24" aria-hidden="true" />
            </span>
            <div class="sh-contact-info">
              <h4 class="sh-contact-name">{{ ch.name }}</h4>
              <p class="sh-contact-desc">{{ ch.desc }}</p>
              <span class="sh-contact-value" :style="{ color: ch.color }">{{ ch.value }}</span>
            </div>
            <Icon icon="mdi:chevron-right" :width="18" class="sh-contact-arrow" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════ 7. 页脚 ═══════════ -->
    <footer class="sh-footer">
      <div class="sh-footer-inner sh-main">
        <div class="sh-footer-brand">
          <span class="sh-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span>客户网上办事大厅</span>
        </div>
        <div class="sh-footer-links">
          <a href="javascript:void(0)">平台介绍</a>
          <a href="javascript:void(0)">服务条款</a>
          <a href="javascript:void(0)">隐私政策</a>
          <a href="javascript:void(0)">帮助中心</a>
          <a href="javascript:void(0)">联系我们</a>
        </div>
        <div class="sh-footer-copy">© {{ new Date().getFullYear() }} 客户网上办事大厅 · 服务热线 400-800-1234</div>
      </div>
    </footer>

    <!-- 返回顶部 -->
    <Transition name="sh-fade">
      <button v-if="showBackTop" class="sh-backtop" title="返回顶部" @click="backToTop">
        <Icon icon="mdi:arrow-up" :width="20" aria-hidden="true" />
      </button>
    </Transition>
  </div>
</template>

<style scoped>
/* ============================================================
 * 全局容器：撑满高度并内部滚动（参照 customer-portal 修复方案）
 * ============================================================ */
.service-hall {
  height: 100%;
  overflow-y: auto;
  font-family:
    'PingFang SC',
    'Microsoft YaHei',
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  color: var(--text-1);
}
.service-hall::-webkit-scrollbar {
  width: 6px;
}
.service-hall::-webkit-scrollbar-thumb {
  background: #d7dbe4;
  border-radius: 4px;
}

/* 通用：内容最大宽度并居中 */
.sh-main,
.sh-header-inner,
.sh-footer-inner {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

/* ============================================================
 * 1. 顶部导航（吸顶，政务蓝主题）
 * ============================================================ */
.sh-header {
  position: sticky;
  top: 0;
  z-index: 100;
  height: 64px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid transparent;
  transition:
    box-shadow 0.25s,
    border-color 0.25s;
}
.sh-header.scrolled {
  border-bottom-color: var(--line-color);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}
.sh-header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 28px;
}

/* Logo */
.sh-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  flex-shrink: 0;
}
.sh-logo-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.3);
}
.sh-logo-text {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-1);
  letter-spacing: 0.5px;
}
.sh-logo-tag {
  font-size: 11px;
  font-weight: 600;
  color: #dc2626;
  background: var(--danger-soft);
  border: 1px solid #fecaca;
  border-radius: 6px;
  padding: 2px 7px;
  flex-shrink: 0;
}

/* 锚点导航 */
.sh-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.sh-nav-item {
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-2);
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
.sh-nav-item:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}
.sh-nav-item.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
  font-weight: 600;
}

/* 右侧操作区 */
.sh-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.sh-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 200px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: var(--fill-2);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.sh-search:focus-within {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--container-bg-color));
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}
.sh-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}
.sh-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-1);
}
.sh-header-icon-btn {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-2);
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
.sh-header-icon-btn:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}
.sh-login-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);
}
.sh-login-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.34);
}
.sh-user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.sh-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  display: flex;
  align-items: center;
  justify-content: center;
}
.sh-user-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

/* ============================================================
 * 2. 办事大厅横幅（政务风，蓝色渐变）
 * ============================================================ */
.sh-hero {
  background:
    radial-gradient(900px 420px at 85% -10%, rgba(37, 99, 235, 0.18), transparent 60%),
    radial-gradient(700px 380px at -10% 20%, rgba(220, 38, 38, 0.06), transparent 60%),
    linear-gradient(180deg, #eff6ff 0%, #f5f6fa 100%);
  padding: 48px 0 40px;
}
.sh-hero-inner {
  display: flex;
  /* align-items: stretch：让左侧与右侧整列等高，右侧卡片占满 Hero 高度 */
  align-items: stretch;
  gap: 48px;
}
.sh-hero-left {
  flex: 1.15;
  min-width: 0;
}
.sh-hero-right {
  flex: 1;
  min-width: 0;
  display: flex;
}

.sh-hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  background: rgba(37, 99, 235, 0.1);
  border: 1px solid rgba(37, 99, 235, 0.22);
  margin-bottom: 16px;
}
.sh-hero-title {
  font-size: 34px;
  line-height: 1.3;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 12px;
}
.sh-hero-sub {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-2);
  margin: 0 0 24px;
}

/* 大搜索框 */
.sh-hero-search {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 560px;
  height: 52px;
  padding: 0 8px 0 18px;
  border-radius: 14px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.sh-hero-search:focus-within {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 10px 30px rgba(37, 99, 235, 0.18);
}
.sh-hero-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}
.sh-hero-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font-size: 14px;
  color: var(--text-1);
  background: transparent;
}
.sh-hero-search-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 18px;
  border: none;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 6px 16px rgba(220, 38, 38, 0.3);
}
.sh-hero-search-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(220, 38, 38, 0.36);
}

/* 快捷入口 */
.sh-hero-quick {
  display: flex;
  gap: 12px;
  margin-top: 18px;
  flex-wrap: wrap;
}
.sh-quick-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  font-size: 13px;
  color: var(--text-2);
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
.sh-quick-btn:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

/* 大厅数据 */
.sh-hero-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-top: 28px;
}
.sh-hero-stat {
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid var(--line-color);
  border-radius: 14px;
  padding: 14px 16px;
  /* 纵向布局：上行(图标+数值) / 下行(标签)，标签与图标左对齐 */
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.sh-hero-stat:hover {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  transform: translateY(-2px);
}
/* 图标与数值同一行（横向排列） */
.sh-hero-stat-top {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sh-hero-stat-icon {
  color: rgb(var(--primary-color));
  flex-shrink: 0;
}
.sh-hero-stat-num {
  font-size: 22px;
  font-weight: 800;
  color: var(--text-1);
  line-height: 1.2;
}
.sh-hero-stat-label {
  font-size: 12px;
  color: var(--text-3);
}

/* Hero 右侧卡片（轮播图 + 通知公告 整合为同一张卡片，占满整列高度） */
.sh-hero-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sh-hero-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 18px;
  padding: 20px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.07);
}
/* 组合卡片：flex 纵向撑满右侧整列高度，轮播图在上、通知公告在下 */
.sh-hero-combo-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 18px 20px 12px;
}
/* 通知公告三栏 tab：只声明本页的「定位差异」（与上方轮播图、下方消息列表的分隔距离）。
 * 观感（尺寸适配、tab 间距、标签排布、角标）全部在文件末尾引入的共享片段里，
 * 底部横线由 naive line 档自带的 nav border 提供，原先手写的 border-bottom /
 * .sh-hero-tab 及 .sh-hero-tab-count 一并删除。 */
.sh-hero-tabs {
  margin-top: 6px; /* 与上方轮播图分隔 */
  margin-bottom: 12px; /* 与下方消息列表分隔 */
}

/* ============ 轮播图（与通知公告同一卡片，整体一体） ============ */
.sh-carousel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 轮播视口：裁剪区域，圆角 */
.sh-carousel-viewport {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  height: 150px;
}
/* 轨道：横向滑动切换 */
.sh-carousel-track {
  display: flex;
  height: 100%;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
/* 单张轮播项：占满视口宽度，渐变背景 */
.sh-carousel-slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  cursor: pointer;
  overflow: hidden;
}
/* 文字信息（白字 + 渐变阴影保证可读性） */
.sh-carousel-slide-text {
  position: relative;
  z-index: 2;
  padding: 16px 18px;
  color: #fff;
}
.sh-carousel-slide-tag {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.35);
  margin-bottom: 8px;
}
.sh-carousel-slide-title {
  font-size: 17px;
  font-weight: 800;
  margin: 0 0 4px;
  line-height: 1.3;
}
.sh-carousel-slide-sub {
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
  opacity: 0.92;
}
/* 左右切换箭头（悬停显示） */
.sh-carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.2s,
    background 0.2s;
  z-index: 3;
}
.sh-carousel-viewport:hover .sh-carousel-arrow {
  opacity: 1;
}
.sh-carousel-arrow:hover {
  background: rgba(255, 255, 255, 0.5);
}
.sh-carousel-prev {
  left: 8px;
}
.sh-carousel-next {
  right: 8px;
}
/* 底部指示点：覆盖在轮播图 slide 底部中央（绝对定位，随 slide 一起显示） */
.sh-carousel-dots {
  position: absolute;
  bottom: 10px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  z-index: 3;
}
.sh-carousel-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #d7dbe4;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.sh-carousel-dot.active {
  width: 18px;
  background: rgb(var(--primary-color));
}

/* 通知公告列表（位于轮播图下方）：固定高度，容纳最多 5 条，
   避免不同 tab（4/5 条）导致卡片整体高度上下跳动 */
.sh-hero-notice-list {
  display: flex;
  flex-direction: column;
  height: 210px;
  overflow: hidden;
}

/* 办理方式通用色（在线/材料/查询/窗口） */
.sh-type-online {
  color: #dc2626;
}
.sh-type-material {
  color: #d97706;
}
.sh-type-query {
  color: #059669;
}
.sh-type-window {
  color: #7c3aed;
}

/* ============================================================
 * 通用区块（上下间距统一为 24px）
 * 说明：只保留「下方间距」一个值，避免上一个卡片的下间距 + 下一个卡片的上间距叠加成双倍；
 *       相邻卡片之间只留每个卡片自己的下间距（24px），整体观感更紧凑。
 * ============================================================ */
.sh-section {
  padding: 0 0 24px;
}
/* 内容区块（办事服务/办事指南/咨询与投诉）背景内缩成卡片：
   区块本身左右留 24px 边距，内部 .sh-main 变为白色圆角卡片 */
.sh-section-inset {
  padding: 0 24px 24px;
}
.sh-main-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 18px;
  padding: 28px 24px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.05);
}
.sh-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.sh-section-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 6px;
}
.sh-section-sub {
  font-size: 13px;
  color: var(--text-3);
  margin: 0;
}
.sh-section-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-3);
  border-radius: 999px;
  padding: 5px 12px;
  flex-shrink: 0;
}
.sh-section-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: rgb(var(--primary-color));
  cursor: pointer;
  font-weight: 600;
  flex-shrink: 0;
}
.sh-section-link:hover {
  text-decoration: underline;
}

/* ============================================================
 * 3. 办事服务（左侧分类 + 右侧事项清单）
 * ============================================================ */
.sh-service-wrap {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

/* 左侧分类导航 */
.sh-service-side {
  width: 240px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 16px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: sticky;
  top: 84px;
}
.sh-cat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.sh-cat-item:hover {
  background: #f6f8fd;
}
.sh-cat-item.active {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.18);
}
.sh-cat-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.sh-cat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sh-cat-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.sh-cat-item.active .sh-cat-name {
  color: rgb(var(--primary-color));
}
.sh-cat-desc {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 右侧事项清单（政务表格式） */
.sh-service-list {
  flex: 1;
  min-width: 0;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 16px;
  overflow: hidden;
}
.sh-list-head,
.sh-list-row {
  display: grid;
  grid-template-columns: 64px 1fr 140px 90px 110px 110px;
  gap: 12px;
  align-items: center;
}
.sh-list-head {
  height: 48px;
  padding: 0 18px;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-2);
}
.sh-list-row {
  padding: 16px 18px;
  border-bottom: 1px solid #f2f4f8;
  transition: background 0.15s;
}
.sh-list-row:last-child {
  border-bottom: none;
}
.sh-list-row:hover {
  background: #f6f8fd;
}

.sh-list-col-no {
  font-size: 12px;
  color: var(--text-3);
}
.sh-row-no {
  font-family: monospace;
}
.sh-list-col-name {
  min-width: 0;
}
.sh-row-name {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sh-row-name b {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.sh-row-name i {
  font-style: normal;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sh-row-time,
.sh-row-material {
  font-size: 13px;
  color: var(--text-2);
}
.sh-type-badge {
  display: inline-flex;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 9px;
  background: var(--fill-3);
}
.sh-type-online {
  background: var(--danger-soft);
}
.sh-type-material {
  background: #fffbeb;
}
.sh-type-query {
  background: #ecfdf5;
}
.sh-type-window {
  background: #f5f3ff;
}
.sh-go-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 14px;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.sh-go-btn:hover {
  gap: 7px;
  box-shadow: 0 6px 14px rgba(220, 38, 38, 0.3);
}

/* 空结果 */
.sh-empty {
  text-align: center;
  color: var(--text-3);
  padding: 48px 0;
  font-size: 14px;
}
.sh-empty svg {
  color: #d1d5db;
  margin-bottom: 8px;
}
.sh-empty p {
  margin: 0;
}

/* ============================================================
 * 5. 办事指南
 * ============================================================ */
.sh-process-flow {
  display: flex;
  align-items: stretch;
  gap: 16px;
  justify-content: space-between;
}
.sh-process-step {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 16px;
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
.sh-process-step:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 12px 26px -8px rgba(37, 99, 235, 0.16);
  transform: translateY(-3px);
}
.sh-process-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(37, 99, 235, 0.3);
  margin-bottom: 14px;
}
.sh-process-stepno {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: rgb(var(--primary-color));
  display: block;
  margin-bottom: 6px;
}
.sh-process-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 8px;
}
.sh-process-desc {
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-3);
  margin: 0;
}
.sh-process-arrow {
  display: flex;
  align-items: center;
  color: #cbd5e1;
  flex-shrink: 0;
}

/* ============================================================
 * 6. 通知公告（已上移至 Hero 右侧卡片，样式在此复用）
 * ============================================================ */
.sh-notice-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  border-bottom: 1px solid #f2f4f8;
  cursor: pointer;
  transition: background 0.15s;
}
.sh-notice-item:last-child {
  border-bottom: none;
}
.sh-notice-item:hover {
  background: #f6f8fd;
}
.sh-notice-type {
  font-size: 11px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 6px;
  padding: 2px 9px;
  flex-shrink: 0;
}
.sh-notice-title {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sh-notice-date {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

/* ============================================================
 * 7. 咨询与投诉
 * ============================================================ */
.sh-contact-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.sh-contact-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 16px;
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
.sh-contact-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 10px 24px -8px rgba(37, 99, 235, 0.16);
  transform: translateY(-3px);
}
.sh-contact-icon {
  width: 48px;
  height: 48px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.sh-contact-info {
  flex: 1;
  min-width: 0;
}
.sh-contact-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 3px;
}
.sh-contact-desc {
  font-size: 12px;
  color: var(--text-3);
  margin: 0 0 4px;
}
.sh-contact-value {
  font-size: 13px;
  font-weight: 700;
}
.sh-contact-arrow {
  color: #d1d5db;
  flex-shrink: 0;
}

/* ============================================================
 * 8. 页脚
 * ============================================================ */
.sh-footer {
  background: #111827;
  color: var(--text-3);
  padding: 36px 0 28px;
}
.sh-footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}
.sh-footer-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #e5e7eb;
}
.sh-footer-links {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
  justify-content: center;
}
.sh-footer-links a {
  color: var(--text-3);
  font-size: 13px;
  text-decoration: none;
  transition: color 0.15s;
}
.sh-footer-links a:hover {
  color: #fff;
}
.sh-footer-copy {
  font-size: 12px;
  color: var(--text-2);
}

/* ============================================================
 * 返回顶部
 * ============================================================ */
.sh-backtop {
  position: fixed;
  right: 32px;
  bottom: 40px;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  color: rgb(var(--primary-color));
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
.sh-backtop:hover {
  background: rgb(var(--primary-color));
  color: #fff;
  transform: translateY(-2px);
}
.sh-fade-enter-active,
.sh-fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.sh-fade-enter-from,
.sh-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* ============================================================
 * 响应式适配（主流浏览器 + 常见分辨率）
 * ============================================================ */
@media (max-width: 1080px) {
  .sh-nav {
    display: none;
  }
  .sh-service-wrap {
    flex-direction: column;
  }
  .sh-service-side {
    width: 100%;
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }
  .sh-cat-item {
    width: calc(50% - 6px);
  }
  .sh-list-head,
  .sh-list-row {
    grid-template-columns: 56px 1fr 120px 110px;
  }
  .sh-list-col-time,
  .sh-list-col-material,
  .sh-row-time,
  .sh-row-material {
    display: none;
  }
  .sh-contact-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .sh-hero-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .sh-hero-inner {
    flex-direction: column;
  }
  .sh-process-flow {
    flex-direction: column;
  }
  .sh-process-arrow {
    display: none;
  }
}
@media (max-width: 720px) {
  .sh-search {
    display: none;
  }
  .sh-cat-item {
    width: 100%;
  }
  .sh-contact-grid {
    grid-template-columns: 1fr;
  }
  .sh-hero-stats {
    grid-template-columns: 1fr;
  }
  .sh-list-head {
    display: none;
  }
  .sh-list-row {
    grid-template-columns: 48px 1fr 100px;
  }
  .sh-list-col-name,
  .sh-row-name {
    display: block;
  }
  .sh-hero {
    padding: 32px 0 40px;
  }
  .sh-hero-title {
    font-size: 24px;
  }
  /* 移动端与桌面端统一：区块只保留下间距 24px，内容区块左右 24px */
  .sh-section {
    padding: 0 0 24px;
  }
  .sh-section-inset {
    padding: 0 24px 24px;
  }
}
</style>

<!--
  全站统一的下划线 tab 观感（.wecom-tabs 尺寸适配、Tab 间距 14px、.wecom-tab-label 排布、
  .wecom-tab-badge 红色角标）。用 scoped + src 引入：外部文件里的规则经同一个 scoped
  变换处理，落到本页的 data-v 作用域上，:deep() 语义与写在内联 scoped style 完全等价 ——
  既不污染全局选择器，也不改变与 naive-ui 运行期注入样式的优先级关系（与改造前等效）。
  与 /wecom/workbench 等页面共用同一份，避免四处各抄一份后走样。
-->
<style scoped src="../../../styles/css/wecom-tabs.css"></style>
