<script setup lang="ts">
/**
 * 工作台设置组件
 * 控制 /wecom/workbench 工作台首页各卡片显示，
 * 并为「轮播横幅」提供绑定轮播图数据（来自 /portal/portal/carousel 列播轮列表）。
 * 20260821-重构：配置通过后端 API 持久化，不再使用 localStorage。
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSwitch,
  NTag,
  // 信息栏目存在「父级—子级—子子级」的层级，用框架的 NTreeSelect（树形下拉）承载，
  // 数据模型为 TreeOption（key/label/children/disabled/isLeaf）。
  NTreeSelect,
  type TreeOption,
  type UploadFileInfo,
  useMessage
} from 'naive-ui';
import { uploadFile } from '@/service/api/system/personal-setting';
import { fetchActiveCarousels } from '@/service/api/carousel';
// 20261105-chenweihua：request 包装器对 data 推断为 any，接口返回需显式断言为契约类型，
// 否则下游 lambda 参数会触发 TS7006（隐式 any）
import {
  type AppClassify,
  type BusinessType,
  fetchGetAllAppClassifyList,
  fetchGetBusinessTypeList
} from '@/service/api/app-classify';
// 20261118-chenweihua：常用应用/系统应用改绑 /app-admin 的应用（与 /app-admin 列表同一接口）
import { type App, fetchGetAppSimpleList } from '@/service/api/system/app-admin';
import { fileFolders, fileList } from '@/service/api/filemanager';
import type { FileListItem, FolderItem } from '@/types/api/filemanager';
// 20261118-chenweihua：常用资料复用文件管理的文件选择器（目录钻取/搜索/多选），不再自建树形下拉
import FileSelector from '@/views/_business/filemanager/filemanager/components/FileSelector.vue';
import {
  type CardBackground,
  type WorkbenchCardConfig,
  getWorkbenchCardConfig,
  initWorkbenchConfig,
  setWorkbenchCardConfig
} from '@/views/wecom/components/workbench-config';

const message = useMessage();

/** 卡片显示开关（基于已保存配置初始化，仅作前端展示，保存时才写回） */
const config = reactive<WorkbenchCardConfig>({ ...getWorkbenchCardConfig() });

/** 卡片配置项说明列表（仅含布尔开关字段；轮播图/栏目等扩展字段单独在对应行渲染） */
const rows: {
  key: Exclude<
    keyof WorkbenchCardConfig,
    | 'carouselId'
    | 'noticeCarouselId'
    | 'noticeColumns'
    | 'quickApps'
    | 'appCategoryIds'
    | 'materials'
    | 'materialView'
    | 'bannerColorMode'
    | 'bannerColor'
    | 'whiteBannerColorMode'
    | 'whiteBannerColor'
    | 'statSources'
    | 'cardLayout'
  >;
  label: string;
  desc: string;
}[] = [
  { key: 'searchCarousel', label: '轮播横幅', desc: '工作台顶部轮播横幅（问候+搜索栏）' },
  // 20261002-chenweihua：白色横幅=轮播上方那张白色问候卡，与「轮播横幅」开关互不影响，底色可单独配
  { key: 'whiteBanner', label: '白色横幅', desc: '轮播上方白色问候卡（问候 + 待办/待阅/通知）' },
  { key: 'banner', label: '纯色横幅', desc: '工作台顶部纯色横幅问候卡' },
  { key: 'statCards', label: '动态数据', desc: '待办/已办/抄送/消息 动态统计数据' },
  // 20261013：工作台页已把「日历事项」与「待办数据」合并成一张卡，设置页同步只留一个开关
  { key: 'todoCalendarCard', label: '日历待办', desc: '月度日历与日程安排 + 待办/已办/抄送列表与占比图' },
  { key: 'noticeCard', label: '信息栏目', desc: '业务类型=信息 的应用分类' },
  // 20261118-chenweihua：常用应用/系统应用改选 /app-admin 的应用（原「首页应用分类」树无数据可选，已废弃）
  { key: 'quickCard', label: '常用应用', desc: '选择应用管理中的应用，在工作台常用应用卡展示' },
  { key: 'appSection', label: '系统应用', desc: '选择应用管理中的应用，在工作台系统应用区展示' },
  { key: 'materialCard', label: '常用资料', desc: '文件系统所选的文件夹/文件' }
];

