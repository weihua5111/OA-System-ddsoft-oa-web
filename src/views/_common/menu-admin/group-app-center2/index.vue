<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useFullscreen } from '@vueuse/core';
import { NEmpty, NPagination, NSpin } from 'naive-ui';
import {
  fetchGetAppClassifyTree,
  fetchGetAppSimpleList,
  fetchGetRecentlyUsedApp
} from '@/service/api/system/app-admin';
import { fetchApprovalCounts, fetchLoadProcs, fetchStartProcess } from '@/service/api/workflow';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { useThemeStore } from '@/store/modules/theme';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { openAppInNewWindow } from '@/utils/app-link';
// 20261119-chenweihua：头部右侧操作区复用全局顶栏（global-header）右侧的原组件，
// 与顶栏同源同款，两处行为永远一致；TenantSelect/FullScreen/AppLauncher 走 unplugin 自动按需导入
import { useAppLauncher } from '@/components/business/app-launcher/use-app-launcher';
import GlobalSearch from '@/layouts/modules/global-search/index.vue';
import MessageButton from '@/layouts/modules/global-header/components/message-button.vue';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import { isHelpEnabled } from '@/views/_business/workflow/workflow/hall-config/config';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
// 20261118-chenweihua：全部应用顶栏的 grid/search 图标与 /wecom/apps-standalone 同源同款
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';

// 20261118-chenweihua：待办 tab 不再用 mock 表格，直接嵌入 /workflow/workflow/approval 页面组件，
// 6 个子 tab（待我办理/我已办理/我的申请/抄送我的/我抄送的/全部）与角标随组件原样带出，两处永远一致。
// 异步组件：切到待办 tab 才加载，不拖慢应用中心首屏
const ApprovalPage = defineAsyncComponent(() => import('@/views/_business/workflow/workflow/approval/index.vue'));
// 20261118-chenweihua：首页 tab 直接嵌入 /wecom/workbench 工作台原页，不再摆一份 mock 卡片
const WorkbenchPage = defineAsyncComponent(() => import('@/views/wecom/workbench/index.vue'));
// 20261119-chenweihua：消息 tab 嵌入 /wecom 外壳组件——其默认 activeTab 即 chat（消息），
// 与点 /wecom 左侧「消息」导航后的页面同组件同状态；异步加载不拖慢首屏。
// 嵌入时传 no-side-nav 撤掉左侧导航条（用户要求），复用外壳既有 .no-side-nav 布局适配
// 20261120-chenweihua：配合模板 v-show 常驻挂载——chunk 进页面即后台预取、IM 后台初始化，切 tab 零等待
const WecomPage = defineAsyncComponent(() => import('@/views/wecom/index.vue'));

const authStore = useAuthStore();
// 20261119-chenweihua：头部右侧操作区的显示条件与全局顶栏保持一致——
// 移动端隐藏租户/搜索/全屏，搜索随主题配置开关，应用按钮仅 pos=right 时出现在头像右边
const appStore = useAppStore();
const themeStore = useThemeStore();
// 20261119-chenweihua：消息 tab 角标与 /wecom 左侧「消息」导航同源（IM 会话未读总数）
const systemDesignStore = useSystemDesignStore();
const { isFullscreen, toggle } = useFullscreen();
const { appConfig } = useAppLauncher();
const showRightApp = computed(() => appConfig.value?.pos === 'right');
const tenantId = ref(authStore.userInfo?.user?.tenantId || '000000');
// 20261118-chenweihua：进入页面默认选中首页 tab（需求）；应用/收藏等数据仍在 onMounted 预加载，切 tab 不额外等待
const tab = ref('home');
const msgTab = ref('all');
/**
 * 20261120-chenweihua：深浅色跟随系统主题，不再用本页私有 localStorage 键。
 * 原来 themeMode 读的是 'theme_mode' 键——全仓只有本页自己读写，应用切到深色时
 * 没有任何地方写它，于是暗色模式下本页所有内联配色都停在亮色（整页白底）。
 * 现直接取 themeStore.darkMode（<html> 上 dark class 的唯一开关，含 auto 跟随系统），
 * 派生 'dark'/'light' 字符串，模板 :class 与内联配色沿用原有判断，无需再改。
 */
const themeMode = computed(() => (themeStore.darkMode ? 'dark' : 'light'));
const customColor = ref('#2D5BFF');
const round = ref('medium');
const showMsgModal = ref(false); // 消息弹窗控制
// 标签角标数据
const tabBadge = ref({
  home: 3, // 首页角标数量
  app: 2, // 应用角标数量
  msg: 8, // 消息角标数量
  todo: 0 // 20261118-chenweihua：待办角标 = approval 页「待我办理」todoCount，进页面拉真实统计
});

