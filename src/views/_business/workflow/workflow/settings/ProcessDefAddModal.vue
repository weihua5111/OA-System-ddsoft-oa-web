<script setup lang="ts">
/**
 * ProcessDefAddModal - 新建/编辑流程定义弹窗
 *
 * 功能：
 * 1. 新建和编辑两种模式
 * 2. 业务名称、业务分类、管理部门、业务简介
 * 3. 市场配置（上架市场、小编推荐等复选框）
 * 4. 定价配置（定价、定价时间、试用天数、外部使用）
 * 5. 分类标签（市场分类、行业、标签下拉）
 * 6. 图片上传（封面图、预览图、图标）
 * 7. 富文本编辑器（业务描述）
 *
 * 使用方式：
 * ```vue
 * <ProcessDefAddModal
 *   v-model:visible="showModal"
 *   mode="create"
 *   :data="editData"
 *   @success="handleSuccess"
 * />
 * ```
 */
import { defineOptions } from 'vue';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { SelectOption, TreeSelectOption, UploadFileInfo } from 'naive-ui';
import type { CommonType } from 'untyping';
import {
  type FlowProcate,
  type ModelBusinessFormPayload,
  fetchDeployModel,
  fetchProcates,
  fetchSaveModel,
  fetchUpdateModel,
  // 2026-11-02 全量审计：新建/编辑业务成功后补记一条操作日志
  fetchRecordModelOpLog
} from '@/service/api/workflow';
import { fetchGetDeptTree } from '@/service/api/system';
// 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：统一鉴权
import { getAuthorization } from '@/service/request/shared';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  mode: 'create',
  data: null
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'ProcessDefAddModal' });

// ==================== Props & Emits ====================

interface Props {
  visible: boolean;
  mode: 'create' | 'edit';
  data?: FlowDefinitionData | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success', data?: any): void;
}

interface FlowDefinitionData {
  id?: string;
  name?: string;
  cateId?: string;
  cateName?: string;
  dept?: string;
  introduce?: string;
  description?: string;
  cover?: string;
  preview?: string;
  createImage?: string;
  pricing?: number;
  pricingTime?: string;
  canTry?: number;
  externalUse?: number;
  marketGroup?: string;
  industry?: string;
  type?: string;
  shelvesMarket?: string;
  recommend?: string;
  boutique?: string;
  selected?: string;
  useMost?: string;
  justIn?: string;
  formVersion?: number;
  [key: string]: any;
}

// ==================== 常量 ====================

/** 图片基础路径（与 axios baseURL 一致，从环境变量读取） */
const imageBaseUrl = import.meta.env.VITE_APP_BASE_API || '/dev-api';

/** 定价时间选项 */
const pricingTimeOptions = [
  { label: '永久', value: '0' },
  { label: '每年', value: '1' }
];

/**
 * 市场分类 / 行业 / 标签的候选项。
 *
 * 20261015-暂用静态默认值：原实现走字典接口 /admin/api/dict/getSubclassListValue
 * （dictType = flow_market_classification / flow_application_industry / flow_types），
 * 但 sys_dict_data 表里这三组字典一条数据都没有，接口恒返回空数组，
 * 导致三个下拉框永远空白、fe_wf_model 的 market_group / industry / type 三列恒为 NULL。
 * 在业务方给出正式的选项维护接口之前，先用下面这组静态默认值保证功能可用。
 *
 * 后续替换方式（只改这一处，其余代码无需改动）：
 *   把下面三个常量换成「加载选项」的异步方法，在弹窗打开的 watch 里 await，
 *   赋值给 marketClassOptions / industryOptions / tagOptions 三个 ref 即可，
 *   结构与原先 loadSelectOptions() 调字典接口的写法完全一致。
 *
 * 注意：value 直接落库到 market_group / industry / type 三列，
 * 一旦有业务数据写入，后续换接口时必须保持既有 value 不变，
 * 否则已保存的数据在编辑框里会匹配不到对应选项而显示为空。
 * 所以这里 value 与 label 取相同中文文本，不使用易变的枚举序号。
 */
const DEFAULT_MARKET_CLASS_OPTIONS: SelectOption[] = [
  '行政管理',
  '人事管理',
  '财务管理',
  '生产管理',
  '采购管理',
  '销售管理',
  '客户管理',
  '办公协同'
].map(label => ({ label, value: label }));

const DEFAULT_INDUSTRY_OPTIONS: SelectOption[] = [
  '政府机构',
  '互联网科技',
  '制造业',
  '批发零售',
  '金融保险',
  '医疗健康',
  '教育培训',
  '建筑地产',
  '物流运输',
  '餐饮服务'
].map(label => ({ label, value: label }));

const DEFAULT_TAG_OPTIONS: SelectOption[] = [
  '常用流程',
  '审批类',
  '报表类',
  '数据采集类',
  '通知公告类',
  '紧急流程',
  '跨部门流程'
].map(label => ({ label, value: label }));

// ==================== 状态 ====================

const message = useMessage();
const submitting = ref(false);
const formRef = ref<any>();

/** 表单数据 */
const formData = reactive<FlowDefinitionData>({
  id: '',
  name: '',
  cateId: undefined,
  dept: '',
  introduce: '',
  description: '',
  cover: '',
  preview: '',
  createImage: '',
  pricing: undefined,
  pricingTime: '0',
  canTry: undefined,
  externalUse: 0,
  marketGroup: undefined,
  industry: undefined,
  type: undefined,
  shelvesMarket: '0',
  recommend: '0',
  boutique: '0',
  selected: '0',
  useMost: '0',
  justIn: '0'
});

/** 市场配置复选框 */
const marketConfig = reactive({
  shelvesMarket: false,
  recommend: false,
  boutique: false,
  selected: false,
  useMost: false,
  justIn: false
});

/** 分类树数据 */
const categoryTreeData = ref<TreeSelectOption[]>([]);

/** 分类树加载状态 */
const categoryLoading = ref(false);

/**
 * 市场分类选项。
 * 20261015：暂用静态默认值（见 DEFAULT_MARKET_CLASS_OPTIONS 注释），
 * 后续接正式选项接口时改为在弹窗打开时加载并整体替换本 ref 的值。
 */
const marketClassOptions = ref<SelectOption[]>(DEFAULT_MARKET_CLASS_OPTIONS);

/** 行业选项（同上，暂用静态默认值） */
const industryOptions = ref<SelectOption[]>(DEFAULT_INDUSTRY_OPTIONS);