/** 轮播图下拉选项（数据来自 /portal/portal/carousel 列播轮列表，仅取启用状态） */
const carouselOptions = ref<{ label: string; value: string | number }[]>([]);
const carouselLoading = ref(false);

// ══════════════════════════════════════════════════════════════
// 20261118-chenweihua：各行扩展设置的数据来源
//   · 信息栏目        ← app-classify 业务类型=信息 的分类（树形多选）
//   · 常用应用/系统应用 ← /app-admin 应用列表（平铺多选，绑定应用 id）
//   · 常用资料        ← 复用文件管理 FileSelector 选择文件夹/文件
// id 全部用 String()：后端雪花 ID 经 ToStringSerializer 序列化成字符串，
// Number() 会丢精度，且工作台侧存储的就是字符串 id，两侧口径必须一致。
// ══════════════════════════════════════════════════════════════

/** 信息栏目分类树（业务类型=信息，含子分类层级） */
const noticeColumnTree = ref<TreeOption[]>([]);
/** 信息栏目分类下拉加载中 */
const classifyLoading = ref(false);

/** 常用应用/系统应用共用的应用下拉选项（来自 /app-admin 应用列表，value=String(应用id)） */
const appOptions = ref<{ label: string; value: string }[]>([]);
const appsLoading = ref(false);

/** 常用资料 key→名称 映射（仅供已选标签回显；key 格式 folder:<id> / file:<id>，与工作台存储一致） */
const materialNameMap = ref<Record<string, string>>({});
/** 文件选择器弹窗可见性 */
const showFileSelector = ref(false);

/**
 * 业务类型名称 → code 映射
 * 分类表 businessType 字段存的是业务类型 code，历史数据可能直接存名称，匹配时二者都兼容
 */
const businessCodeMap = ref<Record<string, string>>({});

/** 加载业务类型字典（信息/首页应用 的 code 需在此解析，【首页应用】是运行期新增类型，code 不可写死） */
async function loadBusinessTypes() {
  const { data, error } = await fetchGetBusinessTypeList();
  if (error) {
    message.error('加载业务类型列表失败');
    return;
  }
  const map: Record<string, string> = {};
  ((data || []) as BusinessType[]).forEach(bt => {
    if (bt?.name) map[bt.name] = String(bt.code ?? '');
  });
  businessCodeMap.value = map;
}

/** 判断分类是否属于指定业务类型（同时兼容存 code 与存名称两种历史写法） */
function matchBusinessType(businessType: unknown, name: string): boolean {
  const v = String(businessType ?? '');
  if (!v) return false;
  return v === name || v === businessCodeMap.value[name];
}

/** 分类节点的公共形状：后端既可能返回嵌套 children，也可能返回平铺 parentId，两者都要能吃下 */
interface ClassifyNode {
  id: number | string;
  parentId?: number | string | null;
  name?: string;
  businessType?: string;
  status?: number;
  sort?: number;
  children?: ClassifyNode[];
}

/**
 * 后端 id → 树节点 key（字符串）
 * id 是雪花 ID，后端用 ToStringSerializer 序列化成字符串，这里不能再 Number()（会丢精度）；
 * null / undefined 统一收敛成空串，由调用方决定「跳过」还是「按根级处理」。
 */
function keyOf(id: unknown): string {
  const s = String(id ?? '');
  return s === 'undefined' || s === 'null' ? '' : s;
}

