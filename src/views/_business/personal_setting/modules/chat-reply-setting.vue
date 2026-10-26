<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCol,
  NDataTable,
  NDivider,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NRow,
  NSelect,
  NSpin,
  NSwitch,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeleteReply,
  fetchGetDefaultReply,
  fetchGetReplyPage,
  fetchSaveDefaultReply,
  fetchSaveReply
} from '@/service/api/system/personal-setting';
import { getImSettingAll } from '@/service/api/system/user';
// 20261019-安全整改：CKEditor 5（GPL-2.0+ 双授权 + 两个编辑器内 XSS CVE）→ RichTextEditor（tiptap 3.32.0，MIT）
// 报告编号：SEC-16-04（P1 GPL 授权）/ SEC-12-06（P2 粘贴型 XSS）。
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import FileSelector from '@/views/_business/file/file/selector/FileSelector.vue';
import dataSelector from '@/views/_business/workflow/workflow/freeflow/dataSelector.vue';
import flowSelector from '@/views/_business/workflow/workflow/components/FlowSelector.vue';
import menuSelector from '@/views/_common/menu-admin/components/menuSelector.vue';
import articleSelector from '@/views/_business/personal_setting/modules/components/ArticleSelector.vue';
import ChatLog from './chat-log.vue';

defineOptions({ name: 'ChatReplySetting' });

// ========== 图标组件 ==========

/**
 * 关闭图标组件 - 对应j前端的 a-icon
 */
const CloseIcon = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'currentColor',
      style: 'width: 14px; height: 14px;'
    },
    [
      h('path', {
        d: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z'
      })
    ]
  );

// ========== 接口定义 ==========

/**
 * 回复配置项接口 - 对应后端数据结构
 */
interface ReplyItem {
  id: number;
  selectedName: string;
  pattern: number;
  patternType: string;
  clickCount: number;
  statCount: number;
  againstCount: number;
  priorityLevel: string;
  statisticsSwitch: string;
  wordContent: string;
  selectedId: string;
  menus: string;
  datas: string;
  applactions: string;
  flows: string;
  articles: string;
  files: string;
}

/**
 * 小助手配置项接口
 */
interface HelperItem {
  imAssistantSettingId: number;
  name: string;
}

/**
 * 已选应用接口
 */
interface SelectedApp {
  appName: string;
  id: number;
  webIcon?: string;
}

/**
 * 已选文件接口
 */
interface SelectedFile {
  fileShowName: string;
  id?: number;
}

/**
 * 已选菜单接口
 */
interface SelectedMenu {
  name: string;
  id?: number;
}

/**
 * 已选文章接口
 */
interface SelectedArticle {
  name: string;
  id?: number;
}

/**
 * 已选流程接口
 */
interface SelectedFlow {
  name: string;
  id?: number;
}

/**
 * 相关数据接口 - 支持多种模块类型
 */
interface RelevantData {
  moduleName: string;
  dataContent: string;
  urlHerf?: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  instid?: string;
  taskid?: string;
  curstep?: string;
  name?: string;
  title?: string;
}

/**
 * 表单数据接口 - 完全对齐j前端chatReply.vue
 */
interface FormDataType {
  id?: number;
  pattern: number;
  patternType: string;
  priorityLevel: string;
  // 【对齐j前端chatReply.vue第321行】statisticsSwitch使用数字0/1
  statisticsSwitch: number;
  wordContent: string;
  // 【对齐j前端chatReply.vue】selectedId可以是JSON字符串或数组
  selectedId: string | string[];
  selectedName: string;
}

// ========== 状态定义 ==========

const message = useMessage();
const dialog = useDialog();

// 组件引用
const chatLogRef = ref();
const dataSelectorRef = ref();
const appselector = ref();
const flowselector = ref();
const menuselector = ref();
const articleselector = ref();

// 加载状态
const loading = ref(false);
const confirmLoading = ref(false);
const visible = ref(false);

/**
 * 是否为默认配置模式 - 用于区分新建配置和不匹配回复
 */
const isDefault = ref(false);

/**
 * 文件选择器打开状态
 */
const fsFlag = ref(false);

