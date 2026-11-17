<script setup lang="ts">
/**
 * 新增/编辑子菜单节点
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NColorPicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NText,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchGetFlowDefinitionOptions,
  fetchGetMenu,
  fetchGetMenuByMenuType,
  fetchGetMenuTypeList,
  fetchSaveMenuNode
} from '@/service/api/system/menu-admin';
import type { MenuNode, MenuType } from '@/service/api/system/menu-admin';
// 20260816-陈伟华-统一附件上传：结构图片/选中图标改用统一附件上传向导上传（见 docs/20260812-统一附件上传使用指南.md）
import { uploadFile } from '@/service/api/system/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// 20261112-陈伟华：复用文件管理模块的文件选择器（链接类型=文件时选择文件/文件夹）
import FileSelector from '@/views/_business/filemanager/filemanager/components/FileSelector.vue';
import type { FileListItem } from '@/types/api/filemanager';
// 20260830-陈伟华-新增菜单图标选择器（本地上传/图标库/在线图标三合一）
import MenuIconUploader, { type MenuIconConfig } from '@/components/business/menu-icon-uploader/MenuIconUploader.vue';
// 20261105-chenweihua-图标单字段编解码抽为公共模块（菜单与应用分类共用同一套编码规则）
import { iconConfigToString, parseIconValue } from '@/components/business/menu-icon-uploader/icon-value';

const props = defineProps<{
  /** 父级菜单类型ID */
  menuTypeId?: string | number;
  /** 编辑时的菜单节点ID */
  menuNodeId?: string | number;
  /** 上级菜单ID */
  parentId?: string | number;
  /** 传入的表单数据 */
  formData?: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================
const submitting = ref(false);

// 表单数据 - 完全对应j前端字段
const formMenu = ref<Record<string, any>>({
  isShow: 1,
  reqType: undefined,
  pwd: '',
  name: '',
  fontSize: '',
  color: '',
  selectedFontSize: '',
  selectedColor: '',
  popUpWidth: '',
  popUpHeight: '',
  subNameOne: '',
  subNameTwo: '',
  subNameThree: '',
  sort: 1,
  urlType: undefined,
  urlOpen: undefined,
  // 20260718-陈伟华-新增：打开方式（self=当前窗口 newPage=新窗口 modal=弹窗 tab=tab标签页）
  openWay: 'self',
  href: '',
  // 20260519-陈伟华-菜单管理100%对齐：保留旧版“对应对象ID”字段（流程/应用/文章）
  urlCorresponding: '',
  linkType: undefined,
  linkHref: '',
  // 20260519-陈伟华-菜单管理100%对齐：保留旧版“新建对应对象ID”字段
  backgroundColour: '',
  showLink: 0,
  microscale: undefined,
  microscaleUrl: '',
  forma: undefined,
  site: undefined,
  more: undefined,
  moreCss: undefined,
  // 20261117-chenweihua：顶栏应用按钮配置（与 popup* 字段同链路存 ext_data）
  // appType=弹框内容类型（menu=子菜单应用网格 url=iframe加载指定URL rest=剩余菜单占位）
  // appStyle=应用网格样式1-6；appPos=按钮位置（left=折叠按钮处 right=头像右边）
  appType: 'menu',
  appStyle: '1',
  appPos: 'left',
  pushType: undefined,
  showLighting: undefined,
  showLightingGuize: '',
  length: '',
  width: '',
  level: undefined,
  structure: undefined,
  structureValue: '',
  contextMenuId: undefined,
  // 20261116-chenweihua：访问弹框配置（存 ext_data），默认关闭
  popupEnable: '0',
  popupText: '',
  popupUrl: '',
  popupStrategy: 'every',
  popupWeekday: 1,
  popupMonthDay: 1,
  popupLimit: 1,
  popupAutoClose: 5,
  // 上级对象
  parent: { id: 1 }
});

/**
 * 20261112-陈伟华：详情回显标记。
 *
 * <p>弹窗是复用的，切换编辑不同菜单时 loadDetail 会一次性改写 urlType/linkType 与 href。
 * 这类赋值在 watcher 看来和"用户手动切换类型"完全一样，会把刚回显出来的链接清空
 * （例如从「文件」类型的菜单切到「流程」类型的菜单，保存时链接就没了）。
 * 因此回显期间把它置为 true，watcher 只做名称补全、不清理数据。</p>
 */
const hydratingMenu = ref(false);

// 用户选择
const userName = ref('');
const userList = ref<{ id: string | number; name: string; photo?: string }[]>([]);

// 微标显示
const microscaleShow = ref<number | string>('');

// 20260520-陈伟华-菜单管理100%对齐：按《UserSelector 用户选择器使用指南》接入 design 目录用户选择器（ref + show）
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 20260520-陈伟华-菜单管理100%对齐：对象选择弹窗状态（修复模板访问未定义变量告警）
const objectPickerVisible = ref(false);
const objectPickerTitle = ref('选择对象');
const objectPickerKeyword = ref('');
const objectPickerMode = ref<'url' | 'link'>('url');
const objectPickerType = ref<'4' | '5' | '6' | '11'>('4');

// 20261112-陈伟华：文件选择器状态。链接类型选「文件」时，点【对应链接】弹出文件选择器，
// 直接复用文件管理模块已有的 FileSelector（需求明确要求不要重复实现一套）。
const filePickerVisible = ref(false);
/** 回填目标：url=对应链接（href + urlCorresponding）/ link=新建对应链接（linkHref + backgroundColour） */
const filePickerMode = ref<'url' | 'link'>('url');

function openFilePicker(mode: 'url' | 'link') {
  filePickerMode.value = mode;
  filePickerVisible.value = true;
}

/**
 * 文件选择器确认回调（单选，只取第一项）。
 * 存储口径与对象选择器保持一致：链接栏存名称、*Corresponding 存文件ID。
 * 后端全局把数字 ID 序列化成字符串，这里同样按字符串存，避免雪花 ID 精度丢失。
 */
function handleFilePicked(files: FileListItem[]) {
  const picked = files?.[0];
  if (!picked) return;
  const name = picked.fileName || '';
  const id = String(picked.id ?? '');
  if (filePickerMode.value === 'url') {
    formMenu.value.href = name;
    formMenu.value.urlCorresponding = id;
  } else {
    formMenu.value.linkHref = name;
    formMenu.value.backgroundColour = id;
  }
}

// 菜单类型列表（用于右键菜单选择）
const menuAllList = ref<MenuType[]>([]);

// 20260520-陈伟华-菜单管理100%对齐：上级菜单树（修复新前端缺少上级菜单可选项）
const menuTreeOptions = ref<any[]>([]);
const menuTreeExpandedKeys = ref<Array<string | number>>([]);

/**
 * 顶级菜单的父节点哨兵值。
 *
 * 20261102-陈伟华-“设为顶级不生效”根治：
 * sys_menu.parent_id 历史上并存两种顶级写法（老数据 0、业务菜单套 1），
 * 前端统一按 1 提交/展示（业务套内 592 条顶级记录都是 1，写 0 会让旧门户/移动端认不出）。
 * 读取时把 0/null/空 一律归一为 1，写入时也只写 1，避免“回显空白 → 再保存写出 null”的连锁脏数据。
 */
const TOP_LEVEL_PARENT_ID = '1';

/** 父节点值归一化：null/空/0/'null' 一律视为顶级，其余原样返回字符串 */
function normalizeParentId(value: unknown): string {
  if (value === null || value === undefined) return TOP_LEVEL_PARENT_ID;
  const text = String(value).trim();
  if (!text || text === '0' || text === 'null' || text === 'undefined') return TOP_LEVEL_PARENT_ID;
  return text;
}

/** 上级菜单变更：清空视为“顶级菜单”，保证下拉与提交值始终有明确语义 */
// 参数用 any：naive-ui 的 onUpdate:value 声明为交叉类型，收窄会让模板类型检查报不兼容
function handleParentChange(value: any) {
  formMenu.value.parentId = normalizeParentId(value);
}

/** 展开节点回写：原先只传 :expanded-keys 不回写，受控状态锁死，用户点箭头无法展开/收起 */
function handleExpandedKeysChange(keys: Array<string | number>) {
  menuTreeExpandedKeys.value = Array.isArray(keys) ? keys : [];
}

// 20260520-陈伟华-菜单管理100%对齐：弹窗复用时，显式同步当前父节点，保证“新增子节点”提交 parentId 不丢失
function syncParentForCreate() {
  if (props.menuNodeId) return;
  const pid = normalizeParentId(props.parentId);
  formMenu.value.parentId = pid;
  formMenu.value.parent = { id: pid === TOP_LEVEL_PARENT_ID ? 1 : pid };
}

// 预定义颜色
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#e6c200',
  'rgba(138, 201, 38, 0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#c7158577'
];

// 20260816-陈伟华-统一附件上传：结构图片/选中图标改用统一附件上传接口（/admin/file_upload/direct）
// 实现方式：n-upload 使用 custom-request 调用统一 uploadFile(file, module)，不再直连旧接口 /uploadFile。
const structureFileList = ref<UploadFileInfo[]>([]);
const selectedIconFileList = ref<UploadFileInfo[]>([]);

/** 统一上传返回的 fileHref 是相对路径（如 /filemanager/2026-08/xxx.png），预览时原样用于 <img> */
function normalizeUploadUrl(path?: string) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api/upload/')) return path.replace('/api', '');
  if (path.startsWith('/api/userfiles/')) return path.replace('/api', '');
  return path.startsWith('/') ? path : `/${path}`;
}

function setStructureFileList(path?: string) {
  structureFileList.value = path
    ? [{ id: 'structure', name: '结构图片', status: 'finished', url: normalizeUploadUrl(path) } as UploadFileInfo]
    : [];
}

function setSelectedIconFileList(path?: string) {
  selectedIconFileList.value = path
    ? [{ id: 'selectedIcon', name: '选中图标', status: 'finished', url: normalizeUploadUrl(path) } as UploadFileInfo]
    : [];
}

