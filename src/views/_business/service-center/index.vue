<script setup lang="ts">
/**
 * 服务事项中心 - Service Center（合并版）
 *
 * 定位：将 customer-portal 的「热门服务事项」（卡片墙）与 service-hall 的「办事服务」
 *       （左侧业务分类导航 + 右侧事项清单表）合并为一张独立页面，
 *       以「找事项 → 在线办理 → 查进度 → 得结果」为主线，面向客户、供应商、合作伙伴、
 *       渠道商及上下游办事员提供在线服务与在线办事（前端静态页面，后台数据对接留待下一步）。
 *
 * 页面结构（自上而下）：
 *   1. 顶部导航（吸顶）：Logo + 平台名、锚点导航、搜索框、登录
 *   2. 大厅横幅：欢迎语 + 「我要办事」大搜索 + 快捷入口 + 办事数据
 *   3. 服务事项（独立页面主体）：
 *      3.1 热门服务卡片墙（单独占一整行，源自 customer-portal「热门服务事项」）
 *      3.2 下方一行：左侧业务分类导航 + 右侧全部事项清单表（源自 service-hall「办事服务」）
 *   4. 页脚
 *
 * 样式要点：热门服务整行卡片墙（图标/时限/材料/办理标签）→ 下方左分类导航（高亮联动）
 *           + 右全部事项清单表（政务表格式：序号/事项/时限/材料/办理方式/操作）。
 *           左侧切换分类或输入关键词时，卡片墙与清单表同步过滤。
 *
 * 技术栈：Vue3 Composition API + TypeScript + @iconify/vue（图标全部为已验证存在的 mdi 图标）
 *         纯 CSS 布局，无第三方 UI 依赖。
 *
 * ⚠️ 数据说明：本页当前全部为「静态演示数据」，后续对接后台时替换下方数据数组
 *              （categories / services / hallStats ...）并保留界面结构与交互即可。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Icon } from '@iconify/vue';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'ServiceCenter' });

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

/** 当前选中的服务分类 key（'all' 表示全部；默认选中全部） */
const activeCategory = ref('all');

/* ==========================================================================
 * 三、静态演示数据（后续对接后台时替换）
 * ========================================================================== */