/** 标签选项（同上，暂用静态默认值） */
const tagOptions = ref<SelectOption[]>(DEFAULT_TAG_OPTIONS);

/** 封面图上传列表 */
const coverFileList = ref<UploadFileInfo[]>([]);

/** 图标上传列表 */
const iconFileList = ref<UploadFileInfo[]>([]);

/** 预览图上传列表 */
const previewFileList = ref<UploadFileInfo[]>([]);

/** 封面图预览URL */
const coverPreviewUrl = ref('');

/** 图标预览URL */
const iconPreviewUrl = ref('');

/** 预览图URL列表（OSS直链/预签名URL，用于立即预览显示） */
const previewUrls = ref<string[]>(['', '', '']);

/** 20260729-改造：统一接口后，业务表存的是相对路径（workflow/2026-07/xxx.png），不再是 ossId */
const previewRelPaths = ref<string[]>(['', '', '']);

/** 部门树选项 */
const deptOptions = ref<CommonType.Record<string, any>[]>([]);

/** 已选部门列表 */
const selectedDepts = ref<string[]>([]);

/** 图片预览弹窗 */
const previewVisible = ref(false);
const previewImage = ref('');

/** 表单验证规则 */
const rules = {
  name: { required: true, message: '请输入业务名称', trigger: ['blur', 'input'] }
};

// ==================== 计算属性 ====================

/** 弹窗标题 */
const modalTitle = computed(() => {
  return props.mode === 'create' ? '新建业务' : '编辑业务';
});

/** 是否为编辑模式 */
const isEdit = computed(() => props.mode === 'edit');

// ==================== Watch ====================

/**
 * 递归查找分类
 */
function findCategoryById(options: any[], id: number | string): any | null {
  for (const opt of options) {
    if (opt.id === id) return opt;
    if (opt.children) {
      const found = findCategoryById(opt.children, id);
      if (found) return found;
    }
  }
  return null;
}

// ==================== 方法 ====================

/**
 * 加载分类树
 */
async function loadCategoryTree() {
  categoryLoading.value = true;
  try {
    // 20260801-保留使用 /workflow/procate/tree（fe_wf_category 流程分类树），
    // 用户明确指示"流程分类现在不动。继续使用 /workflow/workflow/category 的数据"。
    const { error, data } = await fetchProcates();
    if (error) return;

    if (data) {
      categoryTreeData.value = convertToTreeSelect(data);
    }
  } catch {
    message.error('加载分类失败');
  } finally {
    categoryLoading.value = false;
  }
}

/**
 * 转换分类数据为树形选择器格式
 * 统一使用字符串 ID，与后端返回保持一致
 */
function convertToTreeSelect(data: FlowProcate[]): TreeSelectOption[] {
  return data
    .filter(item => item.name && item.name.trim() !== '')
    .map(item => ({
      id: String(item.id),
      label: item.name,
      children: item.children ? convertToTreeSelect(item.children) : undefined
    }));
}

/**
 * 加载部门树
 * 统一将部门 ID 转为字符串，与 selectedDepts 保持一致
 */
async function loadDeptTree() {
  try {
    const { error, data } = await fetchGetDeptTree();
    if (error) return;

    if (data) {
      // 收集所有节点，检测同名部门
      const allNodes: any[] = [];
      const nameCount = new Map<string, number>();

      function collectNodes(items: any[]) {
        for (const item of items) {
          const name = item.label || item.name || item.deptName || '未知';
          allNodes.push({ id: item.id, name });
          nameCount.set(name, (nameCount.get(name) || 0) + 1);
          if (item.children?.length) {
            collectNodes(item.children);
          }
        }
      }
      collectNodes(data);

      // 检测同名部门（不同ID）
      const duplicates = [...nameCount.entries()].filter(([_, count]) => count > 1);
      if (duplicates.length > 0) {
        console.warn('[部门树] 检测到同名部门（请确认是否为业务重复）:', duplicates.map(([name]) => name).join('、'));
      }

      // 统一将部门 ID 转为字符串
      deptOptions.value = convertDeptOptions(data);
    }
  } catch {
    console.error('加载部门失败');
  }
}

/**
 * 转换部门选项，确保 ID 为字符串，并去除重复
 */
function convertDeptOptions(data: any[], seenIds = new Set<string>()): any[] {
  return data.reduce((acc: any[], item) => {
    // 跳过已处理的节点，防止重复
    const itemId = String(item.id);
    if (seenIds.has(itemId)) {
      return acc;
    }
    seenIds.add(itemId);

    acc.push({
      ...item,
      id: itemId,
      deptId: item.deptId ? String(item.deptId) : itemId,
      label: item.label || item.deptName || item.name || '',
      children: item.children ? convertDeptOptions(item.children, seenIds) : undefined
    });
    return acc;
  }, []);
}

/**
 * 初始化表单数据
 */
