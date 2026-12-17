<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NColorPicker,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { TreeSelectOption, UploadFileInfo } from 'naive-ui';
import {
  type App,
  type AppClassify,
  fetchDeleteApp,
  fetchDeleteAppClassify,
  fetchGetAppClassifyDetail,
  fetchGetAppClassifyTree,
  fetchGetAppSimpleList,
  fetchGetDataSelectorList,
  fetchGetFlowList,
  fetchGetFlowStepList,
  fetchGetLegacyDictOptions,
  fetchGetMenuTypeList,
  fetchGetTableDesignList,
  fetchSaveAppClassify
} from '@/service/api/system/app-admin';
import { uploadFile } from '@/service/api/system/personal-setting';
import { useUserStore } from '@/store/plugins/userStoreCompat';
import { openAppInNewWindow } from '@/utils/app-link';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import FileSelector from '@/views/_business/file/file/selector/FileSelector.vue';
// 20261019-安全整改：CKEditor 5（GPL-2.0+ 双授权 + 两个编辑器内 XSS CVE）→ RichTextEditor（tiptap 3.32.0，MIT）
// 报告编号：SEC-16-04（P1 GPL 授权）/ SEC-12-06（P2 粘贴型 XSS）。
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
// 20261109-chenweihua：读取当前登录人，用于 tab「我新建的」数量统计

// 20260816-陈伟华-统一附件上传：应用图标/图片/截图改用统一附件上传接口（见 docs/20260812-统一附件上传使用指南.md）

defineOptions({ name: 'AppAdmin' });

const userStore = useUserStore();
/** 20261109-chenweihua：当前登录账号，用于匹配 App.createUser/createBy */
const currentUsername = computed(() => userStore.userInfo.username || userStore.userInfo.name || '');

const message = useMessage();

// 状态
const loading = ref(false);
const saving = ref(false);
const classifyModalLoading = ref(false);
const activeTab = ref('0');
const viewType = ref<'list' | 'card'>('list');
const currentPage = ref(1);

// 分类数据
interface TreeNode {
  key: string;
  label: string;
  value: string | number;
  title?: string;
  scopedSlots?: { icon: string };
  children?: TreeNode[];
  data?: AppClassify;
}

const groupSelect = ref<TreeNode[]>([]);
const allAppList = ref<App[]>([]);
/**
 * 20261109-chenweihua：tab 数量标签改从实际应用列表算，不再写死。
 * 口径：全部=列表总条数；我新建的=createUser/createBy 等于当前登录账号；
 * 我在使用/我购买的：现有接口无对应字段，暂置 0，后续后端补齐再接入。
 */
const tabArr = computed(() => [
  { name: '全部', value: '0', tag: allAppList.value.length || null },
  {
    name: '我新建的',
    value: '1',
    tag: allAppList.value.filter(a => getCreateUser(a) && getCreateUser(a) === currentUsername.value).length || null
  },
  { name: '我在使用', value: '2', tag: null },
  { name: '我购买的', value: '3', tag: null }
]);

// Modal 状态
const classifyModalVisible = ref(false);
const classifyModalTitle = ref('新建应用分类');
const editingClassifyId = ref<string | number | null>(null);

const classifyTreeModalVisible = ref(false);

const appModalVisible = ref(false);
const appModalTitle = ref('新建应用');
const editingAppUuid = ref<string | null>(null);
const appModalLoading = ref(false);

// 分类表单
const classifyForm = reactive({
  id: undefined as string | number | undefined,
  // 20261109-chenweihua：「上级分类」改为树下拉选择，值取分类节点 id（字符串，避免雪花号丢精度），
  // null 表示一级分类
  parentId: null as string | number | null,
  groupName: '',
  title: '',
  parentIds: '',
  sort: 1,
  isShow: '1',
  // 是否在应用页面显示，默认关；开启后 /wecom/apps-standalone 才会展示该分类及其下应用
  showInApps: '0',
  // 编辑回显用，避免保存时后端按空编码重新生成、改动原分类编码
  classifyCode: '',
  pcShow: '1',
  appShow: '1',
  topping: '0',
  listStyle: '1',
  range: '1',
  briefIntroduction: '',
  titleColour: '',
  briefIntroductionColour: '',
  agencyWork: '',
  workDone: '',
  reserveOne: '',
  reserveTwo: '',
  reserveTre: '',
  icon: '',
  webIcon: '',
  backgroundImage: '',
  showImg: '',
  menuCss: '',
  navigationCss: '',
  groupParameter: ''
});

// 应用表单
const appForm = reactive<App>({
  uuid: undefined,
  appCode: '',
  appName: '',
  appNoun: '',
  linkType: undefined,
  linkUrl: '',
  appShowStatus: 1,
  openMode: undefined,
  tableFormId: '' as string,
  dataSelectorId: '' as string,
  busFlowStepId: '' as string,
  webIcon: '',
  appIcon: '',
  opemIcon: '',
  appGroup: undefined,
  subscriptUrl: '',
  busFlowId: undefined,
  modelId: undefined,
  appDescription: '',
  price: undefined,
  isTrial: 0,
  trialDay: undefined,
  computerIcon: '',
  phoneIcon: '',
  tableIcon: '',
  oaOpenType: false,
  menuId: '',
  navigationCss: '',
  roleButton: '',
  showCounts: '',
  buttonCss: '',
  button: '',
  frameCss: '',
  popUpHeight: '',
  popUpWidth: '',
  sortNo: 1
});

const webIconPreview = ref('');
const appIconPreview = ref('');
const pcScreenshots = ref<string[]>(['', '', '']);
const appScreenshots = ref<string[]>(['', '', '']);
const padScreenshots = ref<string[]>(['', '', '']);
const publishValue = ref<number[]>([]);
const menuDisplayValue = ref<number[]>([]);
const isTrial = ref(false);
const appShowStatus = ref(true);
const userNameList = ref('');
const userNamePcList = ref('');
const userNameDepList = ref('');
const userNamePcDepList = ref('');
const defaultUserNameList = ref('');
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const fileSelectorVisible = ref(false);
const currentUserSelectorType = ref<'app' | 'pc' | 'default'>('app');
const currentDeptSelectorType = ref<'app' | 'pc'>('app');
const selectedAppUsers = ref<any[]>([]);
const selectedPcUsers = ref<any[]>([]);
const selectedDefaultUsers = ref<any[]>([]);
const selectedAppDepts = ref<any[]>([]);
const selectedPcDepts = ref<any[]>([]);

const linkTypeOptions = ref<{ label: string; value: string | number }[]>([
  { label: '内部链接', value: 'url' },
  { label: '业务流程', value: 'bussProcess' },
  { label: '数据表格', value: 'table' },
  { label: '文件', value: 'file' },
  { label: '表格选择器', value: 'tableSelector' },
  { label: '任务中心', value: 'task' },
  { label: '文件列表', value: 'fileList' },
  { label: '菜单', value: 'menu' }
]);
const openModeOptions = ref<{ label: string; value: string | number }[]>([
  { label: '当前页打开', value: 'current' },
  { label: '新窗口打开', value: 'newWindow' },
  { label: '弹窗打开', value: 'modalWin' },
  { label: '全屏打开', value: 'fullScreen' }
]);
const appTypeOptions = ref<{ label: string; value: string | number; children?: any[] }[]>([]);
const industryOptions = ref<{ label: string; value: string | number; children?: any[] }[]>([]);
const tableOptions = ref<{ label: string; value: string | number }[]>([]);
const selectorOptions = ref<{ label: string; value: string | number; type?: string }[]>([]);
const flowOptions = ref<{ label: string; value: string | number; modelid?: string }[]>([]);
const stepOptions = ref<{ label: string; value: string | number }[]>([]);
const menuOptions = ref<{ label: string; value: string | number }[]>([]);
const navigationOptions = [
  { label: '样式1', value: '1' },
  { label: '样式2', value: '2' },
  { label: '样式3', value: '3' }
];
const publishOptions = [
  { label: '上架应用', value: 0 },
  { label: '桌面应用', value: 1 },
  { label: '推荐应用', value: 2 },
  { label: '精品应用', value: 3 },
  { label: '默认应用', value: 4 }
];
const menuDisplayOptions = [
  { label: '显示LOGO', value: 0 },
  { label: '显示头像', value: 1 },
  { label: '显示消息', value: 2 },
  { label: '显示退出', value: 3 },
  { label: '显示搜索', value: 4 }
];

// 辅助
// 20260816-陈伟华-统一附件上传：图片URL直接使用相对路径，由 Vite 代理转发到后端静态资源映射
function getImageUrl(path?: string) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  // 确保路径以 / 开头
  const normalized = path.replace(/^\//, '');
  return `/${normalized}`;
}