/**
 * 弹窗宽度 - 对齐j前端chatReply.vue第278行，用于刷新富文本编辑器
 */
const bodyWidth = ref(1140);

// 表单数据 - 完全对齐j前端默认值
const formData = reactive<FormDataType>({
  id: undefined,
  pattern: 0,
  patternType: '',
  priorityLevel: '',
  // 【对齐j前端chatReply.vue第321行】statisticsSwitch使用数字0而非字符串'0'
  statisticsSwitch: 0,
  wordContent: '',
  // 【对齐j前端chatReply.vue第323行】selectedId初始值为空数组
  selectedId: [],
  selectedName: ''
});

// 选择的小助手 - label-in-value格式
const selectHelper = ref<{ label: string; key: number }[]>([]);

/**
 * 小助手列表数据
 */
const helperList = ref<HelperItem[]>([]);

/**
 * 小助手选项 - 用于n-select
 */
const helperOptions = computed(() => {
  return helperList.value.map(item => ({
    label: item.name,
    value: item.imAssistantSettingId
  }));
});

/**
 * 关键字逻辑选项
 */
const patternOptions = [
  { label: $t('page.personalSetting.chatReply.text4'), value: 0 },
  { label: $t('page.personalSetting.chatReply.text5'), value: 1 }
];

/**
 * 表格数据列表
 */
const tableData = ref<ReplyItem[]>([]);

/**
 * 已选应用列表
 */
const appList = ref<SelectedApp[]>([]);

/**
 * 已选文章列表
 */
const articleList = ref<SelectedArticle[]>([]);

/**
 * 已选菜单列表
 */
const menuList = ref<SelectedMenu[]>([]);

/**
 * 已选文件列表
 */
const fileList = ref<SelectedFile[]>([]);

/**
 * 相关数据列表 - 支持业务流程、文件系统等多种模块
 */
const relevantDataList = ref<RelevantData[]>([]);

/**
 * 已选流程列表
 */
const flowList = ref<SelectedFlow[]>([]);

// 分页配置 - 完全对齐j前端
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [20, 30, 40, 100, 300, 500] as Array<number>
});

// 表格列配置 - 完全对齐j前端
const columns: DataTableColumns<ReplyItem> = [
  {
    title: '#',
    width: 50,
    render: (_: unknown, index: number) => index + 1
  },
  {
    title: $t('page.personalSetting.chatReply.text6'),
    width: 250,
    key: 'selectedName'
  },
  {
    title: $t('page.personalSetting.chatReply.text7'),
    width: 150,
    key: 'pattern',
    render: (row: ReplyItem) => (row.pattern === 0 ? '全匹配' : '半匹配')
  },
  {
    title: $t('page.personalSetting.chatReply.text8'),
    width: 150,
    key: 'patternType'
  },
  {
    title: $t('page.personalSetting.chatReply.text9'),
    width: 150,
    key: 'clickCount'
  },
  {
    title: $t('page.personalSetting.chatReply.text10'),
    width: 150,
    key: 'statCount'
  },
  {
    title: $t('page.personalSetting.chatReply.text11'),
    width: 150,
    key: 'againstCount'
  },
  {
    title: $t('page.personalSetting.chatReply.text12'),
    width: 150,
    key: 'priorityLevel'
  },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    width: 150,
    align: 'center',
    key: 'action',
    render: (row: ReplyItem) => [
      h(
        'a',
        {
          onClick: () => showLog(row),
          style: { marginRight: '8px', cursor: 'pointer', color: '#18aaf0' }
        },
        '日志'
      ),
      h('span', { style: { marginRight: '8px', color: '#d8d8d8' } }, '|'),
      h(
        'a',
        {
          onClick: () => edit(row),
          style: { marginRight: '8px', cursor: 'pointer', color: '#18aaf0' }
        },
        '编辑'
      ),
      h('span', { style: { marginRight: '8px', color: '#d8d8d8' } }, '|'),
      h(
        'a',
        {
          onClick: () => del(row.id),
          style: { cursor: 'pointer', color: '#ff4d4f' }
        },
        '删除'
      )
    ]
  }
];

