<script setup lang="ts">
/**
 * 20261114-chenweihua：思维导图（脑图）在线预览/编辑器 —— 全站唯一的脑图渲染通道。
 *
 * <p><b>定位</b>：统一预览弹窗（CascadeFilePreviewModal）里，当文件扩展名是 .xmind / .mind /
 * .mind.json / .mm 等导图格式时，由本组件用 simple-mind-map 内核渲染。它与 OnlyOffice /
 * pdf.js / Flyfish 平级，是级联链上独立的一档 —— 纯前端解析，不依赖后端转换服务。</p>
 *
 * <p><b>为什么按需加载</b>：simple-mind-map 内核（含 svg.js / jszip / xml-js）体积不小，
 * 而绝大多数文件不是脑图。因此本组件在 onMounted 里才动态 import 内核与样式，
 * 外层再用 defineAsyncComponent 包一层 —— 只有用户真点开一个脑图文件，这段 chunk 才会被下载，
 * 首屏与其它文件预览零负担。</p>
 *
 * <p><b>为什么编辑态还要再分一档</b>：官方那套完整编辑器（格式刷 / 富文本 / 拖拽 / 多选 /
 * 导出 / 搜索 / 滚动条……）全部由插件提供，插件版入口是包内的 {@code full.js}，
 * 比纯内核多出好几 MB。预览只要看图和缩放，用 {@code index.js} 就够；
 * 只有进了编辑态才升级到插件版。这样「看导图」不付编辑器的体积账。</p>
 *
 * <p><b>支持的格式</b>：
 * <ul>
 *   <li>.xmind —— 用内核自带的 parseXmindFile（jszip 解 content.json / content.xml）解析；</li>
 *   <li>.smm / .mind / .mind.json / .json —— simple-mind-map 原生导出数据（兼容 {root,...} 与直接节点树两种）；</li>
 *   <li>其余导图格式解析失败时 emit('error')，由级联链回落到下载兜底。</li>
 * </ul></p>
 *
 * <p><b>模式</b>：view（默认）= 只读，可缩放/拖拽/展开收起节点；edit = 可增删改节点，
 * 并挂载顶部工具栏 / 右侧样式栏 / 底部状态栏（对齐官方 demo 的操作面）。
 * 编辑后的落盘由父组件决定（本组件只负责渲染与产出字节），通过 emit('save', blob) 抛出。</p>
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { NSpin } from 'naive-ui';
import MindMapContextMenu from './MindMapContextMenu.vue';
import MindMapFooter from './MindMapFooter.vue';
import MindMapSidebar from './MindMapSidebar.vue';
import MindMapToolbar from './MindMapToolbar.vue';
// 20261126-chenweihua：小地图 SVG 含用户节点文本，v-html 前统一 DOMPurify 消毒（CI 危险汇点门禁要求）
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = withDefaults(
  defineProps<{
    /** 文件地址（blob: 或 http(s) 均可） */
    url: string;
    /** 展示名（含扩展名），决定走哪种解析器 */
    fileName?: string;
    /** 视图高度 */
    height?: string;
    /** view = 只读；edit = 可编辑 */
    mode?: 'view' | 'edit';
  }>(),
  { fileName: '', height: '100%', mode: 'view' }
);

const emit = defineEmits<{
  (e: 'error', reason?: string): void;
  /** 编辑模式下用户点保存，抛出与原文件同格式的字节 */
  (e: 'save', blob: Blob): void;
  /** 另存为副本（字节交给业务层新建文件） */
  (e: 'save-as', blob: Blob): void;
}>();

defineOptions({ name: 'MindMapPreview' });

