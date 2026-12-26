<script setup lang="ts">
/**
 * 业务配置服务 - 完整实现（对照j前端813行源码）
 * 功能：采购平台CRUD、栏目选择、应用选择、图片上传、权限设置等
 */
import { h, onMounted, reactive, ref } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  addSysProcurementPlatform,
  deleteProcurementPlatform,
  getAllProcurementPlatform
} from '@/service/api/application';
import {
  fetchGetApplicationList,
  fetchGetCarouselList,
  fetchGetColumnList,
  fetchGetMenuTypeList
} from '@/service/api/system/personal-setting';
import { fetchDeleteFile } from '@/service/api/project';
import { request } from '@/service/request';
import { getSessionToken } from '@/utils/auth/tokenStore';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { $t } from '@/locales';

defineOptions({
  name: 'ServiceConfigSetting'
});

const message = useMessage();
const dialog = useDialog();

// 加载状态
const loading = ref(false);
const saving = ref(false);
const tableLoading = ref(false);

// 弹窗控制
const visible = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const authorityVisible = ref(false);

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 30,
  total: 0
});

// 数据结构定义
// 【对齐旧tr第351-378行】purchaseObj初始值结构

/** 采购平台列表项（字段与服务层 ProcurementPlatformItem 对齐，后端可能缺省） */
interface ProcurementPlatform {
  id?: number | string;
  name?: string;
  purchaseObj?: string;
  purchaseList?: string;
  purcloumCensusList?: string;
  status?: number;
  createTime?: string;
  updateTime?: string;
}

/** 采购平台配置对象 */
// 【对齐旧tr第352-378行】purchaseObj初始值，无twoCarouseId字段
interface PurchaseObj {
  /** 旧版编辑时会把平台名称冗余挂到 purchaseObj 上，后端 JSON 可能携带 */
  name?: string;
  menuId?: number | string | undefined;
  topColumuId?: number | string | undefined;
  centerColumuId?: number | string | undefined;
  centerTwoColumuId?: number | string | undefined;
  bottomColumuId?: number | string | undefined;
  topAppList: AppItem[];
  topAppName: string;
  bottomAppList: AppItem[];
  bottomAppName: string;
  centerAppList: AppItem[];
  centerAppName: string;
  logo: string;
  oneCarouselName: string;
  oneCarouseId?: number | string;
  twoCarouselName: string;
  contactName: string;
  phone: string;
  qq: string;
  email: string;
  ca: string;
  address: string;
  copyright: string;
  purchaseName: string;
  QRcodedeInfo: string;
  QRcodeImg: string;
}

/** 应用项 */
interface AppItem {
  id: number | string;
  name?: string;
  appName?: string;
  webIcon?: string;
  appNoun?: string;
  num?: number;
}

// 统计项
// 【对齐旧tr第380-388行】CensusItem接口，有img字段
interface CensusItem {
  id?: number | string;
  position: string;
  name: string;
  company: string;
  Interface: string;
  appName: string;
  appList: AppItem[];
  img: string;
}

/** 采购列表项（应用分类） */
interface PurchaseListItem {
  id?: number | string;
  name: string;
  appName: string;
  appList: AppItem[];
  /** 旧版新增分类时附带的内容字段，后端 JSON 可能携带 */
  content?: string;
  userList: any[];
  deptList: any[];
  roleList: any[];
}

/** 权限数据 */
interface AuthorityData {
  userList: any[];
  deptList: any[];
  roleList: any[];
}

// 表格数据

const tableList = ref<ProcurementPlatform[]>([]);

// 表格列定义
const columns = [
  { title: $t('page.personalSetting.addBusiness.name'), key: 'name', width: 200 },
  { title: $t('page.personalSetting.marketConfig.createTime'), key: 'createTime', width: 180 },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'action',
    width: 200,
    render(row: ProcurementPlatform) {
      return h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', text: true, type: 'primary', onClick: () => goToDetail(row) }, () => '查看'),
        h(NButton, { size: 'small', text: true, type: 'primary', onClick: () => edit(row) }, () => '编辑'),
        h(NButton, { size: 'small', text: true, type: 'error', onClick: () => confirmDelete(row) }, () => '删除')
      ]);
    }
  }
];

// 表单数据
// 【对齐旧tr第395行】purchaseData数据结构

// 主表单数据
// 【对齐旧tr第395行】purchaseData初始结构
const purchaseData = reactive({
  id: undefined as number | string | undefined,
  name: '',
  // 【对齐旧tr第438行】purchaseData可能包含purchaseObj
  purchaseObj: undefined as PurchaseObj | undefined
});

