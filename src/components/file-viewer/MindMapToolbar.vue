<script setup lang="ts">
/**
 * 20261114-chenweihua：脑图编辑器顶部工具栏。
 *
 * <p><b>为什么自建而不是搬官方 web</b>：simple-mind-map 的 npm 包只发内核与插件，
 * 官方那套工具栏在 GitHub 仓库的 web 目录里，是 Vue2 + element-ui 实现，
 * 直接搬进 Vue3 + Naive UI 等于重写一遍且带进两套 UI 体系。这里按官方 demo 的
 * 功能分组自建，命令全部走内核的 execCommand / 插件实例，不改内核行为。</p>
 *
 * <p><b>左组是文件级动作</b>（目录 / 新建 / 打开 / 另存为 / 导入 / 导出），
 * <b>右组是节点级动作</b>（回退 / 前进 / 格式刷 / 同级 / 子节点 / 删除 / 图片 /
 * 图标 / 超链接 / 备注 / 标签 / 概要 / 更多），与官方 demo 的排布一致。</p>
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDropdown, NIcon, NInput, NModal } from 'naive-ui';
import {
  BgColorsOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EllipsisOutlined,
  FileAddOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  HighlightOutlined,
  LinkOutlined,
  NodeIndexOutlined,
  PictureOutlined,
  SaveOutlined,
  SisternodeOutlined,
  SmileOutlined,
  TagsOutlined,
  UndoOutlined,
  UnorderedListOutlined
} from '@vicons/antd';
import { buildMindMapSaveBlob, downloadBlob, emptyMindMapData, parseMindMapBlob } from './mindmap-parse';
import MindMapInsertMenu from './MindMapInsertMenu.vue';

const props = withDefaults(
  defineProps<{
    /** simple-mind-map 实例（由父组件渲染完成后传入） */
    mindMap: any;
    /** 当前文件名（决定导出/保存的格式与默认命名） */
    fileName?: string;
    /** 是否正在保存 */
    saving?: boolean;
    /** 是否有未保存改动（只做视觉提示） */
    dirty?: boolean;
    /** 格式刷是否激活 */
    painting?: boolean;
    /** 小地图是否打开（底部按钮与此处「更多」共用同一状态） */
    miniMapOn?: boolean;
  }>(),
  { fileName: '', saving: false, dirty: false, painting: false, miniMapOn: false }
);

const emit = defineEmits<{
  /** 覆盖保存到原文件 */
  (e: 'save'): void;
  /** 另存为副本（字节交给业务层落盘） */
  (e: 'save-as', blob: Blob): void;
  /** 展开右侧栏并切到指定页签 */
  (e: 'toggle-sidebar', tab: string): void;
  /** 开关小地图 */
  (e: 'toggle-minimap'): void;
}>();

defineOptions({ name: 'MindMapToolbar' });

/** 内核实例（可能尚未就绪，所有操作都要判空） */
const mm = computed(() => props.mindMap);

/** 有选中节点才可用的操作：内核自身会拒绝，但按钮置灰更能说明问题 */
const hasActive = ref(false);

/**
 * 选中状态跟随内核事件刷新。
 *
 * <p>20261114-chenweihua：必须在组件可用时就挂上，不能等第一次点按钮时才挂 ——
 * 原来的写法把 bind 塞在 exec() 里，结果「需要选中节点才能用」的按钮一直在禁用态，
 * 用户点不动、也就永远触发不到 exec，形成死锁。</p>
 */
function bindActiveWatch() {
  const instance = mm.value;
  if (!instance || instance.__toolbarBound) return;
  instance.__toolbarBound = true;
  hasActive.value = (instance.renderer?.activeNodeList || []).length > 0;
  instance.on('node_active', (_node: any, list: any[]) => {
    hasActive.value = (list || []).length > 0;
  });
  instance.on('node_active_out', () => {
    hasActive.value = false;
  });
}

watch(mm, bindActiveWatch, { immediate: true });

/** 执行内核命令 */
function exec(command: string) {
  if (!mm.value) return;
  bindActiveWatch();
  mm.value.execCommand(command);
}