const containerRef = ref<HTMLDivElement | null>(null);
/** 内核是否加载/渲染完成 */
const ready = ref(false);
/** 渲染失败（解析不了 / 字节取不到） */
const failed = ref(false);
/** 编辑模式下是否有未保存改动（仅作提示，不作为保存按钮可用条件） */
const dirty = ref(false);
/** 是否正在保存（防连点） */
const saving = ref(false);
/** 内核实例（shallowRef：子组件要读它，但不需要深响应式代理 svg.js 对象） */
const mindMapRef = shallowRef<any>(null);
/** 当前缩放比例（底部栏百分比显示） */
const scale = ref(1);
/** 画布状态统计（底部栏字数 / 节点数） */
const wordCount = ref(0);
const nodeCount = ref(0);
/** 格式刷是否激活 */
const painting = ref(false);
/** 右侧栏展开状态与当前页签 */
// 20261114-chenweihua：官方 demo 的右侧样式面板是默认展开的，
// 之前默认收起导致编辑态「看起来功能很少」，这里改为跟随 demo 直接展开。
const sidebarOpen = ref(true);
const sidebarTab = ref('nodeStyle');
/** 夜间模式 */
const darkMode = ref(false);
/** 顶部工具栏实例（右键菜单里的图片/图标/超链接等仍复用工具栏那套弹窗） */
const toolbarRef = ref<any>(null);
/** 剪贴板：内核的复制只给数据副本，粘贴要原样传回去 */
const clipData = ref<any>(null);

/**
 * 右键菜单状态。
 *
 * <p>内核把右键拆成两条事件：节点上是 node_contextmenu(e, node)，画布空白是 contextmenu(e)。
 * 两者都会冒泡，所以节点那一路必须置位这个标记，否则会连着弹两次菜单。</p>
 */
const contextMenu = ref<{ visible: boolean; x: number; y: number; hasNode: boolean; node: any }>({
  visible: false,
  x: 0,
  y: 0,
  hasNode: false,
  node: null
});

/** simple-mind-map 实例（无类型定义，用 any） */
let mindMap: any = null;
/**
 * 已加载的内核构造器，按模式分开缓存。
 *
 * <p>必须分开存：预览先打开时缓存的是无插件版，直接复用会让随后进入的编辑态
 * 拿不到 painter / doExport / search 等插件能力，表现为「工具栏按钮点了没反应」。</p>
 */
const ctorCache: Record<string, any> = {};
/** 载入世代号：换文件后，上一份异步下载/解析回来时不再写状态 */
let gen = 0;

/** 取扩展名（小写、不含点） */
function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

/**
 * 把解析出的原始数据规整成 simple-mind-map 的节点树。
 * 兼容两种：① getData(true) 导出的 { root, layout, theme, view }；② 直接就是节点树 { data, children }。
 */
function normalizeData(raw: any): any {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.root && typeof raw.root === 'object') return raw.root;
  if (raw.data) return raw;
  return null;
}

/** 从 url 拉字节 */
async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

/** 按扩展名解析成脑图节点树 */
async function parseFile(blob: Blob, name: string): Promise<any> {
  const ext = extOf(name);
  if (ext === 'xmind') {
    // 动态引入 xmind 解析器（内含 jszip / xml-js，只在真遇到 .xmind 时才加载）
    const xmindModule: any = await import('simple-mind-map/src/parse/xmind.js');
    const parse = xmindModule.default?.parseXmindFile || xmindModule.parseXmindFile;
    if (!parse) throw new Error('xmind 解析器不可用');
    const data = await parse(blob);
    return normalizeData(data);
  }
  // .mind / .smm / .mind.json / .json：按文本读 JSON
  const text = await blob.text();
  const raw = JSON.parse(text);
  const data = normalizeData(raw);
  if (!data) throw new Error('不是有效的脑图数据');
  return data;
}

