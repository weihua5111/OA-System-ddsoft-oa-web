<script setup lang="ts">
/**
 * 流程详情页 - 100% 对齐tr前端 StepFormDetails.vue
 *
 * 源文件：src/views/flow/task/StepFormDetails.vue（4258 行，Vue2 + Ant Design Vue）
 * 迁移目标：Vue3 + Naive UI + TypeScript + Composition API
 *
 * 与TR前端 100% 对齐的关键点（按 tr 中的实现编号列出）：
 *
 * 1. 顶部信息条（topbar）：标题、流水号、开始时间、发起人（hover 显示 user-info-card）、
 *    部门、紧急程度（编辑态：startFlag && !readOnly）、挂起图标（hangUp.png）。
 * 2. 操作按钮区（btns）：13 个按钮（print/saveDraft/submit/addTempSignUser/procImage/instLog/
 *    sendBack/copyTo/holdUp/freeSubmit/instEnd/instInfo/entrust）+ 折叠 dropdown（按 funList[i].foldFlag）。
 *    每个按钮 = setButton(key) && btnObj[key] && foldFlag==false 三重判断（折叠菜单内用 foldFlag==true）。
 * 3. 关联表单（moreForms）：a-dropdown 列出更多表单，点击调用 form-detail 子组件。
 * 4. 步骤条（a-steps）：pcStepShowPosition 4 个值（left/right/up/down），图标由 stepIconList.iconType 决定。
 * 5. 步骤切换 stepchg：联动 8 个 Flag、重新加载表单/附件/意见/相关数据。
 * 6. 表单（save-preview）：默认表单 + 关联表单 tab（moreData.length>1 走 a-table）+ 拼接步骤表单（spliceStepFormList）。
 * 7. 公共附件：NUpload(FormBody 内) action=/flowengine/file/upload?module=workflow、上传完成后 fetchUploadAttachment 存元数据。
 * 8. 相关数据：moduleName + dataContent（v-html），数据选择器回调 selectData。
 * 9. 意见反馈（列表）：头像兜底 /image/touxiang.svg、5 项 fldlbl、4 种意见类型标签、
 *    签名图 autographPhoto、附件、相关 links、imageChange 点击图片放大。
 * 10. 意见编辑：UEditor（soybean 此处用 NInput 简化对齐，但保留 setApprovalResult 行为）+
 *     同意/不同意 checkbox-group + 我的意见 select + submitopi。
 * 11. 意见附件上传：NUpload(FormBody 内) action=/flowengine/file/upload?module=workflow、提交意见时 JSON.stringify(opiattaches) 落库。
 * 12. 8 个 ref 子组件引用：step-selector/user-selector/data-selector/process-image/
 *     process-inst-operate-log/dispose-detail/entrust-selector/form-detail。
 * 13. 暂存：savedraft() 为手动暂存（saveDraft 按钮触发，source 默认 manual）；
 *     本组件并无"10 秒定时自动暂存"定时器，onBeforeUnmount 仅清理大数据结构（无定时器可清）。
 *
 * 性能优化要点：
 * - profile 使用 shallowRef 包裹（不深度响应，减少重渲染）
 * - 受控模块（如 showPublicAttFlag=false）整个 v-if 跳过渲染
 * - 操作按钮按 foldFlag 拆分主按钮区 + 更多下拉
 * - 重型子组件通过 defineAsyncComponent 懒加载
 * - 手动控制意见列表 / 意见编辑 / 公共附件 / 相关数据的折叠状态
 */
import { isRef, toRaw } from 'vue';
import {
  computed,
  defineAsyncComponent,
  h,
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  reactive,
  ref,
  shallowRef,
  watch
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDropdown,
  NModal,
  NPopover,
  NSpin,
  NStep,
  NSteps,
  NTag,
  type UploadFileInfo,
  useDialog,
  useMessage,
  useThemeVars
} from 'naive-ui';
import { Icon } from '@iconify/vue';
import {
  fetchInstProfile,
  fetchOpinionList,
  fetchAttachmentList,
  fetchCompleteTask,
  fetchRejectTask,
  fetchWithdrawProcess,
  fetchSuspendProcess,
  fetchUrgeProcess,
  // 20261130-chenweihua：取消挂起必须走 activate，不能复用挂起接口
  fetchActivateProcess,
  fetchChangeUrgency,
  fetchRelatedData,
  fetchSaveRelatedData,
  fetchAddOpinion,
  fetchDeleteAttachment,
  fetchUploadAttachment,
  fetchAttachmentDownloadUrl,
  fetchNextSteps,
  fetchRejectableSteps,
  fetchStepSignSubmit,
  fetchStepSplicing,
  fetchStopProcessInst,
  fetchProcessInstHoldUp,
  fetchAddTempSignUser,
  fetchAddSign,
  fetchCCProcess,
  fetchUpdateWorkName,
  fetchAddInstOperateLog,
  fetchSaveDraftCallback,
  fetchLogButtonClick,
  // 20260723-新增：表单物理业务表保存/读取（替代 Flowable 变量存储）
  fetchSaveFormData,
  fetchLoadFormData,
  fetchSubmitTask,
  markStepRead,
  triggerStepAppendFun
} from '@/service/api/workflow';
import type {
  FlowAttachmentItem,
  FlowOpinionItem,
  FlowProfile,
  FlowRelatedDataItem,
  FlowStep,
  FunButton,
  HeadField,
  MoreForm,
  SaveFormDataResp,
  StepStatus
} from '@/service/api/workflow/types';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import { openFilePreview } from '@/components/file-viewer';
// 20261110-chenweihua：静态附件/头像路径归一化（禁止再手工拼 /api）
import { resolvePreviewFileUrl } from '@/components/file-viewer/resolve-file-url';
// 20261004-chenweihua：下载链接由后端接口返回，统一走协议白名单
// 主体表单渲染：FormBody + FormCreateRenderer（form-create 全功能渲染，与设计器预览 100% 一致）
import FormBody from './components/FormBody.vue';

/** 附件行在旧后端字段中同时存在 fileId/fileName，服务类型仅声明 filename */
type DetailAttachmentItem = FlowAttachmentItem & {
  fileId?: string | number;
  fileName?: string;
};

// 异步加载重型子组件 - 100% 对齐 tr 中 ref 引用的 8 个子组件
const ProcessImage = defineAsyncComponent(() => import('../components/ProcessImage.vue'));
const OpinionList = defineAsyncComponent(() => import('../components/OpinionList.vue'));
const ProcessInstOperateLog = defineAsyncComponent(() => import('../components/ProcessInstOperateLog.vue'));
const PublicAttachment = defineAsyncComponent(() => import('../components/PublicAttachment.vue'));
// StepSelector：选择下一步骤（对应 tr line 752 stpselector）
const StepSelector = defineAsyncComponent(() => import('../components/Selector/StepSelector.vue'));
// 20260802-改造：统一使用文档版 UserSelector（设计器版，el-dialog，ref+show() 接入，事件 @confirm）
// 接入方式见 docs/20260515-UserSelector 用户选择器使用指南.md
// 旧版（Naive UI + v-model:visible + @ok）已废弃删除。
// 用途：抄送、加签、委托（注：委托已迁移到独立 EntrustSelector），以及 StepSelector 的"添加用户"。
const UserSelector = defineAsyncComponent(() => import('@/views/design/components/UserSelector/index.vue'));
// DataSelector：数据选择器（对应 tr line 754 dataSelector）
// 20260720-修复：之前误用 TransferSelector（转交选择器），confirm/ok 回调语义不一致；
// 新建专用 DataSelector 组件对齐 detail.vue onDataSelectorOk({module, id?, dataContent}) 接口契约。
const DataSelector = defineAsyncComponent(() => import('../components/Selector/DataSelector.vue'));
// DisposeDetail：处理详情（对应 tr line 758 disposeDetail）
const DisposeDetail = defineAsyncComponent(() => import('../components/DisposeDetail.vue'));
// EntrustSelector：委托选择器（对应 tr line 759 entrustSelectorModel）
const EntrustSelector = defineAsyncComponent(() => import('../components/EntrustSelector.vue'));
// FormDetail：关联表单详情（对应 tr line 1707 formDetail）
const FormDetail = defineAsyncComponent(() => import('../components/FormDetail.vue'));

defineOptions({ name: 'WorkflowFormDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 路由参数（对齐 tr 中 this.flowId / stepId / formId / frmVer / instId / taskId / curstep / start）
// tr 中通过 open(rec, readOnly, modalNum) 把这些值存入 this，
// 新前端从 route.params/query 中直接读取。
//
// 20260716-增强：
// taskId / stepId 优先读 query；若 query 没有（approval 列表页不携带这两个值），
// 则在 loadProfile 之后从 profile.curTaskId / profile.curStepId 自动兜底。
// 这样 detail.vue 可以独立从任意入口进入，不需要调用方提前准备 taskId/stepId。
const instanceId = computed(() => (route.params.instanceId as string) || (route.query.instId as string) || '');
const definitionId = computed(
  () => (route.params.definitionId as string) || (route.query.procId as string) || (route.query.flowId as string) || ''
);
const stepId = computed(() => (route.query.stepId as string) || curStepId.value || '');
const taskId = computed(() => (route.query.taskId as string) || (profile.value as any)?.curTaskId || '');
const formId = computed(() => Number(route.query.formId) || 0);
const formVersion = computed(() => Number(route.query.frmVer) || 1);
// 20260721-彻底去除只读模式：流程详情页面所有按钮、所有操作都不再受 URL 上的 view/readOnly 影响。
// 所有按钮显隐、可用性、附件上传、意见输入等都由 profile.funList / 后端权限控制决定。
const readOnly = computed(() => false);

// 20260728-新增：手动切换的步骤 ID（用户在步骤条点击切换时设置）
//   - 初始 = 空（每次组件挂载时重置，确保刷新/重进页面回到默认 curStepId）
//   - 用户点击步骤条时 = 被点击的 step.stepDefinitionId
//   - 不从 URL 初始化 → 刷新后丢失手动选择，回到 curStepId 待办步骤（按用户要求）
// 区别于 curClickStepId：本变量专门用于 loadProfile 的 activeStepId 参数，
// 决定后端从 step_settings 取哪一条 step 的配置。
const manualActiveStepId = ref<string>('');

// 受控配置（与 tr 中 data() 完全对齐）
// 字段名直接采用 tr 里的命名（profile.holdUpStatus、profile.showStepFlag、...）
// 20260718-修复 Tab 刷新空白：初始值改为 true，
// 当组件通过 reloadFlag 重新挂载时，loadProfile() 是异步执行的，
// 在 loadProfile() 把 profileLoading 设为 true 之前（到第一个 await 之前），
// 如果 profileLoading=false 则 NSpin 不显示，导致页面短暂空白。
// 初始 true 确保 reload 后立即显示加载态，直到数据返回。
const profileLoading = ref(true);
/**
 * 20261127-chenweihua：流程实例是否已被彻底删除（或根本不存在）。
 * 监控页「彻底删除」现在是物理删除，从消息通知等外部链接再进来时后端会返回
 * 「流程实例不存在」，这时不能用一句「加载失败」糊过去，要明确告诉用户流程已删除。
 */
const instanceDeleted = ref(false);
/**
 * 20261130-chenweihua：区分软删除（业务表仍在，可恢复）与彻底删除（已物理清除）。
 * 软删除必须按产品约定提示「请联系管理员恢复」，彻底删除仍沿用原有文案。
 */
const instanceDeletedSoft = ref(false);
/**
 * 20261202-chenweihua：「已结束但无任何已办步骤记录」的只读降级态。
 * 此前该分支复用 instanceDeleted/instanceDeletedSoft 来隐藏操作区，副作用是
 * 页面顶部渲染出「流程已删除」红色横幅——与真实的"已结束"状态自相矛盾，
 * 用户会以为流程被删了。独立成态后横幅按真实状态提示。
 */
const noStepReadonly = ref(false);
const profile = shallowRef<FlowProfile | null>(null);
const steps = ref<FlowStep[]>([]);

/**
 * 20261110-chenweihua：业务图取 BPMN XML 用的流程定义（模型）ID。
 * 优先用 profile.modelId（fe_wf_inst_info.modelid，与 simple-flow-editor 的
 * ?definitionId= 同源）；路由上的 definitionId 在部分入口（审批列表用 formId 顶替）
 * 并不是模型 ID，只能兜底。旧数据里可能存 "key:版本:ID" 形式的 Flowable 定义ID，
 * 那种值不是模型主键，直接跳过。
 */
function pickModelId(v?: string | null): string {
  if (!v) return '';
  return v.includes(':') ? '' : v;
}
const chartDefinitionId = computed(() => pickModelId(profile.value?.modelId) || pickModelId(definitionId.value));

// 顶部展示字段（tr profile: name/sn/startime/userName/department/urgency/holdUpStatus）
const pcStepShowPosition = computed(() => (profile.value?.pcStepShowPosition as any) || 'up');
// 步骤条样式完全由后端 pcStepShowStyle 决定，前端不再提供调试覆盖
const pcStepShowStyle = computed(() => {
  const v = profile.value?.pcStepShowStyle;
  if (v === 2 || v === '2') return 2;
  if (v === 3 || v === '3') return 3;
  if (v === 4 || v === '4') return 4;
  return 1;
});

// stepsCurrent：NSteps v-model:current，0-indexed，当前步骤索引
// 健壮性兜底：steps 为空时返回 -1（NSteps 会正确渲染空状态），避免 steps[0] 取到 undefined
const stepsCurrent = computed<number>(() => {
  if (!steps.value?.length) return -1;
  const idx = activeStepIdx.value;
  return idx >= 0 && idx < steps.value.length ? idx : 0;
});
// 20261016-chenweihua：流程实例终态判定集中到一处，4 处调用点共用。
// 补上 4（已取消）：后端 FreeFlowApplicationService 会把实例置为 4，
// 原判定漏了它 → 被取消的实例在详情页仍显示可操作按钮、并去找一个不存在的"当前办理步骤"。
// 权威定义见后端 ProcessInstanceStatusEnum.isTerminal(Integer)。
const ENDED_INSTANCE_STATUS = new Set([3, 4, 9, 99]);
function isEndedStatus(status: unknown): boolean {
  return ENDED_INSTANCE_STATUS.has(Number(status));
}

const showStepFlag = computed(() => profile.value?.showStepFlag !== false);
const showHoldUpFlag = computed(() => profile.value?.showHoldUpFlag !== false);
const showPublicAttFlag = computed(() => profile.value?.showPublicAttFlag !== false);
const showRelatedDataFlag = computed(() => profile.value?.showRelatedDataFlag !== false);
const showOpinionFlag = computed(() => profile.value?.showOpinionFlag !== false);
const showWithdrawFlag = computed(() => profile.value?.showWithdrawFlag !== false);
// 20260720-新增：当前步骤是否隐藏表单（hideFormFlag）
const hideFormFlag = computed(() => {
  const cs = currentStep.value as any;
  return Boolean(cs?.hideFormFlag);
});
// 20260720-新增：相关数据是否必填（relatedDataRequired），提交意见时联动校验
const relatedDataRequired = computed(() => {
  // 兼容 profile 顶层和 step 局部两种配置
  const p = profile.value as any;
  if (p?.relatedDataRequired === true || Number(p?.relatedDataRequired ?? 0) === 1) return true;
  const cs = currentStep.value as any;
  return Boolean(cs?.relatedDataRequired);
});
const opinionStyle = computed(() => {
  const v = profile.value?.opinionStyle;
  return Number(v) === 2 ? 2 : 1;
});
/**
 * 20261110-chenweihua：表单标题栏显隐改由步骤配置里的「是否显示表单标题栏」决定。
 *
 * 流程配置-表单管理写的是 form_config.formTitleDisplay（多选 PC / APP），
 * 而这里原先读的是 profile.pcFormTitleShowFlag —— 后端该字段没有来源列、恒为 null，
 * 前端兜底成 true，于是取消勾选 PC 对详情页毫无影响（多表单时 tab 条照样出现）。
 *
 * 兼容口径：
 *   - 配置里存在 formTitleDisplay 键 → 只有勾了 PC 才显示（数组为空 = 两端都不显示）；
 *   - 老配置没有这个键 → 保持原行为（显示），避免历史流程突然全部丢标题。
 */
const pcFormTitleShowFlag = computed(() => {
  const cfg: any = (profile.value as any)?.formConfig;
  if (!cfg || !Object.hasOwn(cfg, 'formTitleDisplay')) {
    return profile.value?.pcFormTitleShowFlag !== false;
  }
  return Array.isArray(cfg.formTitleDisplay) && cfg.formTitleDisplay.includes('PC');
});
const headPosition = computed(() => (profile.value?.headPosition as any) || 'left');
/**
 * 20261111-chenweihua：顶部信息行（流水号/开始时间/发起人/部门/紧急程度）默认折叠。
 * 这些是辅助信息，展开与否只影响展示，不参与业务逻辑，因此用本地状态即可。
 */
const infoRowVisible = ref(false);
const holdUpStatus = computed(() => Number(profile.value?.holdUpStatus ?? 0));
const indexWith = computed(() => Number(profile.value?.indexWith ?? 0));
const headWith = computed(() => Number(profile.value?.headWith ?? 0));
const originalAngle = computed(() => Number(profile.value?.originalAngle ?? 0));
const formWith = computed(() => Number(profile.value?.formWith ?? 0));
const flowWith = computed(() => Number(profile.value?.flowWith ?? 0));
const publicFileWith = computed(() => Number(profile.value?.publicFileWith ?? 0));
const opinionWith = computed(() => Number(profile.value?.opinionWith ?? 0));
const requiredOption = computed(() => Number(profile.value?.requiredOption ?? 0) === 1);
const agreeRequired = computed(() => Number(profile.value?.agreeRequired ?? 0) === 1);
const disagreeRequired = computed(() => Number(profile.value?.disagreeRequired ?? 0) === 1);
const opinionRequired = computed(() => Number(profile.value?.opinionRequired ?? 0) === 1);
const showQuick = computed(() => Number(profile.value?.showQuick ?? 1) === 1);
const showAgree = computed(() => Number(profile.value?.showAgree ?? 1) === 1);
const showEvaluate = computed(() => Number(profile.value?.showEvaluate ?? 0) === 1);
const startFlag = computed(() => Boolean(profile.value?.startFlag));
// 按钮显示只看步骤按钮配置（funList）；能否操作单独看后端按当前步骤判定的主办/经办人身份，
// 与提交/委托接口的判权同源。未返回该字段时按"非办理人"处理，避免误放开操作入口。
const isStepHandler = computed(() => Boolean(profile.value?.currentStepHandler));
// funList 已由后端按本角色 do/done 裁剪；角色为空表示当前用户不是本步骤任何办理角色
const currentStepRole = computed(() => (profile.value?.currentStepRole as string) || '');
const operName = computed(() => (profile.value?.operName as string) || '');
const curStepId = computed(() => (profile.value?.curStepId as string) || '');
const curStepName = computed(() => (profile.value?.curStepName as string) || '');
const stepShowFlag = computed(() => showStepFlag.value);
const dealFlag = ref(false); // 待办=false / 已办=true，由 stepchg 同步
const readOnlyFlag = ref(readOnly.value);
// 20260801-新增：当前步骤是否允许"已办后补意见"。
// 后端 ProcessInstanceApplicationService.enrichProfileLayoutConfig 把 stepSetting.backup_opinion_abled
// 聚合成 profile.backupOpinionAbled（Integer 0/1，默认 1）。前端用这个字段判断
// "已办状态下是否仍可输入意见"。
// 兼容：后端字段可能是 boolean / 数字 / 字符串，统一转 boolean。
const allowBackupOpinion = computed(() => {
  const v: any = (profile.value as any)?.backupOpinionAbled;
  if (v === undefined || v === null) return true; // 默认允许（与后端默认一致）
  if (typeof v === 'boolean') return v;
  return Number(v) === 1;
});

// 20260723-新增：FormBody 组件 ref，供 savedraft() 获取表单数据
// 20261110-chenweihua：多表单（本步骤自有表单 + 共享其他步骤的表单）需要逐张取数，新增 getFormDataList；
// getFormData 保留给单表单路径与 draft_ 变量兜底。
type FormDataEntry = {
  tabKey: string;
  formId: string;
  formVersion?: number;
  currentStepId?: string;
  shareStepId?: string;
  data: Record<string, any>;
};
const formBodyRef = ref<{
  getFormData: () => Record<string, any>;
  getFormDataList?: () => FormDataEntry[];
  /** 20261112-chenweihua：手动暂存/提交前把 oa-office 文档刷盘（docx + 结构化值） */
  flushOaOfficeForms?: () => Promise<void>;
  /** 20261127-chenweihua：字段名 → 中文标题（操作日志显示中文字段名用） */
  getFieldLabels?: () => Record<string, string>;
  /** 20261202-chenweihua：进入步骤时从后端加载的原始表单数据（操作日志 diff 基线用） */
  getLoadedFormData?: () => Record<string, any>;
  /** 20261202-chenweihua：按表单分组的字段标题（多表单日志标明字段属于哪张表单用） */
  getFieldLabelGroups?: () => { formName: string; labels: Record<string, string> }[];
  /** 20261203-chenweihua：按表单分组的「字段名 → {选项值 → 选项文字}」（下拉日志转中文用） */
  getFieldOptionGroups?: () => { formName: string; optionMaps: Record<string, Record<string, string>> }[];
} | null>(null);

// 20260723-新增：操作日志 diff 追踪
// 记录"进入流程时"的初始状态，用于计算"从 A 到 B / 从有到无"的变化
/** 初始表单数据（进入流程时保存，用于 diff） */
const initFormData = ref<Record<string, any>>({});
/** 初始附件列表（进入流程时保存，用于 diff） */
const initAttachmentList = ref<string[]>([]);
/** 初始意见内容（进入流程时保存，用于 diff） */
const initOpinionTxt = ref<string>('');
/** 快照是否已初始化（避免每次 loadProfile 都重置） */
const snapshotInitialized = ref(false);
/**
 * 20261202-chenweihua：表单 diff 基线（initFormData）是否已建立。
 * initFormData 过去只在暂存成功后才赋值，进入流程时的初始快照从未建立——
 * 首次暂存/提交的 diff 对象是空 {}，会把所有有值字段记成"新增"。
 * ensureFormBaseline 在每次写日志前按需补建（数据源为 FormBody 已加载的原始值）。
 */
const formBaselineReady = ref(false);
/**
 * 20261127-chenweihua：操作日志面板用的「字段名 → 中文名」映射。
 * 打开日志抽屉时计算一次（见 seeProcInstLog），历史日志里的裸字段名靠它翻译。
 */
const logFieldLabels = ref<Record<string, string>>({});

/**
 * 深拷贝对象（用于保存快照）
 */
function deepClone<T>(obj: T): T {
  _resetSeen();
  const stripped = deepStrip(obj);
  // 20260723-修复：deepStrip 可能返回 undefined（当 obj 是 ref/computed 时被 unwrap 后是 undefined），
  // 此时 JSON.stringify(undefined) === undefined 会让 JSON.parse(undefined) 抛 "undefined" is not valid JSON。
  if (stripped === undefined || stripped === null) return {} as T;
  return JSON.parse(JSON.stringify(stripped)) as T;
}

/**
 * 20260801-修复：判断字段值是否属于"过大嵌套对象"（不应在日志面板里铺开）。
 * 判定规则：
 *   1. 是数组/对象，且 JSON.stringify 长度超过阈值（默认 200 字符）；
 *   2. 或者字段名命中常见"内部元字段"白名单（data / response / __xxx__ 等）且值为对象/数组。
 * 命中则在日志面板里只显示"修改表单字段: 字段名"，不展开 diff。
 */
function isLargeOrInternalField(key: string, value: any): boolean {
  const v = value;
  if (v === null || v === undefined) return false;
  if (typeof v !== 'object') return false;
  // 内部元字段白名单（这些字段即使很小也不应在日志里展开）
  const internalKeys = new Set(['data', 'response', '__data__', '__response__', '__raw__', 'metaData', 'metadata']);
  if (internalKeys.has(key)) {
    return Array.isArray(v) || typeof v === 'object';
  }
  // 超过阈值的对象/数组视为"过大"
  try {
    const s = JSON.stringify(v);
    return typeof s === 'string' && s.length > 200;
  } catch {
    return true;
  }
}

/**
 * 20260801-新增：把任意对象压缩为日志可读的简短摘要。
 * - 字符串：保留；超过 80 字截断
 * - 数组/对象：显示 `Array(n)` / `Object(n keys)`，避免日志面板被巨型 JSON 撑爆
 * - 其它：直接 String(v)
 */
function summarizeValue(v: any): string {
  if (v === null) return '';
  if (v === undefined) return '';
  if (typeof v === 'string') {
    return v.length > 80 ? `${v.slice(0, 80)}…` : v;
  }
  if (Array.isArray(v)) {
    return `Array(${v.length})`;
  }
  if (typeof v === 'object') {
    return `Object(${Object.keys(v).length} keys)`;
  }
  return String(v);
}

/**
 * 20261111-chenweihua：递归收集 form-create 规则里的「字段名 → 中文标题」。
 * <p>表单设计自动生成的字段名形如 Flllmsec27dzaec，直接写进操作日志用户无法识别，
 * 必须先翻译成设计时配置的 title（如「选择器」「评分」）再展示。</p>
 */
function collectRuleLabels(rules: any[] | undefined, out: Record<string, string>) {
  if (!Array.isArray(rules)) return;
  for (const item of rules) {
    if (!item) continue;
    const field = item.field || item.name;
    const title = item.title || item.label;
    if (typeof field === 'string' && field && typeof title === 'string' && title.trim()) {
      out[field] = title.trim();
    }
    // 分组/子表单的规则挂在 props.rule、rule 或 children 下，需要递归
    collectRuleLabels(item.props?.rule, out);
    collectRuleLabels(item.rule, out);
    collectRuleLabels(item.children, out);
  }
}

/**
 * 20261111-chenweihua：汇总当前流程所有表单（单表单 + 多表单 tab）的字段标题，
 * 供表单字段变更日志使用；拿不到标题时回退为字段名本身。
 *
 * 20261127-chenweihua：标题来源改为「渲染器优先」。
 * profile.formConfig.rules 常常是空的（字段规则由 FormCreateRenderer 运行时从后端拉取），
 * 于是日志里只能显示 Fa0qmsec28hrakc 这种裸字段名。这里先取 formConfig 的，再用
 * FormBody 汇总的真实渲染规则覆盖，保证日志能显示中文字段名。
 */
function buildFormFieldLabels(): Record<string, string> {
  const cfg: any = (profile.value as any)?.formConfig || {};
  const out: Record<string, string> = {};
  collectRuleLabels(cfg.rules, out);
  if (Array.isArray(cfg.formList)) {
    for (const f of cfg.formList) {
      collectRuleLabels(f?.rules, out);
      collectRuleLabels(f?.formConfig?.rules, out);
    }
  }
  // 渲染器里的 rule 是页面真正显示的那一份，优先级最高
  const rendered = formBodyRef.value?.getFieldLabels?.() || {};
  Object.assign(out, rendered);
  return out;
}

/**
 * 20261202-chenweihua：把请求层抛出的错误转成用户能看懂的提示。
 * <p>后端业务失败（HTTP 200 + code!=0）时 flatRequest 会 throw AxiosError，
 * 其 message 是固定英文 'the backend request error'，真实原因在 response.data.msg；
 * 冻结（挂起）/删除类业务状态再统一转成产品文案，避免把 instId 等技术细节弹给办理人。</p>
 */
function friendlyErrorText(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { msg?: unknown } }; message?: string } | undefined;
  const raw = typeof err?.response?.data?.msg === 'string' ? err.response.data.msg : err?.message || '';
  if (/流程已经冻结不允许办理|INSTANCE_FROZEN/i.test(raw)) {
    return '流程已冻结（挂起），暂不能办理或保存，请等待解冻后再操作';
  }
  if (/流程已删除|流程已经删除|INSTANCE_DELETED/i.test(raw)) {
    return '流程已经删除，请联系管理员恢复';
  }
  if (!raw || /^the backend request error$/i.test(raw)) return fallback;
  return raw;
}

/**
 * 20261202-chenweihua：首次写日志前补建表单 diff 基线。
 * 数据源是 FormBody.getLoadedFormData()（进入当前步骤时后端加载的原始值，不含用户编辑），
 * 与「进入流程时保存初始状态」的语义一致。切步骤时基线会重置（见 handleStepClick），
 * 暂存成功后基线刷新为保存值（见 savedraft）。
 */
function ensureFormBaseline() {
  if (formBaselineReady.value) return;
  const loaded = formBodyRef.value?.getLoadedFormData?.() || {};
  initFormData.value = deepClone(loaded);
  formBaselineReady.value = true;
}

/**
 * 20261202-chenweihua：取当前全部表单数据（多表单逐张合并，与 savedraft 的 finalFormData 同口径）。
 */
function collectCurrentFormData(): Record<string, any> {
  const entryList: FormDataEntry[] = formBodyRef.value?.getFormDataList?.() ?? [];
  if (entryList.length > 0) {
    return entryList.reduce((acc: Record<string, any>, entry) => Object.assign(acc, entry.data || {}), {});
  }
  return formBodyRef.value?.getFormData?.() ?? {};
}

/**
 * 20261202-chenweihua：计算自基线以来的表单字段变更（暂存与提交日志共用同一口径）。
 */
function calcCurrentFormChanges(): FormFieldChangeItem[] {
  ensureFormBaseline();
  return calcFormFieldChanges(initFormData.value, collectCurrentFormData(), {
    labels: buildFormFieldLabels(),
    formNames: buildFormFieldNameMap(),
    optionMaps: buildFormFieldOptionMaps()
  });
}

/**
 * 20261202-chenweihua：多表单场景「字段名 → 所属表单名」映射。
 * 多表单逐 tab 收集渲染器字段清单并带上 formName（字段名在两张表单里重复时取先出现的）；
 * 单表单返回空对象——label 无需前缀，日志保持简洁。
 */
function buildFormFieldNameMap(): Record<string, string> {
  const groups = formBodyRef.value?.getFieldLabelGroups?.() || [];
  if (groups.length <= 1) return {};
  const out: Record<string, string> = {};
  for (const g of groups) {
    if (g.formName) {
      for (const field of Object.keys(g.labels || {})) {
        if (!(field in out)) out[field] = g.formName;
      }
    }
  }
  return out;
}

/**
 * 20261203-chenweihua：选项项数组 → 「选项值 → 选项文字」映射（树形 children 递归展开）。
 * 值键按控件取：value 最常见，transfer 用 key、tree 用 id。父节点与子节点都入映射，
 * 日志里选到哪一层都能显示中文。
 */
function fillLocalOptionMap(items: any[] | undefined, out: Record<string, string>): void {
  if (!Array.isArray(items)) return;
  for (const o of items) {
    if (o && typeof o === 'object') {
      let raw;
      if ('value' in o) raw = o.value;
      else if ('key' in o) raw = o.key;
      else if ('id' in o) raw = o.id;
      const text = o.label ?? o.text ?? o.title;
      if (raw !== undefined && raw !== null && text !== undefined && text !== null) {
        out[String(raw)] = String(text);
      }
      fillLocalOptionMap(o.children, out);
    } else if (typeof o === 'string' || typeof o === 'number') {
      // 纯字符串/数字选项：值与文字相同，映射成自身
      out[String(o)] = String(o);
    }
  }
}