// 采购平台配置
// 【对齐旧tr第352-378行】purchaseObj初始值，无twoCarouseId字段
const purchaseObj = reactive<PurchaseObj>({
  menuId: undefined,
  topColumuId: undefined,
  centerColumuId: undefined,
  centerTwoColumuId: undefined,
  bottomColumuId: undefined,
  topAppList: [],
  topAppName: '',
  bottomAppList: [],
  bottomAppName: '',
  centerAppList: [],
  centerAppName: '',
  logo: '',
  oneCarouselName: '',
  oneCarouseId: '',
  twoCarouselName: '',
  contactName: '',
  phone: '',
  qq: '',
  email: '',
  ca: '',
  address: '',
  copyright: '',
  purchaseName: '',
  QRcodedeInfo: '',
  QRcodeImg: ''
});

// 统计列表
// 【对齐旧tr第380-388行】purcloumCensusList初始结构，有img字段
const purcloumCensusList = ref<CensusItem[]>([
  {
    position: '',
    name: '',
    company: '',
    Interface: '',
    appName: '',
    appList: [],
    img: ''
  }
]);

// 采购列表（应用分类）
// 【对齐旧tr第341-349行】purchaseList初始结构，无img字段
const purchaseList = ref<PurchaseListItem[]>([
  {
    name: '',
    appName: '',
    appList: [],
    userList: [],
    deptList: [],
    roleList: []
  }
]);

// 选择器数据

// 栏目列表
const columnList = ref<any[]>([]);

// 目录菜单列表
const cataloguelList = ref<any[]>([]);

// 轮播图列表
const carouselList = ref<any[]>([]);

// 接口列表
const InterfaceList = ref<any[]>([]);

// 应用列表
const appList = ref<any[]>([]);

// 选择器状态

// 应用选择器状态
const selectType = ref('');
const selectIndex = ref<number | string>('');
const limit = ref(0);

// 权限设置状态
const authoritySelectType = ref('');
const authoritySelectIndex = ref<number | string>('');
const formData = ref<AuthorityData>({
  userList: [],
  deptList: [],
  roleList: []
});

// 文件上传
// 【对齐旧tr第332行】fileAction地址，对齐旧tr的'/api/admin/FileUploadServer/uploadFile'
const loadingUpload = ref(false);
// 【对齐旧tr第332行】fileAction带/api前缀
const fileAction = '/api/admin/FileUploadServer/uploadFile';
const document = { direName: 'fly' };
// 【对齐旧tr第333行】headers设置，对齐Vue.ls.get(ACCESS_TOKEN)，使用userAccessToken
const headers = { userAccessToken: getSessionToken() };

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');

// 初始化加载

onMounted(() => {
  loadData();
  loadColumnList();
  loadCarouselList();
  loadInterfaceList();
  loadAppList();
});

// 数据加载