/** 加载内核构造器：编辑态要插件全家桶，预览态只要内核 + 演示插件 */
async function loadCtor(): Promise<any> {
  const key = props.mode === 'edit' ? 'edit' : 'view';
  if (!ctorCache[key]) {
    const mod: any = key === 'edit' ? await import('simple-mind-map/full.js') : await import('simple-mind-map');
    const ctor: any = mod.default || mod;
    if (key === 'view') {
      // 20261114-chenweihua：只读态也要能演示。
      // 【症状】底栏「演示」按钮点了报「当前内核未加载演示插件」。
      // 【根因】演示走 Demonstrate 插件（instanceName='demonstrate'），而只读态为了省体积
      //   只加载裸内核（不含任何插件）⇒ mindMap.demonstrate 不存在。
      // 【为什么只补这一个插件】Demonstrate 只依赖内核自带 utils / keyMap，不连带
      //   ExportPDF / ExportXMind / jszip 那套重依赖；编辑态走 full.js 已自带全部插件，两侧一致。
      // 【Search 为什么不在这里注册】实测单独 import Search.js 会让 Vite 重新预构建该深层模块
      //   并卡死（/node_modules/.vite/deps/simple-mind-map_src_plugins_Search__js.js 请求长期
      //   inflight，页面永远停在 loading）。只读态的搜索改由底栏用渲染树自实现，见 MindMapFooter。
      // 【必须在 new 之前】插件在构造实例时按 MindMap.pluginList 挂载，注册晚于构造即失效。
      const demoMod: any = await import('simple-mind-map/src/plugins/Demonstrate.js');
      ctor.usePlugin(demoMod.default || demoMod);
    }
    ctorCache[key] = ctor;
    await import('simple-mind-map/dist/simpleMindMap.esm.css');
  }
  return ctorCache[key];
}

/** 统计节点数与非空白字符数（底部栏状态；富文本 text 需先剥标签） */
function walkStat(node: any, acc: { words: number; nodes: number }) {
  if (!node || typeof node !== 'object') return;
  // 渲染树节点形如 { data, children }，数据树可能直接就是节点本身，两种都兜住
  const d = node.data ?? node;
  acc.nodes += 1;
  const plain = String(d.text ?? '').replace(/<[^>]+>/g, '');
  acc.words += plain.replace(/\s+/g, '').length;
  (node.children || []).forEach((child: any) => walkStat(child, acc));
}

function refreshStat() {
  if (!mindMap) return;
  const acc = { words: 0, nodes: 0 };
  const inst: any = mindMap;
  // 以渲染树为准：节点已经画在画布上，它的 text 必然在；getData() 在构造后
  // 极短时间内可能还是空树，只作兜底。
  walkStat(inst.renderer?.renderTree ?? inst.getData?.()?.root, acc);
  wordCount.value = acc.words;
  nodeCount.value = acc.nodes;
}

/**
 * 右侧栏改了主题/布局：这两类改的是 themeConfig，内核不会发 data_change，
 * 得这里手动标脏，否则用户改完颜色点关闭，改动就悄悄丢了。
 */
function onSidebarChanged() {
  dirty.value = true;
  refreshStat();
}

/** 同一次右击里，节点事件先到、画布事件紧随其后，这个标记用来吞掉后者 */
let nodeMenuGuard = false;

function openContextMenu(e: MouseEvent, node: any) {
  if (!mindMap) return;
  // 内核多数结构命令以「当前激活节点」为准，右键先把目标节点选中
  mindMap.execCommand('CLEAR_ACTIVE_NODE');
  if (node?.active) node.active();
  contextMenu.value = {
    visible: true,
    x: e.clientX,
    y: e.clientY,
    hasNode: Boolean(node),
    node: node ?? null
  };
}

function closeContextMenu() {
  contextMenu.value.visible = false;
}

/**
 * 执行右键菜单命令。
 *
 * <p>结构类改动一律走内核命令（可回退、会标脏）；图片/图标/超链接/备注/标签这五类
 * 需要弹窗交互，直接复用顶部工具栏已经做好的那几个，避免同一套表单写两遍。</p>
 */
