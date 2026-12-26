<script setup lang="ts">
/**
 * 流程详情页 - 主体内容组件（表单 + 意见反馈 + 公共附件 + 相关数据）。
 * 业务表单统一由 FormCreateRenderer 用 form-create 运行时渲染，与设计器预览 100% 一致；
 * 系统表单（formType=system）走 iframe（沙箱防 XSS）。
 */
import { computed, defineOptions, h, markRaw, ref, toRaw, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NConfigProvider,
  NDivider,
  NEmpty,
  NIcon,
  NInput,
  NPopover,
  NRadio,
  NRadioGroup,
  NRate,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { Icon } from '@iconify/vue';
import type {
  FlowAttachmentItem,
  FlowOpinionItem,
  FlowProfile,
  FlowRelatedDataItem,
  FlowStep
} from '@/service/api/workflow/types';
import { fetchLoadFormData } from '@/service/api/workflow';
// 全系统统一附件上传入口，内部已补齐鉴权头，这里不再手工拼 token
import { uploadFile } from '@/service/api/system/personal-setting';
// getSessionToken 是令牌的唯一读取口（同步、零成本），用于判断发包那刻内存里有没有令牌
import { getSessionToken } from '@/utils/auth/tokenStore';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
// 20261110-chenweihua：静态附件/头像路径归一化（禁止再手工拼 /api）
import { resolvePreviewFileUrl } from '@/components/file-viewer/resolve-file-url';
import { openFilePreview } from '@/components/file-viewer';
// 20261111-chenweihua：oa-office 表单（type=7）以同源 iframe 承载文档编辑器，
// 字段来自文档内容控件、formDesign 里没有对应结构，因此不能走 form-create。
import OaOfficePreview from '@/components/file-viewer/OaOfficePreview.vue';
// FormCreateRenderer 用 form-create 运行时渲染，与设计器预览页 100% 一致
import FormCreateRenderer from './FormCreateRenderer.vue';

const props = defineProps<{
  profile: FlowProfile | null;
  readOnly: boolean;
  holdUpStatus: number;
  showStepFlag: boolean;
  showPublicAttFlag: boolean;
  showRelatedDataFlag: boolean;
  showOpinionFlag: boolean;
  opinionStyle: number;
  pcFormTitleShowFlag: boolean;
  formWith: number;
  publicFileWith: number;
  opinionWith: number;
  opinionRequired: boolean;
  requiredOption: boolean;
  agreeRequired: boolean;
  disagreeRequired: boolean;
  showQuick: boolean;
  showAgree: boolean;
  showEvaluate: boolean;
  /**
   * 表单拼接表数据（splicingList），由 detail.vue 传入，空数组时不渲染拼接区。
   * 结构：[{ tableName, label, columns:[{field, label, type, width}], rows:[...] }]
   */
  splicingList?: any[];
  /** 当前步骤是否隐藏表单（hideFormFlag），步骤级控制 */
  hideFormFlag?: boolean;
  opinionList: FlowOpinionItem[];
  opinionLoading: boolean;
  attachmentList: FlowAttachmentItem[];
  attachmentLoading: boolean;
  relatedDataList: FlowRelatedDataItem[];
  currentStep: FlowStep | null;
  /**
   * 当前流程是否允许「已办后补意见」，对应后端 profile.backupOpinionAbled（0/1，默认 1）；
   * 访问已办步骤（currentStep 为完成态）时，只有为 true 才能再次提交意见。
   */
  allowBackupOpinion?: boolean;
  opinionTxt: string;
  /**
   * 审批结果，数组用于兼容 NCheckboxGroup 多选语义（同意/不同意/弃权可多选）；
   * detail.vue 传的是 (string|number)[]，声明成 number 会触发 Vue prop 类型校验 warning。
   */
  approvalResult: (string | number)[];
  quickOpinionOptions: { value: string; label: string }[];
  /**
   * 已上传文件列表，字段必须对齐 NUpload 原生 UploadFileInfo（id/name 等），
   * 否则回传 :file-list 后 NUpload 失去文件跟踪能力（文件名重复、删除按钮失效、进度条异常）。
   */
  fileList: UploadFileInfo[];
  opinionListUnfold: boolean;
  opinionEditUnfold: boolean;
  publicAttUnfold: boolean;
  relevantDataUnfold: boolean;
  curStepName: string;
  /**
   * oa-office 表单的流程上下文：桥接层用 definitionId / procVersion / stepId / modelKey 拉字段权限，
   * 用 instId + stepId 读写值表（启动页无实例时 instId 为空）；全部可选，普通表单不传也能渲染。
   */
  definitionId?: string;
  procVersion?: string | number;
  stepId?: string;
  modelKey?: string;
  instanceId?: string;
}>();

const emit = defineEmits<{
  'toggle-opinion-list': [];
  'toggle-opinion-edit': [];
  'toggle-public-att': [];
  'toggle-relevant-data': [];
  'submit-opinion': [];
  'quick-opinion-select': [v: string];
  'update:opinionTxt': [v: string];
  'update:approvalResult': [v: (string | number)[]];
  'att-download': [att: FlowAttachmentItem];
  'att-remove': [att: FlowAttachmentItem];
  'att-read': [att: FlowAttachmentItem];
  'att-edit': [att: FlowAttachmentItem];
  /** 20261110-chenweihua：单个文件上传完成，交给 detail.vue 更新意见附件/公共附件列表 */
  'upload-finished': [data: { source: 'public' | 'opinion'; id: string; name: string; url: string; size: number }];
  /** 20261110-chenweihua：删除意见附件（点击已选文件标签的关闭按钮） */
  'remove-opinion-file': [data: { id: string; name: string; url?: string }];
  'upload-submit': [];
  // 20260801-新增：相关数据添加请求 → detail.vue 调 getDataList(2) 打开 DataSelector
  'add-relevant-data': [];
  // 20260801-新增：相关数据删除请求 → detail.vue 调 removeRelevantData
  'remove-relevant-data': [index: number];
  // 诊断上报：把加载请求/响应交给 detail.vue 落控制台（页面不渲染）；
  // trace 为可选的时序轨迹（发包前有无令牌、实际生效的 instId/stepId、各阶段耗时、失败归类）。
  'diag-load': [payload: { req: Record<string, any>; res: Record<string, any>; trace?: Record<string, any> }];
}>();

defineOptions({ name: 'WorkflowFormBody' });

const message = useMessage();

/** 头像加载失败直接隐藏，不替换成默认头像（占位图无信息量，路径失效时还会一直是碎图标） */
function onAvatarError(e: Event) {
  const t = e.target as HTMLImageElement | null;
  if (!t) return;
  t.style.display = 'none';
}

function avatarSrc(path?: string): string {
  if (!path) return '';
  // 20261110-chenweihua：头像/签名图与附件同源，静态模块目录（/avatar、/workflow…）
  // 必须原样访问，禁止再拼 /api（见《20260812-统一附件上传使用指南》），否则必定 404。
  return resolvePreviewFileUrl(path);
}

/**
 * 意见署名的组织信息（公司 + 部门 + 职位），由后端从 sys_dept / sys_post 补齐；
 * 按「有值才拼」处理，任何一段缺失都不会出现只有一对空括号的情况。
 */
function orgLabel(opi: any): string {
  return [opi?.companyName, opi?.department, opi?.postName]
    .map(v => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
    .join(' · ');
}

/**
 * 附件图标用内联 SVG：iconify 动态图标在图标数据未就绪时会渲染成空 <svg>，
 * 内联 path 零网络依赖，必然可见。
 */
const AttachIcon = () =>
  h('svg', { viewBox: '0 0 24 24', width: '1em', height: '1em', 'aria-hidden': 'true', focusable: 'false' }, [
    h('path', {
      fill: 'currentColor',
      d: 'M18 15.75q0 2.6-1.825 4.425T11.75 22t-4.425-1.825T5.5 15.75V6.5q0-1.875 1.313-3.187T10 2t3.188 1.313T14.5 6.5v8.75q0 1.15-.8 1.95t-1.95.8t-1.95-.8t-.8-1.95V6h2v9.25q0 .325.213.538t.537.212t.538-.213t.212-.537V6.5q-.025-1.05-.737-1.775T10 4t-1.775.725T7.5 6.5v9.25q-.025 1.775 1.225 3.013T11.75 20q1.75 0 2.975-1.237T16 15.75V6h2z'
    })
  ]);

/**
 * 附件地址兜底：后端新数据是 {fileurl, filename}，意见附件落库 JSON 的历史格式是 {url, name}，两种都兼容。
 */
function attUrl(att: any): string {
  const u = att?.fileurl || att?.url || '';
  return u ? resolvePreviewFileUrl(u) : '';
}

/** 20261110-chenweihua：附件名兜底（同上，兼容 filename / name 两种键名） */
function attName(att: any): string {
  return att?.filename || att?.name || '';
}

/**
 * 20261202-chenweihua-修复：点附件名会同时开出「新窗口预览 + 当前页弹窗预览」两份。
 *
 * 原实现靠 file-viewer 的全局点击拦截（file-preview-auto 的 document 捕获监听）接管
 * a[href] 的默认跳转再转预览；该链路出现重复触发时（开发期热更新可能装出多份监听），
 * 拦截器开的独立预览标签页与兜底弹层就会一起冒出来。
 * 改为链接自带 data-no-file-preview 让全局拦截器直接跳过，点击只走下面这一个显式入口：
 * openFilePreview 内部按类型分流 —— Office 开独立预览页成功即返回，不再落当前页弹层，
 * 天然保证「一次点击只有一份预览」。中间存在路由（无地址）时不动默认行为。
 */
function previewAtt(e: MouseEvent, att: any) {
  const url = attUrl(att);
  if (!url) return;
  e.preventDefault();
  openFilePreview({
    fileName: attName(att) || '文件',
    fileHref: url,
    fileId: att?.fileId || null,
    fileSize: att?.fileSize ?? att?.filesize ?? null
  });
}

// props 的 list 类字段访问 .length 前统一用 ?? [] 兜底，防止父组件首次渲染或接口失败时传 undefined 导致渲染崩溃
const safeOpinionList = computed<any[]>(() => props.opinionList ?? []);
const safeAttachmentList = computed<any[]>(() => props.attachmentList ?? []);
const safeRelatedDataList = computed<any[]>(() => props.relatedDataList ?? []);
const safeFileList = computed<any[]>(() => props.fileList ?? []);

/**
 * 意见附件上传列表（NUpload 受控数据源），由父级已选附件派生，
 * 保证「选择上传 / 删除 / 提交后清空」三处始终同一份数据，不会残留上一轮文件。
 */
const opinionUploadFiles = computed<any[]>(() =>
  safeFileList.value.map((f: any) => ({
    id: String(f.id ?? f.url ?? f.name ?? ''),
    name: f.name || '',
    status: 'finished',
    url: f.url || undefined
  }))
);

/** 20261110-chenweihua：NUpload 删除文件时同步移除父级的已选附件 */
function onOpinionFileRemove(options: { file: any }) {
  const file = options?.file ?? {};
  emit('remove-opinion-file', {
    id: String(file.id ?? ''),
    name: file.name || '',
    url: file.url || undefined
  });
}
const safeSplicingList = computed<any[]>(() => props.splicingList ?? []);

const safeApprovalResult = computed<(string | number)[]>(() => props.approvalResult ?? []);

// 是否显示意见列表
// 只读或待办状态下没有任何意见记录时整块不渲染，避免「意见反馈 / 暂无意见」空块头占屏；
// 意见输入区由独立的 showOpinionEditSection 控制，这里只负责历史意见展示。
const showOpinionListSection = computed(() => safeOpinionList.value.length > 0);

// 是否显示意见编辑
const showOpinionEditSection = computed(() => {
  // 流程已结束（status 3/9/99）时不显示意见编辑区：旧数据/旧流程的 readOnly 可能没置 true，
  // 与 detail.vue 的 _isEnded 判断保持一致。
  const profileStatus = (props.profile as any)?.status;
  const isEnded = profileStatus === 3 || profileStatus === 9 || profileStatus === 99;
  if (isEnded) return false;
  if (props.readOnly || !props.showOpinionFlag || props.holdUpStatus === 1) return false;

  // 已办状态默认禁止输入意见，allowBackupOpinion 为 true 时才允许后补。步骤状态来自 currentStep：
  //   - 'process'（或兜底 'current'）→ 待办，允许
  //   - 'finish'（后端实际返回值）/ 'completed' → 已办，看 allowBackupOpinion
  //   - 其余（'wait'/'pending'/'skipped'/'rejected'）→ 不是我能办的，禁止
  const stepStatus = props.currentStep?.status as string | undefined;
  if (stepStatus === 'finish' || stepStatus === 'completed') {
    return Boolean(props.allowBackupOpinion);
  }
  if (stepStatus && stepStatus !== 'process' && stepStatus !== 'current') {
    return false;
  }
  return true;
});

/**
 * 本步骤可「新建/编辑」公共附件、相关数据等的统一开关，判定与 showOpinionEditSection 一致，
 * 但不看 showOpinionFlag（这两块受各自的 showPublicAttFlag / showRelatedDataFlag 控制）。
 * 流程已结束、流程挂起、readOnly=true、当前步骤非待办 → 全部只读（没有「后补」概念）。
 */
const canEditStepData = computed(() => {
  const profileStatus = (props.profile as any)?.status;
  const isEnded = profileStatus === 3 || profileStatus === 9 || profileStatus === 99;
  if (isEnded) return false;
  if (props.readOnly || props.holdUpStatus === 1) return false;
  const stepStatus = props.currentStep?.status as string | undefined;
  // 后端 buildStepsForFrontend() 返回 status='process'/'finish'/'wait'；'current' 为旧接口兜底
  return stepStatus === 'process' || stepStatus === 'current';
});

/**
 * 当前是否为「只读展示」状态（用于无内容时不渲染空块头）：
 * 流程已结束（status 3/9/99）、流程挂起（holdUpStatus === 1）、readOnly=true、当前步骤非待办 → true。
 */
const isReadOnlyState = computed(() => {
  const profileStatus = (props.profile as any)?.status;
  const isEnded = profileStatus === 3 || profileStatus === 9 || profileStatus === 99;
  if (isEnded) return true;
  if (props.readOnly || props.holdUpStatus === 1) return true;
  const stepStatus = props.currentStep?.status as string | undefined;
  // 后端返回 'process'/'finish'/'wait'：'process'（或兜底 'current'）= 待办 → 非只读，其余视为只读展示态
  return stepStatus !== 'process' && stepStatus !== 'current';
});

// 意见显示（与旧前端 getstatustyle 一致）
function getStarAliasColorStyle(color: any) {
  const map: Record<string, string> = {
    '0': 'color:#0376F5;background:rgba(239,244,255,1)',
    '1': 'color:#52C41A',
    '2': 'color:#96A8C7;background:rgba(239,246,254,1)'
  };
  return map[String(color ?? '')] || 'color:#0376F6';
}

/**
 * 同意/不同意统一归一化为 kind：后端 Integer 正常是 number，历史数据可能给字符串，统一 Number 兼容。
 */
function getApprovalResultKind(result?: number | string): 'agree' | 'disagree' | '' {
  const n = Number(result);
  if (n === 1) return 'agree';
  if (n === 2) return 'disagree';
  return '';
}

/** 意见盖章文案（不含方括号，由盖章边框替代） */
function getApprovalResultText(result?: number | string) {
  const kind = getApprovalResultKind(result);
  if (kind === 'agree') return '同意';
  if (kind === 'disagree') return '不同意';
  return '';
}

function getOpinionTypeText(type?: number) {
  if (type === 2) return '【补交意见】';
  if (type === 3) return '【已跳过补交意见】';
  return '';
}

function getForceStatusText(status?: number) {
  return status === 1 ? '【会签强制提交】' : '';
}

function formatDate(d?: string) {
  return d || '-';
}

function downloadAtt(att: FlowAttachmentItem) {
  emit('att-download', att);
}

function removeAtt(att: FlowAttachmentItem) {
  emit('att-remove', att);
}

function readAtt(att: FlowAttachmentItem) {
  emit('att-read', att);
}

function editAtt(att: FlowAttachmentItem) {
  emit('att-edit', att);
}

/**
 * 20261110-chenweihua：上传中的文件数。
 * custom-request 模式下 NUpload 自带的文件列表被隐藏，用户选完文件后没有任何反馈，
 * 这里用计数器在按钮旁显示"上传中…"，让"选好了没"变得可见。
 */
const uploadingCount = ref(0);

interface UploadCustomRequestOptions {
  file: { file?: File; name: string; id?: string };
  data?: Record<string, string>;
  headers?: Record<string, string>;
  action: string;
  onProgress?: (e: { percent: number }) => void;
  onFinish: () => void;
  onError: () => void;
}

/**
 * NUpload 自定义上传 —— 统一附件上传：走 uploadFile（/admin/file_upload/direct），内部已带鉴权，
 * 返回的 fileHref（如 /workflow/2026-11/xxx.png）即静态访问路径，挂到 file.url 上。
 * 结果通过 upload-finished 事件交给 detail.vue 更新附件列表，不依赖 NUpload 的 fileList 回读
 * （受控模式下会被父级旧值覆盖，导致「选了文件没反应 / 提交后没有附件」）。
 */
async function handleUpload(options: UploadCustomRequestOptions, source: 'public' | 'opinion') {
  const { file, onFinish, onError } = options;
  const fileObj = file.file;
  if (!fileObj) {
    onError();
    return;
  }
  uploadingCount.value += 1;
  try {
    // 扩展名白名单（沿用旧前端 beforeUpload 规则，下沉到统一上传入口）
    const lower = (file.name || '').toLowerCase();
    const blocked = ['.exe', '.js', '.bat', '.cmd', '.sh'].find(ext => lower.endsWith(ext));
    if (blocked) {
      message.error(`不允许上传 ${blocked} 类型文件`);
      onError();
      return;
    }
    const info: any = await uploadFile(fileObj, 'workflow');
    // 后端返回 fileHref（相对路径）；个别历史接口返回 url，这里一并兼容
    const rawHref = info?.fileHref || info?.url || '';
    const fileHref = rawHref ? resolvePreviewFileUrl(rawHref) : '';
    if (!fileHref) {
      console.error('[handleUpload] 上传成功但响应缺 fileHref:', info);
      message.error('上传成功但响应缺文件路径');
      onError();
      return;
    }
    // custom-request 模式下 NUpload 不会自动注入响应，手动挂到 file 上保持组件内部状态完整
    (file as any).url = fileHref;
    (file as any).response = {
      code: 200,
      msg: 'success',
      data: { url: fileHref, fileName: info?.fileName || file.name, fileId: info?.id }
    };
    emit('upload-finished', {
      source,
      id: String(info?.id || (file as any).id || file.name),
      name: info?.fileName || file.name,
      url: fileHref,
      size: Number(info?.fileSize ?? fileObj.size) || 0
    });
    message.success(`"${info?.fileName || file.name}" 上传成功`);
    onFinish();
  } catch (e: any) {
    console.error('[handleUpload] 上传失败:', e);
    message.error(e?.message || '上传失败，请重试');
    onError();
  } finally {
    uploadingCount.value = Math.max(0, uploadingCount.value - 1);
  }
}

/** 系统表单 iframe 加载失败时提示用户（不再降级渲染） */
function onSystemFormError() {
  console.warn('[FormBody] 系统表单 iframe 加载失败');
  message.warning('系统表单加载失败，请联系管理员检查表单 URL');
}

/** NUpload 的 action 是必填属性，实际请求由 custom-request 接管（uploadFile → /admin/file_upload/direct），此处只满足组件契约 */
const uploadUrl = '/admin/file_upload/direct';

// 折叠图标
const foldDown = 'material-symbols:expand-more';
const foldUp = 'material-symbols:expand-less';

/**
 * 判断 formUrl 是否安全可用（用于 iframe src）：拒绝 javascript: / data: 等危险 scheme，
 * 允许 http/https/相对路径；未知/空值返回空串，调用方应走 form-create 渲染。
 */
function safeFormUrl(url: any): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:text/html')) return '';
  return trimmed;
}

/**
 * 把配置里的表单 ID 归一化成 form_design 表的真实 ID（后端 buildFormConfig 已按 shareStepId 还原，
 * 这里是老配置 / 缓存数据的兜底）：去掉 formKey 写法的 `fd_` 前缀；
 * `share_<源步骤ID>_<原表单ID>` 取第一段之后的全部，源步骤 ID 含下划线也不会切错。
 */
function normalizeRealFormId(raw: any): string {
  const text = String(raw ?? '')
    .trim()
    .replace(/^fd_/, '');
  if (!text.startsWith('share_')) return text;
  const idx = text.indexOf('_', 'share_'.length);
  if (idx <= 0 || idx >= text.length - 1) return text;
  return text.substring(idx + 1);
}

/** 20261110-chenweihua：表单版本归一化（配置里可能是字符串），非法值返回 undefined 让后端按 formId 取当前版本。 */
function parseFormVersion(raw: any): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number.parseInt(String(raw), 10);
  return Number.isNaN(n) ? undefined : n;
}