function initFormData() {
  if (props.mode === 'edit' && props.data) {
    // 后端 FlowModelDTO 字段与前端 FlowModel 完全对齐，直接映射
    Object.assign(formData, {
      id: props.data.id || '',
      name: props.data.name || '',
      // categoryId: 统一使用字符串，与后端和分类树选项保持一致
      cateId: props.data.categoryId ? String(props.data.categoryId) : '',
      dept: props.data.dept || '',
      introduce: props.data.introduce || '',
      description: props.data.description || '',
      cover: props.data.cover || '',
      preview: props.data.preview || '',
      createImage: props.data.createImage || '',
      pricing: props.data.pricing ?? undefined,
      pricingTime: props.data.pricingTime || '0',
      canTry: props.data.canTry ?? undefined,
      externalUse: props.data.externalUse ?? 0,
      marketGroup: props.data.marketGroup || undefined,
      industry: props.data.industry || undefined,
      type: props.data.type || undefined
    });

    // 市场配置（后端 selectedMark → 前端 marketConfig.selected）
    Object.assign(marketConfig, {
      shelvesMarket: props.data.shelvesMarket === '1',
      recommend: props.data.recommend === '1',
      boutique: props.data.boutique === '1',
      selected: props.data.selectedMark === '1',
      useMost: props.data.useMost === '1',
      justIn: props.data.justIn === '1'
    });

    // 解析部门（去重）
    if (props.data.dept) {
      const deptList = props.data.dept.split(',').filter(Boolean);
      selectedDepts.value = [...new Set(deptList)];
    } else {
      selectedDepts.value = [];
    }

    // 解析封面图 —— 20260729-改造：业务表存相对路径而非 ossId
    if (props.data.cover) {
      // 20260729-修复预览：后端 enrichImageUrls 在无法解析 ossId 时会原样返回相对路径，
      // 需要把相对路径拼上 imageBaseUrl 才能正常显示（formatImageUrl 会判 http/相对路径两种情况）
      const previewUrl = formatImageUrl(props.data.cover);
      coverPreviewUrl.value = previewUrl;
      formData.cover = toRelPath(props.data.cover);
      coverFileList.value = [
        {
          id: 'cover',
          name: 'cover',
          status: 'finished',
          url: previewUrl
        }
      ] as UploadFileInfo[];
    } else {
      coverPreviewUrl.value = '';
      coverFileList.value = [];
    }

    // 解析图标
    if (props.data.createImage) {
      const previewUrl = formatImageUrl(props.data.createImage);
      iconPreviewUrl.value = previewUrl;
      formData.createImage = toRelPath(props.data.createImage);
      iconFileList.value = [
        {
          id: 'icon',
          name: 'icon',
          status: 'finished',
          url: previewUrl
        }
      ] as UploadFileInfo[];
    } else {
      iconPreviewUrl.value = '';
      iconFileList.value = [];
    }

    // 解析预览图
    if (props.data.preview) {
      // props.data.preview 已被 enrichImageUrls 处理，逗号分隔；每一项可能是预签名 URL 或相对路径
      const previewArr = (props.data.preview as string).split(',').filter(Boolean);
      previewUrls.value = ['', '', ''];
      previewRelPaths.value = ['', '', ''];
      previewFileList.value = [];

      previewArr.forEach((url: string, index: number) => {
        if (index < 3) {
          const resolved = formatImageUrl(url);
          previewUrls.value[index] = resolved;
          // 20260729-改造：兼容两种格式——统一接口产生的 url（如 /workflow/2026-07/xxx.png）直接当 relPath；
          // 老数据若已是完整 URL（如 ossId 直链），去掉前缀斜杠、协议头后作为 relPath。
          previewRelPaths.value[index] = toRelPath(url);
          previewFileList.value.push({
            id: `preview-${index}`,
            name: `preview-${index}`,
            status: 'finished',
            url: resolved
          } as UploadFileInfo);
        }
      });
    } else {
      previewUrls.value = ['', '', ''];
      previewRelPaths.value = ['', '', ''];
      previewFileList.value = [];
    }
  } else {
    // 新建模式
    formData.cover = '';
    formData.preview = '';
    formData.createImage = '';
    coverPreviewUrl.value = '';
    iconPreviewUrl.value = '';
    previewUrls.value = ['', '', ''];
    previewRelPaths.value = ['', '', ''];
    coverFileList.value = [];
    iconFileList.value = [];
    previewFileList.value = [];
    // 新建模式
    Object.assign(formData, {
      id: '',
      name: '',
      cateId: undefined,
      dept: '',
      introduce: '',
      description: '',
      cover: '',
      preview: '',
      createImage: '',
      pricing: undefined,
      pricingTime: '0',
      canTry: undefined,
      externalUse: 0,
      marketGroup: undefined,
      industry: undefined,
      type: undefined,
      shelvesMarket: '0',
      recommend: '0',
      boutique: '0',
      selected: '0',
      useMost: '0',
      justIn: '0'
    });

    Object.assign(marketConfig, {
      shelvesMarket: false,
      recommend: false,
      boutique: false,
      selected: false,
      useMost: false,
      justIn: false
    });

    selectedDepts.value = [];
    coverFileList.value = [];
    iconFileList.value = [];
    previewFileList.value = [];
    coverPreviewUrl.value = '';
    iconPreviewUrl.value = '';
    previewUrls.value = ['', '', ''];
  }
}

/**
 * 格式化图片URL
 */
function formatImageUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return imageBaseUrl + url;
}

/**
 * 从 OSS URL 中提取 ossId
 * 支持格式：
 *   - /resource/oss/download/{ossId}
 *   - /dev-api/resource/oss/download/{ossId}
 *   - ossId=xxx
 *   - 纯数字字符串
 */
function extractOssId(value: string): string {
  if (!value) return '';
  if (value.match(/^[0-9]+$/)) return value;
  const m = value.match(/\/resource\/oss\/download\/(\d+)/);
  if (m) return m[1];
  const m2 = value.match(/ossId=(\d+)/);
  if (m2) return m2[1];
  return value;
}

/**
 * 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：把各种形式的 url 归一化到相对路径（workflow/2026-07/xxx.png）
 * 兼容三种输入：
 *   1. 已经是 /workflow/xxx 或 workflow/xxx
 *   2. 完整 URL（含协议、域名）
 *   3. 老 OSS 直链（含下载路径）—— 取路径最后一段作为兜底
 */
function toRelPath(value: string): string {
  if (!value) return '';
  // 去掉协议 + 域名
  let v = value;
  const protoIdx = v.indexOf('://');
  if (protoIdx >= 0) {
    const slash = v.indexOf('/', protoIdx + 3);
    v = slash >= 0 ? v.substring(slash + 1) : '';
  }
  // 去掉前导斜杠
  if (v.startsWith('/')) v = v.substring(1);
  return v;
}

/**
 * 20260727-兼容性垫片：HMR 旧引用兜底。
 * 避免旧版本 Vite HMR 后浏览器残留的对 handlePreviewUploadFinish / handleCoverUploadFinish / handleIconUploadFinish 的引用
 * 因为这些函数在新版代码中已删除而抛 "Property ... was accessed during render but is not defined" 警告。
 * 新版通过 :custom-request 直接走 axios 上传，不再需要 on-finish 钩子；
 * 这里只保留占位（提示用户硬刷），不执行业务逻辑，避免重复处理。
 */
function handleCoverUploadFinish() {
  // noop：customRequest 模式不再需要此钩子，旧 HMR 残留引用触发时静默忽略。
  /* 提示：如反复看到此 noop 被调用，请 Ctrl+F5 硬刷新页面 */
}
function handleIconUploadFinish() {
  /* 提示：如反复看到此 noop 被调用，请 Ctrl+F5 硬刷新页面 */
}
function handlePreviewUploadFinish() {
  /* 提示：如反复看到此 noop 被调用，请 Ctrl+F5 硬刷新页面 */
}