/** 从任意上传返回的 URL 中提取相对路径（兼容旧版 /upload/、/userfiles/ 路径） */
function extractRelativePath(rawUrl?: string) {
  if (!rawUrl) return '';
  const clean = rawUrl.split('?')[0];
  const uploadIdx = clean.indexOf('/upload/');
  const userFileIdx = clean.indexOf('/userfiles/');
  if (uploadIdx >= 0) return clean.slice(uploadIdx);
  if (userFileIdx >= 0) return clean.slice(userFileIdx);
  return clean;
}

/**
 * 统一上传处理（custom-request 回调）。
 * 规范：见 docs/20260812-统一附件上传使用指南.md，module 使用 filemanager（图标文件统一以 filemanager/ 开头访问）。
 * 上传成功后把返回的 fileHref（相对路径）保存到对应字段，并刷新预览。
 */
async function handleStructureUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const fileHref = fileInfo?.fileHref || '';
    const relative = extractRelativePath(fileHref) || fileHref;
    formMenu.value.structureValue = relative;
    setStructureFileList(formMenu.value.structureValue);
    window.$message?.success('结构图片上传成功');
  } catch {
    // 上传失败时清空列表，避免残留 pending 卡片
    setStructureFileList();
    window.$message?.error('结构图片上传失败');
  }
}

/**
 * 统一上传处理（custom-request 回调）：选中图标。
 */
async function handleSelectedIconUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const fileHref = fileInfo?.fileHref || '';
    const relative = extractRelativePath(fileHref) || fileHref;
    formMenu.value.selectedIcon = relative;
    setSelectedIconFileList(formMenu.value.selectedIcon);
    window.$message?.success('选中图标上传成功');
  } catch {
    // 上传失败时清空列表，避免残留 pending 卡片
    setSelectedIconFileList();
    window.$message?.error('选中图标上传失败');
  }
}

// 20260830-陈伟华-菜单图标选择器适配层
// 字符串 ↔ MenuIconConfig 的编解码已抽到 menu-icon-uploader/icon-value.ts（应用分类表单共用），
// 序列化约定：upload→裸 url（向后兼容旧数据）/ library→library://url / iconify→iconify://name#color

/** 结构图片图标配置（字符串 ↔ MenuIconConfig 双向适配） */
const structureIconConfig = computed<MenuIconConfig | string>({
  get: () => parseIconValue(formMenu.value.structureValue),
  set: val => {
    formMenu.value.structureValue = iconConfigToString(val);
  }
});

/** 选中图标配置 */
const selectedIconConfig = computed<MenuIconConfig | string>({
  get: () => parseIconValue(formMenu.value.selectedIcon),
  set: val => {
    formMenu.value.selectedIcon = iconConfigToString(val);
  }
});

// 链接类型选项
const linkTypeOptions = [
  { label: 'URL路由', value: '1' },
  { label: '页面', value: '2' },
  { label: '弹框', value: '3' },
  { label: '流程', value: '4' },
  { label: '表格', value: '5' },
  { label: '应用', value: '6' },
  { label: '事件', value: '7' },
  { label: '报表', value: '8' },
  { label: '大屏', value: '9' },
  { label: '系统', value: '10' },
  { label: '视频文章', value: '11' },
  // 20261112-陈伟华：新增「文件」类型——对应链接从文件管理器里选一个文件/文件夹（复用 FileSelector）
  { label: '文件', value: '12' }
];

// 20260519-陈伟华-菜单管理100%对齐：补齐旧版“对象选择器”行为（流程/表格/应用/文章）
const flowModelOptions = ref<Array<{ label: string; value: string }>>([]);
const tableOptions = ref<Array<{ label: string; value: string }>>([]);
const appOptions = ref<Array<{ label: string; value: string }>>([]);
const articleOptions = ref<Array<{ label: string; value: string }>>([]);

const newFlowModelOptions = ref<Array<{ label: string; value: string }>>([]);
const newTableOptions = ref<Array<{ label: string; value: string }>>([]);
const newAppOptions = ref<Array<{ label: string; value: string }>>([]);
const newArticleOptions = ref<Array<{ label: string; value: string }>>([]);

function toSelectorOptions(source: MenuType[]) {
  return source
    .map(item => {
      const rawId = item.id ?? item.menuTypeId;
      if (rawId == null) return null;
      const id = String(rawId);
      const name = item.name || `对象-${id}`;
      return { label: `${name} (${id})`, value: id };
    })
    .filter(Boolean) as Array<{ label: string; value: string }>;
}

function normalizeListPayload(input: any): any[] {
  if (Array.isArray(input)) return input;
  if (Array.isArray(input?.rows)) return input.rows;
  if (Array.isArray(input?.list)) return input.list;
  if (Array.isArray(input?.data?.rows)) return input.data.rows;
  if (Array.isArray(input?.data?.list)) return input.data.list;
  if (Array.isArray(input?.data?.data)) return input.data.data;
  if (Array.isArray(input?.data)) return input.data;
  return [];
}

async function loadRealSelectorOptions() {
  try {
    // 20260520-陈伟华-菜单管理100%对齐：仅请求当前后端已实现且稳定的流程接口；其余对象使用菜单类型映射兜底，避免 404 噪音
    const flowRes = await fetchGetFlowDefinitionOptions({ pageNum: 1, pageSize: 200 });

    const flowList = normalizeListPayload(flowRes);
    flowModelOptions.value = flowList
      .map((item: any) => {
        const id = item.id ?? item.procId ?? item.modelId;
        const name = item.name ?? item.procName ?? item.modelName;
        if (id == null || !name) return null;
        return { label: String(name), value: String(id) };
      })
      .filter(Boolean) as Array<{ label: string; value: string }>;

    const fallbackOptions = toSelectorOptions(menuAllList.value);
    tableOptions.value = fallbackOptions;
    appOptions.value = fallbackOptions;
    articleOptions.value = fallbackOptions;

    newFlowModelOptions.value = [...flowModelOptions.value];
    newTableOptions.value = [...tableOptions.value];
    newAppOptions.value = [...appOptions.value];
    newArticleOptions.value = [...articleOptions.value];
    hydrateObjectDisplayNames();
  } catch {
    loadSelectorOptions();
  }
}

function loadSelectorOptions() {
  const options = toSelectorOptions(menuAllList.value);
  flowModelOptions.value = options;
  tableOptions.value = options;
  appOptions.value = options;
  articleOptions.value = options;
  newFlowModelOptions.value = options;
  newTableOptions.value = options;
  newAppOptions.value = options;
  newArticleOptions.value = options;
  hydrateObjectDisplayNames();
}

function getOptionsByType(type: '4' | '6' | '11' | '5', mode: 'url' | 'link') {
  if (mode === 'url') {
    if (type === '4') return flowModelOptions.value;
    if (type === '5') return tableOptions.value;
    if (type === '6') return appOptions.value;
    return articleOptions.value;
  }
  if (type === '4') return newFlowModelOptions.value;
  if (type === '5') return newTableOptions.value;
  if (type === '6') return newAppOptions.value;
  return newArticleOptions.value;
}

function getObjectLabelByValue(type: '4' | '6' | '11' | '5', value: string, mode: 'url' | 'link') {
  if (!value) return '';
  const hit = getOptionsByType(type, mode).find(item => item.value === String(value));
  return hit?.label ?? '';
}

function openObjectPicker(mode: 'url' | 'link', type: '4' | '6' | '11' | '5') {
  objectPickerMode.value = mode;
  objectPickerType.value = type;
  objectPickerKeyword.value = '';
  objectPickerTitle.value =
    type === '4' ? '选择业务流程' : type === '5' ? '选择表格' : type === '6' ? '选择应用' : '选择视频文章';
  objectPickerVisible.value = true;
}

function pickObjectOption(option: { label: string; value: string }) {
  if (objectPickerMode.value === 'url') {
    formMenu.value.href = option.label;
    // 20260519-陈伟华-菜单管理100%对齐：旧版显示名称，提交时用对应对象ID字段
    formMenu.value.urlCorresponding = option.value;
  } else {
    formMenu.value.linkHref = option.label;
    // 20260519-陈伟华-菜单管理100%对齐：旧版“新建对应对象ID”字段
    formMenu.value.backgroundColour = option.value;
  }
  objectPickerVisible.value = false;
}

function getFilteredObjectOptions() {
  const options = getOptionsByType(objectPickerType.value, objectPickerMode.value);
  const keyword = objectPickerKeyword.value.trim().toLowerCase();
  if (!keyword) return options;
  return options.filter(
    item => item.label.toLowerCase().includes(keyword) || item.value.toLowerCase().includes(keyword)
  );
}

// 打开方式选项
const wayListOptions = [
  { label: '当前窗口', value: '1' },
  { label: '新浏览器窗口', value: 'newPage' },
  { label: '弹框', value: 'modalWindow' },
  { label: '面板', value: '4' },
  { label: '容器', value: '5' },
  { label: '弹窗通知', value: 'popupBox' }
];

// 20260718-陈伟华-新增：菜单点击后打开方式【统一入口】。
// 说明：原"打开方式"（urlOpen，旧版）与"打开方式（点击后）"（openWay，新版）两个字段并存，
// 导致侧栏点击时 openWay 优先生效、用户在"打开方式"上改的 urlOpen 不生效。
// 20260816-修复：合并为单一"打开方式"下拉，统一写 openWay（侧栏点击唯一依据），urlOpen 仅作兼容同步。
// 选项值即 openWay 存储值，与侧栏 resolveOpenBehavior 一一对应。
const openWayOptions = [
  { label: '当前窗口', value: 'self' },
  { label: '新浏览器窗口', value: 'newPage' },
  { label: 'tab标签页', value: 'tab' },
  { label: '弹框', value: 'modalWindow' },
  { label: '面板', value: 'panel' },
  { label: '容器', value: 'container' },
  { label: '弹窗通知', value: 'popupBox' }
];