/**
 * 节点级按钮（顺序与官方 demo 的左组一致）。
 *
 * <p>label 直接作为按钮下方的文字，和官方 demo 的「图标在上、文字在下」一致；
 * 不再用 tooltip 说明，因为 demo 就是把名字写在按钮里的。</p>
 */
const nodeActions = computed(() => [
  { key: 'back', label: '退回', icon: UndoOutlined, needActive: false, run: () => exec('BACK') },
  { key: 'forward', label: '前进', icon: UndoOutlined, rotate: true, needActive: false, run: () => exec('FORWARD') },
  {
    key: 'painter',
    label: '格式刷',
    icon: HighlightOutlined,
    needActive: true,
    active: props.painting,
    run: () => {
      if (!mm.value) return;
      if (props.painting) mm.value.painter.endPainter();
      else mm.value.painter.startPainter();
    }
  },
  { key: 'sibling', label: '同级节点', icon: SisternodeOutlined, needActive: true, run: () => exec('INSERT_NODE') },
  { key: 'child', label: '子节点', icon: NodeIndexOutlined, needActive: true, run: () => exec('INSERT_CHILD_NODE') },
  { key: 'remove', label: '删除节点', icon: DeleteOutlined, needActive: true, run: () => exec('REMOVE_NODE') },
  { key: 'image', label: '图片', icon: PictureOutlined, needActive: true, run: () => pickImage() },
  { key: 'icon', label: '图标', icon: SmileOutlined, needActive: true, run: () => (iconModal.value = true) },
  { key: 'link', label: '超链接', icon: LinkOutlined, needActive: true, run: () => openPrompt('link') },
  { key: 'note', label: '备注', icon: FileTextOutlined, needActive: true, run: () => openPrompt('note') },
  { key: 'tag', label: '标签', icon: TagsOutlined, needActive: true, run: () => openPrompt('tag') },
  {
    key: 'summary',
    label: '概要',
    icon: UnorderedListOutlined,
    needActive: true,
    run: () => exec('ADD_GENERALIZATION')
  }
]);

/**
 * 文件级按钮（官方 demo 右组：目录 / 新建 / 打开 / 另存为 / 导入 / 导出）。
 * 最后一项「保存」是本项目的业务动作（覆盖保存回后端），官方 demo 没有这一项。
 */
const fileActions = computed(() => [
  { key: 'catalog', label: '目录', icon: FolderOpenOutlined, run: () => emit('toggle-sidebar', 'outline') },
  { key: 'new', label: '新建', icon: FileAddOutlined, run: () => doNew() },
  { key: 'open', label: '打开', icon: EditOutlined, run: () => pickOpen() },
  { key: 'saveAs', label: '另存为', icon: SaveOutlined, run: () => void doSaveAs() },
  { key: 'import', label: '导入', icon: DownloadOutlined, run: () => pickOpen() }
]);

/** 更多动作（官方「更多」下拉里的能力子集） */
const moreOptions = computed(() => [
  { label: '展开全部节点', key: 'expandAll' },
  { label: '收起全部节点', key: 'unexpandAll' },
  { label: '回到根节点', key: 'root' },
  { label: props.miniMapOn ? '关闭小地图' : '打开小地图', key: 'miniMap', divider: true },
  { label: '设置水印', key: 'watermark' },
  { label: '删除概要', key: 'removeGeneralization', divider: true },
  { label: '重置布局', key: 'resetLayout' },
  { label: '清除选中节点样式', key: 'removeStyles' }
]);

function onMore(key: string) {
  if (key === 'miniMap') {
    emit('toggle-minimap');
    return;
  }
  if (key === 'watermark') {
    openPrompt('watermark');
    return;
  }
  if (key === 'root') {
    if (!mm.value) return;
    if (mm.value.renderer?.setRootNodeCenter) mm.value.renderer.setRootNodeCenter();
    else mm.value.view.fit();
    return;
  }
  const map: Record<string, () => void> = {
    expandAll: () => exec('EXPAND_ALL'),
    unexpandAll: () => exec('UNEXPAND_ALL'),
    removeGeneralization: () => exec('REMOVE_GENERALIZATION'),
    resetLayout: () => exec('RESET_LAYOUT'),
    removeStyles: () => exec('REMOVE_CUSTOM_STYLES')
  };
  map[key]?.();
}

