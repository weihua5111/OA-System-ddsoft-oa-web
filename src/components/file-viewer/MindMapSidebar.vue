<script setup lang="ts">
/**
 * 20261114-chenweihua：脑图编辑器右侧栏（节点样式 / 基础样式 / 主题 / 结构 / 大纲 / 设置）。
 *
 * <p><b>样式写入的分层</b>：节点样式只改「选中节点」的 data（走 renderer.setNodeStyle），
 * 基础样式与主题改的是全局 themeConfig（走 mindMap.setThemeConfig）。
 * 两者混用会出现「改主题把用户精心设的节点颜色冲掉」，所以这里严格分开。</p>
 *
 * <p><b>主题为什么是自建预设</b>：simple-mind-map 的 npm 包只发 default 一套主题模板，
 * 官方多套主题在 GitHub 仓库里，未随包发布。这里用 default 模板 + 配色覆盖生成几套
 * 可直接切换的方案，不伪造不存在的主题名。</p>
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NColorPicker, NIcon, NInputNumber, NSelect, NSwitch } from 'naive-ui';
import {
  ApartmentOutlined,
  BgColorsOutlined,
  CloseOutlined,
  HighlightOutlined,
  SettingOutlined,
  SkinOutlined,
  UnorderedListOutlined
} from '@vicons/antd';

const props = defineProps<{
  /** simple-mind-map 实例 */
  mindMap: any;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  /** 改动已落到内核数据上（主题/布局这类改全局的不会触发 data_change） */
  (e: 'changed'): void;
}>();

/** 当前页签（双向绑定到父组件，顶部「目录」按钮可直接切到大纲） */
const tab = defineModel<string>('tab', { default: 'nodeStyle' });

/**
 * 面板展开状态（双向绑定）。
 *
 * <p>20261114-chenweihua：官方 demo 的右侧是「一排常驻的竖排页签 + 点开才浮出的面板」，
 * 面板盖在画布上不挤压画布；之前是一整条 262px 常驻侧栏，画布被压窄、长相也和 demo 不同。
 * 页签常驻、面板可收起，才是 demo 的结构。</p>
 */
const open = defineModel<boolean>('open', { default: true });

/**
 * 页签不用 NTabs：Naive UI 每层容器都带固定留白，6 个页签会被裁掉。
 * 这里用自绘按钮，宽度完全由自己掌控。
 */
const TABS = [
  { key: 'nodeStyle', label: '节点样式', icon: SkinOutlined },
  { key: 'baseStyle', label: '基础样式', icon: HighlightOutlined },
  { key: 'theme', label: '主题', icon: BgColorsOutlined },
  { key: 'structure', label: '结构', icon: ApartmentOutlined },
  { key: 'outline', label: '大纲', icon: UnorderedListOutlined },
  { key: 'setting', label: '设置', icon: SettingOutlined }
];

/** 面板标题跟随当前页签 */
const currentTabLabel = computed(() => TABS.find(t => t.key === tab.value)?.label || '样式');

/** 再次点同一个页签即收起面板，符合「点开-点关」的直觉 */
function selectTab(key: string) {
  if (tab.value === key) {
    open.value = !open.value;
    return;
  }
  tab.value = key;
  open.value = true;
}

/** 收面板并通知外层（外层据此可以同步自己的状态） */
function closePanel() {
  open.value = false;
  emit('close');
}

defineOptions({ name: 'MindMapSidebar' });

const mm = computed(() => props.mindMap);

/** 选中节点数：0 时节点样式面板给出提示，而不是让用户改了没反应 */
const activeCount = ref(0);

/** 当前选中节点的快照值，用于回显控件（只取第一个选中节点） */
const nodeSnapshot = ref<Record<string, any>>({});

const SHAPE_OPTIONS = [
  { label: '矩形', value: 'rectangle' },
  { label: '圆角矩形', value: 'roundedRectangle' },
  { label: '椭圆', value: 'ellipse' },
  { label: '圆', value: 'circle' },
  { label: '菱形', value: 'diamond' },
  { label: '平行四边形', value: 'parallelogram' },
  { label: '八边形', value: 'octagonalRectangle' },
  { label: '外三角矩形', value: 'outerTriangularRectangle' },
  { label: '内三角矩形', value: 'innerTriangularRectangle' }
];