/** openWay -> 旧版 urlOpen 兼容值（openWay 为空时不覆盖） */
function openWayToLegacyUrlOpen(openWay: string): string | undefined {
  switch (openWay) {
    case 'self':
      return '1';
    case 'newPage':
      return 'newPage';
    case 'tab':
      return 'tab';
    case 'modalWindow':
      return 'modalWindow';
    case 'panel':
      return '4';
    case 'container':
      return '5';
    case 'popupBox':
      return 'popupBox';
    default:
      return undefined;
  }
}

/** 旧版 urlOpen -> openWay（仅当 openWay 为空时迁移旧数据） */
function legacyUrlOpenToOpenWay(urlOpen: string): string | undefined {
  switch (urlOpen) {
    case '1':
      return 'self';
    case 'newPage':
      return 'newPage';
    case 'tab':
      return 'tab';
    case 'modalWindow':
      return 'modalWindow';
    case '4':
      return 'panel';
    case '5':
      return 'container';
    case 'popupBox':
      return 'popupBox';
    default:
      return undefined;
  }
}

/**
 * 20260816-统一打开方式：表单回显后校正 openWay 与旧版 urlOpen 的一致性。
 * - openWay 有值：以 openWay 为准（侧栏点击唯一依据），无需处理
 * - openWay 为空但 urlOpen 有值：旧节点，按 urlOpen 迁移出 openWay，保存时自动补齐
 */
function reconcileOpenWay(data: Record<string, any>) {
  const openWay = String(data?.openWay ?? formMenu.value.openWay ?? '').trim();
  if (!openWay) {
    const urlOpen = String(data?.urlOpen ?? data?.openMode ?? '').trim();
    const migrated = urlOpen ? legacyUrlOpenToOpenWay(urlOpen) : undefined;
    if (migrated) {
      formMenu.value.openWay = migrated;
    }
  }
}

// 微标显示选项
const showListOptions = [
  { label: '显示', value: '1' },
  { label: '不显示', value: '2' }
];

// 微标格式选项
const formatListOptions = [
  { label: '圆形', value: '1' },
  { label: '数字', value: '2' }
];

// 微标位置选项
const siteListOptions = [
  { label: '左侧', value: '1' },
  { label: '右侧', value: '2' },
  { label: '右上角', value: '3' },
  // 20260520-陈伟华-菜单管理100%对齐：兼容旧库存量英文值，前端统一显示中文标签
  { label: '左侧', value: 'left' },
  { label: '右侧', value: 'right' },
  { label: '右上角', value: 'right-top' }
];

// 灯光选项
const showLightingOptions = [
  { label: '点亮', value: '1' },
  { label: '不点亮', value: '2' }
];

// 级别选项
const levelOptions = [
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' }
];

// 更多设置选项
// 20261117-chenweihua：是/否 保留为旧版「是否显示更多菜单」开关；新增 应用/剩余菜单 两个选项配置顶栏应用按钮
const moreShowListOptions = [
  { label: '是', value: '1' },
  { label: '否', value: '0' },
  { label: '应用', value: 'app' },
  { label: '剩余菜单', value: 'rest' }
];

// 20261117-chenweihua：应用按钮弹框内容类型
const appTypeOptions = [
  { label: '菜单', value: 'menu' },
  { label: 'URL', value: 'url' },
  { label: '剩余菜单', value: 'rest' }
];

// 20261117-chenweihua：应用网格样式1-6（对应UI参考图1-6）
const appStyleOptions = [
  { label: '样式1', value: '1' },
  { label: '样式2', value: '2' },
  { label: '样式3', value: '3' },
  { label: '样式4', value: '4' },
  { label: '样式5', value: '5' },
  { label: '样式6', value: '6' }
];

// 20261117-chenweihua：应用按钮位置（左侧=现折叠按钮位置；右侧=用户头像右边）
const appPosOptions = [
  { label: '左侧', value: 'left' },
  { label: '右侧', value: 'right' }
];

/** 更多设置切换：选「应用」时补齐类型/样式/位置默认值，避免回显空下拉 */
function handleMoreChange(value: string) {
  formMenu.value.more = value;
  if (value === 'app') {
    if (!formMenu.value.appType) formMenu.value.appType = 'menu';
    if (!formMenu.value.appStyle) formMenu.value.appStyle = '1';
    if (!formMenu.value.appPos) formMenu.value.appPos = 'left';
  }
}

// 结构选项
const bageTextOptions = [
  { label: '文字', value: 0 },
  { label: '图片', value: 1 },
  { label: '图文', value: 2 }
];

// 20261116-chenweihua：访问弹框出现策略（单选）
const popupStrategyOptions = [
  { label: '每次访问都弹', value: 'every' },
  { label: '每周首次访问（选周几）', value: 'weekly' },
  { label: '每月首次访问（选日期）', value: 'monthly' },
  { label: '每天 N 次', value: 'daily' },
  { label: '仅 N 次', value: 'total' }
];

// 周几选项：值与后端 LocalDate.getDayOfWeek().getValue() 一致（周一=1）
const popupWeekdayOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 }
];

// 每月日期选项：与 LocalDate.getDayOfMonth() 比较，选 31 时当月没有 31 日则不弹
const popupMonthDayOptions = Array.from({ length: 31 }, (_, index) => ({
  label: `${index + 1} 日`,
  value: index + 1
}));

/**
 * 20260822-修复：结构下拉展示值统一转 Number。
 * 后端 ext_data 中的 structure 可能序列化为字符串（"2"），与选项的数字 value 不严格相等时，
 * NSelect 会显示 raw value（如 "2"）而非 label（"图文"）；同时 formMenu.structure === 2 的
 * v-if 判断也会因字符串而失效（结构图片上传区域被隐藏）。这里在模板层兜底转 Number。
 */
const structureSelectValue = computed(() => {
  const v = formMenu.value.structure;
  if (v === undefined || v === null || v === '') return undefined;
  return Number(v);
});

// ==================== 方法 ====================

function unwrapPayload(res: any) {
  if (res == null) return null;
  if (typeof res === 'object' && 'data' in res) {
    return (res as any).data;
  }
  return res;
}

/** 加载菜单详情 */
function loadDetail() {
  if (!props.menuNodeId) return;
  fetchGetMenu(props.menuNodeId).then((res: any) => {
    // 20261028-陈伟华-加载失败必须可见：fetchGetMenu 走 createFlatRequest，
    // HTTP/网络层失败返回 { data: null, error } 且不抛错。原实现完全忽略 error，
    // 详情加载失败时表单静默停在"全空"状态，用户直接提交就把空值写库覆盖了原有图标/结构
    // （这正是"保存后图标消失、【结构】回落"的另一条路径）。
    const err = res && typeof res === 'object' ? res.error : null;
    if (err) {
      message.error(`菜单详情加载失败：${err?.response?.data?.msg || err.message || '请稍后重试'}`);
      return;
    }
    const data = unwrapPayload(res);
    if (data) {
      // 回显期间禁止"切换类型即清空链接"的逻辑误伤：等 watcher 这一轮 flush 结束后再解除
      hydratingMenu.value = true;
      Object.assign(formMenu.value, data);
      formMenu.value.sort = Number(data?.sort ?? 0);
      formMenu.value.parentId = normalizeParentId(data?.parentId ?? data?.parent?.id);
      // 20260816-统一打开方式：openWay 优先；旧节点 openWay 为空时按旧 urlOpen 迁移，保证侧栏点击遵循"打开方式"
      reconcileOpenWay(data);
      // 勾选框的布尔标记统一归一，避免后端字符串 "1"/"0" 让勾选状态显示错误
      normalizeFlagFields(data);
    }
    // 处理用户数据
    userList.value = [];
    userName.value = '';
    if (data?.sysMenuTypeUsers && data.sysMenuTypeUsers.length > 0) {
      const names: string[] = [];
      data.sysMenuTypeUsers.forEach((u: any) => {
        userList.value.push({
          id: u.userId,
          name: u.name,
          photo: u.photo
        });
        names.push(u.name);
      });
      userName.value = names.join(',');
    }
    // 微标显示
    if (formMenu.value.microscale === '1') {
      microscaleShow.value = '1';
    } else {
      microscaleShow.value = '';
    }
    setStructureFileList(formMenu.value.structureValue);
    setSelectedIconFileList(formMenu.value.selectedIcon);
    // 回显标记必须在本轮 watcher 执行完之后再解除（nextTick 的回调排在 watcher flush 之后）
    nextTick(() => {
      hydratingMenu.value = false;
    });
  });
}

/** 加载菜单类型列表（用于右键菜单选择） */
function loadMenuAllList() {
  fetchGetMenuTypeList().then((res: any) => {
    const list = Array.isArray(res) ? res : (res as any)?.data || [];
    menuAllList.value = list;
    // 20260519-陈伟华-菜单管理100%对齐：优先加载真实业务源对象选项，失败时回退菜单类型映射
    loadRealSelectorOptions();
  });
}

function collectTreeKeys(nodes: any[]): Array<string | number> {
  const keys: Array<string | number> = [];
  const walk = (list: any[]) => {
    list.forEach(node => {
      if (node?.key != null) keys.push(node.key);
      if (Array.isArray(node?.children) && node.children.length > 0) {
        walk(node.children);
      }
    });
  };
  walk(nodes);
  return keys;
}

function findParentPathKeys(nodes: any[], targetKey: string): Array<string | number> {
  const path: Array<string | number> = [];
  const dfs = (list: any[], acc: Array<string | number>): boolean => {
    for (const node of list) {
      const next = [...acc, node.key];
      if (String(node.key) === targetKey) {
        path.push(...next);
        return true;
      }
      if (Array.isArray(node.children) && node.children.length > 0 && dfs(node.children, next)) {
        return true;
      }
    }
    return false;
  };
  dfs(nodes, []);
  return path;
}