/** 顶部导航项（锚点跳转到对应区块） */
const navItems = [
  { key: 'home', label: '首页' },
  { key: 'service', label: '服务事项' }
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
 * 办事事项清单（合并 customer-portal「热门服务事项」卡片数据与 service-hall「办事服务」清单数据）
 * - 卡片字段：icon / color / bg（卡片墙展示用）
 * - 清单字段：no / category / type / time / materials / hot（清单表展示用）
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
    hot: true,
    icon: 'mdi:file-sign',
    color: '#2563eb',
    bg: '#eff6ff'
  },
  {
    no: '02',
    name: '月度对账确认',
    desc: '核对本月往来账单并在线确认，自动生成对账单',
    category: 'settlement',
    type: 'online',
    time: '1 个工作日',
    materials: 2,
    hot: true,
    icon: 'mdi:calculator-variant-outline',
    color: '#059669',
    bg: '#ecfdf5'
  },
  {
    no: '03',
    name: '发货物流查询',
    desc: '查看订单发货状态与物流轨迹',
    category: 'order',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: true,
    icon: 'mdi:truck-outline',
    color: '#d97706',
    bg: '#fffbeb'
  },
  {
    no: '04',
    name: '售后维修申请',
    desc: '提交售后维修 / 退换货申请并跟踪处理',
    category: 'after',
    type: 'online',
    time: '2 个工作日',
    materials: 3,
    hot: true,
    icon: 'mdi:tools',
    color: '#dc2626',
    bg: '#fef2f2'
  },
  {
    no: '05',
    name: '合作资质年审',
    desc: '提交合作资质年度审核材料，在线预审',
    category: 'qualify',
    type: 'material',
    time: '5 个工作日',
    materials: 6,
    hot: false,
    icon: 'mdi:certificate-outline',
    color: '#7c3aed',
    bg: '#f5f3ff'
  },
  {
    no: '06',
    name: '供应商在线培训',
    desc: '参加产品质量与合规培训，在线考试认证',
    category: 'training',
    type: 'online',
    time: '3 学时',
    materials: 0,
    hot: false,
    icon: 'mdi:school-outline',
    color: '#0891b2',
    bg: '#ecfeff'
  },
  {
    no: '07',
    name: '费用发票申请',
    desc: '在线申请费用报销与发票开具',
    category: 'invoice',
    type: 'online',
    time: '2 个工作日',
    materials: 2,
    hot: false,
    icon: 'mdi:receipt-text-outline',
    color: '#db2777',
    bg: '#fdf2f8'
  },
  {
    no: '08',
    name: '往来数据报表',
    desc: '查询并下载往来业务统计报表',
    category: 'data',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: false,
    icon: 'mdi:chart-box-outline',
    color: '#475569',
    bg: '#f1f5f9'
  },
  {
    no: '09',
    name: '合同变更申请',
    desc: '在线提交合同变更事项与证明材料',
    category: 'contract',
    type: 'online',
    time: '3 个工作日',
    materials: 3,
    hot: false,
    icon: 'mdi:file-sign',
    color: '#2563eb',
    bg: '#eff6ff'
  },
  {
    no: '10',
    name: '结算付款进度查询',
    desc: '跟踪对账结算后的付款节点状态',
    category: 'settlement',
    type: 'query',
    time: '即时',
    materials: 0,
    hot: false,
    icon: 'mdi:calculator-variant-outline',
    color: '#059669',
    bg: '#ecfdf5'
  },
  {
    no: '11',
    name: '订单退货申请',
    desc: '提交订单退货 / 换货申请',
    category: 'after',
    type: 'online',
    time: '2 个工作日',
    materials: 2,
    hot: false,
    icon: 'mdi:tools',
    color: '#dc2626',
    bg: '#fef2f2'
  },
  {
    no: '12',
    name: '资质备案登记',
    desc: '新资质信息备案登记',
    category: 'qualify',
    type: 'material',
    time: '3 个工作日',
    materials: 4,
    hot: false,
    icon: 'mdi:certificate-outline',
    color: '#7c3aed',
    bg: '#f5f3ff'
  }
];

