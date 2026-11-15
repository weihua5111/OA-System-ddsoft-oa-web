<script setup lang="ts">
/**
 * 服务事项 - Service Items（独立页）
 *
 * 定位：将「服务事项」区块单独抽取为一个独立、可路由访问的页面（/service-items），
 *       供在【服务事项中心】等页面之外单独引用，聚焦「找事项 → 在线办理」。
 *
 * 页面结构（自上而下）：
 *   1. 区块标题：服务事项 + 副标题 + 关键词搜索 + 当前分类统计
 *   2. 热门服务（单独占一整行）：常用办事事项卡片墙（图标 / 办理时限 / 材料数 / 办理标签 / 在线办理）
 *   3. 下方一行：左侧业务分类导航（高亮联动） + 右侧全部事项清单表（序号 / 事项 / 时限 / 材料 / 办理方式 / 操作）
 *
 * 交互：切换左侧分类或输入关键词时，热门服务卡片墙与全部事项清单表同步过滤。
 *
 * 技术栈：Vue3 Composition API + TypeScript + @iconify/vue（图标全部为已验证存在的 mdi 图标）
 *         纯 CSS 布局，无第三方 UI 依赖。
 *
 * ⚠️ 数据说明：本页当前为「静态演示数据」，后续对接后台时替换下方数据数组
 *              （categories / services ...）并保留界面结构与交互即可。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Icon } from '@iconify/vue';

defineOptions({ name: 'ServiceItems' });

/* ==========================================================================
 * 一、响应式状态
 * ========================================================================== */

/** 页面滚动容器引用：本页高度 100% 且内部滚动，滚动事件/位移均以该元素为准 */
const pageRef = ref<HTMLElement | null>(null);

/** 是否显示“返回顶部”按钮 */
const showBackTop = ref(false);

/** 当前选中的服务分类 key（'all' 表示全部；默认选中全部） */
const activeCategory = ref('all');

/** 事项搜索关键词（区块标题右侧搜索框） */
const searchText = ref('');

/* ==========================================================================
 * 二、静态演示数据（后续对接后台时替换）
 * ========================================================================== */

/** 左侧业务分类导航（按业务域/对象划分） */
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
 * 办事事项清单（卡片墙 + 清单表共用数据）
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

/** 办理方式标签文案映射（清单表使用） */
const typeLabelMap: Record<string, string> = {
  online: '在线办理',
  material: '材料申报',
  query: '自助查询',
  window: '窗口办理'
};

/** 事项标签文案映射（卡片墙使用） */
const tagLabelMap: Record<string, string> = {
  online: '在线办理',
  material: '材料申报',
  query: '实时查询',
  window: '窗口办理'
};

/* ==========================================================================
 * 三、计算属性
 * ========================================================================== */

/** 当前分类名称（用于区块标题统计展示） */
const activeCategoryName = computed(() => categories.find(c => c.key === activeCategory.value)?.name || '全部事项');

/** 全部事项清单表过滤：按分类 + 关键词（名称/描述任一命中） */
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
 * 热门服务卡片墙：固定展示全局热门事项（上限 4 张），
 * 与左侧分类、关键词搜索完全独立，不做联动过滤。
 */
const wallServices = computed(() => services.filter(s => s.hot).slice(0, 4));

/** 全部事项清单表：按分类 + 关键词过滤后的完整列表 */
const listServices = computed(() => filteredServices.value);

/* ==========================================================================
 * 四、交互逻辑
 * ========================================================================== */

/** 滚动监听：控制返回顶部按钮显隐 */
function handleScroll() {
  const el = pageRef.value;
  if (!el) return;
  showBackTop.value = el.scrollTop > 600;
}

/** 选择服务分类（仅过滤右侧「全部事项」清单表；上方「热门服务」卡片墙独立不动） */
function selectCategory(key: string) {
  activeCategory.value = key;
}

/** 返回顶部（在滚动容器内平滑回顶） */
function backToTop() {
  pageRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
}

/** 在线办理（演示：占位提示，后续对接具体办理表单流程） */
function handleStartService(name: string) {
  // TODO: 对接事项办理流程 / 表单引擎
  window.$message?.info?.(`演示环境：「${name}」办理流程待接入`);
}

onMounted(() => {
  // 滚动事件绑定在内部滚动容器上（而非 window）
  pageRef.value?.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
});

onUnmounted(() => {
  pageRef.value?.removeEventListener('scroll', handleScroll);
});
</script>