/**
 * 20260519-陈伟华-菜单管理对齐：加载当前菜单类型下的上级菜单树
 * 修复问题：新前端新增/编辑节点时“上级菜单”下拉为空
 */
function loadParentMenuTree() {
  if (!props.menuTypeId) {
    menuTreeOptions.value = [];
    return;
  }
  fetchGetMenuByMenuType(String(props.menuTypeId))
    .then((res: any) => {
      // 尝试多种可能的响应结构
      let raw: any[] = [];
      if (Array.isArray(res)) {
        raw = res;
      } else if (res && typeof res === 'object') {
        raw =
          res.data?.menuList ??
          res.menuList ??
          res.data?.rows ??
          res.rows ??
          res.data?.list ??
          res.list ??
          res.data?.data ??
          res.data ??
          res.result ??
          [];
      }

      const list = Array.isArray(raw) ? raw : [];

      if (list.length === 0) {
        menuTreeOptions.value = [{ label: '顶级菜单', key: '1', value: '1' }];
        menuTreeExpandedKeys.value = ['1'];
        return;
      }

      // 20260520-陈伟华-菜单管理100%对齐：兼容平铺/嵌套两种返回，统一构造成 TreeSelect 所需树结构
      const hasNestedChildren = list.some(item => Array.isArray(item?.children) && item.children.length > 0);

      const toNested = (items: any[]): any[] =>
        items.map(item => ({
          label: item.name ?? item.menuName ?? `菜单-${item.id ?? item.menuId}`,
          key: String(item.id ?? item.menuId),
          value: String(item.id ?? item.menuId),
          children: Array.isArray(item.children) && item.children.length > 0 ? toNested(item.children) : undefined
        }));

      const toFlatTree = (items: any[]): any[] => {
        const normalized = items
          .map(item => {
            const idRaw = item?.id ?? item?.menuId ?? item?.idLong;
            const parentRaw = item?.parentId ?? item?.parentIdLong ?? item?.parent?.id ?? item?.parent?.menuId ?? null;
            const id = idRaw == null ? '' : String(idRaw);
            const parentId = parentRaw == null || parentRaw === '' ? '0' : String(parentRaw);
            const menuName = item?.name ?? item?.menuName ?? item?.menu_name ?? '';
            return {
              raw: item,
              id,
              parentId,
              label: menuName || `菜单-${id}`,
              sort: Number(item?.sort ?? 0)
            };
          })
          .filter(item => Boolean(item.id) && item.id !== 'undefined' && item.id !== 'null');

        // 建立 id -> item 的映射
        const byId = new Map<string, (typeof normalized)[number]>();
        normalized.forEach(item => byId.set(item.id, item));

        // 按 parentId 分组
        const childrenMap = new Map<string, typeof normalized>();
        normalized.forEach(item => {
          const key = item.parentId || '0';
          const bucket = childrenMap.get(key) || [];
          bucket.push(item);
          childrenMap.set(key, bucket);
        });

        // 识别根节点：parentId 为 0/1，或者父节点不在列表中，或者 parentId 等于自己的 id
        const rootIds = normalized
          .filter(item => {
            if (item.parentId === '0' || item.parentId === '1' || item.parentId === item.id) return true;
            return !byId.has(item.parentId);
          })
          .sort((a, b) => a.sort - b.sort)
          .map(item => item.id);

        const visited = new Set<string>();
        const buildByParent = (pid: string): any[] => {
          const bucket = (childrenMap.get(pid) || []).sort((a, b) => a.sort - b.sort);
          return bucket.map(item => {
            visited.add(item.id);
            const children = buildByParent(item.id);
            return {
              label: item.label,
              key: item.id,
              value: item.id,
              children: children.length > 0 ? children : undefined
            };
          });
        };

        const roots: any[] = [];
        rootIds.forEach(rootId => {
          const rootItem = byId.get(rootId);
          if (!rootItem) return;
          visited.add(rootItem.id);
          const children = buildByParent(rootItem.id);
          roots.push({
            label: rootItem.label,
            key: rootItem.id,
            value: rootItem.id,
            children: children.length > 0 ? children : undefined
          });
        });

        // 兜底挂载孤儿节点
        const orphans = normalized
          .filter(item => !visited.has(item.id))
          .sort((a, b) => a.sort - b.sort)
          .map(item => ({
            label: item.label,
            key: item.id,
            value: item.id,
            children: undefined
          }));

        const unique = new Map<string, any>();
        [...roots, ...orphans].forEach(node => unique.set(String(node.key), node));
        return Array.from(unique.values());
      };

      const treeChildren = hasNestedChildren ? toNested(list) : toFlatTree(list);
      menuTreeOptions.value = [{ label: '顶级菜单', key: '1', value: '1', children: treeChildren }];

      // 20260520-陈伟华-菜单管理100%对齐：TreeSelect 默认展开全部，编辑态额外展开到当前父节点路径
      const rootTree = menuTreeOptions.value;
      const allKeys = collectTreeKeys(rootTree);
      const currentParentId = String(formMenu.value.parentId ?? props.parentId ?? '1');
      const pathKeys = findParentPathKeys(rootTree, currentParentId);
      const merged = new Set<Array<string | number>[number]>([...allKeys, ...pathKeys]);
      menuTreeExpandedKeys.value = Array.from(merged);
    })
    .catch(() => {
      menuTreeOptions.value = [{ label: '顶级菜单', key: '1', value: '1' }];
      menuTreeExpandedKeys.value = ['1'];
    });
}

/**
 * 归一布尔标记字段。
 * 后端 isShow / showLink 返回的是字符串 "1"/"0"，而勾选框用 `=== 1` 严格比较，
 * 不归一化就会出现「菜单明明在显示，编辑页的『是否显示』却没勾上」。
 * isShow 缺省按“显示”处理（与侧栏过滤规则一致），showLink 缺省按“不显示”（与表单默认值一致）。
 */
function normalizeFlagFields(source: Record<string, any> | null | undefined): void {
  formMenu.value.isShow = source?.isShow === 0 || source?.isShow === '0' ? 0 : 1;
  formMenu.value.showLink = source?.showLink === 1 || source?.showLink === '1' ? 1 : 0;
  normalizePopupFields(source);
}

/**
 * 20261116-chenweihua：弹框配置回显归一。
 * ext_data 里的数字可能是字符串（JSON 值随保存端而变），NInputNumber 拿到字符串会显示异常；
 * autoClose 的 0 是合法值（不自动关闭），不能用 || 兜底成默认 5。
 */
function normalizePopupFields(source: Record<string, any> | null | undefined): void {
  formMenu.value.popupEnable = String(source?.popupEnable ?? '0') === '1' ? '1' : '0';
  formMenu.value.popupWeekday = Number(source?.popupWeekday) || 1;
  formMenu.value.popupMonthDay = Number(source?.popupMonthDay) || 1;
  formMenu.value.popupLimit = Number(source?.popupLimit) || 1;
  const rawAutoClose = source?.popupAutoClose;
  // 空值走默认 5 秒；显式填 0 表示不自动关闭，必须原样保留
  const autoClose =
    rawAutoClose === undefined || rawAutoClose === null || rawAutoClose === '' ? 5 : Number(rawAutoClose);
  formMenu.value.popupAutoClose = Number.isFinite(autoClose) ? autoClose : 5;
}

/** 是否显示切换 */
function onChangeShow(checked: boolean) {
  formMenu.value.isShow = checked ? 1 : 0;
}

/** 微标显示切换 */
function showChangeSelect(val: string | null) {
  formMenu.value.microscale = val ?? undefined;
  microscaleShow.value = val ?? '';
}

/** 打开用户选择器 */
function changeUser() {
  // 20260520-陈伟华-菜单管理100%对齐：按指南通过 ref.show 打开用户选择器，并带入当前已选用户
  userSelectorRef.value?.show(userList.value as any);
}

/** 用户选择确认回调 */
function handleUserConfirm(users: { id: string | number; name: string; photo?: string }[]) {
  userList.value = users;
  if (users.length > 0) {
    userName.value = users.map(u => u.name).join('、');
    formMenu.value.sysMenuTypeUsers = users.map(u => ({ userId: u.id, name: u.name, photo: u.photo }));
    formMenu.value.reqType = '3';
  } else {
    userName.value = '';
    formMenu.value.sysMenuTypeUsers = [];
  }
}

/** 用户选择取消回调 */
function handleUserCancel() {
  // design/UserSelector 由内部维护显隐，这里保留空回调用于兼容模板事件
}

function isObjectLinkType(type: unknown) {
  return ['4', '5', '6', '11'].includes(String(type ?? ''));
}

/**
 * 20261112-陈伟华：链接类型「文件」的取值。
 *
 * <p>为什么不直接塞进 isObjectLinkType：对象类型（4/5/6/11）走的是既有约定
 * 「链接栏存显示名、*Corresponding 存对象ID」，并且 hydrateObjectDisplayNames()
 * 会按 type 用 getObjectLabelByValue 反查名称 —— '12' 没有对象数据源，
 * 混进去只会查不到名称、反而把已选链接清掉。</p>
 *
 * <p>文件类型同样按「链接栏存名称、*Corresponding 存文件ID」存储：
 * 门户/侧栏点菜单时用文件ID去 fileChildren 拉文件夹内容，用名称做展示。</p>
 */
const FILE_LINK_TYPE = '12';

/** 是否「文件」链接类型 */
function isFileLinkType(type: unknown) {
  return String(type ?? '') === FILE_LINK_TYPE;
}

/**
 * 由选择器写入链接（而非用户手填）的类型集合：对象四类 + 文件。
 * 这些类型的 *Corresponding 字段是有意义的数据，清理逻辑必须放行。
 */
const PICKER_LINK_TYPES = ['4', '5', '6', '11', FILE_LINK_TYPE];

/** 当前类型是否由选择器写链接 */
function isPickerLinkType(type: unknown) {
  return PICKER_LINK_TYPES.includes(String(type ?? ''));
}