/**
 * 通用 NUpload customRequest：用项目 axios 实例上传，绕开 naive-ui 默认 XHR 实现。
 *
 * 为什么不用默认 action 模式：
 *   1. naive-ui 默认 XHR 上传完成后，on-finish 钩子里的 event.target 在某些构建下可能为 null；
 *   2. file.response 在某些版本中不会被自动填充。
 * 这里改用项目自带的 request（axios 实例），完整拿到响应，强制设置 file.url，
 * 让 NUpload 内部能渲染预览，同时调用业务回调处理封面/图标/预览。
 */
/**
 * 20260729-改造：流程配置图（封面/图标/预览图）改用 doc/FILE_UPLOAD_GUIDE.md 统一接口
 * - URL: POST /flowengine/file/upload?module=workflow
 * - 入参: file + module
 * - 响应: R.ok({data:{url, relativePath, ...}})
 * - 不再依赖 ossId（统一接口不带 ossId 入库，落库由流程定义业务表自行管理）
 */
interface CustomRequestContext {
  /** 成功回调：返回 url（用来立即预览）和 relativePath（用来落库） */
  onSuccess: (params: { url: string; relativePath: string; filename: string }) => void;
  onError: () => void;
}

function buildCustomRequest(ctx: CustomRequestContext) {
  return (options: {
    file: { file?: File; name?: string };
    onProgress: (e: { percent: number }) => void;
    onFinish: () => void;
    onError: () => void;
  }) => {
    const { file, onProgress, onFinish, onError } = options;
    if (!file.file) {
      onError();
      return;
    }
    const formData = new FormData();
    formData.append('file', file.file);
    formData.append('module', 'workflow');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/flowengine/file/upload?module=workflow');
    // 强制带 Sa-Token Bearer Authorization
    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);

    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        onProgress({ percent: Math.round((e.loaded / e.total) * 100) });
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          if (data?.code === 200 || data?.code === 0 || data?.success) {
            const payload = data?.data || data;
            const url = payload?.url || payload?.relativePath || '';
            const relativePath = payload?.relativePath || payload?.url || '';
            const filename = payload?.filename || file.name;
            if (url) {
              (file as any).url = url;
              ctx.onSuccess({ url, relativePath, filename });
              onFinish();
            } else {
              ctx.onError();
              onError();
            }
          } else {
            console.error('[ProcessDefAddModal] 上传业务失败:', data);
            ctx.onError();
            onError();
          }
        } catch (e: any) {
          console.error('[ProcessDefAddModal] 解析响应失败:', e);
          ctx.onError();
          onError();
        }
      } else {
        console.error('[ProcessDefAddModal] HTTP', xhr.status, xhr.responseText);
        ctx.onError();
        onError();
      }
    };

    xhr.onerror = () => {
      console.error('[ProcessDefAddModal] 网络错误');
      ctx.onError();
      onError();
    };

    xhr.send(formData);
  };
}

/**
 * 20260729-改造：封面图标用统一接口（去掉 ossId 字段）
 * formData.cover 落相对路径，coverPreviewUrl 预览用完整 url
 */
const handleCoverCustomRequest = buildCustomRequest({
  onSuccess: ({ url, relativePath }) => {
    formData.cover = relativePath || url;
    coverPreviewUrl.value = url;
    message.success('封面上传成功');
  },
  onError: () => {
    coverFileList.value = [];
    coverPreviewUrl.value = '';
    formData.cover = '';
    message.error('封面上传失败，请重试');
  }
});

/**
 * 图标 customRequest
 */
const handleIconCustomRequest = buildCustomRequest({
  onSuccess: ({ url, relativePath }) => {
    formData.createImage = relativePath || url;
    iconPreviewUrl.value = url;
    message.success('图标上传成功');
  },
  onError: () => {
    iconFileList.value = [];
    iconPreviewUrl.value = '';
    formData.createImage = '';
    message.error('图标上传失败，请重试');
  }
});

/**
 * 预览图 customRequest
 */
const handlePreviewCustomRequest = buildCustomRequest({
  onSuccess: ({ url, relativePath }) => {
    // 找到第一个空槽位，放入 url（用于预览显示）
    const nextUrls = [...previewUrls.value];
    const nextRelPaths = [...previewRelPaths.value];
    let placed = false;
    for (let i = 0; i < nextUrls.length; i++) {
      if (!nextUrls[i]) {
        nextUrls[i] = url;
        nextRelPaths[i] = relativePath || url;
        placed = true;
        break;
      }
    }
    if (!placed) {
      // 槽位满了，覆盖最后一个
      nextUrls[nextUrls.length - 1] = url;
      nextRelPaths[nextRelPaths.length - 1] = relativePath || url;
    }
    previewUrls.value = nextUrls;
    previewRelPaths.value = nextRelPaths;
    updatePreviewString();
    message.success('预览图上传成功');
  },
  onError: () => {
    message.error('预览图上传失败：未拿到文件地址');
  }
});

/**
 * @change 仅用于跟踪 fileList 变化 + error 状态。
 */
function handleCoverUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  coverFileList.value = options.fileList;

  if (options.file.status === 'error') {
    coverFileList.value = [];
    coverPreviewUrl.value = '';
    formData.cover = '';
    message.error('封面上传失败，请重试');
  }
}

function handleIconUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  iconFileList.value = options.fileList;

  if (options.file.status === 'error') {
    iconFileList.value = [];
    iconPreviewUrl.value = '';
    formData.createImage = '';
    message.error('图标上传失败，请重试');
  }
}

function handlePreviewUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  previewFileList.value = options.fileList;

  if (options.file.status === 'error') {
    message.error('预览图上传失败：未拿到文件地址');
  }
}

/**
 * 更新预览图字符串
 */
function updatePreviewString() {
  // 用 ossId 逗号分隔构建 preview（用于持久存储到后端）
  formData.preview = previewRelPaths.value.filter(id => id && id !== '').join(',');
}

/**
 * 上传前校验
 */
function handleBeforeUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  const fileObj = file.file as File | undefined;
  const isImage = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/gif';

  if (!isImage) {
    message.error('只能上传 JPG/PNG/GIF 格式的图片');
    return false;
  }

  const isLt5M = fileObj ? fileObj.size / 1024 / 1024 < 5 : true;
  if (!isLt5M) {
    message.error('图片大小不能超过 5MB');
    return false;
  }

  return true;
}

/**
 * 图标上传前校验（限制50KB）
 */
function handleIconBeforeUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  const fileObj = file.file as File | undefined;
  const isImage =
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml';

  if (!isImage) {
    message.error('只能上传 JPG/PNG/GIF/SVG 格式的图片');
    return false;
  }

  const isLt50KB = fileObj ? fileObj.size / 1024 < 50 : true;
  if (!isLt50KB) {
    message.error('图标大小不能超过 50KB');
    return false;
  }

  return true;
}