function runContextCommand(key: string) {
  const m: any = mindMap;
  const node = contextMenu.value.node;
  contextMenu.value.visible = false;
  if (!m) return;
  const data = node?.getData ? node.getData() : null;
  switch (key) {
    case 'insert-node':
      m.execCommand('INSERT_NODE', true);
      break;
    case 'insert-child':
      m.execCommand('INSERT_CHILD_NODE', true);
      break;
    case 'insert-parent':
      m.execCommand('INSERT_PARENT_NODE', true);
      break;
    case 'copy':
      clipData.value = m.renderer.copyNode ? m.renderer.copyNode() : null;
      break;
    case 'cut':
      clipData.value = m.renderer.copyNode ? m.renderer.copyNode() : null;
      m.execCommand('REMOVE_NODE', data ? [data] : []);
      break;
    case 'paste':
      if (clipData.value) m.execCommand('PASTE_NODE', clipData.value);
      break;
    case 'up':
      m.execCommand('UP_NODE', data);
      break;
    case 'down':
      m.execCommand('DOWN_NODE', data);
      break;
    case 'remove':
      m.execCommand('REMOVE_NODE', data ? [data] : []);
      break;
    case 'image':
      toolbarRef.value?.pickImage?.();
      break;
    case 'icon':
      toolbarRef.value?.openIconPicker?.();
      break;
    case 'link':
      toolbarRef.value?.openPrompt?.('link');
      break;
    case 'note':
      toolbarRef.value?.openPrompt?.('note');
      break;
    case 'tag':
      toolbarRef.value?.openPrompt?.('tag');
      break;
    case 'generalization':
      m.execCommand('ADD_GENERALIZATION');
      break;
    case 'expand-node':
      if (data) m.execCommand('SET_NODE_EXPAND', data, true);
      break;
    case 'collapse-node':
      if (data) m.execCommand('SET_NODE_EXPAND', data, false);
      break;
    case 'expand-all':
      m.execCommand('EXPAND_ALL');
      break;
    case 'unexpand-all':
      m.execCommand('UNEXPAND_ALL');
      break;
    case 'fit-canvas':
      m.view.fit();
      break;
    case 'fit':
      // 官方 demo 的「回到根节点」：把画布中心挪回根节点，而不是重置缩放
      if (m.renderer.setRootNodeCenter) m.renderer.setRootNodeCenter();
      else m.view.fit();
      break;
  }
}

/** 小地图：内核只算数据（svg 字符串 + 视口框位置），容器与渲染得宿主自己来 */
const miniMapOn = ref(false);
const miniMapHtml = ref('');
const miniMapViewBox = ref<Record<string, string>>({});
const MINI_MAP_W = 180;
const MINI_MAP_H = 120;
let miniMapFrame: number | null = null;

function refreshMiniMap() {
  if (!miniMapOn.value || !mindMap) return;
  // 渲染结束会连着触发多次，按帧合并，别让缩略图拖慢主画布
  if (miniMapFrame !== null) return;
  miniMapFrame = window.requestAnimationFrame(() => {
    miniMapFrame = null;
    const m: any = mindMap;
    if (!m?.miniMap) return;
    try {
      const res = m.miniMap.calculationMiniMap(MINI_MAP_W, MINI_MAP_H);
      // 20261126-chenweihua：svgHTML 由用户脑图数据序列化而来，消毒后再交给 v-html；
      // DOMPurify 默认放行 SVG 白名单标签/属性，小地图渲染不受影响
      miniMapHtml.value = sanitizeRichTextHtml(res.svgHTML);
      miniMapViewBox.value = res.viewBoxStyle;
    } catch {
      /* 小地图只是视图辅助，算不出来不该影响主画布 */
    }
  });
}

function toggleMiniMap() {
  miniMapOn.value = !miniMapOn.value;
  if (miniMapOn.value) refreshMiniMap();
}