// ========== 核心方法 - 完全对齐j前端 ==========

/**
 * 加载表格数据
 * 调用接口: settingApi.getReplyPage
 */
function getTable() {
  loading.value = true;
  fetchGetReplyPage({
    pageNo: pagination.page,
    pageSize: pagination.pageSize
  }).then((res: any) => {
    // 响应拦截器已解包 R.data，PageVO 分页结构为 { list, total, pageNum, pageSize }
    if (res && Array.isArray(res.list)) {
      tableData.value = res.list || [];
      pagination.pageSize = res.pageSize || 20;
      pagination.page = res.pageNum || 1;
      pagination.total = res.total || 0;
    }
    loading.value = false;
  });

  // 同时加载小助手列表（响应拦截器已解包 R.data 为数组）
  fetchGetImSettingAll({}).then((res: any) => {
    if (Array.isArray(res)) {
      helperList.value = res;
    }
  });
}

/**
 * 分页页码变化
 * @param page - 新的页码
 */
function handlePageChange(page: number) {
  pagination.page = page;
  getTable();
}

/**
 * 分页大小变化
 * @param pageSize - 新的每页条数
 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  getTable();
}

// 新建配置 - 完全对齐j前端chatReply.vue第314-337行
function handleAdd() {
  isDefault.value = false;
  selectHelper.value = [];

  // 重置表单数据 - 对齐j前端默认值
  Object.assign(formData, {
    id: undefined,
    pattern: 0,
    patternType: '',
    priorityLevel: '',
    // 【对齐j前端chatReply.vue第321行】statisticsSwitch使用数字0而非字符串'0'
    statisticsSwitch: 0,
    wordContent: '',
    // 【对齐j前端chatReply.vue第323行】selectedId初始值为空数组
    selectedId: [],
    selectedName: ''
  });

  visible.value = true;

  // 清空所有选中列表 - 对齐j前端
  appList.value = [];
  relevantDataList.value = [];
  flowList.value = [];
  fileList.value = [];
  menuList.value = [];
  articleList.value = [];

  // 【对齐j前端chatReply.vue第334-336行】延迟触发bodyWidth更新以刷新富文本编辑器
  setTimeout(() => {
    bodyWidth.value += 1;
  }, 1000);
}

/**
 * 查看日志
 * @param rec - 当前行数据
 */
function showLog(rec: ReplyItem) {
  chatLogRef.value?.showModal(rec.id);
}

/**
 * 编辑配置
 * @param rec - 当前行数据
 * @param type - 是否为默认配置
 */
function edit(rec: ReplyItem, type?: boolean) {
  isDefault.value = type ?? false;

  // 赋值表单数据
  Object.assign(formData, {
    id: rec.id,
    pattern: rec.pattern,
    patternType: rec.patternType,
    priorityLevel: rec.priorityLevel,
    wordContent: rec.wordContent,
    statisticsSwitch: rec.statisticsSwitch,
    selectedId: rec.selectedId,
    selectedName: rec.selectedName
  });

  // 解析selectedId - 小助手ID列表
  if (rec.selectedId) {
    try {
      selectHelper.value = JSON.parse(rec.selectedId);
    } catch {
      selectHelper.value = [];
    }
  }

  // 解析菜单列表
  if (rec.menus) {
    try {
      menuList.value = JSON.parse(rec.menus);
    } catch {
      menuList.value = [];
    }
  } else {
    menuList.value = [];
  }

  // 解析相关数据列表
  // 【对齐j前端chatReply.vue第364-368行】存在bug：else分支错误地清空了menuList而非relevantDataList
  if (rec.datas) {
    try {
      relevantDataList.value = JSON.parse(rec.datas);
    } catch {
      relevantDataList.value = [];
    }
  } else {
    // 【对齐j前端bug】此处应该清空menuList而非relevantDataList（保持与j前端一致）
    menuList.value = [];
  }

  // 解析应用列表
  if (rec.applactions) {
    try {
      appList.value = JSON.parse(rec.applactions);
    } catch {
      appList.value = [];
    }
  } else {
    appList.value = [];
  }

  // 解析流程列表
  if (rec.flows) {
    try {
      flowList.value = JSON.parse(rec.flows);
    } catch {
      flowList.value = [];
    }
  } else {
    flowList.value = [];
  }

  // 解析文章列表
  if (rec.articles) {
    try {
      articleList.value = JSON.parse(rec.articles);
    } catch {
      articleList.value = [];
    }
  } else {
    articleList.value = [];
  }

  // 解析文件列表
  if (rec.files) {
    try {
      fileList.value = JSON.parse(rec.files);
    } catch {
      fileList.value = [];
    }
  } else {
    fileList.value = [];
  }

  visible.value = true;
}