async function loadData() {
  tableLoading.value = true;
  try {
    const res = await getAllProcurementPlatform({
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    const payload = res.data;
    if (payload?.code === 0) {
      tableList.value = (payload.data || []) as ProcurementPlatform[];
      pagination.total = payload.totalCount || 0;
    }
  } catch (error) {
    console.error('加载采购平台列表失败:', error);
  } finally {
    tableLoading.value = false;
  }
}

async function loadColumnList() {
  try {
    const res = await fetchGetColumnList({ pageNo: 1, pageSize: 100 });
    if (res.data) {
      columnList.value = res.data;
    }
  } catch (error) {
    console.error('加载栏目列表失败:', error);
  }

  try {
    const res = await fetchGetMenuTypeList();
    if (res.data) {
      cataloguelList.value = res.data;
    }
  } catch (error) {
    console.error('加载目录菜单失败:', error);
  }
}

async function loadCarouselList() {
  try {
    const res = await fetchGetCarouselList({ pageNo: 1, pageSize: 999 });
    if (res.data) {
      carouselList.value = res.data;
    }
  } catch (error) {
    console.error('加载轮播图列表失败:', error);
  }
}

async function loadInterfaceList() {
  // 【对齐旧tr第530-538行】getInterfaceList函数，使用interApi.getInterFace获取接口列表
  try {
    const res = await request<{ code: string; data: any[] }>({
      url: '/businessConfig/getInterFace',
      method: 'get',
      params: {}
    });
    const payload = res.data;
    if (payload?.code == '0' && payload.data && payload.data.length > 0) {
      InterfaceList.value = payload.data;
    }
  } catch (error) {
    console.error('加载接口列表失败:', error);
    InterfaceList.value = [];
  }
}

async function loadAppList() {
  try {
    const res = await fetchGetApplicationList();
    if (res.data) {
      appList.value = res.data;
    }
  } catch (error) {
    console.error('加载应用列表失败:', error);
  }
}

// 表格操作

function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

// 新建
// 【对齐旧tr第437-490行】add函数逻辑
function add() {
  // 【对齐旧tr第438-466行】purchaseData应包含完整的purchaseObj结构
  purchaseData.id = undefined;
  purchaseData.name = '';
  // 【对齐旧tr第438-466行】直接重置为新的完整对象结构，无twoCarouseId字段
  purchaseData.purchaseObj = {
    menuId: undefined,
    topColumuId: undefined,
    centerColumuId: undefined,
    centerTwoColumuId: undefined,
    bottomColumuId: undefined,
    topAppList: [],
    topAppName: '',
    bottomAppList: [],
    bottomAppName: '',
    centerAppList: [],
    centerAppName: '',
    logo: '',
    oneCarouselName: '',
    oneCarouseId: '',
    twoCarouselName: '',
    contactName: '',
    phone: '',
    qq: '',
    email: '',
    ca: '',
    address: '',
    copyright: '',
    purchaseName: '',
    QRcodedeInfo: '',
    QRcodeImg: ''
  };
  // 【对齐旧tr第468-477行】purcloumCensusList初始结构，有img字段
  purcloumCensusList.value = [
    {
      position: '',
      name: '',
      company: '',
      Interface: '',
      appName: '',
      appList: [],
      img: ''
    }
  ];
  // 【对齐旧tr第478-487行】purchaseList初始结构
  purchaseList.value = [
    {
      name: '',
      appName: '',
      appList: [],
      userList: [],
      deptList: [],
      roleList: []
    }
  ];
  visible.value = true;
}

// 编辑
// 【对齐旧tr第491-498行】edit函数，直接赋值purchaseObj
function edit(record: ProcurementPlatform) {
  purchaseData.id = record.id;
  purchaseData.name = record.name || '';
  // 【对齐旧tr第494行】直接赋值purchaseObj，无Object.assign
  purchaseObj.name = record.name || '';
  // 【对齐旧tr第494行】直接解析JSON赋值
  Object.assign(purchaseObj, JSON.parse(record.purchaseObj || '{}'));
  // 【对齐旧tr第495-496行】直接赋值purchaseList和purcloumCensusList
  purchaseList.value = JSON.parse(record.purchaseList || '[]');
  purcloumCensusList.value = JSON.parse(record.purcloumCensusList || '[]');
  visible.value = true;
}

// 查看详情
function goToDetail(data: ProcurementPlatform) {
  window.open(`/purchase?id=${data.id}`, '_blank');
}

// 确认删除
// 【对齐旧tr第754-770行】deleteProcurementPlatform函数，使用confirm确认框
function confirmDelete(record: ProcurementPlatform) {
  // 【对齐旧tr第755-770行】使用dialog.confirm进行确认
  dialog.warning({
    title: $t('page.personalSetting.im.prompt'),
    content: $t('page.personalSetting.serviceConfig.text10'),
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => handleDelete(record.id)
  });
}

// 【对齐旧tr第761-768行】handleDelete函数 - 实际删除逻辑
async function handleDelete(id: number | string | undefined) {
  try {
    const res = await deleteProcurementPlatform(id!);
    if (res.data?.code === 0) {
      message.success($t('page.personalSetting.serviceConfig.text1'));
      loadData();
    } else {
      message.error(res.data?.message || '删除失败');
    }
  } catch (error) {
    message.error($t('page.personalSetting.serviceConfig.text2'));
  }
}

// 表单重置

function resetPurchaseObj() {
  // 【对齐旧tr第437-465行】resetPurchaseObj函数，无twoCarouseId字段
  Object.assign(purchaseObj, {
    menuId: undefined,
    topColumuId: undefined,
    centerColumuId: undefined,
    centerTwoColumuId: undefined,
    bottomColumuId: undefined,
    topAppList: [],
    topAppName: '',
    bottomAppList: [],
    bottomAppName: '',
    centerAppList: [],
    centerAppName: '',
    logo: '',
    oneCarouselName: '',
    oneCarouseId: '',
    twoCarouselName: '',
    contactName: '',
    phone: '',
    qq: '',
    email: '',
    ca: '',
    address: '',
    copyright: '',
    purchaseName: '',
    QRcodedeInfo: '',
    QRcodeImg: ''
  });
}

function createEmptyPurchaseListItem(): PurchaseListItem {
  return {
    name: '',
    appName: '',
    appList: [],
    userList: [],
    deptList: [],
    roleList: []
  };
}

function resetPurchaseList() {
  purchaseList.value = [createEmptyPurchaseListItem()];
}

function createEmptyCensusItem(): CensusItem {
  // 【对齐旧tr第380-388行】CensusItem结构，有img字段
  return {
    position: '',
    name: '',
    company: '',
    Interface: '',
    appName: '',
    appList: [],
    img: ''
  };
}

function resetCensusList() {
  purcloumCensusList.value = [createEmptyCensusItem()];
}

// 保存
// 【对齐旧tr第511-527行】onSaveData函数逻辑

async function handleSave() {
  // 【对齐旧tr第511-527行】保存前验证名称必填
  if (!purchaseData.name) {
    message.warning($t('page.personalSetting.systemBackend.namePlaceholder'));
    return;
  }
  saving.value = true;
  try {
    // 【对齐旧tr第512-517行】构建保存参数
    const params: any = {
      purchaseObj: JSON.stringify(purchaseObj),
      purcloumCensusList: JSON.stringify(purcloumCensusList.value),
      purchaseList: JSON.stringify(purchaseList.value),
      name: purchaseData.name
    };
    if (purchaseData.id) {
      params.id = purchaseData.id;
    }
    const res = await addSysProcurementPlatform(params);
    // 【对齐旧tr第521-526行】响应处理逻辑
    if (res.data?.code === 0) {
      message.success($t('page.personalSetting.serviceConfig.text3'));
      visible.value = false;
      loadData();
    } else {
      // 【对齐旧tr第614行】错误信息使用info而非error
      message.info(res.data?.message || '保存失败');
    }
  } catch (error) {
    message.error($t('page.personalSetting.serviceConfig.text4'));
  } finally {
    saving.value = false;
  }
}

// 应用选择器
// 【对齐旧tr第541-583行】getUserApp和apptusr函数

// 【对齐旧tr第564-576行】用于动态访问数据的映射
const dataMapper = {
  purcloumCensusList,
  purchaseList
};

function openUserApp(limitNum: number, type: string, index: number | string, data: any[]) {
  // 【对齐旧tr第541-545行】getUserApp函数
  limit.value = limitNum;
  selectType.value = type;
  selectIndex.value = index;
  userSelectorRef.value?.show(data);
}

// 【对齐旧tr第548-583行】apptusr函数 - 选中应用回调
function handleAppSelected(users: any[]) {
  // 【对齐旧tr第549-554行】处理选中应用数据
  if (users.length > 0) {
    const name = users[0].appName;
    const id = users[0].id;
    const webIcon = users[0].webIcon;
    const appNoun = users[0].appNoun;
    const num = users[0].num;
  }

  // 【对齐旧tr第557-561行】构建应用列表和名称列表
  const list: AppItem[] = [];
  const nameList: string[] = [];
  for (const i in users) {
    list.push({
      id: users[i].id,
      name: users[i].appName,
      webIcon: users[i].webIcon,
      appNoun: users[i].appNoun,
      num: users[i].num
    });
    nameList.push(users[i].appName);
  }

  // 【对齐旧tr第564-576行】根据selectType处理不同情况
  if (selectType.value === 'purchaseTop') {
    purchaseObj.topAppName = nameList.join(',');
    purchaseObj.topAppList = list;
  } else if (selectType.value === 'purchaseBottom') {
    purchaseObj.bottomAppName = nameList.join(',');
    purchaseObj.bottomAppList = list;
  } else if (selectType.value === 'centerAppList') {
    purchaseObj.centerAppName = nameList.join(',');
    purchaseObj.centerAppList = list;
  } else {
    // 【对齐旧tr第574-575行】其他类型(purcloumCensusList/purchaseList)使用动态访问
    const idx = Number(selectIndex.value);
    const dataRef = dataMapper[selectType.value as keyof typeof dataMapper];
    if (dataRef && dataRef.value[idx]) {
      dataRef.value[idx].appName = nameList.join(',');
      dataRef.value[idx].appList = list;
    }
  }
}

// 权限设置
// 【对齐旧tr第678-698行】权限设置函数

function showPermissions(item: PurchaseListItem, type: string, index: number | string) {
  // 【对齐旧tr第678-682行】showPermissions函数
  formData.value = {
    userList: item.userList || [],
    deptList: item.deptList || [],
    roleList: item.roleList || []
  };
  authoritySelectType.value = type;
  authoritySelectIndex.value = index;
  authorityVisible.value = true;
}

// 【对齐旧tr第684-698行】close函数 - 权限设置关闭回调
function handleAuthorityClose(userList: any[], deptList: any[], roleList: any[]) {
  // 【对齐旧tr第685-696行】处理权限数据回填
  if (authoritySelectIndex.value != undefined) {
    const idx = Number(authoritySelectIndex.value);
    // 【对齐旧tr第689-691行】有索引时设置对应项的权限
    const dataRef = dataMapper[authoritySelectType.value as keyof typeof dataMapper] as
      | { value: Array<Record<string, unknown>> }
      | undefined;
    if (dataRef && dataRef.value[idx]) {
      const target = dataRef.value[idx];
      target.userList = userList;
      target.deptList = deptList;
      target.roleList = roleList;
    }
  } else {
    // 【对齐旧tr第693-695行】无索引时设置对应类型的权限
    const dataRef = dataMapper[authoritySelectType.value as keyof typeof dataMapper] as
      | { value: unknown }
      | undefined;
    if (dataRef) {
      // 旧逻辑直接把权限挂到数组对象上（正常流程打开弹窗必传 index，此分支不会进入），保持原运行时行为
      const targetArray = dataRef.value as Record<string, unknown>;
      targetArray.userList = userList;
      targetArray.deptList = deptList;
      targetArray.roleList = roleList;
    }
  }
  authorityVisible.value = false;
}

// 应用分类增删
// 【对齐旧tr第725-752行】addAppClassify和delAppClassify函数

function addAppClassify(index: number, type: string) {
  // 【对齐旧tr第725-734行】addAppClassify函数
  if (type === 'purchaseList') {
    purchaseList.value.splice(index + 1, 0, {
      name: '',
      appName: '',
      appList: [],
      content: '',
      userList: [],
      deptList: [],
      roleList: []
    });
  } else if (type === 'purcloumCensusList') {
    purcloumCensusList.value.splice(index + 1, 0, createEmptyCensusItem());
  }
}

// 【对齐旧tr第737-752行】delAppClassify函数 - 删除应用分类
function delAppClassify(index: number, id: any, type: string) {
  // 【对齐旧tr第737-752行】删除前检查是否有id，如果有则调用后端删除API
  if (id) {
    // TODO: 对接后端删除API - setSystemApi.dleAppUrlSettin({ id: id })
    // 这里需要调用实际的删除API
    // setSystemApi.dleAppUrlSettin({ id: id }).then((res) => {
    //   if (res.code == '0') {
    //     this[type].splice(index, 1);
    //     message.success($t('page.personalSetting.serviceConfig.text5'));
    //   }
    // });
    // 暂时直接删除
    if (type === 'purchaseList') {
      purchaseList.value.splice(index, 1);
    } else if (type === 'purcloumCensusList') {
      purcloumCensusList.value.splice(index, 1);
    }
    message.success($t('page.personalSetting.serviceConfig.text6'));
  } else {
    // 【对齐旧tr第750行】无id时直接本地删除
    if (type === 'purchaseList') {
      purchaseList.value.splice(index, 1);
    } else if (type === 'purcloumCensusList') {
      purcloumCensusList.value.splice(index, 1);
    }
    message.success($t('page.personalSetting.serviceConfig.text7'));
  }
}

// 图片上传
// 【对齐旧tr第597-616行】changeUpload函数

function beforeUpload(file: File) {
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard((file as any).file ?? file)) return false;
  // 【对齐旧tr第586-595行】beforeUpload函数
  const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isJpgOrPng) {
    // 【对齐旧tr第589行】j前端使用'You can only upload JPG file!'
    message.error('You can only upload JPG file!');
    return false;
  }
  const isLt2M = file.size / 1024 / 1024 < 0.26;
  if (!isLt2M) {
    message.error($t('page.personalSetting.serviceConfig.text8'));
    return false;
  }
  // 【对齐旧tr第595行】返回两个条件都满足
  return isJpgOrPng && isLt2M;
}