/** 导出下拉 */
const exportOptions = [
  { label: '导出 JSON', key: 'json' },
  { label: '导出 XMind', key: 'xmind' },
  { label: '导出 SVG', key: 'svg' },
  { label: '导出 PNG', key: 'png' },
  { label: '导出 Markdown', key: 'md' },
  { label: '导出 PDF', key: 'pdf' }
];

async function onExport(key: string) {
  if (!mm.value) return;
  const baseName = (props.fileName || '思维导图').replace(/\.(xmind|smm|mind|mm)$/i, '');
  try {
    if (key === 'json') {
      const blob = new Blob([JSON.stringify(mm.value.getData(true), null, 2)], { type: 'application/json' });
      downloadBlob(blob, `${baseName}.json`);
      return;
    }
    // 其余格式由 Export 插件统一处理（isDownload=true 直接触发浏览器下载）
    await mm.value.doExport.export(key, true, baseName);
  } catch (err: any) {
    window.$message?.warning(`导出失败：${err?.message || '当前环境不支持该格式'}`);
  }
}

/** 图片：选本地文件 → 转 dataURL 塞进节点（避免依赖后端上传） */
const imageInput = ref<HTMLInputElement | null>(null);

function pickImage() {
  imageInput.value?.click();
}

function onImageChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !mm.value) return;
  const reader = new FileReader();
  reader.onload = () => {
    mm.value.execCommand('SET_NODE_IMAGE', {
      url: String(reader.result),
      title: file.name,
      width: 0,
      height: 0,
      custom: false
    });
  };
  reader.readAsDataURL(file);
  // 清空 value，否则连续选同一个文件不再触发 change
  input.value = '';
}

/** 图标选择器：图标值是 `type_name` 字符串（内核 createIconNode 按此反查 svg） */
const iconModal = ref(false);
const iconGroups = computed(() => {
  const list = mm.value?.constructor?.iconList || [];
  return list.map((group: any) => ({ type: group.type, name: group.name, items: group.list || [] }));
});

function applyIcon(type: string, name: string) {
  if (!mm.value) return;
  mm.value.execCommand('SET_NODE_ICON', [`${type}_${name}`]);
  iconModal.value = false;
}

function clearIcon() {
  if (!mm.value) return;
  mm.value.execCommand('SET_NODE_ICON', []);
  iconModal.value = false;
}

/**
 * 轻量输入弹窗：超链接 / 备注 / 标签三处都只需要一到两个文本输入框，
 * 共用一个弹窗比各写一个 NModal 更省，也避免三套几乎相同的校验分支。
 */
type PromptKind = 'link' | 'note' | 'tag' | 'watermark';
const promptState = ref<{ show: boolean; kind: PromptKind; text: string; title: string }>({
  show: false,
  kind: 'note',
  text: '',
  title: ''
});

const promptMeta: Record<PromptKind, { title: string; placeholder: string; second?: boolean }> = {
  link: { title: '插入超链接', placeholder: 'https://example.com', second: true },
  note: { title: '插入备注', placeholder: '输入备注内容' },
  tag: { title: '插入标签', placeholder: '标签，多个用逗号分隔' },
  watermark: { title: '设置水印', placeholder: '输入水印文字，留空即清除' }
};

function openPrompt(kind: PromptKind) {
  promptState.value = {
    show: true,
    kind,
    text: kind === 'watermark' ? String(mm.value?.watermark?.text || '') : '',
    title: ''
  };
}

/** 图标面板入口：右键菜单也要能直接打开，所以单独抽成函数 */
function openIconPicker() {
  iconModal.value = true;
}

// 20261114-chenweihua：右键菜单里的图片/图标/超链接/备注/标签复用这里的弹窗，
// 由父组件通过 ref 调用，避免两套表单各写一遍。
defineExpose({ pickImage, openIconPicker, openPrompt });

function confirmPrompt() {
  if (!mm.value) return;
  const { kind, text, title } = promptState.value;
  if (kind === 'link') {
    if (!text) return;
    mm.value.execCommand('SET_NODE_HYPERLINK', text, title);
  } else if (kind === 'note') {
    mm.value.execCommand('SET_NODE_NOTE', text);
  } else if (kind === 'watermark') {
    // 水印由 Watermark 插件绘制，空字符串等同清除
    mm.value.watermark?.updateWatermark?.({ text });
  } else {
    const tags = text
      .split(/[,，]/)
      .map(item => item.trim())
      .filter(Boolean);
    mm.value.execCommand('SET_NODE_TAG', tags);
  }
  promptState.value.show = false;
}