const LAYOUT_OPTIONS = [
  { label: '逻辑结构图', value: 'logicalStructure' },
  { label: '向左逻辑结构图', value: 'logicalStructureLeft' },
  { label: '思维导图', value: 'mindMap' },
  { label: '组织结构图', value: 'organizationStructure' },
  { label: '目录组织图', value: 'catalogOrganization' },
  { label: '时间轴', value: 'timeline' },
  { label: '时间轴2', value: 'timeline2' },
  { label: '竖向时间轴', value: 'verticalTimeline' },
  { label: '竖向时间轴2', value: 'verticalTimeline2' },
  { label: '竖向时间轴3', value: 'verticalTimeline3' },
  { label: '鱼骨图', value: 'fishbone' },
  { label: '鱼骨图2', value: 'fishbone2' },
  { label: '向右鱼骨图', value: 'rightFishbone' },
  { label: '向右鱼骨图2', value: 'rightFishbone2' }
];

/**
 * 主题预设：只覆盖配色相关的 themeConfig 键，其余沿用 default 模板，
 * 因此不会因为新增一个键名拼错而把整张图渲染坏。
 */
const THEME_PRESETS = [
  { key: 'default', name: '默认绿', color: '#549688', backgroundColor: '#f5f5f5', lineColor: '#549688' },
  { key: 'blue', name: '清爽蓝', color: '#2f73d9', backgroundColor: '#f2f6ff', lineColor: '#2f73d9' },
  { key: 'orange', name: '暖橙', color: '#e08e4a', backgroundColor: '#fff8f1', lineColor: '#e08e4a' },
  { key: 'dark', name: '暗色', color: '#38bdf8', backgroundColor: '#1e1e1e', lineColor: '#9e9e9e' }
];

const themeKey = ref('default');

/** 节点样式写入：只作用于选中节点（内核的 activeNodeList） */
function setNodeStyle(prop: string, value: any) {
  const renderer = mm.value?.renderer;
  const list = renderer?.activeNodeList || [];
  list.forEach((node: any) => renderer.setNodeStyle(node, prop, value));
  nodeSnapshot.value = { ...nodeSnapshot.value, [prop]: value };
}

/** 全局样式写入（themeConfig）；不走 data_change，需主动通知外层标脏 */
function setTheme(prop: string, value: any) {
  if (!mm.value) return;
  mm.value.setThemeConfig({ ...mm.value.getThemeConfig(), [prop]: value });
  emit('changed');
}

function applyThemePreset(preset: (typeof THEME_PRESETS)[number]) {
  if (!mm.value) return;
  themeKey.value = preset.key;
  mm.value.setThemeConfig({
    ...mm.value.getThemeConfig(),
    backgroundColor: preset.backgroundColor,
    lineColor: preset.lineColor
  });
  emit('changed');
}

/** 结构切换 */
function changeLayout(layout: string) {
  mm.value?.setLayout(layout);
  emit('changed');
}

/** 大纲：跟随内核数据变化刷新 */
const outline = ref<{ uid: string; text: string; level: number }[]>([]);

function flattenOutline(node: any, level: number, acc: { uid: string; text: string; level: number }[]) {
  if (!node || typeof node !== 'object') return;
  if (node.data) {
    acc.push({
      uid: node.data.uid || '',
      text: String(node.data.text || '(空)').replace(/<[^>]+>/g, ''),
      level
    });
  }
  (node.children || []).forEach((child: any) => flattenOutline(child, level + 1, acc));
}

function refreshOutline() {
  if (!mm.value) return;
  const acc: { uid: string; text: string; level: number }[] = [];
  // 以渲染树为准：侧栏可能在实例刚创建、数据还没铺开时挂载，
  // 此时 getData() 读到的还是空树，大纲会一片空白。
  flattenOutline(mm.value.renderer?.renderTree ?? mm.value.getData?.().root, 0, acc);
  outline.value = acc;
}

/** 在渲染树里按 uid 找节点（内核没有现成的按 uid 查找方法） */
function findNode(node: any, uid: string): any {
  if (!node) return null;
  if (node.nodeData?.data?.uid === uid) return node;
  const children = node.children || [];
  for (let i = 0; i < children.length; i += 1) {
    const found = findNode(children[i], uid);
    if (found) return found;
  }
  return null;
}

/** 点大纲项：选中并定位到该节点 */
function locate(uid: string) {
  if (!mm.value || !uid) return;
  const target = findNode(mm.value.renderer.renderTree, uid);
  if (!target) return;
  mm.value.execCommand('SET_NODE_ACTIVE', target, true);
  mm.value.execCommand('GO_TARGET_NODE', target);
}

/** 选中状态与节点样式快照 */
function syncActive(_node: any, list: any[]) {
  activeCount.value = (list || []).length;
  const first = list && list[0];
  nodeSnapshot.value = first ? { ...first.getData() } : {};
}