function isUrlTypeObject() {
  return ['4', '6', '11'].includes(String(formMenu.value.urlType ?? ''));
}

function isLinkTypeObject() {
  return ['4', '6', '11'].includes(String(formMenu.value.linkType ?? ''));
}

function isReqTypeZero() {
  return formMenu.value.reqType === '1';
}

function isReqTypeOne() {
  return formMenu.value.reqType === '3';
}

function syncObjectIdByHref(mode: 'url' | 'link') {
  if (mode === 'url') {
    if (!isPickerLinkType(formMenu.value.urlType)) {
      formMenu.value.urlCorresponding = '';
    }
    return;
  }

  if (!isPickerLinkType(formMenu.value.linkType)) {
    formMenu.value.backgroundColour = '';
  }
}

function hydrateObjectDisplayNames() {
  // 20260519-陈伟华-菜单管理100%对齐：编辑态如果只有对象ID，回填展示名称，保持“输入框显示名称”交互一致
  const urlType = String(formMenu.value.urlType ?? '');
  if (['4', '5', '6', '11'].includes(urlType) && !String(formMenu.value.href ?? '').trim()) {
    const label = getObjectLabelByValue(
      urlType as '4' | '6' | '11' | '5',
      String(formMenu.value.urlCorresponding ?? ''),
      'url'
    );
    if (label) formMenu.value.href = label;
  }

  const linkType = String(formMenu.value.linkType ?? '');
  if (['4', '5', '6', '11'].includes(linkType) && !String(formMenu.value.linkHref ?? '').trim()) {
    const label = getObjectLabelByValue(
      linkType as '4' | '6' | '11' | '5',
      String(formMenu.value.backgroundColour ?? ''),
      'link'
    );
    if (label) formMenu.value.linkHref = label;
  }
}

function isApiSuccess(res: any) {
  // 20261028-陈伟华-"假成功"根因修复：菜单相关请求全部走 createFlatRequest（flat 模式），
  // 返回结构是 { data, error, response }，业务码在 res.data.code 而不是 res.code。
  // 原实现 `code == null` 兜底 → res.code 恒为 undefined → 条件恒真，
  // 于是 HTTP 层失败（error 有值、请求根本没写进库）也提示"操作成功"，
  // 用户以为保存了，实际侧栏没图标、再进表单【结构】和图标都"丢失"。
  // flat 模式下 error 就是唯一的失败判据；只有非 flat 的裸响应才回退看 code，
  // 且 code 缺失一律按失败处理（宁可误报失败，绝不伪装成功）。
  if (res && typeof res === 'object' && 'error' in res) return !res.error;
  const code = res?.code ?? res?.data?.code;
  return code === '0' || code === 0 || code === 200 || code === '200' || code === '0000';
}

/** 提取后端/网络层的失败原因，保证提示可直接定位问题 */
function apiErrorMessage(res: any): string {
  return (
    res?.error?.response?.data?.msg || res?.error?.message || res?.data?.msg || res?.msg || res?.message || '保存失败'
  );
}

/** 提交表单 */
async function handleSubmit() {
  if (!formMenu.value.name || !String(formMenu.value.name).trim()) {
    message.warning('请输入菜单名称');
    return;
  }

  if (formMenu.value.reqType === '1' && !String(formMenu.value.pwd ?? '').trim()) {
    message.warning('访问类型为密码时，请填写密码');
    return;
  }

  if (isObjectLinkType(formMenu.value.urlType) && !String(formMenu.value.href ?? '').trim()) {
    message.warning('请选择对应链接');
    return;
  }

  if (isObjectLinkType(formMenu.value.linkType) && !String(formMenu.value.linkHref ?? '').trim()) {
    message.warning('请选择新建对应链接');
    return;
  }

  // 20261112-陈伟华：链接类型=文件时必须真正选过文件/文件夹（ID 为空说明没选或已被清掉）
  if (isFileLinkType(formMenu.value.urlType) && !String(formMenu.value.urlCorresponding ?? '').trim()) {
    message.warning('请选择对应链接的文件');
    return;
  }

  if (isFileLinkType(formMenu.value.linkType) && !String(formMenu.value.backgroundColour ?? '').trim()) {
    message.warning('请选择新建对应链接的文件');
    return;
  }

  // 20261028-陈伟华-图片/图文结构必须配图：structure=1/2 时侧栏与预览一律用 structureValue
  // 作为图标（defaultMenu.ts / menuStyle.vue），留空保存只会写出"有结构没图标"的脏数据，
  // 现象和"配置了图标却不显示"完全一样且更难排查，所以提交前显式拦住。
  const currentStructure = structureSelectValue.value;
  if ((currentStructure === 1 || currentStructure === 2) && !String(formMenu.value.structureValue ?? '').trim()) {
    message.warning('结构为图片/图文时，请先在「结构图片」中配置图标');
    return;
  }

  // 处理 parentId
  // 20261102-陈伟华-核心修复：原写法 `String(formMenu.value.parentId ?? props.parentId ?? '1')`
  // 在用户「清空上级菜单」把节点升为顶级时（值为 null）会回退成 props.parentId ——
  // 也就是编辑时传入的原父级，于是提交的仍是旧父级，保存提示成功、库里 parent_id 一点没变，
  // 刷新后节点照旧挂在原来的子级下。这正是「设置顶级菜单不生效」的直接原因。
  // 现在清空/0/null 一律按顶级提交，不再回退到原父级。
  const resolvedParentId = normalizeParentId(formMenu.value.parentId);

  // 防止把节点挂到自己下面：父节点等于自身会形成环，树里该节点会直接消失（比“没生效”更难排查）
  if (props.menuNodeId && resolvedParentId === String(props.menuNodeId)) {
    message.warning('上级菜单不能选择自身');
    return;
  }

  // 20260816-统一打开方式：openWay 为空时默认"当前窗口"，并同步旧版 urlOpen 保持两字段一致，
  // 避免侧栏点击时旧字段残留值干扰（侧栏 openWay 优先，但旧版门户页面仍读 urlOpen）
  const openWayValue = String(formMenu.value.openWay ?? '').trim() || 'self';
  formMenu.value.openWay = openWayValue;
  formMenu.value.urlOpen = openWayToLegacyUrlOpen(openWayValue) ?? formMenu.value.urlOpen;

  const postData: Record<string, any> = {
    type: props.menuTypeId,
    ...formMenu.value
  };
  // 20260520-陈伟华-菜单管理100%对齐：同时提交 parentId 与 parent.id，兼容不同后端解析分支，避免父子关系丢失
  postData.parentId = resolvedParentId;
  postData.parent = { id: resolvedParentId };
  if (props.menuNodeId) {
    postData.id = props.menuNodeId;
  }
  // 20261028-陈伟华-结构值提交前规范化为 Number：消费端（defaultMenu.ts、menuStyle.vue、本表单）
  // 一律用严格比较 structure === 1/2 判定图片/图文结构，历史字符串 "2" 会被判成"无结构"→ 侧栏不显示图标。
  // NSelect 选出来的本就是 Number，这里只兜住"用户没动过下拉框、直接提交库里的旧字符串值"这一种情况。
  if (postData.structure !== undefined && postData.structure !== null && postData.structure !== '') {
    postData.structure = Number(postData.structure);
  }

  submitting.value = true;
  try {
    const res: any = await fetchSaveMenuNode(postData);

    if (isApiSuccess(res)) {
      message.success('操作成功');
      emit('success');
    } else {
      message.error(apiErrorMessage(res));
    }
  } catch (e: any) {
    message.error(e?.message || '保存失败');
  } finally {
    submitting.value = false;
  }
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadMenuAllList();
  syncParentForCreate();
  loadParentMenuTree();
  if (props.menuNodeId) {
    loadDetail();
  } else if (props.formData && Object.keys(props.formData).length > 0) {
    // 从外部传入的数据
    Object.assign(formMenu.value, props.formData);
    // 20261102-陈伟华-外部数据入口同样归一父节点，避免 parentId 为 null/0 时下拉空白、再提交写出脏值
    formMenu.value.parentId = normalizeParentId(props.formData.parentId ?? props.formData.parent?.id);
    normalizeFlagFields(props.formData);
    // 处理用户
    if (props.formData.sysMenuTypeUsers) {
      const names: string[] = [];
      props.formData.sysMenuTypeUsers.forEach((u: any) => {
        userList.value.push({ id: u.userId, name: u.name, photo: u.photo });
        names.push(u.name);
      });
      userName.value = names.join('、');
    }
    if (props.formData.microscale === '1') {
      microscaleShow.value = '1';
    }
    setStructureFileList(formMenu.value.structureValue);
    setSelectedIconFileList(formMenu.value.selectedIcon);
  } else {
    // 新增时设置默认值
    formMenu.value.isShow = 1;
    formMenu.value.sort = 5;
    formMenu.value.reqType = '0'; // 默认"无验证"
    formMenu.value.openWay = 'self'; // 20260816-统一打开方式：默认"当前窗口"
    formMenu.value.urlOpen = '1'; // 旧版字段同步"当前窗口"，保持两字段一致
    formMenu.value.microscale = '0'; // 默认"不显示"
    formMenu.value.more = '0'; // 默认"否"
    // 20261102-陈伟华-新增态父节点统一走 normalizeParentId，与编辑态/提交流程同一口径
    const createParentId = normalizeParentId(props.parentId);
    formMenu.value.parentId = createParentId;
    formMenu.value.parent = { id: createParentId === TOP_LEVEL_PARENT_ID ? 1 : createParentId };
    setStructureFileList();
    setSelectedIconFileList();
  }
});

watch(
  () => props.menuNodeId,
  val => {
    if (val) {
      loadDetail();
    } else if (props.formData && Object.keys(props.formData).length > 0) {
      Object.assign(formMenu.value, props.formData);
      normalizeFlagFields(props.formData);
    }
  }
);