// 20261118-chenweihua：与 approval 页 updateCounts 同源（GET /workflow/task/counts）。
// userId 必须传 .user.userId（authStore.userInfo 结构是 { user: { userId } }），不传后端按 null 过滤全 0
async function loadTodoBadge() {
  try {
    const userId = String(authStore.userInfo?.user?.userId ?? '');
    const res = await fetchApprovalCounts(userId || undefined);
    tabBadge.value.todo = Number(res.data?.todoCount) || 0;
  } catch {
    // 统计失败不阻塞页面，角标保持 0（与 approval 页角标 0 隐藏同款兜底）
  }
}
// 悬浮按钮拖动逻辑
// 开始拖动
// 拖动中
// 结束拖动
// 监听全局鼠标事件
const onMouseUp = () => {};
onMounted(() => {
  window.addEventListener('mouseup', onMouseUp);
  // 20261118-chenweihua：从应用新窗口切回本页时刷新常用应用排序（仅应用 tab 需要）
  window.addEventListener('focus', onWindowFocus);
  loadTodoBadge();
  loadApps();
  loadFavFlows();
  loadHotApps();
  // 20261120-chenweihua：深浅色已在 themeMode 里按 themeStore.darkMode 派生，这里只初始化自定义主色
  customColor.value = localStorage.getItem('custom_color') || '#2D5BFF';
});
onBeforeUnmount(() => {
  window.removeEventListener('mouseup', onMouseUp);
  window.removeEventListener('focus', onWindowFocus);
});
const radiusMap = ref({ small: '8px', medium: '12px', large: '16px' });
const cardStyle = computed(() => ({
  background: themeMode.value === 'dark' ? '#1e1e1e' : '#fff',
  borderColor: themeMode.value === 'dark' ? '#333' : '#E5E6EB',
  borderRadius: radiusMap.value[round.value]
}));
// 20261118-chenweihua：首页/待办嵌的是完整原页（自带白卡片，同 start 页 TableSiderLayout），
// 容器必须用系统灰底 bg-layout（rgb(var(--layout-bg-color))，暗色随主题变量自动切换）、无边框；
// 20261119-chenweihua：贴边嵌页 home/im/todo 内边距统一全 0——待办原「上下保持 16」与 bodyStyle
// 叠加成上下两条灰带，按用户要求去掉；白卡片容器只用于应用/通知 tab，否则嵌页白上叠白
const mainStyle = computed(() => {
  // 20261119-chenweihua：消息/待办同首页贴边（嵌页自带画布底色或白卡片，容器不再留白）
  if (tab.value === 'home' || tab.value === 'im' || tab.value === 'todo') {
    return { background: 'rgb(var(--layout-bg-color))', border: 'none', padding: '0', width: '100%' };
  }
  return [cardStyle.value, tab.value !== 'app' ? { width: '100%' } : null];
});
// 20261118-chenweihua：body 外留白按 tab 分流（需求）：应用 12px、通知保持 .body 默认 16px；
// 20261119-chenweihua：home/im/todo 贴边嵌页统一 0（待办原上下 16 与 mainStyle 叠加成上下灰带，已去掉）
const bodyStyle = computed(() => {
  if (tab.value === 'home' || tab.value === 'im' || tab.value === 'todo') return { padding: '0' };
  if (tab.value === 'app') return { padding: '12px' };
  return null;
});
function setTheme(mode) {
  // 20261120-chenweihua：主题开关收口到 theme store，与顶栏切换/后端保存同一条链路；
  // 原来写 themeMode + localStorage 'theme_mode'（themeMode 现为派生值，不可写）
  themeStore.setThemeScheme(mode);
}
function handleColorChange() {
  localStorage.setItem('custom_color', customColor.value);
}
// ==================== 应用 tab：分类 + 全部应用（真实数据） ====================
// 20261118-chenweihua：数据源与 /wecom/apps-standalone 完全一致（分类树 + 启用应用精简列表），
// 分类下应用数为 0 不显示，名称后带 "(n)"；右侧默认全部应用，点分类过滤，多时分页
const appsLoading = ref(false);
const appList = ref([]); // 原始 App 记录：点击走 openAppInNewWindow 统一解析链接并记录点击
const appCats = ref([]); // { id, name, count }，只保留有应用的分类
const activeCate = ref(''); // '' = 全部
const appPage = ref(1);
// 20261122-chenweihua：每页条数不再固定 12——按 main.content 剩余可视高度动态算「列数×行数」，
// 宫格还能往下铺就不分页，只有真放不下的应用才进下一页（用户要求，见 measurePageSize）
const appPageSize = ref(12); // 测量前的兜底值，应用 tab 首帧测量后即被真实容量覆盖
const contentRef = ref(null); // main.content：可视高度基准
const allGridRef = ref(null); // 全部应用宫格：量宽度算列数、量顶部位置算剩余高度
// 宫格几何常量（与样式区 .app-grid 第二条规则一致）：固定列宽 300、间距 10；
// 分页条占位 = .app-pager 上外边距 16 + NPagination 项高 28
const GRID_GAP = 10;
const GRID_COL = 300;
const PAGER_H = 44;

async function loadApps() {
  appsLoading.value = true;
  try {
    const [treeRes, appRes] = await Promise.all([fetchGetAppClassifyTree(), fetchGetAppSimpleList()]);
    // request 封装已 unwrap 外壳：appRes.data 正常是裸数组，兼容 { data: [] } 包裹形态
    const rawApps = Array.isArray(appRes.data) ? appRes.data : appRes.data?.data || [];
    appList.value = rawApps;
    // 20261118-chenweihua：分类可能直接挂在根节点上（/app-admin 左树就是单层），拍平必须连根节点自身一起收，
    // 与 wecom-apps 的 flattenClassifyTree 同规则；只取 children 会漏掉全部分类
    const nodes = [];
    const walk = list => {
      for (const n of list || []) {
        if (n && n.id !== undefined && n.id !== null) {
          nodes.push(n);
          if (n.children?.length) walk(n.children);
        }
      }
    };
    walk(treeRes.data);
    // 只留 showInApps=1 且挂了应用的分类
    appCats.value = nodes
      .filter(c => String(c.showInApps) === '1')
      .map(c => {
        const id = String(c.id);
        return {
          id,
          name: c.groupName || c.classifyName || c.classifyCode || '',
          // appGroup 是逗号分隔分类 id，与 wecom-apps 同款归组规则
          count: rawApps.filter(a =>
            String(a.appGroup || '')
              .split(',')
              .map(s => s.trim())
              .includes(id)
          ).length
        };
      })
      .filter(c => c.count > 0);
  } catch {
    // 加载失败保持空态，不阻塞页面其它 tab
  } finally {
    appsLoading.value = false;
  }
}