/**
 * 20261203-chenweihua：从规则里本地收集「字段名 → {选项值 → 选项文字}」（渲染器未就绪时的兜底）。
 * 选项来源与 FormCreateRenderer 保持一致：顶层 options、props.options、
 * props.data（elTreeSelect/tree/transfer 等树形控件），分组/子表单内层递归。
 */
function collectLocalOptionMaps(rules: any[] | undefined, out: Record<string, Record<string, string>>) {
  if (!Array.isArray(rules)) return;
  for (const item of rules) {
    // 非规则对象跳过本层；递归入口自带空值防御，兄弟项与内层不受影响
    if (item) {
      const field = item.field || item.name;
      // 20261203-chenweihua：与渲染器收集逻辑同口径——options 空数组占位时继续找 props.options / props.data
      let opts: any[] = [];
      if (Array.isArray(item.options) && item.options.length) {
        opts = item.options;
      } else if (Array.isArray(item.props?.options) && item.props.options.length) {
        opts = item.props.options;
      } else if (Array.isArray(item.props?.data) && item.props.data.length) {
        opts = item.props.data;
      }
      if (typeof field === 'string' && field && opts.length) {
        out[field] ||= {};
        fillLocalOptionMap(opts, out[field]);
      }
      collectLocalOptionMaps(item.props?.rule, out);
      collectLocalOptionMaps(item.rule, out);
      collectLocalOptionMaps(item.children, out);
    }
  }
}

/**
 * 20261203-chenweihua：合并各表单的「字段名 → {选项值 → 选项文字}」映射。
 * 先取 formConfig 里的规则（渲染器未就绪时也有值），再用各 tab 渲染器收集的真实规则覆盖
 * （页面真正显示的那一份优先级最高，与字段标题的取法一致）。
 */
function buildFormFieldOptionMaps(): Record<string, Record<string, string>> {
  const cfg: any = (profile.value as any)?.formConfig || {};
  const out: Record<string, Record<string, string>> = {};
  collectLocalOptionMaps(cfg.rules, out);
  if (Array.isArray(cfg.formList)) {
    for (const f of cfg.formList) {
      collectLocalOptionMaps(f?.rules, out);
      collectLocalOptionMaps(f?.formConfig?.rules, out);
    }
  }
  const groups = formBodyRef.value?.getFieldOptionGroups?.() || [];
  for (const g of groups) {
    for (const [field, map] of Object.entries(g.optionMaps || {})) {
      out[field] = { ...(out[field] || {}), ...map };
    }
  }
  return out;
}

/** 20261202-chenweihua：值 → 日志字符串（deepStrip 去响应式包装后 JSON 序列化，失败退回 String）。 */
function safeJsonStr(v: any): string {
  _resetSeen();
  try {
    return JSON.stringify(deepStrip(v));
  } catch {
    return String(v);
  }
}

/** 20261202-chenweihua：null/undefined/'' 统一记为空串（与日志面板"已清空/新增"的判断口径一致）。 */
function strOrEmpty(v: any): string {
  if (v === null || v === undefined || v === '') return '';
  // 20261203-chenweihua：字符串标量直接原样返回（数字仍走 JSON 序列化，结果一致）。
  // 原先统一 JSON.stringify 会给所有文本值套上双引号，日志里显示成 "产假" 这样的怪样子；
  // 数组/对象仍序列化，保留多选值与子表单行的结构信息。
  if (typeof v === 'string') return v;
  return safeJsonStr(v);
}

/**
 * 20261203-chenweihua：标量值「类型不同但文本相同」判定（如数字 5 与字符串 "5"）。
 * <p>下拉/树形选择的选项值是字符串，历史数据里存成数字，回填时会被对齐成选项类型，
 * 若直接用 JSON 序列化对比会记出一条"5 → \"5\""的无意义变更。这里只在两者都是
 * 非空标量且 String 相同、类型不同时判为等价；null 与空串等语义差异仍按原逻辑保留。</p>
 */
function isScalarTextSame(a: any, b: any): boolean {
  const isScalar = (v: any) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return isScalar(a) && isScalar(b) && typeof a !== typeof b && String(a) === String(b);
}

/**
 * 20261203-chenweihua：下拉类字段值 → 中文选项文字。
 * 单值直接查映射，多选数组逐项映射；未命中（选项被删/自定义值）回退原值不丢信息；
 * 对象/嵌套结构不处理（交给 JSON 序列化），保证子表单行对象等场景行为不变。
 */
function mapOptionText(map: Record<string, string> | undefined, v: any): any {
  if (!map) return v;
  if (Array.isArray(v)) return v.map(x => map[String(x)] ?? x);
  if (v === null || typeof v === 'object') return v;
  return map[String(v)] ?? v;
}

interface FormFieldChangeItem {
  field: string;
  label: string;
  before: string;
  after: string;
  /** 20260801：过大嵌套对象只记摘要（子表单展开后的行级条目不带此标记） */
  large?: boolean;
}

/**
 * 20261202-chenweihua：子表单（type=dynamic/FcDynamic，值为「行对象数组」）按行、按字段展开 diff。
 * <p>旧逻辑把整组数组值判为"过大嵌套对象"，日志只记 Array(n) → Array(m)（已省略详情），
 * 用户看不到子表单改了哪行哪列。展开规则：</p>
 * <ul>
 *   <li>整行新增/删除 → 记一条「子表单-第N行」，行内容为 JSON（面板有截断）；</li>
 *   <li>行内字段变化 → 记一条「子表单标题-第N行-字段标题: 旧值 → 新值」，
 *       内层字段中文标题复用渲染器递归收集的 fieldLabels；</li>
 *   <li>基本值行（非对象）或结构不对称 → 整行记一条。</li>
 * </ul>
 * <p>仅当数组元素含对象时才走本展开；普通多选（元素是基本值）仍走整值 diff，
 * 避免把下拉多选拆成"第N行"误导用户。</p>
 */
function pushArrayFieldChanges(ctx: {
  changes: FormFieldChangeItem[];
  key: string;
  title: string;
  before: any;
  after: any;
  fieldLabels?: Record<string, string>;
  /** 20261203-chenweihua：字段名→{选项值→选项文字}（子表单行内下拉字段转中文用） */
  optionMaps?: Record<string, Record<string, string>>;
}) {
  const { changes, key, title, before, after, fieldLabels, optionMaps } = ctx;
  const isObj = (v: any) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const bArr = Array.isArray(before) ? before : [];
  const aArr = Array.isArray(after) ? after : [];
  const maxLen = Math.max(bArr.length, aArr.length);
  for (let i = 0; i < maxLen; i += 1) {
    const b = bArr[i];
    const a = aArr[i];
    // 整行新增 / 整行删除
    // field 统一存子表单自身的字段名（面板显示为「字段名（label）」，复合行号信息已在 label 里）
    if (b === undefined || a === undefined) {
      changes.push({
        field: key,
        label: `${title}-第${i + 1}行`,
        before: b === undefined ? '' : safeJsonStr(b),
        after: a === undefined ? '' : safeJsonStr(a)
      });
    } else if (isObj(b) && isObj(a)) {
      // 两行都是对象 → 逐字段对比
      pushObjectRowChanges({ changes, key, title, rowIdx: i, beforeRow: b, afterRow: a, fieldLabels, optionMaps });
    } else if (safeJsonStr(b) !== safeJsonStr(a)) {
      // 基本值行 / 结构不对称 → 整行记一条
      changes.push({
        field: key,
        label: `${title}-第${i + 1}行`,
        before: safeJsonStr(b),
        after: safeJsonStr(a)
      });
    }
  }
}

/**
 * 20261202-chenweihua：子表单两行都是对象时按字段逐个对比（pushArrayFieldChanges 专用）。
 */
function pushObjectRowChanges(ctx: {
  changes: FormFieldChangeItem[];
  key: string;
  title: string;
  rowIdx: number;
  beforeRow: Record<string, any>;
  afterRow: Record<string, any>;
  fieldLabels?: Record<string, string>;
  /** 20261203-chenweihua：字段名→{选项值→选项文字}（行内下拉字段转中文用） */
  optionMaps?: Record<string, Record<string, string>>;
}) {
  const { changes, key, title, rowIdx, beforeRow, afterRow, fieldLabels, optionMaps } = ctx;
  const rowKeys = new Set([...Object.keys(beforeRow), ...Object.keys(afterRow)]);
  for (const k of rowKeys) {
    const bv = beforeRow[k];
    const av = afterRow[k];
    if (safeJsonStr(bv) !== safeJsonStr(av) && !isScalarTextSame(bv, av)) {
      changes.push({
        field: key,
        label: `${title}-第${rowIdx + 1}行-${fieldLabels?.[k] || k}`,
        before: strOrEmpty(mapOptionText(optionMaps?.[k], bv)),
        after: strOrEmpty(mapOptionText(optionMaps?.[k], av))
      });
    }
  }
}

/**
 * 计算表单字段变化（生成日志内容）
 * 返回格式：[{field, label, before, after, large?}, ...]
 * 20260801-新增：当字段为"过大嵌套对象"时只标记 large=true，渲染层只显示字段名 + 简述。
 */
/** 20261202-chenweihua：字段标题元数据（labels=字段名→中文标题；formNames=多表单时字段名→所属表单名；
 *  optionMaps=20261203 字段名→{选项值→选项文字}，下拉类字段日志转中文用） */
interface FormFieldLabelMeta {
  labels?: Record<string, string>;
  formNames?: Record<string, string>;
  optionMaps?: Record<string, Record<string, string>>;
}

function calcFormFieldChanges(
  init: Record<string, any>,
  current: Record<string, any>,
  labelMeta?: FormFieldLabelMeta
): FormFieldChangeItem[] {
  const changes: FormFieldChangeItem[] = [];
  const allKeys = new Set([...Object.keys(init || {}), ...Object.keys(current || {})]);
  const { labels: fieldLabels, formNames } = labelMeta || {};
  // 多表单时 label 统一加「表单名-」前缀（子表单展开的行级条目经 title 传递前缀）
  const labelOf = (field: string): string => {
    const base = fieldLabels?.[field] || field;
    return formNames?.[field] ? `${formNames[field]}-${base}` : base;
  };
  for (const key of allKeys) {
    const before = init?.[key];
    const after = current?.[key];
    // 20261203-chenweihua：类型不同但文本相同（5 与 "5"）不算字段变更，避免选项值类型对齐产生噪音
    if (safeJsonStr(before) === safeJsonStr(after) || isScalarTextSame(before, after)) continue;

    // 20261202-chenweihua：数组值且元素含对象（子表单/数组容器的行）→ 按行按字段展开明细，
    // 不再整组记成 Array(n)（旧日志里子表单只有"已省略详情"，看不到改了哪行哪列）。
    const hasObjectRow = [before, after].some(
      v => Array.isArray(v) && v.some(item => item !== null && typeof item === 'object')
    );
    if (hasObjectRow) {
      pushArrayFieldChanges({
        changes,
        key,
        title: labelOf(key),
        before,
        after,
        fieldLabels,
        optionMaps: labelMeta?.optionMaps
      });
    } else {
      // 20260801-新增：若 before/after 是"过大嵌套对象"，在日志里只显示字段名 + 简述
      const isLarge = isLargeOrInternalField(key, before) || isLargeOrInternalField(key, after);
      if (isLarge) {
        const beforeSummary = summarizeValue(before);
        const afterSummary = summarizeValue(after);
        changes.push({
          field: key,
          label: labelOf(key),
          before: beforeSummary,
          after: afterSummary,
          large: true
        });
      } else {
        changes.push({
          field: key,
          label: labelOf(key),
          // 20260729-修复：避免对对象/数组调用 String() → "[object Object]"
          // 改用 safeJsonStr（JSON.stringify(deepStrip(v))），保留可序列化对象的结构（如 select 多选值）。
          // 20261203-chenweihua：下拉类字段先把内部 value 转成中文选项文字再序列化
          before: strOrEmpty(mapOptionText(labelMeta?.optionMaps?.[key], before)),
          after: strOrEmpty(mapOptionText(labelMeta?.optionMaps?.[key], after))
        });
      }
    }
  }
  return changes;
}

/**
 * 计算附件变化（生成日志内容）
 * 返回格式：[{name, before, after}, ...]
 */
function calcAttachmentChanges(
  initUrls: string[],
  currentFiles: { url?: string | null; name?: string }[]
): { name: string; before: string | null; after: string | null }[] {
  const changes: { name: string; before: string | null; after: string | null }[] = [];
  const initSet = new Set(initUrls || []);
  const currentSet = new Set((currentFiles || []).map(f => f.url).filter(Boolean));
  // 新增：当前有但初始没有
  for (const file of currentFiles || []) {
    if (file.url && !initSet.has(file.url)) {
      changes.push({ name: file.name || '未知文件', before: null, after: file.url });
    }
  }
  // 删除：初始有但当前没有
  for (const url of initUrls || []) {
    if (url && !currentSet.has(url)) {
      const existedFile = (currentFiles || []).find(f => f.url === url);
      changes.push({ name: existedFile?.name || '未知文件', before: url, after: null });
    }
  }
  return changes;
}

/** 当前操作用户信息 */
function getCurrentUser(): { userId?: string; userName?: string } {
  // 尝试从 profile 或其他途径获取
  const p = profile.value as any;
  return { userId: p?.curUserId || p?.userId, userName: p?.curUserName || p?.userName };
}

/**
 * 20260731-新增：统一记录操作日志的 helper
 * 语义：所有影响流程实例状态、推进审批、调整参数的操作都必须调用。
 * 返回 Promise<boolean>：true 表示成功记录，false 表示失败（不影响主业务）。
 *
 * @param operateType 操作类型枚举（见 detail.vue 顶端注释的标准列表）
 * @param content  日志内容（必填，human-readable）
 * @param extraData 额外数据（可选），最终会 JSON.stringify 写入 extraData 字段
 * @param opinion 审批意见（可选）
 * @param approvalResult 审批结果（1=同意/2=不同意）（可选）
 */
async function recordOperationLog(
  operateType:
    | 'VIEW_PAGE'
    | 'PRINT'
    | 'SAVE_DRAFT'
    | 'AUTO_SAVE'
    | 'SUBMIT'
    | 'FREE_SUBMIT'
    | 'BACK'
    | 'COPY_TO'
    | 'HOLD'
    | 'RESUME'
    | 'END'
    | 'ENTRUST'
    | 'WITHDRAW'
    | 'URGE'
    | 'ADD_SIGN_USER'
    | 'CHANGE_URGENCY'
    | 'SEE_PROCESS'
    | 'VIEW_LOG'
    | 'VIEW_INST_INFO'
    | 'STEP_SWITCH'
    | 'VIEW_ATT'
    | 'DOWNLOAD_ATT'
    | 'EDIT_ATT'
    | 'VIEW_FORM'
    | 'SUBMIT_OPINION'
    | 'UPLOAD_ATT'
    | 'DELETE_ATT'
    | 'ADD_RELATED'
    | 'DELETE_RELATED'
    | string,
  content: string,
  extraData?: Record<string, any>,
  opinion?: string,
  approvalResult?: number | string,
  // 20261201-chenweihua：延迟写入时锁定当时的上下文，避免用户切步骤后日志记到别的步骤上
  logContext?: { instId?: string; stepId?: string; taskId?: string }
): Promise<boolean> {
  try {
    const logInstId = logContext?.instId || instanceId.value;
    if (!logInstId) {
      console.warn('[recordOperationLog] instId 为空，跳过记录', { operateType, content });
      return false;
    }
    const user = getCurrentUser();
    // 20261014-chenweihua：原本这里叫 curStepId，把外层同名 computed（profile 的当前步骤）
    // 遮蔽掉了 —— 两者语义不同（此处是「本次操作实际归属的步骤」，优先取用户手动点的步骤）。
    // 换名消歧义，顺带解掉 no-shadow。
    const curStepIdForLog = logContext?.stepId || curClickStepId.value || stepId.value;
    const logExtraData = extraData
      ? JSON.stringify({
          ...extraData,
          userName: user.userName,
          userId: user.userId
        })
      : undefined;
    await fetchAddInstOperateLog({
      instId: logInstId,
      stepId: curStepIdForLog,
      taskId: logContext?.taskId || taskId.value,
      operateType,
      content,
      opinion: opinion || undefined,
      approvalResult: approvalResult !== undefined ? String(approvalResult) : undefined,
      userId: user.userId,
      userName: user.userName,
      extraData: logExtraData
    } as any);
    return true;
  } catch (e) {
    console.warn('[recordOperationLog] 记录失败:', operateType, e);
    return false;
  }
}

/**
 * 20261201-chenweihua：不参与首屏渲染的写入（首次阅读时间、访问/步骤点击日志）
 * 统一放到浏览器空闲时段发送，避免和 profile / formdata / formContentView 抢同域连接。
 * 浏览器忙时由 timeout 兜底；组件卸载前冲刷队列，保证日志不丢。
 */
type DeferredWrite = () => void;
const deferredWrites: DeferredWrite[] = [];
let deferredWriteHandle: number | null = null;

function runDeferredWrites(): void {
  deferredWriteHandle = null;
  const tasks = deferredWrites.splice(0);
  for (const task of tasks) {
    try {
      task();
    } catch (e) {
      console.warn('[Detail] 延迟写入执行失败:', e);
    }
  }
}

function scheduleDeferredWrite(task: DeferredWrite): void {
  deferredWrites.push(task);
  if (deferredWriteHandle !== null) return;
  const requestIdle = (window as any).requestIdleCallback;
  deferredWriteHandle = requestIdle
    ? requestIdle(runDeferredWrites, { timeout: 2000 })
    : window.setTimeout(runDeferredWrites, 600);
}

function flushDeferredWrites(): void {
  if (deferredWriteHandle === null) return;
  const cancelIdle = (window as any).cancelIdleCallback;
  if (cancelIdle) cancelIdle(deferredWriteHandle);
  else window.clearTimeout(deferredWriteHandle);
  runDeferredWrites();
}

/**
 * 根据 extraDataObj 生成 human-readable 日志摘要
 * 20260801-改进：跳过 "large" 标记的字段（过大嵌套对象），只在 typecast 里把它们打包成 "N 个大字段已更新"。
 */
function buildChangeSummary(extraDataObj: Record<string, any>): string {
  const parts: string[] = [];

  if (extraDataObj.formFields?.length) {
    const changed = extraDataObj.formFields as {
      label: string;
      field: string;
      before: string;
      after: string;
      large?: boolean;
    }[];
    // 普通字段：直接列出名字
    const normalFields = changed.filter(f => !f.large);
    // 大字段：简化成 "data、response" 这种提示
    const largeFields = changed.filter(f => f.large);
    if (normalFields.length) {
      const fieldNames = normalFields.map(f => f.label || f.field).join('、');
      parts.push(`修改表单字段: ${fieldNames}`);
    }
    if (largeFields.length) {
      const fieldNames = largeFields.map(f => f.label || f.field).join('、');
      parts.push(`更新大字段: ${fieldNames}`);
    }
  }

  if (extraDataObj.attachments?.length) {
    const atts = extraDataObj.attachments as { name: string; before: string | null; after: string | null }[];
    const added = atts.filter(a => a.after && !a.before).map(a => a.name);
    const removed = atts.filter(a => a.before && !a.after).map(a => a.name);
    if (added.length) parts.push(`上传附件: ${added.join('、')}`);
    if (removed.length) parts.push(`删除附件: ${removed.join('、')}`);
  }

  if (extraDataObj.opinion) {
    const o = extraDataObj.opinion as { before: string; after: string };
    if (!o.before && o.after) parts.push('填写意见');
    else if (o.before && !o.after) parts.push('删除意见');
    else parts.push('修改意见');
  }

  if (extraDataObj.approvalResult) {
    const a = extraDataObj.approvalResult as { beforeLabel: string; afterLabel: string };
    if (a.afterLabel) parts.push(`审批结果: ${a.afterLabel}`);
    else parts.push('清除审批结果');
  }

  if (parts.length === 0) parts.push('保存草稿');
  return parts.join('；');
}

// 当前激活步骤（对齐 tr 的 cstpidx + active）
const activeStepIdx = ref(0);
const curClickStepId = ref('');
/**
 * 20261127-chenweihua-性能优化：mount 时按 URL 的 stepId 预取步骤级数据（意见/附件/关联/拼接）的标记。
 * 与 loadProfile 拿到的生效步骤一致就不再重复请求，见 onMounted 与 loadProfile 末尾。
 */
let prefetchedStepId = '';
const currentStep = computed<FlowStep | null>(() => {
  const list = steps.value;
  if (!list || list.length === 0) return null;
  return list[activeStepIdx.value] ?? list[0];
});

/**
 * 20261111-chenweihua：oa-office 表单（type=7）的流程上下文，转交给 FormBody → OaOfficePreview。
 *
 * <p>stepId 用「当前点击的步骤定义 key」，后端字段权限表与值表都按 (instId, stepId) 分区；
 * procVersion / modelKey 详情页接口未必下发，取不到就传空 —— 桥接层按「无配置 = 全开」处理，
 * 不会因为上下文缺失而白屏。</p>
 */
const oaOfficeStepId = computed(
  () => curClickStepId.value || currentStep.value?.stepDefinitionId || stepId.value || ''
);
const oaOfficeProcVersion = computed(() => {
  const p = profile.value as any;
  return p?.procVersion ?? (route.query.procVersion as string) ?? '';
});
const oaOfficeModelKey = computed(() => String((profile.value as any)?.modelKey || ''));

/**
 * 20261111-chenweihua：本步骤是否绑定了 oa-office 表单（type=7）。
 * 它的值由文档桥接层自己保存，所以暂存流程允许「没有 fd_ 业务表」而不报错。
 */
const hasOaOfficeForm = computed(() => {
  const cfg: any = (profile.value as any)?.formConfig;
  // 单表单模式：后端可能把 type=7 直接放在 formConfig 上（没有 formList）
  if (Number(cfg?.type) === 7) return true;
  const list = Array.isArray(cfg?.formList) ? cfg.formList : [];
  return list.some((f: any) => Number(f?.type) === 7);
});

// 业务标题展示
const displayTitle = computed(() => {
  const p = profile.value as any;
  if (!p) return '';
  return p.name || p.title || p.definitionName || '';
});

// 操作按钮（按 foldFlag 拆分主按钮区 + 更多下拉）
// 对齐 tr：funList 中每项有 foldFlag 字段，btnObj 是 funList 的 {key:item} 映射
const funList = computed<FunButton[]>(() => profile.value?.funList ?? []);
const btnObj = computed<Record<string, FunButton>>(() => {
  const map: Record<string, FunButton> = {};
  for (const f of funList.value) {
    if (f.key) map[f.key] = f;
  }
  return map;
});
// 20261105-chenweihua：position 的语义统一为「上/下位置」
// （口径来源＝流程定义设置页的按钮配置面板 ButtonConfigPanel：position='1' 上、position='2' 下），
// 不再是「0=平铺、2=折叠」。
// 折叠与否只看 foldFlag —— ButtonConfigPanel 里 foldFlag 才是「是否折叠进更多」的唯一开关，
// 且 foldFlag=true ⇒ value=true、value=false ⇒ foldFlag=false，联动关系也只在那里成立。
// 旧实现把 position===2（数字严格比较）当作折叠依据，与 ButtonConfigPanel 存下来的字符串 '2' 永不相等，
// 折叠判定实际只由 foldFlag 生效；此处把 position 从折叠判定里摘掉，避免两套语义继续打架。
const mainButtons = computed(() => funList.value.filter(b => !b.foldFlag));
const foldedButtons = computed(() => funList.value.filter(b => b.foldFlag));
// 20260731-修复：filteredFoldedButtons 是"折叠 dropdown 实际可见"的列表，
//   用于控制整个折叠按钮本身的显隐（避免出现"圆形折叠按钮点开是空菜单"的情况）。
const filteredFoldedButtons = computed(() =>
  // 20261203-chenweihua：与 foldedButtonOptions 同口径——非办理人的操作类按钮不显示（holdUp 冻结态例外）
  foldedButtons.value.filter(b =>
    OPERATION_KEYS.includes(b.key)
      ? isOperationAllowed(b.key) && (b.key === 'holdUp' && holdUpStatus.value === 1 ? true : isStepHandler.value)
      : true
  )
);
const hasFoldedButtons = computed(() => filteredFoldedButtons.value.length > 0);
const allfoldFlag = computed(() => hasFoldedButtons.value);

// setButton 判断：与 tr 中的 setButton(data) 函数一致
// tr: if (this.funList) { for (let i=0; i<this.funList.length; i++) { if (this.funList[i].key == data) return true; } } return false;
function setButton(key: string): boolean {
  return Boolean(btnObj.value[key]);
}

// cmpvisi：按钮可见性 / 可用性状态（对齐 tr line 1834-1847）
const cmpvisi = reactive({
  submit: false,
  savedraft: false,
  refund: false,
  cc: false,
  addtmphdl: false,
  otherFuns: false,
  hungup: false,
  complete: false,
  relateform: false,
  opinionlist: true,
  opinionedit: true,
  comment: false
});

// 关联表单
const moreForms = computed<MoreForm[]>(() => profile.value?.moreForms ?? []);
const moreFormOptions = computed(() => moreForms.value.map(f => ({ key: f.formId, label: f.formName })));

// 头部字段（headFieldList）
const headFieldList = computed<HeadField[]>(() => profile.value?.headFieldList ?? []);

// 意见 / 附件 / 相关数据列表（对齐 tr opinionlist / pubattaches / relevantDataList）
const opinionList = ref<FlowOpinionItem[]>([]);
const attachmentList = ref<FlowAttachmentItem[]>([]);
const relatedDataList = ref<FlowRelatedDataItem[]>([]);
const opinionLoading = ref(false);
const attachmentLoading = ref(false);
const relatedDataLoading = ref(false);

// 跨步骤拼接数据（对齐 tr 的 spliceStepFormList / spliceStepAttaList / spliceStepOpiList / spliceRelatedDatatList）
const spliceStepFormList = ref<any[]>([]);
const spliceStepAttaList = ref<any[]>([]);
const spliceStepOpiList = ref<any[]>([]);
const spliceRelatedDatatList = ref<any[]>([]);

// 20260720-新增：当前步骤的表单拼接表数据（对齐旧前端 splicingData / getFlowPJ）
const splicingList = ref<any[]>([]);
// 20260721-新增：拼接表请求 token，避免快速切步骤时旧响应覆盖新数据
let splicingReqToken = 0;

// 当前步骤关联表单 tab 数据（对齐 tr moreData / moreParam / moreForm）
const tabs = ref<{ formId: string; formName: string; num?: number }[]>([]);
const moreData = ref<any[]>([]);
const moreParam = ref<any>({});

// 受控的折叠 / 展开状态（对齐 tr blktoggle = {pubattach, opinionlist, opinionedit, relevantData}）
const blktoggle = reactive({
  pubattach: true,
  opinionlist: true,
  opinionedit: true,
  relevantData: true
});

// 意见编辑（对齐 tr opiniontxt / approvalResultVals / opiattaches）
const opinionTxt = ref('');
const approvalResultVals = ref<(string | number)[]>([]);
/**
 * 意见附件列表（opiedit 区）。
 * 字段对齐 Naive UI NUpload 原生 UploadFileInfo：id/name/status/url。
 * 修复 20260716：原本定义为 {key, title, status?, url?}，传给 FormBody 后 FormBody 又回传
 * 给 NUpload，但 NUpload 必须有 id 字段才能跟踪文件，否则会文件名重复、删除失效。
 * FormBody 的 prop 同步改造为 UploadFileInfo[]。
 */
const opiattaches = ref<UploadFileInfo[]>([]);
const quickOpinionOptions = [
  { value: '本人同意本次申请，在审批表示同意，如有其他问题及时汇报详情，酌情调整更正。', label: '本人同意本次申请' },
  { value: '不同意', label: '不同意' },
  { value: '请补充材料', label: '请补充材料' },
  { value: '同意，请按流程办理', label: '同意，请按流程办理' }
];

// 紧急程度（对齐 tr flowInstUrgency + changeUrgency）
// 20260716-修复：后端存储 general/urgent/very_urgent，前端显示中文
const EN_TO_CN: Record<string, string> = {
  general: '一般',
  urgent: '紧急',
  very_urgent: '非常紧急'
};
const CN_TO_EN: Record<string, string> = {
  一般: 'general',
  紧急: 'urgent',
  非常紧急: 'very_urgent'
};

const flowInstUrgency = ref('一般');
const urgencyOptions = [
  { label: '一般', value: '一般' },
  { label: '紧急', value: '紧急' },
  { label: '非常紧急', value: '非常紧急' }
];

// 将后端英文转为前端中文
function toChineseUrgency(urgency: string | undefined | null): string {
  if (!urgency) return '一般';
  return EN_TO_CN[urgency] || '一般';
}

// 将前端中文转为后端英文
function toEnglishUrgency(urgency: string): string {
  return CN_TO_EN[urgency] || 'general';
}

/**
 * 20261111-chenweihua：标题左侧紧急程度标签的文案与颜色。
 * 一般=灰（default）、紧急=橙（warning）、非常紧急=红（error），复用 getUrgencyTag 的映射。
 */
const urgencyTag = computed(() => getUrgencyTag(flowInstUrgency.value));

/**
 * 20261112-chenweihua：整块标题区（顶栏卡片）的背景按紧急程度着色，与工作台待办列表同口径：
 * 紧急=预警橙（--warn-soft）、非常紧急=红（--danger-soft）、一般不着色（返回空串，保持卡片原底色）。
 * 直接复用 urgencyTag 的映射结果，避免中英文两套入参在这里再判一次。
 */
const urgencyBgClass = computed(() => {
  const { type } = urgencyTag.value;
  if (type === 'error') return 'is-very-urgent';
  if (type === 'warning') return 'is-urgent';
  return '';
});

/**
 * 20261126-chenweihua：标题与展开箭头跟紧急程度标签文字同色。
 * 从 useThemeVars 取当前主题色（error 红 / warning 橙 / default 文字色），与 NTag 三档
 * 的文字色完全一致（含暗色主题自动跟随）；经 CSS 变量 --wf-urgency-color 注入标题行，
 * 由 .wf-ptitle / .wf-info-toggle 消费，hover 变蓝的反馈不受影响。
 */
const themeVars = useThemeVars();
const urgencyTextColor = computed(() => {
  const { type } = urgencyTag.value;
  if (type === 'error') return themeVars.value.errorColor;
  if (type === 'warning') return themeVars.value.warningColor;
  return themeVars.value.textColor2;
});

/** NDropdown 的选中值是 key，这里把 urgencyOptions 的 value 映射成 key */
const urgencyDropdownOptions = computed(() => urgencyOptions.map(o => ({ label: o.label, key: o.value })));

/**
 * 20261111-chenweihua：从标题左侧标签的下拉里选择紧急程度。
 * 先更新本地值再走统一的 changeUrgency（内部含接口调用、失败回滚与操作日志）。
 */
function onUrgencySelect(key: string | number) {
  const value = String(key);
  if (value === flowInstUrgency.value) return;
  flowInstUrgency.value = value;
  changeUrgency();
}