/**
 * 删除封面图
 */
function deleteCover() {
  coverFileList.value = [];
  formData.cover = '';
  coverPreviewUrl.value = '';
}

/**
 * 删除图标
 */
function deleteIcon() {
  iconFileList.value = [];
  formData.createImage = '';
  iconPreviewUrl.value = '';
}

/**
 * 删除预览图
 */
function deletePreview(index: number) {
  previewUrls.value[index] = '';
  // 重新构建文件列表
  previewFileList.value = previewUrls.value
    .map((url, idx) => {
      if (url) {
        return {
          id: `preview-${idx}`,
          name: `preview-${idx}`,
          status: 'finished',
          url
        } as UploadFileInfo;
      }
      return null;
    })
    .filter(Boolean) as UploadFileInfo[];

  updatePreviewString();
}

/**
 * 预览图片
 */
function handlePreviewImage(url: string) {
  previewImage.value = url;
  previewVisible.value = true;
}

/**
 * 关闭预览弹窗
 */
function handleClosePreview() {
  previewVisible.value = false;
  previewImage.value = '';
}

/**
 * 处理部门选择变化
 *
 * 20261015-精简：原先这里还会遍历部门树算出 formData.deptName，但
 * deptName 既没有出现在模板里（弹窗不展示部门名，只展示部门树选择器），
 * 也没有进入 submitData（后端只接收部门 ID）。
 * 列表页的「管理部门」列由后端 ProcessDefinitionApplicationService.fillDeptFields
 * 在读取时按 dept 反查 sys_dept 实时计算，所以前端这段是纯死代码，已删除。
 */
function handleDeptChange(values: string[]) {
  // 去重并保持顺序
  const uniqueValues = [...new Set(values)];
  selectedDepts.value = uniqueValues;
  formData.dept = uniqueValues.join(',');
}

/**
 * 表单校验
 */
async function validateForm() {
  try {
    await formRef.value?.validate();
    return true;
  } catch {
    return false;
  }
}

/**
 * 提取提交数据并调用保存/更新接口，返回保存后的模型ID
 *
 * 注意：soybean 的 request 基于 createFlatRequest，返回值是
 *   Promise<{ data: T | null, error: AxiosError | null, response }>
 * 并且 catch 永远不 reject，所以调用方必须自行从 envelope 中取值并判断 error。
 */
async function saveFormData() {
  // 处理市场配置复选框
  formData.shelvesMarket = marketConfig.shelvesMarket ? '1' : '0';
  formData.recommend = marketConfig.recommend ? '1' : '0';
  formData.boutique = marketConfig.boutique ? '1' : '0';
  formData.selected = marketConfig.selected ? '1' : '0';
  formData.useMost = marketConfig.useMost ? '1' : '0';
  formData.justIn = marketConfig.justIn ? '1' : '0';

  // 构建提交数据，转换字段名以匹配后端
  // 同步 selectedDepts 到 formData.dept（管理部门），保存时去重
  formData.dept = [...new Set(selectedDepts.value)].join(',');

  // 20261015-对齐后端 ModelBusinessFields 的全量提交语义。
  // 两个归一化规则，缺一不可：
  // 1) undefined 一律不能直接透传 —— JSON.stringify 会把这个 key 整个丢掉，
  //    后端收到 null 后按「不更新」处理，用户清空定价/试用天数/分类标签后保存会保留旧值；
  // 2) 可空业务字段（定价、试用天数、分类标签、分类）显式传 null，
  //    让后端按全量覆盖语义写入空值。文本类字段传 ''，等价于清空。
  const submitData: ModelBusinessFormPayload = {
    modelName: formData.name ?? '',
    categoryId: formData.cateId || null,
    description: formData.description ?? '',
    introduce: formData.introduce ?? '',
    cover: formData.cover ?? '',
    preview: formData.preview ?? '',
    createImage: formData.createImage ?? '',
    pricing: formData.pricing ?? null,
    pricingTime: formData.pricingTime ?? '0',
    canTry: formData.canTry ?? null,
    externalUse: formData.externalUse ?? 0,
    marketGroup: formData.marketGroup ?? null,
    industry: formData.industry ?? null,
    type: formData.type ?? null,
    shelvesMarket: formData.shelvesMarket,
    recommend: formData.recommend,
    boutique: formData.boutique,
    selectedMark: formData.selected,
    useMost: formData.useMost,
    justIn: formData.justIn,
    dept: formData.dept
  };

  // 根据模式调用不同接口
  if (props.mode === 'edit' && formData.id) {
    const updateRes = await fetchUpdateModel(formData.id, submitData);
    if (updateRes?.error) {
      throw new Error(updateRes.error?.response?.data?.msg || updateRes.error?.message || '更新失败');
    }
    recordOpLog(formData.id, 'update');
    return formData.id;
  }
  const saveRes = await fetchSaveModel(submitData);
  if (saveRes?.error) {
    throw new Error(saveRes.error?.response?.data?.msg || saveRes.error?.message || '创建失败');
  }
  // envelope.data 是 R 响应被 transform 拆包后的内层 data，可能形态：
  //   1) Long/字符串 id（后端 R.ok(modelId)）
  //   2) 整个 modelVO 对象（后端 R.ok(modelVO)，id 在 .id）
  //   3) 普通 R 没有 data 字段（后端返回 R.ok() 无 data），transform 直接返回 R
  // 为兼容以上三种形态，这里 robust 取数：
  const raw = saveRes?.data as any;
  const id = raw == null ? null : typeof raw === 'object' ? (raw.id ?? raw.modelId ?? raw.data ?? null) : raw;
  if (id == null) {
    throw new Error('保存成功但未返回模型ID');
  }
  recordOpLog(id, 'create');
  return id;
}

/**
 * 补记一条流程模型操作日志（新建 / 编辑）。
 * <p>
 * 放在 {@code saveFormData} 的两个成功返回点，而不是两个调用方
 * （handleSubmit / handleSaveAndPublish），这样一次保存只可能写一条日志，
 * 也不会因为后续「发布」步骤再补一条 create 而重复。
 * <p>
 * fire-and-forget：埋点失败（网络/权限）静默忽略，绝不影响已完成的业务保存。
 *
 * @param modelId   落库后的 fe_wf_model.id
 * @param operation 'create' | 'update' | 'deploy'
 */