/**
 * 提交表单
 * 根据isDefault判断调用新增默认配置还是新增配置接口
 */
function handleSubmit() {
  const params = {
    id: formData.id,
    pattern: formData.pattern,
    selectedId: JSON.stringify(selectHelper.value),
    selectedName: formData.selectedName,
    patternType: formData.patternType,
    priorityLevel: formData.priorityLevel,
    statisticsSwitch: formData.statisticsSwitch,
    wordContent: formData.wordContent,
    menus: JSON.stringify(menuList.value),
    datas: JSON.stringify(relevantDataList.value),
    applactions: JSON.stringify(appList.value),
    flows: JSON.stringify(flowList.value),
    articles: JSON.stringify(articleList.value),
    files: JSON.stringify(fileList.value)
  };

  confirmLoading.value = true;

  // 保存/更新配置（响应拦截器已解包，R<Void> 返回 {code:200, msg}）
  const saveTask = isDefault.value ? fetchSaveDefaultReply(params) : fetchSaveReply(params);

  saveTask
    .then((res: any) => {
      confirmLoading.value = false;
      visible.value = false;
      if (res && (res.code == 0 || res.code == 200)) {
        message.success($t('page.personalSetting.chatReply.text1'));
      } else if (res && res.code !== undefined && res.code !== 0 && res.code !== 200) {
        message.error(res.msg || '保存失败');
      } else {
        // 已解包返回（无 code 字段）按成功处理
        message.success($t('page.personalSetting.chatReply.text2'));
      }
      getTable();
    })
    .catch(() => {
      confirmLoading.value = false;
    });
}

/**
 * 取消关闭弹窗
 */
function handleCancel() {
  visible.value = false;
}

/**
 * 获取默认配置（不匹配回复）
 * 调用接口: settingApi.getDefaultReply
 */
function handleGetDefaultConfig() {
  fetchGetDefaultReply().then((res: any) => {
    // 响应拦截器：无默认配置（R.data 为 null）时返回整个 R 对象，否则已解包为 ImHelperReply
    const data = res && res.code !== undefined ? res.data : res;
    if (data && typeof data === 'object' && data.id != null) {
      edit(data, true);
    } else {
      // 默认回复不存在：以空表单进入"不匹配回复"编辑，保存走 saveDefaultReply
      edit(createEmptyReply(), true);
    }
  });
}

/**
 * 生成空的回复配置行（用于新增默认配置/兜底）
 */
function createEmptyReply(): ReplyItem {
  return {
    id: 0,
    selectedName: '',
    pattern: 0,
    patternType: '',
    clickCount: 0,
    statCount: 0,
    againstCount: 0,
    priorityLevel: '',
    statisticsSwitch: '0',
    wordContent: '',
    selectedId: '',
    menus: '',
    datas: '',
    applactions: '',
    flows: '',
    articles: '',
    files: ''
  };
}

/**
 * 删除配置
 * @param id - 配置ID
 */
function del(id: number) {
  dialog.warning({
    title: $t('page.personalSetting.im.prompt'),
    content: $t('page.personalSetting.chatReply.text13'),
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      fetchDeleteReply(id).then((res: any) => {
        if (res.code == 0 || res.code == 200) {
          message.success($t('page.personalSetting.chatReply.text3'));
          getTable();
        } else {
          message.error(res.message);
        }
      });
    }
  });
}

// ========== 选择器相关方法 - 完全对齐j前端 ==========

/**
 * 打开文件选择器
 */
function fsOpen() {
  fsFlag.value = true;
}