// 附件上传
// 20261110-chenweihua：上传动作已统一收敛到 FormBody.vue 的 handleUpload
// （uploadFile → /admin/file_upload/direct，见《20260812-统一附件上传使用指南》）；
// 扩展名白名单校验也随之下沉到 handleUpload，这里的旧 uploadAction/uploadHeaders/beforeUpload 死代码已删除。

// 20261203-chenweihua：顶部「最近保存」提示已按用户要求移除，time 状态随之删除

// 头像
// 20261110-chenweihua：按用户要求去掉默认头像占位 —— 没有头像（或加载失败）就不显示。
function onAvatarError(e: Event) {
  const t = e.target as HTMLImageElement | null;
  if (!t) return;
  t.style.display = 'none';
}

function avatarSrc(path?: string): string {
  if (!path) return '';
  // 20261110-chenweihua：头像与附件同源，静态模块目录（/avatar、/workflow…）必须原样访问，
  // 禁止再拼 /api，否则一律 404（见《20260812-统一附件上传使用指南》）。
  return resolvePreviewFileUrl(path);
}

// 意见状态样式 / 颜色（对齐 tr getstatustyle / getOpinionColorClass）
// tr line 3081-3092
function getstatustyle(starAliasColor?: string | number): Record<string, string> {
  return { color: String(starAliasColor ?? '#0376f6') };
}

function getOpinionColorClass(approvalResult?: number): string {
  if (approvalResult === 1) return 'opinion-agree';
  if (approvalResult === 2) return 'opinion-disagree';
  return '';
}

// 紧急程度 / 状态 Tag 样式
// 20260716-修复：支持后端返回的英文格式 general/urgent/very_urgent
function getUrgencyTag(urgency: string | undefined | null) {
  const u = String(urgency || '');
  // 英文转中文
  const displayText = EN_TO_CN[u] || u || '-';
  const map: Record<string, { type: 'default' | 'warning' | 'error'; label: string }> = {
    一般: { type: 'default', label: '一般' },
    紧急: { type: 'warning', label: '紧急' },
    非常紧急: { type: 'error', label: '非常紧急' }
  };
  return map[displayText] || { type: 'default', label: displayText };
}

function getStepStatus(step: FlowStep): 'process' | 'finish' | 'wait' | 'error' {
  // 后端步骤状态可能返回 error，服务 StepStatus 联合暂未声明
  switch (step.status as StepStatus | 'error') {
    case 'completed':
    case 'finish':
      return 'finish';
    case 'current':
    case 'process':
      return 'process';
    case 'error':
      return 'error' as 'process' | 'finish' | 'wait' | 'error';
    default:
      return 'wait';
  }
}

// 步骤图标（受 stepIconList.iconType 控制，对齐 tr line 16-25）
function getStepIcon(step: FlowStep, status: 'process' | 'finish' | 'wait' | 'error'): string | null {
  const list = step.stepIconList;
  if (!list || list.iconType === '1' || list.iconType === 1) return null;
  const url = status === 'finish' ? list.imgurl2 : status === 'process' ? list.imgurl3 : list.imgurl;
  return url ? resolvePreviewFileUrl(url) : null;
}

function statusIconName(status: 'process' | 'finish' | 'wait' | 'error'): string {
  const map: Record<string, string> = {
    finish: 'material-symbols:check-circle',
    process: 'material-symbols:progress-activity',
    error: 'material-symbols:error',
    wait: 'material-symbols:circle-outline'
  };
  return map[status];
}

// Drawer / Modal 状态（对齐 tr 中 8 个 ref 子组件 + 手动控制）
const showProcessImage = ref(false); // 对应 tr line 1702 procImage
const showLogDrawer = ref(false); // 对应 tr line 1703 procInstOperateLog
const showDisposeDetail = ref(false); // 对应 tr line 1704 disposeDetail
const showEntrustSelector = ref(false); // 对应 tr line 1705 entrustSelectorModel
const showStepSelector = ref(false); // 对应 tr line 1698 stpselector
const showDataSelector = ref(false); // 对应 tr line 1699 dataSelector
const showFormDetail = ref(false); // 对应 tr line 1707 formDetail

// 20260731-新增：StepSelector 组件 ref（用于 submitstp 调用 show() 触发弹窗显示）。
// 因为 StepSelector 用了 v-if + defineAsyncComponent 异步加载，
// 必须在调用 stepSelectorRef.value.show() 前用 nextTick 等组件挂载完成。
const stepSelectorRef = ref<{
  /**
   * @param freeSubmitOnly 20261111-chenweihua：true=自由调转入口（锁定为自由提交、隐藏动作类型选择）
   */
  show: (instId: string, taskId: string, stepId: string, workName: string, freeSubmitOnly?: boolean) => Promise<void>;
  setAddedUsers: (kind: 'sponsor' | 'participant' | 'copy', users: Array<Record<string, any>>) => void;
} | null>(null);

// 20260802-改造：统一 UserSelector（文档版）的 ref + 用途识别。
// userSelectorType 表达"打开此 UserSelector 是为了干什么"，
// onUserSelectorConfirm 据此路由业务逻辑（抄送 / 加签 / StepSelector 添加用户）。
// 接入方式见 docs/20260515-UserSelector 用户选择器使用指南.md。
const userSelectorRef = ref<{ show: (users: Array<Record<string, any>>) => void } | null>(null);
type UserSelectorType = 'ccInstInfo' | 'tempSignUser' | 'addSponsor' | 'addParticipant' | 'addCopy';
const userSelectorType = ref<UserSelectorType>('ccInstInfo');

function openUserSelector(type: UserSelectorType, users: Array<Record<string, any>> = []) {
  userSelectorType.value = type;
  userSelectorRef.value?.show(users);
}

function onStepSelectorAddUser(kind: 'sponsor' | 'participant' | 'copy') {
  if (kind === 'sponsor') openUserSelector('addSponsor');
  else if (kind === 'participant') openUserSelector('addParticipant');
  else openUserSelector('addCopy');
}

// 提交 / 自由调转 / 退回参数（对齐 tr submitstp 函数 line 2373-2453）
const dataLoading = ref(false);
const ruleJumpFlag = ref(true); // true=普通提交 / false=自由调转

/**
 * 20261014-chenweihua：表单暂存/加载的诊断记录（不再渲染到页面）。
 *
 * 背景：原先右下角挂了一个浮层调试面板，把这几条记录直接铺在业务流程页上。
 * 业务页面不该出现调试 UI（会遮挡内容、也容易在演示/验收时被当成功能），
 * 因此本轮把面板整体摘除，改为只落控制台：
 *   - `[wf-diag] 暂存请求 / 暂存响应`：由 savedraft 写入；
 *   - `[wf-diag] 加载请求 / 加载响应 / 加载过程`：由 FormBody 经 emit('diag-load') 上报。
 *
 * 其中「加载过程」（diagLoadTrace）是排查 load 401 的关键：401 时 req/res 只能说明
 * 「发了什么、回来了什么」，真正要回答的是「发出去那一刻内存里有没有 access token」——
 * 这决定了 401 是①冷启动裸发（前端时序）还是②令牌被拒（会话/后端）。
 * 前端拿不到最终请求头（Authorization 是拦截器在 onRequest 之后挂的），
 * 只能由 FormBody 在调用前后打点，把 tokenAtSend / instId / stepId / 各阶段耗时 / 失败归类报上来。
 * 需要排查时打开 DevTools Console 过滤 `[wf-diag]` 即可，零业务侵入。
 */
const diagSaveReq = ref<Record<string, any> | null>(null);
const diagSaveRes = ref<Record<string, any> | null>(null);
const diagLoadReq = ref<Record<string, any> | null>(null);
const diagLoadRes = ref<Record<string, any> | null>(null);
const diagLoadTrace = ref<Record<string, any> | null>(null);

// imageChange：点击意见 v-html 中的图片放大（对齐 tr line 3719-3781）
// 这里简化为 NModal + NImage 弹大图
const imagePreview = ref<{ show: boolean; src: string }>({ show: false, src: '' });
function imageChange(e: Event) {
  const target = e.target as HTMLElement;
  if (target?.tagName === 'IMG') {
    imagePreview.value = { show: true, src: (target as HTMLImageElement).src };
  }
}

// 20260722-新增：请求锁，防止重复并发调用 loadProfile
let profileLoadingLock = false;

// 加载 profile（对齐 tr begin() line 2035-2282）
// 20260722-优化：添加请求锁，防止 watch 和 onMounted 同时触发导致重复请求
// 20261111-chenweihua：首次打开详情即记录阅读时间（写入 fe_wf_step_sign_user.read_time）。
// 每个步骤在本次页面生命周期内只调一次，避免切换步骤/重复加载时打多次接口；
// 后端幂等（read_time 已有值或已办理不更新），因此失败后允许下次重试。
const markedReadSteps = new Set<string>();

function markCurrentStepRead(activeStepId?: string | null) {
  const sid = activeStepId || stepId.value;
  const instId = instanceId.value;
  if (!instId || !sid || markedReadSteps.has(sid)) return;
  markedReadSteps.add(sid);
  // 20261201-chenweihua：阅读时间是旁路写入，实测在首屏会占用 1.5s 的同域连接，
  // 与表单取数争抢；锁定本步骤上下文后挪到空闲时段发送。
  scheduleDeferredWrite(() => {
    markStepRead({ instId, stepId: sid }).catch(() => {
      markedReadSteps.delete(sid);
    });
  });
}

/**
 * 运行时步骤行缺失时后端不会凭空判 process，而是回退 currentStepId 取配置。
 * 前端按同一个 effectiveStepId 定位，避免高亮和步骤级数据落到第一步。
 */
function resolveRunningStepIdx(list: FlowStep[], prof: any): number {
  const effective = String(prof?.stepId || '').trim();
  const idx = effective ? list.findIndex(s => (s.stepDefinitionId || s.id) === effective) : -1;
  if (idx >= 0) return idx;
  console.warn('[Detail] loadProfile: 未找到 process 状态的步骤，使用第一个步骤兜底');
  return 0;
}