function normalizeNumber(value: unknown): number | undefined {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeInteger(value: unknown): number | undefined {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.trunc(parsed);
}

// 加载分类树
async function loadGroupSelect() {
  try {
    const res = await fetchGetAppClassifyTree();
    if (res.data) {
      groupSelect.value = buildTree(res.data as unknown as AppClassify[]);
    }
  } catch {
    /* ignore */
  }
}

function buildTree(data: AppClassify[]): TreeNode[] {
  return data.map(item => ({
    key: String(item.id),
    // 独立表以 groupName 为准，兼容别名只作旧数据回退
    label: item.groupName || item.classifyName || item.classifyCode || '',
    value: item.id!,
    title: item.groupName || item.classifyName || item.classifyCode || '',
    data: item,
    children: item.children?.length ? buildTree(item.children) : undefined
  }));
}

/**
 * 20261109-chenweihua：「上级分类」下拉选项沿用分类树；编辑时排除当前分类自身，
 * 被排除的节点其 children 也不再遍历，所以自己的子孙同样不可选，天然避免把分类挂到自己下面形成环。
 */
function filterParentOptions(nodes: TreeNode[], excludeKey: string | number | null): TreeNode[] {
  return nodes
    .filter(node => node.key !== String(excludeKey ?? ''))
    .map(node => ({
      ...node,
      children: node.children?.length ? filterParentOptions(node.children, excludeKey) : undefined
    }));
}

// 20261214：当前 naive-ui 的 TreeSelectOption 带索引签名（[k: string]: unknown），
// 本地 TreeNode 接口没有，整体赋值会被判不可分配；运行期只读 key/label/children，形状一致，
// 这里显式收口，避免为了过类型把 TreeNode 整体放宽成索引签名。
const parentClassifyOptions = computed(
  () => filterParentOptions(groupSelect.value, editingClassifyId.value) as unknown as TreeSelectOption[]
);

// 加载应用列表
async function loadAppList() {
  loading.value = true;
  try {
    // 20261109-chenweihua：管理页必须能看到全部应用（含 app_show_status=0 的未上架/隐藏应用）。
    // findSubscriptAppList 后端固定只查 app_show_status=1，一旦编辑时把该字段写成 0，
    // 应用就从本页彻底消失且无法再编辑；改用 /sys/form/app/list（不按显示状态过滤），
    // 既避免「编辑后不见了」，也让存量被写成 0 的应用能重新出现在列表里。
    const res = await fetchGetAppSimpleList();
    if (res.data) {
      const payload = res.data as any;
      if (Array.isArray(payload)) {
        allAppList.value = payload;
      } else if (Array.isArray(payload?.data)) {
        allAppList.value = payload.data;
      } else {
        allAppList.value = [];
      }
    }
  } catch {
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

const pagedAppList = computed(() => {
  const size = viewType.value === 'card' ? 17 : 15;
  const start = (currentPage.value - 1) * size;
  return allAppList.value.slice(start, start + size);
});

const legacyColumns = computed(() => [
  {
    title: '应用图标',
    key: 'webIcon',
    align: 'center' as const,
    // 20261109-chenweihua：NAvatar 默认背景是灰色（--n-color: #c2c2c2），应用图标多为
    // 透明底 PNG，图片画布内的透明区域会把灰底透出来，形成一圈灰色方块；
    // color 传 transparent 让背景透明，只显示图标本身
    render: (row: App) =>
      h(NAvatar, {
        shape: 'square',
        size: 56,
        src: getImageUrl(row.webIcon),
        color: 'transparent'
      })
  },
  // 20261109-chenweihua：应用名称改为居左显示，便于扫读长名称
  { title: '应用名称', key: 'appName', align: 'left' as const },
  {
    title: '应用分类',
    key: 'appGroupName',
    align: 'center' as const,
    // 20261109-chenweihua：后端只返回 appGroup（分类 ID 串），没有 appGroupName，
    // 直接展示会露出雪花 ID；这里复用宫格视图的中文名解析（按逗号拆分映射分类 label）
    render: (row: App) => getAppGroupName(row) || '-'
  },
  {
    title: '创建时间',
    key: 'createtime',
    // 20261110-chenweihua：「2026-11-09 23:27:42」约 135px，加上单元格左右 24px 内边距固定 170px，
    // 避免自适应宽度把它挤成两行
    width: 170,
    align: 'center' as const,
    render: (row: any) => row.createtime || row.createTime || '-'
  },
  {
    title: '创建人员',
    key: 'createUser',
    align: 'center' as const,
    render: (row: any) => row.createUser || row.createBy || '-'
  },
  {
    title: '使用人员',
    key: 'useUser',
    align: 'center' as const,
    render: (row: any) =>
      Array.isArray(row.useUser)
        ? row.useUser.map((item: any) => item.name || item.nickName || item.userName).join('、')
        : '-'
  },
  {
    title: '是否上架',
    key: 'app',
    align: 'center' as const,
    render: (row: App) =>
      String(row.app || '')
        .split(',')
        .includes('0')
        ? '是'
        : '否'
  },
  {
    title: '操作',
    key: 'actions',
    // 20261110-chenweihua：查看/编辑/删除三个文字按钮 + 间距约需 108px，再加单元格左右 24px 内边距，
    // 列宽不足会自动换行；固定 140px 保证一行放得下
    width: 140,
    align: 'center' as const,
    render: (row: App) =>
      h(NSpace, { justify: 'center' }, () => [
        h(NButton, { text: true, type: 'primary', onClick: () => openApp(row) }, { default: () => '查看' }),
        h(NButton, { text: true, type: 'primary', onClick: () => handleEditApp(row) }, { default: () => '编辑' }),
        // 20261116-chenweihua：列表视图的删除原先点了就直删，与宫格视图（NPopconfirm）不一致，
        // 误点无法挽回；这里补上二次确认弹框，确认后才真正调用删除接口
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDeleteApp(row) },
          {
            trigger: () => h(NButton, { text: true, type: 'error' }, { default: () => '删除' }),
            default: () => '确认删除该应用？'
          }
        )
      ])
  }
]);

// 获取分类下的应用
function getAppsByGroup(groupId: string | number): App[] {
  return allAppList.value.filter(app => {
    const groups = String(app.appGroup || '').split(',');
    return groups.includes(String(groupId));
  });
}

function getAppGroupName(app: App) {
  const groups = String(app.appGroup || '').split(',');
  return (
    groupSelect.value
      .filter(group => groups.includes(String(group.value)))
      .map(group => group.label)
      .join('、') ||
    (app as any).appGroupName ||
    ''
  );
}

function getCreateUser(app: App) {
  return (app as any).createUser || (app as any).createBy || '';
}

function isPublishedApp(app: App) {
  return String(app.app || '')
    .split(',')
    .includes('0');
}

// 按钮操作
function handleAddClassify() {
  classifyModalTitle.value = '新建应用分类';
  editingClassifyId.value = null;
  resetClassifyForm();
  classifyModalVisible.value = true;
}

function handleEditClassify(node: TreeNode) {
  classifyModalTitle.value = '编辑应用分类';
  editingClassifyId.value = node.key;
  resetClassifyForm();
  classifyModalLoading.value = true;
  classifyModalVisible.value = true;
  fetchGetAppClassifyDetail(node.value)
    .then(res => {
      if (res.data) {
        const d = res.data as any;
        // 独立表返回的字段名与表单一致，Object.assign 即可全量回显；
        // 下面只修正几个口径容易串的字段：背景色不能覆盖背景图片、备注不能覆盖简介。
        Object.assign(classifyForm, d, {
          // 20261109-chenweihua：分类 id 是雪花号，转 Number 会丢精度导致下拉回显不上；
          // 后端 0/null 都表示一级分类，这里统一置空让「上级分类」不选中
          parentId:
            d.parentId === null || d.parentId === undefined || String(d.parentId) === '0' ? null : String(d.parentId),
          groupName: d.groupName ?? d.classifyName ?? d.name ?? '',
          classifyCode: d.classifyCode ?? d.code ?? '',
          showInApps: d.showInApps === '1' ? '1' : '0',
          isShow: String(d.isShow ?? '1'),
          backgroundImage: d.backgroundImage ?? '',
          briefIntroduction: d.briefIntroduction ?? d.remark ?? ''
        });
      }
      classifyModalLoading.value = false;
    })
    .catch(() => {
      classifyModalLoading.value = false;
    });
}

async function handleDeleteClassify(node: TreeNode) {
  try {
    await fetchDeleteAppClassify(node.value);
    message.success('删除成功');
    await loadGroupSelect();
  } catch {
    message.error('删除失败');
  }
}

// 8 个选项只服务新增/编辑弹窗，首屏不必拉；首次打开弹窗时才加载一次
let legacyOptionsLoaded = false;
function ensureLegacyOptions() {
  if (legacyOptionsLoaded) return;
  legacyOptionsLoaded = true;
  loadLegacyOptions();
}

function handleAddApp() {
  appModalTitle.value = '新建应用';
  editingAppUuid.value = null;
  resetAppForm();
  appModalVisible.value = true;
  ensureLegacyOptions();
}

async function handleEditApp(row: App) {
  appModalTitle.value = '编辑应用';
  ensureLegacyOptions();
  editingAppUuid.value = row.uuid || null;
  appModalLoading.value = true;
  appModalVisible.value = true;
  resetAppForm();
  Object.assign(appForm, row);
  appForm.price = normalizeNumber((row as any).price);
  appForm.trialDay = normalizeInteger((row as any).trialDay);
  appForm.sortNo = normalizeInteger((row as any).sortNo) ?? 1;
  appForm.popUpHeight = normalizeInteger((row as any).popUpHeight) as any;
  appForm.popUpWidth = normalizeInteger((row as any).popUpWidth) as any;
  if (row.appGroup) appForm.appGroup = String(row.appGroup).split(',') as any;
  appForm.oaOpenType =
    row.oaOpenType === true || row.oaOpenType === 'true' || row.oaOpenType === 1 || row.oaOpenType === '1';
  webIconPreview.value = row.webIcon || '';
  appIconPreview.value = row.appIcon || '';
  pcScreenshots.value = row.computerIcon ? [...row.computerIcon.split(','), '', '', ''].slice(0, 3) : ['', '', ''];
  appScreenshots.value = row.phoneIcon ? [...row.phoneIcon.split(','), '', '', ''].slice(0, 3) : ['', '', ''];
  padScreenshots.value = row.tableIcon ? [...row.tableIcon.split(','), '', '', ''].slice(0, 3) : ['', '', ''];
  if (row.app) publishValue.value = (row.app as string).split(',').map(Number);
  if (row.roleButton) menuDisplayValue.value = row.roleButton.split(',').map(Number);
  // 20261109-chenweihua：后端 JacksonConfig 全局把 Number 序列化成字符串（防雪花 ID 丢精度），
  // appShowStatus 实际返回的是 "1"/"0" 而非数字 1，直接 === 1 恒为 false，
  // 会让「手机显示」显示成未勾选、保存时写回 0，应用随即从 findSubscriptAppList（只查
  // app_show_status=1）里消失。这里统一归一成数字再比较。
  appShowStatus.value = normalizeNumber(row.appShowStatus) === 1;
  isTrial.value = normalizeNumber(row.isTrial) !== 1;
  selectedAppUsers.value = (row.useUser as any[]) || [];
  selectedPcUsers.value = (row.pcUseUser as any[]) || [];
  selectedDefaultUsers.value = (row.defaultUser as any[]) || [];
  selectedAppDepts.value = (row.useDepartment as any[]) || [];
  selectedPcDepts.value = (row.pcUseDepartment as any[]) || [];
  userNameList.value = selectedAppUsers.value
    .map(item => item.name || item.nickName || item.userName || item.userId)
    .join(',');
  userNamePcList.value = selectedPcUsers.value
    .map(item => item.name || item.nickName || item.userName || item.userId)
    .join(',');
  defaultUserNameList.value = selectedDefaultUsers.value
    .map(item => item.name || item.nickName || item.userName || item.userId)
    .join(',');
  userNameDepList.value = selectedAppDepts.value.map(item => item.name || item.deptName || item.officeId).join(',');
  userNamePcDepList.value = selectedPcDepts.value.map(item => item.name || item.deptName || item.officeId).join(',');
  if (row.busFlowId) await handleFlowChange(row.busFlowId);
  appModalLoading.value = false;
}

async function handleDeleteApp(row: App) {
  try {
    await fetchDeleteApp(row.id as string | number);
    message.success('删除成功');
    await loadAppList();
  } catch {
    message.error('删除失败');
  }
}

// 保存分类
async function handleSaveClassify() {
  if (!classifyForm.groupName) {
    message.warning('请输入分类名称');
    return;
  }
  saving.value = true;
  try {
    // 独立表覆盖弹窗全部字段，原样提交即可，不再走旧接口的 13 字段白名单
    await fetchSaveAppClassify(classifyForm as any);
    message.success('保存成功');
    classifyModalVisible.value = false;
    await loadGroupSelect();
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存应用
async function handleSaveApp() {
  if (!appForm.appName) {
    message.warning('请输入应用名称');
    return;
  }
  if (!appForm.appGroup) {
    message.warning('请选择应用分类');
    return;
  }
  if (!appForm.linkType) {
    message.warning('请选择链接');
    return;
  }
  appModalLoading.value = true;
  try {
    // 自动生成 appCode（如果未提供）
    if (!appForm.appCode) {
      appForm.appCode = `app_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    }
    if (appForm.linkType === 'task') appForm.linkUrl = '/task/list';
    if (appForm.linkType === 'fileList') appForm.linkUrl = '/file';
    if (Array.isArray(appForm.appGroup)) appForm.appGroup = appForm.appGroup.join(',') as any;
    appForm.app = publishValue.value.join(',') as any;
    appForm.roleButton = menuDisplayValue.value.join(',') as any;
    appForm.appShowStatus = appShowStatus.value ? 1 : 0;
    appForm.isTrial = isTrial.value ? 0 : 1;
    appForm.computerIcon = pcScreenshots.value.filter(Boolean).join(',');
    appForm.phoneIcon = appScreenshots.value.filter(Boolean).join(',');
    appForm.tableIcon = padScreenshots.value.filter(Boolean).join(',');
    appForm.useUser = selectedAppUsers.value.map(item => ({ userId: item.userId || item.id }));
    appForm.pcUseUser = selectedPcUsers.value.map(item => ({ userId: item.userId || item.id }));
    appForm.defaultUser = selectedDefaultUsers.value.map(item => ({ userId: item.userId || item.id }));
    appForm.useDepartment = selectedAppDepts.value.map(item => ({ officeId: item.deptId || item.id || item.officeId }));
    appForm.pcUseDepartment = selectedPcDepts.value.map(item => ({
      officeId: item.deptId || item.id || item.officeId
    }));
    const { fetchSaveApp } = await import('@/service/api/system/app-admin');
    await fetchSaveApp(appForm);
    message.success('保存成功');
    appModalVisible.value = false;
    await loadAppList();
  } catch {
    message.error('保存失败');
  } finally {
    appModalLoading.value = false;
  }
}

// 重置表单
function resetClassifyForm() {
  Object.assign(classifyForm, {
    id: undefined,
    parentId: null,
    groupName: '',
    title: '',
    parentIds: '',
    sort: 1,
    isShow: '1',
    showInApps: '0',
    classifyCode: '',
    pcShow: '1',
    appShow: '1',
    topping: '0',
    listStyle: '1',
    range: '1',
    briefIntroduction: '',
    titleColour: '',
    briefIntroductionColour: '',
    agencyWork: '',
    workDone: '',
    reserveOne: '',
    reserveTwo: '',
    reserveTre: '',
    icon: '',
    webIcon: '',
    backgroundImage: '',
    showImg: '',
    menuCss: '',
    navigationCss: '',
    groupParameter: ''
  });
}

function resetAppForm() {
  Object.assign(appForm, {
    id: undefined,
    uuid: undefined,
    appCode: '',
    appName: '',
    appNoun: '',
    linkType: undefined,
    linkUrl: '',
    appShowStatus: 1,
    openMode: undefined,
    tableFormId: '',
    dataSelectorId: '',
    busFlowStepId: '',
    webIcon: '',
    appIcon: '',
    opemIcon: '',
    appGroup: '',
    subscriptUrl: '',
    busFlowId: '',
    modelId: '',
    appDescription: '',
    price: undefined,
    isTrial: 0,
    trialDay: undefined,
    computerIcon: '',
    phoneIcon: '',
    tableIcon: '',
    oaOpenType: false,
    menuId: '',
    navigationCss: '',
    roleButton: '',
    showCounts: '',
    buttonCss: '',
    button: '',
    frameCss: '',
    popUpHeight: '',
    popUpWidth: '',
    sortNo: 1,
    source: undefined
  });
  webIconPreview.value = '';
  appIconPreview.value = '';
  pcScreenshots.value = ['', '', ''];
  appScreenshots.value = ['', '', ''];
  padScreenshots.value = ['', '', ''];
  publishValue.value = [];
  menuDisplayValue.value = [];
  isTrial.value = false;
  appShowStatus.value = true;
  selectedAppUsers.value = [];
  selectedPcUsers.value = [];
  selectedDefaultUsers.value = [];
  selectedAppDepts.value = [];
  selectedPcDepts.value = [];
  userNameList.value = '';
  userNamePcList.value = '';
  userNameDepList.value = '';
  userNamePcDepList.value = '';
  defaultUserNameList.value = '';
}

// 上传（统一附件上传 custom-request）
// 20260816-陈伟华-统一附件上传：不再细粒度控制文件 input 的 DOM，而是通过 n-upload 的 custom-request
// 回调调用统一 uploadFile(file, 'filemanager') 上传，自动携带 Authorization，规避旧 :action 时 401。
/** 上传单个文件，返回统一上传返回的相对路径（fileHref），上传失败返回空串 */
async function uploadOne(file: File): Promise<string> {
  const uploaded = await uploadFile(file, 'filemanager');
  const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  return (info as any)?.fileHref || '';
}

/** 分类图片上传（custom-request 回调） */
function classifyUpload(field: 'icon' | 'webIcon' | 'backgroundImage' | 'showImg') {
  return async ({ file }: { file: UploadFileInfo }) => {
    const rawFile = file.file as File;
    if (!rawFile) return;
    try {
      const url = await uploadOne(rawFile);
      if (url) (classifyForm as any)[field] = url;
      window.$message?.success('上传成功');
    } catch {
      window.$message?.error('上传失败');
    }
  };
}

/** 单图上传（custom-request 回调）：PC图标/APP图标/展开按钮 */
function singleUpload(field: 'webIcon' | 'appIcon' | 'button') {
  return async ({ file }: { file: UploadFileInfo }) => {
    const rawFile = file.file as File;
    if (!rawFile) return;
    try {
      const url = await uploadOne(rawFile);
      if (url) {
        (appForm as any)[field] = url;
        // 20261214：模板里的 ref 会被自动解包，调用点传进来的是字符串而不是 Ref，
        // 原实现 `preview.value = url` 会在严格模式抛错并被 catch 成「上传失败」，
        // 改为按字段名在内部写回预览 ref。
        if (field === 'webIcon') webIconPreview.value = url;
        else if (field === 'appIcon') appIconPreview.value = url;
      }
      window.$message?.success('上传成功');
    } catch {
      window.$message?.error('上传失败');
    }
  };
}

/** 截图上传（custom-request 回调） */
function screenshotUpload(target: string[], index: number) {
  return async ({ file }: { file: UploadFileInfo }) => {
    const rawFile = file.file as File;
    if (!rawFile) return;
    try {
      const url = await uploadOne(rawFile);
      // 20261214：模板传的是 pcScreenshots.value（数组本身），原实现读 target.value
      // 恒为 undefined → 抛错并吞成「上传失败」；改为原地写数组，ref 同样能感知。
      if (url) target[index] = url;
      window.$message?.success('上传成功');
    } catch {
      window.$message?.error('上传失败');
    }
  };
}

/** 清空单图（PC图标/APP图标/展开按钮） */
function clearSingleImage(field: 'webIcon' | 'appIcon' | 'button') {
  (appForm as any)[field] = '';
  if (field === 'webIcon') webIconPreview.value = '';
  else if (field === 'appIcon') appIconPreview.value = '';
}

/** 清空分类图片 */
function clearClassifyImage(field: 'icon' | 'webIcon' | 'backgroundImage' | 'showImg') {
  (classifyForm as any)[field] = '';
}

/** 清空某一张截图 */
function clearScreenshot(target: string[], index: number) {
  target[index] = '';
}

/**
 * 20261110-chenweihua：把列表类接口的返回值统一抽成数组。
 * <p>
 * 这些接口的形状不统一：字典类返回数组，而
 * /fe/tableDesign/findPage、/workflow/definition/published 返回的是分页对象
 * （{total, list:[...]}）。直接 .map 会抛「xxx.map is not a function」，
 * 且这一抛会让后面的下拉选项全部赋值不上——首页下拉集体空白。
 */
function toList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.list)) return data.list;
  if (data && Array.isArray(data.rows)) return data.rows;
  if (data && Array.isArray(data.records)) return data.records;
  return [];
}

async function loadLegacyOptions() {
  const toOptions = (items: any[] = []): any[] =>
    items.map(item => ({
      label: item.name || item.label || item.text || item.title,
      key: item.value ?? item.id ?? item.key,
      value: item.value ?? item.id ?? item.key,
      children: item.children?.length ? toOptions(item.children) : undefined
    }));
  const [linkRes, modeRes, appTypeRes, industryRes, tableRes, selectorRes, menuRes, flowRes] = await Promise.allSettled(
    [
      fetchGetLegacyDictOptions('application_link_type'),
      fetchGetLegacyDictOptions('application_open_mode'),
      fetchGetLegacyDictOptions('application_group'),
      fetchGetLegacyDictOptions('application_industry'),
      fetchGetTableDesignList(),
      fetchGetDataSelectorList(),
      fetchGetMenuTypeList(),
      fetchGetFlowList()
    ]
  );
  if (linkRes.status === 'fulfilled' && linkRes.value.data?.length)
    linkTypeOptions.value = toOptions(toList(linkRes.value.data));
  if (modeRes.status === 'fulfilled' && modeRes.value.data?.length)
    openModeOptions.value = toOptions(toList(modeRes.value.data));
  if (appTypeRes.status === 'fulfilled') appTypeOptions.value = toOptions(toList(appTypeRes.value.data));
  if (industryRes.status === 'fulfilled') industryOptions.value = toOptions(toList(industryRes.value.data));
  // 20261110-chenweihua：这些列表接口的返回形状不统一 —— 有的是数组，
  // 有的是分页对象（/fe/tableDesign/findPage 与 /workflow/definition/published
  // 返回的是 {total, list:[...]}）。直接 .map 会抛
  // 「tableRes.value.data.map is not a function」，而且这一抛会让后面的
  // selector/menu/flow 选项全部赋值不上——首页下拉集体空白。
  // 统一先抽成数组再处理，形状不认识就当空列表。
  if (tableRes.status === 'fulfilled')
    tableOptions.value = toList(tableRes.value.data).map(item => ({
      label: item.formName || item.tableName || String(item.formId ?? ''),
      value: item.formId
    }));
  if (selectorRes.status === 'fulfilled')
    selectorOptions.value = toList(selectorRes.value.data).map(item => ({
      label: item.name,
      value: item.orderId,
      type: item.type
    }));
  if (menuRes.status === 'fulfilled')
    menuOptions.value = toList(menuRes.value.data).map(item => ({ label: item.name, value: item.id }));
  if (flowRes.status === 'fulfilled')
    flowOptions.value = toList(flowRes.value.data).map(item => ({
      label: item.name,
      value: item.id,
      modelid: item.modelid ?? item.key
    }));
}

function handleLinkTypeChange(value: string | number | null) {
  appForm.linkType = value ? String(value) : undefined;
  if (value === 'file') fileSelectorVisible.value = true;
  if (value === 'task') appForm.linkUrl = '/task/list';
  if (value === 'fileList') appForm.linkUrl = '/file';
  if (value !== 'file') {
    appForm.fileId = undefined;
    appForm.fileType = undefined;
    appForm.fileHref = undefined;
    appForm.fileShowName = undefined;
  }
  if (value !== 'url' && value !== 'task' && value !== 'fileList') appForm.linkUrl = '';
  if (value !== 'bussProcess') {
    appForm.busFlowId = undefined;
    appForm.busFlowStepId = undefined;
    appForm.modelId = undefined;
    appForm.oaOpenType = false;
    stepOptions.value = [];
  }
}

async function handleFlowChange(value: string | number | null) {
  appForm.busFlowId = value ? String(value) : undefined;
  appForm.busFlowStepId = undefined;
  const selected = flowOptions.value.find(item => String(item.value) === String(value));
  appForm.modelId = selected?.modelid;
  stepOptions.value = [];
  if (!value) return;
  try {
    const res = await fetchGetFlowStepList(value);
    stepOptions.value = (res.data || []).map(item => ({ label: item.stepName, value: item.stepId }));
  } catch {
    /* ignore */
  }
}

function handleDataSelectorChange(value: string | number | null) {
  appForm.dataSelectorId = value ? String(value) : undefined;
  const selected = selectorOptions.value.find(item => String(item.value) === String(value));
  appForm.fileType = selected?.type;
}

function openUserSelector(type: 'app' | 'pc' | 'default') {
  currentUserSelectorType.value = type;
  const preselected = {
    app: selectedAppUsers.value,
    pc: selectedPcUsers.value,
    default: selectedDefaultUsers.value
  }[type];
  userSelectorRef.value?.show(preselected);
}

function openDeptSelector(type: 'app' | 'pc') {
  currentDeptSelectorType.value = type;
  deptSelectorVisible.value = true;
}

function handleUserConfirm(users: any[]) {
  const names = users.map(item => item.name || item.nickName || item.userName || item.label || item.id).join(',');
  if (currentUserSelectorType.value === 'app') {
    selectedAppUsers.value = users;
    userNameList.value = names;
  } else if (currentUserSelectorType.value === 'pc') {
    selectedPcUsers.value = users;
    userNamePcList.value = names;
  } else {
    selectedDefaultUsers.value = users;
    defaultUserNameList.value = names;
  }
}

function handleDeptConfirm(depts: any[]) {
  const names = depts.map(item => item.name || item.deptName || item.label || item.id).join(',');
  if (currentDeptSelectorType.value === 'app') {
    selectedAppDepts.value = depts;
    userNameDepList.value = names;
  } else {
    selectedPcDepts.value = depts;
    userNamePcDepList.value = names;
  }
  deptSelectorVisible.value = false;
}

function handleFileConfirm(file: any) {
  const selected = Array.isArray(file) ? file[0] : file;
  if (!selected) return;
  appForm.fileId = selected.id;
  appForm.fileType = selected.fileType || selected.type;
  appForm.fileHref = selected.fileHref || selected.url || selected.path;
  appForm.fileShowName = selected.fileShowName || selected.name || selected.fileName;
  fileSelectorVisible.value = false;
}

// 打开应用
// 20260816-陈伟华-应用管理-查看按钮：按【设置链接】字段当前配置值拼接地址，以新浏览器窗口打开
// 20261109-chenweihua：解析规则抽到 utils/app-link.ts，与 /wecom 应用宫格共用，两个入口点开结果一致
function openApp(row: App) {
  if (!openAppInNewWindow(row)) message.warning('应用未配置可访问的链接地址');
}

// 20261109-chenweihua：应用列表是首屏主数据，下拉选项只服务新增/编辑弹窗，三者互不依赖；
// 原先等 8 个选项接口全部返回才拉列表，最慢的那个会整体拖住首屏。
// 20261129：8 个选项进一步改为弹窗首次打开时才加载，首屏不再发这 8 个请求。
onMounted(() => {
  loadAppList();
  loadGroupSelect();
});
</script>

<template>
  <div class="app-admin-page">
    <NSpin :show="loading" size="large">
      <!-- 顶部工具栏 -->
      <div class="toolbar-bar">
        <NTabs v-model:value="activeTab" type="line" class="legacy-tabs">
          <NTabPane v-for="item in tabArr" :key="item.value" :name="item.value">
            <template #tab>
              <span>{{ item.name }}</span>
              <span v-if="item.tag" class="tab-tag">({{ item.tag }})</span>
            </template>
          </NTabPane>
        </NTabs>
        <div class="toolbar-right">
          <!--
 20261109-chenweihua：「办公应用详情页面」「应用市场」两个入口无实际用途，已移除；
               「新建应用」是唯一的新增入口（列表视图没有 + 卡片），保留在工具栏首位
-->
          <NSpace align="center" :wrap="true">
            <NButton type="primary" size="small" @click="handleAddApp">新建应用</NButton>
            <!--
              20261109-chenweihua：视图切换是普通单选，改用 NSelect。
              NTreeSelect 的选项模型是 TreeOption，必须以 key 作为选中标识；
              原来只给了 label/value，所有节点 key 都是 undefined，
              导致已选值匹配不上（显示「请选择」），点一项还会两项同时选中
            -->
            <NSelect
              v-model:value="viewType"
              size="small"
              :options="[
                { label: '列表视图', value: 'list' },
                { label: '宫格视图', value: 'card' }
              ]"
              class="view-type-select"
            />
            <NButton size="small" @click="handleAddClassify">新建应用分类</NButton>
            <NButton size="small" @click="classifyTreeModalVisible = true">编辑应用分类</NButton>
          </NSpace>
        </div>
      </div>

      <!-- j前端列表视图 -->
      <div v-if="viewType === 'list'" class="legacy-list-wrap">
        <NDataTable
          :columns="legacyColumns"
          :data="pagedAppList"
          :pagination="false"
          :row-key="(row: App) => row.id ?? ''"
        />
        <div class="pageStyle">
          <NPagination v-model:page="currentPage" :page-size="15" :item-count="allAppList.length" show-quick-jumper />
        </div>
      </div>

      <!-- j前端宫格视图 / 分类卡片列表 -->
      <div v-else class="classify-content">
        <!--
          20261109-chenweihua：原先这里单独一行放「新建应用」大卡片，宽度和高度都与下方
          应用卡片对不齐、视觉突兀；新建入口已在工具栏，直接去掉
        -->
        <template v-for="group in groupSelect" :key="group.key">
          <NCard
            v-if="getAppsByGroup(group.value).length > 0"
            :bordered="false"
            class="group-card"
            :title="group.label"
            :body-style="{ padding: '16px' }"
          >
            <!--
              20261109-chenweihua：卡片宽度由网格列数决定，宽屏从 6 列改为 5 列，
              每张从约 195px 放宽到约 236px（目标 230px 左右），比直接写死 width 更整齐
            -->
            <NGrid cols="1 s:2 m:4 l:5" responsive="screen" :x-gap="16" :y-gap="16">
              <NGi v-for="app in getAppsByGroup(group.value)" :key="app.id">
                <NCard hoverable class="legacy-app-card" @click="openApp(app)">
                  <!--
                    20261109-chenweihua：原先把「应用名称/分类/创建时间/创建人员/使用人员」
                    五行全部平铺，图标又被 cover 拉伸成 160px 大图，卡片又高又乱。
                    重排为「图标 + 名称/分类」主信息，创建信息收成一行次要文字
                  -->
                  <div class="app-card__main">
                    <div class="app-card__icon">
                      <img :src="getImageUrl(app.webIcon)" alt="" loading="lazy" />
                    </div>
                    <div class="app-card__body">
                      <div class="app-card__name" :title="app.appName">{{ app.appName || '-' }}</div>
                      <div class="app-card__meta">
                        <NTag v-if="isPublishedApp(app)" size="small" type="info" :bordered="false">已上架</NTag>
                        <span :title="getAppGroupName(app)">{{ getAppGroupName(app) || '未分类' }}</span>
                      </div>
                    </div>
                  </div>
                  <template #action>
                    <!-- 20261109-chenweihua：查看/编辑/删除强制单行，卡片变窄时不再折成两行 -->
                    <NSpace justify="center" :size="6" :wrap="false" @click.stop>
                      <NButton text size="small" type="primary" @click="openApp(app)">查看</NButton>
                      <NButton text size="small" type="primary" @click="handleEditApp(app)">编辑</NButton>
                      <NPopconfirm @positive-click="() => handleDeleteApp(app)">
                        <template #trigger>
                          <NButton text size="small" type="error">删除</NButton>
                        </template>
                        <template #default><span>确认删除该应用？</span></template>
                      </NPopconfirm>
                    </NSpace>
                  </template>
                </NCard>
              </NGi>
            </NGrid>
          </NCard>
        </template>

        <div class="pageStyle">
          <NPagination v-model:page="currentPage" :page-size="17" :item-count="allAppList.length" show-quick-jumper />
        </div>

        <!-- 无数据 -->
        <div v-if="groupSelect.length === 0 && !loading" class="empty-wrap">
          <NEmpty description="暂无应用分类" />
        </div>
      </div>
    </NSpin>

    <!-- 新建/编辑分类弹框 -->
    <NModal
      v-model:show="classifyModalVisible"
      preset="card"
      :title="classifyModalTitle"
      :style="{ width: '900px', maxHeight: '85vh' }"
      :mask-closable="false"
      :closable="true"
      :bordered="false"
      :loading="classifyModalLoading"
    >
      <NScrollbar style="max-height: calc(85vh - 100px)">
        <NForm label-placement="left" label-width="80" class="modal-form">
          <NGrid :cols="3" :x-gap="12" :y-gap="10">
            <NGi>
              <NFormItem label="分类名称" required>
                <NInput v-model:value="classifyForm.groupName" placeholder="请输入分类名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="分类标题">
                <NInput v-model:value="classifyForm.title" placeholder="请输入分类标题" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="上级分类">
                <!--
                  20261109-chenweihua：原来是一个「上级分类ID」文本框，填的值进的是 parentIds，
                  后端建树只认 parentId，等于永远挂在一级；改为分类树下拉，可搜索、可清空
                -->
                <NTreeSelect
                  v-model:value="classifyForm.parentId"
                  :options="parentClassifyOptions"
                  filterable
                  clearable
                  placeholder="请选择上级分类"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="排序">
                <NInputNumber v-model:value="classifyForm.sort" :min="1" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="栏目">
                <NInput v-model:value="classifyForm.menuCss" placeholder="栏目" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="待办范围">
                <NInput v-model:value="classifyForm.range" placeholder="待办范围" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="待办工作">
                <NInput v-model:value="classifyForm.agencyWork" placeholder="待办工作" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="已办工作">
                <NInput v-model:value="classifyForm.workDone" placeholder="已办工作" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="列表样式">
                <NInput v-model:value="classifyForm.listStyle" placeholder="样式" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="导航样式">
                <NInput v-model:value="classifyForm.navigationCss" placeholder="导航样式" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="标题颜色">
                <NColorPicker
                  v-model:value="classifyForm.titleColour"
                  :show-alpha="false"
                  placeholder="请选择标题颜色"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="简介颜色">
                <NColorPicker
                  v-model:value="classifyForm.briefIntroductionColour"
                  :show-alpha="false"
                  placeholder="请选择简介颜色"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用页面显示" :label-width="110">
                <NSwitch v-model:value="classifyForm.showInApps" checked-value="1" unchecked-value="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="PC显示">
                <NSwitch v-model:value="classifyForm.pcShow" checked-value="1" unchecked-value="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="APP显示">
                <NSwitch v-model:value="classifyForm.appShow" checked-value="1" unchecked-value="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="置顶">
                <NSwitch v-model:value="classifyForm.topping" checked-value="1" unchecked-value="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="分类图标">
                <div class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif,.ico"
                    :custom-request="classifyUpload('icon')"
                  >
                    <div v-if="classifyForm.icon" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearClassifyImage('icon')">删除</NButton>
                      </div>
                      <NImage :src="getImageUrl(classifyForm.icon)" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="PC图标">
                <div class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif,.ico"
                    :custom-request="classifyUpload('webIcon')"
                  >
                    <div v-if="classifyForm.webIcon" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearClassifyImage('webIcon')">
                          删除
                        </NButton>
                      </div>
                      <NImage :src="getImageUrl(classifyForm.webIcon)" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="背景图片">
                <div class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif"
                    :custom-request="classifyUpload('backgroundImage')"
                  >
                    <div v-if="classifyForm.backgroundImage" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearClassifyImage('backgroundImage')">
                          删除
                        </NButton>
                      </div>
                      <NImage
                        :src="getImageUrl(classifyForm.backgroundImage)"
                        width="100%"
                        height="100%"
                        object-fit="cover"
                      />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="展示图">
                <div class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif"
                    :custom-request="classifyUpload('showImg')"
                  >
                    <div v-if="classifyForm.showImg" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearClassifyImage('showImg')">
                          删除
                        </NButton>
                      </div>
                      <NImage :src="getImageUrl(classifyForm.showImg)" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="简介">
                <NInput
                  v-model:value="classifyForm.briefIntroduction"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入分类简介"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="预留1">
                <NInput v-model:value="classifyForm.reserveOne" placeholder="预留字段1" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="预留2">
                <NInput v-model:value="classifyForm.reserveTwo" placeholder="预留字段2" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="预留3">
                <NInput v-model:value="classifyForm.reserveTre" placeholder="预留字段3" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="分组参数">
                <NInput v-model:value="classifyForm.groupParameter" placeholder="分组参数" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="classifyModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSaveClassify">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 编辑分类弹框（树形列表） -->
    <NModal
      v-model:show="classifyTreeModalVisible"
      preset="card"
      title="应用分类"
      :style="{ width: '700px' }"
      :mask-closable="false"
      :bordered="false"
    >
      <NTree
        block-line
        expand-on-click
        :data="groupSelect"
        :render-suffix="
          (opt: any) =>
            h('div', { class: 'tree-actions' }, [
              h('a', { onClick: () => handleEditClassify(opt.option) }, '编辑'),
              h('span', ' | '),
              h('a', { onClick: () => handleDeleteClassify(opt.option) }, '删除')
            ])
        "
      />
    </NModal>

    <!-- 新建/编辑应用弹框 -->
    <NModal
      v-model:show="appModalVisible"
      preset="card"
      :title="appModalTitle"
      :style="{ width: '1000px', maxHeight: '90vh' }"
      :mask-closable="false"
      :closable="true"
      :bordered="false"
      :loading="appModalLoading"
    >
      <NScrollbar style="max-height: calc(90vh - 120px); overflow: hidden">
        <NForm label-placement="left" label-width="100" class="modal-form">
          <!-- 图标上传区域 -->
          <div class="icon-row">
            <div class="icon-item">
              <div class="icon-label">PC图标</div>
              <div class="legacy-upload-card square" style="width: 64px; height: 64px">
                <NUpload
                  :show-file-list="false"
                  accept=".jpg,.jpeg,.png,.gif,.ico"
                  :custom-request="singleUpload('webIcon')"
                >
                  <div v-if="appForm.webIcon" class="picture-box">
                    <div class="picture-mask">
                      <NButton text type="error" size="tiny" @click.stop="clearSingleImage('webIcon')">删除</NButton>
                    </div>
                    <NImage :src="getImageUrl(appForm.webIcon)" width="100%" height="100%" object-fit="cover" />
                  </div>
                  <div v-else class="upload-plus">+</div>
                </NUpload>
              </div>
            </div>
            <div class="icon-item">
              <div class="icon-label">APP图标</div>
              <div class="legacy-upload-card square" style="width: 64px; height: 64px">
                <NUpload
                  :show-file-list="false"
                  accept=".jpg,.jpeg,.png,.gif,.ico"
                  :custom-request="singleUpload('appIcon')"
                >
                  <div v-if="appForm.appIcon" class="picture-box">
                    <div class="picture-mask">
                      <NButton text type="error" size="tiny" @click.stop="clearSingleImage('appIcon')">删除</NButton>
                    </div>
                    <NImage :src="getImageUrl(appForm.appIcon)" width="100%" height="100%" object-fit="cover" />
                  </div>
                  <div v-else class="upload-plus">+</div>
                </NUpload>
              </div>
            </div>
            <div v-if="appForm.linkType === 'menu'" class="icon-item">
              <div class="icon-label">展开按钮</div>
              <div class="legacy-upload-card square" style="width: 64px; height: 64px">
                <NUpload
                  :show-file-list="false"
                  accept=".jpg,.jpeg,.png,.gif,.ico"
                  :custom-request="singleUpload('button')"
                >
                  <div v-if="appForm.button" class="picture-box">
                    <div class="picture-mask">
                      <NButton text type="error" size="tiny" @click.stop="clearSingleImage('button')">删除</NButton>
                    </div>
                    <NImage :src="getImageUrl(appForm.button)" width="100%" height="100%" object-fit="cover" />
                  </div>
                  <div v-else class="upload-plus">+</div>
                </NUpload>
              </div>
            </div>
          </div>

          <!-- 基础信息 -->
          <NGrid :cols="3" :x-gap="16" :y-gap="16" class="form-grid">
            <NGi>
              <NFormItem label="应用名称" required>
                <NInput v-model:value="appForm.appName" placeholder="请输入应用名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用简介">
                <NInput v-model:value="appForm.appNoun" placeholder="请输入应用简介" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用分类" required>
                <NTreeSelect
                  v-model:value="appForm.appGroup"
                  :options="groupSelect"
                  multiple
                  clearable
                  cascade
                  checkable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="设置链接" required>
                <NSelect
                  v-model:value="appForm.linkType"
                  :options="linkTypeOptions"
                  placeholder="请选择"
                  clearable
                  @update:value="handleLinkTypeChange"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'url'">
              <NFormItem label="URL地址">
                <NInput v-model:value="appForm.linkUrl" placeholder="请输入URL地址" />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'file'">
              <NFormItem label="选择文件">
                <NInput
                  v-model:value="appForm.fileShowName"
                  readonly
                  placeholder="请选择文件"
                  @click="fileSelectorVisible = true"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'bussProcess'">
              <NFormItem label="选择业务">
                <NSelect
                  v-model:value="appForm.busFlowId"
                  :options="flowOptions"
                  filterable
                  clearable
                  placeholder="请选择"
                  @update:value="handleFlowChange"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'bussProcess'">
              <NFormItem label="选择步骤">
                <NSelect v-model:value="appForm.busFlowStepId" :options="stepOptions" clearable placeholder="请选择" />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'table'">
              <NFormItem label="选择表格">
                <NSelect
                  v-model:value="appForm.tableFormId"
                  :options="tableOptions"
                  clearable
                  filterable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'tableSelector'">
              <NFormItem label="表格选择器">
                <NSelect
                  v-model:value="appForm.dataSelectorId"
                  :options="selectorOptions"
                  clearable
                  filterable
                  placeholder="请选择"
                  @update:value="handleDataSelectorChange"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'menu'">
              <NFormItem label="选择菜单">
                <NSelect
                  v-model:value="appForm.menuId"
                  :options="menuOptions"
                  clearable
                  filterable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'menu'">
              <NFormItem label="导航样式">
                <NSelect
                  v-model:value="appForm.navigationCss"
                  :options="navigationOptions"
                  clearable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'menu'">
              <NFormItem label="一级显示数">
                <NInput v-model:value="appForm.showCounts" placeholder="请输入" />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'menu'">
              <NFormItem label="展开样式">
                <NSelect
                  v-model:value="appForm.buttonCss"
                  :options="navigationOptions"
                  clearable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.linkType === 'menu'">
              <NFormItem label="弹框样式">
                <NSelect v-model:value="appForm.frameCss" :options="navigationOptions" clearable placeholder="请选择" />
              </NFormItem>
            </NGi>
            <!-- 业务流程选项占一列 -->
            <NGi v-if="appForm.linkType === 'bussProcess'">
              <NCheckbox v-model:checked="appForm.oaOpenType">允许发起业务</NCheckbox>
            </NGi>
          </NGrid>

          <!-- 菜单显示选项 -->
          <div v-if="appForm.linkType === 'menu'" class="checkbox-row">
            <NFormItem label="菜单显示">
              <NCheckboxGroup v-model:value="menuDisplayValue">
                <NSpace>
                  <NCheckbox v-for="item in menuDisplayOptions" :key="item.value" :value="item.value">
                    {{ item.label }}
                  </NCheckbox>
                </NSpace>
              </NCheckboxGroup>
            </NFormItem>
          </div>

          <!-- 应用属性 -->
          <NGrid :cols="3" :x-gap="16" :y-gap="16" class="form-grid">
            <NGi>
              <NFormItem label="应用类别">
                <NTreeSelect v-model:value="appForm.appType" :options="appTypeOptions" clearable placeholder="请选择" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用行业">
                <NTreeSelect
                  v-model:value="appForm.appIndustry"
                  :options="industryOptions"
                  clearable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="打开方式">
                <NSelect
                  v-model:value="appForm.openMode"
                  :options="openModeOptions"
                  placeholder="默认打开方式"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.openMode === 'modalWin'">
              <NFormItem label="弹窗宽度">
                <NInput v-model:value="appForm.popUpWidth" placeholder="宽度" />
              </NFormItem>
            </NGi>
            <NGi v-if="appForm.openMode === 'modalWin'">
              <NFormItem label="弹窗高度">
                <NInput v-model:value="appForm.popUpHeight" placeholder="高度" />
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- 应用截图 -->
          <div class="section-title">应用截图</div>
          <div class="screenshot-row">
            <div class="screenshot-group">
              <div class="screenshot-label">电脑截图</div>
              <div class="screenshot-items">
                <div v-for="(item, idx) in pcScreenshots" :key="'pc-' + idx" class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif"
                    :custom-request="screenshotUpload(pcScreenshots, idx)"
                  >
                    <div v-if="pcScreenshots[idx]" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearScreenshot(pcScreenshots, idx)">
                          删除
                        </NButton>
                      </div>
                      <NImage :src="getImageUrl(pcScreenshots[idx])" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </div>
            </div>
            <div class="screenshot-group">
              <div class="screenshot-label">手机截图</div>
              <div class="screenshot-items">
                <div v-for="(item, idx) in appScreenshots" :key="'app-' + idx" class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif"
                    :custom-request="screenshotUpload(appScreenshots, idx)"
                  >
                    <div v-if="appScreenshots[idx]" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearScreenshot(appScreenshots, idx)">
                          删除
                        </NButton>
                      </div>
                      <NImage :src="getImageUrl(appScreenshots[idx])" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </div>
            </div>
            <div class="screenshot-group">
              <div class="screenshot-label">平板截图</div>
              <div class="screenshot-items">
                <div v-for="(item, idx) in padScreenshots" :key="'pad-' + idx" class="legacy-upload-card small">
                  <NUpload
                    :show-file-list="false"
                    accept=".jpg,.jpeg,.png,.gif"
                    :custom-request="screenshotUpload(padScreenshots, idx)"
                  >
                    <div v-if="padScreenshots[idx]" class="picture-box">
                      <div class="picture-mask">
                        <NButton text type="error" size="tiny" @click.stop="clearScreenshot(padScreenshots, idx)">
                          删除
                        </NButton>
                      </div>
                      <NImage :src="getImageUrl(padScreenshots[idx])" width="100%" height="100%" object-fit="cover" />
                    </div>
                    <div v-else class="upload-plus">+</div>
                  </NUpload>
                </div>
              </div>
            </div>
          </div>

          <!-- 使用权限 -->
          <div class="section-title">使用权限与发布配置</div>
          <NGrid :cols="3" :x-gap="16" :y-gap="16" class="form-grid">
            <NGi>
              <NFormItem label="APP人员">
                <NInput
                  v-model:value="userNameList"
                  readonly
                  placeholder="选择使用APP人员"
                  @click="openUserSelector('app')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="PC人员">
                <NInput
                  v-model:value="userNamePcList"
                  readonly
                  placeholder="选择使用PC人员"
                  @click="openUserSelector('pc')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="默认人员">
                <NInput
                  v-model:value="defaultUserNameList"
                  readonly
                  placeholder="默认人员"
                  @click="openUserSelector('default')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="APP部门">
                <NInput
                  v-model:value="userNameDepList"
                  readonly
                  placeholder="选择使用APP部门"
                  @click="openDeptSelector('app')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="PC部门">
                <NInput
                  v-model:value="userNamePcDepList"
                  readonly
                  placeholder="选择使用PC部门"
                  @click="openDeptSelector('pc')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示设置">
                <NSpace>
                  <NCheckbox v-model:checked="appShowStatus">手机显示</NCheckbox>
                  <NCheckbox v-model:checked="isTrial">允许试用</NCheckbox>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="上架类型">
                <NSelect
                  v-model:value="publishValue"
                  :options="publishOptions.map(p => ({ label: p.label, value: p.value }))"
                  multiple
                  clearable
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用价格">
                <NInputNumber
                  v-model:value="appForm.price"
                  :min="0"
                  :precision="2"
                  placeholder="默认免费"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="isTrial">
              <NFormItem label="试用天数">
                <NInputNumber
                  v-model:value="appForm.trialDay"
                  :min="0"
                  :max="10000"
                  placeholder="不限制"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="应用版本">
                <NInput v-model:value="appForm.trialVesion" placeholder="版本号" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信agentid">
                <NInput v-model:value="appForm.agentid" placeholder="agentid" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信secret">
                <NInput v-model:value="appForm.secret" placeholder="secret" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信AppName">
                <NInput v-model:value="appForm.weiXinAppName" placeholder="AppName" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="排序号">
                <NInputNumber v-model:value="appForm.sortNo" :min="1" style="width: 100%" />
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- 应用说明 -->
          <div class="section-title">应用说明</div>
          <NGrid :cols="1" :x-gap="16" :y-gap="12" class="form-grid">
            <NGi>
              <NFormItem label="应用说明">
                <RichTextEditor v-model="appForm.appDescription" :height="300" placeholder="应用说明" />
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- 接口配置 -->
          <div class="section-title">接口配置</div>
          <NGrid :cols="3" :x-gap="16" :y-gap="16" class="form-grid">
            <NGi>
              <NFormItem label="单点登陆接口">
                <NInput v-model:value="appForm.aInterface" placeholder="单点登陆接口" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="组织同步接口">
                <NInput v-model:value="appForm.oInterface" placeholder="组织同步接口" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="数据围标接口">
                <NInput v-model:value="appForm.sInterface" placeholder="数据围标接口" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="appModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="appModalLoading" @click="handleSaveApp">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- User Selector 等其他组件 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserConfirm" />
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      :model-value="currentDeptSelectorType === 'app' ? selectedAppDepts : selectedPcDepts"
      :limit="0"
      @confirm="handleDeptConfirm"
    />
    <FileSelector v-model:visible="fileSelectorVisible" title="选择文件" file-only @confirm="handleFileConfirm" />
  </div>
</template>

<style scoped>
/* 整体布局 */
/* 20260819-全局统一边距：直接访问（全屏模式）下布局已统一注入 16px 边距
   （见 base-layout 的 fullscreenShowPadding），页面自身无需再补 padding */
.app-admin-page {
  /* 20261109-chenweihua：改成纵向 flex，让下方列表撑满剩余空间（不截断不滚到页面外） */
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* 顶部工具栏 */
.toolbar-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* 20261108-chenweihua-页签加 8 个按钮在窄屏会横向溢出，允许整行折行 */
  flex-wrap: wrap;
  gap: 4px 12px;
  /* 20261109-chenweihua：上下 padding 从 10px 压到 4px，整体高度缩到原来约 2/3（74 → ~48），
     同时 tab 与按钮仍在同一中线，不会贴顶 */
  padding: 4px 16px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  margin-bottom: 12px;
  box-shadow: var(--shadow-1);
}

/* 分类卡片列表 */
.classify-content {
  /* 20261109-chenweihua：撑满工具栏以下剩余高度；卡片多了自身滚，不把页面顶出去 */
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 0 4px;
}

.group-card {
  border-radius: 8px;
  margin-bottom: 12px;
  box-shadow: var(--shadow-1);
}

/* 应用图标网格 */
.app-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  padding-left: 8px;
}

.app-tile {
  position: relative;
  text-align: center;
  width: 100px;
  padding: 16px 4px;
  cursor: pointer;
  display: inline-block;
  vertical-align: top;
  transition: background 0.15s;
  border-radius: 6px;
}

.app-tile:hover {
  background: var(--hover-bg-color);
}

/* 编辑/删除图标覆盖层 */
.edit-icon-overlay,
.delete-icon-overlay {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  display: none;
}

.app-tile:hover .edit-icon-overlay,
.app-tile:hover .delete-icon-overlay {
  display: block;
}

.app-name {
  display: inline-block;
  text-align: center;
  padding-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 88px;
  font-size: 12px;
  color: var(--text-2);
}

/* Modal表单 */
.modal-form {
  padding: 8px 16px 0;
}

.mt-8px {
  margin-top: 8px;
}

.legacy-tabs {
  /* 20261108-chenweihua-420px 下限会顶开窄屏工具栏，改成可收缩的弹性基准 */
  flex: 1 1 320px;
  min-width: 0;
}

/* 20261109-chenweihua：Naive UI 的下拉类组件根节点是 width:100%，放进 flex 容器会按内容
   塌缩成极窄宽度，箭头压住文字（看起来像被别的东西挡住）。固定右侧不收缩 + 给下拉显式宽度，
   保证「列表视图/宫格视图」完整显示且箭头可点 */
.toolbar-right {
  flex-shrink: 0;
}

.view-type-select {
  width: 128px;
}

/* 20261109-chenweihua：NTabs 的页签面板即使没有内容也会保留 12px 上内边距，
   把页签文字整体顶高 6px（看着偏上）；这里清掉该内边距，页签与右侧按钮同一中线 */
.legacy-tabs :deep(.n-tab-pane) {
  padding-top: 0;
}

.tab-tag {
  padding-left: 4px;
  color: rgb(var(--primary-color, 0 122 255));
}

.legacy-list-wrap {
  /* 20261109-chenweihua：撑满工具栏以下剩余高度，内部 NDataTable 滚；
     无论应用多少都贴到页面底部，不再留大片空白 */
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  overflow: hidden;
}

/* NDataTable 卡片默认占满可用空间，pagination 贴底 */
.legacy-list-wrap :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}

.pageStyle {
  display: flex;
  justify-content: flex-end;
  padding: 16px 0 0;
}

/* 应用卡片（宫格视图） */
.legacy-app-card {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    box-shadow 0.2s,
    transform 0.2s;
}

.legacy-app-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.1);
}

.app-card__main {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 20261109-chenweihua：图标固定 52px 用 contain 完整显示，不再 cover 拉伸成 160px 大图，
   也不加任何背景色，透明底 PNG 直接透出卡片白底 */
.app-card__icon {
  flex: 0 0 52px;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  overflow: hidden;
}

.app-card__icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.app-card__body {
  flex: 1;
  min-width: 0;
}

.app-card__name {
  color: var(--text-1);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin-top: 2px;
  color: var(--text-3);
  font-size: 12px;
  line-height: 18px;
}

.app-card__meta span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 20261109-chenweihua：操作区原来沿用 NCard 默认 16px 上下内边距，卡片偏空；
   收到 8px 让底部按钮条更紧凑 */
.legacy-app-card :deep(.n-card__action) {
  padding: 8px 16px;
}

/* 截图区域 */
.screenshot-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.screenshot-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.screenshot-label {
  font-size: 13px;
  color: var(--text-2);
  width: 70px;
  flex-shrink: 0;
}

.screenshot-row {
  display: flex;
  gap: 8px;
  flex: 1;
}

.screenshot-item {
  flex: 1;
}

/* 树形列表操作 */
:deep(.tree-actions) {
  position: absolute;
  /* 20261109-chenweihua：原来只给 right 不设垂直位置，绝对定位会沿用行内流的基线位置，
     比左侧分类名低一截；改为铺满节点高度 + flex 垂直居中，与文字同一中线 */
  top: 0;
  right: 16px;
  height: 100%;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: rgb(var(--primary-color, 0 122 255));
  display: none;
}

:deep(.n-tree-node) {
  position: relative;
}

:deep(.n-tree-node:hover .tree-actions) {
  display: flex;
}

:deep(.n-tree-node) {
  padding: 2px 0;
}

/* 空状态 */
.empty-wrap {
  padding: 80px 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.legacy-upload-card {
  width: 104px;
  height: 104px;
  border: 1px dashed var(--line-color);
  border-radius: 4px;
  overflow: hidden;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.legacy-upload-card.small,
.legacy-upload-card.square {
  width: 64px;
  height: 64px;
  flex-shrink: 0;
}

.legacy-upload-card .n-upload,
.legacy-upload-card .n-upload > div,
.legacy-upload-card .n-upload-trigger,
.legacy-upload-card .n-upload-trigger > div {
  width: 100% !important;
  height: 100% !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.legacy-upload-card .upload-plus {
  width: 100% !important;
  height: 100% !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}

/* 截图区域样式优化 */
.screenshot-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.screenshot-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.screenshot-label {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
}

.screenshot-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* 新的表单布局样式 */
.mb-4 {
  margin-bottom: 16px;
}
.mt-4 {
  margin-top: 16px;
}

/* 弹框表单布局 */
.modal-form {
  padding: 8px;
}

.icon-row {
  display: flex;
  gap: 24px;
  align-items: flex-start;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.icon-label {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
}

.legacy-upload-card.square {
  width: 64px;
  height: 64px;
  border-radius: 8px;
}

.form-grid {
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 16px 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.checkbox-row {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--fill-2);
  border-radius: 4px;
}

.screenshot-items {
  display: flex;
  gap: 8px;
}

.screenshot-items .n-upload {
  width: 64px;
  height: 64px;
}

.screenshot-items .n-upload > div {
  width: 64px !important;
  height: 64px !important;
}

.screenshot-items .n-upload-trigger {
  width: 64px !important;
  height: 64px !important;
}

.modal-form :deep(.n-form-item) {
  margin-bottom: 0;
}

.modal-form :deep(.n-grid) {
  align-items: start;
}

.modal-form :deep(.n-card) {
  background: var(--fill-2);
}

.modal-form :deep(.n-card__header) {
  font-weight: 600;
  color: var(--text-1);
}

.picture-box {
  position: relative;
  width: 100%;
  height: 100%;
}

.picture-mask {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: none;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
}

.picture-box:hover .picture-mask {
  display: flex;
}

.upload-plus {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 100% !important;
  height: 100% !important;
  color: var(--text-4) !important;
  font-size: 24px !important;
  cursor: pointer !important;
  line-height: 1 !important;
}

/* 20261108-chenweihua-工具栏在窄屏改为上下堆叠，页签不再抢宽度；网格列数已由 NGrid 断点接管 */
@media (max-width: 768px) {
  .toolbar-bar {
    flex-direction: column;
    align-items: stretch;
    padding: 10px 12px;
  }

  .legacy-tabs {
    flex-basis: auto;
  }

  .legacy-list-wrap {
    padding: 12px;
  }

  .pageStyle {
    justify-content: center;
  }
}
</style>