/**
 * 分类列表 → 树形下拉数据（按业务类型裁剪）
 *
 * 规则：
 * 1. 先把「嵌套 children」与「平铺 parentId」两种返回形态统一摊平成 id→节点、parentId→子节点集，
 *    保证无论后端怎么给都能还原出完整层级；
 * 2. 业务类型判定沿层级向下继承：父级命中则该分支整体可选（子分类通常不再单独标业务类型）；
 *    父级未命中但子孙命中时，父级仍出现在树里，但置 disabled 只作层级容器；
 * 3. 禁用分类（status=0）整支剔除；同级按 sort 升序。
 */
function buildClassifyTree(raw: ClassifyNode[], businessName: string): TreeOption[] {
  const nodeMap = new Map<string, ClassifyNode>();
  const collect = (list: ClassifyNode[]) => {
    list.forEach(n => {
      if (!n) return;
      const key = keyOf(n.id);
      if (!key) return;
      if (!nodeMap.has(key)) nodeMap.set(key, n);
      if (Array.isArray(n.children) && n.children.length) collect(n.children);
    });
  };
  collect(raw);

  const childMap = new Map<string, ClassifyNode[]>();
  const roots: ClassifyNode[] = [];
  nodeMap.forEach(n => {
    const pk = String(n.parentId ?? '');
    // parentId 为空/0 或指向不存在的节点（数据被删）时按根处理，避免整支丢失
    if (!pk || pk === '0' || !nodeMap.has(pk)) roots.push(n);
    else {
      const arr = childMap.get(pk);
      if (arr) arr.push(n);
      else childMap.set(pk, [n]);
    }
  });

  const bySort = (a: ClassifyNode, b: ClassifyNode) => (a.sort ?? 0) - (b.sort ?? 0);
  const walk = (node: ClassifyNode, inherited: boolean): TreeOption | null => {
    if (node.status === 0) return null;
    const key = String(node.id);
    const selectable = inherited || matchBusinessType(node.businessType, businessName);
    const kids = (childMap.get(key) || [])
      .slice()
      .sort(bySort)
      .map(c => walk(c, selectable));
    const children = kids.filter((x): x is TreeOption => x !== null);
    if (!selectable && !children.length) return null;
    const opt: TreeOption = { key, label: node.name || key, disabled: !selectable };
    if (children.length) opt.children = children;
    return opt;
  };

  return roots
    .slice()
    .sort(bySort)
    .map(r => walk(r, false))
    .filter((x): x is TreeOption => x !== null);
}

/** 加载信息栏目分类树（GET 全量分类，本地按业务类型=信息裁剪） */
async function loadClassifyOptions() {
  classifyLoading.value = true;
  try {
    if (!Object.keys(businessCodeMap.value).length) await loadBusinessTypes();
    const { data, error } = await fetchGetAllAppClassifyList();
    if (error) {
      message.error('加载应用分类列表失败');
      return;
    }
    noticeColumnTree.value = buildClassifyTree((data || []) as AppClassify[], '信息');
  } catch (err) {
    console.error(err);
    message.error('加载应用分类列表失败');
  } finally {
    classifyLoading.value = false;
  }
}

/**
 * 20261118-chenweihua：加载 /app-admin 应用列表作为常用应用/系统应用的下拉选项。
 * 与 wecom-apps 独立页同源（POST /sys/form/app/list）：通常返回裸数组，
 * 个别环境包成 { data: [] }，两种形态都兼容；过滤无 id/无名称的脏数据。
 */
async function loadApps() {
  appsLoading.value = true;
  try {
    const { data, error } = await fetchGetAppSimpleList();
    if (error) {
      message.error('加载应用列表失败');
      return;
    }
    const inner = (data as { data?: unknown } | null)?.data;
    const arr = Array.isArray(data) ? data : inner;
    const list = (Array.isArray(arr) ? arr : []) as App[];
    appOptions.value = list
      .filter(a => a && a.id !== undefined && a.id !== null && a.appName)
      .map(a => ({ label: a.appName as string, value: String(a.id) }));
  } catch (err) {
    console.error(err);
    message.error('加载应用列表失败');
  } finally {
    appsLoading.value = false;
  }
}