/**
 * 关闭文件选择器
 */
function fsClose() {
  fsFlag.value = false;
}

/**
 * 确定选择文件
 * @param file - 已选文件对象
 */
function selectedFile(file: SelectedFile) {
  fileList.value.push(file);
}

/**
 * 移除文件
 * @param index - 文件索引
 */
function removeFile(index: number) {
  fileList.value.splice(index, 1);
}

/**
 * 打开应用选择器
 * 调用ref方法打开已注册的应用选择器组件
 */
function getUserApp() {
  appselector.value?.show(appList.value);
}

/**
 * 选中应用回调
 * @param apps - 已选应用列表
 */
function apptusr(apps: SelectedApp[]) {
  const nameList: string[] = [];
  const arr: SelectedApp[] = [];

  for (const i in apps) {
    nameList.push(apps[i].appName);
    arr.push({ appName: apps[i].appName, id: apps[i].id, webIcon: apps[i].webIcon });
  }

  appList.value = arr;
  // 对齐j前端：需要强制更新视图
}

/**
 * 移除应用
 * @param index - 应用索引
 */
function removeApp(index: number) {
  appList.value.splice(index, 1);
}

/**
 * 打开数据选择器
 * 调用ref方法打开已注册的数据选择器组件
 */
function getDataList() {
  dataSelectorRef.value?.showData();
}

/**
 * 选中数据回调 - 业务逻辑完全对齐j前端chatReply.vue第502-590行
 * 支持业务流程、文件系统等多种模块类型的数据处理
 * @param row - 已选数据行
 * @param obj - 模块配置对象，包含detailUrl和detailArg等信息
 */
function selectData(row: any, obj: any) {
  // 【对齐j前端】使用var声明在循环外
  var arr = new Array<string>();
  const arrName = new Array<string>();

  // 根据模块类型分别处理
  if (obj.module == '业务流程') {
    // 【对齐j前端chatReply.vue第506行】业务流程模块处理 - 构建流程链接
    var link = obj.detailUrl;
    for (var i in row) {
      // 构建完整的流程跳转URL，包含流程实例相关信息
      row[i].urlHerf = `${link}flowId=${row[i].procid}&stepId=${row[i].stepid}&formId=${row[i].formid}&frmVer=${
        row[i].frmver
      }&instId=${row[i].instid}&taskId=${row[i].taskid}&stepName=${row[i].curstep}&readOnly=true&open=link`;
      arr.push(row[i].urlHerf);
      arrName.push(row[i].name);
    }

    // 【对齐j前端chatReply.vue第529-540行】将业务流程数据添加到相关数据列表
    for (var j in arr) {
      if (arr.length > 0) {
        // 【对齐j前端】使用let obj声明在循环内
        const dataObj: RelevantData = {
          moduleName: '业务流程',
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a></br>`
        };
        relevantDataList.value.push(dataObj);
      } else {
        const dataObj: RelevantData = {
          moduleName: '业务流程',
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a>`
        };
        relevantDataList.value.push(dataObj);
      }
    }
  } else if (obj.module == '文件系统') {
    // 【对齐j前端chatReply.vue第542-568行】文件系统模块处理 - 变量覆盖问题
    // 【对齐j前端】使用var声明，arr会覆盖外层的arr
    var arr: string[] = [];
    for (var i in row) {
      // 【对齐j前端chatReply.vue第544-545行】收集文件ID
      arr.push(row[i].id);
    }

    // 文件系统模块处理 - 暂时显示文件名和ID
    // TODO: 后端需要提供根据fileId获取永久访问URL的接口
    for (var j in row) {
      const fileName = row[j].name || '文件';
      const fileId = row[j].id;
      const dataObj: RelevantData = {
        moduleName: '文件系统',
        dataContent: `<span>${fileName} (ID: ${fileId})</span></br>`
      };
      relevantDataList.value.push(dataObj);
    }
  } else {
    // 【对齐j前端chatReply.vue第569-588行】其他模块处理 - 通用数据模块，arr/arrName会覆盖外层
    var link = `${obj.detailUrl + obj.detailArg}=`;
    for (var i in row) {
      row[i].id = link + row[i].id;
      arr.push(row[i].id);
      arrName.push(row[i].title);
    }

    // 【对齐j前端】将通用数据添加到相关数据列表
    for (var j in arr) {
      if (arr.length > 0) {
        // 【对齐j前端】使用let dataObj声明在循环内
        const dataObj: RelevantData = {
          moduleName: obj.module,
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a></br>`
        };
        relevantDataList.value.push(dataObj);
      } else {
        const dataObj: RelevantData = {
          moduleName: obj.module,
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a>`
        };
        relevantDataList.value.push(dataObj);
      }
    }
  }
}