<template>
  <!-- 页面根容器：撑满高度并内部滚动（BlankLayout 已把本页加入无内边距白名单，全屏铺满） -->
  <!-- ref="pageRef"：本页滚动发生在该容器内部而非 window，滚动相关逻辑都基于它计算 -->
  <div ref="pageRef" class="service-items">
    <!-- ═══════════ 服务事项（独立页主体：热门服务整行 + 左分类 / 右清单表） ═══════════ -->
    <section class="si-section">
      <div class="si-main">
        <div class="si-section-head">
          <div>
            <h2 class="si-section-title">服务事项</h2>
            <p class="si-section-sub">按业务分类查找事项，热门服务卡片直达，全部事项清单可查</p>
          </div>
          <div class="si-head-right">
            <!-- 关键词搜索（独立页内搜索，无需依赖外部顶栏） -->
            <div class="si-search">
              <Icon icon="mdi:magnify" :width="16" class="si-search-icon" aria-hidden="true" />
              <input v-model="searchText" class="si-search-input" placeholder="搜索事项 / 业务..." />
            </div>
            <span class="si-section-tip">
              <Icon icon="mdi:information-outline" :width="14" aria-hidden="true" />
              当前分类「{{ activeCategoryName }}」，共 {{ listServices.length }} 项
            </span>
          </div>
        </div>

        <!-- 热门服务：单独占一整行 -->
        <div class="si-block si-block-hot">
          <div class="si-block-head">
            <div>
              <h3 class="si-block-title">
                <Icon icon="mdi:fire" :width="18" aria-hidden="true" />
                热门服务
              </h3>
              <p class="si-block-sub">常用办事事项，点击「在线办理」即刻发起</p>
            </div>
            <span class="si-block-tip">已显示 {{ wallServices.length }} 项</span>
          </div>

          <div class="si-card-wall">
            <div v-for="s in wallServices" :key="'wall-' + s.no" class="si-wall-card">
              <!-- 头行：图标 div + 标题 h4 + 描述 p 三者在同一行；图标为系统灰色底 -->
              <div class="si-wall-head">
                <span class="si-wall-icon" :style="{ color: s.color }">
                  <Icon :icon="s.icon" :width="22" aria-hidden="true" />
                </span>
                <div class="si-wall-titles">
                  <h4 class="si-wall-name">{{ s.name }}</h4>
                  <p class="si-wall-desc">{{ s.desc }}</p>
                </div>
                <span v-if="s.hot" class="si-wall-hot">
                  <Icon icon="mdi:fire" :width="12" aria-hidden="true" />
                  热门
                </span>
              </div>
              <div class="si-wall-meta">
                <span>
                  <Icon icon="mdi:clock-outline" :width="13" aria-hidden="true" />
                  {{ s.time }}
                </span>
                <span>
                  <Icon icon="mdi:file-document-outline" :width="13" aria-hidden="true" />
                  {{ s.materials }} 份材料
                </span>
              </div>
              <div class="si-wall-foot">
                <span class="si-wall-tag" :class="'si-tag-' + s.type">{{ tagLabelMap[s.type] }}</span>
                <button class="si-wall-btn" @click="handleStartService(s.name)">
                  在线办理
                  <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <!-- 卡片墙无结果占位 -->
          <div v-if="wallServices.length === 0" class="si-empty">
            <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
            <p>未找到相关服务事项，换个关键词或分类试试</p>
          </div>
        </div>

        <!-- 下方一行：左侧业务分类导航 + 右侧全部事项清单表 -->
        <div class="si-wrap">
          <!-- 左侧：业务分类导航 -->
          <aside class="si-side">
            <button
              v-for="c in categories"
              :key="c.key"
              class="si-cat-item"
              :class="{ active: activeCategory === c.key }"
              @click="selectCategory(c.key)"
            >
              <span
                class="si-cat-icon"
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
              <span class="si-cat-info">
                <span class="si-cat-name">{{ c.name }}</span>
                <span v-if="c.desc" class="si-cat-desc">{{ c.desc }}</span>
              </span>
            </button>
          </aside>

          <!-- 右侧：全部事项清单表 -->
          <div class="si-main-col">
            <div class="si-block si-block-list">
              <div class="si-block-head">
                <div>
                  <h3 class="si-block-title">
                    <Icon icon="mdi:clipboard-list-outline" :width="18" aria-hidden="true" />
                    全部事项
                  </h3>
                  <p class="si-block-sub">当前分类下的完整事项清单</p>
                </div>
                <span class="si-block-tip">共 {{ listServices.length }} 项</span>
              </div>

              <div class="si-list-table">
                <!-- 列表标题行 -->
                <div class="si-list-head">
                  <span class="si-list-col-no">序号</span>
                  <span class="si-list-col-name">事项名称</span>
                  <span class="si-list-col-time">办理时限</span>
                  <span class="si-list-col-material">所需材料</span>
                  <span class="si-list-col-type">办理方式</span>
                  <span class="si-list-col-op">操作</span>
                </div>

                <div v-for="s in listServices" :key="'list-' + s.no" class="si-list-row">
                  <span class="si-list-col-no si-row-no">{{ s.no }}</span>
                  <span class="si-list-col-name si-row-name">
                    <b>{{ s.name }}</b>
                    <i>{{ s.desc }}</i>
                  </span>
                  <span class="si-list-col-time si-row-time">{{ s.time }}</span>
                  <span class="si-list-col-material si-row-material">{{ s.materials }} 份</span>
                  <span class="si-list-col-type">
                    <span class="si-type-badge" :class="'si-type-' + s.type">{{ typeLabelMap[s.type] }}</span>
                  </span>
                  <span class="si-list-col-op">
                    <button class="si-go-btn" @click="handleStartService(s.name)">
                      在线办理
                      <Icon icon="mdi:arrow-right" :width="14" aria-hidden="true" />
                    </button>
                  </span>
                </div>

                <!-- 清单表无结果占位 -->
                <div v-if="listServices.length === 0" class="si-empty">
                  <Icon icon="mdi:file-search-outline" :width="40" aria-hidden="true" />
                  <p>未找到相关服务事项，换个关键词或分类试试</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 返回顶部 -->
    <Transition name="si-fade">
      <button v-if="showBackTop" class="si-backtop" title="返回顶部" @click="backToTop">
        <Icon icon="mdi:arrow-up" :width="20" aria-hidden="true" />
      </button>
    </Transition>
  </div>