function recordOpLog(modelId: string | number, operation: 'create' | 'update' | 'deploy') {
  fetchRecordModelOpLog({
    modelId,
    modelKey: (props.data as any)?.key ?? null,
    modelName: formData.name || null,
    operation
  }).catch(() => {
    // 埋点失败静默忽略
  });
}

/**
 * 提交并发布（创建/更新 + 立即发布部署）
 *
 * 注意：fetchDeployModel 同样是 flat envelope，需要拆 data 并判断 error。
 */
async function handleSaveAndPublish() {
  if (!(await validateForm())) return;
  submitting.value = true;
  let savedId: string | number | null = null;
  try {
    savedId = await saveFormData();
  } catch (e: any) {
    message.error(e?.message || (props.mode === 'create' ? '创建失败，无法发布' : '保存失败，无法发布'));
    submitting.value = false;
    return;
  }
  if (savedId == null) {
    submitting.value = false;
    return;
  }

  try {
    const deployRes = await fetchDeployModel(String(savedId));
    if (deployRes?.error) {
      message.error(
        deployRes.error?.response?.data?.msg || deployRes.error?.message || '保存成功但发布失败，请稍后在列表中手动发布'
      );
      submitting.value = false;
      return;
    }
    message.success('创建并发布成功');
    // 「保存 + 立即发布」是两步：saveFormData 已记 create/update，这里补记 deploy
    recordOpLog(savedId, 'deploy');
    emit('success');
    handleClose();
  } catch (e: any) {
    message.error(e?.message || '保存成功但发布失败，请稍后在列表中手动发布');
  } finally {
    submitting.value = false;
  }
}

/**
 * 提交表单（仅保存，不发布）
 */