// 表单多 tabs 渲染（20260720 新增，对齐旧前端 spliceStepFormList/moreForms）
// profile.formConfig.formList 存在时按 tabs 切换；否则降级为单表单渲染（兼容旧版）
const formList = computed<any[]>(() => {
  // 20260721-修复：profile 可能为 null（首次加载时），formConfig 也可能 undefined；
  // 模板 render 函数在 computed 返回前就会执行读取，任一环 undefined 都抛 "Cannot read properties of undefined (reading 'length')"。
  const cfg: any = props.profile?.formConfig;
  if (!cfg || !Array.isArray(cfg.formList) || cfg.formList.length === 0) return [];
  // 过滤 null 及 formId/formName 都为空的项，并剔除「共享溯源标记」条目（type=-1 / shareOnlyRef=true /
  // formId 以 __share_ref_ 开头）：它只是「本步骤共享自 XXX 步骤」的提示数据，渲染会多出空 tab，
  // 保存时还会按 fd___share_ref_xxx 建表写脏数据；真正的共享表单是 formId 已还原 + 带 shareStepId 的条目。
  const filtered = cfg.formList.filter(
    (f: any) =>
      f &&
      (f.formId || f.formName) &&
      f.type !== -1 &&
      f.type !== '-1' &&
      f.shareOnlyRef !== true &&
      !String(f.formId ?? '').startsWith('__share_ref_')
  );
  return filtered.map((f: any, idx: number) => {
    // 用 idx 兜底确保唯一，避免 formId 全空时 NTabs name 冲突
    const rawKey = String(f.formId || f.formName || `__form_${idx}`).trim();
    // tabKey 要能区分「同一张表单的不同来源」：后端会把共享表单的虚拟 ID 还原成原始 formId，
    // 若本步骤又绑定了同一张表单，只用 formId 会让两个 tab 的 name 相同（选中错乱、数据按 tabKey 串在一起）。
    const tabKey = rawKey.startsWith('share_') || !f.shareStepId ? rawKey : `share_${String(f.shareStepId)}_${rawKey}`;
    return { ...f, tabKey };
  });
});
const activeFormKey = ref<string>('');

/** 20261111-chenweihua：oa-office 表单类型码（与设计器 FormManagementPanel 的 FORM_TYPE_OA_OFFICE 对齐） */
const FORM_TYPE_OA_OFFICE = 7;

/** 是否 oa-office 类型。用于"不能进 fd_ 业务表落库链路"的排除判断，不要求 fileId */
function isOaOfficeType(form: any): boolean {
  return Number(form?.type) === FORM_TYPE_OA_OFFICE;
}

/** 是否可渲染的 oa-office 表单：type=7 且拿到绑定文件 */
function isOaOfficeForm(form: any): boolean {
  return isOaOfficeType(form) && Boolean(form?.fileId);
}

/** 单表单模式下唯一表单是 oa-office 时直接渲染文档编辑器：type=7 若塞进 profile.formConfig，form-create 只会得到空表单 */
const singleOaOfficeForm = computed<any | null>(() => {
  const list = formList.value ?? [];
  return list.length === 1 && isOaOfficeForm(list[0]) ? list[0] : null;
});