/** 右键落在的节点是否展开 —— 菜单里「展开/收起」二选一显示 */
const nodeExpanded = computed(() => {
  const n = contextMenu.value.node;
  return n?.getData ? Boolean(n.getData('expand')) : true;
});

/**
 * 20261114-chenweihua：画布平移由本组件接管（opt 里已把 isDisableDrag 关掉）。
 *
 * <p>内核自带那套靠 mousedown 的 which 置位、再在 window 的 mousemove 里累加偏移，
 * 放进弹层后经常只收到零星几帧，松手就停在半路，用户感受是「按住拖不动」。
 * 这里用同一份坐标系直接改 view 的 x / y：按下即跟手，不需要内核配合。
 * 落在节点上的按下不接管，拖节点、双击编辑仍归内核管。</p>
 */
const panState = { on: false, sx: 0, sy: 0, baseX: 0, baseY: 0 };

function onCanvasMouseDown(e: MouseEvent) {
  const m: any = mindMap;
  if (!m || (e.button !== 0 && e.button !== 1)) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest?.('.smm-node') || target?.closest?.('.smm-editor')) return;
  panState.on = true;
  panState.sx = e.clientX;
  panState.sy = e.clientY;
  panState.baseX = m.view.x;
  panState.baseY = m.view.y;
  e.preventDefault();
}

function onWindowMouseMove(e: MouseEvent) {
  const m: any = mindMap;
  if (!panState.on || !m) return;
  const dx = e.clientX - panState.sx;
  const dy = e.clientY - panState.sy;
  if (!dx && !dy) return;
  m.view.x = panState.baseX + dx;
  m.view.y = panState.baseY + dy;
  m.view.transform();
}

function onWindowMouseUp() {
  panState.on = false;
}

/**
 * 20261114-chenweihua：Esc 在脑图里的语义是「退出节点文字编辑」。
 *
 * <p>内核的编辑态只注册了 Enter / Tab 退出，Esc 根本不处理，于是事件一路上抛，
 * 由弹层按 close-on-esc 把自己关掉 —— 用户改到一半的内容跟着弹层一起消失。
 * 弹层那边已经改成不响应 Esc，这里补上内核缺的那一步：正在编辑就收掉编辑框。</p>
 */
function onWindowKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.isComposing) return;
  const textEdit: any = (mindMap as any)?.renderer?.textEdit;
  if (!textEdit?.isShowTextEdit?.()) return;
  textEdit.hideEditTextBox?.();
  e.stopPropagation();
}

/**
 * 从右键事件反查落在哪个节点上。
 *
 * <p>内核的 node_contextmenu 只在「节点自身收到 contextmenu 且非只读、非 ctrl 键、无框选」
 * 时才发，条件不满足时会静默不 emit —— 结果就是用户明明点在节点上，却只弹出画布菜单。
 * 这里直接用 DOM 命中结果去 renderer.nodeList 里比对节点实例，绕开内核那套条件，
 * 保证「点在节点上一定出节点菜单」。</p>
 */
function resolveNodeByEvent(e: MouseEvent): any {
  const m: any = mindMap;
  const target = e.target as Element | null;
  const el = target?.closest?.('.smm-node') ?? null;
  if (!el || !m?.renderer?.nodeList) return null;
  return m.renderer.nodeList.find((node: any) => node.group?.node === el || node.group?.node?.contains?.(el)) ?? null;
}