/** 办理大厅数据（Hero 横幅展示） */
const hallStats = [
  { label: '服务事项', value: 62, icon: 'mdi:apps' },
  { label: '今日办结', value: 128, icon: 'mdi:check-decagram-outline' },
  { label: '平均办理时长', value: '1.8天', icon: 'mdi:clock-outline' },
  { label: '服务满意度', value: '98.6%', icon: 'mdi:thumb-up-outline' }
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

/**
 * 热门服务卡片墙：优先展示热门事项，不足时用普通事项补齐（上限 4 张），
 * 保证切换任意分类时卡片墙始终有内容可看。
 */
const wallServices = computed(() => {
  const list = filteredServices.value;
  const hot = list.filter(s => s.hot);
  const rest = list.filter(s => !s.hot);
  return [...hot, ...rest].slice(0, 4);
});

/** 全部事项清单表：当前过滤后的完整列表 */
const listServices = computed(() => filteredServices.value);

/** 办理方式标签文案映射 */
const typeLabelMap: Record<string, string> = {
  online: '在线办理',
  material: '材料申报',
  query: '自助查询',
  window: '窗口办理'
};

/** 事项标签文案映射（卡片墙使用，沿用 customer-portal 的分类标签） */
const tagLabelMap: Record<string, string> = {
  online: '在线办理',
  material: '材料申报',
  query: '实时查询',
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
  const keys = ['home', 'service'];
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

/** 选择服务分类（点击左侧分类后，右侧卡片墙与清单表同步过滤） */
function selectCategory(key: string) {
  activeCategory.value = key;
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

onMounted(() => {
  // 滚动事件绑定在内部滚动容器上（而非 window）
  hallRef.value?.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
});

onUnmounted(() => {
  hallRef.value?.removeEventListener('scroll', handleScroll);
});
</script>

<template>
  <!-- 页面根容器：撑满高度并内部滚动（BlankLayout 已把本页加入无内边距白名单，全屏铺满） -->
  <!-- ref="hallRef"：本页滚动发生在该容器内部而非 window，滚动相关逻辑都基于它计算 -->
  <div ref="hallRef" class="service-center">
    <!-- ═══════════ 1. 顶部导航（吸顶） ═══════════ -->
    <header class="sc-header" :class="{ scrolled: headerScrolled }">
      <div class="sc-header-inner">
        <!-- Logo + 平台名 -->
        <div
          class="sc-logo"
          role="button"
          tabindex="0"
          @click="scrollToSection('home')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="sc-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span class="sc-logo-text">服务事项中心</span>
        </div>

        <!-- 锚点导航 -->
        <nav class="sc-nav">
          <a
            v-for="item in navItems"
            :key="item.key"
            class="sc-nav-item"
            :class="{ active: activeSection === item.key }"
            @click.prevent="scrollToSection(item.key)"
          >
            {{ item.label }}
          </a>
        </nav>

        <!-- 右侧：搜索 / 登录 -->
        <div class="sc-header-actions">
          <div class="sc-search">
            <Icon icon="mdi:magnify" :width="16" class="sc-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="sc-search-input"
              placeholder="搜索事项 / 业务..."
              @keyup.enter="handleGoDo"
            />
          </div>
          <button v-if="!isLogin" class="sc-login-btn" @click="handleLogin">
            <Icon icon="mdi:login" :width="16" aria-hidden="true" />
            登录 / 注册
          </button>
          <div v-else class="sc-user">
            <span class="sc-avatar"><Icon icon="mdi:account" :width="18" aria-hidden="true" /></span>
            <span class="sc-user-name">{{ userName }}</span>
          </div>
        </div>
      </div>
    </header>

    <!-- ═══════════ 2. 大厅横幅 ═══════════ -->
    <section id="home" class="sc-hero">
      <div class="sc-hero-inner sc-main">
        <div class="sc-hero-left">
          <span class="sc-hero-badge">
            <Icon icon="mdi:star-four-points-outline" :width="14" aria-hidden="true" />
            网上办事大厅 · 服务事项中心
          </span>
          <h1 class="sc-hero-title">{{ greeting }}，欢迎使用服务事项中心</h1>
          <p class="sc-hero-sub">
            面向客户、供应商、合作伙伴、渠道商及上下游办事员，提供合同、对账、订单、售后、资质等事项
            <br />
            一站式在线办理 —— 热门服务一键直达，全部事项清单可查。
          </p>

          <!-- 我要办事大搜索 -->
          <div class="sc-hero-search">
            <Icon icon="mdi:magnify" :width="20" class="sc-hero-search-icon" aria-hidden="true" />
            <input
              v-model="searchText"
              class="sc-hero-search-input"
              placeholder="输入事项名称，如：合同签订、对账确认、售后维修..."
              @keyup.enter="handleGoDo"
            />
            <button class="sc-hero-search-btn" @click="handleGoDo">
              <Icon icon="mdi:arrow-right" :width="16" aria-hidden="true" />
              我要办事
            </button>
          </div>

          <!-- 快捷入口 -->
          <div class="sc-hero-quick">
            <button class="sc-quick-btn" @click="scrollToSection('service')">
              <Icon icon="mdi:fire" :width="16" aria-hidden="true" />
              热门服务
            </button>
            <button
              class="sc-quick-btn"
              @click="
                selectCategory('all');
                scrollToSection('service');
              "
            >
              <Icon icon="mdi:apps" :width="16" aria-hidden="true" />
              全部事项
            </button>
          </div>

          <!-- 办理数据 -->
          <div class="sc-hero-stats">
            <div v-for="s in hallStats" :key="s.label" class="sc-hero-stat">
              <Icon :icon="s.icon" :width="18" class="sc-hero-stat-icon" aria-hidden="true" />
              <div class="sc-hero-stat-num">{{ s.value }}</div>
              <div class="sc-hero-stat-label">{{ s.label }}</div>
            </div>
          </div>
        </div>

        <!-- 右侧：热门事项快捷入口（点击直接滚动到事项列表） -->
        <div class="sc-hero-right">
          <div class="sc-hero-card">
            <div class="sc-hero-card-head">
              <Icon icon="mdi:fire" :width="18" aria-hidden="true" />
              热门事项
              <span
                class="sc-hero-card-more"
                role="button"
                tabindex="0"
                @click="scrollToSection('service')"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                更多
              </span>
            </div>
            <div class="sc-hero-card-list">
              <button
                v-for="s in services.filter(x => x.hot)"
                :key="s.no"
                class="sc-hero-item"
                @click="scrollToSection('service')"
              >
                <span class="sc-hero-item-no">{{ s.no }}</span>
                <span class="sc-hero-item-name">{{ s.name }}</span>
                <span class="sc-hero-item-type" :class="'sc-type-' + s.type">{{ typeLabelMap[s.type] }}</span>
              </button>
            </div>
          </div>
          <div class="sc-hero-card sc-hero-card-date">
            <div class="sc-hero-card-head">
              <Icon icon="mdi:calendar-month-outline" :width="18" aria-hidden="true" />
              {{
                new Date().toLocaleDateString(getLocale(), {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  weekday: 'long'
                })
              }}
            </div>
            <div class="sc-hero-date-body">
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

    <!-- ═══════════ 3. 服务事项（独立页面主体：热门服务整行 + 左分类 / 右清单表） ═══════════ -->
    <section id="service" class="sc-section sc-section-gray">
      <div class="sc-main">
        <div class="sc-section-head">
          <div>
            <h2 class="sc-section-title">服务事项</h2>
            <p class="sc-section-sub">按业务分类查找事项，热门服务卡片直达，全部事项清单可查</p>
          </div>
          <span class="sc-section-tip">
            <Icon icon="mdi:information-outline" :width="14" aria-hidden="true" />
            当前分类「{{ activeCategoryName }}」，共 {{ listServices.length }} 项
          </span>
        </div>

        <!-- 热门服务：单独占一整行（源自 customer-portal「热门服务事项」卡片样式） -->
        <div class="sc-block sc-block-hot">
          <div class="sc-block-head">
            <div>
              <h3 class="sc-block-title">
                <Icon icon="mdi:fire" :width="18" aria-hidden="true" />
                热门服务
              </h3>
              <p class="sc-block-sub">常用办事事项，点击「在线办理」即刻发起</p>
            </div>
            <span class="sc-block-tip">已显示 {{ wallServices.length }} 项</span>
          </div>

          <div class="sc-card-wall">
            <div v-for="s in wallServices" :key="'wall-' + s.no" class="sc-wall-card">
              <div class="sc-wall-top">
                <span class="sc-wall-icon" :style="{ color: s.color, background: s.bg }">
                  <Icon :icon="s.icon" :width="24" aria-hidden="true" />
                </span>
                <span v-if="s.hot" class="sc-wall-hot">
                  <Icon icon="mdi:fire" :width="12" aria-hidden="true" />
                  热门
                </span>
              </div>
              <h4 class="sc-wall-name">{{ s.name }}</h4>
              <p class="sc-wall-desc">{{ s.desc }}</p>
              <div class="sc-wall-meta">
                <span>
                  <Icon icon="mdi:clock-outline" :width="13" aria-hidden="true" />
                  {{ s.time }}
                </span>
                <span>
                  <Icon icon="mdi:file-document-outline" :width="13" aria-hidden="true" />
                  {{ s.materials }} 份材料
                </span>
              </div>
              <div class="sc-wall-foot">
                <span class="sc-wall-tag" :class="'sc-tag-' + s.type">{{ tagLabelMap[s.type] }}</span>
                <button class="sc-wall-btn" @click="handleStartService(s.name)">
                  在线办理
                  <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <!-- 卡片墙无结果占位 -->
          <div v-if="wallServices.length === 0" class="sc-empty">
            <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
            <p>未找到相关服务事项，换个关键词或分类试试</p>
          </div>
        </div>

        <!-- 下方一行：左侧业务分类导航 + 右侧全部事项清单表 -->
        <div class="sc-service-wrap">
          <!-- 左侧：业务分类导航 -->
          <aside class="sc-service-side">
            <button
              v-for="c in categories"
              :key="c.key"
              class="sc-cat-item"
              :class="{ active: activeCategory === c.key }"
              @click="selectCategory(c.key)"
            >
              <span
                class="sc-cat-icon"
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
              <span class="sc-cat-info">
                <span class="sc-cat-name">{{ c.name }}</span>
                <span v-if="c.desc" class="sc-cat-desc">{{ c.desc }}</span>
              </span>
            </button>
          </aside>

          <!-- 右侧：全部事项清单表（源自 service-hall「办事服务」表格式样） -->
          <div class="sc-service-main">
            <div class="sc-block sc-block-list">
              <div class="sc-block-head">
                <div>
                  <h3 class="sc-block-title">
                    <Icon icon="mdi:clipboard-list-outline" :width="18" aria-hidden="true" />
                    全部事项
                  </h3>
                  <p class="sc-block-sub">当前分类下的完整事项清单</p>
                </div>
                <span class="sc-block-tip">共 {{ listServices.length }} 项</span>
              </div>

              <div class="sc-list-table">
                <!-- 列表标题行 -->
                <div class="sc-list-head">
                  <span class="sc-list-col-no">序号</span>
                  <span class="sc-list-col-name">事项名称</span>
                  <span class="sc-list-col-time">办理时限</span>
                  <span class="sc-list-col-material">所需材料</span>
                  <span class="sc-list-col-type">办理方式</span>
                  <span class="sc-list-col-op">操作</span>
                </div>

                <div v-for="s in listServices" :key="'list-' + s.no" class="sc-list-row">
                  <span class="sc-list-col-no sc-row-no">{{ s.no }}</span>
                  <span class="sc-list-col-name sc-row-name">
                    <b>{{ s.name }}</b>
                    <i>{{ s.desc }}</i>
                  </span>
                  <span class="sc-list-col-time sc-row-time">{{ s.time }}</span>
                  <span class="sc-list-col-material sc-row-material">{{ s.materials }} 份</span>
                  <span class="sc-list-col-type">
                    <span class="sc-type-badge" :class="'sc-type-' + s.type">{{ typeLabelMap[s.type] }}</span>
                  </span>
                  <span class="sc-list-col-op">
                    <button class="sc-go-btn" @click="handleStartService(s.name)">
                      在线办理
                      <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                    </button>
                  </span>
                </div>

                <!-- 清单表无结果占位 -->
                <div v-if="listServices.length === 0" class="sc-empty">
                  <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
                  <p>未找到相关服务事项，换个关键词或分类试试</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════ 4. 页脚 ═══════════ -->
    <footer class="sc-footer">
      <div class="sc-footer-inner sc-main">
        <div class="sc-footer-brand">
          <span class="sc-logo-icon">
            <Icon icon="mdi:handshake" :width="22" aria-hidden="true" />
          </span>
          <span>服务事项中心</span>
        </div>
        <div class="sc-footer-links">
          <a href="javascript:void(0)">平台介绍</a>
          <a href="javascript:void(0)">服务条款</a>
          <a href="javascript:void(0)">隐私政策</a>
          <a href="javascript:void(0)">帮助中心</a>
          <a href="javascript:void(0)">联系我们</a>
        </div>
        <div class="sc-footer-copy">© {{ new Date().getFullYear() }} 服务事项中心 · 服务热线 400-800-1234</div>
      </div>
    </footer>

    <!-- 返回顶部 -->
    <Transition name="sc-fade">
      <button v-if="showBackTop" class="sc-backtop" title="返回顶部" @click="backToTop">
        <Icon icon="mdi:arrow-up" :width="20" aria-hidden="true" />
      </button>
    </Transition>
  </div>
</template>

<style scoped>
/* ============================================================
 * 全局容器：撑满高度并内部滚动（参照 customer-portal / service-hall 修复方案）
 * ============================================================ */
.service-center {
  height: 100%;
  overflow-y: auto;
  background: #f5f6fa;
  font-family:
    'PingFang SC',
    'Microsoft YaHei',
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  color: var(--text-1);
}
.service-center::-webkit-scrollbar {
  width: 6px;
}
.service-center::-webkit-scrollbar-thumb {
  background: #d7dbe4;
  border-radius: 4px;
}

/* 通用：内容最大宽度并居中 */
.sc-main,
.sc-header-inner,
.sc-footer-inner {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

/* ============================================================
 * 1. 顶部导航（吸顶）
 * ============================================================ */
.sc-header {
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
.sc-header.scrolled {
  border-bottom-color: var(--line-color);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}
.sc-header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 28px;
}

/* Logo */
.sc-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  flex-shrink: 0;
}
.sc-logo-icon {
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
.sc-logo-text {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-1);
  letter-spacing: 0.5px;
}

/* 锚点导航 */
.sc-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.sc-nav-item {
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
.sc-nav-item:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}
.sc-nav-item.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
  font-weight: 600;
}

/* 右侧操作区 */
.sc-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.sc-search {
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
.sc-search:focus-within {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--container-bg-color));
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}
.sc-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}
.sc-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-1);
}
.sc-login-btn {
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
.sc-login-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.34);
}
.sc-user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.sc-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  display: flex;
  align-items: center;
  justify-content: center;
}
.sc-user-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