/** oa-office 打开模式：可编辑步骤用 fill（顶部显示「填写模式」，字段权限由桥接层按步骤控制），已办/挂起只读用 view */
const oaOfficeMode = computed<'view' | 'fill'>(() => (props.readOnly || props.holdUpStatus === 1 ? 'view' : 'fill'));
// 20260721-修复：watch 源用可选链 ?? []，避免 formList 计算抛错时 watcher 自身崩。
watch(
  () => formList.value ?? [],
  list => {
    if (!list || list.length === 0) {
      activeFormKey.value = '';
      return;
    }
    // 20260721-修复：当前 activeFormKey 在新 list 中找不到对应项时，重置为 default。
    const exists = list.some((f: any) => f?.tabKey === activeFormKey.value);
    if (!exists) {
      const def = list.find((f: any) => f?.defaultForm) || list[0];
      if (def && def.tabKey !== undefined) {
        activeFormKey.value = def.tabKey;
      }
    }
  },
  { immediate: true }
);

// 从 profile.variables 中提取 draft_ 前缀的草稿变量，
// 去掉前缀后作为表单初始值传给 FormCreateRenderer（实现"刷新页面后暂存数据回显"）。
const draftFormData = computed<Record<string, any>>(() => {
  const vars: Record<string, any> = (props.profile as any)?.variables || {};
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(vars)) {
    if (key.startsWith('draft_') && val != null) {
      result[key.substring(7)] = val; // 去掉 "draft_" 前缀
    }
  }
  return result;
});

/**
 * 物理业务表数据加载的约定：同一 instId 只加载一次（避免覆盖用户已输入的数据），切换 tab 不重载；
 * 用户输入由 FormCreateRenderer.api.formData 维护（initial-values 只是初始值）。
 * 健壮性：用 Map 记录已加载状态、5 秒超时防止后端 hang 死永远卡 loading、inFlight 标记避免重复调用。
 */
/**
 * 把加载失败的原始异常归类成可读短标签，供控制台诊断日志显示。
 * 必须先判超时：「物理业务表加载超时(5s)」来自 Promise.race 分支、没有 response，否则会被归进 network/other。
 */
function classifyLoadFailure(rawMessage: unknown, status: number | undefined): string {
  if (rawMessage === '物理业务表加载超时(5s)') return 'timeout(5s)';
  if (status) return `http-${status}`;

  return 'network/other';
}

/**
 * 解析「本次该读哪个步骤的数据」：共享模式（shareStepId 有值）优先读源步骤，否则读当前步骤；
 * 都空返回 undefined，由后端拒绝读取（loadFormData 不再 fallback 到 'legacy'）。
 *
 * <p>20261127-chenweihua：第三个兜底取 props.stepId（详情页传的「当前点击的步骤」）。
 * 物理业务表的数据行按 (inst_id, step_id) 唯一，写入时 detail.vue 用的就是当前点击步骤，
 * 读取必须同源；后端 formConfig.currentStepId 回填之前，这里是唯一能拿到相同 step_id 的入口。</p>
 */
function resolveEffectiveStepId(cfg: any): string | undefined {
  const candidates = [cfg?.shareStepId, cfg?.currentStepId, props.stepId];
  for (const candidate of candidates) {
    // 不用 continue（本仓 no-continue 规则拦它）：显式判空后直接取值，语义更直白
    if (candidate !== undefined && candidate !== null) {
      const trimmed = String(candidate).trim();
      if (trimmed !== '') return trimmed;
    }
  }

  return undefined;
}

/** 把令牌状态压成一行可读文案，供控制台诊断日志显示（成功/失败两条轨迹共用同一口径） */
function describeTokenAtSend(token: string | null | undefined): string {
  return token ? `有（长度 ${token.length}）` : '无';
}

/** 加载轨迹的初始化快照（发包前的可判定依据），成功/失败两条路径共用 */
interface LoadTraceSeed {
  instId: string | undefined;
  stepId: string | undefined;
  usedFallbackStepId: boolean;
  formVersion: number | undefined;
  tokenAtSend: string | null | undefined;
  traceStart: number;
  steps: string[];
}

/**
 * 构造轨迹的公共头部（起表 + 记录发包前有无令牌 + stepId 兜底提示），成功/失败两条路径共用。
 */
function seedLoadTrace(ctx: {
  cfg: any;
  instId: string | undefined;
  stepId: string | undefined;
  usedFallbackStepId: boolean;
  formVersion: number | undefined;
}): LoadTraceSeed {
  const traceStart = performance.now();
  const steps: string[] = [`${new Date().toISOString()} 发起 load`];
  const tokenAtSend = getSessionToken();
  // 发包前内存里有没有令牌，决定了 401 的两种截然不同的成因方向，所以第一件事就把它记下来
  const noTokenTip = '发包前内存无令牌（冷启动裸发 ⇒ 若 401 属前端时序问题）';
  steps.push(tokenAtSend ? '发包前内存已有令牌' : noTokenTip);
  if (ctx.usedFallbackStepId) {
    steps.push("stepId 缺失，本次按 'legacy' 兜底查询");
  }

  return {
    instId: ctx.instId,
    stepId: ctx.stepId,
    usedFallbackStepId: ctx.usedFallbackStepId,
    formVersion: ctx.formVersion,
    tokenAtSend,
    traceStart,
    steps
  };
}

/** 构造「加载成功」的上报体（req / res / trace 三块），成功路径无分支 */
function buildLoadSuccessReport(
  seed: LoadTraceSeed,
  meta: { realFormId: any; version: number | undefined; res: Record<string, any> }
): { req: Record<string, any>; res: Record<string, any>; trace: Record<string, any> } {
  const { res } = meta;
  const fieldCount = Object.keys(res).length;
  seed.steps.push(`响应成功，返回 ${fieldCount} 个字段，耗时 ${Math.round(performance.now() - seed.traceStart)}ms`);

  return {
    req: {
      url: '/workflow/formdata/load',
      formKey: `fd_${meta.realFormId}`,
      formVersion: meta.version,
      instId: seed.instId,
      stepId: seed.stepId ?? null,
      usedFallback: seed.usedFallbackStepId
    },
    res: {
      raw: res,
      fieldCount,
      fields: Object.keys(res),
      responseKeys: Object.keys(res).join(',')
    },
    trace: {
      instId: seed.instId,
      stepId: seed.stepId ?? null,
      usedFallbackStepId: seed.usedFallbackStepId,
      formVersion: seed.formVersion,
      tokenAtSend: describeTokenAtSend(seed.tokenAtSend),
      outcome: 'success',
      elapsedMs: Math.round(performance.now() - seed.traceStart),
      steps: seed.steps
    }
  };
}

/**
 * 20261014-chenweihua：构造「加载失败」的上报体，并对 401 直接给出判定结论。
 *
 * 401 的两种成因方向完全不同，结论写进 steps 后控制台日志里就能直接读，省掉人工再推一遍：
 *   ① 发包时内存无令牌 → 冷启动裸发，属前端时序（本仓 ensureTokenBeforeSend 已兜底）
 *   ② 令牌已带却被拒 → 令牌过期/被轮换，或该接口要求额外权限
 */
function buildLoadFailReport(
  seed: LoadTraceSeed,
  error: unknown
): { req: Record<string, any>; res: Record<string, any>; trace: Record<string, any> } {
  const errInfo = error as any;
  const status: number | undefined = errInfo?.response?.status;
  const backendMsg: string = errInfo?.response?.data?.msg || errInfo?.response?.data?.message || '';
  const kind = classifyLoadFailure(errInfo?.message, status);
  const elapsedMs = Math.round(performance.now() - seed.traceStart);
  seed.steps.push(`失败于 ${kind}，耗时 ${elapsedMs}ms${backendMsg ? `，后端消息：${backendMsg}` : ''}`);
  if (status === 401) {
    seed.steps.push(
      seed.tokenAtSend
        ? '→ 判定：令牌已带但被后端拒；查令牌是否过期/被轮换，或该接口是否要求额外权限'
        : '→ 判定：冷启动裸发（发包时内存无令牌），属前端时序问题，非会话失效'
    );
  }

  return {
    req: { url: '/workflow/formdata/load', error: 'load-exception' },
    res: {
      raw: null,
      error: errInfo?.message || String(error),
      httpStatus: status ?? null,
      backendMsg: backendMsg || null
    },
    trace: {
      instId: seed.instId,
      stepId: seed.stepId ?? null,
      usedFallbackStepId: seed.usedFallbackStepId,
      formVersion: seed.formVersion,
      tokenAtSend: describeTokenAtSend(seed.tokenAtSend),
      outcome: kind,
      elapsedMs,
      steps: seed.steps
    }
  };
}

const bizFormData = ref<Record<string, any>>({});
const bizFormLoaded = ref(false);
// 20261201-chenweihua：按「实例 + 步骤 + 表单清单」去重。原 Set 只认 instId，
// 实例 watch 与步骤 watch 会在 profile 回来时同时触发，同一实例连发两轮取数。
const loadedFormKeys = new Set<string>();
let loadingFormKey = '';
let loadingPromise: Promise<void> | null = null;

/**
 * 多表单（本步骤自有表单 + 共享其他步骤的表单）逐张存各自的数据，key = tabKey。
 * 共享表单引用源步骤的表单定义与数据行，与本步骤自有表单是两条独立物理数据行，共用 bizFormData 会互相串值。
 */
const bizFormDataMap = ref<Record<string, Record<string, any>>>({});
// 空对象常量：避免 initialValuesFor 每次渲染都造新引用，触发 FormCreateRenderer 的 initial-values watch
const EMPTY_FORM_DATA: Record<string, any> = markRaw(Object.freeze({}));

/**
 * 多表单下每张表单的 FormCreateRenderer 实例（key = tabKey）。tab 切换用 display-directive="show:lazy"，
 * 切走再切回输入不丢，故保存时也必须逐张读；用 Map 而非模板同名 ref（v-for 里的 ref 会被 Vue 收成数组，取值错位）。
 */
const formRenderers = new Map<string, any>();

/** 设置 / 清理指定 tab 的渲染器实例（模板里用函数式 ref，卸载时 el 为 null） */
function setFormRenderer(tabKey: string, instance: any): void {
  if (instance) formRenderers.set(tabKey, instance);
  else formRenderers.delete(tabKey);
}

/** 多表单下各 tab 的 oa-office 编辑器实例（按 tabKey 存，卸载时删掉） */
const oaOfficeRenderers = new Map<string, any>();
/** 单表单模式下的 oa-office 编辑器实例 */
const singleOaOfficeRef = ref<any>(null);

function setOaOfficeRenderer(tabKey: string, instance: any): void {
  if (instance) oaOfficeRenderers.set(tabKey, instance);
  else oaOfficeRenderers.delete(tabKey);
}

/**
 * 把本步骤所有 oa-office 文档刷盘（docx 字节 + 结构化值），detail.vue 在「手动暂存 / 提交」前调用：
 * 用户在文档里填了值但没点文档内保存，不先落库会导致流程数据与文档内容不一致；只读/挂起步骤直接跳过。
 * 多张文档并发保存，任一失败上抛，由调用方中止暂存/提交。
 */
async function flushOaOfficeForms(): Promise<void> {
  if (props.readOnly || props.holdUpStatus === 1) return;
  const targets: any[] = [...oaOfficeRenderers.values()];
  if (singleOaOfficeRef.value) targets.push(singleOaOfficeRef.value);
  const jobs: Promise<unknown>[] = [];
  targets.forEach(instance => {
    const job = instance?.saveDocument?.();
    if (job && typeof job.then === 'function') jobs.push(job);
  });
  if (!jobs.length) return;
  // 20261112-chenweihua：等全部落定再判定。用 Promise.all 的话首个失败就抛出，其它文档的
  // 保存还挂在半路——用户看到"保存失败"，库里却已有一部分文档被写进新版本，状态更难解释。
  const results = await Promise.allSettled(jobs);
  const failed = results.find(item => item.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) {
    throw failed.reason instanceof Error ? failed.reason : new Error('oa-office 文档保存失败，请重试');
  }
}