function bindEvents() {
  mindMap.on('scale', (s: number) => {
    scale.value = s;
    refreshMiniMap();
  });
  mindMap.on('node_tree_render_end', () => {
    refreshStat();
    refreshMiniMap();
  });
  mindMap.on('data_change', () => {
    dirty.value = true;
    refreshStat();
  });
  mindMap.on('painter_start', () => {
    painting.value = true;
  });
  mindMap.on('painter_end', () => {
    painting.value = false;
  });
  // 右键：节点与画布两条事件都会到达（节点事件会冒泡到 svg），用标记让同一次右键只弹一个菜单
  mindMap.on('node_contextmenu', (e: MouseEvent, node: any) => {
    nodeMenuGuard = true;
    window.setTimeout(() => {
      nodeMenuGuard = false;
    }, 0);
    openContextMenu(e, node);
  });
  // 画布空白处的右键；点在节点上时优先按命中结果出节点菜单
  mindMap.on('contextmenu', (e: MouseEvent) => {
    if (nodeMenuGuard) return;
    openContextMenu(e, resolveNodeByEvent(e));
  });
  // 视图平移/缩放后小地图里的视口框要跟着动
  mindMap.on('view_data_change', refreshMiniMap);
}

async function render() {
  const myGen = ++gen;
  ready.value = false;
  failed.value = false;
  mindMapRef.value = null;

  if (!props.url) {
    failed.value = true;
    emit('error', '文件地址为空');
    return;
  }

  try {
    // 1) 动态加载内核与样式（按需：走到这里说明用户真的在看脑图）
    const Ctor = await loadCtor();
    if (myGen !== gen) return;

    // 2) 拉字节 + 解析
    const blob = await fetchBlob(props.url);
    if (myGen !== gen) return;
    const data = await parseFile(blob, props.fileName);
    if (myGen !== gen || !containerRef.value) return;

    // 3) 实例化
    const instance = new Ctor({
      el: containerRef.value,
      data,
      readonly: props.mode !== 'edit',
      // 初始化自适应缩放到全部节点可见
      fit: true,
      // 20261114-chenweihua：按住画布拖动时，浏览器默认行为（选中文字 / 发起原生拖拽）
      // 会把后续 mousemove 抢走，内核只收到开头一两帧，表现就是「点住拖不动、只挪一点」。
      // 内核提供这个开关就是为了解决它：preventDefault 之后 mousemove 全部归内核。
      mousedownEventPreventDefault: true,
      // 20261114-chenweihua：再把内核那套平移关掉，改由本组件直接改 view 的 x/y。
      // 实测在弹层里内核的 drag 只能收到零星几帧（mouseup 还会把偏移吞掉），
      // 用户按住拖动时画布几乎不动；自己接管后是 1:1 跟手，节点拖拽仍归内核。
      isDisableDrag: true,
      // 双击空白回到根节点，和官方 demo 一致
      enableDblclickBackToRootNode: true,
      // 20261114-chenweihua：full.js 里注册了 Scrollbar 插件，内核会因此改用
      // isLimitMindMapInCanvasWhenHasScrollbar（默认 true）把画布锁在可视区内。
      // 内容比视口小的时候（新建的空导图只有根节点），锁定的合法位置几乎就是居中那一点，
      // 用户按住拖动会被 limitMindMapInCanvas 当场拉回原处 —— 体感就是「拖不动」。
      // 官方 demo 允许自由平移，这里一并放开。
      isLimitMindMapInCanvasWhenHasScrollbar: false
    });
    mindMap = instance;
    mindMapRef.value = instance;

    // 命令式绑定平移：此刻画布节点才真正在 DOM 里（v-if 未就绪时组件还没挂出来），
    // 早一步绑会静默绑不上，表现为「按住画布拖不动」。先移除再挂，避免重复绑定。
    containerRef.value.removeEventListener('mousedown', onCanvasMouseDown);
    containerRef.value.addEventListener('mousedown', onCanvasMouseDown);

    // 构造函数内部还在铺节点，这里立刻 getData 读到的是空树，统计等首次渲染后再取
    refreshStat();
    if (props.mode === 'edit') {
      // 延迟换绑：初始化渲染本身就会触发 data_change，直接绑会让「未保存」
      // 从打开的第一秒就亮着，用户以为动过内容。
      setTimeout(() => {
        if (myGen !== gen) return;
        dirty.value = false;
        bindEvents();
        refreshStat();
      }, 100);
    }
    ready.value = true;

    // 弹层打开时画布尺寸还在过渡中，构造那一刻的 fit 会把整张图摆偏；
    // 等布局稳定再居中一次，否则第一眼看到的节点总是贴着左上角。
    setTimeout(() => {
      if (myGen !== gen || !mindMap) return;
      mindMap.view?.fit?.();
    }, 260);
  } catch (err: any) {
    if (myGen !== gen) return;
    failed.value = true;
    // eslint-disable-next-line no-console
    console.warn('[脑图预览] 渲染失败：', err?.message || err);
    emit('error', err?.message || '脑图解析失败');
  }
}