async function loadProfile() {
  if (!instanceId.value) return;

  // 20260722-防重复：如果已有请求正在进行中，直接返回
  if (profileLoadingLock) {
    return;
  }
  profileLoadingLock = true;
  profileLoading.value = true;

  // 20261202-chenweihua：防止"已结束但无已办步骤"兜底重试无限递归
  let _retryNoStep = false;

  // 20260803-后端已升级：一次加载即可拿到当前步骤的配置。
  //
  // 后端行为（ProcessInstanceApplicationService.getProfileDetail）：
  //   1. 先构建 steps 列表（从 inst_step + BPMN 模型合并）
  //   2. 从 steps 中找到 status='process' 的步骤的 stepDefinitionId
  //      （如果是流程已结束则取最后一步）
  //   3. 用这个 stepDefinitionId 作为精准 activeStepId 重新调用 enrichProfileLayoutConfig
  //      覆盖之前用 activeStepId=null 时的兜底配置
  //   4. 把 funList/formConfig/flag 写入 builder，最终返回给前端
  //
  // 前端行为：
  //   - 首次加载：不传 activeStepId，让后端自动用 process 步骤的 defId 取精准配置
  //   - 用户切换步骤：传 activeStepId，让后端按用户点击的步骤取配置
  //   - 无需二次加载、也无需过渡
  const isFirstLoad = !manualActiveStepId.value;

  try {
    const res = await fetchInstProfile({
      instId: instanceId.value,
      procId: definitionId.value || undefined,
      // 首次加载：不传 stepId（让后端按 currentStepId 默认）
      // 后续加载（用户切换步骤）：传 manualActiveStepId
      stepId: isFirstLoad ? undefined : manualActiveStepId.value || stepId.value || undefined,
      // 首次加载：不传 activeStepId（让后端走智能识别）
      // 后续加载：传 manualActiveStepId 强制取该步骤的配置
      activeStepId: isFirstLoad ? undefined : manualActiveStepId.value || undefined,
      taskId: taskId.value || undefined,
      view: readOnly.value ? 'true' : undefined,
      open: 'true'
    });
    const data = (res.data || {}) as any;
    profile.value = data;
    // 20260716-修复：后端返回 general/urgent/very_urgent，需要转换为中文
    flowInstUrgency.value = toChineseUrgency(data.urgency);

    // 同步 8 个 Flag + cmpvisi
    syncFlagsFromProfile(data);
    // 同步步骤
    steps.value = (data.steps || []) as FlowStep[];

    // 20261111-chenweihua：拿到步骤后立即记一次"首次阅读"，让步骤处理表里的阅读时间有真实数据
    markCurrentStepRead((data as any).currentStepId);

    // 20260803-核心：首次加载完成后，根据 steps 状态确定"应该选中的步骤"。
    //
    // 规则（按优先级）：
    // 1. 流程已结束（profile.status = 3/9/99）→ 选最后一个步骤
    // 2. 有 'process' 状态的步骤 → 选这个步骤（当前正在办理的环节）
    // 3. 兜底：第一个步骤
    //
    // 注意：这一步只发生在首次加载（isFirstLoad=true）时，
    //   后续用户手动切换步骤时，handleStepClick 会自己设置 activeStepIdx，这里不覆盖。
    if (isFirstLoad && steps.value.length > 0) {
      const instStatus = Number((profile.value as any)?.status);
      const isEnded = isEndedStatus(instStatus);

      let targetIdx = -1;
      if (isEnded) {
        // 20260803-核心功能：已结束流程进入详情时，默认选中"实际提交到结束的那个步骤"。
        //
        // 业务背景（与后端 ProcessInstanceApplicationService.getProfileDetail 一致）：
        //   流程模型：开始 → A → B → C → D → 结束
        //   可能的结束场景：
        //     - A 提交后流程被强制结束 → A 才是"实际提交到结束的那个步骤"
        //     - C 提交后流程被强制结束 → C 才是"实际提交到结束的那个步骤"
        //     - D 提交后流程正常走完 → D 才是"实际提交到结束的那个步骤"
        //   用户期望：进入已结束流程的详情，默认选中"实际提交到结束的那个步骤"，
        //     而不是流程图上指向结束节点的固定步骤 D。
        //
        // 实现策略：从后往前遍历 steps，找第一个 status='finish' 的步骤。
        //   status='finish' 表示该步骤 dealTime 不为空（已办理完成）。
        //   从后往前找，能确保拿到的是"最后一个完成的步骤"。
        //
        // 兜底：BPMN 模型最后一项（理论上流程已结束应该至少有 1 个 finish 步骤）。
        targetIdx = -1;
        for (let i = steps.value.length - 1; i >= 0; i--) {
          if (steps.value[i].status === 'finish') {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx < 0) {
          // 兜底：BPMN 最后一步
          targetIdx = steps.value.length - 1;
          console.warn(
            '[Detail] loadProfile: 流程已结束但未找到 finish 状态的步骤，使用 BPMN 最后一步兜底，索引=',
            targetIdx
          );
        }
      } else {
        // 流程进行中：选中 status='process' 的步骤（当前正在办理的环节）
        targetIdx = steps.value.findIndex(s => s.status === 'process');
        if (targetIdx < 0) targetIdx = resolveRunningStepIdx(steps.value, profile.value);
      }

      const targetStep = steps.value[targetIdx];
      if (targetStep) {
        const defId = targetStep.stepDefinitionId || targetStep.id;
        activeStepIdx.value = targetIdx;
        curClickStepId.value = defId;
        // 关键：设置 manualActiveStepId，让后续 loadProfile 走"已选中步骤"分支
        manualActiveStepId.value = defId;
      }
    }

    // 20260723-新增：初始化 diff 快照
    if (!snapshotInitialized.value) {
      nextTick(() => {
        setTimeout(() => {
          initOpinionTxt.value = opinionTxt.value || '';
          initAttachmentList.value = (opiattaches.value || []).map((f: any) => f.url).filter(Boolean);
          snapshotInitialized.value = true;
        }, 100);
      });
    }

    // 加载关联数据
    // 20260803-优化：始终调用关联数据加载函数。curClickStepId.value 已设置为当前步骤 defId。
    //
    // 20261127-chenweihua-性能优化：这 4 个步骤级接口不依赖 profile 的返回。
    // 从待办/已办打开时 URL 已带 stepId，onMounted 里已按该 stepId 预取过，
    // 生效步骤与预取一致就不重复请求；不一致才按真实步骤重拉（token 机制保证以新请求为准）。
    const profileStepId = curClickStepId.value || stepId.value || '';
    if (!prefetchedStepId || prefetchedStepId !== profileStepId) {
      loadAttachments();
      loadOpinions();
      loadRelatedData();
      // 20260720-新增：加载当前步骤的表单拼接表
      // 20261201-chenweihua：profile 已返回，按本步骤拼接配置裁剪必然为空的请求
      loadSplicingIfConfigured();
    }
  } catch (e: any) {
    // 20261016-chenweihua：后端已改为「配置取不到就报错」，这些错误码是有业务含义的
    // （版本配置缺失 / 步骤没配按钮 / 实例不存在），不能再统一显示「加载失败」，
    // 否则用户只看到一句无信息量的话，还以为网络问题。
    // 优先展示后端 msg——它已经带上了 instId / modelId / procVersion / stepId。
    const backendMsg = e?.response?.data?.msg || e?.data?.msg || '';

    /**
     * 20261202-chenweihua：流程已结束但无已办步骤 → 自动降级重试一次。
     *
     * 场景：抄送消息点开详情、流程被后台强制终止/作废、inst_step 表无已办记录。
     * 后端 getProfileDetail 内部 enrichProfileLayoutConfig 找不到 finish 状态步骤 →
     * 无法确定 activeStepId → 抛业务错误"已结束但无已办步骤，无法确定生效步骤"。
     *
     * 修法：识别这个错误关键词，不带 stepId/activeStepId 重试一次，
     * 让后端完全用它自己的兜底逻辑（BPMN 最后一步），不要在中途退出。
     */
    const noFinishedStep = /已结束.*没有任何已办步骤|无法确定生效步骤/.test(backendMsg);
    if (noFinishedStep && !_retryNoStep) {
      _retryNoStep = true;
      try {
        const fallbackRes = await fetchInstProfile({
          instId: instanceId.value,
          procId: definitionId.value || undefined,
          // 全部不传 stepId/activeStepId/taskId —— 让后端走最最兜底的路径
          view: 'true',
          open: 'true'
        });
        const fallbackData = (fallbackRes.data || {}) as any;
        profile.value = fallbackData;
        flowInstUrgency.value = toChineseUrgency(fallbackData.urgency);
        syncFlagsFromProfile(fallbackData);
        steps.value = (fallbackData.steps || []) as FlowStep[];
        // 选中 BPMN 最后一步（兜底中最稳的）
        if (steps.value.length > 0) {
          const lastIdx = steps.value.length - 1;
          activeStepIdx.value = lastIdx;
          curClickStepId.value = steps.value[lastIdx].stepDefinitionId || steps.value[lastIdx].id;
        }
        _retryNoStep = false;
        return; // 成功，跳出外层 catch
      } catch {
        _retryNoStep = false;
        // 重试也失败，继续走下方统一错误处理
      }
    }

    const errorCode = e?.response?.data?.data?.errorCode || e?.data?.data?.errorCode || '';
    const softDeleted =
      e?.response?.status === 410 || errorCode === 'INSTANCE_DELETED' || /请联系管理员恢复/.test(backendMsg);
    if (softDeleted || e?.response?.status === 404 || /不存在|NOT_EXIST|已删除|已移除/i.test(backendMsg)) {
      instanceDeleted.value = true;
      instanceDeletedSoft.value = softDeleted;
      message.error(softDeleted ? '流程已经删除，请联系管理员恢复' : '该流程已删除');
    } else if (noFinishedStep) {
      // 重试也失败，降级显示简洁提示，不要把后端内部错误直接甩给用户
      // 20261202-chenweihua：改用独立的 noStepReadonly 态——此前复用 instanceDeleted
      // 会把横幅渲染成「流程已删除」，与真实的"已结束"状态自相矛盾
      message.warning('该流程已结束，暂无已办记录，以只读模式查看');
      noStepReadonly.value = true;
    } else {
      message.error(backendMsg || '加载流程概况失败');
    }
    console.error('[Detail] loadProfile err:', e);
  } finally {
    profileLoading.value = false;
    // 20260722-新增：请求结束后释放锁，允许后续调用
    profileLoadingLock = false;
    // 20261127-chenweihua：预取标记只对紧随其后的首次 loadProfile 有效，成功失败都清掉，
    // 避免 profile 失败后旧标记残留，让下次加载误判成「已预取」而不拉数据。
    prefetchedStepId = '';
  }
}

// 同步 8 个 Flag + cmpvisi（对齐 tr begin() 中同步逻辑 line 2071-2108）
// 20260731-修复：当流程已结束（status=3/9/99）时，流程相关的操作按钮全部禁用，
//   只保留"只读类"按钮可用：打印、流程图、日志、流程详情。
//   禁用列表（与用户约定）：暂存、退回、提交、临时加签、抄送、挂起、自由调转、结束流程、委托。
function syncFlagsFromProfile(p: any) {
  const isEnded = isEndedStatus(p.status);
  // 20261130-chenweihua：挂起冻结等同不可办理，提交/暂存/退回/抄送一并禁用；
  // 20261202-chenweihua：冻结后只保留「取消挂起」入口，结束流程/委托也一并禁用（与用户约定：
  // 除取消挂起外所有本实例操作全部不允许），表单/意见/附件的编辑由 FormBody 只读态拦截。
  const isWritable = !readOnly.value && !isEnded && holdUpStatus.value !== 1;
  cmpvisi.submit = isWritable;
  cmpvisi.savedraft = isWritable;
  cmpvisi.refund = isWritable;
  cmpvisi.cc = isWritable;
  // 临时加签：流程已结束 或 处于挂起状态 → 禁用（不再"已结束时启用"，与用户最新约定一致）
  cmpvisi.addtmphdl = isEnded || holdUpStatus.value === 1;
  // otherFuns 是只读区旗标（流程结束后所有"操作"都不可用），保持原语义
  cmpvisi.otherFuns = isEnded;
  // 挂起（取消挂起）：流程已结束 → 禁用；冻结状态下必须保留入口，否则流程永远无法解冻
  cmpvisi.hungup = !readOnly.value && !isEnded;
  // 结束流程 / 委托：流程已结束 或 处于挂起状态 → 禁用
  cmpvisi.complete = isWritable;
  cmpvisi.relateform = moreForms.value.length > 0;
}

// 加载意见（对齐 tr loadAttOpiCmt 中的 getOpinions line 3060-3077）
// 20260721-健壮性：与 splicing 相同模式，请求 token 避免快速切换时旧响应覆盖。
let opinionReqToken = 0;
async function loadOpinions() {
  if (!instanceId.value) return;
  opinionLoading.value = true;
  const token = ++opinionReqToken;
  try {
    const res = await fetchOpinionList({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value || undefined
    });
    if (token !== opinionReqToken) return; // 已被新请求覆盖
    const raw = (res.data || []) as any[];
    // 20260729-修复：后端已经用 OpinionFrontendConverter 转成前端字段（username/startime/postime/
    // spendTime/photo），且 attachments 已经是 List<FlowAttachmentVO> 结构化数组（不是 JSON 字符串）。
    // 之前误用 JSON.parse 解析已结构化的对象数组，会解析失败导致附件列表为空。
    const parsedList = raw.map((opi: any) => {
      if (!opi || typeof opi !== 'object') return opi;
      const parsed: any = { ...opi };
      // attachments 已经是结构化数组，只做格式归一化（保证 {id, filename, fileurl} 字段存在）
      if (Array.isArray(opi.attachments)) {
        parsed.attachments = opi.attachments
          .map((a: any, i: number) => ({
            id: a?.id || a?.fileId || `opi-att-${i}`,
            fileId: a?.fileId ?? null,
            fileName: a?.fileName || a?.filename || '',
            filename: a?.filename || a?.fileName || '',
            fileurl: a?.fileurl || a?.url || a?.fileUrl || '',
            url: a?.url || a?.fileurl || a?.fileUrl || '',
            fileSize: a?.fileSize
          }))
          .filter((x: any) => x.fileurl || x.url);
      } else if (typeof opi.attachments === 'string') {
        // 兜底：万一后端误回 JSON 字符串，前端尝试解析
        try {
          const arr = JSON.parse(opi.attachments);
          if (Array.isArray(arr)) {
            parsed.attachments = arr
              .map((a: any, i: number) => ({
                id: a?.id || `opi-att-${i}`,
                filename: a?.name || a?.filename || '',
                fileurl: a?.url || a?.fileurl || ''
              }))
              .filter((x: any) => x.fileurl);
          } else {
            parsed.attachments = [];
          }
        } catch (e) {
          parsed.attachments = [];
        }
      } else {
        parsed.attachments = [];
      }
      return parsed;
    });
    if (token !== opinionReqToken) return;
    opinionList.value = parsedList;
    if (opinionList.value.length > 0) blktoggle.opinionlist = true;
  } catch (e) {
    if (token !== opinionReqToken) return;
    console.warn('[Detail] loadOpinions err:', e);
  } finally {
    if (token === opinionReqToken) opinionLoading.value = false;
  }
}

// 加载附件（对齐 tr loadAttachments line 2727-2744）
// 20260721-健壮性：请求 token 防 race + 过滤结构非法项。
let attachmentReqToken = 0;

/** 20261111-chenweihua：附件上传时间统一成 yyyy-MM-dd HH:mm:ss（后端可能返回 2026-11-11T00:24:10.57665） */
function formatAttachTime(v: any): string {
  if (!v) return '';
  return String(v).replace('T', ' ').slice(0, 19);
}
async function loadAttachments() {
  if (!instanceId.value) return;
  attachmentLoading.value = true;
  const token = ++attachmentReqToken;
  try {
    const res = await fetchAttachmentList({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value || undefined
    });
    if (token !== attachmentReqToken) return;
    const raw = (res.data || []) as any[];
    // 20261111-chenweihua：后端 AttachmentVO 返回的是 camelCase（fileName/fileUrl/userName/uploadTime），
    // 而 FormBody 的公共附件列表读的是 fileurl/filename/username/uploadtime（旧接口字段名）。
    // 原来只按旧字段名过滤，等于把后端返回的每一条都判为非法丢掉 ——
    // 表现就是「上传成功提示了，但公共附件列表一直是空的」。这里统一归一化成两套字段都能读。
    const list = Array.isArray(raw) ? raw : [];
    attachmentList.value = list
      .map((a: any) => ({
        ...a,
        id: String(a?.id ?? a?.attachmentId ?? a?.fileId ?? ''),
        filename: a?.filename || a?.fileName || '',
        fileurl: a?.fileurl || a?.fileUrl || a?.url || '',
        username: a?.username || a?.userName || a?.loginName || '',
        uploadtime: formatAttachTime(a?.uploadtime || a?.uploadTime || a?.createTime)
      }))
      .filter((a: any) => a.fileurl || a.filename || a.id);
  } catch (e) {
    if (token !== attachmentReqToken) return;
    console.warn('[Detail] loadAttachments err:', e);
  } finally {
    if (token === attachmentReqToken) attachmentLoading.value = false;
  }
}

// 加载相关数据（对齐 tr getInstRelatedData line 3160-3198）
// 20260721-健壮性：请求 token 防 race + 过滤结构非法项。
let relatedDataReqToken = 0;
async function loadRelatedData() {
  if (!instanceId.value) return;
  relatedDataLoading.value = true;
  const token = ++relatedDataReqToken;
  try {
    const res = await fetchRelatedData({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value || undefined
    });
    if (token !== relatedDataReqToken) return;
    // 服务类型声明 data 为数组，历史响应可能为 { list } 分页结构，做兼容归一
    const relatedData = res.data as unknown as FlowRelatedDataItem[] | { list?: FlowRelatedDataItem[] } | null;
    const list = (Array.isArray(relatedData) ? relatedData : relatedData?.list) || [];
    relatedDataList.value = Array.isArray(list)
      ? list.filter((x: any) => x && typeof x === 'object' && (x.moduleName || x.dataContent))
      : [];
  } catch (e) {
    if (token !== relatedDataReqToken) return;
    console.warn('[Detail] loadRelatedData err:', e);
  } finally {
    if (token === relatedDataReqToken) relatedDataLoading.value = false;
  }
}

// 步骤切换（对齐 tr stepchg line 2668-2727）
async function stepchg(idx: number, clickFlag?: boolean, _stepUserFlag?: boolean, step?: FlowStep) {
  if (clickFlag === false) return;
  const s = step || steps.value[idx];
  if (!s) return;
  const prevStepId = curClickStepId.value;
  activeStepIdx.value = idx;
  // 20260721-修复：curClickStepId 必须用 stepDefinitionId（步骤定义 key），
  // 不是 stepInstanceId（实例步骤行 id）。后端 OpinionPO.stepId / InstStepPO.stepId
  // 存的都是流程模型里 userTask 的 key（flowable taskDefinitionKey），用 stepInstanceId
  // 查 selectByStepId 会查不到意见/附件/相关数据。
  curClickStepId.value = s.stepDefinitionId || s.id;
  // 20260720-修复：切步骤时清空意见编辑区，避免上一步意见误提交。
  opinionTxt.value = '';
  approvalResultVals.value = [];
  opiattaches.value = [];
  // 20260721-修复：清空拼接表，避免上一步数据短暂显示。
  splicingList.value = [];
  // 20260731-新增：记录步骤切换日志（仅 prevStepId 不同时记录，避免初始化时重复记录）
  if (prevStepId && prevStepId !== curClickStepId.value) {
    // 20261202-chenweihua：切步骤后 FormBody 会重新加载新步骤的表单数据，旧 diff 基线不再适用，
    // 重置标记让下次写日志时按新步骤的加载值重建（见 ensureFormBaseline）。
    formBaselineReady.value = false;
    const toStepId = curClickStepId.value;
    const logContext = {
      instId: instanceId.value,
      stepId: toStepId,
      taskId: taskId.value
    };
    // 20261201-chenweihua：切换日志放到空闲时段，不占用步骤级取数的连接
    scheduleDeferredWrite(() => {
      recordOperationLog(
        'STEP_SWITCH',
        `切换步骤：${(s as FlowStep & { stepName?: string }).stepName || s.id || ''}`,
        { fromStepId: prevStepId, toStepId, stepIndex: idx },
        undefined,
        undefined,
        logContext
      ).catch(e => console.warn('[stepchg] 记录步骤切换日志失败:', e));
    });
  }
  // 切换步骤后重新加载数据
  //
  // 20261016-chenweihua：必须连 profile 一起重拉。原先只重拉意见/附件/相关数据/拼接，
  // 但按钮(funList)与表单配置(formConfig)是随「生效步骤」变化的——不重拉 profile，
  // 用户点了另一个步骤，页面上仍然是上一个步骤的按钮和表单，与产品第 3、4 条直接冲突。
  // 置 manualActiveStepId 后 loadProfile 会走 activeStepId 分支，按所点步骤取配置。
  manualActiveStepId.value = curClickStepId.value;
  // 20261201-chenweihua：这里已经按新步骤发过步骤级请求，必须同步预取标记。
  // 否则 profile 返回时 prefetchedStepId 还是 mount 时的旧步骤，末尾会误判成「没预取过」
  // 再把意见/附件/相关数据/拼接整批重发一遍（实测一次点击两套请求）。
  prefetchedStepId = curClickStepId.value;
  const profileTask = loadProfile();
  await Promise.all([profileTask, loadOpinions(), loadAttachments(), loadRelatedData()]);
  // 20260720-新增：切步骤重新加载拼接表（并行不阻塞）
  // 20261201-chenweihua：按新步骤的拼接配置决定是否请求，配置里没有就不必再查一次
  loadSplicingIfConfigured();
}

/**
 * 20260720-新增：加载当前步骤的表单拼接表（对齐旧前端 getFlowPJ）。
 * 失败/缺失时静默清空，不阻塞详情页加载。
 */
async function loadSplicing() {
  // 20261201-chenweihua：后端已按当前步骤下发拼接项有无；明确为 false 时这个接口
  // 注定返回空列表，直接跳过，省掉一次实例解析 + 步骤配置查询。
  // 字段缺失（老后端）保持原行为，绝不误裁功能。
  if (profile.value && profile.value.hasSplicing === false) {
    splicingList.value = [];
    return;
  }
  const stepDefId = currentStep.value?.stepDefinitionId || curClickStepId.value || stepId.value;
  if (!stepDefId) {
    splicingList.value = [];
    return;
  }
  // 20260721-健壮性：每次加载递增 token，响应时检查 token 是否过期，避免快速切换时旧请求覆盖新数据。
  const token = ++splicingReqToken;
  splicingList.value = [];
  try {
    // 20261016-chenweihua：改为传 instId，不再传 definitionId(modelKey)。
    // 原先传 modelKey，而 fe_wf_step_setting_legacy.model_id 存的是 fe_wf_model.id 的数字雪花 ID，
    // 后端查不到任何行 → 拼接列表恒为空。改由后端按实例版本解析 (modelId, procVersion)。
    const res = await fetchStepSplicing({
      instId: instanceId.value,
      stepId: stepDefId
    });
    if (token !== splicingReqToken) return; // 已被新请求覆盖
    const list = (res.data?.splicingList || []) as any[];
    // 防御性：仅保留结构合法的项
    splicingList.value = Array.isArray(list) ? list.filter((x: any) => x && typeof x === 'object') : [];
  } catch (e: any) {
    if (token !== splicingReqToken) return;
    console.warn('[Detail] loadSplicing err:', e);
    splicingList.value = [];
  }
}

/** 20261201-chenweihua：拼接项明确为空时跳过请求；字段缺失仍走原逻辑 */
function loadSplicingIfConfigured(): void {
  if (profile.value?.hasSplicing !== false) loadSplicing();
}

// 折叠切换（对齐 tr toggleblock line 3619-3632）
function toggleblock(key: 'pubattach' | 'opinionlist' | 'opinionedit' | 'relevantData', flag?: 0 | 1) {
  if (typeof flag === 'number') {
    blktoggle[key] = Boolean(flag);
  } else {
    blktoggle[key] = !blktoggle[key];
  }
}

// 同意/不同意设置（对齐 tr setApprovalResult line 3093-3101）
function setApprovalResult(v: (string | number)[]) {
  approvalResultVals.value = v;
}

// 快速意见（对齐 tr handleChange line 3126-3128）
function handleChange(v: string) {
  opinionTxt.value = v;
}

// 操作按钮（每个 = TR前端 setButton(key) && btnObj[key] && !foldFlag 三重判断）

/**
 * 打印当前详情页。
 *
 * 20261111-chenweihua：不单独构造打印页面，直接打印当前详情页，
 * 由本文件末尾的 @media print 规则隐藏应用框架、按钮、意见输入框和空区块，
 * 浏览器自带的打印预览就是最终效果（分页、页边距都交给浏览器）。
 * 原实现 window.open('/workflow/print?...') 的路由不存在，点击必然 404，已废弃。
 */
function print() {
  // 信息行（流水号/开始时间/发起人/部门）默认折叠，打印前展开，保证打印内容完整
  infoRowVisible.value = true;
  // 公共附件/相关数据/历史意见如果被用户折叠过，有数据就展开，避免"有数据却打印不出来"
  if (attachmentList.value.length > 0) blktoggle.pubattach = true;
  if (relatedDataList.value.length > 0) blktoggle.relevantData = true;
  if (opinionList.value.length > 0) blktoggle.opinionlist = true;

  // 20260731-追加：记录操作日志
  recordOperationLog('PRINT', '打印当前流程实例', {
    stepId: stepId.value,
    formId: formId.value,
    formVersion: formVersion.value
  });

  // 等 v-show 展开产生的 DOM 更新完成后再调起浏览器打印，否则打印到的是折叠态
  nextTick(() => window.print());
}

// 辅助函数：深度净化对象，移除 Vue 响应式代理引用（Dep/ComputedRefImpl 等）
// 用于 JSON.stringify 前确保数据安全。
let _seen: WeakSet<object> = new WeakSet();
function _resetSeen() {
  _seen = new WeakSet();
}

// 任何疑似 Vue 内部字段（Symbol 或 getter）一律不递归
const VUE_INTERNAL_KEYS = new Set([
  'dep',
  'effect',
  'deps',
  'depsTail',
  'scopes',
  'computed',
  'sub',
  'subs',
  'flags',
  'globalVersion',
  'next',
  'prev',
  'fn',
  'setter',
  'effectRef',
  'scheduler',
  'allowRecurse',
  '_value',
  'raw',
  '__v_isRef',
  '__v_isVue',
  '__v_isReadonly',
  '__v_isShallow',
  '__v_isDel',
  '__v_raw',
  '__v_skip',
  '__v_tracked',
  'constructor',
  '__proto__'
]);

function deepStrip(val: any, path = 'root'): any {
  // 原值
  if (val === null || val === undefined) return val;
  if (typeof val !== 'object') return val;
  if (val instanceof Date) return val.toISOString();

  // 如果是函数（Vue effect / computed getter 都是函数）—— 字符串化兜底
  if (typeof val === 'function') {
    return `[Function: ${val.name || 'anonymous'}]`;
  }

  // 1) 优先识别 Vue Ref / ComputedRefImpl
  //    isRef 会识别 ref/computed/shallowRef；unwrap() 取出真实值
  if (isRef(val)) {
    try {
      const inner = (val as any).value;
      return deepStrip(inner, path);
    } catch {
      return undefined;
    }
  }

  // 2) Proxy / reactive —— 先 toRaw 把它剥成原生对象
  const raw = toRaw(val);

  // 3) 循环引用检测 —— 同一 raw 不重复递归
  if (_seen.has(raw)) return undefined;
  _seen.add(raw);

  // 4) 数组
  if (Array.isArray(raw)) {
    return raw.map((item, i) => {
      try {
        return deepStrip(item, `${path}[${i}]`);
      } catch {
        return undefined;
      }
    });
  }

  // 5) 纯对象 —— 普通 reactive 对象里也可能带 __v_* 属性或 Symbol-键，
  //    只跳过 VUE_INTERNAL_KEYS，Symbol 键跳过
  const tag = Object.prototype.toString.call(raw);
  if (tag === '[object Object]') {
    const result: Record<string, any> = {};
    const keys = Object.keys(raw);
    for (const k of keys) {
      if (VUE_INTERNAL_KEYS.has(k)) continue;
      // 跳过以 __v_ 开头的内部属性（防御性）
      if (k.startsWith('__v_')) continue;
      const v = raw[k];
      try {
        result[k] = deepStrip(v, `${path}.${k}`);
      } catch {
        result[k] = undefined;
      }
    }
    return result;
  }

  // 6) Map / Set / 其他 — 字符串化兜底
  return `[${tag}]`;
}

/**
 * 20260723-新增：推导 formKey + formVersion（用于保存到物理业务表）
 *
 * 推导逻辑：
 *   1. profile.formConfig.formId → fd_<formId>（form_design 表）
 *   2. profile.formConfig.formVersion 整数化
 *   3. 都为空 → 返回空（说明该流程无业务表单，跳过物理业务表）
 *
 * 20261016-更新：共享表单 ID 的还原已收敛到后端
 *   共享表单此前写成虚拟 ID `share_<srcStepId>_<origFormId>`（form_design 表里没有它），
 *   页面靠"截最后一个下划线"反推原 ID —— 一旦原表单 ID 自身含下划线就会切错。
 *   现在后端 buildFormConfig 已按同一项上的 shareStepId 精确还原，profile 里的
 *   formId 拿到的就是真实表单 ID，本函数只做取值、不再解析。
 */
function resolveFormKeyForBiz(): {
  formKey?: string;
  formVersion?: number;
  currentStepId?: string;
  shareStepId?: string;
} {
  const cfg: any = (profile.value as any)?.formConfig;
  if (!cfg) {
    console.warn('[resolveFormKeyForBiz] ❌ cfg 为空，无法解析 formKey');
    return {};
  }

  // 默认表单优先；设计器把默认项标在 defaultForm 上，老配置没有该标记时退回第一项
  let pickedForm: any = null;
  if (Array.isArray(cfg.formList) && cfg.formList.length > 0) {
    const def = cfg.formList.find((f: any) => f && Boolean(f.defaultForm) === true);
    pickedForm = def || cfg.formList[0];
  }
  const realFormId = pickedForm?.formId ?? cfg.formId;

  // 20261111-chenweihua：oa-office（type=7）没有 fd_<formId> 业务表，
  // 值由 iframe 桥接层写 /quire/{fileId}/values，这里不解析 formKey（返回空对象）。
  if (Number(pickedForm?.type) === 7) {
    return {};
  }

  const fv = pickedForm?.formVersion ?? cfg.formVersion;
  let ver: number | undefined;
  if (fv !== undefined && fv !== null && fv !== '') {
    const n = Number.parseInt(String(fv), 10);
    if (!Number.isNaN(n)) ver = n;
  }
  if (ver === undefined) ver = 1; // 默认 v1
  if (realFormId === undefined || realFormId === null || realFormId === '') {
    console.warn('[resolveFormKeyForBiz] ❌ realFormId 为空，无法解析 formKey');
    return {};
  }

  // shareStepId：共享步骤打在该项上，后端已把顶层 shareStepId 一并归一化上来
  let shareStepId: string | undefined;
  const shareSrc = pickedForm?.shareStepId ?? cfg.shareStepId ?? cfg.formList?.[0]?.shareStepId;
  if (shareSrc !== undefined && shareSrc !== null && String(shareSrc).trim() !== '') {
    shareStepId = String(shareSrc).trim();
  }

  // currentStepId 优先 curClickStepId（用户在步骤图上点击的当前步骤）→ stepId → formConfig.currentStepId（后端写入）
  // 后端 buildFormConfig 已把 effectiveActiveStepId 写到 formConfig.currentStepId（enrichProfileLayoutConfig），
  // 这是单一权威来源。如果前端没拿到，就是后端 / 接口问题，不是前端兜底能解决的。
  const cfgAny: any = (profile.value as any)?.formConfig;
  const currentStepId =
    (curClickStepId.value && String(curClickStepId.value).trim()) ||
    (stepId.value && String(stepId.value).trim()) ||
    (cfgAny?.currentStepId && String(cfgAny.currentStepId).trim()) ||
    undefined;

  // shareStepId 来源：pickedForm.shareStepId → formConfig.shareStepId（后端写入）
  if (
    shareStepId === undefined &&
    cfgAny?.shareStepId !== undefined &&
    cfgAny?.shareStepId !== null &&
    String(cfgAny.shareStepId).trim() !== ''
  ) {
    shareStepId = String(cfgAny.shareStepId).trim();
  }

  // 20260724-调试日志：打印解析结果
  const result = {
    formKey: `fd_${realFormId}`,
    formVersion: ver,
    currentStepId: currentStepId || undefined,
    shareStepId: shareStepId || undefined
  };
  return result;
}

// 20260801-诊断记录：接收 FormBody 上报的加载请求/响应，落控制台（页面不再渲染面板）
function onDiagLoad(payload: { req: Record<string, any>; res: Record<string, any>; trace?: Record<string, any> }) {
  diagLoadReq.value = payload.req;
  diagLoadRes.value = payload.res;
  // trace 是可选字段 —— 不带 trace 的旧上报不覆盖上一次有效轨迹，避免把有效信息清成 null
  if (payload.trace) diagLoadTrace.value = payload.trace;

  // 统一出口：一条汇总日志，方便 Console 里按 `[wf-diag]` 一次性过滤；
  // 401 的判定结论已由 FormBody 写进 trace.steps，这里不再重复判读逻辑。
}

async function savedraft(opts: { silent?: boolean; source?: 'manual' | 'auto' } = {}) {
  // 20260728-区分：手动暂存 vs 自动暂存（日志中让用户能看出来源）
  const saveSource: 'manual' | 'auto' = opts.source || 'manual';
  const operateType = saveSource === 'auto' ? 'AUTO_SAVE' : 'SAVE_DRAFT';
  const operateTypeLabel = saveSource === 'auto' ? '自动保存' : '暂存';
  if (readOnly.value || holdUpStatus.value === 1) {
    if (!opts.silent) message.warning('只读或冻结状态不可暂存');
    return;
  }
  // 20261104-chenweihua：请求层的全局判重已删除（它只比对 url + 请求体，误伤参数挂在 query 上的写接口），
  // 防重下移到点击这一层：上一条暂存还在途（含提交/退回等共用 dataLoading 的动作）就再点，直接忽略。
  if (dataLoading.value) {
    if (!opts.silent) message.warning('正在处理中，请稍候');
    return;
  }
  dataLoading.value = true;
  try {
    // 20261112-chenweihua：手动暂存先把 oa-office 文档刷盘（docx 字节 + 库里的结构化值），
    // 保证"暂存后刷新/换人打开"看到的是用户刚填的内容。自动暂存不刷，避免定时版本膨胀。
    if (saveSource === 'manual') {
      try {
        await formBodyRef.value?.flushOaOfficeForms?.();
      } catch (flushErr: any) {
        message.error(flushErr?.message || 'oa-office 文档保存失败，暂存已取消');
        return;
      }
    }
    if (!opts.silent) message.info('正在保存草稿...');

    // 1. 保存表单数据
    // 设计：FormBody.getFormData() 返回 FormCreateRenderer.api.formData 的解包结果（form-create 内部状态），
    //      是干净的普通 JS 对象，可直接 JSON.stringify，零响应式污染风险。
    const latestFormData = formBodyRef.value?.getFormData?.() ?? {};
    // 20261110-chenweihua：多表单时逐张取数；单表单返回空数组，继续走下面的原链路
    const formDataEntryList: FormDataEntry[] = formBodyRef.value?.getFormDataList?.() ?? [];
    let formDataJson: string;

    // 20260723-新增：解析 formKey + formVersion，调用 fetchSaveFormData 写物理业务表
    // 同时保留 fetchSaveDraftCallback（写 Flowable 变量 + 草稿表，兼容旧跳转条件）
    // 必须先声明 formKeyResolved 再用，否则 TDZ 报错
    const formKeyResolved = resolveFormKeyForBiz();

    // 暂存前打印诊断信息，便于排查"保存为空"问题

    // 源处理：保存前对 latestFormData 做严格校验
    //   - latestFormData 是 null/undefined → 拒签（form-create 未挂载，是前端 bug）
    //   - latestFormData 是空对象 {} → 允许暂存（用户主动暂存空白表单，business 想保留这行）
    //   - 之前以为 "空对象 = 后端会覆盖老数据"，但修正后端逻辑后不会发生
    //     （不会调用 resolvedFormKey 覆盖，加字段白名单时业务字段 null 跳过）
    if (latestFormData == null) {
      console.error('[savedraft] ❌ latestFormData 为 null/undefined，可能是 form-create 未挂载');
      throw new Error('未读取到表单数据，暂存失败。请刷新页面重试。');
    }
    // 20261110-chenweihua：多表单时把各张表单的数据合并成一份，供 draft_ 变量与日志 diff 使用。
    // 物理表仍按表单逐张写（见下方 saveTargets），合并只影响 Flowable 变量兜底与变更对比。
    const finalFormData =
      formDataEntryList.length > 0
        ? formDataEntryList.reduce(
            (acc: Record<string, any>, entry) => Object.assign(acc, entry.data || {}),
            {} as Record<string, any>
          )
        : latestFormData;

    try {
      formDataJson = JSON.stringify(finalFormData ?? {});
    } catch (e: any) {
      // 走到这里说明表单里有不可序列化的值（如循环引用），
      // 这种数据本来就保存不了，应当报错让用户修正，而不是默默吞掉。
      console.error('[savedraft] 表单数据序列化失败:', e, finalFormData);
      throw new Error('表单数据包含无法保存的内容，请检查后重试');
    }
    if (!formDataJson) formDataJson = '{}';

    // 20260724-修复拿不到 formKey 意味着物理业务表无法保存，
    // 不应该继续往下走 fetchSaveDraftCallback 并提示成功。
    // 前端必须报错，让用户知道"本次暂存无效"。
    // 20261111-chenweihua：绑了 oa-office 的步骤天然没有 fd_ 业务表，
    // 表单值由 iframe 桥接层负责保存，这里不能判成"暂存失败"。
    // 20261121-修复：完全没关联表单的流程（无 formKey / 非 oa-office / 无多表单条目）
    // 属于合法配置，表单数据为空无需落库，不再判为失败——否则暂存会被卡死，
    // 与提交路径（saveFormTablesBeforeSubmit 同样的跳过口径）保持一致。
    // 只有"确有表单来源却解析不出 formKey"才是配置错误，仍需报错。
    if (!formKeyResolved.formKey && !hasOaOfficeForm.value && formDataEntryList.length === 0) {
      console.info('[savedraft] 本流程未关联表单，跳过表单数据落库（仅保存意见/附件）');
    } else if (!formKeyResolved.formKey && !hasOaOfficeForm.value) {
      console.error(
        '[savedraft] ❌ 无法获取表单标识（profile.formConfig 中无 formId），物理业务表无法保存，本次暂存无效'
      );
      console.error('[savedraft] profile.formConfig =', JSON.stringify((profile.value as any)?.formConfig));
      throw new Error('无法获取表单标识，暂存失败。请检查流程配置是否正确关联了表单。');
    }

    // 20260724-重构：有数据才保存，每项独立提示成功/失败
    // 原则：用户填了哪项，就保存哪项；保存成功才提示，保存失败才报错
    // 提示优先级：表单 > 公共附件 > 意见（表单最重要，排前面）

    // 第0项：公共变量（hasAttachment / hasApproval / hasOpinionContent）
    const hasAttachment = opiattaches.value && opiattaches.value.length > 0;
    const hasApproval = approvalResultVals.value && approvalResultVals.value.length > 0;
    const hasOpinionContent = Boolean(opinionTxt.value && opinionTxt.value.trim());

    // 20260728-调试：打印实际拿到的数据，方便排查"保存为空"问题

    // 第1项：表单数据
    // 20260728-修复：哪怕 latestFormData 是空对象，也要写一条"空草稿"占位记录到物理表，
    // 否则用户在物理表里看不到这行记录，刷新页面时 loadFormData 拿到空 → 表单显示空白。
    // 之前 "if (Object.keys(latestFormData).length > 0)" 的判断导致：
    //   - 自动保存只走 saveDraftCallback 写草稿表 → 物理表里没数据 → 刷新后表单空白
    //   - 手动暂存时若 FormCreateRenderer.api.formData 为空（v-if 切换/初次挂载）→ 不写物理表
    // 20261110-chenweihua：确定本次要落库的表单清单。
    // 同一张步骤配置里可以同时有「本步骤自己的表单」和「共享其他步骤的表单」，
    // 它们在物理业务表里是各自独立的数据行，必须逐张保存：
    //   - 自有表单：写 (inst_id, currentStepId) 行；
    //   - 共享表单：shareStepId 非空 → 后端写 (inst_id, shareStepId) 行，两步骤共用同一份数据（不复制）。
    // 只保存默认表单会让其他表单（尤其共享进来的）填了什么都不会落库。
    const saveTargets =
      formDataEntryList.length > 0
        ? formDataEntryList.map(entry => ({
            formKey: `fd_${entry.formId}`,
            formVersion: Number(entry.formVersion ?? 1),
            currentStepId: entry.currentStepId || formKeyResolved.currentStepId,
            shareStepId: entry.shareStepId,
            formData: entry.data || {}
          }))
        : formKeyResolved.formKey
          ? [
              {
                formKey: formKeyResolved.formKey,
                formVersion: Number(formKeyResolved.formVersion ?? 1),
                currentStepId: formKeyResolved.currentStepId,
                shareStepId: formKeyResolved.shareStepId,
                formData: finalFormData || {}
              }
            ]
          : [];

    let formSaved = false;
    for (const target of saveTargets) {
      try {
        // 20260801-诊断记录：暂存请求（落控制台，页面不渲染）
        diagSaveReq.value = {
          url: '/workflow/formdata/save',
          instId: instanceId.value,
          currentStepId: target.currentStepId || null,
          shareStepId: target.shareStepId || null,
          formKey: target.formKey,
          formVersion: target.formVersion,
          isDraft: true,
          fieldCount: Object.keys(target.formData || {}).length
        };
        const saveBizResRaw = await fetchSaveFormData({
          instId: instanceId.value,
          procId: (profile.value as any)?.definitionId || '',
          procKey: (profile.value as any)?.definitionKey || '',
          taskId: taskId.value || '',
          currentStepId: target.currentStepId,
          shareStepId: target.shareStepId,
          formKey: target.formKey,
          formVersion: target.formVersion,
          formData: target.formData || {},
          isDraft: true,
          operator: ''
        });
        // flat 请求：业务响应在 data 中；兼容 transform 未剥壳时 data 仍为整包 R 的形态
        const saveBizRes = (saveBizResRaw?.data ?? {}) as SaveFormDataResp & {
          code?: number;
          data?: SaveFormDataResp;
        };
        // 20260729-新增：诊断日志——打印整个 saveBizRes 看字段映射
        // 20260801-bug-fix：诊断 effectiveStepId 真值
        // 20260801-诊断记录：暂存响应（落控制台，页面不渲染）
        diagSaveRes.value = {
          raw: saveBizRes,
          success: saveBizRes?.success,
          error: saveBizRes?.error,
          tableName: saveBizRes?.tableName,
          effectiveStepId: saveBizRes?.effectiveStepId,
          effectiveStepIdType: typeof saveBizRes?.effectiveStepId,
          effectiveStepIdJson: JSON.stringify(saveBizRes?.effectiveStepId),
          sharedMode: saveBizRes?.sharedMode,
          formKey: saveBizRes?.formKey,
          formVersion: saveBizRes?.formVersion,
          instId: saveBizRes?.instId,
          isDraft: saveBizRes?.isDraft,
          responseKeys: saveBizRes ? Object.keys(saveBizRes).join(',') : 'null'
        };
        // 后端响应扁平化后 success 字段语义：
        //   - HTTP 200 + data.success = true  → 物理表写入成功
        //   - HTTP 200 + data.success = false → 业务失败（errMsg 在 data.error）
        // 20260729-修复：兜底——后端 R.ok 包装里 code 200 + success:true 也算成功，
        //                 即便 data.success 没正确解析（极端情况：transform 提前拦截等）
        const hasError = saveBizRes?.error && String(saveBizRes.error).length > 0;
        // 兼容两种形态：
        //   (a) { success: true, ... }       data 里的 success
        //   (b) { data: { success: true, ... } }  偶发 transform 没剥
        const inner: (SaveFormDataResp & { code?: number }) | undefined =
          saveBizRes && typeof saveBizRes.success !== 'boolean' && saveBizRes.data ? saveBizRes.data : saveBizRes;
        const isBizSuccess = (inner?.success === true || inner?.code === 200) && !hasError;
        if (!isBizSuccess) {
          const errMsg = hasError
            ? `表单保存失败: ${saveBizRes.error}`
            : `表单保存失败（success=${saveBizRes?.success}, code=${saveBizRes?.code}）`;
          console.error(`[savedraft] ❌ ${errMsg}`, saveBizRes);
          // 关键：throw 让外层 catch 捕获 → 弹 message.error，绝不让前端走到"提示成功"
          throw new Error(errMsg);
        }
        formSaved = true;
        // 20261127-chenweihua：子步骤不再单独弹成功提示。
        // 之前「表单已保存到物理业务表」「公共附件已保存」「意见已保存」+ 末尾总提示
        // 一次暂存最多弹 4 个成功框，用户反馈干扰；现在统一只在 savedraft 末尾弹一个。
      } catch (e: any) {
        // 表单保存失败 → 直接报错，不继续（表单是主数据）
        console.error('[savedraft] ❌ 表单保存异常:', e);
        throw new Error(`暂存失败: ${e?.message || '未知错误'}`);
      }
    }
    if (saveTargets.length === 0) {
      // 没拿到 formKey：要么 profile.formConfig 缺失，要么流程没关联表单
      console.warn('[savedraft] ⚠ 拿不到 formKey，跳过物理表写入（仅写草稿表）。请检查流程是否关联了表单');
    }

    // 第2项：公共附件（有上传了有效附件才保存）
    let attSaved = false;
    if (hasAttachment) {
      try {
        const attachments = ((): string => {
          _resetSeen();
          return JSON.stringify(
            deepStrip(opiattaches.value.filter((f: any) => f.url).map((f: any) => ({ url: f.url, name: f.name })))
          );
        })();
        // 服务泛型为 string|number（flat 包装），旧逻辑按 R.code/message 判断，边界处保持原访问形态
        const attRes = (await fetchAddOpinion({
          instanceId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          content: '',
          opinionType: 'attachment',
          attachments,
          saveType: 'draft'
        })) as unknown as { code?: number; message?: string };
        if (attRes.code !== 200 && attRes.code !== 0 && attRes.code !== undefined) {
          throw new Error(`公共附件保存失败: ${attRes.message}`);
        }
        attSaved = true;
        // 20261127-chenweihua：不再单独弹「公共附件已保存」，统一由末尾一次成功提示汇总
      } catch (e: any) {
        console.error('[savedraft] ❌ 公共附件保存异常:', e);
        // 附件失败不阻断，但报错
        throw new Error(`公共附件暂存失败: ${e?.message || '未知错误'}`);
      }
    }

    // 第3项：意见（有填写意见/审批结果才保存）
    let opinionSaved = false;
    if (hasOpinionContent || hasApproval) {
      try {
        let approvalCsv: string | undefined;
        if (hasApproval) {
          approvalCsv = approvalResultVals.value
            .map(v => String(v))
            .filter(v => v)
            .join(',');
        }
        // 服务泛型为 string|number（flat 包装），旧逻辑按 R.code/message 判断，边界处保持原访问形态
        const opinionRes = (await fetchAddOpinion({
          instanceId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          content: opinionTxt.value,
          opinionType: 'normal',
          approvalResult: approvalCsv,
          saveType: 'draft'
        })) as unknown as { code?: number; message?: string };
        if (opinionRes.code !== 200 && opinionRes.code !== 0 && opinionRes.code !== undefined) {
          throw new Error(`意见保存失败: ${opinionRes.message}`);
        }
        opinionSaved = true;
        // 20261127-chenweihua：不再单独弹「意见已保存」，统一由末尾一次成功提示汇总
      } catch (e: any) {
        console.error('[savedraft] ❌ 意见保存异常:', e);
        throw new Error(`意见暂存失败: ${e?.message || '未知错误'}`);
      }
    }

    // 第4项：相关数据兜底同步（add/delete 已即时保存；这里再次同步以保证任何"批量改动"也能落库）
    // 仅在内存里有数据时才调，避免每次都触发后端的"全删全增"。
    if (relatedDataList.value && relatedDataList.value.length > 0) {
      try {
        await fetchSaveRelatedData({
          instanceId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          dataList: relatedDataList.value.map(d => ({
            moduleName: d.moduleName,
            dataContent: d.dataContent
          }))
        });
      } catch (e: any) {
        console.error('[savedraft] ⚠ 相关数据兜底同步失败（已由 add/delete 即时保存，不阻断）:', e);
      }
    }

    // 辅助链路：草稿表/Flowable 变量（失败只记 warn，不阻断）
    try {
      const saveResRaw = await fetchSaveDraftCallback({
        instId: instanceId.value,
        draftData: formDataJson,
        autoSave: opts.silent ?? false
      });
      const saveRes = saveResRaw.data;
      if (saveRes?.code !== 200 && saveRes?.code !== 0 && saveRes?.code !== undefined) {
        console.warn('[savedraft] ⚠ 草稿表保存失败（表单/附件/意见已保存，可忽略）:', saveRes);
      }
    } catch (e: any) {
      console.warn('[savedraft] ⚠ 草稿表保存异常（表单/附件/意见已保存，可忽略）:', e);
    }

    // 4. 记录操作日志（diff）
    const user = getCurrentUser();
    const currentStepId = curClickStepId.value || stepId.value;

    // 3. 记录操作日志（diff 方式：比较变化前后）
    // 3a. 表单字段变化：复用保存时已拿到的 finalFormData，确保与上送后端的数据一致
    // 20261111-chenweihua：带上字段中文标题映射，日志里不再出现 Flllmsec27dzaec 这类编码
    // 20261202-chenweihua：首次写日志前补建基线（进入流程时的加载值），否则 diff 对象是空 {}
    ensureFormBaseline();
    const formFieldChanges = calcFormFieldChanges(initFormData.value, finalFormData, {
      labels: buildFormFieldLabels(),
      formNames: buildFormFieldNameMap(),
      optionMaps: buildFormFieldOptionMaps()
    });

    // 3b. 附件变化
    const currentInitUrls = initAttachmentList.value;
    const currentUrls = (opiattaches.value || []).map((f: any) => f.url).filter(Boolean);
    const attachChanges = calcAttachmentChanges(currentInitUrls, opiattaches.value || []);

    // 3c. 意见变化
    const opinionBefore = initOpinionTxt.value;
    const opinionAfter = opinionTxt.value;
    const opinionChanged = opinionBefore !== opinionAfter;

    // 3d. 审批结果变化
    const approvalBefore = (approvalResultVals.value || []).join(',');
    // 初始审批结果需要追踪 —— 这里用空字符串表示"未选择"
    const approvalAfter = hasApproval ? (approvalResultVals.value || []).join(',') : '';

    // 构造 extraData JSON
    const extraDataObj: Record<string, any> = {};
    if (formFieldChanges.length > 0) {
      extraDataObj.formFields = formFieldChanges;
    }
    if (attachChanges.length > 0) {
      extraDataObj.attachments = attachChanges;
    }
    if (opinionChanged) {
      extraDataObj.opinion = { before: opinionBefore, after: opinionAfter };
    }
    if (approvalBefore !== approvalAfter) {
      extraDataObj.approvalResult = {
        before: approvalBefore,
        after: approvalAfter,
        beforeLabel: approvalBefore ? (approvalBefore === '1' ? '同意' : '不同意') : '',
        afterLabel: approvalAfter === '1' ? '同意' : approvalAfter === '2' ? '不同意' : ''
      };
    }

    // 20260728-修复：只要走到 savedraft 就记一条日志（哪怕保存前后数据没变化），
    // 否则用户在暂存后打开日志面板看到空白，会以为是"日志丢失"。
    // 有变化 → 写带 diff 详情；无变化 → 写一条 "保存草稿（无变化）" 的保底记录。
    // 区分 "暂存" 和 "自动保存"：operateType 不同 + content 前缀不同。
    {
      // deepStrip 兜底：确保 extraDataObj 中任何 Vue 响应式引用都被净化
      _resetSeen();
      const extraDataStr = JSON.stringify(
        deepStrip({
          ...extraDataObj,
          // 20260729-把 userName/operator 也存到 extraData 中，后端日志面板展示需要
          userName: user.userName,
          userId: user.userId,
          // 20261110-chenweihua：这里不要再写 approvalResult 字段。
          // extraDataObj.approvalResult 是 {before/after/beforeLabel/afterLabel} 对象，
          // 旧代码在后面又覆盖成字符串（或 undefined），日志面板的"审批结果"详情块因此永远渲染不出来。
          // 日志源（手动/自动）也存到 extraData 中，前端 panel 渲染可读
          saveSource
        })
      );
      // 生成 human-readable 日志摘要
      let changeSummary = buildChangeSummary(extraDataObj);
      if (Object.keys(extraDataObj).length === 0) {
        changeSummary = `${operateTypeLabel}（本次无字段变化）`;
      } else {
        // 给摘要加前缀（仅在第一行）让用户从日志文字就能看出来源
        changeSummary = `[${operateTypeLabel}] ${changeSummary}`;
      }
      const logRes = await fetchAddInstOperateLog({
        instId: instanceId.value,
        stepId: currentStepId,
        taskId: taskId.value,
        operateType, // 'SAVE_DRAFT' 或 'AUTO_SAVE'
        content: changeSummary,
        opinion: opinionTxt.value || undefined,
        approvalResult: approvalAfter || undefined,
        userId: user.userId,
        userName: user.userName,
        extraData: extraDataStr
      } as any);
      // 20260731-修复：request transform 已解包 R.data，logRes 没有 code 字段，
      // 旧判断 logRes.code !== 0 永远成立 → 抛"记录操作日志失败"，导致 savedraft 失败。
      // fetchAddInstOperateLog 内部如果后端失败会自动 reject，不会走到这里。

      // 暂存成功后，更新快照（下次 diff 基于新的快照）
      initFormData.value = deepClone(finalFormData);
      initAttachmentList.value = [...currentUrls];
      initOpinionTxt.value = opinionTxt.value;
    }

    // 20260728-修复：手动暂存必须每个分支都成功才弹"暂存成功"总提示（避免子分支成功就误报整体成功）。
    // silent=true 时不弹（自动保存）。
    // 20261127-chenweihua：这是本次暂存唯一的一条成功提示（子步骤提示已删除）。
    if (!opts.silent) {
      const tag = saveSource === 'auto' ? '自动保存' : '暂存';
      const summary: string[] = [];
      if (formSaved) summary.push('表单已落库');
      if (attSaved) summary.push('附件已落库');
      if (opinionSaved) summary.push('意见已落库');
      summary.push('操作日志已记录');
      message.success(`${tag}成功（${summary.join(' / ')}）`);
    }
  } catch (e: any) {
    // 20261202-chenweihua：冻结/删除类业务错误转成友好文案（原样弹 axios 英文 message）
    if (!opts.silent) message.error(friendlyErrorText(e, '保存失败'));
  } finally {
    dataLoading.value = false;
  }
}

/**
 * 20261121-P1-6 修复：提交前把普通表单（form-create）数据落物理业务表。
 * 背景：submitstp 之前只刷盘 oa-office 文档，普通表单数据提交时不落库——
 * 用户改完表单不点"暂存"直接提交，下一审批人读到的还是旧数据。
 * 实现：与 savedraft 完全相同的保存契约（fetchSaveFormData，isDraft=true），
 * 逐张保存自有表单 + 共享表单；任何一张保存失败即抛错中止提交，
 * 保证"流程推进时表单数据一定是最新的"。
 * 说明：isDraft 保持 true 与手动暂存一致——物理表是下一步读取的唯一数据源，
 * isDraft=false 会拒绝空表单并改写 data_status，给无必填项的审批步骤引入新风险。
 * 本函数不管理 dataLoading（由调用方 submitstp 统一持有），不弹提示（失败信息走提交 catch）。
 */
async function saveFormTablesBeforeSubmit() {
  const formKeyResolved = resolveFormKeyForBiz();
  const hasOaOffice = hasOaOfficeForm.value;
  const latestFormData = formBodyRef.value?.getFormData?.() ?? {};
  const formDataEntryList: FormDataEntry[] = formBodyRef.value?.getFormDataList?.() ?? [];
  // 20261121-修复：流程根本没有关联表单（无单表单 formKey、无 oa-office 文档、也无多表单条目）
  // 时没有任何表单数据需要落库，应当直接跳过——否则无表单流程永远提不出去
  // （用户新建流程未绑表单是合法场景，页面本就显示"该流程无关联表单配置"）。
  // 只有"有表单来源却拿不到 formKey"才属于配置错误，交由下面的清单逻辑处理。
  if (!formKeyResolved.formKey && !hasOaOffice && formDataEntryList.length === 0) {
    return;
  }
  // 保存清单（与 savedraft 一致）：多表单逐张写各自行；共享表单带 shareStepId 写源步骤行；
  // 单表单用 resolveFormKeyForBiz 的解析结果。oa-office 步骤无 formKey → 清单为空，跳过（文档已刷盘）。
  const saveTargets =
    formDataEntryList.length > 0
      ? formDataEntryList.map(entry => ({
          formKey: `fd_${entry.formId}`,
          formVersion: Number(entry.formVersion ?? 1),
          currentStepId: entry.currentStepId || formKeyResolved.currentStepId,
          shareStepId: entry.shareStepId,
          formData: entry.data || {}
        }))
      : formKeyResolved.formKey
        ? [
            {
              formKey: formKeyResolved.formKey,
              formVersion: Number(formKeyResolved.formVersion ?? 1),
              currentStepId: formKeyResolved.currentStepId,
              shareStepId: formKeyResolved.shareStepId,
              formData: latestFormData || {}
            }
          ]
        : [];
  for (const target of saveTargets) {
    const saveBizRes: any = await fetchSaveFormData({
      instId: instanceId.value,
      procId: (profile.value as any)?.definitionId || '',
      procKey: (profile.value as any)?.definitionKey || '',
      taskId: taskId.value || '',
      currentStepId: target.currentStepId,
      shareStepId: target.shareStepId,
      formKey: target.formKey,
      formVersion: target.formVersion,
      formData: target.formData || {},
      isDraft: true,
      operator: ''
    });
    // 成功判定与 savedraft 一致：兼容 {success:true} 与 {data:{success:true}} 两种响应形态
    const hasError = saveBizRes?.error && String(saveBizRes.error).length > 0;
    const inner =
      saveBizRes && typeof saveBizRes.success !== 'boolean' && saveBizRes.data ? saveBizRes.data : saveBizRes;
    if (!((inner?.success === true || inner?.code === 200) && !hasError)) {
      throw new Error(`提交前表单保存失败${hasError ? `: ${saveBizRes.error}` : '，请重试'}`);
    }
  }
}

/**
 * 20261121-P1-3/P1-5 修复：提交成功后的统一清理（直提 / 步骤选择器两条提交路径共用）。
 * 1. 清空意见输入与同意/不同意勾选：不清的话，下一步提交会经 `payload.opinion || opinionTxt`
 *    把上一步的旧意见重复提交。
 * 2. 移除 URL 上的 taskId/stepId：这两个 computed 是 query 优先，提交后旧 taskId 已完成，
 *    不同步 URL 则同页连续办理（发起人兼下一节点审批人）第二次提交必用旧 taskId 失败。
 *    移除后自动回落到 loadProfile 刷新出的 profile.curTaskId / curStepId。
 * 调用时机：必须在提交日志记录之后（日志还要读意见内容）、loadProfile 完成之后
 * （保证回落到的是最新 profile 值）。
 */
function resetAfterSubmit() {
  opinionTxt.value = '';
  approvalResultVals.value = [];
  const nextQuery = { ...route.query };
  delete nextQuery.taskId;
  delete nextQuery.stepId;
  // 仅改 query 不改路径，不会触发组件重建；导航被路由守卫拦截时静默忽略（不影响已成功的提交）
  router.replace({ query: nextQuery }).catch(() => {});
}

/**
 * 提交任务（对齐 tr submitstp / stepSignSubmit 流程）
 * @param isRuleJump true=普通提交（走规则跳转） / false=自由调转
 *
 * 关键逻辑：
 * 1. 先获取下一步骤列表（fetchNextSteps），判断是否需要用户选择步骤
 *   - 如果只有 1 个默认步骤且不是 end，直接提交
 *   - 如果有多个步骤或需要自由调转，打开 StepSelector 让用户选择
 *   - 如果只有一个 end 步骤，提交后流程结束
 * 2. 用户选择步骤后，由 onStepSelectorOk 完成最终提交（带人员去重）
 */
async function submitstp(isRuleJump: boolean) {
  ruleJumpFlag.value = true;
  if (isRuleJump === false) {
    ruleJumpFlag.value = false;
  }

  // 20260731-防御：流程已结束时直接拒绝提交（无论 isRuleJump 是 true/false）
  // 20261202-防御：挂起冻结后禁止提交/自由调转（与 savedraft 同口径，按钮层已隐藏，这里兜底）
  const _profile: any = profile.value;
  const _isEnded = _profile && isEndedStatus(_profile.status);
  if (_isEnded || holdUpStatus.value === 1) {
    message.warning(_isEnded ? '该流程已结束，无需再提交' : '流程已冻结（挂起），不可提交');
    dataLoading.value = false;
    return;
  }

  // 1. 表单/意见校验
  if (approvalResultVals.value.length > 0 && !opinionTxt.value.trim()) {
    message.error('请填写审批意见');
    return;
  }
  if (opinionRequired.value && !opinionTxt.value.trim()) {
    message.error('意见不能为空');
    return;
  }
  if (requiredOption.value && approvalResultVals.value.length === 0) {
    message.warning('请选择同意/不同意');
    return;
  }

  // 如果没有 taskId，无法提交
  if (!taskId.value) {
    message.error('任务ID为空，无法提交');
    return;
  }

  // 20261104-chenweihua：请求层判重已删除，连点"提交/自由提交"会打出两条重复流转，
  // 这里用页面共用的 dataLoading 做在途互斥（与本文件退回、挂起等按钮同一套写法）。
  if (dataLoading.value) {
    message.warning('正在处理中，请稍候');
    return;
  }

  dataLoading.value = true;
  try {
    // 20261112-chenweihua：提交前先刷盘 oa-office 文档，否则用户填了没点文档保存的内容会丢；
    // 刷盘失败直接中止提交，避免流程数据与文档内容不一致。
    try {
      await formBodyRef.value?.flushOaOfficeForms?.();
    } catch (flushErr: any) {
      message.error(flushErr?.message || 'oa-office 文档保存失败，请重试后再提交');
      return;
    }
    // 20261121-P1-6 修复：oa-office 刷盘后，再把普通表单数据落物理业务表。
    // 失败直接抛错中止提交（走下方 catch 弹错误提示），避免"流程推进了但表单还是旧数据"。
    // 步骤选择器路径同样被覆盖：选择器是在本函数保存成功之后才打开的。
    await saveFormTablesBeforeSubmit();
    // 2. 获取下一步骤列表
    // 20260731-修复：request transform 已解包 R.data，res 本身就是数组，res?.data 永远 undefined
    const res = await fetchNextSteps(taskId.value);
    // 20260802-修复：request 实际返回 {data:[...]}; 用 Array.isArray(res?.data) 兜底
    const rawArr = Array.isArray(res) ? res : Array.isArray((res as any)?.data) ? (res as any).data : [];
    const nextSteps: any[] = rawArr;

    // 20261121-chenweihua：D3 会签 —— 后端按【协同工作】配置判定当前用户本次提交
    // "仅记录会签意见、不推进流程"（recordOnly=true，如：经办人未达提交门槛/非指定提交人）。
    // 此时无需选择下一步和人员：不带 nextStepId 直接提交，后端记录意见并标记本人已办，
    // 操作日志由后端统一写入（避免与下方前端日志重复）。
    if (nextSteps.length > 0 && nextSteps.every((s: any) => s.recordOnly === true)) {
      const collabMsg = await submitTaskToStep({ opinion: opinionTxt.value });
      message.success(collabMsg.data || '会签意见已记录');
      manualActiveStepId.value = '';
      curClickStepId.value = '';
      await Promise.all([loadProfile(), loadOpinions()]);
      resetAfterSubmit();
      return;
    }

    // 3. 判断是否需要打开步骤选择器
    // 20260731-重构：严格以 noDialog 为准，同时要求下一步已知（nextSteps.length === 1）。
    // 不弹框的条件（同时满足）：
    //   ① 下一步是已知的（有且仅有一个步骤）
    //   ② 步骤设置中打勾了"审批不弹框"（noDialog=true）
    //   ③ 下一步不是 end（20261121-P1-1 修复：end 必须弹框让用户确认"流程结束"，
    //      否则下方直提分支的 stepId!=='end' 不成立 → 抛"提交条件不满足"，最后一步永远提不出去）
    // 所有其他情况都弹框：0个步骤、多个步骤、单步骤但未勾"审批不弹框"、end步骤。
    const hasSingleStep = nextSteps.length === 1;
    const step = hasSingleStep ? nextSteps[0] : null;
    const noDialogChecked = step?.noDialog === true;
    const needSelector = !hasSingleStep || !noDialogChecked || step?.stepId === 'end';

    if (needSelector) {
      // 需要用户选择步骤，打开 StepSelector。
      // 20260731-修复：StepSelector 是 v-if 异步组件，必须先 show=true 触发挂载，
      //                再 await nextTick 等 ref 解析完成，才能调到 show()。
      //                否则首次提交时 stepSelectorRef.value 是 null。
      showStepSelector.value = true;
      await nextTick();
      // 20260731-修复：异步组件加载时间不确定，改用轮询等待，最长等 3 秒。
      // 每 30ms 检查一次 ref，30 * 100 = 3000ms 超时。
      let attempts = 0;
      const maxAttempts = 100;
      while (!stepSelectorRef.value && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 30));
        attempts++;
      }
      if (stepSelectorRef.value) {
        // 20260731-新增：兜底取真实流程标题，displayTitle 为空时尝试从 profile.title 取
        const titleForNotice =
          displayTitle.value || (profile.value as any)?.title || (profile.value as any)?.definitionName || '';
        // 20261111-chenweihua：自由调转（ruleJumpFlag=false）时传 true，
        // 让步骤选择器锁定为「自由提交」并隐藏动作类型选择；普通提交保持原样。
        stepSelectorRef.value.show(
          instanceId.value,
          taskId.value,
          stepId.value,
          titleForNotice,
          ruleJumpFlag.value === false
        );
      } else {
        console.error('[detail] StepSelector ref 未就位，无法打开步骤选择器');
        message.error('步骤选择器加载失败，请重试');
      }
      dataLoading.value = false;
      return;
    }

    // 4. 不需要选择步骤，直接提交（只有 hasSingleStep && noDialogChecked 时才走此分支）
    // end 步骤也走 StepSelector，让用户在选择器里看到"流程结束"的确认，避免误操作。
    // 20261121-chenweihua：D3 —— 后端可能返回会签提示文案（记录意见而非推进），优先展示
    let submitMsg: any = null;
    if (hasSingleStep && noDialogChecked && step?.stepId !== 'end') {
      // 下一步已知 + 步骤设置了"审批不弹框"：直接提交（后端会校验并返回明确错误）
      // 20261121-P1-2 修复：/next-steps 返回的是后端 NextStepVO，办理人字段叫
      // sponsorUserIds/participantUserIds（数组），而 submitTaskToStep 只读 sponsors/participants。
      // 之前把原始 VO 直接传入 → 办理人全空 → 后端 verifyBeforeSubmit 抛"下一步用户为空不能提交"。
      // 这里做字段映射；抄送人不映射（未触碰 ccUserIdsTouched，后端沿用步骤预设 copyList）。
      submitMsg = await submitTaskToStep({
        ...step,
        sponsors: step.sponsorUserIds,
        participants: step.participantUserIds
      });
    } else {
      // 不应该走到这里：所有其他情况 needSelector 都为 true，已在上面的 if(needSelector) 处理完并 return。
      // 为防万一，抛明确错误而不是静默失败。
      throw new Error('提交条件不满足，请刷新页面重试');
    }

    // 只有真正提交到后端了才显示"提交成功"，后端会抛出明确错误表示失败。
    message.success(submitSuccessText(submitMsg, step?.stepId === 'end'));
    // 20260731-新增：提交成功后清空手动选中的步骤，让 loadProfile 自动定位到最新激活步骤
    //   否则 manualActiveStepId 还在，导致 steps 始终显示老的高亮步骤。
    manualActiveStepId.value = '';
    curClickStepId.value = '';
    // 20260729-新增：提交成功后在日志面板也记录一条（前端 diff + 后端 extraData 下一步骤信息）
    try {
      const user = getCurrentUser();
      // 20260731-区分：自由提交（isRuleJump=false）记 FREE_SUBMIT，普通提交记 SUBMIT
      const logOperateType = ruleJumpFlag.value ? 'SUBMIT' : 'FREE_SUBMIT';
      // 20261110-chenweihua：意见的完整内容写进日志正文（只出现一次），
      // 旧实现截前 50 字且 extraData 里又存了一份，既看不全也重复。
      const submitOpinionPlain = (opinionTxt.value || '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim();
      const submitApproval = approvalResultVals.value[0] ? Number(approvalResultVals.value[0]) : null;
      const submitApprovalLabel = submitApproval === 1 ? '同意' : submitApproval === 2 ? '不同意' : '';
      // 20261202-chenweihua：提交日志也带上表单字段变更（旧实现只暂存记录 diff，
      // 用户改完字段不暂存直接提交时，日志里看不到任何字段改动）。
      const submitFieldChanges = calcCurrentFormChanges();
      const fieldChangeSuffix = submitFieldChanges.length
        ? `；修改表单字段：${submitFieldChanges.map(f => f.label || f.field).join('、')}`
        : '';
      await fetchAddInstOperateLog({
        instId: instanceId.value,
        stepId: curClickStepId.value || stepId.value,
        taskId: taskId.value,
        operateType: logOperateType,
        content: `[${ruleJumpFlag.value ? '提交' : '自由提交'}]${
          submitOpinionPlain ? ` 审批意见：${submitOpinionPlain}` : ' 审批意见：（未填写）'
        }${fieldChangeSuffix}`,
        opinion: submitOpinionPlain || undefined,
        approvalResult: (submitApproval != null ? String(submitApproval) : undefined) as any,
        userId: user.userId,
        userName: user.userName,
        extraData: JSON.stringify({
          ...(submitFieldChanges.length > 0 ? { formFields: submitFieldChanges } : {}),
          approvalResult: {
            before: '',
            after: submitApproval != null ? String(submitApproval) : '',
            beforeLabel: '',
            afterLabel: submitApprovalLabel
          },
          ruleJumpFlag: ruleJumpFlag.value
        })
      } as any);
      // 20261202-chenweihua：提交后步骤已推进、FormBody 将按新步骤重载，基线作废待重建
      formBaselineReady.value = false;
    } catch (e) {
      console.warn('[detail] 提交日志记录失败:', e);
    }
    await Promise.all([loadProfile(), loadOpinions()]);
    // 20261121-P1-3/P1-5：刷新完成后清意见 + 同步 URL（必须在日志与 loadProfile 之后，见函数注释）
    resetAfterSubmit();

    // 通知父窗口关闭（嵌入场景）
    if (window.parent && (window.parent as any).showClose) {
      (window.parent as any).showClose();
    }
  } catch (e: any) {
    console.error('[detail] 提交失败:', e);
    // 20261202-chenweihua：冻结/删除类业务错误转成友好文案（原样弹 axios 英文 message）
    message.error(friendlyErrorText(e, '提交失败'));
  } finally {
    dataLoading.value = false;
  }
}