// 20261118-chenweihua：顶栏搜索词（同 apps-standalone 搜索框），与分类过滤叠加生效
const appSearch = ref('');
// 当前分类 + 搜索词下的应用（'' = 全部；搜索匹配名称/描述，同 apps-standalone 口径）
const filteredApps = computed(() => {
  const q = appSearch.value.trim().toLowerCase();
  return appList.value.filter(a => {
    if (
      activeCate.value &&
      !String(a.appGroup || '')
        .split(',')
        .map(s => s.trim())
        .includes(activeCate.value)
    )
      return false;
    if (q && !`${a.appName || ''} ${a.appDescription || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
});
// 搜索词变化回到第一页，避免停在新结果不存在的页码
watch(appSearch, () => {
  appPage.value = 1;
});
// 当前页切片：数据一次拉全（精简接口无分页参数），前端按动态容量切片分页
const pagedApps = computed(() => {
  const start = (appPage.value - 1) * appPageSize.value;
  return filteredApps.value.slice(start, start + appPageSize.value);
});

// 20261118-chenweihua：同 apps-standalone selectCategory——再点已选中分类取消筛选回「全部」
function selectCate(id) {
  activeCate.value = activeCate.value === id ? '' : id;
  appPage.value = 1; // 换分类回到第一页，避免停在新列表不存在的页码
}

// 20261118-chenweihua：点「全部应用」标题回到全量——清分类+清搜索（需求：标题也要能点）
function showAllApps() {
  activeCate.value = '';
  appSearch.value = '';
  appPage.value = 1;
}

// 20261118-chenweihua：图标是否为图片地址（http(s)://、站内绝对路径、data:image）——与 wecom-apps 同规则。
// 图片地址走 <img> 铺满圆角块，本地图标名走 SmartIcon 主题色底衬白图标
function isImgIcon(icon) {
  return typeof icon === 'string' && /^(https?:\/\/|\/|data:image)/.test(icon);
}

// 点击应用：与 /app-admin、/wecom 宫格同一入口打开（链接解析规则收口在 app-link）
function handleAppClick(app) {
  if (!openAppInNewWindow(app)) {
    window.$message?.warning('应用未配置可访问的链接地址');
  }
}

// ==================== 应用 tab 右侧：我收藏的流程 ====================
// 20261118-chenweihua：与 /workflow/workflow/start 收藏 tab 同源（kind=favorite），
// 点行即发起流程，发起规则（事项指南/引导/直接发起）与 start 页 handleStartFlow 完全一致
const favLoading = ref(false);
const favFlows = ref([]);
async function loadFavFlows() {
  favLoading.value = true;
  try {
    const res = await fetchLoadProcs({ kind: 'favorite', page: 1, size: 20 });
    // 接口兼容两种返回形态：{ list, total } 包裹或裸数组（同 start 页收藏列表取数）
    favFlows.value = Array.isArray(res.data) ? res.data : res.data?.list || [];
  } catch {
    // 加载失败保持空态，不阻塞页面其它区域
  } finally {
    favLoading.value = false;
  }
}
// 防重入：同一流程发起请求未返回前忽略连点（同 start 页 startingIds 机制）
const startingIds = ref(new Set());
async function handleFavClick(flow) {
  const flowId = String(flow.id);
  if (startingIds.value.has(flowId)) return;
  startingIds.value.add(flowId);
  try {
    let helpEnabled = false;
    try {
      helpEnabled = await isHelpEnabled(flowId);
    } catch {
      helpEnabled = false;
    }
    // 20261118-chenweihua：收藏流程统一在新浏览器窗口打开（需求），不再 router.push 占用当前页
    // 启用事项指南：新窗口开帮助预览页，procKey 必带（后端发起强依赖），_full=1 全屏不套后台框架
    if (helpEnabled) {
      const q = new URLSearchParams({
        definitionId: flowId,
        name: flow.name ?? '',
        procKey: String(flow.key ?? ''),
        _full: '1'
      });
      window.open(`/workflow/workflow/hall-config/preview?${q.toString()}`, '_blank');
      return;
    }
    // 引导发起启用：新窗口开引导页，_full=1 全屏不套后台框架（同新窗口惯例）
    if (Number(flow.bootCreateStatus) === 1) {
      window.open(`/workflow/guide/${flow.id}?_full=1`, '_blank');
      return;
    }
    // 传统模式：直接调发起接口，成功后新开页进入办理详情（保留当前页上下文）
    const res = await fetchStartProcess({
      procId: flow.id ?? '',
      procKey: flow.key ?? undefined,
      title: flow.name,
      urgency: flow.defaultUrgency || 'general'
    });
    window.$message?.success('流程发起成功');
    if (res.data?.instId) {
      const instanceId = res.data.instId;
      // definitionId 用返回的 procId（model_xxx:2:yyy 格式），不是流程定义 id
      const definitionId = res.data.procId || flow.id;
      window.open(
        `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}` +
          `?instanceId=${encodeURIComponent(instanceId)}` +
          `&procId=${encodeURIComponent(definitionId)}` +
          `&stepId=&taskId=&view=true`,
        '_blank'
      );
    }
  } catch {
    window.$message?.error('流程发起失败');
  } finally {
    startingIds.value.delete(flowId);
  }
}
const msgFullList = ref([
  {
    id: 1,
    title: '合同审批提醒',
    desc: '请尽快处理XX科技合同审批流程',
    source: 'OA系统',
    time: '1小时前',
    isNew: true
  },
  { id: 2, title: '请假申请通知', desc: '张三提交了新的请假申请', source: 'HR系统', time: '2小时前', isNew: true },
  { id: 3, title: '采购订单创建', desc: '采购订单PO-20260406已创建', source: '采购系统', time: '3小时前', isNew: true }
]);
// 20261119-chenweihua：消息搜索关键词，空串 = 不过滤
const msgKeyword = ref('');
// 20261119-chenweihua：按标题/描述/来源做不区分大小写的包含匹配；
// 关键词为空直接返回原数组，不做无谓的遍历拼接
const filteredMsgList = computed(() => {
  const kw = msgKeyword.value.trim().toLowerCase();
  if (!kw) return msgFullList.value;
  return msgFullList.value.filter(item => `${item.title}${item.desc}${item.source}`.toLowerCase().includes(kw));
});
// 20261118-chenweihua：常用应用 = 当前用户点击次数前 6（后端按 click_nums 倒序返回）。
// 点击记录统一在 app-link 的 openAppInNewWindow 里上报，这里只负责取数展示
const hotLoading = ref(false);
const hotApps = ref([]);
// 20261118-chenweihua：silent=true 静默刷新——不置 hotLoading，NSpin 遮罩不出现。
// 此前聚焦刷新会亮遮罩盖住宫格，吞掉回到页面后的第一次点击（表现为"第一次点只变排序、不打开应用"）
async function loadHotApps(silent = false) {
  if (!silent) hotLoading.value = true;
  try {
    const res = await fetchGetRecentlyUsedApp();
    // request 封装已 unwrap 外壳：正常是 { data: [], totalCount }，兼容裸数组形态
    const raw = Array.isArray(res.data) ? res.data : res.data?.data || [];
    hotApps.value = raw.slice(0, 6);
  } catch {
    // 加载失败保持空态，不阻塞页面其它区域
  } finally {
    if (!silent) hotLoading.value = false;
  }
}
// 点应用在新窗口打开，回到本页（window 重新聚焦）时静默刷新排序，刚点过的应用及时排前且不挡点击
function onWindowFocus() {
  if (tab.value === 'app') loadHotApps(true);
}

// ==================== 20261122-chenweihua：全部应用动态分页容量 ====================
// 需求：宫格底部还没到 main.content 卡片底部时，剩余应用不进分页——每页容量 = 列数 × 剩余高度可容纳行数。
// 全部用真实 DOM 测量（常用应用面板高度、顶栏高度、卡片内边距都随数据/宽度变化，不写死偏移）
function measurePageSize() {
  const content = contentRef.value;
  const grid = allGridRef.value;
  // 应用 tab 未渲染（v-if）时不测量，切回时由 watch 触发
  if (tab.value !== 'app' || !content || !grid) return;
  const cs = getComputedStyle(content);
  // 宫格顶到 content 内容区底的可用高度：rect 差值补 scrollTop（content 可滚动，滚动量不影响容量），
  // 扣底内边距；borderTop 修正「rect 含边框、clientHeight 不含」的差值
  const gridTop =
    grid.getBoundingClientRect().top -
    content.getBoundingClientRect().top -
    Number.parseFloat(cs.borderTopWidth) +
    content.scrollTop;
  const available = content.clientHeight - Number.parseFloat(cs.paddingBottom) - gridTop;
  // 列数按固定列宽 300 + 间距 10 推算（auto-fill 同款公式），至少 1 列
  const cols = Math.max(1, Math.floor((grid.clientWidth + GRID_GAP) / (GRID_COL + GRID_GAP)));
  // 行高取 grid 实际行高（计算样式返回已用像素值，含同行最高卡片；常规 78 = 图标 44 + padding 32 + 边框 2），
  // 空宫格返回 none 时兜底 78
  const itemH = Number.parseFloat(getComputedStyle(grid).gridTemplateRows) || 78;
  const fitRows = h => Math.max(1, Math.floor((h + GRID_GAP) / (itemH + GRID_GAP)));
  let size = cols * fitRows(available);
  // 全部应用放不下 → 预留分页条高度重算，保证分页条也落在卡片内、不产生滚动；
  // size 只减不增，「是否显示分页条」的判断（length > size）不会来回振荡
  if (filteredApps.value.length > size) size = cols * fitRows(available - PAGER_H);
  appPageSize.value = size;
  // 容量变化后夹紧当前页码，避免停在切片为空的页
  const maxPage = Math.max(1, Math.ceil(filteredApps.value.length / size));
  if (appPage.value > maxPage) appPage.value = maxPage;
}
// tab 切到应用、常用应用行数变化（上方占位变）、过滤结果数量变化（分页条显隐）后，等 DOM 更新再测量
watch([tab, () => hotApps.value.length, () => filteredApps.value.length], () => nextTick(measurePageSize));
// 窗口缩放 / 右侧栏显隐引起 content 尺寸变化时重算（ResizeObserver 覆盖所有来源，无需监听 window.resize）
let gridRO = null;
onMounted(() => {
  gridRO = new ResizeObserver(measurePageSize);
  if (contentRef.value) gridRO.observe(contentRef.value);
});
onBeforeUnmount(() => {
  gridRO?.disconnect();
});
</script>

<template>
  <!-- 20261120-chenweihua：home/im 两 tab 头部作独立圆角卡片（head-card，见样式区注释），其余 tab（含应用）原样 -->
  <!--
 20261120-chenweihua：本页 script 为纯 JS（无 lang="ts"），模板表达式不得出现 TS as 断言
       （否则浏览器报 SyntaxError: Unexpected identifier 'as'）；键盘可达性统一 $event.currentTarget?.click()（可选链保护） 
-->
  <div class="app-center" :class="[themeMode, { 'head-card': tab === 'home' || tab === 'im' }]">
    <!-- 可拖动的主题设置悬浮按钮 -->
    <div
      v-if="false"
      ref="dragRef"
      class="theme-switch-float"
      role="button"
      tabindex="0"
      @click="showThemePanel = !showThemePanel"
      @mousedown="startDrag"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"></circle>
        <path
          d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"
        ></path>
      </svg>
    </div>
    <!-- 主题设置面板 -->
    <div v-if="false" class="theme-panel" :class="{ show: showThemePanel }">
      <div class="theme-header">主题设置</div>
      <div class="theme-item">
        <label>模式</label>
        <div class="theme-modes">
          <div
            class="mode-item"
            :class="{ act: themeMode === 'light' }"
            role="button"
            tabindex="0"
            @click="setTheme('light')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            ☀️ 浅色
          </div>
          <div
            class="mode-item"
            :class="{ act: themeMode === 'dark' }"
            role="button"
            tabindex="0"
            @click="setTheme('dark')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            🌙 深色
          </div>
        </div>
      </div>
      <div class="theme-item">
        <label>主题色</label>
        <div class="color-picker-row">
          <input v-model="customColor" type="color" class="color-picker" @change="handleColorChange" />
          <span class="color-value">{{ customColor }}</span>
        </div>
      </div>
      <div class="theme-item">
        <label>圆角风格</label>
        <div class="radius-options">
          <div
            class="r-item"
            :class="{ act: round === 'small' }"
            role="button"
            tabindex="0"
            @click="round = 'small'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            小
          </div>
          <div
            class="r-item"
            :class="{ act: round === 'medium' }"
            role="button"
            tabindex="0"
            @click="round = 'medium'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            中
          </div>
          <div
            class="r-item"
            :class="{ act: round === 'large' }"
            role="button"
            tabindex="0"
            @click="round = 'large'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            大
          </div>
        </div>
      </div>
    </div>
    <!-- 消息弹窗 -->
    <div
      class="msg-modal-overlay"
      :class="{ show: showMsgModal }"
      role="button"
      tabindex="0"
      @click="showMsgModal = false"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <div class="msg-modal" :style="cardStyle" @click.stop>
        <div class="msg-modal-header">
          <h3>系统消息</h3>
          <button class="msg-close" @click="showMsgModal = false">✕</button>
        </div>
        <div class="msg-modal-body">
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">合同审批待处理</div>
            <div class="msg-time">10分钟前</div>
          </div>
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">请假申请已通过</div>
            <div class="msg-time">35分钟前</div>
          </div>
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">系统将于凌晨2点维护</div>
            <div class="msg-time">2小时前</div>
          </div>
        </div>
      </div>
    </div>
    <!-- 顶部导航 -->
    <!-- 20261118-chenweihua：头部背景改透明与页面底色融合；borderColor 保留，供底部浅色分隔线取色 -->
    <header class="header" :style="{ borderColor: themeMode === 'dark' ? '#333' : '#E5E6EB' }">
      <!--
        20261119-chenweihua：左槽同步显示顶栏的应用按钮（九点）——AppLauncher 自带 pos 匹配守卫，
        仅当菜单配置 pos=left（即顶栏左侧按钮显示）时这里才渲染；按钮显示逻辑与弹框内容零改动
      -->
      <div class="header-left h-full flex-y-center">
        <AppLauncher position="left" />
      </div>
      <div class="header-center">
        <div class="segment" :style="{ background: themeMode === 'dark' ? '#2a2a2a' : '#F5F7FA' }">
          <!-- 首页标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'home' }"
            role="button"
            tabindex="0"
            @click="tab = 'home'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            首页
            <div v-if="tabBadge.home > 0" class="seg-badge">{{ tabBadge.home }}</div>
          </div>
          <!-- 应用标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'app' }"
            role="button"
            tabindex="0"
            @click="tab = 'app'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            应用
            <div v-if="tabBadge.app > 0" class="seg-badge">{{ tabBadge.app }}</div>
          </div>
          <!-- 通知标签 - 带角标（20261119-chenweihua：原「消息」tab 改名「通知」，内容不动） -->
          <div
            class="seg-item"
            :class="{ active: tab === 'msg' }"
            role="button"
            tabindex="0"
            @click="tab = 'msg'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            通知
            <div v-if="tabBadge.msg > 0" class="seg-badge">{{ tabBadge.msg }}</div>
          </div>
          <!--
            20261119-chenweihua：新增「消息」tab——点它嵌入 /wecom 左侧「消息」导航同款整页组件；
            角标与该导航同源（IM 会话未读总数）
          -->
          <div
            class="seg-item"
            :class="{ active: tab === 'im' }"
            role="button"
            tabindex="0"
            @click="tab = 'im'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            消息
            <div v-if="systemDesignStore.totalUnread > 0" class="seg-badge">{{ systemDesignStore.totalUnread }}</div>
          </div>
          <!-- 待办标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'todo' }"
            role="button"
            tabindex="0"
            @click="tab = 'todo'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            待办
            <div v-if="tabBadge.todo > 0" class="seg-badge">{{ tabBadge.todo }}</div>
          </div>
        </div>
      </div>
      <div class="header-right">
        <span :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }"></span>
        <!--
          20261119-chenweihua：全局顶栏右侧操作区原样搬入（global-header 的原 div），
          内层沿用顶栏的 flex-y-center 无间距排布，按钮间距/样式与顶栏完全一致
        -->
        <div class="h-full flex-y-center justify-end">
          <TenantSelect v-if="!appStore.isMobile" v-model:value="tenantId" class="mr-12px w-150px" />
          <!--
 20261119-chenweihua：本页搜索按钮点击后新浏览器标签页打开门户搜索页（用户要求）；
            顶栏实例不传 new-tab，保持同标签页跳转
          -->
          <GlobalSearch v-if="themeStore.header.globalSearch.visible && !appStore.isMobile" new-tab />
          <MessageButton />
          <FullScreen v-if="!appStore.isMobile" :full="isFullscreen" @click="toggle" />
          <UserAvatar />
          <AppLauncher v-if="showRightApp" position="right" />
        </div>
      </div>
    </header>
    <div class="body" :style="bodyStyle">
      <!-- 20261118-chenweihua：容器样式按 tab 分流——应用/消息白卡片 cardStyle，首页/待办系统灰底（同 start 页），见 mainStyle -->
      <main ref="contentRef" class="content" :style="mainStyle">
        <!--
          20261118-chenweihua：首页 = /wecom/workbench 工作台原页嵌入，
          统计卡片/常用应用/待办提醒等全部由工作台组件自带，不再维护一份 mock
        -->
        <div v-if="tab === 'home'">
          <WorkbenchPage />
        </div>
        <!-- 应用页面 -->
        <div v-if="tab === 'app'">
          <div class="panel">
            <div class="panel-head">
              <h2 :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">常用应用</h2>
              <p :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">按点击次数展示前 6 个</p>
            </div>
            <!-- 20261118-chenweihua：真实常用应用（用户点击次数前6），图标/点击打开规则与下方全部应用一致 -->
            <NSpin :show="hotLoading">
              <div class="app-grid">
                <div
                  v-for="item in hotApps"
                  :key="item.id"
                  class="app-item"
                  :style="cardStyle"
                  role="button"
                  tabindex="0"
                  @click="handleAppClick(item)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div
                    class="app-icon"
                    :style="
                      isImgIcon(item.webIcon || item.appIcon) ? undefined : { background: customColor, color: '#fff' }
                    "
                  >
                    <img v-if="isImgIcon(item.webIcon || item.appIcon)" :src="item.webIcon || item.appIcon" alt="" />
                    <SmartIcon v-else :icon="item.webIcon || item.appIcon" :size="22" inherit-color />
                  </div>
                  <div class="info">
                    <div class="name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                      {{ item.appName }}
                    </div>
                    <div class="desc" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                      {{ item.appDescription }}
                    </div>
                  </div>
                </div>
              </div>
              <NEmpty
                v-if="!hotLoading && hotApps.length === 0"
                description="暂无常用应用，点击任意应用后自动记录"
                style="padding: 40px 0"
              />
            </NSpin>
          </div>
          <div class="panel" style="margin-top: 40px">
            <!--
              20261118-chenweihua：左栏分类删除后，分类胶囊+搜索并入全部应用顶栏，
              内容/样式与 /wecom/apps-standalone 的 apps-header 一致；再点已选分类回「全部」
            -->
            <div class="apps-header">
              <!-- 20261118-chenweihua：标题可点，点击清分类+清搜索回到全量应用 -->
              <div
                class="apps-title"
                role="button"
                tabindex="0"
                title="点击查看全部应用"
                @click="showAllApps"
                @keydown.enter.prevent="showAllApps"
                @keydown.space.prevent="showAllApps"
              >
                <WecomIcon name="grid" :size="18" color="rgb(var(--primary-color))" />
                <span :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">全部应用</span>
                <span class="apps-count">{{ appList.length }}</span>
              </div>
              <div class="cats-scroll">
                <div class="apps-categories">
                  <button
                    v-for="c in appCats"
                    :key="c.id"
                    type="button"
                    class="cat-pill"
                    :class="{ active: activeCate === c.id }"
                    @click="selectCate(c.id)"
                  >
                    <span>{{ c.name }}({{ c.count }})</span>
                  </button>
                </div>
              </div>
              <div class="apps-header-right">
                <div class="apps-search">
                  <WecomIcon name="search" :size="14" color="#bbb" />
                  <input v-model="appSearch" type="text" placeholder="搜索应用名称..." class="search-input" />
                  <button v-if="appSearch" type="button" class="search-clear" @click="appSearch = ''">✕</button>
                </div>
              </div>
            </div>
            <!--
              20261118-chenweihua：真实应用数据（/app-admin 精简列表），默认全部、点顶栏分类胶囊过滤；
              图标规则同 /wecom/apps-standalone：图片地址铺满圆角块，本地图标名用主题色底衬白图标
            -->
            <NSpin :show="appsLoading">
              <div ref="allGridRef" class="app-grid">
                <div
                  v-for="item in pagedApps"
                  :key="item.id"
                  class="app-item"
                  :style="cardStyle"
                  role="button"
                  tabindex="0"
                  @click="handleAppClick(item)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div
                    class="app-icon"
                    :style="
                      isImgIcon(item.webIcon || item.appIcon) ? undefined : { background: customColor, color: '#fff' }
                    "
                  >
                    <img v-if="isImgIcon(item.webIcon || item.appIcon)" :src="item.webIcon || item.appIcon" alt="" />
                    <SmartIcon v-else :icon="item.webIcon || item.appIcon" :size="22" inherit-color />
                  </div>
                  <div class="info">
                    <div class="name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                      {{ item.appName }}
                    </div>
                    <div class="desc" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                      {{ item.appDescription }}
                    </div>
                  </div>
                </div>
              </div>
              <NEmpty v-if="!appsLoading && filteredApps.length === 0" description="暂无应用" style="padding: 40px 0" />
              <!-- 精简接口一次拉全、前端按动态容量切片分页，超过一页才显示分页条 -->
              <div v-if="filteredApps.length > appPageSize" class="app-pager">
                <NPagination v-model:page="appPage" :page-size="appPageSize" :item-count="filteredApps.length" />
              </div>
            </NSpin>
          </div>
        </div>
        <!-- 消息页面 -->
        <div v-if="tab === 'msg'">
          <div class="panel">
            <div class="msg-tabs">
              <div
                class="mt"
                :class="{ act: msgTab === 'all' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'all'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                全部
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'notice' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'notice'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                公告
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'approve' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'approve'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                审批
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'notify' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'notify'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                通知
              </div>
              <!--
 20261119-chenweihua：消息搜索框，与分类 tab 同行靠右，
                   输入即按标题/描述/来源实时过滤下方列表 
-->
              <input v-model="msgKeyword" class="msg-search" type="text" placeholder="搜索消息" />
            </div>
            <div class="msg-list">
              <!--
 20261119-chenweihua：msg-full-item 紧凑单行样式只作用于本消息列表，
                   不波及消息弹窗里共用 .msg-item 的条目 
-->
              <div v-for="item in filteredMsgList" :key="item.id" class="msg-item msg-full-item" :style="cardStyle">
                <div class="msg-content">
                  <div class="msg-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                    {{ item.title }}
                  </div>
                  <div class="msg-desc" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
                    {{ item.desc }}
                  </div>
                  <div class="msg-bottom">
                    <span
                      class="msg-source-badge"
                      :style="{
                        background: themeMode === 'dark' ? '#333' : '#F5F7FA',
                        color: themeMode === 'dark' ? '#ccc' : '#86909C'
                      }"
                    >
                      来源：{{ item.source }}
                    </span>
                    <span class="msg-time" :style="{ color: themeMode === 'dark' ? '#777' : '#C9CDD4' }">
                      {{ item.time }}
                    </span>
                  </div>
                </div>
                <div v-if="item.isNew" class="msg-badge">新</div>
              </div>
              <!-- 20261119-chenweihua：搜索无结果时的空态提示（NEmpty 为本页已引入组件） -->
              <NEmpty v-if="!filteredMsgList.length" description="暂无匹配消息" />
            </div>
          </div>
        </div>
        <!--
          20261118-chenweihua：待办页面 = /workflow/workflow/approval 原页嵌入，
          6 个子 tab 与角标全部由组件自带，不再维护一份 mock 表格
        -->
        <!--
          20261118-chenweihua：包裹层必须补 height:100% 接通高度链——approval 页根 NLayout 用 h-full
          （百分比高度），父级无定高时失效，layout 高度退化为子内容自然高：侧栏展开时被分类树撑开、
          收起后只剩 tab 行高，flex-height 表格随之塌缩。main.content 是定高 flex 项，此处 100% 可解析
        -->
        <!--
          20261119-chenweihua：消息 tab 嵌入 /wecom 组件（默认即消息子 tab），
          与点 /wecom 左侧「消息」导航后同组件同状态；im-embed 定高接通其内部高度链。
          no-side-nav：嵌入时不渲染左侧导航条（用户要求），外壳走既有 .no-side-nav 适配
          20261120-chenweihua：v-if 改 v-show（用户要求立即打开）：原先每次切换销毁重建，
          等异步 chunk + IM 初始化；现进页面一次挂载常驻、后台完成初始化，切 tab 只切显隐零等待
        -->
        <div v-show="tab === 'im'" class="im-embed">
          <WecomPage no-side-nav />
        </div>
        <div v-if="tab === 'todo'" class="todo-embed">
          <ApprovalPage />
        </div>
      </main>
      <aside
        v-if="tab === 'app'"
        class="right"
        :style="{
          background: themeMode === 'dark' ? '#161616' : '#fff',
          borderColor: themeMode === 'dark' ? '#333' : '#E5E6EB'
        }"
      >
        <!--
          20261118-chenweihua：「我的待办」改为「我收藏的流程」，与 start 页收藏 tab 同源，
          点行发起流程（事项指南/引导/直接发起规则与 start 页一致）
        -->
        <div class="right-box" :style="{ background: themeMode === 'dark' ? '#222' : '#F9FAFB' }">
          <div class="box-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">我收藏的流程</div>
          <NSpin :show="favLoading">
            <div v-if="favFlows.length" class="simple-list">
              <div
                v-for="flow in favFlows"
                :key="flow.id"
                class="simple-item fav-item"
                role="button"
                tabindex="0"
                @click="handleFavClick(flow)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <span class="text" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">{{ flow.name }}</span>
                <span class="meta" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                  {{ flow.categoryName }}
                </span>
              </div>
            </div>
            <NEmpty v-else-if="!favLoading" description="暂无收藏流程" size="small" style="padding: 12px 0" />
          </NSpin>
        </div>
        <div
          class="right-box"
          style="margin-top: 20px"
          :style="{ background: themeMode === 'dark' ? '#222' : '#F9FAFB' }"
        >
          <div class="box-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">集团公告</div>
          <div class="notice" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
            <div>2026 年度系统升级通知</div>
            <div>新增「数据大屏」应用</div>
            <div>权限中心 4/10 维护公告</div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.app-center {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
  overflow: hidden;
  /* 20261118-chenweihua：外层容器四角加圆角（overflow:hidden 已有，头部/子元素不会溢出圆角） */
  border-radius: 12px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.app-center.dark {
  background: #121212;
}
/* 20261120-chenweihua：首页/消息两 tab 头部独立圆角卡片（用户要求，应用 tab 明确不动）：容器换系统灰底
   （与嵌页画布同色，圆角缺口露灰），header 自身取主题面板色 + 四角 12px 圆角 + 去底部灰线；
   其它 tab 保持原白容器+上圆角+底部分隔线。置于 .app-center.dark 之后，同特异性覆盖深色容器底 */
.app-center.head-card {
  background: rgb(var(--layout-bg-color));
}
.app-center.head-card .header {
  background: var(--surface-bg-color);
  border-radius: 12px;
  border-bottom: none;
}
/* 消息弹窗遮罩 */
.msg-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 998;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.msg-modal-overlay.show {
  opacity: 1;
  pointer-events: auto;
}
/* 弹窗内容 */
.msg-modal {
  width: 360px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
}
.msg-modal-header {
  padding: 14px 16px;
  border-bottom: 1px solid #e5e6eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.dark .msg-modal-header {
  border-color: #333;
}
.msg-modal-header h3 {
  font-size: 16px;
  font-weight: 500;
}
.msg-close {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  color: inherit;
}
.msg-modal-body {
  padding: 12px;
  overflow-y: auto;
}
.msg-item {
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: rgba(0, 0, 0, 0.03);
}
.dark .msg-item {
  background: rgba(255, 255, 255, 0.05);
}
.msg-item .msg-title {
  font-size: 14px;
  margin-bottom: 4px;
}
.msg-item .msg-time {
  font-size: 12px;
  color: var(--text-3);
}
/* 主题面板 */
`n.theme-switch-float:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
}
`n.theme-panel.show {
  transform: translateY(0);
  opacity: 1;
  pointer-events: all;
}
`n.theme-header {
  font-weight: 500;
  margin-bottom: 12px;
}
.theme-item {
  margin-bottom: 12px;
}
.theme-item label {
  display: block;
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 6px;
}
.theme-modes,
.radius-options {
  display: flex;
  gap: 8px;
}
.mode-item,
.r-item {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  border-radius: 6px;
  font-size: 13px;
  background: #f2f2f2;
  cursor: pointer;
}
.dark .mode-item,
.dark .r-item {
  background: #2a2a2a;
}
.mode-item.act,
.r-item.act {
  background: #2d5bff;
  color: #fff;
}
/* 颜色选择器 */
.color-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.color-picker {
  width: 40px;
  height: 32px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.color-value {
  font-size: 12px;
  color: var(--text-2);
}
.dark .color-value {
  color: var(--text-4);
}
/* 头部 */
.header {
  /* 20261118-chenweihua：relative 作为 header-center 绝对定位基准，segment 才能在 header 内左右居中
     （此前无定位祖先，基准落到外层布局，视觉偏右） */
  position: relative;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* 20261119-chenweihua：左内边距改 0——左槽应用按钮贴页面最左、不留间距（用户要求）；
     中间胶囊绝对定位居中、右侧操作区靠右内边距撑住，二者都不受左内边距影响 */
  padding: 0 24px 0 0;
  flex-shrink: 0;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  /* 20261118-chenweihua：左右 24px 外边距去掉，与下方主体左右对齐；背景透明与页面底色融合；
     仅保留底部 1px 浅色线（颜色取内联 borderColor）与主体做区分 */
  margin: 0;
  background: transparent;
  border-bottom: 1px solid;
}
.header-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
}
/* 20261118-chenweihua：胶囊样式（同设计图）——外层浅灰全圆角胶囊，选中项白底胶囊+黑字加粗 */
.segment {
  display: flex;
  border-radius: 999px;
  padding: 4px;
  width: 380px;
}
.seg-item {
  flex: 1;
  /* flex 居中文字；角标改静态布局跟在文字右上，不再绝对定位 */
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 0;
  font-size: 14px;
  color: #4e5969;
  border-radius: 999px;
  cursor: pointer;
}
.dark .seg-item {
  color: var(--text-4);
}
.seg-item.active {
  background: #fff;
  color: #1d2129;
  font-weight: 600;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06);
}
.dark .seg-item.active {
  background: #333;
  color: #fff;
}
/* 标签角标样式 */
.seg-badge {
  /* 紧贴文字右上：flex 行内跟在文字后，上移半格形成右上角标视觉 */
  min-width: 16px;
  height: 16px;
  background: #f53f3f;
  color: #fff;
  font-size: 10px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  margin-left: 2px;
  transform: translateY(-6px);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}
/* 主体布局 */
.body {
  flex: 1;
  display: flex;
  overflow: hidden;
  /* 20261118-chenweihua：去掉 1587px/1440px 宽度上限与自动居中，内容区随整页宽度自适应（需求：tab 内容铺满整页） */
  width: 100%;
  /* 20261118-chenweihua：三列改卡片——四周内边距形成卡片外留白，gap 16px 为卡片间距；
     20261120-chenweihua：外留白按用户要求 16 改 12（仅本页 .body，各 tab 内联 padding 优先照旧） */
  padding: 12px;
  gap: 16px;
}
/* 20261118-chenweihua：仅本页嵌入的工作台实例微调主体留白（顶 12px、底 0，组件原值 0 0 8px）；
   :deep 只作用于本页 .body 后代，/wecom 独立页共用同组件不受影响 */
.body :deep(.workbench-body) {
  padding: 12px 0 0;
}
/* 20261118-chenweihua：待办嵌入层定高，接通 approval 页 h-full / flex-height 定高链（根因见模板注释） */
.todo-embed {
  height: 100%;
}
/* 20261119-chenweihua：待办嵌入实例内容区上下 6px、左右 10px（用户指定值）；
   Tab 的 pt-1 仍归零只留自身 padding。特异性高于原页 .approval-card :deep(.n-card-content)、
   全局 .n-card > .n-card-content 与 .pt-1，仅嵌入实例生效，/workflow 原页不变 */
.todo-embed :deep(.approval-card .n-card-content) {
  padding: 6px 10px;
}
.todo-embed :deep(.approval-tabs) {
  padding-top: 0;
}
/* 20261119-chenweihua：消息嵌入层定高（同 todo-embed）。嵌入实例传 no-side-nav，
   外壳自身高度已由 .no-side-nav 规则置 100%，只剩 .wecom-main 的 100vh 需改接嵌入容器；
   :deep 只作用于本页嵌入实例，/wecom 独立页不受影响 */
.im-embed {
  height: 100%;
}
/* 20261119-chenweihua：嵌入实例内容卡左右贴边、不留画布间距（用户要求），上下 12px 留白保留。
   选择器带上 .wecom-app.no-side-nav 同结构：外壳该规则补了 margin-left:12px，
   只有特异性不低于它才能压过；高度也一并收在这条规则里 */
.im-embed :deep(.wecom-app.no-side-nav .wecom-main) {
  height: calc(100% - 24px);
  margin-left: 0;
  margin-right: 0;
}
.content {
  flex: 1;
  /* 20261118-chenweihua：左右内边距 32px 改 16px，卡片化后作为卡片内边距 */
  padding: 16px;
  overflow-y: auto;
  /* 20261118-chenweihua：卡片化——背景/边框色/圆角取内联 cardStyle（与应用卡片同源），这里补四边边框与浅阴影 */
  border: 1px solid;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.right {
  width: 340px;
  /* 20261118-chenweihua：卡片化——单边分隔线改四边边框（颜色取内联 borderColor） */
  border: 1px solid;
  /* 20261118-chenweihua：卡片化后改四周 16px 内边距，内部灰底盒子不贴卡片边框 */
  padding: 16px;
  overflow-y: auto;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  /* 20261118-chenweihua：顶部外边距去掉（统一由 body 四周内边距提供），三卡片顶边对齐；圆角统一 12px */
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
/* 面板 */
.panel {
  /* 20261118-chenweihua：去掉 1440px 上限与自动居中，面板随内容区铺满整页宽 */
  margin: 0 0 24px;
}
/* 20261118-chenweihua：标题与副标题同一行显示（常用应用/全部应用两个面板头），基线对齐保证大小字号视觉齐平 */
.panel-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
}
.panel-head h2 {
  font-size: 20px;
  font-weight: 600;
}
.panel-head p {
  font-size: 13px;
}
/* 应用宫格 */
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
}
.app-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border: 1px solid #e5e6eb;
  cursor: pointer;
  transition:
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
/* 20261118-chenweihua：去掉 hover 上移 2px 的位移——元素在 mousedown/mouseup 之间移动
   会让快速点击落空（表现为"弹跳、点两次才打开"），hover 反馈只保留阴影 */
.app-item:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
}
.app-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
/* 20261118-chenweihua：图片图标铺满整个圆角块（同 /wecom/apps-standalone 规则） */
.app-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* 分页条右对齐，超过一页才渲染 */
.app-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.info {
  flex: 1;
}
.name {
  font-size: 14px;
  font-weight: 500;
}
.desc {
  font-size: 12px;
  margin-top: 2px;
}
/* 20261118-chenweihua：卡片宽度固定 300px（不随页面拉伸），列数由 auto-fill 按容器宽度自适应——
   页面够宽一行就排多个，不固定 3 列；
   20261122-chenweihua：分页容量改为按剩余高度动态测量（measurePageSize），不再固定 12 条/页 */
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, 300px);
  gap: 10px;
}
/* 统一行高列表 */
.simple-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.simple-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  padding: 4px 0;
}
.simple-item .text {
  font-weight: 400;
}
.simple-item .meta {
  font-size: 12px;
  white-space: nowrap;
}
/* 20261118-chenweihua：收藏流程行可点击发起，给出指针与悬浮反馈 */
.fav-item {
  cursor: pointer;
  border-radius: 6px;
  padding: 4px 6px;
  margin: 0 -6px;
}
.fav-item:hover {
  background: rgba(45, 91, 255, 0.06);
}
.fav-item .text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 消息页面 */
.msg-tabs {
  display: flex;
  /* 20261119-chenweihua：搜索框比 tab 文字高，同行元素改垂直居中对齐 */
  align-items: center;
  gap: 20px;
  margin-bottom: 16px;
  font-size: 14px;
}
.mt {
  color: var(--text-3);
  cursor: pointer;
}
.dark .mt {
  color: #aaa;
}
.mt.act {
  color: #2d5bff;
  font-weight: 500;
}
/* 20261119-chenweihua：消息搜索框。margin-left:auto 推到 tab 行最右；
   边框/圆角与消息卡片同款（1px #e5e6eb），聚焦转主题蓝；透明底随页面明暗主题 */