/**
 * 把当前脑图数据序列化成「与原文件同格式」的字节。
 *
 * <p><b>为什么不能一律写 JSON</b>：.xmind 是 zip 包（content.json + manifest），
 * 有人上传 .xmind 后编辑再保存，若写成 JSON，下次打开会按 xmind 解析器解压 ⇒ 直接失败。
 * 因此 .xmind 必须用内核自带的 transformToXmind 重新打包；
 * .smm/.mind/.mm 本身就是 simple-mind-map 的 JSON，直接序列化即可。</p>
 */
async function buildSaveBlob(data: any): Promise<Blob> {
  if (extOf(props.fileName) === 'xmind') {
    const xmindModule: any = await import('simple-mind-map/src/parse/xmind.js');
    const transform = xmindModule.default?.transformToXmind || xmindModule.transformToXmind;
    if (!transform) throw new Error('xmind 打包器不可用');
    const baseName = (props.fileName || '思维导图').replace(/\.xmind$/i, '');
    return await transform(data, baseName);
  }
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

/**
 * 保存：产出与原文件同格式的字节，交给父组件落盘。
 *
 * <p>这里<b>不等落盘结果</b>就清 dirty —— emit 是同步的，组件的职责到「交出字节」为止。
 * 为让落盘失败时仍能重试，保存按钮的可用条件只看 {@code saving}，不看 {@code dirty}。</p>
 */
async function handleSave() {
  if (!mindMap || saving.value) return;
  saving.value = true;
  try {
    const data = mindMap.getData(true);
    const blob = await buildSaveBlob(data);
    dirty.value = false;
    emit('save', blob);
  } catch (err: any) {
    emit('error', err?.message || '生成保存内容失败');
  } finally {
    saving.value = false;
  }
}

/** 缩放：放大 / 缩小 / 恢复 100% / 适应画布 */
function zoom(action: 'in' | 'out' | 'reset' | 'fit') {
  if (!mindMap) return;
  if (action === 'in') mindMap.view.enlarge();
  else if (action === 'out') mindMap.view.narrow();
  else if (action === 'reset') mindMap.view.reset();
  else mindMap.view.fit();
}

/** 夜间模式：只改主题配置里的画布与连线配色，不动节点自带的自定义样式 */
function toggleDark() {
  if (!mindMap) return;
  darkMode.value = !darkMode.value;
  mindMap.setThemeConfig({
    ...mindMap.getThemeConfig(),
    backgroundColor: darkMode.value ? '#1e1e1e' : '#f5f5f5',
    lineColor: darkMode.value ? '#9e9e9e' : '#549688',
    nodeUseLineStyle: false
  });
}

/** 切换右侧栏页签（顶栏「目录」与底栏入口都走这里） */
function openSidebar(tab: string) {
  sidebarTab.value = tab;
  sidebarOpen.value = true;
}

onMounted(() => {
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);
  window.addEventListener('keydown', onWindowKeydown);
  render();
});

watch(
  () => [props.url, props.fileName, props.mode] as const,
  () => render()
);

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
  window.removeEventListener('keydown', onWindowKeydown);
  containerRef.value?.removeEventListener('mousedown', onCanvasMouseDown);
  gen++;
  try {
    mindMap?.destroy();
  } catch {
    /* ignore */
  }
  mindMap = null;
  mindMapRef.value = null;
});
</script>