/**
 * 20261201-chenweihua：提交成功提示统一取文案。
 * 后端 /workflow/task/complete 返回 R<Void>，请求层解包后回传整个 R 对象而非字符串，
 * 直接交给 message.success 只会渲染出图标、没有文字；只有字符串才是后端会签提示。
 */
function submitSuccessText(res: unknown, flowEnd = false): string {
  let text = '';
  if (typeof res === 'string') {
    text = res.trim();
  } else if (res && typeof res === 'object') {
    const inner = (res as any).data;
    if (typeof inner === 'string') text = inner.trim();
  }
  return text || (flowEnd ? '提交成功，流程已办结' : '提交成功，流程已流转至下一环节');
}

/**
 * 提交到指定步骤
 * @param nextStep 下一步骤信息（含可选的人员字段 sponsors/participants/ccUserIds 和 opinion）
 */
async function submitTaskToStep(nextStep: {
  stepId?: string;
  sponsors?: string[] | string;
  participants?: string[] | string;
  ccUserIds?: string[] | string;
  /** 20261121-chenweihua：用户是否显式增删改过抄送人（true 时 ccUserIds 才作为最终抄送人回传） */
  ccUserIdsTouched?: boolean;
  opinion?: string;
  /** 20260731-新增 */
  actionType?: 'next' | 'reject' | 'free';
  /** 20260731-新增 */
  rejectMode?: 'source' | 'target';
}) {
  // 合并人员（主办人优先，去重）
  const allTargetUserIds: string[] = [];
  const userIdSet = new Set<string>();

  // 标准化输入：支持数组和逗号分隔字符串两种格式
  const normalizeIds = (input: any): string[] => {
    if (!input) return [];
    if (Array.isArray(input)) {
      return input.map(id => String(id)).filter(Boolean);
    }
    if (typeof input === 'string') {
      return input
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
    }
    return [];
  };

  // 主办人优先加入
  for (const id of normalizeIds(nextStep?.sponsors)) {
    if (!userIdSet.has(id)) {
      userIdSet.add(id);
      allTargetUserIds.push(id);
    }
  }
  // 经办人加入（去重）
  for (const id of normalizeIds(nextStep?.participants)) {
    if (!userIdSet.has(id)) {
      userIdSet.add(id);
      allTargetUserIds.push(id);
    }
  }

  // 抄送人单独处理
  const finalCcUserIds = Array.from(new Set(normalizeIds(nextStep?.ccUserIds)));

  // 提交参数
  const submitParams: any = {
    instId: instanceId.value,
    stepId: curClickStepId.value || stepId.value,
    taskId: taskId.value,
    // 优先使用 nextStep 自带的 opinion（如 StepSelector 中填写），否则使用主页面意见
    opinion: (nextStep as any).opinion ?? opinionTxt.value,
    approvalResult: approvalResultVals.value[0] ? Number(approvalResultVals.value[0]) : undefined,
    ruleJumpFlag: ruleJumpFlag.value
  };

  // 下一步骤不是 end 时才传
  if (nextStep?.stepId && nextStep.stepId !== 'end') {
    submitParams.nextStepId = nextStep.stepId;
  }

  // 20260803-修复：把 sponsor / participants 单独传给后端，
  // 后端 TaskApplicationService.verifyBeforeSubmit() 会校验这两个字段是否非空。
  // 之前只传到 targetUserId（sponsor+participants 合并），后端校验不到 → 总是抛
  //   "下一步用户为空不能提交，请设置办理人员"
  // 即使明细弹窗里看到选了用户。
  // 同时保留 targetUserId 以兼容下游旧逻辑（部分下游代码仍按 targetUserId 处理）。
  if (nextStep?.sponsors) {
    const sponsors = normalizeIds(nextStep.sponsors);
    if (sponsors.length > 0) {
      submitParams.sponsor = sponsors.join(',');
    }
  }
  if (nextStep?.participants) {
    const participants = normalizeIds(nextStep.participants);
    if (participants.length > 0) {
      submitParams.participants = participants.join(',');
    }
  }

  if (allTargetUserIds.length > 0) {
    submitParams.targetUserId = allTargetUserIds.join(',');
  }

  // 20261121-chenweihua：抄送人以提交时最终选择为准（需求 1.3）。
  // 仅当用户在弹框里显式增删改过抄送人（ccUserIdsTouched）时才回传 ccUserIds：
  // - 非空 → 后端以该列表为最终抄送人；空串 → 用户显式清空，本次不抄送；
  // - 未触碰则不传，后端沿用步骤预设 copyList（保持"不动=按预设抄送"的默认行为）。
  if (nextStep?.ccUserIdsTouched) {
    submitParams.ccUserIds = finalCcUserIds.join(',');
  }

  // 20260731-新增：传递动作类型与退回二级模式
  if (nextStep?.actionType) {
    submitParams.actionType = nextStep.actionType;
  }
  if (nextStep?.rejectMode) {
    submitParams.rejectMode = nextStep.rejectMode;
  }

  return fetchSubmitTask(submitParams);
}

// 退回（对齐 tr sendBack line 2546-2582）
function sendBack() {
  if (readOnly.value) return message.warning('只读模式');
  if (!taskId.value) {
    message.error('任务ID为空，无法退回');
    return;
  }
  dialog.warning({
    title: '提示',
    content: '确定要退回吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 防止重复点击
      if (dataLoading.value) {
        message.warning('正在处理中，请稍候');
        return;
      }
      dataLoading.value = true;
      try {
        await fetchRejectTask({
          taskId: taskId.value,
          opinion: opinionTxt.value
        });
        message.success('退回成功');
        // 20260731-追加：记录退回日志
        await recordOperationLog(
          'BACK',
          `退回任务 ${taskId.value}`,
          {
            taskId: taskId.value
          },
          opinionTxt.value
        );
        await Promise.all([loadProfile(), loadOpinions()]);
      } catch (e: any) {
        console.error('[detail] 退回失败:', e);
        message.error(e?.message || '退回失败');
      } finally {
        dataLoading.value = false;
      }
    }
  });
}

// 抄送（对齐 tr ccInstInfo line 2583-2586）
function ccInstInfo() {
  if (readOnly.value) return message.warning('只读模式');
  openUserSelector('ccInstInfo');
}

// 临时加签（对齐 tr addNewTempSignUser line 2499-2502）
function addNewTempSignUser() {
  if (readOnly.value) return message.warning('只读模式');
  openUserSelector('tempSignUser');
}

// 流程图（对齐 tr seeprocess line 3142-3144）
async function seeprocess() {
  showProcessImage.value = true;
  // 20260729-新增：记录流程图按钮点击日志
  try {
    await fetchLogButtonClick({
      instId: instanceId.value,
      stepId: stepId.value,
      buttonType: 'PROC_IMAGE',
      content: '查看流程图'
    });
  } catch (e) {
    console.error('[detail] 流程图日志记录失败:', e);
  }
}

// 日志（对齐 tr seeProcInstLog line 3248-3250）
async function seeProcInstLog() {
  // 20261127-chenweihua：打开日志前先取一次「字段名 → 中文名」映射，传给日志面板。
  // 历史日志的 extraData 里只存了裸字段名，靠这份映射才能显示成「Fxxx（中文字段名）」。
  logFieldLabels.value = buildFormFieldLabels();
  showLogDrawer.value = true;
  // 20260729-新增：记录日志按钮点击日志
  try {
    await fetchLogButtonClick({
      instId: instanceId.value,
      stepId: stepId.value,
      buttonType: 'VIEW_LOG',
      content: '查看操作日志'
    });
  } catch (e) {
    console.error('[detail] 日志按钮日志记录失败:', e);
  }
}

// 挂起 / 取消挂起（对齐 tr hungup line 2612-2644）
async function hungup() {
  if (readOnly.value) return message.warning('只读模式');
  const isHold = holdUpStatus.value === 1;
  dialog.warning({
    title: '提示',
    content: isHold ? '确定要取消挂起吗？取消后流程恢复正常办理' : '确定要冻结该流程吗？冻结后将不再办理',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 防止重复点击
      if (dataLoading.value) {
        message.warning('正在处理中，请稍候');
        return;
      }
      dataLoading.value = true;
      try {
        if (isHold) {
          await fetchActivateProcess(instanceId.value);
        } else {
          await fetchProcessInstHoldUp({
            instId: instanceId.value,
            stepId: curClickStepId.value || stepId.value
          });
        }
        message.success(isHold ? '已取消挂起' : '已冻结');
        // 20260731-追加：记录冻结/解冻日志（HOLD/RESUME 是后端既有日志码，保持不变）
        await recordOperationLog(isHold ? 'RESUME' : 'HOLD', isHold ? '取消挂起（解冻）' : '冻结流程', {
          stepId: curClickStepId.value || stepId.value
        });
        await loadProfile();
      } catch (e: any) {
        console.error('[detail] 挂起/取消挂起失败:', e);
        message.error(e?.message || '操作失败');
      } finally {
        dataLoading.value = false;
      }
    }
  });
}

// 结束流程（对齐 tr complete line 2645-2665）
function complete() {
  if (readOnly.value) return message.warning('只读模式');
  dialog.warning({
    title: '提示',
    content: '确定要结束流程吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 防止重复点击
      if (dataLoading.value) {
        message.warning('正在处理中，请稍候');
        return;
      }
      dataLoading.value = true;
      try {
        await fetchStopProcessInst({
          instId: instanceId.value,
          stepId: curClickStepId.value || stepId.value
        });
        message.success('流程已结束');
        // 20260731-追加：记录结束流程日志
        await recordOperationLog(
          'END',
          '结束流程',
          {
            stepId: curClickStepId.value || stepId.value
          },
          opinionTxt.value
        );
        await loadProfile();
      } catch (e: any) {
        console.error('[detail] 结束流程失败:', e);
        message.error(e?.message || '结束失败');
      } finally {
        dataLoading.value = false;
      }
    }
  });
}

// 处理详情（对齐 tr lookDispose line 3613-3615）
function lookDispose() {
  showDisposeDetail.value = true;
  // 20260731-追加：记录查看流程信息日志
  recordOperationLog('VIEW_INST_INFO', '查看流程信息');
}

// 委托（对齐 tr entrust line 3616-3618）
function entrust() {
  if (readOnly.value) return message.warning('只读模式');
  showEntrustSelector.value = true;
}

// 催办（对齐 tr urgeInstUser line 3130-3141）
async function urgeInstUser() {
  if (readOnly.value) return message.warning('只读模式');
  if (!instanceId.value) {
    message.error('实例ID为空，无法催办');
    return;
  }
  if (dataLoading.value) {
    message.warning('正在处理中，请稍候');
    return;
  }
  dataLoading.value = true;
  try {
    await fetchUrgeProcess({ instId: instanceId.value, message: '请尽快处理' });
    message.success('催办成功');
    // 20260731-追加：记录催办日志
    await recordOperationLog('URGE', '催办流程', {
      taskId: taskId.value,
      message: '请尽快处理'
    });
  } catch (e: any) {
    console.error('[detail] 催办失败:', e);
    message.error(e?.message || '催办失败');
  } finally {
    dataLoading.value = false;
  }
}

// 撤回（对齐 tr withdraw - trunk 前端虽模板未引用，但保留实现）
async function withdraw() {
  if (readOnly.value) return message.warning('只读模式');
  if (!instanceId.value) {
    message.error('实例ID为空，无法撤回');
    return;
  }
  if (dataLoading.value) {
    message.warning('正在处理中，请稍候');
    return;
  }
  dataLoading.value = true;
  try {
    await fetchWithdrawProcess({ instId: instanceId.value, opinion: opinionTxt.value });
    message.success('撤回成功');
    // 20260731-追加：记录撤回日志
    await recordOperationLog(
      'WITHDRAW',
      '撤回流程',
      {
        taskId: taskId.value
      },
      opinionTxt.value
    );
    await Promise.all([loadProfile(), loadOpinions()]);
  } catch (e: any) {
    console.error('[detail] 撤回失败:', e);
    message.error(e?.message || '撤回失败');
  } finally {
    dataLoading.value = false;
  }
}