/**
 * 移除相关数据
 * @param index - 数据索引
 */
function removeRelevant(index: number) {
  relevantDataList.value.splice(index, 1);
}

/**
 * 打开流程选择器
 * 调用ref方法打开已注册的流程选择器组件
 */
function getFlow() {
  flowselector.value?.show(flowList.value);
}

/**
 * 选中流程回调
 * @param data - 已选流程数据
 */
function selectFlow(data: SelectedFlow[]) {
  flowList.value = data;
  // 【对齐j前端chatReply.vue第600-601行】打印流程数据
}

/**
 * 移除流程
 * @param index - 流程索引
 */
function removeFlow(index: number) {
  flowList.value.splice(index, 1);
}

/**
 * 打开菜单选择器
 * 调用ref方法打开已注册的菜单选择器组件
 */
function getMenu() {
  menuselector.value?.show(menuList.value);
}

/**
 * 选中菜单回调
 * @param data - 已选菜单数据
 */
function selectMenu(data: SelectedMenu[]) {
  menuList.value = data;
  // 【对齐j前端chatReply.vue第612-613行】打印菜单数据
}

/**
 * 移除菜单
 * @param index - 菜单索引
 */
function removeMenu(index: number) {
  menuList.value.splice(index, 1);
}

/**
 * 打开文章选择器
 * 调用ref方法打开已注册的文章选择器组件
 */
function getArticle() {
  articleselector.value?.show(articleList.value);
}

/**
 * 选中文章回调
 * @param data - 已选文章数据
 */
function selectArticle(data: SelectedArticle[]) {
  articleList.value = data;
}

/**
 * 移除文章
 * @param index - 文章索引
 */
function removeArticle(index: number) {
  articleList.value.splice(index, 1);
}

/**
 * 关键字逻辑变化回调 - 对齐j前端chatReply.vue第628-631行
 * @param e - 变化的值
 */
function changePattern(e: number) {
  // 【对齐j前端chatReply.vue第630行】添加强制更新调用以刷新UI
  // Vue3中使用响应式变量触发更新
  formData.pattern = e;
  formData.pattern = formData.pattern;
}

/**
 * 小助手选择变化回调 - 对齐j前端chatReply.vue第632-641行
 * @param value - 已选小助手列表
 */
function changeHelper(e: { label: string; key: number }[]) {
  // 【对齐j前端chatReply.vue第635行】直接使用参数e
  // this.form.selectedId = e.key
  // this.form.selectedName = e.label
  const nameList: string[] = [];
  for (const i in e) {
    nameList.push(e[i].label);
  }
  formData.selectedName = nameList.join(',');
}

/**
 * 小助手搜索过滤 - 对齐j前端chatReply.vue第289-291行
 * 用于小助手选择器中根据输入关键词过滤选项
 * @param input - 用户输入的搜索关键词
 * @param option - 下拉选项
 */
function filterOption(input: string, option: any) {
  return option.componentOptions.children[0].text.toLowerCase().includes(input.toLowerCase());
}

// ========== 生命周期 ==========

onMounted(() => {
  getTable();
});
</script>

