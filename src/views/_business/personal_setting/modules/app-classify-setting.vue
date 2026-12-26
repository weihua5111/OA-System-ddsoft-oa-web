<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTooltip,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  delAppUrlSettin,
  getAppClassify,
  getAppList,
  getCategoryList,
  getColumnList,
  getFindIndexSetting,
  getPersion,
  saveAppClassify,
  saveIndexSetting,
  savePersion,
  uploadFile
} from '@/service/api/system/personal-setting';
import { useAuthStore } from '@/store';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { $t } from '@/locales';
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import AuthoritySet from '@/components/AuthoritySetModal.vue';
import Designer from '@/components/Designer/index.vue';

defineOptions({ name: 'AppClassifySetting' });

const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// 文件上传地址
const fileAction = computed(() => `${import.meta.env.VITE_SERVICE_BASE_URL}/admin/FileUploadServer/uploadFile`);
const uploadDirName = 'fly';

const loading = ref(false);
const initLoading = ref(false);

// 个人信息数据
const topApp = ref({
  name: '',
  appList: [] as any[],
  appName: ''
});

const belowApp = ref({
  name: '',
  appList: [] as any[],
  appName: ''
});

let infoId = '';

// 首页信息数据
const homePage = ref([
  {
    id: 1,
    name: '',
    classId: '',
    columnId: '',
    classifyList: [] as any[],
    appList: [] as any[],
    appName: '',
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

const newsData = ref([
  {
    id: 1,
    name: '',
    classId: '',
    columnId: [] as any[],
    classifyList: [] as any[],
    appList: [] as any[],
    appName: '',
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

const personalPanelList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// IM列表
const IMList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    appList: [] as any[],
    content: 'top',
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// 悬浮框列表
const suspensionList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    content: undefined as string | undefined,
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[],
    style: '',
    class: ''
  }
]);

// 党建应用列表
const partyList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// APP首页应用列表
const appHomeList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// 特色专栏列表
const specialColumnList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    img: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// 应用页面列表
const appPageList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    content: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[],
    style: '',
    class: ''
  }
]);

// 专题应用列表
const specialAppList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    content: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[],
    style: '',
    class: ''
  }
]);