// 修改紧急程度（对齐 tr changeUrgency line 3095-3104）
// 20260716-修复：提交时将中文转为后端英文格式
async function changeUrgency() {
  if (!instanceId.value) {
    message.error('实例ID为空，无法修改紧急程度');
    return;
  }
  if (dataLoading.value) {
    message.warning('正在处理中，请稍候');
    return;
  }
  dataLoading.value = true;
  try {
    const oldUrgency = (profile.value as any)?.urgency;
    const englishUrgency = toEnglishUrgency(flowInstUrgency.value);
    await fetchChangeUrgency({
      instId: instanceId.value,
      urgency: englishUrgency // 转换为后端格式
    });
    if (profile.value) {
      (profile.value as any).urgency = englishUrgency;
    }
    message.success('紧急程度已更新');
    // 20260731-追加：记录修改紧急程度日志
    // 20261111-chenweihua：日志里一律写中文名，不写 very_urgent / urgent 这类后端枚举值，
    // 否则用户看到的是存储码而不是刚才选中的中文选项。
    const oldUrgencyCn = oldUrgency ? EN_TO_CN[oldUrgency] || oldUrgency : '一般';
    const newUrgencyCn = flowInstUrgency.value || toChineseUrgency(englishUrgency);
    await recordOperationLog('CHANGE_URGENCY', `将紧急程度从 ${oldUrgencyCn} 改为 ${newUrgencyCn}`, {
      oldUrgency: oldUrgencyCn,
      newUrgency: newUrgencyCn
    });
  } catch (e: any) {
    console.error('[detail] 修改紧急程度失败:', e);
    // 回退到原始值
    flowInstUrgency.value = toChineseUrgency((profile.value as any)?.urgency);
    message.error(e?.message || '紧急程度修改失败');
  } finally {
    dataLoading.value = false;
  }
}

// 折叠菜单调度
/**
 * 20261110-chenweihua：按钮中文名映射，用于点击审计日志。
 * 未列出的 key（procImage=流程图、instLog=操作日志）已经在各自函数里写过点击日志，
 * 不再重复记录，避免同一次点击出现两条一模一样的日志。
 */
// 操作类按钮清单：按钮显示由步骤配置决定，可点性统一按当前步骤主办/经办人身份判定。
const OPERATION_KEYS = [
  'submit',
  'saveDraft',
  'sendBack',
  'copyTo',
  'holdUp',
  'freeSubmit',
  'instEnd',
  'entrust',
  'addTempSignUser'
];

const BUTTON_CLICK_LABELS: Record<string, string> = {
  print: '打印',
  saveDraft: '暂存',
  submit: '提交',
  addTempSignUser: '临时加签',
  sendBack: '退回',
  copyTo: '抄送',
  holdUp: '挂起/取消挂起',
  freeSubmit: '自由提交',
  instEnd: '结束流程',
  instInfo: '流程信息',
  entrust: '委托',
  withdraw: '撤回'
};

const buttonDispatch: Record<string, () => void> = {
  print,
  saveDraft: () => savedraft(),
  submit: () => submitstp(true),
  addTempSignUser: addNewTempSignUser,
  procImage: seeprocess,
  instLog: seeProcInstLog,
  sendBack,
  copyTo: ccInstInfo,
  holdUp: hungup,
  freeSubmit: () => submitstp(false),
  instEnd: complete,
  instInfo: lookDispose,
  entrust,
  withdraw
};

function dispatchButton(key: string) {
  if (readOnly.value && !['print', 'procImage', 'instLog', 'instInfo'].includes(key)) {
    message.warning('只读模式');
    return;
  }
  // 非本步骤主办人/经办人：所有操作类按钮一律拦截，后端也会拒绝，
  // 在入口挡住可避免再弹"无权提交/操作该任务：当前用户不是办理人"。
  // 20261203-chenweihua：冻结态的「取消挂起(holdUp)」放行——管理员可能不是本步骤办理人，
  // 若按办理人拦截将无人能解冻；激活权限由后端 activate 接口把关。
  if (OPERATION_KEYS.includes(key) && !isStepHandler.value && !(key === 'holdUp' && holdUpStatus.value === 1)) {
    message.warning('当前用户不是本步骤主办人或经办人，无权操作');
    return;
  }
  // 20260731-防御：流程已结束时，提交/暂存/退回等按钮必须禁用
  //   即使 cmpvisi 没正确同步（vue computed 还没更新），这里也兜底拦住，
  //   避免误点提交后弹"未返回下一步骤"提示（流程结束本不应有下一步骤）。
  const p: any = profile.value;
  // 后端全局把 Number 序列化成字符串，终态判断必须先转数字
  const isEnded = p && [3, 4, 9, 99].includes(Number(p.status));
  if (
    isEnded &&
    ['submit', 'savedraft', 'refund', 'sendBack', 'freeSubmit', 'holdUp', 'instEnd', 'entrust', 'hungup'].includes(key)
  ) {
    message.warning('该流程已结束，该操作不可用');
    return;
  }
  // 20261202-chenweihua：挂起冻结后除「取消挂起(holdUp)」外的所有实例操作兜底拦截，
  // 与 cmpvisi 同口径——避免 computed 未同步时误点；表单编辑/上传/意见由 FormBody 只读态拦截。
  if (
    holdUpStatus.value === 1 &&
    [
      'submit',
      'saveDraft',
      'sendBack',
      'copyTo',
      'freeSubmit',
      'instEnd',
      'entrust',
      'addTempSignUser',
      'withdraw'
    ].includes(key)
  ) {
    message.warning('流程已冻结（挂起），该操作不可用');
    return;
  }
  const fn = buttonDispatch[key];
  // 20261110-chenweihua：按钮点击审计。顶栏所有按钮都从 dispatchButton 进来，
  // 这里统一补一条点击日志，保证"点了什么"有据可查（哪怕后续请求失败或用户取消弹窗）。
  // procImage / instLog 自身已写过点击日志，跳过以免同一次点击出现两条。
  if (BUTTON_CLICK_LABELS[key]) {
    recordOperationLog('BUTTON_CLICK', `点击按钮：${BUTTON_CLICK_LABELS[key]}`, { button: key }).catch(e =>
      console.warn('[detail] 按钮点击日志记录失败:', e)
    );
  }
  // 20261130-chenweihua：按步骤配置执行该按钮的附加操作，失败不打断按钮本身的功能
  const appendStepId = curClickStepId.value || stepId.value;
  if (instanceId.value && appendStepId) {
    triggerStepAppendFun({ instId: instanceId.value, stepId: appendStepId, button: key }).catch(e =>
      // eslint-disable-next-line no-console
      console.warn('[detail] 按钮附加操作触发失败:', e)
    );
  }
  if (fn) {
    fn();
  } else {
    message.info(`功能开发中: ${key}`);
  }
}

// 选人回调（统一走文档版 UserSelector，对齐 docs/20260515-UserSelector 用户选择器使用指南.md）
// userSelectorType 决定业务路由：
//   'ccInstInfo'      → 抄送
//   'tempSignUser'    → 加签
//   'addSponsor'      → StepSelector 添加主办人
//   'addParticipant'  → StepSelector 添加经办人
//   'addCopy'         → StepSelector 添加抄送人
async function onUserSelectorConfirm(users: any[]) {
  if (!users || users.length === 0) return;
  const type = userSelectorType.value;

  // 新版 UserItem 字段（见 docs/20260515-UserSelector 用户选择器使用指南.md）：
  // { id: string|number, name, position?, dept?, photo?, onTheJob?, isfav? }
  const normalized = users.map((u: any) => ({
    id: u.id ?? u.userId ?? u.loginName,
    name: u.name ?? u.nickName ?? u.userName,
    nickName: u.name ?? u.nickName ?? u.userName,
    userName: u.loginName ?? u.userName ?? u.name,
    photo: u.photo ?? u.avatar ?? ''
  }));

  // 抄送/加签业务：旧代码字段（userId/userName）来自 { userId, userName } 转换
  const userIds = normalized.map((u: any) => u.id).join(',');
  const userNames = normalized.map((u: any) => u.name).join(',');

  if (type === 'ccInstInfo') {
    dialog.warning({
      title: '提示',
      content: `确定抄送给 ${userNames} 吗？`,
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await fetchCCProcess({
            instId: instanceId.value,
            targetUserId: userIds,
            reason: '抄送'
          });
          message.success('抄送成功');
          // 20260731-追加：记录抄送日志
          await recordOperationLog('COPY_TO', `抄送给 ${userNames}`, {
            ccUserIds: userIds,
            ccUserNames: userNames
          });
        } catch (e: any) {
          message.error(e?.message || '抄送失败');
        }
      }
    });
  } else if (type === 'tempSignUser') {
    try {
      /**
       * 20261127-chenweihua：加签/临时经办人接口只收单个 targetUserId，
       * 之前把多选结果用逗号拼成一个字符串传过去（"1,2"），后端按单个ID解析会失败。
       * 改为逐个调用，多选也能正常加签。
       */
      for (const u of normalized) {
        // reason 为后端加签备注字段，服务参数类型暂未声明，按真实载荷做精确边界断言（运行时保持不变）
        await fetchAddTempSignUser({
          taskId: taskId.value,
          targetUserId: u.id,
          reason: '临时加签'
        } as unknown as Parameters<typeof fetchAddTempSignUser>[0]);
      }
      message.success('加签成功');
      // 20260731-追加：记录加签日志
      await recordOperationLog('ADD_SIGN_USER', `临时加签给 ${userNames}`, {
        targetUserIds: userIds,
        targetUserNames: userNames
      });
      // 20261127-chenweihua：加签后刷新概况，让「当前办理人」与操作按钮立刻反映新经办人
      await loadProfile();
    } catch (e: any) {
      message.error(e?.message || '加签失败');
    }
  } else if (type === 'addSponsor') {
    stepSelectorRef.value?.setAddedUsers('sponsor', normalized);
  } else if (type === 'addParticipant') {
    stepSelectorRef.value?.setAddedUsers('participant', normalized);
  } else if (type === 'addCopy') {
    stepSelectorRef.value?.setAddedUsers('copy', normalized);
  }
}

function onUserSelectorCancel() {
  // 文档版 UserSelector 内部通过 visible.value 控制显示，
  // 取消事件不需主动关闭；只需清空路由状态避免下次误触发。
  userSelectorType.value = 'ccInstInfo';
}

// 委托选择器回调（对齐 tr entrustSelectorModel.ok 回调）
/**
 * 20261127-chenweihua：委托接口由 EntrustSelector 内部调用（后端 delegateTask 已做
 * 「必须有待办 + 换成本步骤受托人」的强校验），这里**不能再调一次**委托接口，
 * 否则会重复委托、并把「委托成功」变成二次请求失败后的错误提示。
 * 只补操作日志并关闭弹窗。
 */
async function onEntrustOk(data: { userId: string; userName: string; msg: string }) {
  try {
    await recordOperationLog(
      'ENTRUST',
      `委托给 ${data.userName}`,
      {
        targetUserId: data.userId,
        targetUserName: data.userName,
        reason: data.msg || '委托'
      },
      data.msg
    );
  } finally {
    showEntrustSelector.value = false;
  }
}

// StepSelector 回调（对齐 tr selstepok line 2454-2490）
/**
 * 步骤选择器确认回调（对齐 tr stpselector.ok 回调）
 * @description 处理 StepSelector 组件确认提交后的逻辑
 *
 * 关键处理：
 * 1. 人员去重：主办人 + 经办人 + 抄送人 可能包含同一个人，需要在提交前去重
 * 2. 提交参数构建：组装后端所需的 nextStepId、targetUserIds 等参数
 * 3. 异常处理：捕获网络/API 错误，给用户友好提示
 */
async function onStepSelectorOk(payload: {
  nextStepId?: string;
  sponsor?: string;
  participants?: string;
  ccUserIds?: string;
  /** 20261121-chenweihua：用户是否显式增删改过抄送人（StepSelector 回传） */
  ccUserIdsTouched?: boolean;
  message?: string;
  opinion?: string;
  attachments?: any[];
  isFlowEnd?: boolean;
  /** 20260731-新增：动作类型 next | reject | free */
  actionType?: 'next' | 'reject' | 'free';
  /** 20260731-新增：退回二级模式 source | target */
  rejectMode?: 'source' | 'target';
}) {
  if (!payload) {
    message.error('提交参数无效');
    return;
  }

  // 校验必要参数
  if (!taskId.value) {
    message.error('任务ID为空，无法提交');
    return;
  }

  // 20261104-chenweihua：步骤选择器"确定"连点（或回车 + 点击各触发一次）会重复流转，
  // 请求层已不再判重，这里按同页共用的 dataLoading 做在途互斥。
  if (dataLoading.value) {
    message.warning('正在处理中，请稍候');
    return;
  }

  dataLoading.value = true;
  try {
    // 1. 构建下一步骤信息对象（人员数据从字符串转为数组）
    // StepSelector 返回 sponsor/participants/ccUserIds 都是逗号分隔的字符串
    const nextStepInfo = {
      stepId: payload.isFlowEnd ? 'end' : payload.nextStepId,
      sponsors: payload.sponsor || '',
      participants: payload.participants || '',
      ccUserIds: payload.ccUserIds || '',
      // 20261121-chenweihua：透传抄送触碰标记，决定 ccUserIds 是否作为最终抄送人
      ccUserIdsTouched: payload.ccUserIdsTouched === true,
      // 优先使用 StepSelector 中填写的意见，否则使用主页面意见
      opinion: payload.opinion || opinionTxt.value,
      // 20260731-新增：动作类型与退回二级模式
      actionType: payload.actionType || 'next',
      rejectMode: payload.rejectMode
    };

    // 2. 调用统一的提交函数（内部已做人员去重和参数标准化）
    // 20261121-chenweihua：D3 —— 后端可能返回会签提示文案（记录意见而非推进），优先展示
    const collabMsg = await submitTaskToStep(nextStepInfo);

    message.success(submitSuccessText(collabMsg, payload.isFlowEnd));
    showStepSelector.value = false;
    // 20260731-新增：提交成功后清空手动选中的步骤，让 loadProfile 自动定位到最新激活步骤
    manualActiveStepId.value = '';
    curClickStepId.value = '';

    // 20260729-新增：提交成功后在日志面板也记录一条（前端 diff + 后端 extraData 下一步骤信息）
    try {
      const user = getCurrentUser();
      // 20260731-区分：按 actionType 区分三种操作类型
      const actionType = payload.actionType || 'next';
      const typeMap: Record<string, string> = {
        next: ruleJumpFlag.value ? 'SUBMIT' : 'FREE_SUBMIT',
        reject: 'REJECT',
        free: 'FREE_SUBMIT'
      };
      const logOperateType = typeMap[actionType] || 'SUBMIT';
      const actionLabel = { next: '提交', reject: '退回', free: '自由提交' }[actionType] || '提交';
      // 20261202-chenweihua：提交/退回日志也带上表单字段变更（与直提路径同口径）
      const selectorFieldChanges = calcCurrentFormChanges();
      const selectorFieldSuffix = selectorFieldChanges.length
        ? `；修改表单字段：${selectorFieldChanges.map(f => f.label || f.field).join('、')}`
        : '';
      await fetchAddInstOperateLog({
        instId: instanceId.value,
        stepId: curClickStepId.value || stepId.value,
        taskId: taskId.value,
        operateType: logOperateType,
        content: `[${actionLabel}] → ${payload.nextStepId || 'end'}，意见：${(payload.opinion || opinionTxt.value || '').substring(0, 50)}${selectorFieldSuffix}`,
        opinion: payload.opinion || opinionTxt.value || undefined,
        approvalResult: (approvalResultVals.value[0] ? String(Number(approvalResultVals.value[0])) : undefined) as any,
        userId: user.userId,
        userName: user.userName,
        extraData: JSON.stringify({
          ...(selectorFieldChanges.length > 0 ? { formFields: selectorFieldChanges } : {}),
          actionType,
          nextStepId: payload.isFlowEnd ? 'end' : payload.nextStepId || '',
          sponsors: payload.sponsor || '',
          participants: payload.participants || '',
          ccUserIds: payload.ccUserIds || '',
          opinion: payload.opinion || opinionTxt.value || '',
          approvalResult: approvalResultVals.value[0] ? Number(approvalResultVals.value[0]) : null,
          ruleJumpFlag: ruleJumpFlag.value
        })
      } as any);
      // 20261202-chenweihua：提交/退回后步骤已推进、FormBody 将按新步骤重载，基线作废待重建
      formBaselineReady.value = false;
    } catch (e) {
      console.warn('[detail] 提交日志记录失败:', e);
    }

    // 刷新数据
    await Promise.all([loadProfile(), loadOpinions()]);
    // 20261121-P1-3/P1-5：刷新完成后清意见 + 同步 URL（必须在日志与 loadProfile 之后，见函数注释）
    resetAfterSubmit();

    // 通知父窗口关闭（嵌入场景）
    if (window.parent && (window.parent as any).showClose) {
      (window.parent as any).showClose();
    }
  } catch (e: any) {
    console.error('[detail] 步骤提交失败:', e);
    // 20261202-chenweihua：冻结/删除类业务错误转成友好文案（原样弹 axios 英文 message）
    message.error(friendlyErrorText(e, '提交失败'));
  } finally {
    dataLoading.value = false;
  }
}

// 数据选择器回调（对齐 tr selectData line 3374-3498）
async function onDataSelectorOk(payload: { module: string; id?: string; dataContent: string }) {
  if (!payload) return;
  // 20260801-防御：已办/已结束步骤即便 UI 漏了拦截，函数也直接拒绝。
  if (!canEditStepData()) {
    message.warning('当前步骤不可编辑相关数据');
    return;
  }
  showDataSelector.value = false;
  // 20260721-健壮性：moduleName / dataContent 长度兜底，避免超出 DB 列限制或导致前端渲染卡顿。
  const MAX_MODULE = 50;
  const MAX_CONTENT = 4000;
  const safeModule = (payload.module || '').toString().slice(0, MAX_MODULE);
  const safeContent = (payload.dataContent || '').toString().slice(0, MAX_CONTENT);
  if (!safeModule) {
    message.warning('模块为空，已忽略');
    return;
  }
  const next = [...relatedDataList.value, { moduleName: safeModule, dataContent: safeContent }];
  relatedDataList.value = next;
  // 20260720-修复：选择数据后立即持久化（与旧前端 selectData 行为一致）。
  // 后端 saveInstRelatedData 是按 stepId 全删全增，所以一次保存即可。
  try {
    await fetchSaveRelatedData({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value,
      dataList: next.map(d => ({
        moduleName: d.moduleName,
        dataContent: d.dataContent
      }))
    });
    message.success('已保存相关数据');
    // 20260731-追加：记录保存相关数据日志
    await recordOperationLog('ADD_RELATED', `添加相关数据：${safeModule}`, {
      moduleName: safeModule,
      dataContentSnippet: safeContent.substring(0, 100)
    });
  } catch (e: any) {
    message.error(e?.message || '相关数据保存失败');
  }
}

// FormDetail 关联表单展示回调（对齐 tr openForm / seemore / editmore line 3792-3812）
const formDetailItem = ref<any>(null);
function openForm(item: MoreForm) {
  formDetailItem.value = item;
  showFormDetail.value = true;
  // 20260731-新增：记录查看关联表单日志
  recordOperationLog('VIEW_FORM', `查看关联表单：${item?.title || item?.id || ''}`, {
    formId: item?.id,
    formTitle: item?.title
  }).catch(e => console.warn('[openForm] 记录关联表单日志失败:', e));
}