/** 新建：清空为单根节点（有内容时二次确认，避免误清） */
function doNew() {
  if (!mm.value) return;
  const apply = () => mm.value.setData(emptyMindMapData('根节点'));
  if (props.dirty) {
    window.$dialog?.warning({
      title: '新建导图',
      content: '当前导图有未保存的改动，新建会清空画布，确定继续吗？',
      positiveText: '继续新建',
      negativeText: '取消',
      onPositiveClick: apply
    });
    return;
  }
  apply();
}

/** 打开 / 导入：读本地文件替换画布（纯前端，不落盘） */
const openInput = ref<HTMLInputElement | null>(null);

function pickOpen() {
  openInput.value?.click();
}

async function onOpenChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !mm.value) return;
  try {
    const data = await parseMindMapBlob(file, file.name);
    mm.value.setData(data);
  } catch (err: any) {
    window.$message?.error(`打开失败：${err?.message || '文件格式不支持'}`);
  }
}

/** 另存为：把当前内容序列化成与原文件同格式的字节，交给业务层新建副本 */
async function doSaveAs() {
  if (!mm.value) return;
  try {
    const blob = await buildMindMapSaveBlob(mm.value.getData(true), props.fileName);
    emit('save-as', blob);
  } catch (err: any) {
    window.$message?.error(`另存失败：${err?.message || '生成内容失败'}`);
  }
}
</script>

<template>
  <!--
 20261114-chenweihua：外观按官方 demo 重排 —— 顶部两枚悬浮白胶囊，
       左「节点操作」右「文件操作」，按钮一律图标在上、文字在下。
       原来那种通栏灰色小图标条和 demo 完全是两种长相，用户一眼就觉得「不是同一个产品」。 
-->
  <div class="mm-toolbar">
    <!-- 组一：节点级动作 -->
    <div class="mm-toolbar__pill">
      <button
        v-for="action in nodeActions"
        :key="action.key"
        type="button"
        class="mm-toolbar__item"
        :class="{ 'is-active': action.active }"
        :disabled="action.needActive && !hasActive"
        @click="action.run()"
      >
        <NIcon :size="20" :class="{ 'mm-toolbar__flip': action.rotate }">
          <component :is="action.icon" />
        </NIcon>
        <span class="mm-toolbar__label">{{ action.label }}</span>
      </button>
      <NDropdown trigger="click" :options="moreOptions" @select="onMore">
        <button type="button" class="mm-toolbar__item">
          <NIcon :size="20"><EllipsisOutlined /></NIcon>
          <span class="mm-toolbar__label">更多</span>
        </button>
      </NDropdown>
      <!-- 关联线 / 公式 / 外框：交互各自独立，放在单独组件里，避免本文件继续膨胀 -->
      <MindMapInsertMenu :mind-map="mm" />
    </div>

    <!-- 组二：文件级动作 + 覆盖保存 -->
    <div class="mm-toolbar__pill">
      <button
        v-for="action in fileActions"
        :key="action.key"
        type="button"
        class="mm-toolbar__item"
        @click="action.run()"
      >
        <NIcon :size="20"><component :is="action.icon" /></NIcon>
        <span class="mm-toolbar__label">{{ action.label }}</span>
      </button>
      <NDropdown trigger="click" :options="exportOptions" @select="onExport">
        <button type="button" class="mm-toolbar__item">
          <NIcon :size="20"><BgColorsOutlined /></NIcon>
          <span class="mm-toolbar__label">导出</span>
        </button>
      </NDropdown>
      <button type="button" class="mm-toolbar__item mm-toolbar__item--save" :disabled="saving" @click="emit('save')">
        <NIcon :size="20"><SaveOutlined /></NIcon>
        <span class="mm-toolbar__label">{{ saving ? '保存中' : '保存' }}</span>
        <span v-if="dirty && !saving" class="mm-toolbar__dot" />
      </button>
    </div>

    <!-- 隐藏的文件输入 -->
    <input ref="imageInput" type="file" accept="image/*" class="mm-toolbar__file" @change="onImageChange" />
    <input
      ref="openInput"
      type="file"
      accept=".xmind,.smm,.mind,.mm,.json,.md,.markdown,.txt"
      class="mm-toolbar__file"
      @change="onOpenChange"
    />

    <!-- 图标选择 -->
    <NModal v-model:show="iconModal" preset="card" title="选择图标" class="mm-toolbar__icon-modal">
      <div class="mm-toolbar__icon-actions">
        <NButton size="tiny" @click="clearIcon">清除图标</NButton>
      </div>
      <div v-for="group in iconGroups" :key="group.type" class="mm-toolbar__icon-group">
        <div class="mm-toolbar__icon-title">{{ group.name }}</div>
        <div class="mm-toolbar__icon-grid">
          <button
            v-for="item in group.items"
            :key="item.name"
            type="button"
            class="mm-toolbar__icon-cell"
            :title="item.name"
            @click="applyIcon(group.type, item.name)"
            v-html="item.icon"
          />
        </div>
      </div>
      <template #footer>
        <NButton size="small" @click="iconModal = false">关闭</NButton>
      </template>
    </NModal>

    <!-- 链接 / 备注 / 标签 共用输入弹窗 -->
    <NModal
      v-model:show="promptState.show"
      preset="card"
      :title="promptMeta[promptState.kind].title"
      class="mm-toolbar__prompt"
    >
      <NInput v-model:value="promptState.text" :placeholder="promptMeta[promptState.kind].placeholder" />
      <NInput
        v-if="promptMeta[promptState.kind].second"
        v-model:value="promptState.title"
        placeholder="链接标题（可空）"
        class="mm-toolbar__prompt-second"
      />
      <template #footer>
        <div class="mm-toolbar__prompt-footer">
          <NButton size="small" @click="promptState.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="confirmPrompt">确定</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 两枚悬浮胶囊，浮在画布之上而不是占一行高度（demo 的画布一直铺到顶部）。
   本项目预览弹层在 1110 宽左右，两组共 20 个按钮必须收进 52px 一格才不会溢出被裁 */