/**
 * 20261118-chenweihua：加载文件夹/文件名称映射，仅供已选常用资料标签回显。
 * 选择动作本身交给 FileSelector（支持任意层级钻取），这里不再构建目录树；
 * 文件夹取 fileFolders()，文件取 fileList()（过滤 folder/dir 行），key 口径与工作台存储一致。
 */
async function loadMaterialNames() {
  try {
    const [folderRes, fileRes] = await Promise.all([fileFolders(), fileList({ pageNo: 1, pageSize: 500 })]);
    const map: Record<string, string> = {};
    ((folderRes.data || []) as FolderItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id) map[`folder:${id}`] = f.fileName;
    });
    ((fileRes.data?.list || []) as FileListItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id && f.fileType !== 'folder' && f.fileType !== 'dir') map[`file:${id}`] = f.fileName;
    });
    // 已有名称（选择器确认时即时写入的）优先，避免被接口旧数据覆盖
    materialNameMap.value = { ...map, ...materialNameMap.value };
  } catch {
    // 回显失败静默降级：标签显示原始 key，不影响选择与保存
  }
}

/** FileSelector 确认回调：把所选文件夹/文件追加到常用资料（按 key 去重，保留已选） */
function onMaterialConfirm(files: FileListItem[]) {
  const keys = new Set(config.materials ?? []);
  files.forEach(f => {
    if (!f || f.id === undefined || f.id === null) return;
    // 目录判定与 FileSelector 同口径：folder=新数据，dir=历史库栏目
    const isFolder = f.fileType === 'folder' || f.fileType === 'dir';
    const key = `${isFolder ? 'folder' : 'file'}:${f.id}`;
    keys.add(key);
    materialNameMap.value[key] = f.fileName; // 即时回显，不等接口
  });
  config.materials = Array.from(keys);
}

/** 移除一个已选常用资料 */
function removeMaterial(key: string) {
  config.materials = (config.materials ?? []).filter(k => k !== key);
}

async function loadCarousels() {
  carouselLoading.value = true;
  try {
    const list = await fetchActiveCarousels();
    carouselOptions.value = list.map(c => ({
      label: c.title || c.name || `轮播图${c.id}`,
      value: c.id as string | number
    }));
  } catch (error) {
    console.error(error);
    message.error('加载轮播图列表失败');
  } finally {
    carouselLoading.value = false;
  }
}

/** 动态数据-数据源管理弹窗 */
const showStatSourceDialog = ref(false);

/** 数据源编辑态（config 统一为 string，便于表格绑定） */
type StatSourceEdit = { id: string; name: string; enabled: boolean; config: string };

/** 保证数据源列表可用（列表项取自配置并浅拷贝，编辑时不影响已持久化数据） */
const statSources = ref<StatSourceEdit[]>((config.statSources || []).map(s => ({ ...s, config: s.config ?? '' })));

/** 新增一个数据源行 */
function addStatSource() {
  statSources.value.push({ id: `src-${Date.now()}`, name: '新数据源', enabled: true, config: '' });
}

/** 删除指定数据源行（聚合源 all 不可删除） */
function removeStatSource(index: number) {
  statSources.value.splice(index, 1);
}

/** 保存全部卡片开关配置 */
async function save() {
  config.statSources = statSources.value.map(s => ({ ...s }));
  try {
    await setWorkbenchCardConfig(config);
    message.success('工作台设置已保存，刷新工作台后生效');
  } catch {
    message.error('工作台设置保存失败，请重试');
  }
}

// ══════════════════════════════════════════════════════════════
// 20260910-每张卡片的背景设置（无背景=透明 / 纯色背景 / 图片背景，参考主题设置的背景类型）
// ══════════════════════════════════════════════════════════════

/** 背景类型选项 */
const bgTypeOptions = [
  { label: '无背景（透明）', value: 'none' },
  { label: '纯色背景', value: 'color' },
  { label: '图片背景', value: 'image' }
];

/** 当前展开背景设置的卡片 key（同时只展开一行） */
const bgExpanded = ref<string | null>(null);
/** 当前展开行的背景图上传文件列表 */
const bgFileList = ref<UploadFileInfo[]>([]);