// 提交意见（对齐 tr submitopi line 2762-2792）
async function submitopi() {
  if (submitOpinionLoading.value) return;
  // 20260801-防御：流程已结束时直接拒绝提交意见（与 _isEnded 判断一致）。
  // 即便前端 UI 没及时隐藏意见编辑区，也不允许已结束流程再产生意见记录。
  const _opiProfile: any = profile.value;
  const opiIsEnded = _opiProfile && [3, 4, 9, 99].includes(Number(_opiProfile.status));
  if (opiIsEnded) {
    message.warning('该流程已结束，不能再提交意见');
    return;
  }
  // 20260801-防御：已办步骤默认禁止提交意见，除非"允许后补意见"开关打开。
  // 与 FormBody.showOpinionEditSection 规则保持一致，防止 UI 渲染但函数仍可调用的情况。
  const _opiCurStep = currentStep.value as any;
  if (_opiCurStep && _opiCurStep.status === 'completed' && !allowBackupOpinion.value) {
    message.warning('当前步骤已办，未开启"后补意见"，不能提交意见');
    return;
  }
  if (opinionRequired.value && !opinionTxt.value.trim()) {
    message.error('请填写意见');
    return;
  }
  // 20260720-新增：requiredOption 开启时必须勾选同意/不同意
  if (requiredOption.value && (!approvalResultVals.value || approvalResultVals.value.length === 0)) {
    message.error('请选择审批结果（同意/不同意）');
    return;
  }
  // 20260720-新增：relatedDataRequired 开启时必须至少添加一条相关数据
  if (relatedDataRequired.value && (!relatedDataList.value || relatedDataList.value.length === 0)) {
    message.error('请添加至少一条相关数据');
    return;
  }
  // 20260721-健壮性：content 兜底避免发送 undefined（虽然后端 required）
  const safeContent = (opinionTxt.value || '').trim();
  if (!safeContent && !opinionRequired.value) {
    // 不要求时允许空内容，但需要至少有一项数据（附件/审批结果/相关数据任一）
    const hasApproval = approvalResultVals.value && approvalResultVals.value.length > 0;
    const hasAttachment = opiattaches.value && opiattaches.value.length > 0;
    const hasRelatedData = relatedDataList.value && relatedDataList.value.length > 0;
    if (!hasApproval && !hasAttachment && !hasRelatedData) {
      message.error('意见内容、审批结果、附件、相关数据至少填一项');
      return;
    }
  }
  submitOpinionLoading.value = true;
  try {
    // 20260720-修复：意见附件 JSON 数组字符串，元素含 url/name 字段。
    // 后端 OpinionPO.attachments 列落库；前端 OpinionList 解析显示附件链接。
    const attachments =
      opiattaches.value && opiattaches.value.length > 0
        ? JSON.stringify(opiattaches.value.filter((f: any) => f.url).map((f: any) => ({ url: f.url, name: f.name })))
        : undefined;
    // 20260720-新增：审批结果（多选用逗号分隔，单取首项 1=同意 / 2=不同意）
    let approvalCsv: string | undefined;
    if (approvalResultVals.value && approvalResultVals.value.length > 0) {
      approvalCsv = approvalResultVals.value
        .map(v => String(v))
        .filter(v => v)
        .join(',');
    }
    await fetchAddOpinion({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value,
      content: opinionTxt.value,
      opinionType: 'normal',
      attachments,
      approvalResult: approvalCsv,
      saveType: 'submit'
    });
    message.success('意见已提交');
    // 20260731-追加：记录提交意见日志
    // 20261110-chenweihua：日志里必须能看到「这一次提交的完整意见内容」（只显示一次）。
    // 旧实现只截前 50 字，而 opinion 参数在 content 非空时不会被落库，等于详情全丢。
    // 这里把去标签后的纯文本完整写进 content，extraData 只保留附件/审批结果，避免同一段意见出现两遍。
    const opinionPlain = (opinionTxt.value || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim();
    const opinionFileNames = (opiattaches.value || []).map((f: any) => f.name).filter(Boolean);
    const approvalLabel = approvalCsv === '1' ? '同意' : approvalCsv === '2' ? '不同意' : approvalCsv || '';
    await recordOperationLog(
      'SUBMIT_OPINION',
      `提交意见：${opinionPlain}${opinionFileNames.length ? `（附件：${opinionFileNames.join('、')}）` : ''}`,
      {
        // 形状必须与 ProcessInstOperateLog 的 extraData 渲染器一致，否则详情块渲染不出来
        attachments: opinionFileNames.map(name => ({ name, before: null, after: name })),
        approvalResult: {
          before: '',
          after: approvalCsv || '',
          beforeLabel: '',
          afterLabel: approvalLabel
        }
      },
      opinionPlain || undefined,
      approvalResultVals.value?.[0] ? Number(approvalResultVals.value[0]) : undefined
    );
    opinionTxt.value = '';
    approvalResultVals.value = [];
    opiattaches.value = [];
    await loadOpinions();
  } catch (e: any) {
    message.error(e?.message || '提交失败');
  } finally {
    submitOpinionLoading.value = false;
  }
}

// 附件上传
/**
 * 20261110-chenweihua：附件上传完成回调（FormBody 通过 upload-finished 抛出）。
 *
 * 背景：NUpload 在受控模式下（:file-list）会用父级旧值覆盖内部列表，
 * 上传成功后从 fileList 回读 URL 并不可靠 —— 线上表现就是「选了文件没反应、
 * 提交后意见里没有附件」。现在改为事件驱动、单一数据源：
 *   - opinion：直接写入 opiattaches，页面立刻出现文件标签，提交意见时随请求落库；
 *   - public：立即调用公共附件入库接口，再重新拉取列表。
 */
async function onUploadFinished(payload: {
  source: 'public' | 'opinion';
  id: string;
  name: string;
  url: string;
  size: number;
}) {
  if (payload.source === 'opinion') {
    // 同一文件重复上传按 url 去重，避免提交时重复落库
    if (!opiattaches.value.some(f => f.url === payload.url)) {
      opiattaches.value = [
        ...opiattaches.value,
        { id: payload.id, name: payload.name, status: 'finished', url: payload.url }
      ];
    }
    return;
  }

  if (!canEditStepData()) {
    message.warning('当前步骤不可上传公共附件');
    return;
  }
  try {
    await fetchUploadAttachment({
      instId: instanceId.value,
      stepId: curClickStepId.value || stepId.value || undefined,
      fileName: payload.name,
      fileUrl: payload.url,
      fileSize: payload.size
    } as any);
    await loadAttachments();
  } catch (e: any) {
    console.error('[Detail] 公共附件入库失败:', e);
    message.error(`公共附件 "${payload.name}" 关联到实例失败`);
  }
}

/** 20261110-chenweihua：移除尚未提交的意见附件（仅前端列表，不涉及后端已有数据） */
function removeOpinionFile(f: { id: string; name: string; url?: string }) {
  opiattaches.value = opiattaches.value.filter(item => (f.url ? item.url !== f.url : item.id !== f.id));
}

// 删除公共附件（对齐 tr removeatt line 2938-2965）
async function removeatt(att: FlowAttachmentItem) {
  dialog.warning({
    title: '提示',
    content: `确定删除附件 "${att.filename}" 吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchDeleteAttachment(att.id);
        message.success('已删除');
        // 20260731-追加：记录删除附件日志
        await recordOperationLog('DELETE_ATT', `删除附件：${att.filename}`, {
          attId: att.id,
          fileName: att.filename
        });
        await loadAttachments();
      } catch (e: any) {
        message.error(e?.message || '删除失败');
      }
    }
  });
}

// 20260721-修复：下载走鉴权 download-url 接口，避免 403 拒绝访问；
// 已读和编辑打开预览（保留 fileurl 直连）。同时降级兜底 + 错误提示。
async function downloadAttachment(att: DetailAttachmentItem) {
  if (!att) {
    message.warning('附件为空');
    return;
  }
  // 没有 fileId 时直接走 fileurl 兜底
  if (!att.fileId) {
    if (att.fileurl) {
      window.open(resolvePreviewFileUrl(att.fileurl), '_blank');
    } else {
      message.warning('附件无 ID 也无 URL，无法下载');
    }
    return;
  }
  let url = '';
  try {
    const res = await fetchAttachmentDownloadUrl(String(att.fileId));
    // 后端 R.ok(String) → response.data.data = "url"；request 包装后 res.data = "url"。
    // 兼容后端未来可能直接返回 {downloadUrl: "..."} 结构。
    const data: any = res.data;
    if (typeof data === 'string') {
      url = data;
    } else if (data && typeof data === 'object' && typeof data.downloadUrl === 'string') {
      url = data.downloadUrl;
    }
  } catch (e: any) {
    console.warn('[Detail] downloadAttachment fetch err:', e);
  }
  if (url) {
    // 20261004-chenweihua：原手写检查只挡 javascript:/data:text/html，漏了 vbscript:/file:/其余 data: 载荷；
    // 改走 safeOpenUrl 协议白名单。
    // 20261110-chenweihua：后端返回的是 "${flowengine.file.access-url}/相对路径"（默认 /files/xxx），
    // 属于静态模块目录，必须原样访问；旧代码硬拼 formhost('/api') 会变成 /api/files/xxx → 404。
    // 统一交给 resolvePreviewFileUrl（已自带 http/blob/data 与绝对路径原样返回）。
    const finalUrl = resolvePreviewFileUrl(url);
    if (!safeOpenUrl(finalUrl, '_blank')) {
      message.error('下载链接包含不安全协议，已拦截');
    }
    return;
  }
  // 降级用 fileurl 直连（兜底）
  if (att.fileurl) {
    message.info('已切换到文件直连下载');
    window.open(resolvePreviewFileUrl(att.fileurl), '_blank');
  } else {
    message.warning('无法获取下载链接');
  }
  // 20260731-新增：记录下载附件日志
  recordOperationLog('DOWNLOAD_ATT', `下载附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[downloadAttachment] 记录下载日志失败:', e));
}
function readAtt(att: DetailAttachmentItem) {
  if (!att || !att.fileurl) {
    message.warning('附件无预览链接');
    return;
  }
  openFilePreview({
    fileName: att.filename || att.fileName || '文件',
    fileHref: att.fileurl ? resolvePreviewFileUrl(att.fileurl) : '',
    fileId: att.fileId || null,
    fileSize: (att as any).fileSize ?? (att as any).filesize ?? null
  });
  // 20260731-新增：记录查看附件日志
  recordOperationLog('VIEW_ATT', `预览附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[readAtt] 记录预览日志失败:', e));
}
function editAtt(att: DetailAttachmentItem) {
  if (!att || !att.fileurl) {
    message.warning('附件无预览链接');
    return;
  }
  openFilePreview({
    fileName: att.filename || att.fileName || '文件',
    fileHref: att.fileurl ? resolvePreviewFileUrl(att.fileurl) : '',
    fileId: att.fileId || null,
    fileSize: (att as any).fileSize ?? (att as any).filesize ?? null
  });
  // 20260731-新增：记录编辑附件日志
  recordOperationLog('EDIT_ATT', `编辑附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[editAtt] 记录编辑日志失败:', e));
}

// 删除相关数据（对齐 tr removeRelevant line 3685-3687）
// 20260720-修复：删除后立即持久化，避免下次加载时数据"复活"。
async function removeRelevant(index: number) {
  if (dealFlag.value) return;
  // 20260801-防御：已办/已结束步骤不允许删除相关数据。
  if (!canEditStepData()) {
    message.warning('当前步骤不可编辑相关数据');
    return;
  }
  const removed = relatedDataList.value[index];
  relatedDataList.value.splice(index, 1);
  try {
    // 旧前端：通过 /inst/deleteInstRelatedDataById 按 ID 删除；这里按 id 没有就用全量替换的策略。
    // 当前实现依赖 (instId, stepId) 唯一一份相关数据，所以直接全量保存剩余项即可。
    await fetchSaveRelatedData({
      instanceId: instanceId.value,
      stepId: curClickStepId.value || stepId.value,
      dataList: relatedDataList.value.map(d => ({
        moduleName: d.moduleName,
        dataContent: d.dataContent
      }))
    });
    // 20260731-追加：记录删除相关数据日志
    await recordOperationLog('DELETE_RELATED', `删除相关数据：${removed?.moduleName || ''}`, {
      moduleName: removed?.moduleName,
      dataContent: removed?.dataContent
    });
    void removed;
  } catch (e: any) {
    // 回滚内存，保持一致
    if (removed) {
      relatedDataList.value.splice(index, 0, removed);
    }
    message.error(e?.message || '相关数据删除失败');
  }
}

// 20260801-新增：判断当前能否在【公共附件/相关数据/意见】等模块"新建/编辑"。
// 规则与 FormBody.canEditStepData 一致（额外保留与后端/backUp 的差异）：
//   - 流程已结束（status 3/9/99）→ 禁止
//   - 流程挂起（holdUpStatus === 1）→ 禁止
//   - readOnly=true → 禁止
//   - 当前步骤非 current（不是待办）→ 禁止（公共附件/相关数据无后补概念）
// 与"提交意见"不同：意见允许"已办 + allowBackupOpinion"时仍可编辑，所以单独判断。
// 返回 true 表示可以编辑/新建；false 表示已锁定，调用方应直接 return。
function canEditStepData(): boolean {
  const p: any = profile.value;
  // 后端全局把 Number 序列化成字符串，终态判断必须先转数字
  const isEnded = p && [3, 4, 9, 99].includes(Number(p.status));
  if (isEnded) return false;
  if (readOnly.value || holdUpStatus.value === 1) return false;
  const stepStatus = (currentStep.value as any)?.status as string | undefined;
  // 20260802-修复：后端 buildStepsForFrontend() 返回的 status 是 'process'/'finish'/'wait'，
  //   而不是 'current'。之前写的是 'current' 导致 canEditStepData() 永远返回 false，
  //   待办人无法编辑公共附件/相关数据/意见反馈（即使当前步骤 status='process'）。
  return stepStatus === 'process';
}

// 打开数据选择器（对齐 tr getDataList(2) line 3365-3372）
// 20260801-防御：已办/已结束步骤不能打开数据选择器添加相关数据。
function getDataList(_type: number) {
  if (dealFlag.value || readOnly.value) return;
  if (!canEditStepData()) {
    message.warning('当前步骤不可编辑相关数据');
    return;
  }
  showDataSelector.value = true;
}

// 提交按钮（提交意见，调用 submitopi）
// 20260721-健壮性：提交中再次点击直接 return，避免重复提交插入多条意见。
const submitOpinionLoading = ref(false);
async function submitOpinion() {
  if (submitOpinionLoading.value) return;
  await submitopi();
}

// 上传返回头
function getApprovalResult(): (string | number)[] {
  return approvalResultVals.value;
}

// 初始化（对齐 tr mounted line 1949-2003 + created setTimer）
onMounted(() => {
  // 20260728-修复：强制重置 manualActiveStepId 和 curClickStepId
  // 不论之前 KeepAlive 缓存了什么，每次 onMounted 都必须回到默认待办 curStepId。
  // 配合 builtin.ts 已关闭 keepAlive，双重保险。
  // 20260803-说明：activeStepIdx 不再预设 0；loadProfile() 内部会根据步骤状态（process/finish/wait）
  // 一次性确定正确的步骤并赋值给 activeStepIdx / manualActiveStepId / curClickStepId，
  // 完全消除"先用第一步渲染、再切到当前步骤"的中间过渡。
  manualActiveStepId.value = '';
  curClickStepId.value = '';

  if (!instanceId.value) {
    console.error('[Detail] onMounted: instanceId 为空，URL 参数可能没解析对', {
      routeParams: route.params,
      routeQuery: route.query
    });
    return;
  }

  // 20261127-chenweihua-性能优化：URL 自带 stepId + taskId 时（从自己的待办/已办点进来），
  // 意见 / 附件 / 关联数据 / 拼接表这 4 个步骤级接口与 profile 没有依赖关系，
  // 直接与 profile 并发先发出去，省掉 profile 这整个串行 RTT
  // （实测这 4 个请求本身各还有 60~120ms 的同域排队）。
  // 只带 stepId 时仍按老顺序：那说明调用方没带任务，实例读权限还没被 profile 校验过，
  // 先发会穿透到请求层弹错误提示（请求层失败即提示，业务 catch 拦不住）。
  // loadProfile 拿到生效步骤后会比对：一致就不再重复请求，不一致按真实步骤重拉。
  if (stepId.value && taskId.value) {
    prefetchedStepId = stepId.value;
    loadAttachments();
    loadOpinions();
    loadRelatedData();
    loadSplicing();
  }

  // 20261127-chenweihua-性能优化：页面访问日志改为 profile 回来之后再发。
  // 原先在 loadProfile 之前就发包，浏览器同域连接数有限（还要被 IM 长连接占着），
  // 这条写日志的 POST 会和关键请求 profile 抢连接：实测页面数据里它的排队时间
  // 与 profile 的排队时间此消彼长。日志本身不参与渲染，晚一个 RTT 发不影响任何功能。
  loadProfile()
    .catch(e => {
      console.error('[Detail] onMounted loadProfile 异常:', e);
    })
    .finally(() => {
      const logContext = {
        instId: instanceId.value,
        stepId: curClickStepId.value || stepId.value,
        taskId: taskId.value
      };
      // 20261201-chenweihua：访问日志不参与渲染，空闲时再发，避免占用首屏连接
      scheduleDeferredWrite(() => {
        recordOperationLog('VIEW_PAGE', '访问流程详情页', undefined, undefined, undefined, logContext).catch(e => {
          console.warn('[Detail] 记录页面访问日志失败:', e);
        });
      });
      /**
       * 20261127-chenweihua：审批列表的【加签】是带 action=addSign 打开本页的。
       * 之前本页完全不认这个参数，点了加签跳到详情后什么也不发生。
       * 现在 profile 加载完（拿到 taskId）后自动弹出加签选人框，与页面上的【加签】按钮同一套逻辑。
       */
      if (route.query.action === 'addSign' && !instanceDeleted.value) {
        addNewTempSignUser();
      }
    });

  // 20261127-chenweihua：action=addSign 只生效一次，弹出后从 URL 上抹掉，
  // 避免用户刷新页面又弹一次选人框。
  if (route.query.action === 'addSign') {
    const query = { ...route.query };
    delete query.action;
    router.replace({ path: route.path, query });
  }
});

watch(instanceId, v => {
  if (v) {
    // instanceId 变化（如路由切换）→ 重新走一次 loadProfile
    // 同样的逻辑会自动选中"新流程的当前步骤"
    loadProfile();
  }
});

// 20260728-说明：manualActiveStepId 是纯前端内存变量，刷新即丢失。
// 不监听 route.query.activeStepId，因为刷新时也不希望从 URL 恢复手动选择
// （用户要求：刷新必须回到默认待办步骤）。

watch(readOnly, v => {
  readOnlyFlag.value = v;
});

// 销毁清理（对齐 tr beforeDestroy line 2004-2006）
onBeforeUnmount(() => {
  // 20261201-chenweihua：先把空闲队列里的日志/阅读时间发出去，再清上下文，防止丢日志
  flushDeferredWrites();
  // 清理大数据结构
  steps.value = [];
  opinionList.value = [];
  attachmentList.value = [];
  relatedDataList.value = [];
  spliceStepFormList.value = [];
  spliceStepAttaList.value = [];
  spliceStepOpiList.value = [];
  spliceRelatedDatatList.value = [];
  // 20260720-新增：清理拼接表
  splicingList.value = [];
  // 20260720-新增：清理意见编辑态，避免内存泄漏
  opinionTxt.value = '';
  approvalResultVals.value = [];
  opiattaches.value = [];
  profile.value = null;
});

// 20260728-修复：keep-alive 兜底（理论上 detail 已关闭 keepAlive，但保留保险）。
// 组件从缓存被重新激活时，强制清掉"手动切换步骤"状态 → 走默认待办 curStepId。
// 用户要求："刷新/重进页面必须加载默认待办步骤"，任何重新进入场景都必须重置。
// 20260803-移除 activeStepIdx.value = 0：因为 loadProfile() 会根据步骤的 status='process'
// 来确定当前步骤，设置为 0 会导致短暂闪烁到第一步然后再跳到当前步骤。
onActivated(() => {
  manualActiveStepId.value = '';
  curClickStepId.value = '';
  // 20260803-简化：组件重新激活时只需一次 loadProfile，后端按 currentStepId 自动选配置
  if (instanceId.value) {
    loadProfile();
  }
});

// onDeactivated 暂时不做处理（保持当前会话内的手动选择状态），
// 仅在组件重新激活时强制重置。

// 返回 / 关闭
function handleBack() {
  router.back();
}

// 受控配置：tr 中意见编辑受 getSet() 控制，新前端简化为 holdUpStatus===1 隐藏
const opinionListUnfold = computed(() => blktoggle.opinionlist);
const opinionEditUnfold = computed(() => blktoggle.opinionedit);
const publicAttUnfold = computed(() => blktoggle.pubattach);
const relevantDataUnfold = computed(() => blktoggle.relevantData);

// 布局计算
const contentWidth = computed(() => (indexWith.value > 0 ? `${indexWith.value}px` : '100%'));
const headRadius = computed(() => (originalAngle.value > 0 ? `${originalAngle.value}px` : '8px'));
const formWidthStyle = computed(() => (formWith.value > 0 ? `${formWith.value}px` : '100%'));
const flowWidthStyle = computed(() => (flowWith.value > 0 ? `${flowWith.value}px` : '100%'));
const publicAttWidthStyle = computed(() => (publicFileWith.value > 0 ? `${publicFileWith.value}px` : '100%'));
const opinionWidthStyle = computed(() => (opinionWith.value > 0 ? `${opinionWith.value}px` : '100%'));

// 步骤布局判断
const isLeftOrRight = computed(() => {
  const p = pcStepShowPosition.value;
  return p === 'left' || p === 'right';
});
const isTopOrBottom = computed(() => {
  const p = pcStepShowPosition.value;
  return p === 'up' || p === 'down' || p === 'top' || p === 'bottom';
});

// 步骤点击：去掉 clickFlag 限制，所有步骤都可点（clickFlag 语义改为"点击时额外处理"而非"禁止点击"）
function handleStepClick(idx: number, step: FlowStep) {
  const prevStepIdForLog = curClickStepId.value;
  activeStepIdx.value = idx;
  const defId = step.stepDefinitionId || step.id;
  curClickStepId.value = defId;
  // 20260728-新增：用户点击步骤时，记录 manualActiveStepId，让 loadProfile 按这个 step 取 stepSetting
  manualActiveStepId.value = defId;
  opinionTxt.value = '';
  approvalResultVals.value = [];
  opiattaches.value = [];
  splicingList.value = [];
  // 20261110-chenweihua：步骤条点击审计。切换到了别的步骤才记一条，
  // 反复点当前步骤不重复刷日志；这也是日志里"点了步骤条"的唯一入口（旧实现只在 stepchg 里记，点击根本不走那里）。
  if (defId && defId !== prevStepIdForLog) {
    // 20261111-chenweihua：写中文步骤名。FlowStep 的字段是 name（不是 stepName），
    // 之前取不到就退化成 stepDefinitionId，日志里显示成 Activity_0qsro1w。
    const logContext = { instId: instanceId.value, stepId: defId, taskId: taskId.value };
    // 20261201-chenweihua：点击日志挪到空闲时段，先让步骤级数据与表单取数完成
    scheduleDeferredWrite(() => {
      recordOperationLog(
        'STEP_CLICK',
        `点击步骤：${step.name || defId}`,
        { fromStepId: prevStepIdForLog || '', toStepId: defId, stepIndex: idx },
        undefined,
        undefined,
        logContext
      ).catch(e => console.warn('[handleStepClick] 记录步骤点击日志失败:', e));
    });
  }
  // 20260728-新增：重新拉取 profile，使 formConfig/funList/各 flag 切换为被点击 step 的配置
  // 走纯前端内存变量（不写 URL query、不持久化），刷新页面后无 activeStepId 会回到默认 curStepId
  // 20261201-chenweihua：同步预取标记，避免 profile 返回后再重复拉同一批步骤级数据
  prefetchedStepId = defId;
  const profileTask = loadProfile();
  Promise.all([profileTask, loadOpinions(), loadAttachments(), loadRelatedData()]);
  // 20261201-chenweihua：用新步骤的 profile 判断是否真有拼接项，再决定是否发请求
  profileTask.then(loadSplicingIfConfigured);
}

// 折叠下拉的菜单项
// 20260731-修复：流程已结束时折叠 dropdown 仍可能显示"操作类"按钮（如临时加签/抄送/挂起/委托/结束流程等），
//   必须按 cmpvisi 过滤：流程相关按钮在流程已结束时直接不显示。
function isOperationAllowed(key: string): boolean {
  switch (key) {
    case 'submit':
    case 'freeSubmit':
      return cmpvisi.submit;
    case 'saveDraft':
      return cmpvisi.savedraft;
    case 'sendBack':
      return cmpvisi.refund;
    case 'copyTo':
      return cmpvisi.cc;
    case 'holdUp':
      return cmpvisi.hungup;
    case 'instEnd':
    case 'entrust':
      // cmpvisi.complete = !readOnly && !isEnded，流程已结束 → false → 不显示
      return cmpvisi.complete;
    case 'addTempSignUser':
      return !cmpvisi.addtmphdl;
    default:
      return true;
  }
}
const foldedButtonOptions = computed(() =>
  // 20261203-chenweihua：操作类按钮非本步骤办理人时直接不出现在下拉里（原灰色禁用改为隐藏）；
  // holdUp 在冻结态保留入口（取消挂起，管理员可能非办理人），与主按钮区口径一致
  foldedButtons.value
    .filter(b =>
      OPERATION_KEYS.includes(b.key)
        ? isOperationAllowed(b.key) && (b.key === 'holdUp' && holdUpStatus.value === 1 ? true : isStepHandler.value)
        : true
    )
    .map(b => ({
      key: b.key,
      label: b.label
    }))
);

function onFoldedButtonSelect(key: string) {
  dispatchButton(key);
}
</script>

<template>
  <!--
    流程详情主模板 - 100% 对齐 tr StepFormDetails.vue 的外层结构
    外层 a-spin + width/indexWith 控制（line 2-3）

     20260716-诊断：用 v-if="!instanceId" 兜底，
    当路由参数没传过来时直接给出错误提示，避免空白。
  -->
  <NSpin :show="profileLoading || dataLoading">
    <!--
      20261127-chenweihua：实例已被彻底删除（监控页物理删除后，消息通知等旧链接再进来）
      直接给页面级提示，不渲染空的流程详情。
    -->
    <NAlert v-if="instanceDeleted" type="error" title="流程已删除" :show-icon="true" style="margin: 16px">
      <template #header>流程已删除</template>
      {{
        instanceDeletedSoft
          ? '流程已经删除，请联系管理员恢复'
          : '该流程已被管理员彻底删除，无法查看或继续办理。如需了解详情，请联系流程管理员。'
      }}
    </NAlert>

    <!--
      20261202-chenweihua：流程已结束但 fe_wf_inst_step 无任何 finish 记录（后台强制终止/作废等场景），
      后端按产品约定不静默回退而是报错。降级为只读提示横幅，文案按真实状态——
      不再复用 instanceDeleted（那会渲染出误导性的「流程已删除」横幅）。
    -->
    <NAlert
      v-else-if="noStepReadonly"
      type="warning"
      title="流程已结束，暂无办理记录"
      :show-icon="true"
      style="margin: 16px"
    >
      <template #header>流程已结束，暂无办理记录</template>
      该流程状态为已结束，但没有任何已办步骤记录，无法定位生效步骤，暂以只读模式查看。请联系流程管理员核实。
    </NAlert>

    <!--
      20261130-chenweihua：挂起冻结是业务状态，用户从消息/待办进详情时必须看到明确提示，
      不能只在按钮上做一个小图标；后端写入守卫同时会拦截绕过页面的办理请求。
    -->
    <NAlert
      v-else-if="holdUpStatus === 1 && profile"
      type="warning"
      title="流程已冻结"
      :show-icon="true"
      class="instance-state-alert"
    >
      <template #header>流程已冻结</template>
      流程已经冻结不允许办理
    </NAlert>

    <!-- 路由参数异常兜底 -->
    <NAlert v-else-if="!instanceId" type="error" title="流程实例 ID 缺失" :show-icon="true" style="margin: 16px">
      <template #header>流程实例 ID 缺失</template>
      请检查 URL 是否包含
      <code>/workflow/form/detail/:instanceId/:definitionId</code>
      。
      <br />
      当前路由参数：
      <code>{{ JSON.stringify(route.params) }}</code>
      <br />
      当前查询参数：
      <code>{{ JSON.stringify(route.query) }}</code>
    </NAlert>

    <div v-else class="wf-detail-wrap" :style="{ width: contentWidth, borderRadius: headRadius }">
      <!-- 20261203-chenweihua：顶部「最近保存」提示按用户要求移除 -->

      <!--
        顶部信息条 topbar
        对齐 tr line 41-232 的 topbar / btns 区
        含：标题、流水号、开始时间、发起人（hover 卡片）、部门、紧急程度、挂起图标、13 个按钮 + 折叠 dropdown + moreForms
      -->
      <NCard
        v-if="profile"
        :bordered="false"
        class="wf-detail-topbar"
        :class="urgencyBgClass"
        :content-style="{ padding: '8px 12px' }"
        :style="{ borderRadius: headRadius, marginBottom: '10px' }"
      >
        <!-- 同一行：左侧标题/信息区 + 右侧按钮区 -->
        <div class="wf-topbar-row">
          <div
            class="wf-info"
            :style="{
              textAlign: headPosition === 'right' ? 'right' : headPosition === 'center' ? 'center' : 'left'
            }"
          >
            <!-- 业务标题 + 信息行展开按钮 -->
            <!-- 20261126-chenweihua：注入紧急程度同色变量，标题与展开箭头随档位变色 -->
            <span class="wf-ptitle-wrap" :style="{ '--wf-urgency-color': urgencyTextColor }">
              <!--
                20261111-chenweihua：紧急程度从信息行提到标题左侧，用标签样式展示，
                颜色按程度区分（一般=灰 / 紧急=橙 / 非常紧急=红），点击标签仍可修改。
              -->
              <NDropdown
                trigger="click"
                :options="urgencyDropdownOptions"
                :disabled="dataLoading || readOnly || holdUpStatus === 1"
                @select="onUrgencySelect"
              >
                <NTag
                  size="small"
                  :bordered="false"
                  :type="urgencyTag.type"
                  class="wf-urgency-tag"
                  :title="`紧急程度：${urgencyTag.label}，点击修改`"
                >
                  {{ urgencyTag.label }}
                </NTag>
              </NDropdown>
              <span class="wf-ptitle">{{ displayTitle }}</span>
              <!--
                20261111-chenweihua：信息行（流水号/开始时间/发起人/部门/挂起）默认折叠，
                点击标题右侧的箭头展开；展开时箭头旋转 180°
              -->
              <button
                type="button"
                class="wf-info-toggle"
                :class="{ 'is-open': infoRowVisible }"
                :aria-expanded="infoRowVisible"
                :title="infoRowVisible ? '收起流程信息' : '展开流程信息'"
                @click="infoRowVisible = !infoRowVisible"
              >
                <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
                  <path fill="currentColor" d="M12 15.5l-6-6l1.4-1.4l4.6 4.6l4.6-4.6L18 9.5z" />
                </svg>
              </button>
            </span>

            <!-- 流水号 + 开始时间 + 发起人 + 部门 + 挂起图标（紧急程度已移到标题左侧标签） -->
            <div v-show="infoRowVisible" class="wf-info-row" style="color: #798293">
              <span class="wf-fldlbl" style="padding: 0">流水号:</span>
              <span>{{ (profile as any).sn || (profile as any).businessKey || '-' }}</span>

              <span class="wf-fldlbl">开始时间:</span>
              <span>{{ (profile as any).startime || (profile as any).startTime || '-' }}</span>

              <span class="wf-fldlbl">发起人:</span>
              <NPopover trigger="hover" placement="bottom">
                <template #trigger>
                  <span style="cursor: pointer; color: #0376f6">
                    <!-- 20261110-chenweihua：没有头像就不渲染，不再使用默认头像占位 -->
                    <img
                      v-if="(profile as any).userPhoto || profile.starterAvatar"
                      :src="avatarSrc((profile as any).userPhoto || profile.starterAvatar)"
                      class="wf-avatar-xs"
                      alt=""
                      @error="onAvatarError"
                    />
                    {{ (profile as any).userName || profile.starterName || (profile as any).starter || '-' }}
                  </span>
                </template>
                <div>
                  用户名: {{ (profile as any).userName || profile.starterName || (profile as any).starter || '-' }}
                </div>
              </NPopover>

              <span class="wf-fldlbl">部门:</span>
              <span>{{ (profile as any).department || profile.deptName || '-' }}</span>

              <!--
              挂起图标（对齐 tr line 71 hangUp.png）。
              20260716-修复：tr 端 hangUp.png 在 tr assets/ 下也不存在，且
              soybean 项目里其他模块（ProcessTimeline.vue / Scheduler 等）统一使用
              @iconify material-symbols:pause-circle 作为"挂起"标志，
              这里改用 Iconify icon（已在 unocss 注册），颜色 #faad14 与 tr 黄色挂起一致。
            -->
              <Icon
                v-if="holdUpStatus === 1"
                icon="material-symbols:pause-circle"
                :size="22"
                color="#faad14"
                style="position: relative; top: 4px; padding-left: 20px"
                aria-hidden="true"
              />
            </div>

            <!-- 头部字段 headFieldList（对齐 tr 配置字段） -->
            <div v-if="headFieldList.length" class="wf-head-field-list">
              <span v-for="(hf, i) in headFieldList" :key="i" class="wf-head-field-item">
                <span class="wf-fldlbl">{{ hf.label }}:</span>
                <span class="wf-fldval">{{ hf.value }}</span>
              </span>
            </div>
          </div>
          <!-- .wf-info 闭合 -->

          <!-- 右侧按钮区（在同一行，作为 wf-topbar-row 的直接子元素） -->
          <div class="wf-btns">
            <!-- 区分「未命中本步骤任何办理角色」与「角色已命中但该状态未配置按钮」 -->
            <NTag v-if="funList.length === 0" type="default" size="small">
              {{ currentStepRole ? '当前步骤该状态未配置按钮' : '当前步骤没有您可操作的按钮' }}
            </NTag>

            <!-- 打印：仅当 setButton('print') && btnObj['print'] && !foldFlag -->
            <NButton
              v-if="setButton('print') && !btnObj['print'].foldFlag"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('print')"
            >
              {{ btnObj['print']?.label || '打印' }}
            </NButton>

            <!-- 暂存 -->
            <!-- 20261203-chenweihua：操作类按钮非本步骤办理人时直接不显示（原灰色禁用改为隐藏） -->
            <NButton
              v-if="setButton('saveDraft') && !btnObj['saveDraft'].foldFlag && cmpvisi.savedraft && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('saveDraft')"
            >
              {{ btnObj['saveDraft']?.label || '暂存' }}
            </NButton>

            <!-- 提交 -->
            <NButton
              v-if="setButton('submit') && !btnObj['submit'].foldFlag && cmpvisi.submit && isStepHandler"
              type="primary"
              size="small"
              @click="dispatchButton('submit')"
            >
              {{ btnObj['submit']?.label || '提交' }}
            </NButton>

            <!-- 临时加签 -->
            <NButton
              v-if="
                setButton('addTempSignUser') &&
                !btnObj['addTempSignUser'].foldFlag &&
                !cmpvisi.addtmphdl &&
                isStepHandler
              "
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('addTempSignUser')"
            >
              {{ btnObj['addTempSignUser']?.label || '临时加签' }}
            </NButton>

            <!-- 流程图 -->
            <NButton
              v-if="setButton('procImage') && !btnObj['procImage'].foldFlag"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('procImage')"
            >
              {{ btnObj['procImage']?.label || '流程图' }}
            </NButton>

            <!-- 日志 -->
            <NButton
              v-if="setButton('instLog') && !btnObj['instLog'].foldFlag"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('instLog')"
            >
              {{ btnObj['instLog']?.label || '日志' }}
            </NButton>

            <!-- 退回 -->
            <NButton
              v-if="setButton('sendBack') && !btnObj['sendBack'].foldFlag && cmpvisi.refund && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('sendBack')"
            >
              {{ btnObj['sendBack']?.label || '退回' }}
            </NButton>

            <!-- 抄送 -->
            <NButton
              v-if="setButton('copyTo') && !btnObj['copyTo'].foldFlag && cmpvisi.cc && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('copyTo')"
            >
              {{ btnObj['copyTo']?.label || '抄送' }}
            </NButton>

            <!-- 挂起 / 取消挂起 -->
            <!--
 20261203-chenweihua：冻结时「取消挂起」必须保留入口（管理员可能非本步骤办理人），
                 未冻结时仅办理人可见；dispatchButton 内放行冻结态的 holdUp 
-->
            <NButton
              v-if="
                showHoldUpFlag &&
                setButton('holdUp') &&
                !btnObj['holdUp'].foldFlag &&
                cmpvisi.hungup &&
                (holdUpStatus === 1 || isStepHandler)
              "
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('holdUp')"
            >
              <!-- 20261202-chenweihua：冻结后按钮文案改为「取消挂起」（用户约定），未冻结时沿用后端配置 label -->
              <template v-if="holdUpStatus === 1">取消挂起</template>
              <template v-else>{{ btnObj['holdUp']?.label || '冻结' }}</template>
            </NButton>

            <!-- 自由调转 -->
            <NButton
              v-if="setButton('freeSubmit') && !btnObj['freeSubmit'].foldFlag && cmpvisi.submit && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('freeSubmit')"
            >
              {{ btnObj['freeSubmit']?.label || '自由调转' }}
            </NButton>

            <!-- 结束 -->
            <NButton
              v-if="setButton('instEnd') && !btnObj['instEnd'].foldFlag && cmpvisi.complete && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('instEnd')"
            >
              {{ btnObj['instEnd']?.label || '结束' }}
            </NButton>

            <!-- 流程详情 -->
            <NButton
              v-if="setButton('instInfo') && !btnObj['instInfo'].foldFlag"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('instInfo')"
            >
              {{ btnObj['instInfo']?.label || '流程详情' }}
            </NButton>

            <!-- 委托 -->
            <NButton
              v-if="setButton('entrust') && !btnObj['entrust'].foldFlag && cmpvisi.complete && isStepHandler"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('entrust')"
            >
              {{ btnObj['entrust']?.label || '委托' }}
            </NButton>

            <!-- 撤回（受 showWithdrawFlag 控制） -->
            <NButton
              v-if="showWithdrawFlag && setButton('withdraw') && !btnObj['withdraw']?.foldFlag"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('withdraw')"
            >
              {{ btnObj['withdraw']?.label || '撤回' }}
            </NButton>

            <!-- 催办（受 showEvaluate 控制） -->
            <NButton
              v-if="showEvaluate && setButton('urge') && !btnObj['urge']?.foldFlag"
              ghost
              type="warning"
              size="small"
              @click="urgeInstUser"
            >
              {{ btnObj['urge']?.label || '催办' }}
            </NButton>

            <!-- 折叠 dropdown：仅当存在 foldFlag=true 的按钮时显示 -->
            <NDropdown v-if="allfoldFlag" trigger="click" :options="foldedButtonOptions" @select="onFoldedButtonSelect">
              <NButton ghost type="primary" size="small" circle :aria-label="$t('common.ariaLabel.more')">
                <template #icon>
                  <Icon icon="material-symbols:expand-more" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>

            <!-- 关联表单下拉（对齐 tr line 222-231 moreForms） -->
            <NDropdown
              v-if="moreForms.length > 0"
              trigger="click"
              :options="moreFormOptions"
              @select="
                (key: string) => {
                  const f = moreForms.find(x => x.formId === key);
                  if (f) openForm(f);
                }
              "
            >
              <NButton quaternary size="small" :aria-label="$t('common.ariaLabel.menu')">
                <template #icon>
                  <Icon icon="material-symbols:menu" style="font-size: 20px" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>
          </div>
          <!-- 闭合 .wf-btns -->
        </div>
        <!-- 闭合 .wf-topbar-row -->
      </NCard>

      <!-- 步骤条 left/right 模式（对齐 tr line 4-36 / 761-792） -->
      <div v-if="isLeftOrRight && showStepFlag" class="wf-steps-aside-layout">
        <div class="wf-steps-aside" :class="`wf-steps-aside-${pcStepShowPosition}`">
          <NCard
            :bordered="false"
            :title="$t('workflow.processDiagram')"
            :content-style="{ padding: '12px' }"
            class="wf-steps-card"
          >
            <!-- 纵向步骤 style=1 -->
            <template v-if="pcStepShowStyle === 1">
              <div class="wf-steps-vertical">
                <div
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  class="wf-step-item"
                  :class="{
                    'wf-step-active': idx === activeStepIdx || curStepId === step.id,
                    [`wf-step-${getStepStatus(step)}`]: true
                  }"
                  style="cursor: pointer"
                  role="button"
                  tabindex="0"
                  @click="handleStepClick(idx, step)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="wf-step-dot">
                    <!-- iconType=1 用内置 icon -->
                    <template
                      v-if="
                        !step.stepIconList || step.stepIconList.iconType === '1' || step.stepIconList.iconType === 1
                      "
                    >
                      <Icon
                        v-if="getStepStatus(step) === 'finish'"
                        icon="material-symbols:check-circle"
                        aria-hidden="true"
                      />
                      <Icon
                        v-else-if="getStepStatus(step) === 'process'"
                        icon="material-symbols:progress-activity"
                        aria-hidden="true"
                      />
                      <Icon
                        v-else-if="getStepStatus(step) === 'wait'"
                        icon="material-symbols:circle-outline"
                        aria-hidden="true"
                      />
                    </template>
                    <!-- 否则用后端返回的图标 -->
                    <NAvatar
                      v-else
                      :size="24"
                      :src="getStepIcon(step, getStepStatus(step)) || ''"
                      class="stepIcon"
                      @error="onAvatarError"
                    />
                  </div>
                  <div class="wf-step-body">
                    <div
                      class="wf-step-name"
                      :class="{ 'wf-step-name-active': idx === activeStepIdx || curStepId === step.id }"
                    >
                      {{ step.name }}
                    </div>
                    <div class="wf-step-meta">{{ step.assigneeName || '' }}</div>
                    <div v-if="step.dealTime" class="wf-step-time">{{ step.dealTime }}</div>
                    <div v-if="idx === activeStepIdx || curStepId === step.id" class="wf-step-triangle"></div>
                  </div>
                </div>
              </div>
            </template>

            <!-- 左侧 Tab style=3（对齐 tr pcStepShowStyle=3） -->
            <template v-else-if="pcStepShowStyle === 3">
              <NTabs tab-position="left" :value="activeStepIdx" type="line" class="wf-steps-tab-left">
                <NTabPane v-for="(step, idx) in steps" :key="step.id" :name="idx" @click="handleStepClick(idx, step)">
                  <template #tab>
                    <div
                      class="wf-step-tab-content"
                      role="button"
                      tabindex="0"
                      @click.stop="handleStepClick(idx, step)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <NAvatar
                        v-if="getStepIcon(step, getStepStatus(step))"
                        :size="18"
                        :src="getStepIcon(step, getStepStatus(step)) || ''"
                        @error="onAvatarError"
                      />
                      <Icon v-else :icon="statusIconName(getStepStatus(step))" aria-hidden="true" />
                      <span style="margin-left: 6px">{{ step.name }}</span>
                    </div>
                  </template>
                </NTabPane>
              </NTabs>
            </template>

            <!-- 左侧 样式二：NSteps progress-dot 横向时间轴 -->
            <template v-else-if="pcStepShowStyle === 2 && steps.length > 0">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                progress-dot
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </template>

            <!-- 左侧 样式四：NSteps 原生 default 横向步骤条 -->
            <template v-else-if="pcStepShowStyle === 4 && steps.length > 0">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </template>

            <!-- 左侧 无步骤数据兜底 -->
            <template v-else>
              <div style="color: #999; font-size: 13px; text-align: center; padding: 8px">暂无步骤数据</div>
            </template>
          </NCard>
        </div>

        <!-- 主体内容 left/right 布局 -->
        <div class="wf-content-main">
          <slot name="content">
            <FormBody
              ref="formBodyRef"
              :profile="profile"
              :definition-id="definitionId"
              :proc-version="oaOfficeProcVersion"
              :step-id="oaOfficeStepId"
              :model-key="oaOfficeModelKey"
              :inst-id="instanceId"
              :read-only="readOnly"
              :hold-up-status="holdUpStatus"
              :show-step-flag="showStepFlag"
              :show-public-att-flag="showPublicAttFlag"
              :show-related-data-flag="showRelatedDataFlag"
              :show-opinion-flag="showOpinionFlag"
              :opinion-style="opinionStyle"
              :pc-form-title-show-flag="pcFormTitleShowFlag"
              :form-with="formWith"
              :public-file-with="publicFileWith"
              :opinion-with="opinionWith"
              :splicing-list="splicingList"
              :hide-form-flag="hideFormFlag"
              :opinion-required="opinionRequired"
              :required-option="requiredOption"
              :agree-required="agreeRequired"
              :disagree-required="disagreeRequired"
              :show-quick="showQuick"
              :show-agree="showAgree"
              :show-evaluate="showEvaluate"
              :opinion-list="opinionList"
              :opinion-loading="opinionLoading"
              :attachment-list="attachmentList"
              :attachment-loading="attachmentLoading"
              :related-data-list="relatedDataList"
              :current-step="currentStep"
              :opinion-txt="opinionTxt"
              :approval-result="approvalResultVals"
              :quick-opinion-options="quickOpinionOptions"
              :file-list="opiattaches"
              :opinion-list-unfold="opinionListUnfold"
              :opinion-edit-unfold="opinionEditUnfold"
              :public-att-unfold="publicAttUnfold"
              :relevant-data-unfold="relevantDataUnfold"
              :cur-step-name="curStepName"
              :allow-backup-opinion="allowBackupOpinion"
              @toggle-opinion-list="toggleblock('opinionlist')"
              @toggle-opinion-edit="toggleblock('opinionedit')"
              @toggle-public-att="toggleblock('pubattach')"
              @toggle-relevant-data="toggleblock('relevantData')"
              @submit-opinion="submitOpinion"
              @quick-opinion-select="handleChange"
              @update:opinion-txt="(v: string) => (opinionTxt = v)"
              @update:approval-result="(v: any) => setApprovalResult(v)"
              @att-download="downloadAttachment"
              @att-remove="removeatt"
              @att-read="readAtt"
              @att-edit="editAtt"
              @upload-finished="onUploadFinished"
              @remove-opinion-file="removeOpinionFile"
              @upload-submit="submitOpinion"
              @add-relevant-data="getDataList(2)"
              @remove-relevant-data="removeRelevant"
              @diag-load="onDiagLoad"
            />
          </slot>
        </div>
      </div>

      <!-- 步骤条 up/down 模式 -->
      <div v-else-if="isTopOrBottom && showStepFlag" class="wf-steps-stack">
        <!-- 顶部步骤条 -->
        <div v-if="pcStepShowPosition === 'up' || pcStepShowPosition === 'top'" class="wf-steps-bar">
          <NCard
            :bordered="false"
            class="wf-steps-card"
            :style="{
              borderRadius: headRadius,
              width: flowWidthStyle,
              margin: flowWidthStyle === '100%' ? '0' : '0 auto'
            }"
            :content-style="{ padding: '6px 12px' }"
          >
            <!-- 样式一：NSteps 原生横向步骤条（圆形节点+连线+步骤名） -->
            <div v-if="pcStepShowStyle === 1 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>
            <div
              v-else-if="pcStepShowStyle === 1"
              style="color: #999; font-size: 13px; text-align: center; padding: 8px"
            >
              暂无步骤数据
            </div>

            <!-- 样式二：NSteps progress-dot 横向时间轴（带节点指示器） -->
            <div v-else-if="pcStepShowStyle === 2 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                progress-dot
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>

            <!-- 样式三：NSteps default 横向标签列表 -->
            <div v-else-if="pcStepShowStyle === 3 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>

            <!-- 样式四：NSteps 原生样式（Naive UI 默认样式） -->
            <div v-else-if="pcStepShowStyle === 4 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>
          </NCard>
        </div>

        <div class="wf-content-main">
          <slot name="content">
            <FormBody
              ref="formBodyRef"
              :profile="profile"
              :definition-id="definitionId"
              :proc-version="oaOfficeProcVersion"
              :step-id="oaOfficeStepId"
              :model-key="oaOfficeModelKey"
              :inst-id="instanceId"
              :read-only="readOnly"
              :hold-up-status="holdUpStatus"
              :show-step-flag="showStepFlag"
              :show-public-att-flag="showPublicAttFlag"
              :show-related-data-flag="showRelatedDataFlag"
              :show-opinion-flag="showOpinionFlag"
              :opinion-style="opinionStyle"
              :pc-form-title-show-flag="pcFormTitleShowFlag"
              :form-with="formWith"
              :public-file-with="publicFileWith"
              :opinion-with="opinionWith"
              :splicing-list="splicingList"
              :hide-form-flag="hideFormFlag"
              :opinion-required="opinionRequired"
              :required-option="requiredOption"
              :agree-required="agreeRequired"
              :disagree-required="disagreeRequired"
              :show-quick="showQuick"
              :show-agree="showAgree"
              :show-evaluate="showEvaluate"
              :opinion-list="opinionList"
              :opinion-loading="opinionLoading"
              :attachment-list="attachmentList"
              :attachment-loading="attachmentLoading"
              :related-data-list="relatedDataList"
              :current-step="currentStep"
              :opinion-txt="opinionTxt"
              :approval-result="approvalResultVals"
              :quick-opinion-options="quickOpinionOptions"
              :file-list="opiattaches"
              :opinion-list-unfold="opinionListUnfold"
              :opinion-edit-unfold="opinionEditUnfold"
              :public-att-unfold="publicAttUnfold"
              :relevant-data-unfold="relevantDataUnfold"
              :cur-step-name="curStepName"
              :allow-backup-opinion="allowBackupOpinion"
              @toggle-opinion-list="toggleblock('opinionlist')"
              @toggle-opinion-edit="toggleblock('opinionedit')"
              @toggle-public-att="toggleblock('pubattach')"
              @toggle-relevant-data="toggleblock('relevantData')"
              @submit-opinion="submitOpinion"
              @quick-opinion-select="handleChange"
              @update:opinion-txt="(v: string) => (opinionTxt = v)"
              @update:approval-result="(v: any) => setApprovalResult(v)"
              @att-download="downloadAttachment"
              @att-remove="removeatt"
              @att-read="readAtt"
              @att-edit="editAtt"
              @upload-finished="onUploadFinished"
              @remove-opinion-file="removeOpinionFile"
              @upload-submit="submitOpinion"
              @add-relevant-data="getDataList(2)"
              @remove-relevant-data="removeRelevant"
              @diag-load="onDiagLoad"
            />
          </slot>
        </div>

        <!-- 底部步骤条 -->
        <div v-if="pcStepShowPosition === 'down' || pcStepShowPosition === 'bottom'" class="wf-steps-bar">
          <NCard
            :bordered="false"
            class="wf-steps-card"
            :style="{
              borderRadius: headRadius,
              width: flowWidthStyle,
              margin: flowWidthStyle === '100%' ? '0' : '0 auto'
            }"
            :content-style="{ padding: '6px 12px' }"
          >
            <!-- 样式一：NSteps 原生横向步骤条（圆形节点+连线+步骤名） -->
            <div v-if="pcStepShowStyle === 1 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>
            <div
              v-else-if="pcStepShowStyle === 1"
              style="color: #999; font-size: 13px; text-align: center; padding: 8px"
            >
              暂无步骤数据
            </div>

            <!-- 样式二：NSteps progress-dot 横向时间轴（底部） -->
            <div v-else-if="pcStepShowStyle === 2 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                progress-dot
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>

            <!-- 样式三：NSteps default 横向标签列表（底部） -->
            <div v-else-if="pcStepShowStyle === 3 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>

            <!-- 样式四：NSteps 原生样式（底部） -->
            <div v-else-if="pcStepShowStyle === 4 && steps.length > 0" class="wf-steps-naive">
              <NSteps
                :current="stepsCurrent"
                :status="(steps[stepsCurrent] && getStepStatus(steps[stepsCurrent])) || 'wait'"
                size="medium"
                class="wf-naive-steps"
              >
                <NStep
                  v-for="(step, idx) in steps"
                  :key="step.id"
                  :title="step.name"
                  :description="
                    step.assigneeName
                      ? `${step.assigneeName}${step.dealTime ? ' · ' + step.dealTime : ''}`
                      : step.dealTime || ''
                  "
                  :status="
                    getStepStatus(step) === 'finish' ? 'finish' : getStepStatus(step) === 'process' ? 'process' : 'wait'
                  "
                  :icon="
                    getStepStatus(step) === 'finish'
                      ? () => h(Icon, { icon: 'material-symbols:check-circle', class: 'wf-naive-step-icon' })
                      : getStepStatus(step) === 'process'
                        ? () => h(Icon, { icon: 'material-symbols:progress-activity', class: 'wf-naive-step-icon' })
                        : undefined
                  "
                  @click="handleStepClick(idx, step)"
                />
              </NSteps>
            </div>
          </NCard>
        </div>
      </div>

      <!-- 无步骤条模式 -->
      <div v-else class="wf-content-full">
        <slot name="content">
          <FormBody
            :profile="profile"
            :definition-id="definitionId"
            :proc-version="oaOfficeProcVersion"
            :step-id="oaOfficeStepId"
            :model-key="oaOfficeModelKey"
            :inst-id="instanceId"
            :read-only="readOnly"
            :hold-up-status="holdUpStatus"
            :show-step-flag="showStepFlag"
            :show-public-att-flag="showPublicAttFlag"
            :show-related-data-flag="showRelatedDataFlag"
            :show-opinion-flag="showOpinionFlag"
            :opinion-style="opinionStyle"
            :pc-form-title-show-flag="pcFormTitleShowFlag"
            :form-with="formWith"
            :public-file-with="publicFileWith"
            :opinion-with="opinionWith"
            :opinion-required="opinionRequired"
            :required-option="requiredOption"
            :agree-required="agreeRequired"
            :disagree-required="disagreeRequired"
            :show-quick="showQuick"
            :show-agree="showAgree"
            :show-evaluate="showEvaluate"
            :opinion-list="opinionList"
            :opinion-loading="opinionLoading"
            :attachment-list="attachmentList"
            :attachment-loading="attachmentLoading"
            :related-data-list="relatedDataList"
            :current-step="currentStep"
            :opinion-txt="opinionTxt"
            :approval-result="approvalResultVals"
            :quick-opinion-options="quickOpinionOptions"
            :file-list="opiattaches"
            :opinion-list-unfold="opinionListUnfold"
            :opinion-edit-unfold="opinionEditUnfold"
            :public-att-unfold="publicAttUnfold"
            :relevant-data-unfold="relevantDataUnfold"
            :cur-step-name="curStepName"
            :allow-backup-opinion="allowBackupOpinion"
            @toggle-opinion-list="toggleblock('opinionlist')"
            @toggle-opinion-edit="toggleblock('opinionedit')"
            @toggle-public-att="toggleblock('pubattach')"
            @toggle-relevant-data="toggleblock('relevantData')"
            @submit-opinion="submitOpinion"
            @quick-opinion-select="handleChange"
            @update:opinion-txt="(v: string) => (opinionTxt = v)"
            @update:approval-result="(v: any) => setApprovalResult(v)"
            @att-download="downloadAttachment"
            @att-remove="removeatt"
            @att-read="readAtt"
            @att-edit="editAtt"
            @upload-finished="onUploadFinished"
            @remove-opinion-file="removeOpinionFile"
            @upload-submit="submitOpinion"
            @add-relevant-data="getDataList(2)"
            @remove-relevant-data="removeRelevant"
            @diag-load="onDiagLoad"
          />
        </slot>
      </div>
    </div>

    <!--
      子组件 Modal / Drawer
      对齐 tr 中 8 个 ref + 子组件调用方式
    -->
    <!-- 流程图（对齐 tr line 1702 procImage.showImage('inst', instId, name, stepId)） -->
    <!-- 20261110-chenweihua：改为渲染 simple-flow-editor 同款画布，并按 steps 高亮当前步骤/已审批步骤 -->
    <ProcessImage
      v-if="showProcessImage"
      :id="instanceId"
      v-model:visible="showProcessImage"
      type="inst"
      :definition-id="chartDefinitionId"
      :step-id="stepId"
      :steps="steps"
      :name="displayTitle"
    />

    <!-- 日志（对齐 tr line 1703 procInstOperateLog.showLog(instId, name, stepId)） -->
    <ProcessInstOperateLog
      v-if="showLogDrawer"
      v-model:visible="showLogDrawer"
      :inst-id="instanceId"
      :step-id="stepId"
      :name="displayTitle"
      :field-labels="logFieldLabels"
    />

    <!-- 处理详情（对齐 tr line 1704 disposeDetail.showModal(instId, stepId)） -->
    <DisposeDetail
      v-if="showDisposeDetail"
      v-model:visible="showDisposeDetail"
      :inst-id="instanceId"
      :step-id="stepId"
    />

    <!-- 委托选择器（对齐 tr line 1705 entrustSelectorModel.show(instId, taskId, stepId, name)） -->
    <EntrustSelector
      v-if="showEntrustSelector"
      v-model:visible="showEntrustSelector"
      :inst-id="instanceId"
      :task-id="taskId"
      :step-id="stepId"
      :bus-name="displayTitle"
      @ok="onEntrustOk"
    />

    <!--
 用户选择器（对齐 tr line 1700 userSelectorModel.show()）
         20260802-改造：统一文档版 UserSelector（设计器版，el-dialog）
         接入方式：ref+show()。所有"选人"入口（抄送 / 加签 / StepSelector 添加用户）都调 openUserSelector() 打开。
         业务路由在 onUserSelectorConfirm 中按 userSelectorType 路由。
         接入指南见 docs/20260515-UserSelector 用户选择器使用指南.md
    -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userSelectorType === 'addSponsor' ? 1 : 0"
      @confirm="onUserSelectorConfirm"
      @cancel="onUserSelectorCancel"
    />

    <!--
 步骤选择器（对齐 tr line 1698 stpselector.show()）
         20260722-修复：移除了冗余的 :inst-id/:task-id/:step-id props，
         数据通过 stepSelectorRef.value?.show(instId, taskId, stepId, workName) 传入。
         事件监听从 @ok 触发 onStepSelectorOk。
    -->
    <StepSelector
      v-if="showStepSelector"
      ref="stepSelectorRef"
      v-model:visible="showStepSelector"
      @ok="onStepSelectorOk"
      @cancel="showStepSelector = false"
      @add-user="onStepSelectorAddUser"
    />

    <!-- 数据选择器（对齐 tr line 1699 dataSelector.showData()） -->
    <DataSelector v-if="showDataSelector" v-model:visible="showDataSelector" @ok="onDataSelectorOk" />

    <!-- 表单详情（对齐 tr line 1707 formDetail.handleShow(item, flowId, sn, readOnly, instId, curStepFormFields, edit)） -->
    <FormDetail
      v-if="showFormDetail && formDetailItem"
      v-model:visible="showFormDetail"
      :item="formDetailItem"
      :flow-id="definitionId"
      :sn="(profile as any)?.sn || ''"
      :read-only="readOnly"
      :inst-id="instanceId"
    />

    <!-- 图片预览弹窗（对齐 tr imageChange line 3719-3781） -->
    <NModal
      v-model:show="imagePreview.show"
      preset="card"
      style="width: auto; max-width: 90vw"
      :show-icon="false"
      title=""
    >
      <img v-if="imagePreview.src" :src="imagePreview.src" style="max-width: 100%; max-height: 80vh" alt="" />
    </NModal>

    <!--
      20261014-chenweihua：原右下角「调试面板」浮层已整体移除。
      业务页面上不再出现任何调试 UI；暂存/加载的请求、响应与加载过程轨迹改由
      savedraft / onDiagLoad 输出到控制台（关键字 `[wf-diag]`），排查时看 Console 即可。
    -->
  </NSpin>