.msg-search {
  margin-left: auto;
  width: 180px;
  padding: 4px 10px;
  font-size: 13px;
  color: inherit;
  background: transparent;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
  outline: none;
}
.msg-search:focus {
  border-color: #2d5bff;
}
.dark .msg-search {
  border-color: #444;
}
.msg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.msg-item {
  padding: 14px;
  border: 1px solid #e5e6eb;
  position: relative;
}
.msg-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
}
.msg-desc {
  font-size: 13px;
  margin-bottom: 8px;
}
.msg-bottom {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}
.msg-source-badge {
  padding: 2px 6px;
  border-radius: 5px;
}
.msg-badge {
  position: absolute;
  right: 14px;
  top: 14px;
  background: #f53f3f;
  color: #fff;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 5px;
}
/* 20261119-chenweihua：消息列表条目紧凑化——原「标题/描述/来源+时间」三行卡片约 106px 高，
   改为单行横排约 35px（≈原高 1/3）：标题居左、描述居中弹性宽超出省略、来源+时间靠右，
   信息不丢失只压扁；同时去掉下边框线（其余三边保留）。
   选择器全部限定 .msg-full-item，消息弹窗里共用 .msg-item 的条目不受影响 */
.msg-full-item {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 20261120-chenweihua：按用户要求条目高度再小一点——上下内边距 6px → 4px */
  padding: 4px 14px;
  /* 20261120-chenweihua：清掉消息弹窗 .msg-item 规则泄漏到列表条目的 margin-bottom:8px，
     条目间距只由 .msg-list 的 gap 统一控制，避免双重间距把行距撑高 */
  margin-bottom: 0;
  /* 下边线去除（其余三边保留） */
  border-bottom: none;
}
/* 20261120-chenweihua：条目内「来源」徽标去掉上下内边距（左右保留），
   进一步压矮单行内容高度；选择器限定 .msg-full-item，消息弹窗里的徽标不受影响 */