/**
 * 20261110-chenweihua：多表单渲染实例的 key。
 *
 * FormCreateRenderer 内部用 initialApplied 保证初始值只灌一次；如果切步骤时复用了同一个实例
 * （同一张表单同时在两个步骤里出现、或本步骤表单与共享表单同 ID），新数据就灌不进去，
 * 页面会停在上一步的内容。把「步骤 + 表单 + 版本」拼进 key，让不同步骤下的同一张表单各自挂载。
 */
function renderKeyFor(form: any): string {
  const cfg: any = props.profile?.formConfig;
  return `${cfg?.currentStepId || ''}|${String(form?.tabKey || '')}|${form?.formVersion ?? ''}`;
}

/**
 * 20261110-chenweihua：多表单时每张表单自己的初始值。
 * 单表单仍走 bizFormData（旧的 draft_/物理表合并结果），保持原行为不变。
 */
function initialValuesFor(form: any): Record<string, any> {
  if (formList.value.length <= 1) return bizFormData.value;
  return bizFormDataMap.value[String(form?.tabKey)] || EMPTY_FORM_DATA;
}

/**
 * 20261127-chenweihua：物理业务表读写所使用的实例 ID。
 *
 * <p>详情页通过 instanceId prop 传入路由上的实例 ID，这是权威来源；
 * 后端 profile VO 里的字段名是 instId，不是 instanceId。原实现只读
 * profile.instanceId，永远拿到 undefined，loadBizFormData 第一步就 return——
 * 物理业务表的读请求从头到尾没有发出过（后端访问日志里只有 save、没有 load），
 * 于是「暂存成功 + 刷新后表单空白」：数据其实已经在 fe_frm_* 表里，只是没读回来。</p>
 */
const tableInstId = computed(() => {
  const fromProp = props.instanceId ? String(props.instanceId).trim() : '';
  if (fromProp) return fromProp;
  const p: any = props.profile;
  // instId 是后端 VO 的字段名，instanceId 兼容历史/其它调用方
  return String(p?.instanceId || p?.instId || '').trim();
});

/** 20261201-chenweihua：同一实例切步骤要重载，切 tab 不重载；把两者拼成唯一键 */
function formLoadKey(cfg: any): string {
  const stepKey = String(cfg?.currentStepId || props.stepId || '');
  const formsKey = formList.value.map((f: any) => `${f?.tabKey}:${f?.formVersion ?? ''}`).join(',');
  return `${tableInstId.value}|${stepKey}|${formsKey}`;
}

/**
 * 20261203-chenweihua：解包后端 formdata/load 返回的 PG jsonb 包装。
 *
 * 后端 fetchLoadFormData 从 PG 物理业务表读数，jsonb 列经 JDBC 返回的是 PGobject 形态：
 *   { null: false, type: 'jsonb', value: '<json文本>' }
 * 其中 value 本身是一段 JSON 文本——字符串字段存的是带转义引号的 '"2026-12-03 00:12:50"'，
 * 不解包的话表单回填/宏控件显示会把整个包装对象或带引号文本原样展示出来。
 * 这里在数据加载入口统一解包：value 能 JSON.parse 就取解析结果，失败回退原文；
 * 非 jsonb 包装的列（普通 varchar/int 等）原样保留。
 */
function unwrapPgJsonb(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'type' in v && 'value' in v && 'null' in v) {
      const raw = (v as any).value;
      if (typeof raw === 'string') {
        try {
          out[k] = JSON.parse(raw);
        } catch {
          out[k] = raw;
        }
      } else {
        out[k] = raw;
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function loadBizFormData(): Promise<void> {
  const cfg: any = (props.profile as any)?.formConfig;
  const instId: string | undefined = tableInstId.value || undefined;
  if (!instId) return;

  // 20261110-chenweihua：多表单要逐张取数（每张表单的 formId/formVersion/步骤都可能不同），
  // 走单表单那条「只认顶层 formId」的链路会把其他表单的数据全部丢掉。
  // 放在顶层 formId 判断之前：某步骤只共享了其他步骤的表单时，顶层 formId 也可能缺失。
  if (formList.value.length > 1) {
    return loadMultiFormData(cfg, instId);
  }

  if (!cfg?.formId) return;

  // 20260724-新增：从 formList 中找真实 formId（处理共享快照的虚拟 formId）
  //   - 流程设计器的共享快照：formId 形如 share_<srcStepId>_<origFormId>
  //   - 后端 form_design 表找不到 share_ 开头的 formId → 反推成 origFormId
  // 20261110-chenweihua：改用与模板 / 多表单同一套 normalizeRealFormId，
  // 避免「模板渲染用新规则、取数用 lastIndexOf 旧规则」在源表单 ID 含下划线时解析出两张不同的表。
  const realFormId: any = normalizeRealFormId(cfg.formId);

  const key = formLoadKey(cfg);
  if (loadedFormKeys.has(key)) return;
  // 已有同一批表单在飞行中 → 复用 promise，避免 profile 回来时双 watch 连发
  if (loadingPromise && loadingFormKey === key) return loadingPromise;

  loadedFormKeys.add(key);
  loadingFormKey = key;

  const fv = cfg.formVersion;
  let version: number | undefined;
  if (fv !== undefined && fv !== null && fv !== '') {
    const n = Number.parseInt(String(fv), 10);
    if (!Number.isNaN(n)) version = n;
  }

  loadingPromise = (async () => {
    // 20260724-新增：计算"有效步骤 ID"
    //   - 共享模式（cfg.shareStepId 非空）→ stepId = shareStepId（读源步骤数据）
    //   - 独立模式（cfg.shareStepId 空）   → stepId = cfg.currentStepId
    //   - 都空 → stepId 不传（后端 fallback 'legacy'）
    // 20261014-chenweihua：轨迹快照提前到 try 外面 —— 它在「发包前」采样，且失败路径也要用；
    // 放在 try 内会被迫在 catch 里再判一次「seed 有没有值」，白白多一层分支。
    const stepId = resolveEffectiveStepId(cfg);
    const seed = seedLoadTrace({
      cfg,
      instId,
      stepId,
      // 「是否走了 legacy 兜底」与 stepId 同源，避免两处各算一次、迟早改漏一处
      usedFallbackStepId: !stepId,
      formVersion: version
    });
    try {
      // 5 秒超时，避免后端 hang 死时 UI 永远卡住
      // 简化方案：用 Promise.race 设超时（request 工具未必透传 AbortController）
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('物理业务表加载超时(5s)')), 5000)
      );

      // 20261110-chenweihua：request 是 createFlatRequest，返回 { data, error }。
      // 之前直接把扁平对象赋给 bizFormData，表单回填的数据里混进 data/error 两个键，
      // 且真正的业务字段一个都拿不到。这里必须取 data。
      const { data: res, error } = await Promise.race([
        fetchLoadFormData({
          formKey: `fd_${realFormId}`,
          formVersion: version,
          instId,
          stepId: seed.stepId
        }),
        timeoutPromise
      ]);
      if (error) {
        throw error;
      }
      if (res && typeof res === 'object') {
        // 20261203-chenweihua：jsonb 列是 PGobject 包装，回填前统一解包成真实值
        bizFormData.value = unwrapPgJsonb(res as Record<string, any>);
        bizFormLoaded.value = true;
        // 20260801-诊断上报：加载请求/响应交给 detail.vue 落控制台
        emit('diag-load', buildLoadSuccessReport(seed, { realFormId, version, res: res as Record<string, any> }));
      }
    } catch (e) {
      console.warn('[FormBody] 物理业务表加载失败（不影响 Flowable 变量 fallback）:', e);
      // 失败时不算 loaded，允许下次重试
      loadedFormKeys.delete(loadingFormKey);
      // 20260801-诊断上报：加载异常（401 的成因判定在 buildLoadFailReport 里）
      emit('diag-load', buildLoadFailReport(seed, e));
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

/**
 * 20261110-chenweihua：多表单逐张加载业务数据。
 *
 * 取数口径与单表单一致，只是把「读哪张表单、读哪一步的数据」下放到每一张：
 *   - 表单定义：用该表单项自己的 formId / formVersion（共享项后端已还原成原始表单 ID）；
 *   - 数据行：项上有 shareStepId → 读源步骤的数据行（两步骤共享同一份数据）；否则读当前步骤。
 * 全部加载完才置 bizFormLoaded，避免半加载状态被后续逻辑当成「已加载」。
 */
async function loadMultiFormData(cfg: any, instId: string): Promise<void> {
  const key = formLoadKey(cfg);
  if (loadedFormKeys.has(key)) return;
  if (loadingPromise && loadingFormKey === key) return loadingPromise;
  loadedFormKeys.add(key);
  loadingFormKey = key;

  loadingPromise = (async () => {
    await Promise.all(formList.value.map((form: any) => loadOneFormData(form, cfg, instId)));
    bizFormLoaded.value = true;
  })().finally(() => {
    loadingPromise = null;
  });

  return loadingPromise;
}

/**
 * 20261110-chenweihua：加载单张表单的业务数据（多表单场景）。
 * 单张失败只记 warn，不连累其他表单展示；也不删 loadedFormKeys，避免失败时被反复重试打爆接口。
 */
async function loadOneFormData(form: any, cfg: any, instId: string): Promise<void> {
  // 20261111-chenweihua：oa-office（type=7）没有 fd_<formId> 业务表，
  // 值与权限都由文档桥接层走 /quire 接口读写；这里跳过，避免请求空表刷 404/500。
  if (isOaOfficeType(form)) return;
  const realFormId = normalizeRealFormId(form?.formId);
  if (!realFormId) return;

  // 共享表单：shareStepId 指向源步骤，数据行归属源步骤；自有表单：读当前步骤
  const stepId = resolveEffectiveStepId({
    shareStepId: form?.shareStepId,
    currentStepId: cfg?.currentStepId
  });
  const version = parseFormVersion(form?.formVersion);

  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('物理业务表加载超时(5s)')), 5000)
    );
    const { data: res, error } = await Promise.race([
      fetchLoadFormData({ formKey: `fd_${realFormId}`, formVersion: version, instId, stepId }),
      timeoutPromise
    ]);
    if (error) throw error;
    if (res && typeof res === 'object') {
      const tabKey = String(form.tabKey);
      // 20261203-chenweihua：同单表单口径——jsonb PGobject 包装在加载入口统一解包
      bizFormDataMap.value = { ...bizFormDataMap.value, [tabKey]: unwrapPgJsonb(res as Record<string, any>) };
    }
  } catch (e) {
    console.warn('[FormBody] 表单数据加载失败（不影响其他表单）:', form?.formName || realFormId, e);
  }
}

/**
 * 20261201-chenweihua：实例、步骤、表单清单合成一个信号，替代原来两个 watch。
 * 原先实例 watch 与步骤 watch 在 profile 回来时同时触发，同一批表单连发两轮；
 * 合并后切实例/切步骤照常重载，切 tab 与 profile 刷新不重载，用户已输入的值不被覆盖。
 */
watch(
  () => formLoadKey((props.profile as any)?.formConfig),
  async key => {
    if (!tableInstId.value || formList.value.length === 0) return;
    if (loadingFormKey === key) return;
    if (loadingPromise) {
      await loadingPromise.catch(() => undefined);
    }
    if (loadedFormKeys.has(key)) return;
    // 新步骤先清干净旧数据，避免渲染实例短暂挂上上一步的值
    loadedFormKeys.clear();
    bizFormData.value = {};
    bizFormDataMap.value = {};
    bizFormLoaded.value = false;
    loadBizFormData();
  },
  { immediate: true }
);

/**
 * 20260723-新增：合并数据源。
 *
 * 优先级（高 → 低）：
 *   1. 物理业务表 bizFormData（fe_frm_<formKey>_<version>）
 *   2. Flowable draft_ 变量
 *
 * 注：FormCreateRenderer 通过 :initial-values 接收"初始值"，组件内部 form-create 库维护后续编辑。
 * mergedFormData 只在首次加载 + bizFormData 真变时重算，不会因用户输入触发重算（用户输入在 FormCreateRenderer 内部）。
 *
 * 20260723-性能修复：
 *   - 用 markRaw 标记：不让 Vue 把 modelValue 转成 reactive Proxy
 */