</template>

<style scoped lang="scss">
/*
  流程详情页样式 - 与旧前端 StepFormDetails.vue 视觉风格保持一致
*/
.wf-detail-wrap {
  margin: 0 auto;
  padding-bottom: 12px;
}

// 20261130-chenweihua：实例级提示（删除/冻结）统一外边距，避免新增静态内联 style
.instance-state-alert {
  margin: 16px;
}

.wf-detail-topbar {
  position: relative;
}

/*
  20261112-chenweihua：标题区整块背景跟随紧急程度（与工作台的待办条目一致）。
  naive-ui 把底色写在 .n-card 根节点（background-color: var(--n-color)），
  这里用「卡片类 + 档位类」两条选择器压过它；一般档位不加档位类，保持原白底。
*/
.wf-detail-topbar.is-urgent {
  background: var(--warn-soft);
}
.wf-detail-topbar.is-very-urgent {
  background: var(--danger-soft);
}

/*
  20261112-chenweihua：顶栏改为两行网格。
  第一行：标题（左）+ 操作按钮（右）；第二行：信息行，横跨整行一直显示到右侧边界；
  第三行：自定义头部字段。
  原来 .wf-info 是 flex 子项，宽度被右侧按钮区挤压，信息行只能挤在标题下方的一小段里，
  这里用 display:contents 把 .wf-info 打散，让它内部的标题/信息行/头部字段直接参与网格排布。
*/
.wf-topbar-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 58%);
  align-items: center;
  column-gap: 16px;
  row-gap: 4px;
}

.wf-info {
  /* 自身不生成盒子，子元素直接成为 .wf-topbar-row 的网格项 */
  display: contents;
}

.wf-ptitle {
  font-size: 18px;
  font-weight: 600;
  /* 20261126-chenweihua：与紧急程度标签文字同色（变量由标题行注入），缺省仍走原文字色 */
  color: var(--wf-urgency-color, var(--text-1));
  /*
   * 20261127-chenweihua：标题强制单行。
   * nowrap 保证不换行；min-width:0 + overflow:hidden + 省略号让超长标题在标题列内截断，
   * 不再把右侧按钮区顶开或溢出到卡片外（标题列的父级已给 min-width:0）。
   */
  white-space: nowrap;
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 20261111-chenweihua：标题 + 展开按钮同一行，inline-flex 以便跟随父级 text-align */
.wf-ptitle-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  /* 顶栏网格第 1 行第 1 列：业务标题 */
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
}

/* 20261111-chenweihua：标题左侧的紧急程度标签（一般=灰/紧急=橙/非常紧急=红），点击可修改 */
.wf-urgency-tag {
  flex: none;
  cursor: pointer;
  user-select: none;
}

/* 信息行展开/收起按钮：无边框图标按钮，展开时箭头翻转 */
.wf-info-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 4px;
  /* 20261202-chenweihua：背景改为透明，保持与标题行融为一体，hover 态的浅蓝底仍保留作为悬停反馈 */
  background-color: transparent;
  /* 20261126-chenweihua：箭头与紧急程度标签文字同色（变量由标题行注入），hover 变蓝反馈保留 */
  color: var(--wf-urgency-color, #050505);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    color 0.2s ease,
    background-color 0.2s ease;
}

.wf-info-toggle:hover {
  color: #0376f6;
  /* 20261127-chenweihua：hover 底色比默认灰底略深一档的浅蓝，保证悬停反馈可辨识 */
  background: rgba(3, 118, 246, 0.12);
}

.wf-info-toggle.is-open {
  transform: rotate(180deg);
}

.wf-info-row {
  font-size: 13px;
  display: flex;
  align-items: center;
  /* 20261112-chenweihua：信息行强制单行显示，宽度不够时让"值"截断，不再折行 */
  flex-wrap: nowrap;
  gap: 0;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  /* 顶栏网格第 2 行：横跨整行，一直显示到右侧边界 */
  grid-column: 1 / -1;
  grid-row: 2;
}

/* 标签（流水号:/开始时间:...）不压缩，保证始终完整可读 */
.wf-info-row > span {
  flex: 0 0 auto;
}

/* 值允许收缩并显示省略号，避免单行时把后面的内容挤出可视区 */
.wf-info-row > span:not(.wf-fldlbl) {
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wf-fldlbl {
  color: var(--text-3);
  padding: 0 4px;
  flex-shrink: 0;
}

.wf-fldlbl:not(:first-child) {
  margin-left: 8px;
}

.wf-fldval {
  color: var(--text-2);
  font-weight: 500;
  white-space: nowrap;
}

/*
  20261112-chenweihua：顶栏（标题区）暗色适配。
  上面的字面量（#1f2937 / #050505 / #6b7280 / #374151）都是浅底深字，暗色主题下卡片是深底、
  紧急档位还会叠一层 --warn-soft/--danger-soft 深色调，近黑文字几乎没有对比度。
  这里只补暗色覆盖，亮色取值一字不动，避免浅色主题出现视觉回归；
  文字色统一走 global.css 的 --text-* 层级（暗色已定义好亮值）。
  注：html.dark 前缀不能写成 :global(html.dark) —— scoped 下 :global() 是整条选择器替换，
  会编译成裸 html.dark，把颜色挂到 <html> 上；直接写后代选择器时 scoped 只把 data-v 附加到最后一段。
  展开箭头加 :not(:hover)：否则本条权重(3类+1标签)会盖过 .wf-info-toggle:hover(2类+data-v)，
  暗色下悬停变蓝的反馈就没了，hover 态沿用原来的 #0376f6。
*/
html.dark .wf-ptitle {
  /* 20261126-chenweihua：暗色同样优先紧急程度同色变量（useThemeVars 已随暗色主题取值） */
  color: var(--wf-urgency-color, var(--text-1));
}

html.dark .wf-info-toggle:not(:hover) {
  color: var(--wf-urgency-color, var(--text-2));
}

html.dark .wf-head-field-list {
  color: var(--text-2);
}

html.dark .wf-fldval {
  color: var(--text-1);
}

.wf-btns {
  /* 顶栏网格第 1 行第 2 列：操作按钮靠右，数量多时在列内换行 */
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.wf-avatar-xs {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  vertical-align: middle;
  display: inline-block;
  margin-right: 4px;
}

.wf-head-field-list {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  color: var(--text-2);
  font-size: 13px;
  /* 顶栏网格第 3 行：自定义头部字段，同样横跨整行 */
  grid-column: 1 / -1;
  grid-row: 3;
}

.wf-head-field-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

// 操作按钮区（对齐 tr line 77 btns class）
.wf-btns {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: nowrap;
  flex-shrink: 0;
  flex-basis: auto;
}

/* 20261202-chenweihua：ghost 按钮默认透明底（--n-color: #0000），
   白底 + 蓝边更适合表单详情页的浅背景。
   按钮上有内联 style 写死 --n-color*: #0000（Naive UI ghost 渲染时注入），
   必须用 !important 才能盖过内联。
   只覆盖 ghost（不含提交），提交按钮走 type="primary" 的实心蓝底。 */
.wf-btns :deep(.n-button--ghost) {
  --n-color: #fff !important;
  --n-color-hover: #f5f5f7 !important;
  --n-color-pressed: #e8e8eb !important;
  --n-color-focus: #f5f5f7 !important;
}

html.dark .wf-btns :deep(.n-button--ghost) {
  --n-color: var(--fill-2) !important;
  --n-color-hover: var(--fill-3) !important;
  --n-color-pressed: var(--fill-4) !important;
  --n-color-focus: var(--fill-3) !important;
}

// 步骤条 left/right 模式
.wf-steps-aside-layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.wf-steps-aside {
  flex: 0 0 280px;
  max-height: calc(100vh - 280px);
  overflow: auto;
  position: sticky;
  top: 12px;
}

.wf-steps-aside-right {
  order: 2;
}

.wf-steps-card {
  height: 100%;
}

.wf-steps-vertical {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wf-step-item {
  display: flex;
  align-items: flex-start;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  position: relative;
  border-left: 3px solid transparent;
  margin-bottom: 0;
}

.wf-step-item:hover {
  background: var(--fill-2);
}

.wf-step-active {
  background: rgb(var(--primary-color) / 0.06) !important;
  border-left-color: #3b82f6 !important;
}

.wf-step-finish .wf-step-dot {
  color: #10b981;
}

.wf-step-process .wf-step-dot {
  color: #3b82f6;
}

.wf-step-wait .wf-step-dot {
  color: #d1d5db;
}

.wf-step-dot {
  flex: 0 0 24px;
  font-size: 18px;
  line-height: 24px;
  color: #d1d5db;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.wf-step-body {
  flex: 1;
  min-width: 0;
  position: relative;
}

.wf-step-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wf-step-name-active {
  color: #1d4ed8 !important;
  font-weight: 600;
}

.wf-step-meta {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

.wf-step-time {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

// 三角指向符（对齐 tr line 32 triangle）
.wf-step-triangle {
  position: absolute;
  right: -10px;
  top: 50%;
  transform: translateY(-50%);
  width: 0;
  height: 0;
  border-top: 7px solid transparent;
  border-bottom: 7px solid transparent;
  border-right: 7px solid #3b82f6;
}

// 步骤条 style=3 左侧 Tab
.wf-steps-tab-left {
  display: flex;
}

.wf-step-tab-content {
  display: flex;
  align-items: center;
  padding: 6px 0;
}

// 步骤条 up/down 模式
.wf-steps-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.wf-steps-bar {
  width: 100%;
}

/* 20261111-chenweihua：步骤条节点圆圈 28px → 25px，序号字号同步收小，避免圆圈内拥挤 */
.wf-steps-bar :deep(.n-steps) {
  --n-indicator-size: 25px;
}

.wf-steps-bar :deep(.n-step-indicator) {
  width: 25px;
  height: 25px;
  font-size: 12px;
  /*
   * 20261111-chenweihua：圆点与其右侧标题块顶部对齐时视觉上略偏上，
   * 下移 2px 让圆心与标题文字中线基本重合；同时把序号在圆内做弹性居中，
   * 避免内部 line-height 让数字本身也偏上。
   */
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  margin-top: 2px;
}

.wf-steps-horizontal {
  display: flex;
  align-items: stretch;
  gap: 0;
  overflow-x: auto;
}

.wf-step-h-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.15s;
  min-width: 100px;
  border-bottom: 3px solid transparent;
}

.wf-step-h-item:hover {
  background: var(--fill-2);
}

.wf-step-h-active {
  background: rgb(var(--primary-color) / 0.06);
  border-bottom-color: #3b82f6;
}

.wf-step-h-dot {
  font-size: 20px;
  color: #3b82f6;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.wf-step-h-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-align: center;
}

.wf-step-h-meta {
  font-size: 12px;
  color: var(--text-2);
  text-align: center;
}

.wf-step-h-time {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}

// 样式二/三/四：统一使用 NSteps 原生组件
// 样式二：NSteps progress-dot（横向时间轴）
// 样式三：NSteps default（横向标签列表）
// 样式四：NSteps default（顶部 NSteps 原生样式）
// 均通过 .wf-steps-naive / .wf-naive-steps / .wf-naive-step-icon 复用样式
.wf-steps-naive {
  padding: 4px 0;
  display: flex;
  justify-content: center;
}

.wf-naive-steps {
  width: 100%;
  /* 让 NSteps 内容列水平居中，使连线整体居中 */
  display: flex;
  justify-content: center;
}

.wf-naive-steps .n-step {
  cursor: pointer;
}

.wf-naive-steps .n-step:hover .n-step-indicator {
  transform: scale(1.05);
}

.wf-naive-step-icon {
  color: inherit;
}

// 内容区
.wf-content-main {
  flex: 1;
  min-width: 0;
}

.wf-content-full {
  width: 100%;
}
</style>

<!--
  20261111-chenweihua：打印样式（非 scoped）。
  打印时直接复用当前详情页，不做单独打印页，这里只做"减法"：
  隐藏应用框架/按钮/意见输入框/空区块，并把各级容器的高度与溢出放开，
  保证长表单能自然分页；浏览器自带的打印预览就是最终效果。
-->
<style>
@media print {
  @page {
    size: A4;
    margin: 12mm;
  }
  /* 1. 隐藏应用框架（侧边栏、顶栏、页签、页面操作按钮、保存提示）
        .shadow-sider/.shadow-header/.shadow-tab 是 soybean 布局三个外壳组件的根类 */
  .shadow-sider,
  .shadow-header,
  .shadow-tab,
  .n-layout-sider,
  .n-layout-header,
  .wf-btns {
    display: none !important;
  }
  /* 2. 放开各级容器的高度/滚动，否则长表单会被裁成一页 */
  html,
  body,
  #app,
  .n-config-provider,
  .n-layout,
  .n-layout-scroll-container,
  .n-layout-content,
  .h-full,
  .page-host,
  .n-spin-container,
  .n-spin-content,
  .overflow-y-auto {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }
  /* 3. 详情根节点铺满纸张 */
  .wf-detail-wrap {
    width: auto !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: 0 !important;
  }
  /* 4. 不打印任何按钮/操作入口；无内容的公共附件/相关数据/意见反馈由 wf-print-hide 整块隐藏 */
  .n-button,
  .wf-upload-link,
  .wf-Afold,
  .wf-att-action,
  .n-upload,
  .n-base-close,
  .wf-print-hide {
    display: none !important;
  }
  /* 5. 卡片允许跨页断开 */
  .n-card,
  .n-card__content,
  .wf-padten {
    break-inside: auto;
  }
  img {
    max-width: 100%;
  }
}
</style>