/* ============================================================
 * 2. 大厅横幅
 * ============================================================ */
.sc-hero {
  background:
    radial-gradient(900px 420px at 85% -10%, rgba(37, 99, 235, 0.18), transparent 60%),
    radial-gradient(700px 380px at -10% 20%, rgba(139, 92, 246, 0.1), transparent 60%),
    linear-gradient(180deg, #eff6ff 0%, #f5f6fa 100%);
  padding: 56px 0 64px;
}
.sc-hero-inner {
  display: flex;
  align-items: center;
  gap: 48px;
}
.sc-hero-left {
  flex: 1.15;
  min-width: 0;
}
.sc-hero-right {
  flex: 1;
  min-width: 0;
}

.sc-hero-badge {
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
.sc-hero-title {
  font-size: 34px;
  line-height: 1.3;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 12px;
}
.sc-hero-sub {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-2);
  margin: 0 0 24px;
}

/* 大搜索框 */
.sc-hero-search {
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
.sc-hero-search:focus-within {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 10px 30px rgba(37, 99, 235, 0.18);
}
.sc-hero-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}
.sc-hero-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font-size: 14px;
  color: var(--text-1);
  background: transparent;
}
.sc-hero-search-btn {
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
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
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
.sc-hero-search-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}

/* 快捷入口 */
.sc-hero-quick {
  display: flex;
  gap: 12px;
  margin-top: 18px;
  flex-wrap: wrap;
}
.sc-quick-btn {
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
.sc-quick-btn:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

/* 大厅数据 */
.sc-hero-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-top: 28px;
}
.sc-hero-stat {
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid var(--line-color);
  border-radius: 14px;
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
.sc-hero-stat:hover {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  transform: translateY(-2px);
}
.sc-hero-stat-icon {
  color: rgb(var(--primary-color));
}
.sc-hero-stat-num {
  font-size: 24px;
  font-weight: 800;
  color: var(--text-1);
  line-height: 1.2;
}
.sc-hero-stat-label {
  font-size: 12px;
  color: var(--text-3);
}

/* Hero 右侧卡片 */
.sc-hero-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sc-hero-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 18px;
  padding: 20px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.07);
}
.sc-hero-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
  margin-bottom: 14px;
}
.sc-hero-card-more {
  margin-left: auto;
  font-size: 12px;
  font-weight: 500;
  color: rgb(var(--primary-color));
  cursor: pointer;
}
.sc-hero-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sc-hero-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #f0f1f4;
  border-radius: 10px;
  background: #fafbfc;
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
.sc-hero-item:hover {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}
.sc-hero-item-no {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: #eef2ff;
  color: rgb(var(--primary-color));
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.sc-hero-item-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sc-hero-item-type {
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}
.sc-hero-date-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sc-hero-date-body div {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}
.sc-hero-date-body div svg {
  color: #059669;
}
.sc-hero-date-body b {
  color: var(--text-1);
  font-size: 15px;
}

/* 办理方式通用色（在线/材料/查询/窗口） */
.sc-type-online {
  color: #dc2626;
}
.sc-type-material {
  color: #d97706;
}
.sc-type-query {
  color: #059669;
}
.sc-type-window {
  color: #7c3aed;
}

/* ============================================================
 * 通用区块
 * ============================================================ */
.sc-section {
  padding: 44px 0;
}
.sc-section-gray {
  background: rgb(var(--container-bg-color));
}
.sc-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.sc-section-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 6px;
}
.sc-section-sub {
  font-size: 13px;
  color: var(--text-3);
  margin: 0;
}
.sc-section-tip {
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

/* ============================================================
 * 3. 服务事项（左侧分类 + 右侧内容）
 * ============================================================ */
.sc-service-wrap {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

/* 左侧分类导航 */
.sc-service-side {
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
.sc-cat-item {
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
.sc-cat-item:hover {
  background: #f6f8fd;
}
.sc-cat-item.active {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.18);
}
.sc-cat-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.sc-cat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sc-cat-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.sc-cat-item.active .sc-cat-name {
  color: rgb(var(--primary-color));
}
.sc-cat-desc {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 右侧内容区（卡片墙 + 清单表） */
.sc-service-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.sc-block {
  background: #fafbfc;
  border: 1px solid var(--line-color);
  border-radius: 16px;
  padding: 20px;
}
/* 热门服务整行块：与下方「左分类 + 全部事项」区域之间留出间距 */
.sc-block-hot {
  margin-bottom: 20px;
}
.sc-block-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.sc-block-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 4px;
}
.sc-block-sub {
  font-size: 12px;
  color: var(--text-3);
  margin: 0;
}
.sc-block-tip {
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-3);
  border-radius: 999px;
  padding: 4px 12px;
  flex-shrink: 0;
}

/* 4.1 热门服务卡片墙（源自 customer-portal 卡片样式） */
.sc-card-wall {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
.sc-wall-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  padding: 16px;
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
.sc-wall-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 14px 30px -10px rgba(15, 23, 42, 0.14);
  transform: translateY(-4px);
}
.sc-wall-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}
.sc-wall-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sc-wall-hot {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: #ef4444;
  background: var(--danger-soft);
  border-radius: 999px;
  padding: 3px 9px;
}
.sc-wall-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 6px;
}
.sc-wall-desc {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
  margin: 0 0 12px;
  flex: 1;
}
.sc-wall-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--fill-2);
  margin-bottom: 12px;
}
.sc-wall-meta span {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}
.sc-wall-meta span svg {
  color: var(--text-3);
}
.sc-wall-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.sc-wall-tag {
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 8px;
}
.sc-tag-online {
  color: #dc2626;
  background: var(--danger-soft);
}
.sc-tag-material {
  color: #d97706;
  background: #fffbeb;
}
.sc-tag-query {
  color: #059669;
  background: #ecfdf5;
}
.sc-tag-window {
  color: #7c3aed;
  background: #f5f3ff;
}
.sc-wall-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.sc-wall-btn:hover {
  gap: 7px;
}