/**
 * 关键修复：稳定 modelValue 引用，避免 FormCreateRenderer.initial-values watch 反复触发
 *
 * 之前：computed 每次依赖变化都构造新对象 → markRaw 后返回新引用
 *   → 组件 watch modelValue 即使 shallow watch 也认为变了 → 触发 update
 *   → 用户输入的值可能被覆盖
 *
 * 现在：用 Object.freeze + cache 策略
 *   - 第一次计算后冻结 + 缓存（只有 draftFormData 第一次变化才更新）
 *   - bizFormData 加载完成后 → 重新"锁定"一次
 *
 *   这里用 ref + watch 实现"懒缓存"：
 *     - mergedFormData 是个 ref
 *     - bizFormData 变化时（首次加载）→ 更新 mergedFormData
 *     - draftFormData 变化时（Flowable draft_ 变量变化）→ 不再覆盖
 *       （bizFormData 优先级 > draftFormData）
 */
const mergedFormData = ref<Record<string, any>>(markRaw({}) as Record<string, any>);
let lastDraftSig = '';
let lastBizSig = '';
watch(
  [draftFormData, bizFormData],
  ([draft, biz]) => {
    // draftFormData 变化且 bizFormData 已加载 → 跳过（biz 优先）
    if (bizFormLoaded.value) {
      // 真正变化才更新（biz 数据加载完成后）
      // 20261110-chenweihua：签名必须带值，不能只比 key 集合。
      // 切换步骤时前后两张表单的字段名往往完全一样、只有值不同，
      // 只比 key 会判定「没变化」，mergedFormData 就一直停在上一步的数据上。
      const bizSig = biz && Object.keys(biz).length > 0 ? JSON.stringify(biz) : '';
      if (bizSig === lastBizSig) return; // 没变化，不更新 ref
      lastBizSig = bizSig;
    } else {
      // biz 没加载时，draft 变化也要更新（如路由切换到新 draft）
      const draftSig = String(draft && Object.keys(draft).sort().join(','));
      if (draftSig === lastDraftSig) return;
      lastDraftSig = draftSig;
    }
    // 合并 → markRaw + Object.freeze 双重防响应化
    const merged = markRaw(Object.freeze({ ...draft, ...biz })) as Record<string, any>;
    mergedFormData.value = merged;
  },
  { immediate: true, deep: false } // shallow 比较即可，避免 deep 性能损耗
);

/**
 * FormCreateRenderer 实例引用（用 form-create 渲染的实例）。
 * 保存数据时直接调 formCreateRendererRef.getFormData() 拿完整最新数据，
 * 字段名 100% 等于 formContent.rule[i].field（与设计器预览一致）。
 *
 * 20260801-重构：移除 DynamicForm 及其所有兜底路径。
 */
const formCreateRendererRef = ref<any>(null);

/**
 * 把任意输入值（ref / reactive Proxy / ComputedRefImpl）解包到原始对象。
 * 不依赖 vue 的 isRef/isReactive（auto-import 在某些路径下会丢），仅靠对象内部特征识别。
 */
function unwrapAny(v: any, depth = 0): any {
  if (v == null || depth > 5) return v;
  if (typeof v !== 'object') return v;
  if (v.__v_isRef === true && 'value' in v) return unwrapAny(v.value, depth + 1);
  if (v.__v_isReactive === true || v.__v_isReadonly === true) {
    const raw = toRaw(v);
    return raw === v ? v : unwrapAny(raw, depth + 1);
  }
  if ('_value' in v && 'dep' in v && 'effect' in v && 'value' in v) {
    return unwrapAny((v as any).value, depth + 1);
  }
  return v;
}

/** Vue 内部特征字段，绝不会出现在用户表单数据里 —— 兜底过滤用 */
const VUE_INTERNAL_KEYS_FOR_FORM = new Set([
  'fn',
  'setter',
  '_value',
  'dep',
  'deps',
  'depsTail',
  'flags',
  'globalVersion',
  'next',
  'effect',
  'sub',
  'subs',
  'prev',
  'ssrDirty',
  'allowRecurse',
  'isSSR'
]);

/**
 * 20260801-重构：从 FormCreateRenderer 拿最新表单数据。
 *
 * 数据流（唯一权威）：
 *   1. 优先用 FormCreateRenderer.api.formData（form-create 内部状态）
 *      → 字段名 = formContent.rule[i].field，与设计器预览 100% 一致
 *   2. 兜底用 mergedFormData（从后端 loadFormData 加载的初始值）
 *
 * 删除原 DynamicForm 相关逻辑（不再有 savedFormData 累积、resolveActiveDynamicForm、unwrapAny 等兜底路径）。
 */
/**
 * 20261110-chenweihua：取当前活动表单对应的渲染器实例。
 * 多表单用 formRenderers 按 tabKey 取（每个 tab 一个实例），单表单沿用 formCreateRendererRef。
 */
function activeRenderer(): any {
  if (formList.value.length > 1) return formRenderers.get(String(activeFormKey.value)) || null;
  return formCreateRendererRef.value;
}

/**
 * 20261110-chenweihua：取当前活动表单「已加载的初始数据」，作为渲染器数据的兜底。
 * 多表单下每张表单的已加载数据在 bizFormDataMap 里（共享表单是源步骤的数据）。
 */
function activeLoadedData(): Record<string, any> {
  if (formList.value.length > 1) {
    return bizFormDataMap.value[String(activeFormKey.value)] || EMPTY_FORM_DATA;
  }
  return mergedFormData.value || EMPTY_FORM_DATA;
}

function readFormData(): Record<string, any> {
  // 20261111-chenweihua：单表单为 oa-office 时不产出任何键值。
  // 它的值由文档桥接层直接 POST /quire/{fileId}/values，走 fd_<formId> 落库只会写脏数据。
  // 用 type 判断而不是 singleOaOfficeForm：即使 fileId 缺失（渲染降级），也不能进落库管道。
  if (formList.value.length <= 1 && isOaOfficeType(formList.value[0])) return {};
  const result: Record<string, any> = {};

  // 第 1 路（主）：FormCreateRenderer
  const renderer = activeRenderer();
  if (renderer && typeof renderer.getFormData === 'function') {
    try {
      const fcData = renderer.getFormData();
      if (fcData && typeof fcData === 'object' && Object.keys(fcData).length > 0) {
        Object.assign(result, fcData);
      }
    } catch (e) {
      console.warn('[FormBody] readFormData: FormCreateRenderer.getFormData() 异常, e=', e);
    }
  }

  // 第 2 路（兜底）：已加载的业务数据（用户还没碰过的字段用它补全）
  const loaded = activeLoadedData();
  for (const k of Object.keys(loaded)) {
    if (k.startsWith('__v_')) continue;
    if (VUE_INTERNAL_KEYS_FOR_FORM.has(k)) continue;
    // 只有当 result 里没这个 key 时才用已加载的值（FormCreateRenderer 用户输入优先）
    if (!(k in result)) {
      result[k] = loaded[k];
    }
  }

  // 调试日志：每次 readFormData 都打印最终汇总（避免重复）
  const sig = Object.keys(result).sort().join(',');
  if (sig !== _lastReadSig) {
    _lastReadSig = sig;
  }

  return result;
}

// 20260728-调试：去重标记
let _lastReadSig = '';

/** 多表单保存时的单张表单落库信息（detail.vue 按此逐张调用 saveFormData） */
interface FormDataEntry {
  tabKey: string;
  formId: string;
  formVersion?: number;
  currentStepId?: string;
  shareStepId?: string;
  data: Record<string, any>;
}

/**
 * 20261110-chenweihua：逐张收集所有表单的数据（本步骤自有表单 + 共享其他步骤的表单）。
 *
 * 必须逐张保存的原因：流程配置是「每个步骤单独配置」，同一张步骤配置里可以同时有
 * 自己绑定的表单和共享来的表单，它们在物理业务表里是各自独立的数据行。
 * 只保存默认表单会让其他表单填的内容直接丢掉。
 *
 * 共享表单的数据行属于源步骤：这里把该项自己的 shareStepId 带出去，
 * 保存时后端按 shareStepId 写源步骤行，等于两个步骤共用同一份数据（不复制）。
 *
 * 单表单返回空数组：让 detail.vue 继续走原来的单表单链路（含 draft_ 兜底、诊断上报），
 * 避免为了多表单把已验证过的单表单路径一起改掉。
 */
function readFormDataList(): FormDataEntry[] {
  const cfg: any = props.profile?.formConfig;
  const list = formList.value;
  if (list.length <= 1) return [];

  return (
    list
      .map((form: any) => ({ form, formId: normalizeRealFormId(form?.formId) }))
      // 20261111-chenweihua：oa-office（type=7）不在 fd_<formId> 业务表里，
      // 不能进入批量落库列表，否则会给 oaq_ 前缀的虚拟表单建表/写脏行。
      .filter(item => Boolean(item.formId) && !isOaOfficeType(item.form))
      .map(({ form, formId }) => {
        const tabKey = String(form.tabKey);
        const loaded = bizFormDataMap.value[tabKey] || EMPTY_FORM_DATA;
        let edited: Record<string, any> = EMPTY_FORM_DATA;
        const renderer = formRenderers.get(tabKey);
        if (renderer && typeof renderer.getFormData === 'function') {
          try {
            edited = (renderer.getFormData() as Record<string, any>) || EMPTY_FORM_DATA;
          } catch (e) {
            // 单张渲染器异常时退回已加载数据，不影响其他表单保存
            console.warn('[FormBody] readFormDataList 读取表单失败:', tabKey, e);
          }
        }
        return {
          tabKey,
          formId,
          formVersion: parseFormVersion(form.formVersion),
          currentStepId: resolveEffectiveStepId({ currentStepId: cfg?.currentStepId }),
          shareStepId: form?.shareStepId ? String(form.shareStepId).trim() || undefined : undefined,
          // 用户编辑优先（有渲染器时），没渲染过的字段用已加载的数据补全
          data: { ...loaded, ...edited }
        };
      })
  );
}

/**
 * 20261127-chenweihua：汇总所有已渲染表单的「字段名 → 中文标题」。
 *
 * <p>为什么必须从渲染器取而不是读 profile.formConfig：字段规则在多数实例里是
 * FormCreateRenderer 运行时从后端拉取的，formConfig 上没有 rules；
 * 只有渲染器手里的 rule 才是"页面上真正显示的那个中文标题"。</p>
 *
 * <p>多表单时逐个 tab 的渲染器合并（字段名不重复，重复时后写覆盖前写，值相同无影响）。</p>
 */
function readFieldLabels(): Record<string, string> {
  const out: Record<string, string> = {};
  const renderers: any[] =
    formList.value.length > 1 ? Array.from(formRenderers.values()) : [formCreateRendererRef.value];
  for (const renderer of renderers) {
    if (!renderer || typeof renderer.getFieldLabels !== 'function') continue;
    try {
      Object.assign(out, renderer.getFieldLabels() || {});
    } catch (e) {
      console.warn('[FormBody] getFieldLabels 失败:', e);
    }
  }
  return out;
}

/**
 * 20261202-chenweihua：按表单分组的「字段名 → 中文标题」。
 *
 * <p>多表单时逐个 tab 的渲染器单独收集，并带上该表单的 formName，供操作日志在
 * 多表单场景下标明字段变更属于哪张表单；单表单取该表单项的 formName（formConfig 顶层名兜底）。
 * oa-office（type=7）没有 form-create 渲染器，自然被跳过。</p>
 */
function readFieldLabelGroups(): { formName: string; labels: Record<string, string> }[] {
  const list = formList.value;
  if (list.length > 1) {
    const out: { formName: string; labels: Record<string, string> }[] = [];
    for (const form of list) {
      const renderer = formRenderers.get(String(form.tabKey));
      if (!renderer || typeof renderer.getFieldLabels !== 'function') continue;
      try {
        out.push({
          formName: String(form.formName || form.formId || ''),
          labels: renderer.getFieldLabels() || {}
        });
      } catch (e) {
        console.warn('[FormBody] getFieldLabels 失败:', form.tabKey, e);
      }
    }
    return out;
  }
  return [
    {
      formName: String(list[0]?.formName || (props.profile as any)?.formConfig?.formName || ''),
      labels: readFieldLabels()
    }
  ];
}

/**
 * 20261203-chenweihua：合并各渲染器的「字段名 → {选项值 → 选项文字}」映射（单表单口径）。
 * 同字段出现在多个渲染器（罕见）时选项合并，重复键后写的覆盖先写的。
 */