// 20260519-陈伟华-菜单管理对齐：菜单类型变化时重载上级菜单树
watch(
  () => props.parentId,
  val => {
    // 20260520-陈伟华-菜单管理100%对齐：父节点切换时同步到表单，确保“点 + 新增子节点”真正挂到当前节点下
    if (!props.menuNodeId) {
      const pid = normalizeParentId(val);
      formMenu.value.parentId = pid;
      formMenu.value.parent = { id: pid === TOP_LEVEL_PARENT_ID ? 1 : pid };
    }
  }
);

watch(
  () => props.menuTypeId,
  () => {
    loadParentMenuTree();
  }
);

watch(
  () => props.formData,
  data => {
    if (data && Object.keys(data).length > 0) {
      Object.assign(formMenu.value, data);
      formMenu.value.sort = Number(data?.sort ?? 0);
      // 20261102-陈伟华-该 watcher 会把外部数据整体灌回表单，父节点必须同口径归一，
      // 否则一旦外部重新下发数据，用户刚改的上级菜单会被静默覆盖回原值（“保存后没生效”的另一条路径）
      formMenu.value.parentId = normalizeParentId(data.parentId ?? data.parent?.id);
      userList.value = [];
      userName.value = '';
      if (data.sysMenuTypeUsers && data.sysMenuTypeUsers.length > 0) {
        const names: string[] = [];
        data.sysMenuTypeUsers.forEach((u: any) => {
          userList.value.push({ id: u.userId, name: u.name, photo: u.photo });
          names.push(u.name);
        });
        userName.value = names.join('、');
      }
      if (data.microscale === '1') {
        microscaleShow.value = '1';
      }
      setStructureFileList(formMenu.value.structureValue);
      setSelectedIconFileList(formMenu.value.selectedIcon);
    }
  },
  { deep: true, immediate: false }
);

watch(
  () => formMenu.value.reqType,
  val => {
    // 20260519-陈伟华-菜单管理100%对齐：访问类型切换时清理互斥字段，避免旧值误提交
    if (val !== '1') {
      formMenu.value.pwd = '';
    }
    if (val !== 3) {
      userList.value = [];
      userName.value = '';
      formMenu.value.sysMenuTypeUsers = [];
    }
  }
);

watch(
  () => formMenu.value.more,
  val => {
    const more = String(val ?? '');
    // 20260519-陈伟华-菜单管理100%对齐：关闭“更多设置”时清空所有子字段
    if (more !== '1') {
      formMenu.value.moreCss = undefined;
      formMenu.value.pushType = undefined;
      formMenu.value.menuTypeId = undefined;
      formMenu.value.pointUrl = '';
      formMenu.value.windowWidth = '';
      formMenu.value.windowHeight = '';
    }
  }
);

watch(
  () => formMenu.value.pushType,
  val => {
    const pushType = String(val ?? '');
    if (String(formMenu.value.more ?? '') !== '1') return;
    // 20260519-陈伟华-菜单管理100%对齐：推送类型切换时只保留当前模式字段
    if (pushType === '1') {
      formMenu.value.menuTypeId = undefined;
    } else if (pushType === '2') {
      formMenu.value.pointUrl = '';
      formMenu.value.windowWidth = '';
      formMenu.value.windowHeight = '';
    } else {
      formMenu.value.menuTypeId = undefined;
      formMenu.value.pointUrl = '';
      formMenu.value.windowWidth = '';
      formMenu.value.windowHeight = '';
    }
  }
);

watch(
  () => formMenu.value.showLighting,
  val => {
    const lighting = String(val ?? '');
    // 20260519-陈伟华-菜单管理100%对齐：关闭灯光时清理灯光规则字段
    if (lighting !== '1') {
      formMenu.value.showLightingGuize = '';
      formMenu.value.length = '';
      formMenu.value.width = '';
      formMenu.value.level = undefined;
    }
  }
);

watch(
  () => formMenu.value.structure,
  val => {
    // 20260822-修复：后端 ext_data 中的 structure 可能序列化为字符串，统一规范为 Number，
    // 否则 NSelect value 与 bageTextOptions 的数字 value 不严格相等 → 显示 raw "2" 而非 label "图文"。
    if (val !== undefined && val !== null && val !== '' && typeof val !== 'number') {
      formMenu.value.structure = Number(val);
      return; // 改回 number 后会再次触发 watcher，下一次走到下方原逻辑
    }
    const structure = Number(val);
    // 20260519-陈伟华-菜单管理100%对齐：结构切换时清理互斥字段与上传预览
    if (structure !== 1 && structure !== 2) {
      formMenu.value.selectedIcon = '';
      setSelectedIconFileList();
    }
    if (structure === 0) {
      setStructureFileList();
    }
  }
);

// 20261112-陈伟华：详情回显不能被当成「用户切换链接类型」。
// loadDetail 用 Object.assign 一次性灌入 urlType 与 href，本 watcher 在下一个 tick 才执行，
// 旧实现无差别把非对象类型的 href 清空 —— 于是「URL路由」这类菜单（如 /wecom/chat）
// 一打开编辑，【对应链接】就变成空白；此时直接点保存还会把空值写回库里覆盖原链接。
// 判据：watcher 的 oldType 为 undefined 说明 urlType 是首次被赋值（回显），只做展示同步、不动数据；
// 有 oldType 才是用户在下拉里真实切换，这时清掉旧链接仍然正确。
watch(
  () => formMenu.value.urlType,
  (newType, oldType) => {
    // 20261112-陈伟华：用户真实切换了链接类型时，旧的「名称 + 对象ID」必须一起清空。
    // 原实现按"新类型是否需要选择器"分别判断，导致 文件(12) → 流程(4) 这种切换时
    // 名称还是文件夹名、urlCorresponding 还是文件夹ID，最终保存出一条指向错误对象的菜单。
    // 注意：详情回显（hydratingMenu）期间的赋值不是用户切换，必须放行，否则会把库里的链接清空。
    if (!hydratingMenu.value && oldType !== undefined && newType !== oldType) {
      formMenu.value.href = '';
      formMenu.value.urlCorresponding = '';
    }
    hydrateObjectDisplayNames();
    syncObjectIdByHref('url');
  }
);

// 20261112-陈伟华：同 urlType —— 切换 linkType 时同样要成对清空，避免残留上一类型的链接与ID
watch(
  () => formMenu.value.linkType,
  (newType, oldType) => {
    if (!hydratingMenu.value && oldType !== undefined && newType !== oldType) {
      formMenu.value.linkHref = '';
      formMenu.value.backgroundColour = '';
    }
    hydrateObjectDisplayNames();
    syncObjectIdByHref('link');
  }
);

watch(
  () => formMenu.value.href,
  () => {
    syncObjectIdByHref('url');
  }
);

watch(
  () => formMenu.value.linkHref,
  () => {
    syncObjectIdByHref('link');
  }
);
</script>