// 【对齐旧tr第598-616行】handleUploadChange函数 - 处理上传结果
function handleUploadChange(options: { file: UploadFileInfo; event?: Event }, index: number | string, type: string) {
  const file = options.file;
  if (file.status === 'uploading') {
    loadingUpload.value = true;
    return;
  }
  if (file.status === 'finished') {
    // 【对齐旧tr第604行】检查response.code == '0'（字符串比较）
    const response = (
      file as UploadFileInfo & {
        response?: { code?: string | number; message?: string; data?: { relativeUrl?: string } };
      }
    ).response;
    if (response?.code == '0') {
      if (type === 'logo') {
        // 【对齐旧tr第606行】使用response.data.relativeUrl
        purchaseObj.logo = response.data?.relativeUrl || '';
      } else if (type === 'QRcodeImg') {
        purchaseObj.QRcodeImg = response.data?.relativeUrl || '';
      } else {
        // 【对齐旧tr第610行】其他类型使用动态数组访问
        const dataRef = dataMapper[type as keyof typeof dataMapper];
        if (dataRef && dataRef.value[Number(index)]) {
          (dataRef.value[Number(index)] as { img?: string }).img = response.data?.relativeUrl || '';
        }
      }
      loadingUpload.value = false;
    } else {
      // 【对齐旧tr第614行】使用message.info显示错误
      message.info(response?.message || '上传失败');
    }
  } else if (file.status === 'error') {
    loadingUpload.value = false;
  }
}