function readFieldOptionMaps(): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  const renderers: any[] =
    formList.value.length > 1 ? Array.from(formRenderers.values()) : [formCreateRendererRef.value];
  for (const renderer of renderers) {
    if (renderer && typeof renderer.getFieldOptionMaps === 'function') {
      try {
        for (const [field, map] of Object.entries(renderer.getFieldOptionMaps() || {})) {
          out[field] = { ...(out[field] || {}), ...(map as Record<string, string>) };
        }
      } catch (e) {
        console.warn('[FormBody] getFieldOptionMaps 失败:', e);
      }
    }
  }
  return out;
}

/**
 * 20261203-chenweihua：按表单分组的「字段名 → {选项值 → 选项文字}」。
 * 结构与 readFieldLabelGroups 一致：多表单逐 tab 收集（渲染器缺失/失败跳过）；
 * 单表单返回一组合并映射（formName 不需要，日志前缀走 labelGroups）。
 */
function readFieldOptionGroups(): { formName: string; optionMaps: Record<string, Record<string, string>> }[] {
  const list = formList.value;
  if (list.length > 1) {
    const out: { formName: string; optionMaps: Record<string, Record<string, string>> }[] = [];
    for (const form of list) {
      const renderer = formRenderers.get(String(form.tabKey));
      if (renderer && typeof renderer.getFieldOptionMaps === 'function') {
        try {
          out.push({
            formName: String(form.formName || form.formId || ''),
            optionMaps: renderer.getFieldOptionMaps() || {}
          });
        } catch (e) {
          console.warn('[FormBody] getFieldOptionMaps 失败:', form.tabKey, e);
        }
      }
    }
    return out;
  }
  return [{ formName: '', optionMaps: readFieldOptionMaps() }];
}

/** 暴露给父组件的方法（供 detail.vue 的 savedraft 调用） */
defineExpose({
  /**
   * 获取当前活动表单的数据。
   * detail.vue savedraft() 通过 formBodyRef.value?.getFormData() 调用。
   * 返回值是普通 JS 对象，可直接 JSON.stringify，无需再解 Proxy。
   */
  getFormData: () => readFormData(),
  /**
   * 20261110-chenweihua：获取全部表单数据（仅多表单有值，单表单返回空数组）。
   * 每项自带 formId/formVersion/currentStepId/shareStepId，父组件据此逐张落库。
   */
  getFormDataList: () => readFormDataList(),
  /**
   * 20261127-chenweihua：字段名 → 中文标题（操作日志「表单字段变更」用）。
   */
  getFieldLabels: () => readFieldLabels(),
  /**
   * 20261202-chenweihua：按表单分组的字段标题（多表单日志标明字段属于哪张表单用）。
   */
  getFieldLabelGroups: () => readFieldLabelGroups(),
  /**
   * 20261203-chenweihua：按表单分组的「字段名 → {选项值 → 选项文字}」映射
   * （下拉类字段操作日志转中文选项文字用）。
   */
  getFieldOptionGroups: () => readFieldOptionGroups(),
  /**
   * 20261202-chenweihua：取「进入当前步骤时从后端加载的原始表单数据」（不含用户编辑）。
   * 多表单合并各 tab 的 bizFormDataMap；单表单用 mergedFormData（已含 draft_ 变量兜底）。
   * 供 detail.vue 初始化操作日志 diff 基线：基线必须等于加载值而不是空对象，
   * 否则首次暂存/提交会把所有有值字段记成"新增"，子表单整组只剩 Array(n) 摘要。
   */
  getLoadedFormData: (): Record<string, any> => {
    if (formList.value.length > 1) {
      const out: Record<string, any> = {};
      for (const loaded of Object.values(bizFormDataMap.value)) {
        Object.assign(out, loaded || {});
      }
      return out;
    }
    return { ...(mergedFormData.value || {}) };
  },
  /** 20261112-chenweihua：暂存/提交前刷盘 oa-office 文档（见函数注释） */
  flushOaOfficeForms: () => flushOaOfficeForms()
});
</script>

<template>
  <div class="wf-body">
    <!-- 表单区 -->
    <div
      v-if="!hideFormFlag"
      class="wf-blockss"
      :style="{ width: formWith > 0 ? `${formWith}px` : '100%', margin: formWith > 0 ? '0 auto' : '' }"
    >
      <div class="wf-frmbody">
        <!-- 20260720-修复：profile.formConfig.formList 多表单时用 tabs 切换；单表单时降级渲染 -->
        <div v-if="(formList?.length ?? 0) > 1" class="wf-form-area">
          <!--
            20261110-chenweihua：多表单时 tab 条本身就是「表单标题栏」，
            这里不再重复渲染同名标题（旧实现标题 + tab 会各出现一次表名）；
            步骤配置里取消勾选 PC 时，整条 tab 头部一起隐藏，默认表单仍照常渲染。
          -->
          <NTabs
            v-model:value="activeFormKey"
            class="wf-form-tabs"
            :class="[{ 'wf-form-tabs--no-title': !pcFormTitleShowFlag }]"
            type="line"
            animated
            display-directive="show:lazy"
          >
            <NTabPane
              v-for="form in formList ?? []"
              :key="form.tabKey"
              :name="form.tabKey"
              :tab="form.formName || form.formId"
            >
              <!--
                20261110-chenweihua：同一配置里可能同时有「本步骤自己的表单」和「共享其他步骤的表单」，
                它们都是本步骤的表单，必须全部可渲染、可编辑。
                  - 每个 tab 一个独立实例（函数式 ref 存 Map），保存时逐张读取，否则只保存当前 tab；
                  - initial-values 按 tab 各给各的：共享表单显示的是源步骤的数据，不能和自有表单共用一个对象。
              -->
              <!--
                20261111-chenweihua：oa-office 表单（type=7）走同源 iframe 文档编辑器；
                与同步骤的普通表单各占一个 tab，互不影响。
              -->
              <OaOfficePreview
                v-if="isOaOfficeForm(form)"
                :ref="el => setOaOfficeRenderer(String(form.tabKey), el)"
                :file-id="String(form.fileId)"
                :file-name="form.fileName || form.formName || ''"
                :mode="oaOfficeMode"
                height="calc(100vh - 240px)"
                :definition-id="definitionId"
                :proc-version="procVersion"
                :step-id="stepId"
                :model-key="modelKey"
                :inst-id="instanceId"
              />
              <FormCreateRenderer
                v-else-if="normalizeRealFormId(form.formId)"
                :key="renderKeyFor(form)"
                :ref="el => setFormRenderer(String(form.tabKey), el)"
                :form-id="normalizeRealFormId(form.formId)"
                :form-version="form.formVersion"
                :rules="form.rules || (form.formConfig && (form.formConfig as any).rules)"
                :options="form.options || (form.formConfig && (form.formConfig as any).options)"
                :initial-values="initialValuesFor(form)"
                :read-only="readOnly || holdUpStatus === 1"
              />
            </NTabPane>
          </NTabs>
        </div>
        <!--
 20260801-重构：单表单渲染
             - formType=system → iframe（沙箱防 XSS）
             - 其他（custom）→ FormCreateRenderer（form-create 运行时，100% 对齐设计器预览）
        -->
        <!--
          20261111-chenweihua：单表单且绑的是 oa-office 时，渲染文档编辑器而不是 form-create。
          必须排在 profile.formConfig 之前：后端可能把它塞进 formConfig，但那不是 form-create 结构。
        -->
        <div v-else-if="singleOaOfficeForm" class="wf-form-area">
          <div v-if="pcFormTitleShowFlag" class="wf-form-title">
            {{ singleOaOfficeForm.formName || singleOaOfficeForm.fileName || '业务表单' }}
          </div>
          <OaOfficePreview
            ref="singleOaOfficeRef"
            :file-id="String(singleOaOfficeForm.fileId)"
            :file-name="singleOaOfficeForm.fileName || singleOaOfficeForm.formName || ''"
            :mode="oaOfficeMode"
            height="calc(100vh - 240px)"
            :definition-id="definitionId"
            :proc-version="procVersion"
            :step-id="stepId"
            :model-key="modelKey"
            :inst-id="instanceId"
          />
        </div>
        <div v-else-if="profile?.formConfig" class="wf-form-area">
          <div v-if="pcFormTitleShowFlag" class="wf-form-title">
            {{ profile?.formConfig?.formName || '业务表单' }}
          </div>
          <iframe
            v-if="profile?.formConfig?.formType === 'system' && safeFormUrl(profile.formConfig.formUrl)"
            :src="safeFormUrl(profile.formConfig.formUrl)"
            style="width: 100%; min-height: 600px; border: none; border-radius: 6px"
            title="系统表单"
            sandbox="allow-scripts allow-forms allow-same-origin"
            referrerpolicy="no-referrer"
            @error="onSystemFormError"
          />
          <FormCreateRenderer
            v-else-if="
              profile?.formConfig?.formId &&
              (profile?.formConfig?.formType !== 'system' || !safeFormUrl(profile.formConfig.formUrl))
            "
            ref="formCreateRendererRef"
            :key="`${(profile?.formConfig as { currentStepId?: string | number } | undefined)?.currentStepId || ''}|${normalizeRealFormId(profile.formConfig.formId)}|${profile.formConfig.formVersion ?? ''}`"
            :form-id="normalizeRealFormId(profile.formConfig.formId)"
            :form-version="profile.formConfig.formVersion"
            :rules="(profile.formConfig as any).rules"
            :options="(profile.formConfig as any).options"
            :initial-values="bizFormData"
            :read-only="readOnly || holdUpStatus === 1"
          />
          <NEmpty v-else description="该流程无关联表单配置（formId 为空）" />
        </div>
        <NEmpty v-else description="暂无表单" />
      </div>

      <!-- 20260720-新增：拼接表渲染（对齐旧前端 getFlowPJ / splicingData） -->
      <div
        v-if="!hideFormFlag && safeSplicingList.length > 0"
        class="wf-blockss"
        :style="{ width: formWith > 0 ? `${formWith}px` : '100%', margin: formWith > 0 ? '0 auto' : '' }"
      >
        <div v-for="(sp, spIdx) in safeSplicingList" :key="spIdx" class="wf-splicing">
          <div class="wf-capt">
            <span style="padding-left: 6px">{{ sp.label || sp.tableName || '拼接数据' }}</span>
          </div>
          <div class="wf-padten">
            <table class="wf-splicing-table">
              <thead>
                <tr>
                  <th
                    v-for="col in sp.columns || []"
                    :key="col.field"
                    :style="{ width: (col.width || 120) + 'px', textAlign: col.align || 'left' }"
                  >
                    {{ col.label || col.field }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, rIdx) in sp.rows || []" :key="rIdx">
                  <td v-for="col in sp.columns || []" :key="col.field" :style="{ textAlign: col.align || 'left' }">
                    {{ row[col.field] ?? '' }}
                  </td>
                </tr>
                <tr v-if="!sp.rows || sp.rows.length === 0">
                  <td :colspan="(sp.columns || []).length || 1" class="wf-splicing-empty">暂无数据</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <!-- 公共附件区 -->
    <!--
      20261112-chenweihua：严格按步骤设置里的「显示公共附件」开关控制。
      原条件是 (showPublicAttFlag || 附件数>0)，导致不勾选时只要已有附件仍然显示，开关形同虚设。
    -->
    <div
      v-if="showPublicAttFlag && !(isReadOnlyState && safeAttachmentList.length === 0)"
      class="wf-blockss"
      :class="{ 'wf-print-hide': safeAttachmentList.length === 0 }"
      :style="{
        width: publicFileWith > 0 ? `${publicFileWith}px` : '100%',
        margin: publicFileWith > 0 ? '0 auto' : ''
      }"
    >
      <div class="wf-capt">
        <!--
 20260803-美化 v4：标题"公共附件"加 white-space: nowrap 强制不换行；同时改为 inline-flex + line-height: 1
             与 .wf-upload-link 保持一致的盒模型，确保 vertical-align 完全对齐（不再因 baseline 错位产生 4px top 偏差）。