function bind() {
  const instance = mm.value;
  if (!instance || instance.__sidebarBound) return;
  instance.__sidebarBound = true;
  instance.on('node_active', syncActive);
  instance.on('node_active_out', () => {
    activeCount.value = 0;
    nodeSnapshot.value = {};
  });
  instance.on('data_change', refreshOutline);
  instance.on('node_tree_render_end', refreshOutline);
  refreshOutline();
  // 首帧渲染可能晚于本组件挂载，补一次刷新，避免大纲停在空列表
  setTimeout(refreshOutline, 150);
}

onMounted(bind);
watch(mm, bind);

/** 设置项 */
const wheelZoom = ref(true);

function toggleWheel(zoom: boolean) {
  wheelZoom.value = zoom;
  if (mm.value) mm.value.opt.mousewheelAction = zoom ? 'zoom' : 'move';
}

function resetView() {
  mm.value?.view.fit();
}

function clearAllStyles() {
  mm.value?.execCommand('REMOVE_ALL_NODE_CUSTOM_STYLES');
  window.$message?.success('已清除全部节点自定义样式');
}
</script>

<template>
  <aside class="mm-sidebar">
    <!-- 竖排页签胶囊：常驻可见，点开才浮出面板（对齐官方 demo 右栏） -->
    <div class="mm-sidebar__rail">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        class="mm-sidebar__rail-item"
        :class="{ 'is-active': open && tab === t.key }"
        @click="selectTab(t.key)"
      >
        <NIcon :size="20"><component :is="t.icon" /></NIcon>
        <span class="mm-sidebar__rail-label">{{ t.label }}</span>
      </button>
    </div>

    <div v-if="open" class="mm-sidebar__panel">
      <div class="mm-sidebar__head">
        <span class="mm-sidebar__title">{{ currentTabLabel }}</span>
        <NButton quaternary size="tiny" @click="closePanel">
          <template #icon><CloseOutlined /></template>
        </NButton>
      </div>

      <div class="mm-sidebar__pane">
        <!-- 节点样式 -->
        <div v-if="tab === 'nodeStyle'">
          <div v-if="activeCount === 0" class="mm-sidebar__hint">先选中一个节点，再调整它的样式</div>
          <div class="mm-sidebar__row">
            <label>形状</label>
            <NSelect
              size="small"
              :value="nodeSnapshot.shape || 'rectangle'"
              :options="SHAPE_OPTIONS"
              :disabled="activeCount === 0"
              @update:value="(v: string) => setNodeStyle('shape', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>填充</label>
            <NColorPicker
              size="small"
              :value="nodeSnapshot.fillColor || '#ffffff'"
              :disabled="activeCount === 0"
              @update:value="(v: string) => setNodeStyle('fillColor', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>文字色</label>
            <NColorPicker
              size="small"
              :value="nodeSnapshot.color || '#333333'"
              :disabled="activeCount === 0"
              @update:value="(v: string) => setNodeStyle('color', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>边框色</label>
            <NColorPicker
              size="small"
              :value="nodeSnapshot.borderColor || '#549688'"
              :disabled="activeCount === 0"
              @update:value="(v: string) => setNodeStyle('borderColor', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>边框宽</label>
            <NInputNumber
              size="small"
              :value="nodeSnapshot.borderWidth ?? 0"
              :min="0"
              :max="10"
              :disabled="activeCount === 0"
              @update:value="(v: number | null) => setNodeStyle('borderWidth', v ?? 0)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>字号</label>
            <NInputNumber
              size="small"
              :value="nodeSnapshot.fontSize ?? 14"
              :min="8"
              :max="48"
              :disabled="activeCount === 0"
              @update:value="(v: number | null) => setNodeStyle('fontSize', v ?? 14)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>加粗</label>
            <NSwitch
              size="small"
              :value="nodeSnapshot.fontWeight === 'bold'"
              :disabled="activeCount === 0"
              @update:value="(v: boolean) => setNodeStyle('fontWeight', v ? 'bold' : 'normal')"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>斜体</label>
            <NSwitch
              size="small"
              :value="nodeSnapshot.fontStyle === 'italic'"
              :disabled="activeCount === 0"
              @update:value="(v: boolean) => setNodeStyle('fontStyle', v ? 'italic' : 'normal')"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>对齐</label>
            <NSelect
              size="small"
              :value="nodeSnapshot.textAlign || 'left'"
              :options="[
                { label: '左', value: 'left' },
                { label: '中', value: 'center' },
                { label: '右', value: 'right' }
              ]"
              :disabled="activeCount === 0"
              @update:value="(v: string) => setNodeStyle('textAlign', v)"
            />
          </div>
        </div>

        <!-- 基础样式 -->
        <div v-if="tab === 'baseStyle'">
          <div class="mm-sidebar__row">
            <label>画布背景</label>
            <NColorPicker
              size="small"
              :value="mm?.getThemeConfig('backgroundColor') || '#f5f5f5'"
              @update:value="(v: string) => setTheme('backgroundColor', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>连线颜色</label>
            <NColorPicker
              size="small"
              :value="mm?.getThemeConfig('lineColor') || '#549688'"
              @update:value="(v: string) => setTheme('lineColor', v)"
            />
          </div>
          <div class="mm-sidebar__row">
            <label>连线宽度</label>
            <NInputNumber
              size="small"
              :value="mm?.getThemeConfig('lineWidth') ?? 1"
              :min="1"
              :max="8"
              @update:value="(v: number | null) => setTheme('lineWidth', v ?? 1)"
            />
          </div>
          <div class="mm-sidebar__hint">基础样式作用于整张图，节点自带的颜色不受影响</div>
        </div>

        <!-- 主题 -->
        <div v-if="tab === 'theme'">
          <div class="mm-sidebar__theme-list">
            <button
              v-for="preset in THEME_PRESETS"
              :key="preset.key"
              type="button"
              class="mm-sidebar__theme-item"
              :class="{ 'is-active': themeKey === preset.key }"
              @click="applyThemePreset(preset)"
            >
              <span class="mm-sidebar__theme-dot" :style="{ background: preset.color }" />
              {{ preset.name }}
            </button>
          </div>
        </div>

        <!-- 结构 -->
        <div v-if="tab === 'structure'">
          <NSelect
            size="small"
            :value="mm?.getLayout?.() || 'logicalStructure'"
            :options="LAYOUT_OPTIONS"
            @update:value="changeLayout"
          />
        </div>

        <!-- 大纲 -->
        <div v-if="tab === 'outline'">
          <div class="mm-sidebar__outline">
            <button
              v-for="item in outline"
              :key="item.uid + item.level"
              type="button"
              class="mm-sidebar__outline-item"
              :style="{ paddingLeft: `${8 + item.level * 12}px` }"
              @click="locate(item.uid)"
            >
              {{ item.text }}
            </button>
          </div>
        </div>

        <!-- 设置 -->
        <div v-if="tab === 'setting'">
          <div class="mm-sidebar__row">
            <label>滚轮缩放</label>
            <NSwitch size="small" :value="wheelZoom" @update:value="toggleWheel" />
          </div>
          <div class="mm-sidebar__row">
            <label>视图</label>
            <NButton size="tiny" @click="resetView">适应画布</NButton>
          </div>
          <div class="mm-sidebar__row">
            <label>节点样式</label>
            <NButton size="tiny" @click="clearAllStyles">全部清除</NButton>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