/* 4.2 全部事项清单表（源自 service-hall 表格式样） */
.sc-list-table {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  overflow: hidden;
}
.sc-list-head,
.sc-list-row {
  display: grid;
  grid-template-columns: 64px 1fr 140px 90px 110px 110px;
  gap: 12px;
  align-items: center;
}
.sc-list-head {
  height: 48px;
  padding: 0 18px;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-2);
}
.sc-list-row {
  padding: 16px 18px;
  border-bottom: 1px solid #f2f4f8;
  transition: background 0.15s;
}
.sc-list-row:last-child {
  border-bottom: none;
}
.sc-list-row:hover {
  background: #f6f8fd;
}
.sc-list-col-no {
  font-size: 12px;
  color: var(--text-3);
}
.sc-row-no {
  font-family: monospace;
}
.sc-list-col-name {
  min-width: 0;
}
.sc-row-name {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sc-row-name b {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.sc-row-name i {
  font-style: normal;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sc-row-time,
.sc-row-material {
  font-size: 13px;
  color: var(--text-2);
}
.sc-type-badge {
  display: inline-flex;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 9px;
  background: var(--fill-3);
}
.sc-type-online {
  background: var(--danger-soft);
}
.sc-type-material {
  background: #fffbeb;
}
.sc-type-query {
  background: #ecfdf5;
}
.sc-type-window {
  background: #f5f3ff;
}
.sc-go-btn {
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
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.sc-go-btn:hover {
  gap: 7px;
  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.3);
}

/* 空结果 */
.sc-empty {
  text-align: center;
  color: var(--text-3);
  padding: 40px 0;
  font-size: 14px;
}
.sc-empty svg {
  color: #d1d5db;
  margin-bottom: 8px;
}
.sc-empty p {
  margin: 0;
}

/* ============================================================
 * 4. 页脚
 * ============================================================ */
.sc-footer {
  background: #111827;
  color: var(--text-3);
  padding: 36px 0 28px;
}
.sc-footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}
.sc-footer-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #e5e7eb;
}
.sc-footer-links {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
  justify-content: center;
}
.sc-footer-links a {
  color: var(--text-3);
  font-size: 13px;
  text-decoration: none;
  transition: color 0.15s;
}
.sc-footer-links a:hover {
  color: #fff;
}
.sc-footer-copy {
  font-size: 12px;
  color: var(--text-2);
}

/* ============================================================
 * 返回顶部
 * ============================================================ */
.sc-backtop {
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
.sc-backtop:hover {
  background: rgb(var(--primary-color));
  color: #fff;
  transform: translateY(-2px);
}
.sc-fade-enter-active,
.sc-fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.sc-fade-enter-from,
.sc-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* ============================================================
 * 响应式适配（主流浏览器 + 常见分辨率）
 * ============================================================ */
@media (max-width: 1080px) {
  .sc-nav {
    display: none;
  }
  .sc-service-wrap {
    flex-direction: column;
  }
  .sc-service-side {
    width: 100%;
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }
  .sc-cat-item {
    width: calc(50% - 6px);
  }
  .sc-card-wall {
    grid-template-columns: repeat(2, 1fr);
  }
  .sc-list-head,
  .sc-list-row {
    grid-template-columns: 56px 1fr 120px 110px;
  }
  .sc-list-col-time,
  .sc-list-col-material,
  .sc-row-time,
  .sc-row-material {
    display: none;
  }
  .sc-hero-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .sc-hero-inner {
    flex-direction: column;
  }
}
@media (max-width: 720px) {
  .sc-search {
    display: none;
  }
  .sc-cat-item {
    width: 100%;
  }
  .sc-card-wall {
    grid-template-columns: 1fr;
  }
  .sc-hero-stats {
    grid-template-columns: 1fr;
  }
  .sc-list-head {
    display: none;
  }
  .sc-list-row {
    grid-template-columns: 48px 1fr 100px;
  }
  .sc-list-col-name,
  .sc-row-name {
    display: block;
  }
  .sc-hero {
    padding: 32px 0 40px;
  }
  .sc-hero-title {
    font-size: 24px;
  }
  .sc-section {
    padding: 32px 0;
  }
}
</style>