// 特色专题列表
const specialList = ref([
  {
    id: 1,
    name: '',
    appName: '',
    img: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

// 应用图片列表
const appPictureList = ref([
  {
    id: 1,
    name: '',
    img: '',
    content: '',
    appList: [] as any[],
    userList: [] as any[],
    deptList: [] as any[],
    roleList: [] as any[]
  }
]);

let indexSettingId = '';

const columnList = ref<any[]>([]);
const classifyList = ref<any[]>([]);
const appOptions = ref<any[]>([]);

const loadingStates = ref<Record<string, boolean>>({});

// 应用选择相关
const showAppSelector = ref(false);
const appSelectorType = ref('');
const appSelectorIndex = ref(0);
const appSelectorData = ref<any[]>([]);
const currentAppList = ref<any[]>([]);

// 权限设置相关
const showAuthority = ref(false);
const authorityFormData = ref<any>({});
const authorityType = ref('');
const authorityIndex = ref(0);

// 样式设计相关
const showDesigner = ref(false);
const designerType = ref('');
const designerIndex = ref(0);
const designerData = ref('');
const designerName = ref('');
const designerClass = ref('');

// 栏目选项
const columnOptions = computed(() =>
  columnList.value.map((item: any) => ({
    label: item.name,
    value: item.id
  }))
);

// 分类选项
const classOptions = ref<any[]>([]);

// IM位置选项
const positionOptions = [
  { label: $t('page.personalSetting.appClassify.text32'), value: 'top' },
  { label: $t('page.personalSetting.appClassify.text33'), value: 'rightTop' },
  { label: $t('page.personalSetting.appClassify.text34'), value: 'rightCenter' },
  { label: $t('page.personalSetting.appClassify.text35'), value: 'rightBottom' }
];

// 悬浮框页面选项
const pageOptions = [
  { label: $t('page.personalSetting.appClassify.text36'), value: '1' },
  { label: $t('page.personalSetting.appClassify.text37'), value: '2' },
  { label: $t('page.personalSetting.appClassify.text38'), value: '3' }
];

// 平台选项
const platformOptions = [
  { label: 'PC', value: 'PC' },
  { label: 'App', value: 'App' }
];

// 上传前校验
function beforeUpload(file: File) {
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard((file as any).file ?? file)) return false;
  const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isJpgOrPng) {
    message.error($t('page.personalSetting.appClassify.text1'));
    return false;
  }
  const isLt2M = file.size / 1024 / 1024 < 0.26;
  if (!isLt2M) {
    message.error($t('page.personalSetting.appClassify.text2'));
    return false;
  }
  return true;
}

// 获取应用列表
async function loadAppList() {
  try {
    const res = await getAppList();
    if (res.data && Array.isArray(res.data)) {
      appOptions.value = res.data.map((item: any) => ({
        label: item.name,
        value: item.id,
        ...item
      }));
    }
  } catch (error) {
    console.error('获取应用列表失败:', error);
  }
}

// 获取栏目列表
async function loadColumnList() {
  try {
    const res = await getColumnList({ pageNo: 1, pageSize: 100 });
    if (res.data && Array.isArray(res.data)) {
      columnList.value = res.data;
    }
  } catch (error) {
    console.error('获取栏目列表失败:', error);
  }
}

// 获取分类列表
async function loadClassifyList(columnId: number) {
  try {
    const res = await getCategoryList({ columnId });
    if (res.data && Array.isArray(res.data)) {
      classOptions.value = res.data.map((item: any) => ({
        label: item.name,
        value: item.id
      }));
    }
  } catch (error) {
    console.error('获取分类列表失败:', error);
  }
}

// 获取个人信息
async function loadPersion() {
  try {
    const res: any = await getPersion();
    if (res.data) {
      infoId = res.data.id;
      if (res.data.topApp) {
        const topAppData = JSON.parse(res.data.topApp);
        topApp.value.name = topAppData.name || '';
        topApp.value.appList = topAppData.appList || [];
        topApp.value.appName = topAppData.appName || '';
      }
      if (res.data.belowApp) {
        const belowAppData = JSON.parse(res.data.belowApp);
        belowApp.value.name = belowAppData.name || '';
        belowApp.value.appList = belowAppData.appList || [];
        belowApp.value.appName = belowAppData.appName || '';
      }
    }
  } catch (error) {
    console.error('获取个人信息失败:', error);
  }
}

// 获取首页设置
async function loadIndexSetting() {
  try {
    const res: any = await getFindIndexSetting({ origin: window.location.origin });
    if (res.data && res.data[0]) {
      const data = res.data[0];
      indexSettingId = data.id;

      // 首页轮播
      if (data.indexRotation) {
        try {
          homePage.value = JSON.parse(data.indexRotation);
        } catch {
          homePage.value = [getDefaultHomePageItem()];
        }
      }

      // 新闻数据
      if (data.newsDataSources) {
        try {
          newsData.value = JSON.parse(data.newsDataSources);
        } catch {
          newsData.value = [getDefaultNewsDataItem()];
        }
      }

      // 个人面板应用
      if (data.personalPanelApplication) {
        try {
          personalPanelList.value = JSON.parse(data.personalPanelApplication);
        } catch {
          personalPanelList.value = [getDefaultPersonalPanelItem()];
        }
      }

      // IM顶部应用
      if (data.imtopApp) {
        try {
          IMList.value = JSON.parse(data.imtopApp);
        } catch {
          IMList.value = [getDefaultIMItem()];
        }
      }

      // 悬浮框
      if (data.suspension) {
        try {
          suspensionList.value = JSON.parse(data.suspension);
        } catch {
          suspensionList.value = [getDefaultSuspensionItem()];
        }
      }

      // 党建应用
      if (data.professionalApplication) {
        try {
          partyList.value = JSON.parse(data.professionalApplication);
        } catch {
          partyList.value = [getDefaultPartyItem()];
        }
      }

      // APP首页应用
      if (data.indexApp) {
        try {
          appHomeList.value = JSON.parse(data.indexApp);
        } catch {
          appHomeList.value = [getDefaultAppHomeItem()];
        }
      }

      // 特色专栏
      if (data.featuredColumn) {
        try {
          specialColumnList.value = JSON.parse(data.featuredColumn);
        } catch {
          specialColumnList.value = [getDefaultSpecialColumnItem()];
        }
      }

      // 应用页面
      if (data.applicationPage) {
        try {
          appPageList.value = JSON.parse(data.applicationPage);
        } catch {
          appPageList.value = [getDefaultAppPageItem()];
        }
      }

      // 专题应用
      if (data.thematicApplication) {
        try {
          specialAppList.value = JSON.parse(data.thematicApplication);
        } catch {
          specialAppList.value = [getDefaultSpecialAppItem()];
        }
      }

      // 特色专题
      if (data.featuredApplication) {
        try {
          specialList.value = JSON.parse(data.featuredApplication);
        } catch {
          specialList.value = [getDefaultSpecialItem()];
        }
      }

      // 应用图片
      if (data.valueSet) {
        try {
          appPictureList.value = JSON.parse(data.valueSet);
        } catch {
          appPictureList.value = [getDefaultAppPictureItem()];
        }
      }
    }
  } catch (error) {
    console.error('获取首页设置失败:', error);
  }
}

// 获取默认项的辅助函数
function getDefaultHomePageItem() {
  return {
    id: Date.now(),
    name: '',
    classId: '',
    columnId: '',
    classifyList: [],
    appList: [],
    appName: '',
    userList: [],
    deptList: [],
    roleList: []
  };
}
function getDefaultNewsDataItem() {
  return {
    id: Date.now(),
    name: '',
    classId: '',
    columnId: [],
    classifyList: [],
    appList: [],
    appName: '',
    userList: [],
    deptList: [],
    roleList: []
  };
}
function getDefaultPersonalPanelItem() {
  return { id: Date.now(), name: '', appName: '', appList: [], userList: [], deptList: [], roleList: [] };
}
function getDefaultIMItem() {
  return {
    id: Date.now(),
    name: '',
    appName: '',
    appList: [],
    content: 'top',
    userList: [],
    deptList: [],
    roleList: []
  };
}
function getDefaultSuspensionItem() {
  return {
    id: Date.now(),
    name: '',
    appName: '',
    content: undefined,
    appList: [],
    userList: [],
    deptList: [],
    roleList: [],
    style: '',
    class: ''
  };
}
function getDefaultPartyItem() {
  return { id: Date.now(), name: '', appName: '', appList: [], userList: [], deptList: [], roleList: [] };
}
function getDefaultAppHomeItem() {
  return { id: Date.now(), name: '', appName: '', appList: [], userList: [], deptList: [], roleList: [] };
}
function getDefaultSpecialColumnItem() {
  return { id: Date.now(), name: '', appName: '', img: '', appList: [], userList: [], deptList: [], roleList: [] };
}
function getDefaultAppPageItem() {
  return {
    id: Date.now(),
    name: '',
    appName: '',
    content: '',
    appList: [],
    userList: [],
    deptList: [],
    roleList: [],
    style: '',
    class: ''
  };
}
function getDefaultSpecialAppItem() {
  return {
    id: Date.now(),
    name: '',
    appName: '',
    content: '',
    appList: [],
    userList: [],
    deptList: [],
    roleList: [],
    style: '',
    class: ''
  };
}
function getDefaultSpecialItem() {
  return { id: Date.now(), name: '', appName: '', img: '', appList: [], userList: [], deptList: [], roleList: [] };
}
function getDefaultAppPictureItem() {
  return { id: Date.now(), name: '', img: '', content: '', appList: [], userList: [], deptList: [], roleList: [] };
}

// 加载所有数据
async function loadAllData() {
  initLoading.value = true;
  try {
    await Promise.all([loadAppList(), loadColumnList()]);
    await Promise.all([loadPersion(), loadIndexSetting()]);
  } catch (error) {
    message.error($t('page.personalSetting.appClassify.text3'));
  } finally {
    initLoading.value = false;
  }
}

// 保存类接口 flat 响应成功判定：服务层泛型多为 boolean，但 R.data 为 null 时拦截器会回传完整 R 信封
function isMutationSuccess(data: unknown): boolean {
  if (data === true) return true;
  if (data && typeof data === 'object' && 'code' in data) {
    const code = (data as { code?: number | string }).code;
    return code === 0 || code === 200 || code === '0' || code === '200';
  }
  return false;
}

// 保存个人信息
async function savePersonalInfo() {
  loadingStates.value.personal = true;
  try {
    const params = {
      topApp: JSON.stringify(topApp.value),
      belowApp: JSON.stringify(belowApp.value),
      id: infoId
    };
    const saveRes = await savePersion(params);
    if (!isMutationSuccess(saveRes.data)) {
      throw new Error('个人信息保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text4'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text5'));
  } finally {
    loadingStates.value.personal = false;
  }
}

// 保存首页设置
async function saveHomePageData() {
  loadingStates.value.home = true;
  try {
    const params = {
      id: indexSettingId,
      indexRotation: JSON.stringify(homePage.value),
      newsDataSources: JSON.stringify(newsData.value),
      personalPanelApplication: JSON.stringify(personalPanelList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text6'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text7'));
  } finally {
    loadingStates.value.home = false;
  }
}

// 保存IM列表
async function saveIMData() {
  loadingStates.value.im = true;
  try {
    const params = {
      id: indexSettingId,
      imtopApp: JSON.stringify(IMList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text8'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text9'));
  } finally {
    loadingStates.value.im = false;
  }
}

// 保存悬浮框
async function saveSuspensionData() {
  loadingStates.value.suspension = true;
  try {
    const params = {
      id: indexSettingId,
      suspension: JSON.stringify(suspensionList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text10'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text11'));
  } finally {
    loadingStates.value.suspension = false;
  }
}

// 保存党建应用
async function savePartyData() {
  loadingStates.value.party = true;
  try {
    const params = {
      id: indexSettingId,
      professionalApplication: JSON.stringify(partyList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text12'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text13'));
  } finally {
    loadingStates.value.party = false;
  }
}

// 保存APP首页应用
async function saveAppHomeData() {
  loadingStates.value.appHome = true;
  try {
    const params = {
      id: indexSettingId,
      indexApp: JSON.stringify(appHomeList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text14'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text15'));
  } finally {
    loadingStates.value.appHome = false;
  }
}

// 保存特色专栏
async function saveSpecialColumnData() {
  loadingStates.value.specialColumn = true;
  try {
    const params = {
      id: indexSettingId,
      featuredColumn: JSON.stringify(specialColumnList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text16'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text17'));
  } finally {
    loadingStates.value.specialColumn = false;
  }
}

// 保存应用页面
async function saveAppPageData() {
  loadingStates.value.appPage = true;
  try {
    const params = {
      id: indexSettingId,
      applicationPage: JSON.stringify(appPageList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text18'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text19'));
  } finally {
    loadingStates.value.appPage = false;
  }
}

// 保存专题应用
async function saveSpecialAppData() {
  loadingStates.value.specialApp = true;
  try {
    const params = {
      id: indexSettingId,
      thematicApplication: JSON.stringify(specialAppList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text20'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text21'));
  } finally {
    loadingStates.value.specialApp = false;
  }
}

// 保存特色专题
async function saveSpecialData() {
  loadingStates.value.special = true;
  try {
    const params = {
      id: indexSettingId,
      featuredApplication: JSON.stringify(specialList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text22'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text23'));
  } finally {
    loadingStates.value.special = false;
  }
}

// 保存应用图片
async function saveAppPictureData() {
  loadingStates.value.appPicture = true;
  try {
    const params = {
      id: indexSettingId,
      valueSet: JSON.stringify(appPictureList.value)
    };
    const saveRes = await saveIndexSetting(params);
    if (saveRes.data?.code !== 200) {
      throw new Error('首页设置保存失败');
    }
    message.success($t('page.personalSetting.appClassify.text24'));
  } catch {
    message.error($t('page.personalSetting.appClassify.text25'));
  } finally {
    loadingStates.value.appPicture = false;
  }
}

// 添加应用项
function addItem(list: any[], type: string) {
  let newItem: any;
  switch (type) {
    case 'homePage':
      newItem = getDefaultHomePageItem();
      break;
    case 'newsData':
      newItem = getDefaultNewsDataItem();
      break;
    case 'personalPanelList':
      newItem = getDefaultPersonalPanelItem();
      break;
    case 'IMList':
      newItem = getDefaultIMItem();
      break;
    case 'suspensionList':
      newItem = getDefaultSuspensionItem();
      break;
    case 'partyList':
      newItem = getDefaultPartyItem();
      break;
    case 'appHomeList':
      newItem = getDefaultAppHomeItem();
      break;
    case 'specialColumnList':
      newItem = getDefaultSpecialColumnItem();
      break;
    case 'appPageList':
      newItem = getDefaultAppPageItem();
      break;
    case 'specialAppList':
      newItem = getDefaultSpecialAppItem();
      break;
    case 'specialList':
      newItem = getDefaultSpecialItem();
      break;
    case 'appPictureList':
      newItem = getDefaultAppPictureItem();
      break;
    default:
      newItem = { id: Date.now(), name: '', appName: '', appList: [] };
  }
  list.push(newItem);
}

// 删除应用项
async function deleteItem(list: any[], index: number, id: string | number | undefined, type: string) {
  if (list.length <= 1) {
    message.warning($t('page.personalSetting.appClassify.text26'));
    return;
  }

  if (id) {
    try {
      const delRes = await delAppUrlSettin({ id });
      if (!isMutationSuccess(delRes.data)) {
        throw new Error('删除失败');
      }
      list.splice(index, 1);
      message.success($t('page.personalSetting.appClassify.text27'));
    } catch {
      message.error($t('page.personalSetting.appClassify.text28'));
    }
  } else {
    list.splice(index, 1);
    message.success($t('page.personalSetting.appClassify.text29'));
  }
}

// 打开应用选择器
function openAppSelector(type: string, index: number, currentList?: any[]) {
  appSelectorType.value = type;
  appSelectorIndex.value = index;
  if (currentList) {
    currentAppList.value = currentList;
  }
  appSelectorCallback.value = (apps: any[]) => {
    const nameList = apps.map((a: any) => a.appName || a.name).join(',');
    const list = apps.map((a: any) => ({
      id: a.id,
      name: a.appName || a.name,
      webIcon: a.webIcon,
      appNoun: a.appNoun,
      num: a.num
    }));

    if (type === 'topApp') {
      topApp.value.appName = nameList;
      topApp.value.appList = list;
    } else if (type === 'belowApp') {
      belowApp.value.appName = nameList;
      belowApp.value.appList = list;
    } else {
      const listRef = getListByType(type);
      if (listRef[appSelectorIndex.value]) {
        listRef[appSelectorIndex.value].appName = nameList;
        listRef[appSelectorIndex.value].appList = list;
      }
    }
  };
  showAppSelector.value = true;
}

// 根据类型获取列表
function getListByType(type: string): any[] {
  switch (type) {
    case 'homePage':
    case 'personalPanelList':
      return homePage.value;
    case 'newsData':
      return newsData.value;
    case 'IMList':
      return IMList.value;
    case 'suspensionList':
      return suspensionList.value;
    case 'partyList':
      return partyList.value;
    case 'appHomeList':
      return appHomeList.value;
    case 'specialColumnList':
      return specialColumnList.value;
    case 'appPageList':
      return appPageList.value;
    case 'specialAppList':
      return specialAppList.value;
    case 'specialList':
      return specialList.value;
    case 'appPictureList':
      return appPictureList.value;
    default:
      return [];
  }
}

// 应用选择器回调
const appSelectorCallback = ref<Function | null>(null);

function handleAppSelected(apps: any[]) {
  if (appSelectorCallback.value) {
    appSelectorCallback.value(apps);
  }
  showAppSelector.value = false;
}

// 打开权限设置
function openAuthority(type: string, index: number, item: any) {
  authorityType.value = type;
  authorityIndex.value = index;
  authorityFormData.value = item;
  showAuthority.value = true;
}

// 权限设置回调
function handleAuthorityClose(userList: any[], deptList: any[], roleList: any[]) {
  const listRef = getListByType(authorityType.value);
  if (listRef[authorityIndex.value]) {
    listRef[authorityIndex.value].userList = userList;
    listRef[authorityIndex.value].deptList = deptList;
    listRef[authorityIndex.value].roleList = roleList;
  }
  showAuthority.value = false;
}

// 打开样式设计
function openDesigner(type: string, index: number, item: any, name: string) {
  designerType.value = type;
  designerIndex.value = index;
  designerData.value = item.style || '';
  designerName.value = name;
  designerClass.value = item.class || '';
  showDesigner.value = true;
}

// 样式设计回调
function handleDesignerChange(data: any, cls: string) {
  const listRef = getListByType(designerType.value);
  if (listRef[designerIndex.value]) {
    listRef[designerIndex.value].style = data;
    listRef[designerIndex.value].class = cls;
  }
  showDesigner.value = false;
}

// 上传图片
async function handleImageUpload(file: File | null | undefined, type: string, index: number) {
  if (!file) return;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(file)) return;
  const formData = new FormData();
  formData.append('file', file);

  try {
    // 旧版通过 window.$http 直传；当前工程未全局注入 $http，此处仅做精确类型断言，运行时行为保持不变
    const $http = (
      window as unknown as {
        $http?: { post: (url: string, data: FormData, config?: Record<string, unknown>) => Promise<any> };
      }
    ).$http;
    const res: any = await $http!.post(`${fileAction.value}?direName=${uploadDirName}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });

    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      const listRef = getListByType(type);
      if (listRef[index]) {
        listRef[index].img = res.data.relativeUrl;
      }
      message.success($t('page.personalSetting.appClassify.text30'));
    } else {
      message.error(res.message || '上传失败');
    }
  } catch {
    message.error($t('page.personalSetting.appClassify.text31'));
  }
}

// 删除图片
function deleteImage(type: string, index: number) {
  const listRef = getListByType(type);
  if (listRef[index]) {
    listRef[index].img = '';
  }
}

// 初始化
onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.appClassify.text1')" :bordered="false">
    <NSpin :show="initLoading">
      <NTabs type="line" animated>
        <!-- Tab1: 个人信息 -->
        <NTabPane name="personal" :tab="$t('page.personalSetting.appClassify.text2')">
          <div class="setting-section">
            <div class="section-title">{{ $t('page.personalSetting.appClassify.text12') }}</div>

            <!-- 个人信息顶部 -->
            <div class="setting-row">
              <NFormItem :label="$t('page.personalSetting.appClassify.text3')">
                <NInput
                  v-model:value="topApp.name"
                  :placeholder="$t('page.personalSetting.systemBackend.namePlaceholder')"
                  style="width: 300px"
                />
              </NFormItem>
              <NFormItem :label="$t('page.personalSetting.appClassify.text4')">
                <NInput
                  v-model:value="topApp.appName"
                  :placeholder="$t('page.personalSetting.appClassify.text5')"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('topApp', 0)"
                />
              </NFormItem>
            </div>

            <!-- 个人信息底部 -->
            <div class="setting-row">
              <NFormItem :label="$t('page.personalSetting.appClassify.text6')">
                <NInput
                  v-model:value="belowApp.name"
                  :placeholder="$t('page.personalSetting.systemBackend.namePlaceholder')"
                  style="width: 300px"
                />
              </NFormItem>
              <NFormItem :label="$t('page.personalSetting.appClassify.text7')">
                <NInput
                  v-model:value="belowApp.appName"
                  :placeholder="$t('page.personalSetting.appClassify.text8')"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('belowApp', 0)"
                />
              </NFormItem>
              <NButton type="primary" :loading="loadingStates.personal" @click="savePersonalInfo">
                {{ $t('page.personalSetting.appClassify.text13') }}
              </NButton>
            </div>
          </div>
        </NTabPane>

        <!-- Tab2: 首页信息 -->
        <NTabPane name="home" :tab="$t('page.personalSetting.appClassify.text9')">
          <div class="setting-section">
            <div class="section-title">{{ $t('page.personalSetting.appClassify.text14') }}</div>

            <!-- 轮播数据来源 -->
            <div v-for="(item, index) in homePage" :key="item.id" class="setting-row">
              <NFormItem :label="$t('page.personalSetting.appClassify.text10')">
                <NSelect
                  v-model:value="item.columnId"
                  :options="columnOptions"
                  :placeholder="$t('page.personalSetting.appClassify.text11')"
                  style="width: 300px"
                  clearable
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('homePage', index, item)">
                  {{ $t('page.personalSetting.appClassify.text15') }}
                </NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(homePage, 'homePage')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="homePage.length > 1"
                  @positive-click="deleteItem(homePage, index, item.id, 'homePage')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <!-- 新闻数据来源 -->
            <div v-for="(item, index) in newsData" :key="item.id" class="setting-row">
              <NFormItem label="新闻数据来源">
                <NSelect
                  v-model:value="item.columnId"
                  :options="columnOptions"
                  placeholder="选择栏目（可多选）"
                  multiple
                  style="width: 400px"
                  clearable
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('newsData', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(newsData, 'newsData')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="newsData.length > 1"
                  @positive-click="deleteItem(newsData, index, item.id, 'newsData')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <!-- 个人面板应用 -->
            <div v-for="(item, index) in personalPanelList" :key="item.id" class="setting-row">
              <NFormItem label="个人面板应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('personalPanelList', index)"
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('personalPanelList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(personalPanelList, 'personalPanelList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="personalPanelList.length > 1"
                  @positive-click="deleteItem(personalPanelList, index, item.id, 'personalPanelList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.home" @click="saveHomePageData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab3: IM顶部应用 -->
        <NTabPane name="im" tab="IM顶部应用">
          <div class="setting-section">
            <div class="section-title">IM顶部应用</div>

            <div v-for="(item, index) in IMList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 200px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 300px"
                  @click="openAppSelector('IMList', index)"
                />
              </NFormItem>
              <NFormItem label="位置">
                <NSelect
                  v-model:value="item.content"
                  :options="positionOptions"
                  placeholder="请选择位置"
                  style="width: 120px"
                  clearable
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('IMList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(IMList, 'IMList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm v-if="IMList.length > 1" @positive-click="deleteItem(IMList, index, item.id, 'IMList')">
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.im" @click="saveIMData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab4: 悬浮框 -->
        <NTabPane name="suspension" tab="悬浮框">
          <div class="setting-section">
            <div class="section-title">悬浮框</div>

            <div v-for="(item, index) in suspensionList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 200px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 300px"
                  @click="openAppSelector('suspensionList', index)"
                />
              </NFormItem>
              <NFormItem label="生效页面">
                <NSelect
                  v-model:value="item.content"
                  :options="pageOptions"
                  placeholder="请选择"
                  style="width: 120px"
                  clearable
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('suspensionList', index, item)">权限设置</NButton>
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openDesigner('suspensionList', index, item, '悬浮框')">
                  设置样式
                </NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(suspensionList, 'suspensionList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="suspensionList.length > 1"
                  @positive-click="deleteItem(suspensionList, index, item.id, 'suspensionList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.suspension" @click="saveSuspensionData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab5: 党建应用 -->
        <NTabPane name="party" tab="党建应用">
          <div class="setting-section">
            <div class="section-title">党建应用</div>

            <div v-for="(item, index) in partyList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 300px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('partyList', index)"
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('partyList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(partyList, 'partyList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="partyList.length > 1"
                  @positive-click="deleteItem(partyList, index, item.id, 'partyList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.party" @click="savePartyData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab6: APP首页应用 -->
        <NTabPane name="appHome" tab="APP首页应用">
          <div class="setting-section">
            <div class="section-title">APP首页应用</div>

            <div v-for="(item, index) in appHomeList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 300px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('appHomeList', index)"
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('appHomeList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(appHomeList, 'appHomeList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="appHomeList.length > 1"
                  @positive-click="deleteItem(appHomeList, index, item.id, 'appHomeList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.appHome" @click="saveAppHomeData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab7: 特色专栏 -->
        <NTabPane name="specialColumn" tab="特色专栏">
          <div class="setting-section">
            <div class="section-title">特色专栏</div>

            <div v-for="(item, index) in specialColumnList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 200px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 300px"
                  @click="openAppSelector('specialColumnList', index)"
                />
              </NFormItem>
              <NFormItem label="图片">
                <div class="image-upload-box">
                  <NUpload
                    :action="fileAction + '?direName=' + uploadDirName"
                    :headers="{ Authorization: 'Bearer ' + authStore.token }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/*"
                    @finish="options => { void handleImageUpload(options.file.file, 'specialColumnList', index); }"
                  >
                    <NButton v-if="!item.img" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-upload-cloud-line"></i></NIcon>
                      </template>
                      上传图片
                    </NButton>
                  </NUpload>
                  <NImage
                    v-if="item.img"
                    :src="item.img"
                    width="60"
                    height="60"
                    style="border: 1px solid #d9d9d9; border-radius: 4px; margin-left: 8px"
                  />
                  <NButton
                    v-if="item.img"
                    size="small"
                    type="error"
                    text
                    @click="deleteImage('specialColumnList', index)"
                  >
                    删除
                  </NButton>
                </div>
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('specialColumnList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(specialColumnList, 'specialColumnList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="specialColumnList.length > 1"
                  @positive-click="deleteItem(specialColumnList, index, item.id, 'specialColumnList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.specialColumn" @click="saveSpecialColumnData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab8: 应用页面 -->
        <NTabPane name="appPage" tab="应用页面">
          <div class="setting-section">
            <div class="section-title">应用页面</div>

            <div v-for="(item, index) in appPageList" :key="item.id" class="setting-row">
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" style="width: 200px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 300px"
                  @click="openAppSelector('appPageList', index)"
                />
              </NFormItem>
              <NFormItem label="URL">
                <NInput v-model:value="item.content" placeholder="URL(自动生成)" readonly style="width: 300px" />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('appPageList', index, item)">权限设置</NButton>
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openDesigner('appPageList', index, item, '应用页面')">
                  设置样式
                </NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(appPageList, 'appPageList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="appPageList.length > 1"
                  @positive-click="deleteItem(appPageList, index, item.id, 'appPageList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.appPage" @click="saveAppPageData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab9: 专题应用 -->
        <NTabPane name="specialApp" tab="专题应用">
          <div class="setting-section">
            <div class="section-title">专题应用</div>

            <div v-for="(item, index) in specialAppList" :key="item.id" class="setting-row">
              <NFormItem label="标题">
                <NInput v-model:value="item.name" placeholder="标题" style="width: 120px" />
              </NFormItem>
              <NFormItem label="简介">
                <NInput v-model:value="item.content" placeholder="简介" style="width: 200px" />
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 300px"
                  @click="openAppSelector('specialAppList', index)"
                />
              </NFormItem>
              <NFormItem label="URL">
                <NInput v-model:value="item.content" placeholder="URL(自动生成)" readonly style="width: 200px" />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('specialAppList', index, item)">权限设置</NButton>
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openDesigner('specialAppList', index, item, '专题应用')">
                  设置样式
                </NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(specialAppList, 'specialAppList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="specialAppList.length > 1"
                  @positive-click="deleteItem(specialAppList, index, item.id, 'specialAppList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.specialApp" @click="saveSpecialAppData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab10: 特色专题 -->
        <NTabPane name="special" tab="特色专题">
          <div class="setting-section">
            <div class="section-title">特色专题</div>

            <div v-for="(item, index) in specialList" :key="item.id" class="setting-row">
              <NFormItem label="专题名">
                <NInput v-model:value="item.name" placeholder="专题名" style="width: 300px" />
              </NFormItem>
              <NFormItem label="图片">
                <div class="image-upload-box">
                  <NUpload
                    :action="fileAction + '?direName=' + uploadDirName"
                    :headers="{ Authorization: 'Bearer ' + authStore.token }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/*"
                    @finish="options => { void handleImageUpload(options.file.file, 'specialList', index); }"
                  >
                    <NButton v-if="!item.img" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-upload-cloud-line"></i></NIcon>
                      </template>
                      上传图片
                    </NButton>
                  </NUpload>
                  <NImage
                    v-if="item.img"
                    :src="item.img"
                    width="60"
                    height="60"
                    style="border: 1px solid #d9d9d9; border-radius: 4px; margin-left: 8px"
                  />
                  <NButton v-if="item.img" size="small" type="error" text @click="deleteImage('specialList', index)">
                    删除
                  </NButton>
                </div>
              </NFormItem>
              <NFormItem label="应用">
                <NInput
                  v-model:value="item.appName"
                  placeholder="选择应用（可多选）"
                  readonly
                  style="width: 400px"
                  @click="openAppSelector('specialList', index)"
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('specialList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(specialList, 'specialList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="specialList.length > 1"
                  @positive-click="deleteItem(specialList, index, item.id, 'specialList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.special" @click="saveSpecialData">保存</NButton>
          </div>
        </NTabPane>

        <!-- Tab11: 应用图片 -->
        <NTabPane name="appPicture" tab="应用图片">
          <div class="setting-section">
            <div class="section-title">应用图片</div>

            <div v-for="(item, index) in appPictureList" :key="item.id" class="setting-row">
              <NFormItem label="图片">
                <div class="image-upload-box">
                  <NUpload
                    :action="fileAction + '?direName=' + uploadDirName"
                    :headers="{ Authorization: 'Bearer ' + authStore.token }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/*"
                    @finish="options => { void handleImageUpload(options.file.file, 'appPictureList', index); }"
                  >
                    <NButton v-if="!item.img" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-upload-cloud-line"></i></NIcon>
                      </template>
                      上传图片
                    </NButton>
                  </NUpload>
                  <NImage
                    v-if="item.img"
                    :src="item.img"
                    width="60"
                    height="60"
                    style="border: 1px solid #d9d9d9; border-radius: 4px; margin-left: 8px"
                  />
                  <NButton v-if="item.img" size="small" type="error" text @click="deleteImage('appPictureList', index)">
                    删除
                  </NButton>
                </div>
              </NFormItem>
              <NFormItem label="链接">
                <NInput v-model:value="item.name" placeholder="输入链接" style="width: 300px" />
              </NFormItem>
              <NFormItem label="平台">
                <NSelect
                  v-model:value="item.content"
                  :options="platformOptions"
                  placeholder="请选择"
                  style="width: 120px"
                  clearable
                />
              </NFormItem>
              <NFormItem label="">
                <NButton text type="primary" @click="openAuthority('appPictureList', index, item)">权限设置</NButton>
              </NFormItem>
              <NSpace>
                <NButton size="small" @click="addItem(appPictureList, 'appPictureList')">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="ri-add-circle-fill"></i></NIcon>
                  </template>
                  添加
                </NButton>
                <NPopconfirm
                  v-if="appPictureList.length > 1"
                  @positive-click="deleteItem(appPictureList, index, item.id, 'appPictureList')"
                >
                  <template #trigger>
                    <NButton size="small" type="error">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ri-delete-bin-line"></i></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>

            <NDivider />
            <NButton type="primary" :loading="loadingStates.appPicture" @click="saveAppPictureData">保存</NButton>
          </div>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 应用选择弹窗 -->
    <AppSelector
      :visible="showAppSelector"
      :limit="0"
      @update:visible="(val: boolean) => (showAppSelector = val)"
      @confirm="handleAppSelected"
    />

    <!-- 权限设置弹窗 -->
    <AuthoritySet v-model:show="showAuthority" :data="authorityFormData" @close="handleAuthorityClose" />

    <!-- 样式设计弹窗 -->
    <Designer
      v-model:show="showDesigner"
      :type="designerType"
      :data="designerData"
      :name="designerName"
      :cls="designerClass"
      @change="handleDesignerChange"
    />
  </NCard>
</template>

<style scoped>
.setting-section {
  padding: 16px 0;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--n-border-color);
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.setting-row :deep(.n-form-item) {
  margin-bottom: 0;
}

.image-upload-box {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