.msg-full-item .msg-source-badge {
  padding: 0 6px;
}
/* 内容区撑满剩余宽度，内部三段横排；min-width:0 让描述可被压缩出省略号 */
.msg-full-item .msg-content {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  /* 20261120-chenweihua：IM 常驻挂载后其全局 im-module.scss 的 .msg-content border-bottom
     泄漏到本页通知条目（底部多一条线），这里显式去除；特异性高于全局规则，仅本页生效 */
  border-bottom: none;
}
.msg-full-item .msg-title {
  flex-shrink: 0;
  margin-bottom: 0;
}
.msg-full-item .msg-desc {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.msg-full-item .msg-bottom {
  flex-shrink: 0;
  gap: 8px;
}
/* 「新」角标改回正常流排在最右、随条目垂直居中；
   原 absolute(top:14px) 在 35px 矮条目里会溢出，且会盖住右侧时间 */
.msg-full-item .msg-badge {
  position: static;
  flex-shrink: 0;
}
/* 右侧面板 */
.right-box {
  border-radius: 12px;
  padding: 16px;
}
.box-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 12px;
}
.notice {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}
/* 20261118-chenweihua：全部应用顶栏——同 /wecom/apps-standalone apps-header 的内容与样式；
   左右 padding 由 content 卡片提供，这里仅保留下分隔线视觉 */