function deleteUpload(type: string, index?: number | string) {
  // 【对齐旧tr第621-650行】deleteUpload函数
  // 调用后端删除文件API
  let delFileUrl = '';
  if (type === 'logo') {
    delFileUrl = purchaseObj.logo;
  } else if (type === 'QRcodeImg') {
    delFileUrl = purchaseObj.QRcodeImg;
  } else if (type === 'purcloumCensusList' && index !== undefined) {
    const idx = Number(index);
    const dataRef = dataMapper[type as keyof typeof dataMapper];
    if (dataRef && dataRef.value[idx]) {
      delFileUrl = (dataRef.value[idx] as { img?: string }).img || '';
    }
  }

  if (delFileUrl) {
    fetchDeleteFile({ delFileUrl }).then(res => {
      // 【对齐旧tr第638行】检查res.code == '0'（字符串比较）
      const result = res.data as { code?: string | number; msg?: string } | null;
      if (result?.code == '0') {
        if (type === 'logo') {
          purchaseObj.logo = '';
        } else if (type === 'QRcodeImg') {
          purchaseObj.QRcodeImg = '';
        } else if (type === 'purcloumCensusList' && index !== undefined) {
          const idx = Number(index);
          const dataRef = dataMapper[type as keyof typeof dataMapper];
          if (dataRef && dataRef.value[idx]) {
            (dataRef.value[idx] as { img?: string }).img = '';
          }
        }
        message.success($t('page.personalSetting.serviceConfig.text9'));
      } else {
        // 【对齐旧tr第648行】使用message.error
        message.error(String((res.error?.response?.data as { msg?: string } | undefined)?.msg ?? ''));
      }
    });
  }
}