<template>
  <div class="add-child-form">
    <NForm label-placement="left" label-width="120">
      <!-- 第一行：是否显示 + 访问类型 + 密码/用户 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="是否显示">
            <NCheckbox :checked="formMenu.isShow === 1" @update:checked="onChangeShow" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="访问类型">
            <NSelect
              v-model:value="formMenu.reqType"
              :options="[
                { label: '无验证', value: '0' },
                { label: '密码验证', value: '1' },
                { label: '手机验证', value: '2' },
                { label: '用户验证', value: '3' },
                { label: '部门验证', value: '4' },
                { label: '角色验证', value: '5' }
              ]"
              placeholder="请选择"
              clearable
              style="width: 180px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="isReqTypeZero()">
          <NFormItem label="密码">
            <NInput v-model:value="formMenu.pwd" type="password" placeholder="请输入密码" style="width: 180px" />
          </NFormItem>
        </NGi>
        <NGi v-else-if="isReqTypeOne()">
          <NFormItem label="指定用户">
            <NSpace :size="8" align="center">
              <NInput
                v-model:value="userName"
                readonly
                placeholder="请选择用户"
                style="width: 180px"
                @click="changeUser"
                @focus="changeUser"
              />
              <NButton size="small" @click="changeUser">选择用户</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="默认文字">
            <NInput v-model:value="formMenu.fontSize" placeholder="默认字体大小" style="width: 120px" />
            <NColorPicker
              v-model:value="formMenu.color"
              :swatches="predefineColors"
              :show-alpha="true"
              :modes="['hex', 'rgb', 'hsl']"
              to="body"
              size="small"
              class="compact-color-picker"
            />
          </NFormItem>
        </NGi>
        <!-- 20260519-陈伟华-菜单管理100%对齐：补齐旧版“选中文字”配置 -->
        <NGi>
          <NFormItem label="选中文字">
            <NInput v-model:value="formMenu.selectedFontSize" placeholder="选中字体大小" style="width: 120px" />
            <NColorPicker
              v-model:value="formMenu.selectedColor"
              :swatches="predefineColors"
              :show-alpha="true"
              :modes="['hex', 'rgb', 'hsl']"
              to="body"
              size="small"
              class="compact-color-picker"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第二行：上级菜单 + 名称 + 副名称1 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="上级菜单">
            <!--
              20261102-陈伟华-两处修正：
              1) 清空（clearable）即「顶级菜单」：不再把值写成 null，而是直接落成顶级哨兵值，
                 避免提交阶段回退成原父级（详见 handleSubmit 注释），也避免清空后下拉显示空白。
              2) expanded-keys 由单向绑定改为 v-model：原先只传 :expanded-keys 不回写，
                 受控状态锁死，用户点箭头展开/收起没有任何反应。
            -->
            <NTreeSelect
              :value="formMenu.parentId"
              :options="menuTreeOptions"
              :expanded-keys="menuTreeExpandedKeys"
              :default-expand-all="true"
              placeholder="请选择上级菜单（清空即顶级）"
              clearable
              filterable
              show-path
              style="width: 240px"
              @update:value="handleParentChange"
              @update:expanded-keys="handleExpandedKeysChange"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="菜单名称">
            <NInput v-model:value="formMenu.name" placeholder="请输入菜单名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="副名称1">
            <NInput v-model:value="formMenu.subNameOne" placeholder="请输入副名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="副名称2">
            <NInput v-model:value="formMenu.subNameTwo" placeholder="请输入副名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="副名称3">
            <NInput v-model:value="formMenu.subNameThree" placeholder="请输入副名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="排序">
            <NInputNumber v-model:value="formMenu.sort" :min="0" :max="9999" style="width: 200px" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第三行：链接类型 + 打开方式 + 对应链接/弹窗尺寸 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="链接">
            <NSelect
              v-model:value="formMenu.urlType"
              :options="linkTypeOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="打开方式">
            <NSelect
              v-model:value="formMenu.openWay"
              :options="openWayOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.openWay === 'modalWindow'">
          <NFormItem label="弹窗尺寸">
            <NInput v-model:value="formMenu.popUpHeight" placeholder="高度" style="width: 96px" />
            <NInput v-model:value="formMenu.popUpWidth" placeholder="宽度" style="width: 96px; margin-left: 8px" />
          </NFormItem>
        </NGi>
        <NGi v-else>
          <NFormItem label="对应链接">
            <NInput
              v-if="formMenu.urlType === '1'"
              v-model:value="formMenu.href"
              placeholder="请输入URL路由"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '2'"
              v-model:value="formMenu.href"
              placeholder="请选择页面"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '3'"
              v-model:value="formMenu.href"
              placeholder="请选择弹框"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '4'"
              v-model:value="formMenu.href"
              placeholder="请选择业务流程"
              readonly
              style="width: 200px"
              @click="openObjectPicker('url', '4')"
            />
            <NInput
              v-else-if="formMenu.urlType === '5'"
              v-model:value="formMenu.href"
              placeholder="请选择表格"
              readonly
              style="width: 200px"
              @click="openObjectPicker('url', '5')"
            />
            <NInput
              v-else-if="formMenu.urlType === '6'"
              v-model:value="formMenu.href"
              placeholder="请选择应用"
              readonly
              style="width: 200px"
              @click="openObjectPicker('url', '6')"
            />
            <NInput
              v-else-if="formMenu.urlType === '7'"
              v-model:value="formMenu.href"
              placeholder="请选择事件"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '8'"
              v-model:value="formMenu.href"
              placeholder="请选择报表"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '9'"
              v-model:value="formMenu.href"
              placeholder="请选择大屏"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '10'"
              v-model:value="formMenu.href"
              placeholder="请选择系统"
              style="width: 200px"
            />
            <NInput
              v-else-if="formMenu.urlType === '11'"
              v-model:value="formMenu.href"
              placeholder="请选择视频文章"
              readonly
              style="width: 200px"
              @click="openObjectPicker('url', '11')"
            />
            <!-- 20261112-陈伟华：链接类型=文件时，点输入框弹出文件选择器（复用 FileSelector，单选） -->
            <NInput
              v-else-if="isFileLinkType(formMenu.urlType)"
              v-model:value="formMenu.href"
              placeholder="请选择文件"
              readonly
              style="width: 200px"
              @click="openFilePicker('url')"
            />
            <NInput v-else v-model:value="formMenu.href" placeholder="请先选择链接类型" style="width: 200px" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 对应对象ID（兼容） -->
      <NGrid :cols="1" :y-gap="8">
        <NGi v-if="isUrlTypeObject()">
          <NFormItem label="对应对象ID">
            <NInput
              v-model:value="formMenu.urlCorresponding"
              placeholder="可选：保留旧版对应对象ID"
              style="width: 600px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 新建 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="新建">
            <NSelect
              v-model:value="formMenu.linkType"
              :options="linkTypeOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="新建打开方式">
            <NSelect
              v-model:value="formMenu.openMode"
              :options="wayListOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="新窗口是否显示">
            <NCheckbox
              :checked="formMenu.showLink === 1"
              @update:checked="
                (v: boolean) => {
                  formMenu.showLink = v ? 1 : 0;
                }
              "
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 新建对应链接 -->
      <NGrid :cols="1" :y-gap="8">
        <NGi>
          <NFormItem label="对应链接">
            <NInput
              v-if="formMenu.linkType === '1'"
              v-model:value="formMenu.linkHref"
              placeholder="请输入URL路由"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '2'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择页面"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '3'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择弹框"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '4'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择业务流程"
              readonly
              style="width: 520px"
              @click="openObjectPicker('link', '4')"
            />
            <NInput
              v-else-if="formMenu.linkType === '5'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择表格"
              readonly
              style="width: 520px"
              @click="openObjectPicker('link', '5')"
            />
            <NInput
              v-else-if="formMenu.linkType === '6'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择应用"
              readonly
              style="width: 520px"
              @click="openObjectPicker('link', '6')"
            />
            <NInput
              v-else-if="formMenu.linkType === '7'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择事件"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '8'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择报表"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '9'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择大屏"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '10'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择系统"
              style="width: 600px"
            />
            <NInput
              v-else-if="formMenu.linkType === '11'"
              v-model:value="formMenu.linkHref"
              placeholder="请选择视频文章"
              readonly
              style="width: 520px"
              @click="openObjectPicker('link', '11')"
            />
            <!-- 20261112-陈伟华：同【对应链接】——文件类型点输入框弹出文件选择器 -->
            <NInput
              v-else-if="isFileLinkType(formMenu.linkType)"
              v-model:value="formMenu.linkHref"
              placeholder="请选择文件"
              readonly
              style="width: 520px"
              @click="openFilePicker('link')"
            />
            <NInput v-else v-model:value="formMenu.linkHref" placeholder="请输入" style="width: 600px" />
          </NFormItem>
        </NGi>
        <NGi v-if="isLinkTypeObject()">
          <NFormItem label="新建对象ID">
            <NInput
              v-model:value="formMenu.backgroundColour"
              placeholder="可选：保留旧版新建对象ID"
              style="width: 600px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 徽标 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="徽标">
            <NSelect
              v-model:value="formMenu.microscale"
              :options="showListOptions"
              placeholder="是否显示"
              clearable
              style="width: 120px"
              @update:value="showChangeSelect"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="microscaleShow === '1'">
          <NFormItem label="微标接口">
            <NInput v-model:value="formMenu.microscaleUrl" placeholder="微标接口" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi v-if="microscaleShow === '1'">
          <NFormItem label="微标格式">
            <NSelect
              v-model:value="formMenu.forma"
              :options="formatListOptions"
              placeholder="格式"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="microscaleShow === '1'">
          <NFormItem label="微标位置">
            <NSelect
              v-model:value="formMenu.site"
              :options="siteListOptions"
              placeholder="位置"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 更多设置 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="更多设置">
            <NSelect
              :value="formMenu.more"
              :options="moreShowListOptions"
              placeholder="是否显示"
              clearable
              style="width: 120px"
              @update:value="handleMoreChange"
            />
          </NFormItem>
        </NGi>
        <!-- 20261117-chenweihua：更多设置=应用 → 顶栏九点应用按钮配置（类型/位置/样式/指定URL） -->
        <template v-if="formMenu.more === 'app'">
          <NGi>
            <NFormItem label="类型">
              <NSelect
                v-model:value="formMenu.appType"
                :options="appTypeOptions"
                placeholder="类型"
                style="width: 120px"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="位置">
              <NSelect
                v-model:value="formMenu.appPos"
                :options="appPosOptions"
                placeholder="位置"
                style="width: 120px"
              />
            </NFormItem>
          </NGi>
          <!-- 类型=菜单：按样式展示该节点子菜单应用网格 -->
          <NGi v-if="formMenu.appType === 'menu'">
            <NFormItem label="样式">
              <NSelect
                v-model:value="formMenu.appStyle"
                :options="appStyleOptions"
                placeholder="样式"
                style="width: 120px"
              />
            </NFormItem>
          </NGi>
          <!-- 类型=URL：弹框 iframe 加载指定URL（复用 pointUrl/windowWidth/windowHeight 字段） -->
          <template v-if="formMenu.appType === 'url'">
            <NGi>
              <NFormItem label="指定URL">
                <NInput v-model:value="formMenu.pointUrl" placeholder="指定URL" style="width: 200px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="弹窗尺寸">
                <NSpace align="center" :size="4">
                  <NInputNumber v-model:value="formMenu.windowWidth" placeholder="宽" :min="100" style="width: 90px" />
                  <NText>×</NText>
                  <NInputNumber v-model:value="formMenu.windowHeight" placeholder="高" :min="100" style="width: 90px" />
                  <NText depth="3" style="font-size: 12px">px</NText>
                </NSpace>
              </NFormItem>
            </NGi>
          </template>
          <!-- 类型=剩余菜单：功能占位，后续版本实现 -->
          <NGi v-if="formMenu.appType === 'rest'">
            <NFormItem label="提示">
              <NText depth="3">剩余菜单功能暂未实现</NText>
            </NFormItem>
          </NGi>
        </template>
        <!-- 更多设置=剩余菜单：功能占位，后续版本实现 -->
        <NGi v-if="formMenu.more === 'rest'">
          <NFormItem label="提示">
            <NText depth="3">剩余菜单功能暂未实现</NText>
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.more === '1'">
          <NFormItem label="更多样式">
            <NSelect
              v-model:value="formMenu.moreCss"
              :options="[
                { label: '样式 1', value: '1' },
                { label: '样式 2', value: '2' },
                { label: '样式 3', value: '3' }
              ]"
              placeholder="请选择"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.more === '1'">
          <NFormItem label="推送类型">
            <NSelect
              v-model:value="formMenu.pushType"
              :options="[
                { label: '指定URL', value: '1' },
                { label: '菜单', value: '2' }
              ]"
              placeholder="请选择"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.more === '1' && formMenu.pushType === '2'">
          <NFormItem label="菜单选择">
            <NSelect
              v-model:value="formMenu.menuTypeId"
              :options="menuAllList.map(m => ({ label: m.name, value: String(m.id || m.menuTypeId || '') }))"
              placeholder="请选择菜单"
              clearable
              style="width: 200px"
            />
          </NFormItem>
        </NGi>
        <!-- 20260519-陈伟华-菜单管理100%对齐：补齐旧版“指定URL + 弹窗尺寸”字段 -->
        <NGi v-if="formMenu.more === '1' && formMenu.pushType === '1'">
          <NFormItem label="指定URL">
            <NInput v-model:value="formMenu.pointUrl" placeholder="请输入URL" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.more === '1' && formMenu.pushType === '1'">
          <NFormItem label="弹窗尺寸">
            <NInput v-model:value="formMenu.windowWidth" placeholder="宽" style="width: 80px" />
            <NInput v-model:value="formMenu.windowHeight" placeholder="高" style="width: 80px; margin-left: 8px" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 灯光 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="灯光">
            <NSelect
              v-model:value="formMenu.showLighting"
              :options="showLightingOptions"
              placeholder="请选择"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.showLighting === '1'">
          <NFormItem label="灯光规则">
            <NInput v-model:value="formMenu.showLightingGuize" placeholder="请输入" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.showLighting === '1'">
          <NFormItem label="宽高">
            <NInput v-model:value="formMenu.length" placeholder="高度" style="width: 60px" />
            <NInput v-model:value="formMenu.width" placeholder="宽度" style="width: 60px; margin-left: 8px" />
          </NFormItem>
        </NGi>
        <NGi v-if="formMenu.showLighting === '1'">
          <NFormItem label="级别">
            <NSelect
              v-model:value="formMenu.level"
              :options="levelOptions"
              placeholder="请选择"
              clearable
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 结构 -->
      <NGrid :cols="1" :y-gap="8">
        <NGi>
          <NFormItem label="结构">
            <!--
              20261028-陈伟华-去掉 clearable：清空后 structure=undefined 会连带 watcher 清掉 selectedIcon，
              而"文字结构(0)"本身就是可选项，用户想改回纯文字直接选「文字」即可，不需要"清空"这个第三态
            -->
            <NSelect
              :value="structureSelectValue"
              :options="bageTextOptions"
              placeholder="请选择图文结构"
              style="width: 200px"
              @update:value="
                (v: any) => {
                  formMenu.structure = v;
                }
              "
            />
          </NFormItem>
        </NGi>
        <!-- 20260830-陈伟华-菜单图标选择器（本地上传/图标库/在线图标三合一） -->
        <!-- 20260830-修复：使用 structureSelectValue（已转 Number）替代 formMenu.structure 直接比较，避免字符串"2" !== 数字2 导致结构图片区域不渲染 -->
        <NGi v-if="structureSelectValue === 1 || structureSelectValue === 2">
          <NFormItem label="结构图片">
            <NSpace align="start" :size="16">
              <div>
                <div style="margin-bottom: 8px">主图</div>
                <MenuIconUploader v-model="structureIconConfig" label="主图" />
              </div>
              <div>
                <div style="margin-bottom: 8px">选中图标</div>
                <MenuIconUploader v-model="selectedIconConfig" label="选中图标" />
              </div>
            </NSpace>
          </NFormItem>
        </NGi>
        <!--
          20261028-陈伟华-移除「结构内容」文本域与「文本内容」文本域：
          1) structureValue 在全部消费端（defaultMenu.ts / menuStyle.vue / CommerceMenu.vue /
             BusinessContainer.ts / 移动端）都只当作"图标或图片值"使用，没有任何地方读它做文本；
             原先 v-if="structureSelectValue !== 1" 的文本域与「主图」选择器双绑同一个 structureValue，
             图文(2)下两者互相覆盖 —— 选好的 iconify 图标会以裸串显示在文本域里，用户编辑文本域即清空图标。
          2)「文本内容」误绑 formMenu.name（菜单名称）：清空它会让提交卡在"请输入菜单名称"直接不发请求，
             保存看似成功实则零写入；图文结构的文字标签本就是菜单名称，表单上方已有该字段。
        -->
      </NGrid>

      <!-- 20261116-chenweihua：访问弹框。默认关闭，关闭时后端只看 popupEnable，其余字段不生效 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <NGi>
          <NFormItem label="访问弹框">
            <NCheckbox
              :checked="formMenu.popupEnable === '1'"
              @update:checked="(checked: boolean) => (formMenu.popupEnable = checked ? '1' : '0')"
            />
          </NFormItem>
        </NGi>
        <template v-if="formMenu.popupEnable === '1'">
          <NGi>
            <NFormItem label="弹框文字">
              <NInput v-model:value="formMenu.popupText" placeholder="请输入弹框文字" style="width: 280px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="弹框URL">
              <NInput v-model:value="formMenu.popupUrl" placeholder="【查看详情】跳转地址" style="width: 280px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="出现策略">
              <NSelect v-model:value="formMenu.popupStrategy" :options="popupStrategyOptions" style="width: 220px" />
            </NFormItem>
          </NGi>
          <NGi v-if="formMenu.popupStrategy === 'weekly'">
            <NFormItem label="星期">
              <NSelect v-model:value="formMenu.popupWeekday" :options="popupWeekdayOptions" style="width: 140px" />
            </NFormItem>
          </NGi>
          <NGi v-if="formMenu.popupStrategy === 'monthly'">
            <NFormItem label="日期">
              <NSelect v-model:value="formMenu.popupMonthDay" :options="popupMonthDayOptions" style="width: 140px" />
            </NFormItem>
          </NGi>
          <NGi v-if="formMenu.popupStrategy === 'daily' || formMenu.popupStrategy === 'total'">
            <NFormItem :label="formMenu.popupStrategy === 'daily' ? '每天次数' : '总次数'">
              <NInputNumber v-model:value="formMenu.popupLimit" :min="1" :max="9999" style="width: 140px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="自动关闭">
              <NInputNumber v-model:value="formMenu.popupAutoClose" :min="0" :max="3600" style="width: 140px" />
              <NText depth="3" style="margin-left: 8px">秒，0 表示不自动关闭</NText>
            </NFormItem>
          </NGi>
        </template>
      </NGrid>

      <!-- 自定义右键菜单 -->
      <NGrid :cols="1" :y-gap="8">
        <NGi>
          <NFormItem label="自定义右键菜单">
            <NSelect
              v-model:value="formMenu.contextMenuId"
              :options="menuAllList.map(m => ({ label: m.name, value: m.id || m.menuTypeId }))"
              placeholder="选择右键菜单"
              clearable
              style="width: 300px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 提交按钮 -->
      <div class="form-actions">
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </div>
    </NForm>

    <!-- 20261112-陈伟华：文件选择器（复用既有组件，linkType=文件时使用） -->
    <FileSelector v-model="filePickerVisible" allow-folder title="选择文件" @confirm="handleFilePicked" />

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserConfirm" @cancel="handleUserCancel" />

    <!-- 20260519-陈伟华-菜单管理100%对齐：对象选择弹窗（流程/表格/应用/文章） -->
    <NModal v-model:show="objectPickerVisible" preset="card" :title="objectPickerTitle" style="width: 640px">
      <div class="object-picker-body">
        <NInput
          v-model:value="objectPickerKeyword"
          placeholder="输入名称或ID筛选"
          clearable
          style="margin-bottom: 12px"
        />
        <div class="object-picker-list">
          <div
            v-for="item in getFilteredObjectOptions()"
            :key="`${item.value}-${item.label}`"
            class="object-picker-item"
            role="button"
            tabindex="0"
            @click="pickObjectOption(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="object-picker-label">{{ item.label }}</div>
            <div class="object-picker-id">ID: {{ item.value }}</div>
          </div>
          <NText v-if="getFilteredObjectOptions().length === 0" depth="3">暂无可选对象</NText>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.add-child-form {
  padding: 8px 0;
}