.apps-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
}
.dark .apps-header {
  border-color: #333;
}
.apps-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
  /* 标题不压缩，宽度不足时由分类标签区横向滚动承担 */
  flex-shrink: 0;
  /* 20261118-chenweihua：标题可点回全量，指针样式提示可交互 */
  cursor: pointer;
}
.apps-count {
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color));
  padding: 1px 8px;
  border-radius: 10px;
  line-height: 1.5;
}
.apps-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.apps-search {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--fill-2);
  border-radius: 8px;
  box-sizing: border-box;
  height: 32px;
  padding: 0 12px;
  width: 260px;
  flex-shrink: 0;
}
.dark .apps-search {
  background: #2a2a2a;
}
.apps-search:focus-within {
  background: #e8e9f0;
  box-shadow: 0 0 0 2px color-mix(in srgb, rgb(var(--primary-color)) 15%, transparent);
}
.dark .apps-search:focus-within {
  background: #333;
}
.search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  min-width: 0;
}
.dark .search-input {
  color: #eee;
}
.search-input::placeholder {
  color: var(--text-4);
}
.search-clear {
  border: none;
  background: transparent;
  color: var(--text-4);
  cursor: pointer;
  font-size: 12px;
  padding: 0 2px;
  line-height: 1;
}
.search-clear:hover {
  color: var(--text-3);
}
.cats-scroll {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.apps-categories {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  /* 上下留 4px，hover 时的边框/阴影不会被滚动容器裁掉 */
  padding: 4px 0;
}
.apps-categories::-webkit-scrollbar {
  display: none;
}
.cat-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  box-sizing: border-box;
  height: 32px;
  padding: 0 14px;
  border: 1.5px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
  color: var(--text-2);
  white-space: nowrap;
  font-weight: 500;
  transition:
    border-color 0.2s,
    color 0.2s,
    background-color 0.2s;
}
.dark .cat-pill {
  background: #1e1e1e;
  border-color: #333;
  color: #ccc;
}
.cat-pill:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.cat-pill.active {
  background: rgb(var(--primary-color));
  color: #fff;
  border-color: rgb(var(--primary-color));
}
/* ===== 20261120-chenweihua：暗色补齐 =====
   本页配色统一由 themeMode（= themeStore.darkMode）驱动，以下几处此前只给了亮色值，
   暗色下要么是亮色描边、要么阴影完全看不见。一律用 html.dark 前缀（仓库既定写法：
   写 :global(html.dark) 会被 scoped 编译丢掉后半段，直接写 html.dark 才保住选择器） */
html.dark .msg-item {
  /* 弹窗内条目与列表条目共用这条 1px 边框：列表有内联 cardStyle 覆盖色，
     弹窗条目没有，暗色下会露出 #e5e6eb 亮线 */
  border-color: #333;
}
html.dark .content,
html.dark .right {
  /* 两处卡片阴影是 4% 透明黑，在 #121212 底上完全不可见，暗色加深到 32% */
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.32);
}
html.dark .app-item:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
}
html.dark .msg-modal {
  /* 弹窗阴影保持原几何（0 10px 40px），只把亮度从 10% 提到 50% */
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
}
html.dark .fav-item:hover {
  /* 收藏行 hover 底原是 6% 主题色，暗底上几乎看不出来，提到 16% */
  background: rgba(45, 91, 255, 0.16);
}
</style>