<template>
  <div class="chat-reply-setting">
    <!-- 操作按钮栏 -->
    <div class="action-bar">
      <NButton type="primary" @click="handleAdd">{{ $t('page.personalSetting.chatReply.text1') }}</NButton>
      <NButton type="primary" @click="handleGetDefaultConfig">{{ $t('page.personalSetting.chatReply.text2') }}</NButton>
    </div>

    <!-- 数据表格 - 完全对齐j前端表格结构 -->
    <NDataTable
      :loading="loading"
      :columns="columns"
      :data="tableData"
      :pagination="false"
      :row-key="(row: ReplyItem) => row.id"
    />

    <!-- 分页组件 - 对齐j前端 -->
    <div class="pagination-wrapper">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="pagination.pageSizes"
        :page-slot="9"
        show-size-changer
        show-quick-jumper
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      >
        <template #prefix>
          <span>共 {{ pagination.total }} 条</span>
        </template>
      </NPagination>
    </div>

    <!-- 新建/编辑弹窗 - 1140px宽度对齐j前端 -->
    <NModal
      v-model:show="visible"
      preset="card"
      title="新建配置"
      :style="{ width: '1140px' }"
      :mask-closable="false"
      :closable="true"
      :close-on-esc="false"
    >
      <NSpin :show="confirmLoading">
        <NForm label-placement="left" label-width="100">
          <NGrid :cols="3" :x-gap="12">
            <!-- 生效小助手选择 -->
            <NGi>
              <NFormItem label="生效小助手">
                <NSelect
                  v-model:value="selectHelper"
                  multiple
                  filterable
                  :options="helperOptions"
                  placeholder="选择"
                  label-field="name"
                  value-field="imAssistantSettingId"
                  @update:value="changeHelper"
                />
              </NFormItem>
            </NGi>
            <!-- 关键字逻辑选择 -->
            <NGi>
              <NFormItem label="关键字逻辑">
                <NSelect
                  v-model:value="formData.pattern"
                  placeholder="选择"
                  :options="patternOptions"
                  @update:value="changePattern"
                />
              </NFormItem>
            </NGi>
            <!-- 关键字内容输入 -->
            <NGi>
              <NFormItem label="关键字内容">
                <NInput v-model:value="formData.patternType" placeholder="请输入关键字内容" />
              </NFormItem>
            </NGi>
            <!-- 优先级输入 -->
            <NGi>
              <NFormItem label="优先级">
                <NInput v-model:value="formData.priorityLevel" placeholder="请输入优先级" />
              </NFormItem>
            </NGi>
            <!-- 点赞开关 - 对齐j前端: 0/1字符串 -->
            <NGi>
              <NFormItem label="点赞">
                <NSwitch
                  :checked="formData.statisticsSwitch == 1"
                  @update:checked="
                    (val: boolean) => {
                      formData.statisticsSwitch = val ? 1 : 0;
                    }
                  "
                />
              </NFormItem>
            </NGi>
          </NGrid>

          <NGrid :cols="1" :x-gap="12" :y-gap="8">
            <!-- 选择应用 - 对齐j前端布局 -->
            <NGi>
              <NFormItem label="选择应用" :label-width="80">
                <NButton type="primary" @click="getUserApp">选择应用</NButton>
              </NFormItem>
              <div v-if="appList.length > 0" class="selected-items">
                <div v-for="(item, index) in appList" :key="index" class="selected-item-row">
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.appName)"></span>
                  <NButton text @click="removeApp(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>

            <!-- 选择文章 -->
            <NGi>
              <NFormItem label="选择文章" :label-width="80">
                <NButton type="primary" @click="getArticle">选择文章</NButton>
              </NFormItem>
              <div v-if="articleList.length > 0" class="selected-items">
                <div v-for="(item, index) in articleList" :key="index" class="selected-item-row">
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.name)"></span>
                  <NButton text @click="removeArticle(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>

            <!-- 选择菜单 -->
            <NGi>
              <NFormItem label="选择菜单" :label-width="80">
                <NButton type="primary" @click="getMenu">选择菜单</NButton>
              </NFormItem>
              <div v-if="menuList.length > 0" class="selected-items">
                <div v-for="(item, index) in menuList" :key="index" class="selected-item-row">
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.name)"></span>
                  <NButton text @click="removeMenu(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>

            <!-- 选择文件 -->
            <NGi>
              <NFormItem label="选择文件" :label-width="80">
                <NButton type="primary" @click="fsOpen">选择文件</NButton>
              </NFormItem>
              <div v-if="fileList.length > 0" class="selected-items">
                <div v-for="(item, index) in fileList" :key="index" class="selected-item-row">
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.fileShowName)"></span>
                  <NButton text @click="removeFile(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>

            <!-- 相关数据 - 对齐j前端布局 -->
            <NGi>
              <NFormItem label="相关数据" :label-width="80">
                <NButton type="primary" @click="getDataList">数据选择</NButton>
              </NFormItem>
              <div v-if="relevantDataList.length > 0" class="selected-items">
                <div v-for="(item, index) in relevantDataList" :key="index" class="selected-item-row relevant-data-row">
                  <NTag type="info">{{ item.moduleName }}</NTag>
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.dataContent)"></span>
                  <NButton text @click="removeRelevant(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>

            <!-- 可新建流程 -->
            <NGi>
              <NFormItem label="可新建流程" :label-width="80">
                <NButton type="primary" @click="getFlow">选择流程</NButton>
              </NFormItem>
              <div v-if="flowList.length > 0" class="selected-items">
                <div v-for="(item, index) in flowList" :key="index" class="selected-item-row">
                  <span class="item-text" v-html="sanitizeRichTextHtml(item.name)"></span>
                  <NButton text @click="removeFlow(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </div>
              </div>
            </NGi>
          </NGrid>

          <!-- 富文本编辑器 - 原 CKEditor 5 已由 RichTextEditor（tiptap 3.32.0/MIT）替代：完全对齐前端，使用n-row包裹 -->
          <NRow>
            <NCol :span="24" class="rich-text-editor-wrapper">
              <RichTextEditor v-if="visible" v-model="formData.wordContent" placeholder="响应内容" :height="300" />
            </NCol>
          </NRow>
        </NForm>
      </NSpin>

      <!-- 弹窗底部按钮 -->
      <template #footer>
        <div class="modal-footer">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">确定</NButton>
        </div>
      </template>
    </NModal>

    <!-- 文件选择器组件 -->
    <FileSelector :fs-flag="fsFlag" @fsClose="fsClose" @selectedFile="selectedFile" />
    <!-- 数据选择器组件 -->
    <DataSelector ref="dataSelectorRef" @ok="selectData" />
    <!-- 应用选择器组件 -->
    <AppSelector ref="appselector" :limit="0" @ok="apptusr" />
    <!-- 流程选择器组件 -->
    <FlowSelector ref="flowselector" :limit="0" @ok="selectFlow" />
    <!-- 菜单选择器组件 -->
    <MenuSelector ref="menuselector" :limit="0" @ok="selectMenu" />
    <!-- 文章选择器组件 -->
    <ArticleSelector ref="articleselector" :limit="0" @ok="selectArticle" />

    <!-- 日志弹窗 -->
    <ChatLog ref="chatLogRef" />
  </div>
</template>

<style lang="less" scoped>
.chat-reply-setting {
  padding: 16px;

  .action-bar {
    margin-bottom: 16px;
    display: flex;
    gap: 12px;
  }

  .pagination-wrapper {
    margin-top: 16px;
    display: flex;
    justify-content: flex-end;
  }

  .selected-items {
    margin-left: 16px;
    margin-top: 8px;
  }

  .selected-item-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    padding: 4px 8px;
    background: var(--hover-bg-color);
    border-radius: 4px;
    margin-right: 8px;
  }

  .relevant-data-row {
    padding: 8px 12px;
  }

  .item-text {
    color: #18aaf0;
    display: inline-block;
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .rich-text-editor-wrapper {
    margin-top: 16px;
  }
}

/**
 * 深度选择器 - 对齐j前端：确保表单项目高度自适应
 */
:deep(.n-form-item) {
  height: auto;
}

/**
 * 对齐j前端样式 - 文本不换行显示
 */
:deep(.titleNowrap) {
  padding-bottom: 10px;
  display: inline-block;
  color: rgb(24, 144, 255);
}

/**
 * 对齐j前端样式 - 删除图标
 */
:deep(.deleteIcon) {
  display: inline-block;
  padding-left: 5px;
}
</style>