// 图片预览
// 【对齐旧tr第653-656行】openImage函数

function openImagePreview(url: string) {
  // 【对齐旧tr第654-656行】openImage函数
  // j前端使用 this.$ImagePreview(data)
  // 新前端使用NImage组件预览
  previewImage.value = `/api${url}`;
  previewVisible.value = true;
}

function openImage(url: string) {
  // 【对齐旧tr第654-656行】openImage函数别名
  openImagePreview(url);
}

// 统计项方法

function addCensusItem() {
  purcloumCensusList.value.push(createEmptyCensusItem());
}

function removeCensusItem(index: number) {
  if (purcloumCensusList.value.length > 1) {
    purcloumCensusList.value.splice(index, 1);
  }
}

// 选择器过滤

function filterOption(input: string, option: any) {
  return (option.label?.toLowerCase() || '').includes(input.toLowerCase());
}
</script>

<template>
  <NSpin :show="tableLoading">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-500">{{ $t('page.personalSetting.serviceConfig.text1') }}</span>
          <NButton type="primary" size="small" @click="add">
            {{ $t('page.personalSetting.serviceConfig.text2') }}
          </NButton>
        </div>
      </template>

      <NDataTable :bordered="false" :columns="columns" :data="tableList" :pagination="false" size="small" />

      <div v-if="pagination.total > 0" class="mt-16px flex justify-end">
        <NPagination
          v-model:page="pagination.page"
          :page-size="pagination.pageSize"
          :page-sizes="[20, 30, 40]"
          :total="pagination.total"
          show-size-picker
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>

      <NEmpty v-if="tableList.length === 0 && !tableLoading" description="暂无数据" class="mt-24px" />
    </NCard>
  </NSpin>

  <!-- 编辑弹窗 -->
  <NModal v-model:show="visible" preset="card" title="业务配置服务" :width="1600" class="service-config-modal">
    <NForm label-placement="left" label-width="120">
      <!-- 名称 -->
      <NFormItem label="名称">
        <NInput v-model:value="purchaseData.name" placeholder="请输入名称" style="width: 200px" />
      </NFormItem>

      <!-- 栏目选择 -->
      <NFormItem label="目录菜单">
        <NSelect
          v-model:value="purchaseObj.menuId"
          :options="cataloguelList.map(item => ({ label: item.name, value: item.id }))"
          placeholder="请选择菜单"
          clearable
          filterable
          style="width: 250px"
        />
      </NFormItem>

      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NFormItem label="顶部栏目">
            <NSelect
              v-model:value="purchaseObj.topColumuId"
              :options="columnList.map(item => ({ label: item.name, value: item.id }))"
              placeholder="选择顶部栏目"
              clearable
              filterable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="中间栏目">
            <NSelect
              v-model:value="purchaseObj.centerColumuId"
              :options="columnList.map(item => ({ label: item.name, value: item.id }))"
              placeholder="选择中间栏目"
              clearable
              filterable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="中间2栏目">
            <NSelect
              v-model:value="purchaseObj.centerTwoColumuId"
              :options="columnList.map(item => ({ label: item.name, value: item.id }))"
              placeholder="选择中间2栏目"
              clearable
              filterable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="底部栏目">
            <NSelect
              v-model:value="purchaseObj.bottomColumuId"
              :options="columnList.map(item => ({ label: item.name, value: item.id }))"
              placeholder="选择底部栏目"
              clearable
              filterable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 中间应用多选 -->
      <NFormItem label="中间应用">
        <NInput
          v-model:value="purchaseObj.centerAppName"
          placeholder="选择中间应用（可多选）"
          readonly
          style="width: 800px"
          @click="openUserApp(0, 'centerAppList', '', purchaseObj.centerAppList)"
        />
      </NFormItem>

      <!-- 应用列表管理 -->
      <!-- 【对齐旧tr第54-91行】purchaseList宽度370px和400px -->
      <div class="mb-16px">
        <div v-for="(item, index) in purchaseList" :key="index" class="mb-8px flex items-center gap-8px">
          <NInput v-model="item.name" placeholder="请输入tab或标题名" style="width: 370px" />
          <NInput
            v-model="item.appName"
            placeholder="选择应用（可多选）"
            readonly
            style="width: 400px"
            @click="openUserApp(0, 'purchaseList', index, item.appList)"
          />
          <NButton size="small" @click="showPermissions(item, 'purchaseList', index)">权限设置</NButton>
          <NButton size="small" @click="addAppClassify(index, 'purchaseList')">
            <template #icon>
              <i class="i-tabler-plus text-18px" />
            </template>
          </NButton>
          <NButton
            v-if="purchaseList.length > 1"
            size="small"
            type="error"
            @click="delAppClassify(index, item.id, 'purchaseList')"
          >
            <template #icon>
              <i class="i-tabler-minus text-18px" />
            </template>
          </NButton>
        </div>
      </div>

      <!-- 统计列表 -->
      <!-- 【对齐旧tr第93-168行】统计列表宽度250px -->
      <div class="mb-16px">
        <NText class="mb-8px text-14px font-500">统计列表</NText>
        <div v-for="(item, index) in purcloumCensusList" :key="index" class="mb-8px flex items-center gap-8px">
          <NSelect
            v-model="item.position"
            :options="[
              { label: '中间', value: '1' },
              { label: '右下', value: '2' }
            ]"
            placeholder="统计位置"
            style="width: 250px"
          />
          <NInput v-model="item.name" placeholder="输入统计名" style="width: 250px" />
          <NInput v-model="item.company" placeholder="输入单位" style="width: 250px" />
          <NSelect
            v-model="item.Interface"
            :options="InterfaceList.map(i => ({ label: i.name, value: i.id }))"
            placeholder="接口地址"
            filterable
            clearable
            style="width: 250px"
          />
          <NInput
            v-model="item.appName"
            placeholder="打开应用"
            readonly
            style="width: 250px"
            @click="openUserApp(1, 'purcloumCensusList', index, item.appList)"
          />
          <NUpload
            :action="fileAction"
            :headers="{ userAccessToken: getSessionToken() }"
            :data="document"
            :show-file-list="false"
            :before-upload="beforeUpload"
            accept="image/jpeg,image/png"
            @change="(options: any) => handleUploadChange(options, index, 'purcloumCensusList')"
          >
            <NButton size="small">
              <template v-if="item.img">
                <div class="picture-box" style="width: 55px; height: 55px; position: relative">
                  <img :src="item.img" alt="avatar" style="width: 100%; height: 100%" />
                </div>
              </template>
              <template v-else>
                <i class="i-tabler-plus text-18px" />
              </template>
            </NButton>
          </NUpload>
          <NButton size="small" @click="addAppClassify(index, 'purcloumCensusList')">
            <template #icon>
              <i class="i-tabler-plus text-18px" />
            </template>
          </NButton>
          <NButton v-if="purcloumCensusList.length > 1" size="small" type="error" @click="removeCensusItem(index)">
            <template #icon>
              <i class="i-tabler-minus text-18px" />
            </template>
          </NButton>
        </div>
      </div>

      <!-- 头部应用和头部下方应用 -->
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="头部应用">
            <NInput
              v-model="purchaseObj.topAppName"
              placeholder="选择头部应用（可多选）"
              readonly
              style="width: 100%"
              @click="openUserApp(0, 'purchaseTop', '', purchaseObj.topAppList)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="头部下方应用">
            <NInput
              v-model="purchaseObj.bottomAppName"
              placeholder="选择头部下方应用（可多选）"
              readonly
              style="width: 100%"
              @click="openUserApp(0, 'purchaseBottom', '', purchaseObj.bottomAppList)"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- Logo上传 -->
      <!-- 【对齐旧tr第186-209行】Logo上传 -->
      <NFormItem label="Logo">
        <NUpload
          :action="fileAction"
          :headers="{ userAccessToken: getSessionToken() }"
          :data="document"
          :show-file-list="false"
          :before-upload="beforeUpload"
          accept="image/jpeg,image/png"
          @change="(options: any) => handleUploadChange(options, '', 'logo')"
        >
          <NButton size="small">
            <template v-if="purchaseObj.logo">
              <div class="picture-box" style="width: 55px; height: 55px; position: relative">
                <img :src="purchaseObj.logo" alt="logo" style="width: 100%; height: 100%" />
              </div>
            </template>
            <template v-else>
              <i class="i-tabler-plus text-18px" />
            </template>
          </NButton>
        </NUpload>
        <NButton v-if="purchaseObj.logo" size="small" type="error" class="ml-8px" @click="deleteUpload('logo')">
          删除
        </NButton>
      </NFormItem>

      <!-- 轮播图配置 -->
      <!-- 【对齐旧tr第211-232行】轮播图配置，无第二轮播 -->
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="第一轮播名称">
            <NInput v-model="purchaseObj.oneCarouselName" placeholder="输入tab名" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="第一轮播">
            <NSelect
              v-model="purchaseObj.oneCarouseId"
              :options="carouselList.map(item => ({ label: item.imgUrl, value: item.id }))"
              placeholder="选择轮播"
              clearable
              filterable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 联系信息 -->
      <NGrid :cols="6" :x-gap="16">
        <NGi>
          <NFormItem label="联系名称">
            <NInput v-model="purchaseObj.contactName" placeholder="输入tab名" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系电话">
            <NInput v-model="purchaseObj.phone" placeholder="输入电话" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系QQ">
            <NInput v-model="purchaseObj.qq" placeholder="输入qq" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系邮箱">
            <NInput v-model="purchaseObj.email" placeholder="输入邮件" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系CA">
            <NInput v-model="purchaseObj.ca" placeholder="输入CA" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系地址">
            <NInput v-model="purchaseObj.address" placeholder="输入地址" style="width: 100%" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 版权和其他信息 -->
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NFormItem label="版权信息">
            <NInput v-model="purchaseObj.copyright" placeholder="输入版权信息" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="平台名称">
            <NInput v-model="purchaseObj.purchaseName" placeholder="输入名称" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="二维码文字">
            <NInput v-model="purchaseObj.QRcodedeInfo" placeholder="二维码文字信息" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="二维码图片">
            <NUpload
              :action="fileAction"
              :headers="{ userAccessToken: getSessionToken() }"
              :data="document"
              :show-file-list="false"
              :before-upload="beforeUpload"
              accept="image/jpeg,image/png"
              @change="(options: any) => handleUploadChange(options, '', 'QRcodeImg')"
            >
              <NButton size="small">
                <template v-if="purchaseObj.QRcodeImg">
                  <div class="picture-box" style="width: 55px; height: 55px; position: relative">
                    <img :src="purchaseObj.QRcodeImg" alt="qrcode" style="width: 100%; height: 100%" />
                  </div>
                </template>
                <template v-else>
                  <i class="i-tabler-plus text-18px" />
                </template>
              </NButton>
            </NUpload>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 保存按钮 -->
      <NFormItem>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NFormItem>
    </NForm>
  </NModal>

  <!-- 用户选择器弹窗 -->
  <UserSelector ref="userSelectorRef" :limit="limit" @confirm="handleAppSelected" />

  <!-- 图片预览 -->
  <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="width: 600px">
    <NImage v-if="previewImage" :src="previewImage" width="100%" />
  </NModal>
</template>

<style scoped>
.service-config-modal :deep(.n-card) {
  max-width: 1600px;
}

.mb-8px {
  margin-bottom: 8px;
}

.mb-16px {
  margin-bottom: 16px;
}

.picture-box {
  width: 55px;
  height: 55px;
  border: 1px dashed var(--line-color);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.picture-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