async function handleSubmit() {
  if (!(await validateForm())) return;
  submitting.value = true;
  try {
    await saveFormData();
    message.success(props.mode === 'create' ? '创建成功' : '保存成功');
    emit('success');
    handleClose();
  } catch {
    message.error(props.mode === 'create' ? '创建失败' : '保存失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  emit('update:visible', false);
}

// ==================== 监听器 ====================

watch(
  () => props.visible,
  async newVal => {
    if (newVal) {
      // 并行加载下拉数据（市场分类/行业/标签为静态默认值，无需请求）
      await Promise.all([
        // 20260801-保留使用 /workflow/procate/tree（用户明确指示"流程分类不动"）
        fetchProcates().then(res => {
          if (res.data) categoryTreeData.value = convertToTreeSelect(res.data);
        }),
        loadDeptTree()
      ]);

      initFormData();
    }
  }
);

// ==================== 暴露方法 ====================

defineExpose({
  // 暴露的方法
});
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="modalTitle"
    style="width: 1180px; max-width: 96vw"
    :loading="submitting"
    :show-icon="false"
    @close="handleClose"
  >
    <template #action>
      <NSpace>
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
    <NSpin :show="submitting">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="24">
          <!-- 业务名称 -->
          <NGi>
            <NFormItem label="业务名称" path="name" required>
              <NInput v-model:value="formData.name" placeholder="请输入业务名称" :maxlength="200" show-count />
            </NFormItem>
          </NGi>

          <!-- 业务分类 -->
          <NGi>
            <NFormItem label="业务分类" path="cateId">
              <NTreeSelect
                v-model:value="formData.cateId"
                :options="categoryTreeData"
                :loading="categoryLoading"
                placeholder="选择业务分类"
                clearable
                filterable
                :default-expand-all="true"
                key-field="id"
                label-field="label"
              />
            </NFormItem>
          </NGi>

          <!-- 管理部门 -->
          <NGi :span="2">
            <NFormItem label="管理部门" path="dept">
              <NTreeSelect
                v-model:value="selectedDepts"
                :options="deptOptions"
                placeholder="选择管理部门（可多选）"
                clearable
                multiple
                filterable
                :default-expand-all="true"
                key-field="id"
                label-field="label"
                @update:value="handleDeptChange"
              />
            </NFormItem>
          </NGi>

          <!-- 业务简介 -->
          <NGi :span="2">
            <NFormItem label="业务简介" path="introduce">
              <NInput
                v-model:value="formData.introduce"
                type="textarea"
                placeholder="请输入业务简介"
                :rows="2"
                :maxlength="500"
                show-count
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 市场配置 -->
        <div class="form-section">
          <div class="section-title">
            <Icon icon="material-symbols:storefront" aria-hidden="true" />
            <span>市场配置</span>
          </div>
          <div class="checkbox-group">
            <NCheckbox v-model:checked="marketConfig.shelvesMarket">上架市场</NCheckbox>
            <NCheckbox v-model:checked="marketConfig.recommend">小编推荐</NCheckbox>
            <NCheckbox v-model:checked="marketConfig.boutique">精品表单</NCheckbox>
            <NCheckbox v-model:checked="marketConfig.selected">行业精选</NCheckbox>
            <NCheckbox v-model:checked="marketConfig.useMost">使用最多</NCheckbox>
            <NCheckbox v-model:checked="marketConfig.justIn">最新上架</NCheckbox>
          </div>
        </div>

        <!-- 定价配置 -->
        <div class="form-section">
          <div class="section-title">
            <Icon icon="material-symbols:sell" aria-hidden="true" />
            <span>定价配置</span>
          </div>
          <NGrid :cols="4" :x-gap="16">
            <NGi>
              <NFormItem label="定价（元）" path="pricing">
                <NInputNumber
                  v-model:value="formData.pricing"
                  :min="0"
                  :precision="2"
                  placeholder="为空时免费"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="定价时间" path="pricingTime">
                <NSelect v-model:value="formData.pricingTime" :options="pricingTimeOptions" placeholder="请选择" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="试用天数" path="canTry">
                <NInputNumber
                  v-model:value="formData.canTry"
                  :min="0"
                  :max="10000"
                  placeholder="为空时无限"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="外部使用" path="externalUse">
                <NRadioGroup v-model:value="formData.externalUse">
                  <NRadio :value="0">否</NRadio>
                  <NRadio :value="1">是</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGi>
          </NGrid>
        </div>

        <!-- 分类标签 -->
        <div class="form-section">
          <div class="section-title">
            <Icon icon="material-symbols:label" aria-hidden="true" />
            <span>分类标签</span>
          </div>
          <NGrid :cols="3" :x-gap="16">
            <NGi>
              <NFormItem label="市场分类" path="marketGroup">
                <NSelect
                  v-model:value="formData.marketGroup"
                  :options="marketClassOptions"
                  placeholder="请选择"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="行业" path="industry">
                <NSelect v-model:value="formData.industry" :options="industryOptions" placeholder="请选择" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="标签" path="type">
                <NSelect v-model:value="formData.type" :options="tagOptions" placeholder="请选择" clearable />
              </NFormItem>
            </NGi>
          </NGrid>
        </div>

        <!-- 图片上传 -->
        <div class="form-section image-upload-section">
          <div class="section-title">
            <Icon icon="material-symbols:image" aria-hidden="true" />
            <span>图片上传</span>
            <span class="section-subtitle">封面与图标用于列表展示，预览图用于详情页，最多 3 张</span>
          </div>
          <div class="upload-grid">
            <!-- 封面图：建议尺寸 800×450，支持 JPG/PNG/GIF，≤ 5MB -->
            <div class="upload-cell">
              <div class="upload-cell-header">
                <Icon icon="material-symbols:crop-landscape" class="upload-cell-icon" aria-hidden="true" />
                <span class="upload-cell-title">封面图</span>
                <span class="upload-cell-tip">建议 800×450，≤ 5MB</span>
              </div>
              <div class="upload-area">
                <NUpload
                  v-if="coverFileList.length === 0"
                  v-model:file-list="coverFileList"
                  :custom-request="handleCoverCustomRequest"
                  :max="1"
                  :show-file-list="false"
                  accept="image/jpeg,image/png,image/gif"
                  :before-upload="handleBeforeUpload"
                  @change="handleCoverUploadChange"
                >
                  <div class="upload-placeholder">
                    <Icon
                      icon="material-symbols:cloud-upload-outline"
                      class="upload-placeholder-icon"
                      aria-hidden="true"
                    />
                    <span class="upload-placeholder-text">点击上传封面图</span>
                    <span class="upload-placeholder-hint">支持 JPG / PNG / GIF</span>
                  </div>
                </NUpload>
                <div v-else class="upload-preview-card">
                  <NImage
                    :src="coverPreviewUrl"
                    width="100%"
                    height="100%"
                    object-fit="cover"
                    class="preview-image"
                    :preview-disabled="true"
                    @click="handlePreviewImage(coverPreviewUrl)"
                  />
                  <div class="upload-preview-mask">
                    <NButton size="small" quaternary circle @click="handlePreviewImage(coverPreviewUrl)">
                      <template #icon>
                        <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                      </template>
                    </NButton>
                    <NButton
                      size="small"
                      quaternary
                      circle
                      type="error"
                      :aria-label="$t('common.ariaLabel.delete')"
                      @click="deleteCover"
                    >
                      <template #icon>
                        <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </div>
              </div>
            </div>

            <!-- 图标：用于卡片角标，建议方形，支持 JPG/PNG/GIF/SVG，≤ 50KB -->
            <div class="upload-cell">
              <div class="upload-cell-header">
                <Icon icon="material-symbols:apps" class="upload-cell-icon" aria-hidden="true" />
                <span class="upload-cell-title">图标</span>
                <span class="upload-cell-tip">建议方形，≤ 50KB</span>
              </div>
              <div class="upload-area icon-area">
                <NUpload
                  v-if="iconFileList.length === 0"
                  v-model:file-list="iconFileList"
                  :custom-request="handleIconCustomRequest"
                  :max="1"
                  :show-file-list="false"
                  accept="image/jpeg,image/png,image/gif,image/svg+xml"
                  :before-upload="handleIconBeforeUpload"
                  @change="handleIconUploadChange"
                >
                  <div class="upload-placeholder">
                    <Icon
                      icon="material-symbols:cloud-upload-outline"
                      class="upload-placeholder-icon"
                      aria-hidden="true"
                    />
                    <span class="upload-placeholder-text">点击上传图标</span>
                    <span class="upload-placeholder-hint">支持 JPG / PNG / GIF / SVG</span>
                  </div>
                </NUpload>
                <div v-else class="upload-preview-card icon-preview">
                  <NImage
                    :src="iconPreviewUrl"
                    width="100%"
                    height="100%"
                    object-fit="contain"
                    class="preview-image"
                    :preview-disabled="true"
                    @click="handlePreviewImage(iconPreviewUrl)"
                  />
                  <div class="upload-preview-mask">
                    <NButton size="small" quaternary circle @click="handlePreviewImage(iconPreviewUrl)">
                      <template #icon>
                        <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                      </template>
                    </NButton>
                    <NButton
                      size="small"
                      quaternary
                      circle
                      type="error"
                      :aria-label="$t('common.ariaLabel.delete')"
                      @click="deleteIcon"
                    >
                      <template #icon>
                        <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </div>
              </div>
            </div>

            <!-- 预览图：详情页顶部轮播图，最多 3 张 -->
            <div class="upload-cell preview-cell">
              <div class="upload-cell-header">
                <Icon icon="material-symbols:photo-library" class="upload-cell-icon" aria-hidden="true" />
                <span class="upload-cell-title">预览图</span>
                <span class="upload-cell-tip">最多 3 张</span>
                <span class="upload-cell-count">{{ previewUrls.filter(u => u).length }} / 3</span>
              </div>
              <div class="preview-grid">
                <div v-for="(url, index) in previewUrls" :key="index" class="preview-slot">
                  <NUpload
                    v-if="!url"
                    :custom-request="handlePreviewCustomRequest"
                    :max="1"
                    :show-file-list="false"
                    accept="image/jpeg,image/png,image/gif"
                    :before-upload="handleBeforeUpload"
                    @change="handlePreviewUploadChange"
                  >
                    <div class="upload-placeholder mini">
                      <Icon icon="material-symbols:add" class="upload-placeholder-icon" aria-hidden="true" />
                      <span class="upload-placeholder-text">上传</span>
                    </div>
                  </NUpload>
                  <div v-else class="upload-preview-card mini-preview">
                    <NImage
                      :src="url"
                      width="100%"
                      height="100%"
                      object-fit="cover"
                      class="preview-image"
                      :preview-disabled="true"
                      @click="handlePreviewImage(url)"
                    />
                    <div class="upload-preview-mask">
                      <NButton size="small" quaternary circle @click="handlePreviewImage(url)">
                        <template #icon>
                          <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                        </template>
                      </NButton>
                      <NButton
                        size="small"
                        quaternary
                        circle
                        type="error"
                        :aria-label="$t('common.ariaLabel.delete')"
                        @click="deletePreview(index)"
                      >
                        <template #icon>
                          <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
                        </template>
                      </NButton>
                    </div>
                    <div class="preview-index">图 {{ index + 1 }}</div>
                  </div>
                </div>
              </div>
              <p class="preview-foot">支持 JPG · PNG · GIF，按顺序展示于详情页顶部</p>
            </div>
          </div>
        </div>

        <!-- 业务描述 -->
        <div class="form-section">
          <div class="section-title">
            <Icon icon="material-symbols:description" aria-hidden="true" />
            <span>业务描述</span>
          </div>
          <RichTextEditor v-model="formData.description" placeholder="请输入业务描述..." :height="250" />
        </div>
      </NForm>
    </NSpin>
  </NModal>

  <!-- 图片预览弹窗 -->
  <NModal
    v-model:show="previewVisible"
    preset="card"
    title="图片预览"
    style="width: 800px; max-width: 90vw"
    :bordered="false"
  >
    <div style="text-align: center">
      <NImage v-if="previewImage" :src="previewImage" width="100%" object-fit="contain" />
    </div>
  </NModal>
</template>

<style scoped>
/* 表单区块 */
.form-section {
  margin-bottom: 20px;
  padding: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--n-border-color);
}

/* 复选框组 */
.checkbox-group {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

/* =============== 图片上传模块（上下布局） =============== */
.image-upload-section {
  .section-subtitle {
    margin-left: 12px;
    font-size: 12px;
    font-weight: 400;
    color: var(--flow-text-secondary, #00000073);
  }
}

.upload-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.upload-cell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0; /* 让 grid 子项允许缩到内容宽度以内，否则 min-content 会撑爆 */
}

.upload-cell-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--flow-text-primary, #000000e6);
}

.upload-cell-icon {
  font-size: 16px;
  color: var(--flow-primary-color, #0188fb);
}

.upload-cell-title {
  flex: 1;
  min-width: 0;
}

.upload-cell-tip {
  font-size: 11px;
  font-weight: 400;
  color: var(--flow-text-placeholder, #00000040);
  white-space: nowrap;
}

.upload-cell-count {
  font-size: 12px;
  font-weight: 400;
  color: var(--flow-text-secondary, #00000073);
  background: var(--flow-hover-bg, #f5f5f5);
  padding: 2px 8px;
  border-radius: 10px;
}

.upload-area {
  position: relative;
  width: 100%;
  aspect-ratio: 1.7777777778;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--flow-divider-color, #f0f0f0);
  background: var(--flow-hover-bg, #fafafa);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.upload-area:hover {
  border-color: var(--flow-primary-color, #0188fb);
  box-shadow: 0 2px 8px rgba(1, 136, 251, 0.08);
}

.upload-area.icon-area {
  aspect-ratio: 1;
  max-width: 180px;
  margin: 0 auto;
}

.upload-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px dashed var(--flow-border-color, #d9d9d9);
  border-radius: inherit;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  color: var(--flow-text-secondary, #00000073);
  padding: 12px 8px;
  text-align: center;
  background: transparent;

  &:hover {
    border-color: var(--flow-primary-color, #0188fb);
    background: rgba(1, 136, 251, 0.04);
    color: var(--flow-primary-color, #0188fb);
  }

  &.mini {
    aspect-ratio: 1;
    padding: 0;
    gap: 2px;
    border-style: dashed;
    border-color: var(--flow-border-color, #d9d9d9);
    background: var(--flow-hover-bg, #fafafa);

    &:hover {
      border-color: var(--flow-primary-color, #0188fb);
      background: rgba(1, 136, 251, 0.06);
    }
  }
}

.upload-placeholder-icon {
  font-size: 28px;
  transition: transform 0.2s ease;

  .upload-placeholder.mini & {
    font-size: 22px;
  }

  .upload-placeholder:hover & {
    transform: scale(1.08);
  }
}

.upload-placeholder-text {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;

  .upload-placeholder.mini & {
    font-size: 12px;
  }
}

.upload-placeholder-hint {
  font-size: 11px;
  font-weight: 400;
  color: var(--flow-text-placeholder, #00000040);
  line-height: 1.4;
}

.upload-preview-card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
  cursor: pointer;
  background: var(--flow-hover-bg, #fafafa);

  &.icon-preview {
    border-radius: 6px;
  }
}

.upload-preview-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.2s ease;

  .upload-preview-card:hover & {
    opacity: 1;
  }

  :deep(.n-button) {
    --n-color: rgba(255, 255, 255, 0.95);
    --n-color-hover: #fff;
    --n-color-pressed: #f0f0f0;
    --n-text-color: #fff;
  }

  :deep(.n-button.n-button--error-type) {
    --n-color: rgba(255, 77, 79, 0.95);
    --n-color-hover: #ff7875;
    --n-text-color: #fff;
  }
}

.preview-image {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: inherit;
}

/* 预览图三宫格容器：与封面/图标的卡片区分开，做成"图片库"样式 */
.preview-cell {
  padding: 12px;
  background: var(--flow-toolbar-bg, #fff);
  border: 1px solid var(--flow-divider-color, #f0f0f0);
  border-radius: 6px;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover {
    border-color: var(--flow-primary-color, #0188fb);
    box-shadow: 0 2px 8px rgba(1, 136, 251, 0.08);
  }
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 4px;
}

.preview-slot {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 92px;
  min-width: 0;
  aspect-ratio: 1;

  /* NUpload 默认是 inline-block，导致格子只显示一个 26×26 的小点 */
  /* 强制让 NUpload + 触发器 + 占位符都填满格子 */
  .preview-slot :deep(.n-upload) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(.n-upload-trigger) {
    display: block;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }
}

.upload-preview-card.mini-preview {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  aspect-ratio: 1;
  border: 1px solid var(--flow-divider-color, #f0f0f0);
}

.preview-index {
  position: absolute;
  bottom: 6px;
  left: 6px;
  padding: 2px 8px;
  display: flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  border-radius: 9px;
  pointer-events: none;
  letter-spacing: 0.3px;
}

.preview-foot {
  margin: 10px 0 0 0;
  font-size: 12px;
  color: var(--flow-text-placeholder, #00000040);
  text-align: center;
  line-height: 1.4;
}

/* 兼容老 class（防止其他处引用样式残留） */
.upload-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-group {
  display: flex;
  gap: 8px;
}

.preview-item {
  position: relative;
}

.preview-image-wrapper {
  position: relative;
  display: inline-block;
}

.preview-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.preview-image-wrapper:hover .preview-overlay {
  opacity: 1;
}

/* 深色模式适配 */
:deep(.n-image) {
  border-radius: 8px;
  overflow: hidden;
}
</style>