</template>

<style scoped>
/* ============================================================
 * 全局容器：撑满高度并内部滚动（参照 service-center / customer-portal 修复方案）
 * ============================================================ */
.service-items {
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
.service-items::-webkit-scrollbar {
  width: 6px;
}
.service-items::-webkit-scrollbar-thumb {
  background: #d7dbe4;
  border-radius: 4px;
}

/* 通用：内容最大宽度并居中 */
.si-main {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

/* ============================================================
 * 区块
 * ============================================================ */
.si-section {
  padding: 44px 0 64px;
}
.si-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}
.si-section-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 6px;
}
.si-section-sub {
  font-size: 13px;
  color: var(--text-3);
  margin: 0;
}
.si-head-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  flex-wrap: wrap;
}
.si-section-tip {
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

/* 关键词搜索框 */
.si-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 220px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: rgb(var(--container-bg-color));
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.si-search:focus-within {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}
.si-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}
.si-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-1);
}

/* ============================================================
 * 热门服务（独占一整行）+ 全部事项 通用块
 * ============================================================ */
.si-block {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 16px;
  padding: 20px;
}
/* 热门服务整行块：与下方「左分类 + 全部事项」区域之间留出间距；内部留白更紧凑 */
.si-block-hot {
  margin-bottom: 20px;
  padding: 12px 16px;
}
/* 热门服务块头部：更紧凑 */
.si-block-hot .si-block-head {
  margin-bottom: 10px;
}
.si-block-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.si-block-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  font-weight: 800;
  color: var(--text-1);
  margin: 0 0 4px;
}
.si-block-sub {
  font-size: 12px;
  color: var(--text-3);
  margin: 0;
}
.si-block-tip {
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-3);
  border-radius: 999px;
  padding: 4px 12px;
  flex-shrink: 0;
}

/* ============================================================
 * 热门服务卡片墙
 * ============================================================ */