/** 取指定卡片的背景配置；缺省时按透明兜底并写回，保证模板 v-model 绑定安全 */
function bgOf(key: string): CardBackground {
  if (!config.cardBackgrounds) config.cardBackgrounds = {};
  if (!config.cardBackgrounds[key]) config.cardBackgrounds[key] = { type: 'none' };
  return config.cardBackgrounds[key];
}

/** 展开/收起某行背景设置，展开时同步该卡已保存的背景图预览 */
function toggleBg(key: string) {
  bgExpanded.value = bgExpanded.value === key ? null : key;
  if (bgExpanded.value === key) {
    const img = bgOf(key).image;
    bgFileList.value = img
      ? [{ id: key, name: img.split('/').pop() || 'background', status: 'finished', url: img } as UploadFileInfo]
      : [];
  }
}

/** 背景图本地上传（与主题设置一致，走 uploadFile 返回可访问地址） */
async function onBgUpload({ file }: { file: UploadFileInfo }) {
  const raw = file.file as File;
  const key = bgExpanded.value;
  if (!raw || !key) return;
  try {
    const uploaded = await uploadFile(raw, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const url = (fileInfo?.fileHref || '').split('?')[0];
    if (url) bgOf(key).image = url;
    bgFileList.value = [{ id: key, name: raw.name, status: 'finished', url } as UploadFileInfo];
  } catch {
    bgFileList.value = [];
  }
}

/** 挂载时从后端加载配置，并行加载轮播图/应用分类/文件系统下拉数据 */
onMounted(async () => {
  const loaded = await initWorkbenchConfig(true);
  Object.assign(config, loaded);
  loadCarousels();
  loadClassifyOptions();
  loadApps();
  loadMaterialNames();
});
</script>

<template>
  <div class="workbench-settings">
    <NCard title="工作台卡片显示" :bordered="false" class="wb-card">
      <p class="wb-desc">控制 /wecom/workbench 工作台首页各卡片是否显示，保存后进入工作台即可看到效果。</p>

      <div v-for="row in rows" :key="row.key" class="wb-row-wrap">
        <div class="wb-row">
          <div class="wb-info">
            <span class="wb-name">{{ row.label }}</span>
            <span class="wb-tip">{{ row.desc }}</span>
          </div>
          <!-- 功能设置区：中间留白给扩展设置，仅「轮播横幅」行提供轮播图绑定下拉 -->
          <div class="wb-extend">
            <template v-if="row.key === 'searchCarousel'">
              <NSelect
                class="wb-carousel-select"
                :value="config.carouselId ?? null"
                :options="carouselOptions"
                :loading="carouselLoading"
                placeholder="选择绑定的轮播图（不选则使用默认图）"
                clearable
                filterable
                @update:value="v => (config.carouselId = (v as string | number | null) ?? null)"
              />
            </template>
            <!-- 纯色横幅行：配色模式（跟随系统主题色 / 指定颜色）+ 颜色选择器 -->
            <template v-else-if="row.key === 'banner'" class="wb-banner-color">
              <NRadioGroup v-model:value="config.bannerColorMode">
                <NRadio value="theme">跟随系统主题色</NRadio>
                <NRadio value="custom">指定颜色</NRadio>
              </NRadioGroup>
              <NColorPicker
                v-if="config.bannerColorMode === 'custom'"
                :value="config.bannerColor ?? null"
                :show-alpha="false"
                size="small"
                class="wb-color-picker"
                @update:value="v => (config.bannerColor = typeof v === 'string' ? v : undefined)"
              />
            </template>
            <!-- 白色横幅行：底色设置与「纯色横幅」一致（跟随系统容器底色 / 指定颜色 + 颜色选择器） -->
            <template v-else-if="row.key === 'whiteBanner'">
              <NRadioGroup v-model:value="config.whiteBannerColorMode">
                <NRadio value="theme">跟随系统容器底色</NRadio>
                <NRadio value="custom">指定颜色</NRadio>
              </NRadioGroup>
              <NColorPicker
                v-if="config.whiteBannerColorMode === 'custom'"
                :value="config.whiteBannerColor ?? null"
                :show-alpha="false"
                size="small"
                class="wb-color-picker"
                @update:value="v => (config.whiteBannerColor = typeof v === 'string' ? v : undefined)"
              />
            </template>
            <!-- 信息栏目行：绑定轮播图 + 展示的信息栏目多选（flex 容器保证两个下拉左右间距） -->
            <template v-else-if="row.key === 'noticeCard'">
              <div class="wb-notice-extend">
                <NSelect
                  class="wb-notice-carousel-select"
                  :value="config.noticeCarouselId ?? null"
                  :options="carouselOptions"
                  :loading="carouselLoading"
                  placeholder="选择绑定的轮播图"
                  clearable
                  filterable
                  @update:value="v => (config.noticeCarouselId = (v as string | number | null) ?? null)"
                />
                <!-- 20261105-chenweihua：栏目可能是「父栏目 + 子栏目」，改树形多选 -->
                <NTreeSelect
                  class="wb-column-select"
                  :value="config.noticeColumns ?? []"
                  :data="noticeColumnTree"
                  :loading="classifyLoading"
                  placeholder="选择展示的信息栏目（可多选）"
                  multiple
                  checkable
                  :cascade="false"
                  clearable
                  filterable
                  @update:value="v => (config.noticeColumns = (v ?? []) as string[])"
                />
              </div>
            </template>
            <!-- 日历待办行：数据来源配置入口（驱动待办列表二级筛选 tab 与占比图） -->
            <template v-else-if="row.key === 'todoCalendarCard'">
              <NButton size="small" @click="showStatSourceDialog = true">管理数据来源</NButton>
              <span class="wb-extend-hint">配置各系统待办数据来源，驱动待办列表的二级筛选与计数</span>
            </template>
            <!--
              20261118-chenweihua：常用应用/系统应用改选 /app-admin 的应用（平铺多选、可搜索），
              存储字段不变（quickApps/appCategoryIds），值语义由分类 id 改为应用 id
            -->
            <template v-else-if="row.key === 'quickCard'">
              <div class="wb-app-extend">
                <NSelect
                  :value="config.quickApps ?? []"
                  :options="appOptions"
                  :loading="appsLoading"
                  placeholder="选择展示的应用（可多选，可搜索）"
                  multiple
                  clearable
                  filterable
                  :max-tag-count="3"
                  class="wb-wide-select"
                  @update:value="v => (config.quickApps = (v ?? []) as string[])"
                />
                <span class="wb-extend-hint">工作台「常用应用」卡展示所选应用</span>
              </div>
            </template>
            <template v-else-if="row.key === 'appSection'">
              <div class="wb-app-extend">
                <NSelect
                  :value="config.appCategoryIds ?? []"
                  :options="appOptions"
                  :loading="appsLoading"
                  placeholder="选择展示的应用（可多选，可搜索）"
                  multiple
                  clearable
                  filterable
                  :max-tag-count="3"
                  class="wb-wide-select"
                  @update:value="v => (config.appCategoryIds = (v ?? []) as string[])"
                />
                <span class="wb-extend-hint">工作台「系统应用」区展示所选应用</span>
              </div>
            </template>
            <!--
              常用资料行：20261118-chenweihua 复用文件管理 FileSelector 选择文件夹/文件（任意层级钻取、搜索、多选），
              已选项以可移除标签展示；存储格式不变（folder:<id> / file:<id>）
            -->
            <template v-else-if="row.key === 'materialCard'">
              <div class="wb-material-extend">
                <div class="wb-material-picker">
                  <NButton size="small" @click="showFileSelector = true">选择文件/文件夹</NButton>
                  <div v-if="(config.materials ?? []).length" class="wb-material-tags">
                    <NTag v-for="key in config.materials" :key="key" size="small" closable @close="removeMaterial(key)">
                      {{ materialNameMap[key] || key }}
                    </NTag>
                  </div>
                  <span v-else class="wb-extend-hint">未选择，工作台不展示常用资料</span>
                </div>
                <!-- 默认布局独占第二行，占满整行宽度 -->
                <div class="wb-extend-inline">
                  <span class="wb-extend-label">默认布局</span>
                  <NRadioGroup v-model:value="config.materialView" size="small">
                    <NRadio value="list">列表</NRadio>
                    <NRadio value="grid">宫格</NRadio>
                  </NRadioGroup>
                  <span class="wb-extend-hint">设置后生效于工作台预览页面</span>
                </div>
              </div>
            </template>
          </div>
          <!-- 20260910-背景设置按钮：展开该卡背景类型/颜色/图片配置（type=none 时高亮为默认态） -->
          <!-- 20261002-chenweihua：白色横幅行的底色由上面的「指定颜色」控件负责；通用背景面板写入的 cardBackgrounds.whiteBanner 不在卡片键白名单内、保存后会被丢弃，故此行不放该按钮，避免给出一个存不下来的入口 -->
          <NButton
            v-if="row.key !== 'whiteBanner'"
            size="small"
            quaternary
            :type="bgOf(row.key).type === 'none' ? 'default' : 'primary'"
            @click="toggleBg(row.key)"
          >
            背景
          </NButton>
          <NSwitch class="wb-switch" :value="config[row.key]" @update:value="v => (config[row.key] = v as boolean)" />
        </div>

        <!-- 20260910-背景设置面板（无背景=透明 / 纯色背景 / 图片背景，参考主题设置的背景类型） -->
        <div v-if="bgExpanded === row.key" class="wb-bg-panel">
          <div class="wb-bg-line">
            <span class="wb-extend-label">背景类型</span>
            <NSelect
              class="wb-bg-select"
              :value="bgOf(row.key).type"
              :options="bgTypeOptions"
              size="small"
              @update:value="v => (bgOf(row.key).type = v as CardBackground['type'])"
            />
          </div>
          <template v-if="bgOf(row.key).type === 'color'">
            <div class="wb-bg-line">
              <span class="wb-extend-label">背景色</span>
              <NColorPicker
                :value="bgOf(row.key).color ?? '#0E42D2'"
                :show-alpha="false"
                size="small"
                class="wb-bg-color"
                @update:value="v => (bgOf(row.key).color = typeof v === 'string' ? v : undefined)"
              />
            </div>
          </template>
          <template v-if="bgOf(row.key).type === 'image'">
            <div class="wb-bg-line">
              <span class="wb-extend-label">背景图地址</span>
              <NInput
                :value="bgOf(row.key).image ?? ''"
                size="small"
                placeholder="https://..."
                class="wb-bg-input"
                @update:value="v => (bgOf(row.key).image = v ? String(v) : undefined)"
              />
            </div>
            <div class="wb-bg-line">
              <span class="wb-extend-label">本地上传</span>
              <NUpload v-model:file-list="bgFileList" :max="1" accept="image/*" :custom-request="onBgUpload">
                <NButton size="small" type="primary">选择图片</NButton>
              </NUpload>
            </div>
          </template>
          <span class="wb-extend-hint">不设置背景时为透明，使用卡片默认样式；设置背景色或背景图后整张卡片生效。</span>
        </div>
      </div>

      <div class="wb-footer">
        <NButton type="primary" @click="save">保存设置</NButton>
      </div>
    </NCard>

    <!-- 待办数据-数据来源管理弹窗 -->
    <NModal v-model:show="showStatSourceDialog" preset="card" title="待办数据 · 数据来源" class="wb-source-modal">
      <p class="wb-source-desc">
        待办数据按「待办 / 待阅 / 通知」分类展示。此处配置参与聚合的异构系统数据源（如 人事系统 / ERP / 财务 等），
        各启用项会作为待办列表的二级筛选 tab；「全部」为聚合源，汇总所有启用的数据源。对接配置为后端联调预留。
      </p>
      <div class="wb-source-table">
        <div class="wb-source-row wb-source-head">
          <span>数据源名称</span>
          <span>启用</span>
          <span>对接配置（后端预留）</span>
          <span>操作</span>
        </div>
        <div v-for="(source, idx) in statSources" :key="source.id" class="wb-source-row">
          <NInput v-model:value="source.name" :disabled="source.id === 'all'" placeholder="如：人事系统" />
          <NSwitch v-model:value="source.enabled" :disabled="source.id === 'all'" />
          <NInput v-model:value="source.config" placeholder="请求地址 / 来源标识（可选，后端联调用）" />
          <NButton size="small" quaternary type="error" :disabled="source.id === 'all'" @click="removeStatSource(idx)">
            删除
          </NButton>
        </div>
        <div class="wb-source-add">
          <NButton size="small" @click="addStatSource">新增数据源</NButton>
        </div>
      </div>
    </NModal>

    <!-- 20261118-chenweihua：常用资料文件选择器（复用文件管理组件，允许文件夹+文件多选） -->
    <FileSelector
      v-model="showFileSelector"
      allow-folder
      allow-multiple
      title="选择常用资料（文件夹/文件）"
      @confirm="onMaterialConfirm"
    />
  </div>
</template>

<style scoped>
.wb-card {
  max-width: 900px;
}
.wb-desc {
  margin: 0 0 20px;
  font-size: 13px;
  color: var(--bs-text-3b);
  line-height: 1.6;
}
.wb-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--bs-line-4);
}
.wb-row:last-of-type {
  border-bottom: none;
}
.wb-info {
  flex: 0 0 180px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.wb-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--bs-text-1);
}
.wb-tip {
  font-size: 12px;
  color: var(--bs-text-4);
}
/* 中间功能设置区：占用剩余空间，让右侧开关靠右对齐 */
.wb-extend {
  flex: 1;
  display: flex;
  justify-content: flex-start;
}
.wb-carousel-select {
  width: 320px;
  max-width: 100%;
}
.wb-banner-color {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wb-notice-extend {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wb-notice-carousel-select {
  width: 190px;
  max-width: 100%;
}
.wb-column-select {
  width: 190px;
  max-width: 100%;
}
/* 常用应用/系统应用/常用资料 行的扩展选择区 */
.wb-app-extend {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wb-wide-select {
  width: 320px;
  max-width: 100%;
}
/* 常用资料扩展区：纵向排列，资料选择占第一行，默认布局占第二行（整行宽） */
.wb-material-extend {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  max-width: 100%;
}
/* 20261118-chenweihua：资料选择区 = 选择按钮 + 已选标签（横向排列、自动换行） */
.wb-material-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.wb-material-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.wb-color-picker {
  width: 90px;
}
.wb-extend-hint {
  font-size: 12px;
  color: var(--bs-text-4);
}
/* 「默认布局」选择组的内联横向排列 */
.wb-extend-inline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wb-extend-label {
  font-size: 13px;
  color: var(--bs-text-2b);
  white-space: nowrap;
}
.wb-switch {
  flex-shrink: 0;
}
.wb-source-modal {
  width: 760px;
  max-width: 92vw;
}
.wb-source-desc {
  margin: 0 0 14px;
  font-size: 13px;
  color: var(--bs-text-3b);
  line-height: 1.6;
}
.wb-source-table {
  border: 1px solid var(--bs-line-8);
  border-radius: 8px;
  overflow: hidden;
}
.wb-source-row {
  display: grid;
  grid-template-columns: 180px 90px 1fr 80px;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border-bottom: 1px solid var(--bs-line-4);
}
.wb-source-row:last-child {
  border-bottom: none;
}
.wb-source-head {
  background: var(--surface-bg-color);
  font-size: 13px;
  font-weight: 600;
  color: var(--bs-text-2b);
}
.wb-source-add {
  padding: 10px 12px;
}
.wb-footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--bs-line-4);
  display: flex;
  justify-content: flex-end;
}
</style>