-->
        <span style="padding-left: 6px; white-space: nowrap; display: inline-flex; align-items: center; line-height: 1">
          公共附件
        </span>
        <!--
 20260803-美化 v2：按用户要求，"添加附件"改为紧挨标题居左（不再靠右），按钮与标题同行。
             上传组件：仅在非只读 + 当前步骤显示 + 未挂起 时显示。
             20261110-chenweihua：非受控 NUpload + custom-request，上传成功后通过
             upload-finished 事件交给 detail.vue 入库，不再从 fileList 回读（受控模式会丢状态）。
-->
        <NUpload
          v-if="canEditStepData"
          multiple
          :action="uploadUrl"
          :show-file-list="false"
          :custom-request="(opt: any) => handleUpload(opt, 'public')"
        >
          <a class="wf-upload-link">
            <AttachIcon />
            添加附件
          </a>
        </NUpload>
        <span v-if="uploadingCount > 0" class="wf-uploading">上传中…</span>
        <span
          class="wf-Afold"
          role="button"
          tabindex="0"
          @click="emit('toggle-public-att')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <Icon :icon="publicAttUnfold ? foldUp : foldDown" aria-hidden="true" />
        </span>
      </div>
      <div v-if="publicAttUnfold" class="wf-padten">
        <!-- 附件列表 -->
        <div class="wf-accessory">
          <div v-for="att in safeAttachmentList" :key="att.id" class="wf-att-item">
            <!--
 20261202-chenweihua：data-no-file-preview 让全局自动预览拦截跳过本链接，
                 点击统一走 previewAtt 单通道（见 previewAtt 注释） 
-->
            <a
              :href="attUrl(att) || 'javascript:;'"
              target="_blank"
              data-no-file-preview
              @click="previewAtt($event, att)"
            >
              <AttachIcon />
              <span class="wf-att-name">
                {{ attName(att) + '(' + (att.username || '-') + ' ' + (att.uploadtime || '-') + ')' }}
              </span>
            </a>

            <!-- 下载按钮 -->
            <a class="wf-att-action" title="下载" @click="downloadAtt(att)">
              <Icon icon="material-symbols:download" aria-hidden="true" />
            </a>

            <!-- 删除按钮：仅非只读 + 当前步骤 + 未挂起 时显示 -->
            <a v-if="canEditStepData" class="wf-att-action wf-att-danger" title="删除" @click="removeAtt(att)">
              <Icon icon="material-symbols:close" aria-hidden="true" />
            </a>

            <!-- 已读 -->
            <a v-if="att.read" class="wf-att-action" title="已阅" @click="readAtt(att)">
              <Icon icon="material-symbols:drafts" aria-hidden="true" />
            </a>

            <!-- 编辑 -->
            <a v-if="att.edit" class="wf-att-action" title="编辑" @click="editAtt(att)">
              <Icon icon="material-symbols:edit" aria-hidden="true" />
            </a>
          </div>
          <NEmpty v-if="!safeAttachmentList.length && readOnly" description="暂无附件" size="small" />
        </div>
      </div>
    </div>

    <!-- 相关数据区 -->
    <!--
      20261112-chenweihua：严格按步骤设置里的「显示相关数据」开关控制。
      原条件是 (showRelatedDataFlag || 数据数>0)，不勾选时已有数据仍会显示，开关不生效。
    -->
    <div
      v-if="showRelatedDataFlag && !(isReadOnlyState && safeRelatedDataList.length === 0)"
      class="wf-blockss"
      :class="{ 'wf-print-hide': safeRelatedDataList.length === 0 }"
    >
      <div class="wf-capt">
        <!--
 20260803-美化 v4：标题"相关数据"加 white-space: nowrap 强制不换行；同时改为 inline-flex + line-height: 1
             与 .wf-upload-link 保持盒模型一致，确保完全水平对齐。
-->
        <span style="padding-left: 6px; white-space: nowrap; display: inline-flex; align-items: center; line-height: 1">
          相关数据
        </span>
        <!--
 20260803-美化 v2：按用户要求，"添加相关数据"改为紧挨标题居左（不再靠右），按钮与标题同行。
             原位置在 wf-padten 内会占用正文落点（影响空格等视觉），升级到 header 行更平衡。
             折叠按钮放在最右侧依然可点。
-->
        <a v-if="canEditStepData" class="wf-upload-link" @click="emit('add-relevant-data')">
          <Icon icon="material-symbols:add" aria-hidden="true" />
          添加相关数据
        </a>
        <span
          class="wf-Afold"
          role="button"
          tabindex="0"
          @click="emit('toggle-relevant-data')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <Icon :icon="relevantDataUnfold ? foldUp : foldDown" aria-hidden="true" />
        </span>
      </div>
      <div v-if="relevantDataUnfold" class="wf-padten">
        <div v-for="(item, idx) in safeRelatedDataList" :key="idx" class="wf-related-item">
          <NTag type="info" size="small">{{ item.moduleName }}</NTag>
          <div v-if="item.dataContent" class="wf-related-content" v-html="sanitizeRichTextHtml(item.dataContent)"></div>
          <!-- 删除按钮：仅待办时显示 -->
          <a
            v-if="canEditStepData"
            class="wf-att-action wf-att-danger"
            style="margin-left: 8px"
            title="删除"
            @click="emit('remove-relevant-data', idx)"
          >
            <Icon icon="material-symbols:close" aria-hidden="true" />
          </a>
        </div>
        <NEmpty v-if="!safeRelatedDataList.length" description="暂无相关数据" size="small" />
      </div>
    </div>

    <!-- 意见反馈列表 -->
    <div
      v-if="showOpinionListSection"
      class="wf-blockss"
      :class="{ 'wf-print-hide': safeOpinionList.length === 0 }"
      :style="{ width: opinionWith > 0 ? `${opinionWith}px` : '100%', margin: opinionWith > 0 ? '0 auto' : '' }"
    >
      <div class="wf-capt">
        <span style="padding-left: 6px">意见反馈</span>
        <span
          class="wf-Afold"
          role="button"
          tabindex="0"
          @click="emit('toggle-opinion-list')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <Icon :icon="opinionListUnfold ? foldUp : foldDown" aria-hidden="true" />
        </span>
      </div>
      <div v-if="opinionListUnfold" class="wf-padten wf-padten--opi-list">
        <!-- 20261110-chenweihua：外层的 showOpinionListSection 已保证列表非空，"暂无意见"空态不再需要 -->
        <div v-for="opi in safeOpinionList" :key="opi.id" class="wf-opi-item">
          <div class="wf-opi-header">
            <!-- 20261110-chenweihua：没有头像就不渲染 img（不再用默认头像占位） -->
            <img
              v-if="avatarSrc(opi.photo)"
              :src="avatarSrc(opi.photo)"
              class="wf-opi-avatar"
              alt=""
              @error="onAvatarError"
            />
            <div class="wf-opi-userinfo">
              <span class="wf-opi-name">{{ opi.username }}</span>
              <!-- 20261110-chenweihua：公司 · 部门 · 职位，缺哪段就不显示哪段 -->
              <span v-if="orgLabel(opi)" class="wf-opi-dept">{{ orgLabel(opi) }}</span>
            </div>
            <div class="wf-opi-times">
              <span class="wf-fldlbl">开始时间: {{ formatDate(opi.startime) }}</span>
              <span class="wf-fldlbl">提交时间: {{ formatDate(opi.postime) }}</span>
              <span class="wf-fldlbl">耗时: {{ opi.spendTime || '-' }}</span>
            </div>
            <!--
 20261126-chenweihua：盖章/状态行并入头部行，靠右上角显示（样式见 .wf-opi-meta），
                 不再单独占一行，节省纵向空间 
-->
            <div class="wf-opi-meta">
              <!-- 20261110-chenweihua：提交时选择了同意/不同意，列表按「盖章」样式展示 -->
              <span
                v-if="getApprovalResultKind(opi.approvalResult)"
                class="wf-opi-stamp"
                :class="`wf-opi-stamp--${getApprovalResultKind(opi.approvalResult)}`"
              >
                {{ getApprovalResultText(opi.approvalResult) }}
              </span>
              <span class="wf-opi-force">{{ getForceStatusText(opi.forceStatus) }}</span>
              <span class="wf-opi-type">{{ getOpinionTypeText(opi.opinionType) }}</span>
            </div>
          </div>

          <div v-if="showEvaluate" class="wf-opi-rate">
            <span class="wf-fldlbl">效率值:</span>
            <NRate :value="opi.starNum || 0" :size="12" readonly />
            <span class="wf-fldlbl" :style="getStarAliasColorStyle(opi.starAliasColor)">{{ opi.starAlias }}</span>
          </div>

          <div class="wf-opi-content">
            <!--
 20260729-改造：意见内容可能是富文本 HTML（Tiptap 编辑的），也可能是旧数据纯文本。
                 - 含 HTML 标签（'<'）→ v-html 渲染富文本格式
                 - 否则 → v-text 纯文本（防御 XSS）
-->
            <span v-if="opi.content && opi.content.includes('<')" v-html="sanitizeRichTextHtml(opi.content)" />
            <span v-else>{{ opi.content }}</span>
          </div>

          <!-- 意见附件 -->
          <div v-if="opi.attachments && opi.attachments.length > 0" class="wf-opi-attachments">
            <span style="font-weight: bold">附件:</span>
            <div v-for="att in opi.attachments" :key="att.id" class="wf-opi-att-item">
              <!-- 20261202-chenweihua：与公共附件同口径，单通道预览，避免双开 -->
              <a
                :href="attUrl(att) || 'javascript:;'"
                target="_blank"
                data-no-file-preview
                @click="previewAtt($event, att)"
              >
                <!-- 20261110-chenweihua：内联 SVG 图标，避免 iconify 数据未就绪时渲染空图 -->
                <AttachIcon />
                {{ attName(att) }}
              </a>
            </div>
          </div>

          <!-- 意见签名图 -->
          <div v-if="opi.autographPhoto" class="wf-opi-autograph">
            <img :src="avatarSrc(opi.autographPhoto)" alt="签名" @error="onAvatarError" />
          </div>
        </div>
      </div>
    </div>

    <!-- 意见编辑区 -->
    <!--
      20261111-chenweihua：意见编辑区整块不参与打印（wf-print-hide 只在 @media print 生效，
      屏幕上照常显示）。历史意见列表在下面独立的区块里，有数据才渲染，不需要额外判断。
    -->
    <div
      v-if="showOpinionEditSection"
      class="wf-blockss wf-print-hide"
      :style="{ width: opinionWith > 0 ? `${opinionWith}px` : '100%', margin: opinionWith > 0 ? '0 auto' : '' }"
    >
      <div class="wf-capt">
        <span style="padding-left: 10px">意见反馈</span>
        <span
          class="wf-Afold"
          role="button"
          tabindex="0"
          @click="emit('toggle-opinion-edit')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <Icon :icon="opinionEditUnfold ? foldUp : foldDown" aria-hidden="true" />
        </span>
      </div>
      <div v-if="opinionEditUnfold" class="wf-padten wf-padten--opi-edit">
        <!--
 20260729-改造：意见输入框改用 RichTextEditor（基于 Tiptap 的富文本编辑器），
             支持粗体/斜体/标题/列表/链接/图片/表格/高亮/对齐等格式。
             v-model 双向绑定 opinionTxt，emit 出去的是 HTML 字符串。
-->
        <RichTextEditor
          :model-value="opinionTxt"
          :readonly="readOnly"
          :height="180"
          placeholder="请输入意见（支持富文本格式）"
          style="margin-bottom: 8px"
          @update:model-value="emit('update:opinionTxt', $event)"
        />

        <!-- 操作行 -->
        <div class="wf-opi-edit-actions">
          <div class="wf-opi-edit-left">
            <!--
 20261110-chenweihua：附件列表统一交给 NUpload 自带的文件列表渲染（与父级已选附件同源），
             不再额外渲染 NTag 标签（同一份文件会重复出现两次）。
             :file-list 受控绑定父级 fileList —— 上传成功由父级写入，提交意见后父级清空，
             列表随之清空，不会残留上一次提交的附件；点删除按钮同步通知父级移除。