.si-card-wall {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.si-wall-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  /* 关键：网格项允许收缩，避免被内部 nowrap 内容撑宽导致卡片溢出容器 */
  min-width: 0;
  transition:
    transform 0.22s,
    opacity 0.22s,
    background-color 0.22s,
    border-color 0.22s,
    color 0.22s,
    box-shadow 0.22s;
}
.si-wall-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 14px 30px -10px rgba(15, 23, 42, 0.14);
  transform: translateY(-4px);
}
/* 头行：图标 div + 标题 h4 + 描述 p 在同一行 */
.si-wall-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
/* 图标：使用与系统一致的灰色底（#f3f4f6），图标颜色保留业务色 */
.si-wall-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--fill-3);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
/* 标题 + 描述：同一行中间列，超长省略 */
.si-wall-titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.si-wall-hot {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: #ef4444;
  background: var(--danger-soft);
  border-radius: 999px;
  padding: 3px 9px;
  flex-shrink: 0;
}
.si-wall-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.si-wall-desc {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.4;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.si-wall-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--fill-2);
  margin-bottom: 8px;
}
.si-wall-meta span {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}
.si-wall-meta span svg {
  color: var(--text-3);
}
.si-wall-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.si-wall-tag {
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 8px;
}
.si-tag-online {
  color: #dc2626;
  background: var(--danger-soft);
}
.si-tag-material {
  color: #d97706;
  background: #fffbeb;
}
.si-tag-query {
  color: #059669;
  background: #ecfdf5;
}
.si-tag-window {
  color: #7c3aed;
  background: #f5f3ff;
}
.si-wall-btn {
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
.si-wall-btn:hover {
  gap: 7px;
}

/* ============================================================
 * 下方一行：左侧分类导航 + 右侧全部事项清单表
 * ============================================================ */
.si-wrap {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

/* 左侧分类导航 */
.si-side {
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
  top: 16px;
}
.si-cat-item {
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
.si-cat-item:hover {
  background: #f6f8fd;
}
.si-cat-item.active {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.18);
}
.si-cat-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.si-cat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.si-cat-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.si-cat-item.active .si-cat-name {
  color: rgb(var(--primary-color));
}
.si-cat-desc {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 右侧内容区 */
.si-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ============================================================
 * 全部事项清单表
 * ============================================================ */
.si-list-table {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  overflow: hidden;
}
.si-list-head,
.si-list-row {
  display: grid;
  grid-template-columns: 64px 1fr 140px 90px 110px 110px;
  gap: 12px;
  align-items: center;
}
.si-list-head {
  height: 48px;
  padding: 0 18px;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-2);
}
.si-list-row {
  padding: 16px 18px;
  border-bottom: 1px solid #f2f4f8;
  transition: background 0.15s;
}
.si-list-row:last-child {
  border-bottom: none;
}
.si-list-row:hover {
  background: #f6f8fd;
}
.si-list-col-no {
  font-size: 12px;
  color: var(--text-3);
}
.si-row-no {
  font-family: monospace;
}
.si-list-col-name {
  min-width: 0;
}
.si-row-name {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.si-row-name b {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.si-row-name i {
  font-style: normal;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.si-row-time,
.si-row-material {
  font-size: 13px;
  color: var(--text-2);
}
.si-type-badge {
  display: inline-flex;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  padding: 3px 9px;
  background: var(--fill-3);
}
.si-type-online {
  background: var(--danger-soft);
}
.si-type-material {
  background: #fffbeb;
}
.si-type-query {
  background: #ecfdf5;
}
.si-type-window {
  background: #f5f3ff;
}
.si-go-btn {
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
.si-go-btn:hover {
  gap: 7px;
  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.3);
}

/* 空结果 */
.si-empty {
  text-align: center;
  color: var(--text-3);
  padding: 40px 0;
  font-size: 14px;
}
.si-empty svg {
  color: #d1d5db;
  margin-bottom: 8px;
}
.si-empty p {
  margin: 0;
}

/* ============================================================
 * 返回顶部
 * ============================================================ */
.si-backtop {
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
.si-backtop:hover {
  background: rgb(var(--primary-color));
  color: #fff;
  transform: translateY(-2px);
}
.si-fade-enter-active,
.si-fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.si-fade-enter-from,
.si-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* ============================================================
 * 响应式适配（主流浏览器 + 常见分辨率）
 * ============================================================ */
@media (max-width: 1080px) {
  .si-wrap {
    flex-direction: column;
  }
  .si-side {
    width: 100%;
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }
  .si-cat-item {
    width: calc(50% - 6px);
  }
  .si-card-wall {
    grid-template-columns: repeat(2, 1fr);
  }
  .si-list-head,
  .si-list-row {
    grid-template-columns: 56px 1fr 120px 110px;
  }
  .si-list-col-time,
  .si-list-col-material,
  .si-row-time,
  .si-row-material {
    display: none;
  }
}
@media (max-width: 720px) {
  .si-cat-item {
    width: 100%;
  }
  .si-card-wall {
    grid-template-columns: 1fr;
  }
  .si-search {
    width: 100%;
  }
  .si-head-right {
    width: 100%;
  }
  .si-list-head {
    display: none;
  }
  .si-list-row {
    grid-template-columns: 48px 1fr 100px;
  }
  .si-list-col-name,
  .si-row-name {
    display: block;
  }
  .si-section {
    padding: 28px 0 40px;
  }
}
</style>