<template>
  <div class="mindmap-preview" :style="{ height }">
    <!-- 顶部工具栏（仅编辑态）：节点操作 + 文件级动作 -->
    <MindMapToolbar
      v-if="mode === 'edit' && ready"
      ref="toolbarRef"
      :mind-map="mindMapRef"
      :file-name="fileName"
      :saving="saving"
      :dirty="dirty"
      :painting="painting"
      :mini-map-on="miniMapOn"
      @save="handleSave"
      @save-as="(blob: Blob) => emit('save-as', blob)"
      @toggle-sidebar="openSidebar"
      @toggle-minimap="toggleMiniMap"
      @changed="refreshStat"
    />

    <div class="mindmap-preview__body">
      <!-- 画布容器：simple-mind-map 会往这里塞 svg -->
      <div ref="containerRef" class="mindmap-preview__canvas" />

      <!-- 右侧栏（仅编辑态）：竖排页签常驻 + 点开浮出面板，与官方 demo 一致 -->
      <MindMapSidebar
        v-if="mode === 'edit' && ready"
        v-model:tab="sidebarTab"
        v-model:open="sidebarOpen"
        :mind-map="mindMapRef"
        @close="sidebarOpen = false"
        @changed="onSidebarChanged"
      />

      <!-- 加载中 -->
      <div v-if="!ready && !failed" class="mindmap-preview__loading">
        <NSpin size="large" />
      </div>

      <!-- 小地图：内核只给缩略 svg + 视口框位置，容器由这里提供 -->
      <div
        v-if="ready && miniMapOn"
        class="mindmap-preview__minimap"
        :style="{ width: `${MINI_MAP_W}px`, height: `${MINI_MAP_H}px` }"
      >
        <div class="mindmap-preview__minimap-svg" v-html="miniMapHtml" />
        <div class="mindmap-preview__minimap-view" :style="miniMapViewBox" />
      </div>
    </div>

    <!-- 节点 / 画布右键菜单 -->
    <MindMapContextMenu
      :visible="contextMenu.visible"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :has-node="contextMenu.hasNode"
      :readonly="mode !== 'edit'"
      :can-paste="!!clipData"
      :expanded="nodeExpanded"
      @pick="runContextCommand"
      @close="closeContextMenu"
    />

    <!-- 底部状态栏：字数/节点数 + 缩放/全屏/夜间/演示 -->
    <MindMapFooter
      v-if="ready"
      :scale="scale"
      :word-count="wordCount"
      :node-count="nodeCount"
      :dark="darkMode"
      :mini-map-on="miniMapOn"
      :mind-map="mindMapRef"
      @zoom="zoom"
      @toggle-dark="toggleDark"
      @toggle-minimap="toggleMiniMap"
    />
  </div>
</template>

<style scoped>
.mindmap-preview {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  background: #fff;
}

.mindmap-preview__body {
  position: relative;
  flex: 1;
  min-height: 0;
}

.mindmap-preview__canvas {
  width: 100%;
  height: 100%;
  /* 拖动平移时不允许选中文字，否则浏览器把 mousemove 抢去拖选区 */
  user-select: none;
  -webkit-user-select: none;
}

.mindmap-preview__minimap {
  position: absolute;
  right: 14px;
  bottom: 14px;
  overflow: hidden;
  border: 1px solid #e5e6eb;
  border-radius: 6px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  pointer-events: none;
}

.mindmap-preview__minimap-svg {
  width: 100%;
  height: 100%;
}

.mindmap-preview__minimap-svg :deep(svg) {
  width: 100%;
  height: 100%;
}

.mindmap-preview__minimap-view {
  position: absolute;
  border: 1px solid #1677ff;
  background: rgba(22, 119, 255, 0.08);
}

.mindmap-preview__loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
}
</style>