.mm-toolbar {
  position: absolute;
  top: 12px;
  left: 0;
  right: 0;
  z-index: 4;
  display: flex;
  justify-content: center;
  gap: 12px;
  padding: 0 8px;
  pointer-events: none;
}

.mm-toolbar__pill {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  padding: 6px 6px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  pointer-events: auto;
}

.mm-toolbar__item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 52px;
  padding: 6px 1px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #4e5969;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition:
    background 0.2s,
    color 0.2s;
}

.mm-toolbar__item:hover:not(:disabled) {
  background: #f2f3f5;
  color: #1d2129;
}

.mm-toolbar__item:disabled {
  color: #c9cdd4;
  cursor: not-allowed;
}

.mm-toolbar__item.is-active {
  background: rgba(32, 128, 240, 0.08);
  color: #2080f0;
}

.mm-toolbar__label {
  font-size: 11px;
  white-space: nowrap;
}

/* 有未保存改动时在「保存」上点一个小红点，替代原来那行「未保存」文字 */
.mm-toolbar__dot {
  position: absolute;
  top: 6px;
  right: 13px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f53f3f;
}

.mm-toolbar__flip {
  transform: scaleX(-1);
}

.mm-toolbar__file {
  display: none;
}

.mm-toolbar__icon-modal {
  width: 520px;
}

.mm-toolbar__icon-actions {
  margin-bottom: 8px;
}

.mm-toolbar__icon-group {
  margin-bottom: 10px;
}

.mm-toolbar__icon-title {
  margin-bottom: 4px;
  font-size: 12px;
  color: #666;
}

.mm-toolbar__icon-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-height: 120px;
  overflow-y: auto;
}

.mm-toolbar__icon-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 2px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.mm-toolbar__icon-cell:hover {
  border-color: #18a058;
}

.mm-toolbar__icon-cell :deep(svg) {
  width: 100%;
  height: 100%;
}

.mm-toolbar__prompt {
  width: 380px;
}

.mm-toolbar__prompt-second {
  margin-top: 8px;
}

.mm-toolbar__prompt-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