-->
            <NUpload
              multiple
              :action="uploadUrl"
              :file-list="opinionUploadFiles"
              :custom-request="(opt: any) => handleUpload(opt, 'opinion')"
              @remove="onOpinionFileRemove"
            >
              <NButton size="small">
                <template #icon>
                  <AttachIcon />
                </template>
                附件
              </NButton>
            </NUpload>
            <span v-if="uploadingCount > 0" class="wf-uploading">上传中…</span>
          </div>

          <div class="wf-opi-edit-right">
            <!--
 20260721-修复：同意/不同意用 NRadioGroup 互斥，避免多选导致后端取首项错误。
                showAgree=true 时单选，否则按字符串写入（1=同意 / 2=不同意）。
-->
            <template v-if="showAgree">
              <NRadioGroup
                :value="safeApprovalResult.length > 0 ? String(safeApprovalResult[0]) : null"
                style="margin-right: 8px"
                @update:value="(v: string) => emit('update:approvalResult', v ? [Number(v)] : [])"
              >
                <NRadio value="1">同意</NRadio>
                <NRadio value="2">不同意</NRadio>
              </NRadioGroup>
            </template>

            <span style="padding: 0 8px">我的意见</span>
            <NSelect
              v-if="showQuick"
              placeholder="请选择快速意见"
              :options="quickOpinionOptions"
              style="width: 200px"
              clearable
              @update:value="emit('quick-opinion-select', $event)"
            />

            <NButton type="primary" size="small" style="margin-left: 8px" @click="emit('submit-opinion')">
              提交意见
            </NButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wf-body {
  width: 100%;
}

.wf-blockss {
  margin-bottom: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
}

.wf-capt {
  display: flex;
  align-items: center;
  height: 40px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
  border-radius: 6px 6px 0 0;
  font-size: 14px;
  font-weight: 500;
  padding-right: 12px;
  /* 20260803-美化 v3：标题与按钮必须同一行，禁止 flex 子元素换行（否则窄屏时按钮会被挤到下一行） */
  flex-wrap: nowrap;
  /* 20260803-美化 v4：让 NUpload 包裹层（n-upload）和触发器（n-upload-trigger）的高度彻底等于标题高度，
     避免 4px top 偏差。n-upload-trigger 默认是 inline-flex 但行高会被父级样式继承。 */
  line-height: 1;
}

.wf-capt .n-upload {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

.wf-capt .n-upload-trigger {
  display: inline-flex;
  align-items: center;
  line-height: 1;
  min-height: auto;
}

/* 20260803-美化 v5：彻底隐藏 NUpload 内部渲染的文件列表（.n-upload-file-list / .n-upload-file）。
   自定义上传（custom-request）模式下虽然 props 设了 :show-upload-list="false"，但 NUpload 内部仍可能
   渲染出文件列表元素（progress / 状态 / 名称等）出现在 wf-capt 这一行，污染标题行视觉。
   我们的统一做法：上传成功的文件项由 detail.vue 调 addattach 入库 + loadAttachments 重新拉取，渲染到
   下方 wf-padten (v-for att in safeAttachmentList) — 所以这里必须 100% 禁止内部列表渲染。 */
.wf-capt .n-upload-file-list,
.wf-capt .n-upload-file {
  display: none !important;
}

.wf-Afold {
  margin-left: auto;
  cursor: pointer;
  padding: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.wf-Afold:hover {
  background: var(--fill-3);
  border-radius: 4px;
}

.wf-padten {
  padding: 12px 16px;
}

// 表单区
.wf-frmbody {
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  /* 20261126-chenweihua：表单区四周留白——上下 8px、左右 8px（原上下 12px 按需求收紧） */
  padding: 8px;
}

.wf-form-area {
  /* 20261110-chenweihua：表单区域自身不加纵向留白，避免与外层块容器的间距叠加 */
  padding: 0;
}

/* 20261110-chenweihua：意见列表容器（.wf-body 第 4 个块）——上下不留白，左右 12px */
.wf-padten--opi-list {
  padding: 0 12px;
}

/* 20261110-chenweihua：意见编辑区容器（.wf-body 第 5 个块）——四周 6px */
.wf-padten--opi-edit {
  padding: 6px;
}

/* 20261110-chenweihua：多表单时 tab 条即表单标题栏；未勾选 PC 时只隐藏头部，表单内容照常渲染 */
.wf-form-tabs--no-title :deep(.n-tabs-nav) {
  display: none;
}

/* 20261110-chenweihua：tab 条固定 35px 高，表单名长短不一时高度不再跳动（只作用于多表单 tab，不影响其它 NTabs） */
.wf-form-tabs :deep(.n-tabs-nav-scroll-content) {
  height: 35px;
}

/* 20261111-chenweihua：tab 之间的占位缩到 15px（默认 32px 过宽），只作用于多表单 tab */
.wf-form-tabs :deep(.n-tabs-tab-pad) {
  width: 15px;
}

/* 20261110-chenweihua：tab 内容区上下各 8px，拉开与 tab 条/底部按钮的距离（只作用于多表单 tab） */
.wf-form-tabs :deep(.n-tab-pane) {
  padding-top: 8px;
  padding-bottom: 8px;
}

.wf-form-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  padding: 8px 0;
  border-bottom: 1px solid #f3f4f6;
  margin-bottom: 12px;
}

// 附件区
.wf-upload-link {
  // 20260803-美化：标题行内的"添加附件/添加相关数据"按钮默认蓝色，与主按钮色调一致，
  // 同时和"操作按钮"等区分(那些是绿/橙等色)。鼠标悬停不变色让人明确知道是链接。
  color: #3b82f6;
  text-decoration: none;
  font-size: 13px;
  // 20260803-美化 v4：让按钮本身高度和标题字号高度完全一致（20px），消除 baseline 错位产生 4px top 偏差。
  // 之前 top=165 vs 161 那 4px 差距就是因为 a 是 inline-flex（baseline=内容底），span 是普通文本（baseline=字符底）。
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.wf-upload-link:hover {
  color: rgb(var(--primary-color));
}

/* 20261110-chenweihua：上传中提示 —— custom-request 隐藏了 NUpload 列表，必须给出可见反馈 */
.wf-uploading {
  margin-left: 6px;
  font-size: 12px;
  color: #f59e0b;
}

.wf-accessory {
  padding: 12px 4px 0 0;
}

.wf-att-item {
  padding: 10px 4px;
  border-bottom: 1px solid #f3f4f6;
  display: flex;
  align-items: center;
  /* 20261111-chenweihua：附件项强制单行；图标+文件名与下载/删除按钮紧挨着排，不把按钮推到最右 */
  flex-wrap: nowrap;
  gap: 8px;
}

/* 20261111-chenweihua：文件名行改成 inline-flex —— 图标与文件名严格同一行且垂直居中；
   文件名过长时由内部 span 省略，不会把下载/删除按钮挤到下一行 */
.wf-att-item > a:first-child {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 1 auto;
  min-width: 0;
  /* 文件名用蓝色，与非链接正文区分 */
  color: rgb(var(--primary-color));
}

.wf-att-item > a:first-child:hover {
  color: #3b82f6;
  text-decoration: underline;
}

/* 图标不参与收缩，保证始终完整显示 */
.wf-att-item > a:first-child > svg {
  flex: 0 0 auto;
}

/* 文件名文本承担省略逻辑（flex 容器内的文本节点无法单独设置 text-overflow） */
.wf-att-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wf-att-action {
  cursor: pointer;
  color: rgb(var(--primary-color));
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
}

.wf-att-action:hover {
  color: #3b82f6;
}

.wf-att-danger {
  color: #ef4444;
}

.wf-att-danger:hover {
  color: #dc2626;
}

// 相关数据
.wf-related-item {
  padding: 8px 4px;
  border-bottom: 1px solid #f3f4f6;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}

.wf-related-content {
  flex: 1;
  min-width: 0;
  padding-bottom: 8px;
  display: inline-block;
}

/* 20261105：相关数据区同样是富文本，表格过宽时内部横向滚动，不撑破行 */
.wf-related-content :deep(.rich-editor-table) {
  display: block;
  overflow-x: auto;
  max-width: 100%;
}

// 拼接表（20260720 新增，对齐旧前端 splicingData）
.wf-splicing {
  margin-top: 12px;
}
.wf-splicing-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.wf-splicing-table th,
.wf-splicing-table td {
  border: 1px solid var(--line-color);
  padding: 6px 10px;
}
.wf-splicing-table th {
  background: var(--fill-2);
  font-weight: 500;
  color: var(--text-2);
}
.wf-splicing-empty {
  text-align: center;
  color: var(--text-3);
  padding: 16px 0;
}

// 意见列表
.wf-opi-item {
  padding: 12px 4px;
  border-bottom: 1px solid #f3f4f6;
}

.wf-opi-item:last-child {
  border-bottom: none;
}

.wf-opi-header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.wf-opi-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.wf-opi-userinfo {
  display: flex;
  align-items: center;
  gap: 6px;
  /* 20261110-chenweihua：公司 · 部门 · 职位可能较长，允许换行而不是撑破头部 */
  flex-wrap: wrap;
}

.wf-opi-name {
  font-size: 14px;
  color: #0376f6;
  font-weight: bold;
}

.wf-opi-dept {
  color: #96a8c7;
  font-size: 13px;
}

.wf-opi-times {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
  font-size: 12px;
  color: var(--text-2);
}

.wf-fldlbl {
  color: var(--text-3);
  padding: 0 4px;
}

.wf-opi-rate {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}

/* 20261126-chenweihua：meta 已移入 .wf-opi-header 行内——margin-left:auto 推到行尾（右侧），
   align-self:flex-start 贴头部行顶部，形成「右上角盖章」；去掉原独占一行的 margin-top */
.wf-opi-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  align-self: flex-start;
  flex-wrap: wrap;
}

.wf-opi-force,
.wf-opi-type {
  font-weight: 500;
}

/*
 * 20261110-chenweihua：同意/不同意盖章样式。
 * 用双线边框 + 轻微倾斜 + 字间距模拟实体印章，不依赖图片资源。
 */
.wf-opi-stamp {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 48px;
  height: 26px;
  padding: 0 8px;
  border: 2px solid currentColor;
  border-radius: 4px;
  box-shadow: inset 0 0 0 2px #fff;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 2px;
  line-height: 1;
  transform: rotate(-8deg);
  user-select: none;
}

/* 20261110-chenweihua：印章配色按语义区分——同意绿色、不同意红色 */
.wf-opi-stamp--agree {
  color: #00b837;
}

.wf-opi-stamp--disagree {
  color: #db0000;
}

.wf-opi-content {
  margin-top: 8px;
  padding: 8px 12px;
  background: var(--fill-2);
  border-radius: 4px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

/*
 * 20261105-意见内容里的富文本表格。
 * 表格边框由 global.css 的 .rich-editor-table 统一提供（编辑器产出的表格自带该类），
 * 这里只补「窄容器里表格能横向滚动、不撑破意见块」这一条编辑态没有的约束。
 */
.wf-opi-content :deep(.rich-editor-table) {
  display: block;
  overflow-x: auto;
  max-width: 100%;
}

.wf-opi-content :deep(.rich-editor-table th),
.wf-opi-content :deep(.rich-editor-table td) {
  padding: 4px 8px;
  font-size: 12px;
}

/* 20261110-chenweihua：意见附件整行排列，不换行；过长时横向滚动，保证附件区始终只占一行 */
.wf-opi-attachments {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  overflow-x: auto;
  white-space: nowrap;
  margin-top: 8px;
  padding-left: 8px;
  font-size: 13px;
}

.wf-opi-att-item {
  flex: 0 0 auto;
  padding: 4px 0;
}

.wf-opi-att-item a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.wf-opi-autograph {
  margin-top: 8px;
}

.wf-opi-autograph img {
  max-width: 200px;
  max-height: 60px;
}

// 意见编辑
.wf-opi-edit-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  /* 20261111-chenweihua：操作行上方不再额外留白，间距交给上方编辑器/附件列表自身 */
  padding-top: 0;
}

/* 20261111-chenweihua：意见附件列表项（NUpload 自带列表）上下不留白，避免与操作行叠加出空档 */
.wf-opi-edit-actions :deep(.n-upload-file-info) {
  padding-top: 0;
  padding-bottom: 0;
}

.wf-opi-edit-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.wf-opi-edit-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