/* 右栏整体：竖排胶囊贴在右侧、垂直居中，面板从胶囊左侧浮出，都不挤压画布 */
.mm-sidebar {
  position: absolute;
  top: 50%;
  right: 12px;
  z-index: 4;
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-start;
  gap: 10px;
  transform: translateY(-50%);
}

.mm-sidebar__rail {
  display: flex;
  flex-direction: column;
  padding: 6px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.mm-sidebar__rail-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 64px;
  padding: 7px 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #4e5969;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition:
    background 0.2s,
    color 0.2s;
}

.mm-sidebar__rail-item:hover {
  background: #f2f3f5;
  color: #1d2129;
}

.mm-sidebar__rail-item.is-active {
  background: rgba(32, 128, 240, 0.08);
  color: #2080f0;
}

.mm-sidebar__rail-label {
  font-size: 12px;
  white-space: nowrap;
}

.mm-sidebar__panel {
  display: flex;
  flex-direction: column;
  width: 262px;
  max-height: 72vh;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.mm-sidebar__head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border-bottom: 1px solid #f0f0f0;
}

.mm-sidebar__title {
  font-size: 13px;
  font-weight: 500;
}

.mm-sidebar__pane {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px;
}

.mm-sidebar__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.mm-sidebar__row label {
  flex-shrink: 0;
  font-size: 12px;
  color: #666;
}

.mm-sidebar__hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: #999;
}

.mm-sidebar__theme-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mm-sidebar__theme-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid #eee;
  border-radius: 4px;
  background: #fff;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.mm-sidebar__theme-item.is-active {
  border-color: #18a058;
}

.mm-sidebar__theme-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.mm-sidebar__outline {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mm-sidebar__outline-item {
  overflow: hidden;
  padding: 4px 6px;
  border: none;
  border-radius: 3px;
  background: transparent;
  font-size: 12px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.mm-sidebar__outline-item:hover {
  background: #f2fbf6;
  color: #18a058;
}
</style>