.form-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
  display: flex;
  justify-content: flex-start;
}

/*
 * 20261108-陈伟华-菜单配置工具栏「默认文字 / 选中文字」宽度比例调整：
 * 1) 字号输入框由 80px 加宽到 120px（见模板 style），占位文案可完整显示；
 * 2) 取色器收窄为 28×28 方形色块（size=small 触发区高 28px），与输入框同行比例协调。
 *
 * 为什么用 .add-child-form :deep(...) 而不是直接写 .compact-color-picker：
 * NColorPicker 把 $attrs 透传给内部的 ColorPickerTrigger 组件，类名虽然落在根节点上，
 * 但该节点拿不到 SFC 的 scopeId，scoped 的 .compact-color-picker 规则一条都匹配不上
 * （实测取色器仍被 naive-ui 的 .n-color-picker{width:100%} 撑满）。
 * 这里以模板里真实的 div.add-child-form（带 scopeId）作为锚点向下 :deep 定位，限定本表单内。
 * 另外 NFormItem 的内容区是 flex + nowrap，取色器原来占满剩余宽度（约 207px），
 * 字号输入框的 120px 还会被 flex-shrink 压回 85px；取色器缩到 28px 后整行只有 156px，
 * 不再触发收缩，输入框可保持完整 120px。
 */
.add-child-form :deep(.compact-color-picker) {
  margin-left: 8px;
  width: 28px;
  min-width: 28px;
  flex: 0 0 28px;
}

/*
 * 隐藏触发区里的色值文本：8 位色值（如 #FFFFFF99）宽度远超 28px，会横向溢出触发区，
 * 看上去控件被撑得很宽；紧凑色块只需要展示颜色本身。
 */
.add-child-form :deep(.compact-color-picker .n-color-picker__value) {
  display: none;
}

.object-picker-body {
  max-height: 60vh;
}

.object-picker-list {
  max-height: 46vh;
  overflow: auto;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  padding: 8px;
}

.object-picker-item {
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
}

.object-picker-item:hover {
  background: var(--n-color-hover);
}

.object-picker-label {
  font-weight: 500;
}

.object-picker-id {
  margin-top: 2px;
  font-size: 12px;
  opacity: 0.7;
}
</style>
