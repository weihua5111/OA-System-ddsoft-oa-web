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
 * 13. 定时器：setTimer 10 秒自动暂存，beforeDestroy 清理。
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
  useDialog,
  useMessage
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
  fetchChangeUrgency,
  fetchRelatedData,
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
  fetchEntrustInstUser,
  fetchCCProcess,
  fetchUpdateWorkName,
  fetchAddInstOperateLog,
  fetchSaveDraftCallback,
  fetchLogButtonClick,
  // 20260723-新增：表单物理业务表保存/读取（替代 Flowable 变量存储）
  fetchSaveFormData,
  fetchLoadFormData,
  fetchSubmitTask
} from '@/service/api/workflow';
import type {
  FlowAttachmentItem,
  FlowOpinionItem,
  FlowProfile,
  FlowRelatedDataItem,
  FlowStep,
  FunButton,
  HeadField,
  MoreForm
} from '@/service/api/workflow/types';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import { openFilePreview } from '@/components/file-viewer';
// 20261004-chenweihua：下载链接由后端接口返回，统一走协议白名单
// 主体表单渲染：FormBody + FormCreateRenderer（form-create 全功能渲染，与设计器预览 100% 一致）
import FormBody from './components/FormBody.vue';

// ============================================================
// 异步加载重型子组件 - 100% 对齐 tr 中 ref 引用的 8 个子组件
// ============================================================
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

// ============================================================
// 路由参数（对齐 tr 中 this.flowId / stepId / formId / frmVer / instId / taskId / curstep / start）
// tr 中通过 open(rec, readOnly, modalNum) 把这些值存入 this，
// 新前端从 route.params/query 中直接读取。
//
// ★ 20260716-增强：
// taskId / stepId 优先读 query；若 query 没有（approval 列表页不携带这两个值），
// 则在 loadProfile 之后从 profile.curTaskId / profile.curStepId 自动兜底。
// 这样 detail.vue 可以独立从任意入口进入，不需要调用方提前准备 taskId/stepId。
// ============================================================
const instanceId = computed(() => (route.params.instanceId as string) || (route.query.instId as string) || '');
const definitionId = computed(
  () => (route.params.definitionId as string) || (route.query.procId as string) || (route.query.flowId as string) || ''
);
const stepId = computed(() => (route.query.stepId as string) || curStepId.value || '');
const taskId = computed(() => (route.query.taskId as string) || (profile.value as any)?.curTaskId || '');
const formId = computed(() => Number(route.query.formId) || 0);
const formVersion = computed(() => Number(route.query.frmVer) || 1);
const stepName = computed(() => (route.query.stepName as string) || curStepName.value || '');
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

// ============================================================
// 受控配置（与 tr 中 data() 完全对齐）
// 字段名直接采用 tr 里的命名（profile.holdUpStatus、profile.showStepFlag、...）
// ============================================================
// 20260718-修复 Tab 刷新空白：初始值改为 true，
// 当组件通过 reloadFlag 重新挂载时，loadProfile() 是异步执行的，
// 在 loadProfile() 把 profileLoading 设为 true 之前（到第一个 await 之前），
// 如果 profileLoading=false 则 NSpin 不显示，导致页面短暂空白。
// 初始 true 确保 reload 后立即显示加载态，直到数据返回。
const profileLoading = ref(true);
const profile = shallowRef<FlowProfile | null>(null);
const steps = ref<FlowStep[]>([]);

// === 顶部展示字段（tr profile: name/sn/startime/userName/department/urgency/holdUpStatus） ===
const pcStepShowPosition = computed(() => (profile.value?.pcStepShowPosition as any) || 'up');
// 调试用：强制步骤条样式（临时调试用，不影响后端）
// 使用独立的 ref，避免 reactive + v-model 的编译器转换歧义
const debugForceStepStyle = ref(0);
const pcStepShowStyle = computed(() => {
  if (debugForceStepStyle.value > 0) return debugForceStepStyle.value;
  const v = profile.value?.pcStepShowStyle;
  if (v === 2 || v === '2') return 2;
  if (v === 3 || v === '3') return 3;
  if (v === 4 || v === '4') return 4;
  return 1;
});

// 调试用切换步骤条样式
function onDebugStepStyleChange(v: number) {
  debugForceStepStyle.value = v;
}
// stepsCurrent：NSteps v-model:current，0-indexed，当前步骤索引
// 健壮性兜底：steps 为空时返回 -1（NSteps 会正确渲染空状态），避免 steps[0] 取到 undefined
const stepsCurrent = computed<number>(() => {
  if (!steps.value?.length) return -1;
  const idx = activeStepIdx.value;
  return idx >= 0 && idx < steps.value.length ? idx : 0;
});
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
const pcFormTitleShowFlag = computed(() => profile.value?.pcFormTitleShowFlag !== false);
const headPosition = computed(() => (profile.value?.headPosition as any) || 'left');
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
const formBodyRef = ref<{ getFormData: () => Record<string, any> } | null>(null);

// ============================================================
// 20260723-新增：操作日志 diff 追踪
// 记录"进入流程时"的初始状态，用于计算"从 A 到 B / 从有到无"的变化
// ============================================================
/** 初始表单数据（进入流程时保存，用于 diff） */
const initFormData = ref<Record<string, any>>({});
/** 初始附件列表（进入流程时保存，用于 diff） */
const initAttachmentList = ref<string[]>([]);
/** 初始意见内容（进入流程时保存，用于 diff） */
const initOpinionTxt = ref<string>('');
/** 快照是否已初始化（避免每次 loadProfile 都重置） */
const snapshotInitialized = ref(false);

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
 * 计算表单字段变化（生成日志内容）
 * 返回格式：[{field, label, before, after, large?}, ...]
 * 20260801-新增：当字段为"过大嵌套对象"时只标记 large=true，渲染层只显示字段名 + 简述。
 */
function calcFormFieldChanges(
  init: Record<string, any>,
  current: Record<string, any>,
  fieldLabels?: Record<string, string>
): { field: string; label: string; before: string; after: string; large?: boolean }[] {
  const changes: { field: string; label: string; before: string; after: string; large?: boolean }[] = [];
  const allKeys = new Set([...Object.keys(init || {}), ...Object.keys(current || {})]);
  const safeStr = (v: any): string => {
    _resetSeen();
    try {
      return JSON.stringify(deepStrip(v));
    } catch {
      return String(v);
    }
  };
  for (const key of allKeys) {
    const before = init?.[key];
    const after = current?.[key];
    if (safeStr(before) === safeStr(after)) continue;

    // 20260801-新增：若 before/after 是"过大嵌套对象"，在日志里只显示字段名 + 简述
    const isLarge = isLargeOrInternalField(key, before) || isLargeOrInternalField(key, after);
    if (isLarge) {
      const beforeSummary = summarizeValue(before);
      const afterSummary = summarizeValue(after);
      changes.push({
        field: key,
        label: fieldLabels?.[key] || key,
        before: beforeSummary,
        after: afterSummary,
        large: true
      });
      continue;
    }

    changes.push({
      field: key,
      label: fieldLabels?.[key] || key,
      // 20260729-修复：避免对对象/数组调用 String() → "[object Object]"
      // 改用 safeStr（JSON.stringify(deepStrip(v))），保留可序列化对象的结构（如 select 多选值）。
      before: before == null || before === '' ? '' : safeStr(before),
      after: after == null || after === '' ? '' : safeStr(after)
    });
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
  approvalResult?: number | string
): Promise<boolean> {
  try {
    if (!instanceId.value) {
      console.warn('[recordOperationLog] instId 为空，跳过记录', { operateType, content });
      return false;
    }
    const user = getCurrentUser();
    // 20261014-chenweihua：原本这里叫 curStepId，把外层同名 computed（profile 的当前步骤）
    // 遮蔽掉了 —— 两者语义不同（此处是「本次操作实际归属的步骤」，优先取用户手动点的步骤）。
    // 换名消歧义，顺带解掉 no-shadow。
    const curStepIdForLog = curClickStepId.value || stepId.value;
    const logExtraData = extraData
      ? JSON.stringify({
          ...extraData,
          userName: user.userName,
          userId: user.userId
        })
      : undefined;
    await fetchAddInstOperateLog({
      instId: instanceId.value,
      stepId: curStepIdForLog,
      taskId: taskId.value,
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

// === 当前激活步骤（对齐 tr 的 cstpidx + active） ===
const activeStepIdx = ref(0);
const curClickStepId = ref('');
const currentStep = computed<FlowStep | null>(() => {
  const list = steps.value;
  if (!list || list.length === 0) return null;
  return list[activeStepIdx.value] ?? list[0];
});

// === 业务标题展示 ===
const displayTitle = computed(() => {
  const p = profile.value as any;
  if (!p) return '';
  return p.name || p.title || p.definitionName || '';
});

// ============================================================
// 操作按钮（按 foldFlag 拆分主按钮区 + 更多下拉）
// 对齐 tr：funList 中每项有 foldFlag 字段，btnObj 是 funList 的 {key:item} 映射
// ============================================================
const funList = computed<FunButton[]>(() => profile.value?.funList ?? []);
const btnObj = computed<Record<string, FunButton>>(() => {
  const map: Record<string, FunButton> = {};
  for (const f of funList.value) {
    if (f.key) map[f.key] = f;
  }
  return map;
});
const mainButtons = computed(() => funList.value.filter(b => !b.foldFlag && b.position !== 2));
const foldedButtons = computed(() => funList.value.filter(b => b.foldFlag || b.position === 2));
// 20260731-修复：filteredFoldedButtons 是"折叠 dropdown 实际可见"的列表，
//   用于控制整个折叠按钮本身的显隐（避免出现"圆形折叠按钮点开是空菜单"的情况）。
const filteredFoldedButtons = computed(() =>
  foldedButtons.value.filter(b => (OPERATION_KEYS.includes(b.key) ? isOperationAllowed(b.key) : true))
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

// === 关联表单 ===
const moreForms = computed<MoreForm[]>(() => profile.value?.moreForms ?? []);
const moreFormOptions = computed(() => moreForms.value.map(f => ({ key: f.formId, label: f.formName })));

// === 头部字段（headFieldList） ===
const headFieldList = computed<HeadField[]>(() => profile.value?.headFieldList ?? []);

// ============================================================
// 意见 / 附件 / 相关数据列表（对齐 tr opinionlist / pubattaches / relevantDataList）
// ============================================================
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

// ============================================================
// 受控的折叠 / 展开状态（对齐 tr blktoggle = {pubattach, opinionlist, opinionedit, relevantData}）
// ============================================================
const blktoggle = reactive({
  pubattach: true,
  opinionlist: true,
  opinionedit: true,
  relevantData: true
});

// ============================================================
// 意见编辑（对齐 tr opiniontxt / approvalResultVals / opiattaches）
// ============================================================
const opinionTxt = ref('');
const approvalResultVals = ref<(string | number)[]>([]);
/**
 * 意见附件列表（opiedit 区）。
 * 字段对齐 Naive UI NUpload 原生 UploadFileInfo：id/name/status/url。
 * 修复 20260716：原本定义为 {key, title, status?, url?}，传给 FormBody 后 FormBody 又回传
 * 给 NUpload，但 NUpload 必须有 id 字段才能跟踪文件，否则会文件名重复、删除失效。
 * FormBody 的 prop 同步改造为 UploadFileInfo[]。
 */
const opiattaches = ref<{ id: string; name: string; status?: string; url?: string | null }[]>([]);
const quickOpinionOptions = [
  { value: '本人同意本次申请，在审批表示同意，如有其他问题及时汇报详情，酌情调整更正。', label: '本人同意本次申请' },
  { value: '不同意', label: '不同意' },
  { value: '请补充材料', label: '请补充材料' },
  { value: '同意，请按流程办理', label: '同意，请按流程办理' }
];

// ============================================================
// 紧急程度（对齐 tr flowInstUrgency + changeUrgency）
// 20260716-修复：后端存储 general/urgent/very_urgent，前端显示中文
// ============================================================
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

// ============================================================
// 公共附件上传（对齐 tr fileList / uploadheader / upload action）
// ============================================================
const fileList = ref<{ key: string; title: string; status?: string; url?: string }[]>([]);
// ============== 公共附件 + 意见附件 上传（统一走 /flowengine/file/upload） ==============
// 20260729-对齐项目规范 doc/FILE_UPLOAD_GUIDE.md：
//   - 统一上传接口：POST /flowengine/file/upload?module=xxx
//   - 统一模块常量：FlowEngineFileUploadUtils.MODULE_*（workflow / form / common 等）
//   - 统一响应：R.ok({data: {url, filename, originalFilename, fileSize, contentType, suffix, module, yearMonth, relativePath}})
//   - 统一鉴权：Sa-Token Bearer（Authorization header）+ X-User-Id 头
// 20260729-废弃：旧 url '/api/admin/common/upload?direName=procstep' 与 '/api/admin/common/upload?direName=procstepopi'
//   后端不存在该 controller，会走到 ResourceHttpRequestHandler 报 NoResourceFoundException。
// 详情见 FormBody.vue 内的 uploadUrl / handleUpload 已切换到统一实现。
const uploadAction = '/flowengine/file/upload?module=workflow';
const opinionUploadAction = '/flowengine/file/upload?module=workflow';
const uploadHeaders = computed(() => ({
  Authorization: localStorage.getItem('accessToken') || ''
}));

// 禁用扩展名（对齐 tr beforeUpload line 2892-2901）
const beforeUpload = (file: { name: string }) => {
  const invalid = ['.exe', '.js', '.bat', '.cmd', '.sh'];
  const lower = (file.name || '').toLowerCase();
  for (const ext of invalid) {
    if (lower.endsWith(ext)) {
      message.error(`不允许上传 ${ext} 类型文件`);
      return false;
    }
  }
  return true;
};

// ============================================================
// 最近保存时间显示（对齐 tr line 38-40 顶部 alert）
// ============================================================
const time = ref('');

// ============================================================
// 头像兜底（对齐 tr onAvatarError：监听 img @error，把 src 设为兜底图）
// 20260716-修复：原 tr 端 /image/touxiang.jpg 在 soybean public/ 下不存在，
// 项目里其他模块统一使用 /image/touxiang.svg（src/views/_business/im/pcim/index.vue 等），
// 这里保持一致。SVG 浏览器原生支持 @error 事件兜底。
// ============================================================
const FALLBACK_AVATAR = '/image/touxiang.svg';
const formhost = '/api';

function onAvatarError(e: Event) {
  const t = e.target as HTMLImageElement;
  if (!t?.src || t.src.includes(FALLBACK_AVATAR)) return;
  t.src = FALLBACK_AVATAR;
}

function avatarSrc(path?: string): string {
  if (!path) return FALLBACK_AVATAR;
  if (path.startsWith('http') || path.startsWith('/image/')) return path;
  return `${formhost}${path.startsWith('/') ? path : `/${path}`}`;
}

// ============================================================
// 意见状态样式 / 颜色（对齐 tr getstatustyle / getOpinionColorClass）
// tr line 3081-3092
// ============================================================
function getstatustyle(starAliasColor?: string | number): Record<string, string> {
  return { color: String(starAliasColor ?? '#0376f6') };
}

function getOpinionColorClass(approvalResult?: number): string {
  if (approvalResult === 1) return 'opinion-agree';
  if (approvalResult === 2) return 'opinion-disagree';
  return '';
}

// ============================================================
// 紧急程度 / 状态 Tag 样式
// 20260716-修复：支持后端返回的英文格式 general/urgent/very_urgent
// ============================================================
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
  switch (step.status) {
    case 'completed':
    case 'finish':
      return 'finish';
    case 'current':
    case 'process':
      return 'process';
    case 'error':
      return 'error';
    default:
      return 'wait';
  }
}

// 步骤图标（受 stepIconList.iconType 控制，对齐 tr line 16-25）
function getStepIcon(step: FlowStep, status: 'process' | 'finish' | 'wait' | 'error'): string | null {
  const list = step.stepIconList;
  if (!list || list.iconType === '1' || list.iconType === 1) return null;
  const url = status === 'finish' ? list.imgurl2 : status === 'process' ? list.imgurl3 : list.imgurl;
  return url ? `${formhost}${url}` : null;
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

// ============================================================
// Drawer / Modal 状态（对齐 tr 中 8 个 ref 子组件 + 手动控制）
// ============================================================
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
  show: (instId: string, taskId: string, stepId: string, workName: string) => Promise<void>;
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

// ============================================================
// ============================================================
// 提交 / 自由调转 / 退回参数（对齐 tr submitstp 函数 line 2373-2453）
// ============================================================
const dataLoading = ref(false);
const ruleJumpFlag = ref(true); // true=普通提交 / false=自由调转

// 20260801-调试面板：4 个变量，实时显示暂存/加载的请求和响应
// - diagSaveReq / diagSaveRes：暂存（savedraft → fetchSaveFormData）
// - diagLoadReq / diagLoadRes：加载（FormBody → fetchLoadFormData，由 FormBody emit 上报）
const diagSaveReq = ref<Record<string, any> | null>(null);
const diagSaveRes = ref<Record<string, any> | null>(null);
const diagLoadReq = ref<Record<string, any> | null>(null);
const diagLoadRes = ref<Record<string, any> | null>(null);
/**
 * 20261014-chenweihua：加载过程的时序轨迹（第 5 个面板区块）。
 *
 * 为什么单独做这个：一次 load 请求 401 时，面板里的 req/res 只能说明「发了什么、回来了什么」，
 * 但真正要回答的是「**发出去的时候到底带没带 Authorization**」——这决定了 401 是
 * ①冷启动内存里还没令牌（前端问题）还是 ②令牌已带但后端不认（会话/后端问题）。
 * 前端拿不到请求头（不在 axios config 里，是拦截器后加的），所以由 FormBody 在
 * 发请求前后各打一个点，把可判定的依据（getToken 是否有值、instId/stepId 实际取值、
 * 各阶段耗时、失败原因）上报上来。
 */
const diagLoadTrace = ref<Record<string, any> | null>(null);
// 调试面板折叠状态（默认折叠，只在出问题排查时点开）
const diagPanelOpen = ref(false);

// ============================================================
// imageChange：点击意见 v-html 中的图片放大（对齐 tr line 3719-3781）
// 这里简化为 NModal + NImage 弹大图
// ============================================================
const imagePreview = ref<{ show: boolean; src: string }>({ show: false, src: '' });
function imageChange(e: Event) {
  const target = e.target as HTMLElement;
  if (target?.tagName === 'IMG') {
    imagePreview.value = { show: true, src: (target as HTMLImageElement).src };
  }
}

// 20260722-新增：请求锁，防止重复并发调用 loadProfile
let profileLoadingLock = false;

// ============================================================
// 加载 profile（对齐 tr begin() line 2035-2282）
// 20260722-优化：添加请求锁，防止 watch 和 onMounted 同时触发导致重复请求
// ============================================================
async function loadProfile() {
  if (!instanceId.value) return;

  // 20260722-防重复：如果已有请求正在进行中，直接返回
  if (profileLoadingLock) {
    console.debug('[Detail] loadProfile: 请求已存在，跳过此次调用');
    return;
  }
  profileLoadingLock = true;
  profileLoading.value = true;

  // ================================================================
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
  // ================================================================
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

    // ================================================================
    // 20260803-核心：首次加载完成后，根据 steps 状态确定"应该选中的步骤"。
    //
    // 规则（按优先级）：
    // 1. 流程已结束（profile.status = 3/9/99）→ 选最后一个步骤
    // 2. 有 'process' 状态的步骤 → 选这个步骤（当前正在办理的环节）
    // 3. 兜底：第一个步骤
    //
    // 注意：这一步只发生在首次加载（isFirstLoad=true）时，
    //   后续用户手动切换步骤时，handleStepClick 会自己设置 activeStepIdx，这里不覆盖。
    // ================================================================
    if (isFirstLoad && steps.value.length > 0) {
      const instStatus = Number((profile.value as any)?.status);
      const isEnded = instStatus === 3 || instStatus === 9 || instStatus === 99;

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
        } else {
          console.info(
            '[Detail] loadProfile: 流程已结束，选中最后完成步骤，索引=',
            targetIdx,
            '步骤=',
            steps.value[targetIdx].name
          );
        }
      } else {
        // 流程进行中：选中 status='process' 的步骤（当前正在办理的环节）
        targetIdx = steps.value.findIndex(s => s.status === 'process');
        if (targetIdx < 0) {
          console.warn('[Detail] loadProfile: 未找到 process 状态的步骤，使用第一个步骤兜底');
          targetIdx = 0;
        } else {
          console.info('[Detail] loadProfile: 选中 status=process 的步骤，索引=', targetIdx);
        }
      }

      const targetStep = steps.value[targetIdx];
      if (targetStep) {
        const defId = targetStep.stepDefinitionId || targetStep.id;
        activeStepIdx.value = targetIdx;
        curClickStepId.value = defId;
        // 关键：设置 manualActiveStepId，让后续 loadProfile 走"已选中步骤"分支
        manualActiveStepId.value = defId;
        console.info(
          '[Detail] loadProfile: 设置当前步骤=',
          targetStep.name,
          'stepDefinitionId=',
          defId,
          'status=',
          targetStep.status,
          '\n  后端 profile.curStepId=',
          (profile.value as any)?.curStepId,
          '\n  后端 formConfig.currentStepId=',
          (profile.value as any)?.formConfig?.currentStepId,
          '\n  后端 formConfig.formId=',
          (profile.value as any)?.formConfig?.formId,
          '\n  URL stepId=',
          stepId.value
        );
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
    loadAttachments();
    loadOpinions();
    loadRelatedData();
    // 20260720-新增：加载当前步骤的表单拼接表
    loadSplicing();
  } catch (e) {
    message.error('加载流程概况失败');
    console.error('[Detail] loadProfile err:', e);
  } finally {
    profileLoading.value = false;
    // 20260722-新增：请求结束后释放锁，允许后续调用
    profileLoadingLock = false;
  }
}

// 同步 8 个 Flag + cmpvisi（对齐 tr begin() 中同步逻辑 line 2071-2108）
// 20260731-修复：当流程已结束（status=3/9/99）时，流程相关的操作按钮全部禁用，
//   只保留"只读类"按钮可用：打印、流程图、日志、流程详情。
//   禁用列表（与用户约定）：暂存、退回、提交、临时加签、抄送、挂起、自由调转、结束流程、委托。
function syncFlagsFromProfile(p: any) {
  const isEnded = p.status === 3 || p.status === 9 || p.status === 99;
  const isWritable = !readOnly.value && !isEnded;
  cmpvisi.submit = isWritable;
  cmpvisi.savedraft = isWritable;
  cmpvisi.refund = isWritable;
  cmpvisi.cc = isWritable;
  // 临时加签：流程已结束 或 处于挂起状态 → 禁用（不再"已结束时启用"，与用户最新约定一致）
  cmpvisi.addtmphdl = isEnded || holdUpStatus.value === 1;
  // otherFuns 是只读区旗标（流程结束后所有"操作"都不可用），保持原语义
  cmpvisi.otherFuns = isEnded;
  // 挂起 / 自由调转 / 结束流程 / 委托：流程已结束 → 禁用
  cmpvisi.hungup = !readOnly.value && !isEnded;
  cmpvisi.complete = !readOnly.value && !isEnded;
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
    // 防御性：仅保留结构合法的附件项
    attachmentList.value = Array.isArray(raw)
      ? raw.filter((a: any) => a && typeof a === 'object' && (a.fileurl || a.filename || a.fileId))
      : [];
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
    const list = (res.data?.list || res.data || []) as any[];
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

// ============================================================
// 步骤切换（对齐 tr stepchg line 2668-2727）
// ============================================================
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
    recordOperationLog('STEP_SWITCH', `切换步骤：${s.stepName || s.id || ''}`, {
      fromStepId: prevStepId,
      toStepId: curClickStepId.value,
      stepIndex: idx
    }).catch(e => console.warn('[stepchg] 记录步骤切换日志失败:', e));
  }
  // 切换步骤后重新加载数据
  await Promise.all([loadOpinions(), loadAttachments(), loadRelatedData()]);
  // 20260720-新增：切步骤重新加载拼接表（并行不阻塞）
  void loadSplicing();
}

/**
 * 20260720-新增：加载当前步骤的表单拼接表（对齐旧前端 getFlowPJ）。
 * 失败/缺失时静默清空，不阻塞详情页加载。
 */
async function loadSplicing() {
  if (!definitionId.value) {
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
    const res = await fetchStepSplicing({
      modelId: definitionId.value,
      procId: definitionId.value,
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

// ============================================================
// 折叠切换（对齐 tr toggleblock line 3619-3632）
// ============================================================
function toggleblock(key: 'pubattach' | 'opinionlist' | 'opinionedit' | 'relevantData', flag?: 0 | 1) {
  if (typeof flag === 'number') {
    blktoggle[key] = Boolean(flag);
  } else {
    blktoggle[key] = !blktoggle[key];
  }
}

// ============================================================
// 同意/不同意设置（对齐 tr setApprovalResult line 3093-3101）
// ============================================================
function setApprovalResult(v: (string | number)[]) {
  approvalResultVals.value = v;
}

// 快速意见（对齐 tr handleChange line 3126-3128）
function handleChange(v: string) {
  opinionTxt.value = v;
}

// ============================================================
// 操作按钮（每个 = TR前端 setButton(key) && btnObj[key] && !foldFlag 三重判断）
// ============================================================
function print() {
  // 跳转 StepFormPrint 打印页
  const url = `/workflow/print?flowId=${definitionId.value}&stepId=${stepId.value}&formId=${formId.value}&frmVer=${formVersion.value}&instId=${instanceId.value}&taskId=${taskId.value}&stepName=${encodeURIComponent(stepName.value || curStepName.value || '')}`;
  window.open(url, '_blank');
  // 20260731-追加：记录操作日志
  recordOperationLog('PRINT', '打印当前流程实例', {
    stepId: stepId.value,
    formId: formId.value,
    formVersion: formVersion.value
  });
}

// ============================================================
// 辅助函数：深度净化对象，移除 Vue 响应式代理引用（Dep/ComputedRefImpl 等）
// 用于 JSON.stringify 前确保数据安全。
// ============================================================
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
 * 20260724-新增：返回 shareStepId + 处理"共享快照 formId"
 *   - 现有共享机制：步骤 B 共享步骤 A 的表单时，formId 被改成 `share_<srcStepId>_<origFormId>`
 *     这是前端流程设计器里的"虚拟 formId"，后端 form_design 表不存在该 formId
 *   - 因此 formKey 推导要：
 *       1) 优先从 cfg.formList 里找 defaultForm 项，若它的 formId 是 share_xxx_yyy 格式 → 还原成 origFormId
 *       2) 顶层 cfg.formId 如果是 share_xxx_yyy → 同样还原
 *       3) 都不是 → 用原 formId
 *   - shareStepId 同样：优先 cfg.shareStepId → formList[0].shareStepId
 *   - 都不是 → undefined（独立模式）
 */
function resolveFormKeyForBiz(): {
  formKey?: string;
  formVersion?: number;
  currentStepId?: string;
  shareStepId?: string;
} {
  const cfg: any = (profile.value as any)?.formConfig;
  // 20260724-调试日志：打印原始数据结构，方便排查"formKey 为空"问题
  console.info('[resolveFormKeyForBiz] profile.formConfig 原始数据:', JSON.stringify(cfg, null, 2));
  console.info(
    '[resolveFormKeyForBiz] profile.steps 原始数据:',
    JSON.stringify((profile.value as any)?.steps, null, 2)
  );
  if (!cfg) {
    console.warn('[resolveFormKeyForBiz] ❌ cfg 为空，无法解析 formKey');
    return {};
  }

  // 20260724-新增：从 formList 中找"真实 formId"（处理共享快照的虚拟 formId）
  //   - 优先 defaultForm=true 的项
  //   - 都没有 → 顶层 cfg.formId
  let pickedForm: any = null;
  if (Array.isArray(cfg.formList) && cfg.formList.length > 0) {
    const def = cfg.formList.find((f: any) => f && Boolean(f.defaultForm) === true);
    pickedForm = def || cfg.formList[0];
  }
  const rawFormId = pickedForm?.formId ?? cfg.formId;

  // 还原共享快照的虚拟 formId："share_<srcStepId>_<origFormId>" → origFormId
  let realFormId: any = rawFormId;
  if (typeof rawFormId === 'string' && rawFormId.startsWith('share_')) {
    // 形如：share_Activity_1ml6pmh_5 → 提取最后一段 "_" 后作为 origFormId
    const lastUnderscore = rawFormId.lastIndexOf('_');
    if (lastUnderscore > 0 && lastUnderscore < rawFormId.length - 1) {
      realFormId = rawFormId.substring(lastUnderscore + 1);
      console.info(`[resolveFormKeyForBiz] 共享快照 formId 反推: ${rawFormId} → ${realFormId}`);
    }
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

  // 20260724-新增：提取 shareStepId
  //   - 优先从 pickedForm.shareStepId 取（共享步骤打在该项上）
  //   - 兜底从 cfg.shareStepId / cfg.formList[0].shareStepId 取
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
  console.info('[resolveFormKeyForBiz] ✅ 解析结果:', result);
  return result;
}

// 20260801-调试面板：处理 FormBody 上报的加载请求/响应
function onDiagLoad(payload: { req: Record<string, any>; res: Record<string, any>; trace?: Record<string, any> }) {
  diagLoadReq.value = payload.req;
  diagLoadRes.value = payload.res;
  // 20261014-chenweihua：trace 是可选字段 —— 保留「不带 trace 的旧上报」兼容，
  // 只在确实带来新轨迹时才覆盖，避免把上一次有效轨迹清成 null。
  if (payload.trace) diagLoadTrace.value = payload.trace;
}

async function savedraft(opts: { silent?: boolean; source?: 'manual' | 'auto' } = {}) {
  // 20260728-区分：手动暂存 vs 自动暂存（日志中让用户能看出来源）
  const saveSource: 'manual' | 'auto' = opts.source || 'manual';
  const operateType = saveSource === 'auto' ? 'AUTO_SAVE' : 'SAVE_DRAFT';
  const operateTypeLabel = saveSource === 'auto' ? '自动保存' : '暂存';
  if (readOnly.value || holdUpStatus.value === 1) {
    if (!opts.silent) message.warning('只读或挂起状态不可暂存');
    return;
  }
  dataLoading.value = true;
  try {
    if (!opts.silent) message.info('正在保存草稿...');

    // ================================================================
    // 1. 保存表单数据
    // ================================================================
    // 设计：FormBody.getFormData() 返回 FormCreateRenderer.api.formData 的解包结果（form-create 内部状态），
    //      是干净的普通 JS 对象，可直接 JSON.stringify，零响应式污染风险。
    const latestFormData = formBodyRef.value?.getFormData?.() ?? {};
    let formDataJson: string;

    // 20260723-新增：解析 formKey + formVersion，调用 fetchSaveFormData 写物理业务表
    // 同时保留 fetchSaveDraftCallback（写 Flowable 变量 + 草稿表，兼容旧跳转条件）
    // ⚠ 必须先声明 formKeyResolved 再用，否则 TDZ 报错
    const formKeyResolved = resolveFormKeyForBiz();

    // ⚠ 暂存前打印诊断信息，便于排查"保存为空"问题
    console.info('[savedraft] 📋 步骤信息:', {
      latestFormDataKeys: latestFormData ? Object.keys(latestFormData) : null,
      latestFormDataSample: latestFormData ? Object.fromEntries(Object.entries(latestFormData).slice(0, 3)) : null,
      formKey: formKeyResolved.formKey,
      formVersion: formKeyResolved.formVersion,
      currentStepId: formKeyResolved.currentStepId,
      shareStepId: formKeyResolved.shareStepId,
      hasAttachment,
      hasApproval,
      hasOpinionContent,
      saveSource
    });

    // ⚠ 源处理：保存前对 latestFormData 做严格校验
    //   - latestFormData 是 null/undefined → 拒签（form-create 未挂载，是前端 bug）
    //   - latestFormData 是空对象 {} → 允许暂存（用户主动暂存空白表单，business 想保留这行）
    //   - 之前以为 "空对象 = 后端会覆盖老数据"，但修正后端逻辑后不会发生
    //     （不会调用 resolvedFormKey 覆盖，加字段白名单时业务字段 null 跳过）
    if (latestFormData == null) {
      console.error('[savedraft] ❌ latestFormData 为 null/undefined，可能是 form-create 未挂载');
      throw new Error('未读取到表单数据，暂存失败。请刷新页面重试。');
    }
    const finalFormData = latestFormData;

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
    if (!formKeyResolved.formKey) {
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
    console.info('[savedraft] 📋 步骤信息:', {
      latestFormDataKeys: latestFormData ? Object.keys(latestFormData) : null,
      latestFormDataSample: latestFormData ? Object.fromEntries(Object.entries(latestFormData).slice(0, 3)) : null,
      formKey: formKeyResolved.formKey,
      formVersion: formKeyResolved.formVersion,
      currentStepId: formKeyResolved.currentStepId,
      shareStepId: formKeyResolved.shareStepId,
      hasAttachment,
      hasApproval,
      hasOpinionContent,
      saveSource
    });

    // 第1项：表单数据
    // 20260728-修复：哪怕 latestFormData 是空对象，也要写一条"空草稿"占位记录到物理表，
    // 否则用户在物理表里看不到这行记录，刷新页面时 loadFormData 拿到空 → 表单显示空白。
    // 之前 "if (Object.keys(latestFormData).length > 0)" 的判断导致：
    //   - 自动保存只走 saveDraftCallback 写草稿表 → 物理表里没数据 → 刷新后表单空白
    //   - 手动暂存时若 FormCreateRenderer.api.formData 为空（v-if 切换/初次挂载）→ 不写物理表
    let formSaved = false;
    if (formKeyResolved.formKey) {
      try {
        // 20260801-调试面板：记录暂存请求
        diagSaveReq.value = {
          url: '/workflow/formdata/save',
          instId: instanceId.value,
          currentStepId: formKeyResolved.currentStepId || null,
          shareStepId: formKeyResolved.shareStepId || null,
          formKey: formKeyResolved.formKey,
          // 20260801-强制转为 number（万一 resolveFormKeyForBiz 返回 undefined，前端 axios 会丢字段）
          formVersion: Number(formKeyResolved.formVersion ?? 1),
          isDraft: true,
          fieldCount: Object.keys(finalFormData || {}).length
        };
        const saveBizRes = await fetchSaveFormData({
          instId: instanceId.value,
          procId: (profile.value as any)?.definitionId || '',
          procKey: (profile.value as any)?.definitionKey || '',
          taskId: taskId.value || '',
          currentStepId: formKeyResolved.currentStepId,
          shareStepId: formKeyResolved.shareStepId,
          formKey: formKeyResolved.formKey,
          formVersion: Number(formKeyResolved.formVersion ?? 1),
          formData: finalFormData || {},
          isDraft: true,
          operator: ''
        });
        // 20260729-新增：诊断日志——打印整个 saveBizRes 看字段映射
        console.log(
          '[savedraft] 📥 saveFormData 返回:',
          saveBizRes,
          'keys=',
          saveBizRes ? Object.keys(saveBizRes).join(',') : 'null'
        );
        // 20260801-bug-fix：诊断 effectiveStepId 真值
        console.log(
          '[savedraft] 🔍 effectiveStepId =',
          JSON.stringify(saveBizRes?.effectiveStepId),
          ' type=',
          typeof saveBizRes?.effectiveStepId
        );
        // 20260801-调试面板：记录后端响应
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
        // ⚠ 后端响应扁平化后 success 字段语义：
        //   - HTTP 200 + data.success = true  → 物理表写入成功
        //   - HTTP 200 + data.success = false → 业务失败（errMsg 在 data.error）
        // 20260729-修复：兜底——后端 R.ok 包装里 code 200 + success:true 也算成功，
        //                 即便 data.success 没正确解析（极端情况：transform 提前拦截等）
        const hasError = saveBizRes?.error && String(saveBizRes.error).length > 0;
        // 兼容两种形态：
        //   (a) { success: true, ... }       data 里的 success
        //   (b) { data: { success: true, ... } }  偶发 transform 没剥
        const inner =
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
        const mode = saveBizRes.sharedMode ? '共享' : '独立';
        if (!opts.silent) {
          const effId = saveBizRes.effectiveStepId;
          message.success(
            `表单已保存到物理业务表 (${mode} → ${effId === '' || effId == null ? `(空=${JSON.stringify(effId)})` : effId}, 共 ${Object.keys(finalFormData || {}).length} 个字段)`
          );
        }
      } catch (e: any) {
        // 表单保存失败 → 直接报错，不继续（表单是主数据）
        console.error('[savedraft] ❌ 表单保存异常:', e);
        throw new Error(`暂存失败: ${e?.message || '未知错误'}`);
      }
    } else {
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
        const attRes = await fetchAddOpinion({
          instanceId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          content: '',
          opinionType: 'attachment',
          attachments
        });
        if (attRes.code !== 200 && attRes.code !== 0 && attRes.code !== undefined) {
          throw new Error(`公共附件保存失败: ${attRes.message}`);
        }
        attSaved = true;
        if (!opts.silent) message.success('公共附件已保存');
      } catch (e: any) {
        console.error('[savedraft] ❌ 公共附件保存异常:', e);
        // 附件失败不阻断，但报错
        throw new Error(`公共附件暂存失败: ${e?.message || '未知错误'}`);
      }
    } else {
      console.info('[savedraft] 公共附件无数据，跳过保存');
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
        const opinionRes = await fetchAddOpinion({
          instanceId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          content: opinionTxt.value,
          opinionType: 'normal',
          approvalResult: approvalCsv
        });
        if (opinionRes.code !== 200 && opinionRes.code !== 0 && opinionRes.code !== undefined) {
          throw new Error(`意见保存失败: ${opinionRes.message}`);
        }
        opinionSaved = true;
        if (!opts.silent) message.success('意见已保存');
      } catch (e: any) {
        console.error('[savedraft] ❌ 意见保存异常:', e);
        throw new Error(`意见暂存失败: ${e?.message || '未知错误'}`);
      }
    } else {
      console.info('[savedraft] 意见无数据，跳过保存');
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
      const saveRes = await fetchSaveDraftCallback({
        instId: instanceId.value,
        draftData: formDataJson,
        autoSave: opts.silent ?? false
      });
      if (saveRes.code !== 200 && saveRes.code !== 0 && saveRes.code !== undefined) {
        console.warn('[savedraft] ⚠ 草稿表保存失败（表单/附件/意见已保存，可忽略）:', saveRes);
      } else {
        console.info('[savedraft] ✅ 草稿表保存完成');
      }
    } catch (e: any) {
      console.warn('[savedraft] ⚠ 草稿表保存异常（表单/附件/意见已保存，可忽略）:', e);
    }

    // ================================================================
    // 4. 记录操作日志（diff）
    // ================================================================
    const user = getCurrentUser();
    const currentStepId = curClickStepId.value || stepId.value;

    // ================================================================
    // 3. 记录操作日志（diff 方式：比较变化前后）
    // ================================================================
    // 3a. 表单字段变化：复用保存时已拿到的 finalFormData，确保与上送后端的数据一致
    const formFieldChanges = calcFormFieldChanges(initFormData.value, finalFormData);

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
          // 20260729-把当前审批结果数字也存进去（1=同意 2=不同意），方便前端日志面板展示
          approvalResult: approvalAfter || undefined,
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

    time.value = new Date().toTimeString().slice(0, 8);
    // 所有操作完成，无异常则执行到这里
    // 20260728-修复：手动暂存必须每个分支都成功才弹"暂存成功"总提示（避免子分支成功就误报整体成功）。
    // silent=true 时不弹（自动保存）。
    if (!opts.silent) {
      const tag = saveSource === 'auto' ? '自动保存' : '暂存';
      const summary: string[] = [];
      if (formKeyResolved.formKey) summary.push('表单已落库');
      if (attSaved) summary.push('附件已落库');
      if (opinionSaved) summary.push('意见已落库');
      summary.push('操作日志已记录');
      message.success(`${tag}成功（${summary.join(' / ')}）`);
    }
  } catch (e: any) {
    if (!opts.silent) message.error(e?.message || '保存失败');
  } finally {
    dataLoading.value = false;
  }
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
  const _profile: any = profile.value;
  const _isEnded = _profile && (_profile.status === 3 || _profile.status === 9 || _profile.status === 99);
  if (_isEnded) {
    message.warning('该流程已结束，无需再提交');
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

  dataLoading.value = true;
  try {
    // 2. 获取下一步骤列表
    // 20260731-修复：request transform 已解包 R.data，res 本身就是数组，res?.data 永远 undefined
    const res = await fetchNextSteps(taskId.value);
    // 20260802-修复：request 实际返回 {data:[...]}; 用 Array.isArray(res?.data) 兜底
    const rawArr = Array.isArray(res) ? res : Array.isArray((res as any)?.data) ? (res as any).data : [];
    const nextSteps: any[] = rawArr;
    console.log('[submitstp] nextSteps 数量:', nextSteps.length, '数据:', JSON.stringify(nextSteps));

    // 3. 判断是否需要打开步骤选择器
    // 20260731-重构：严格以 noDialog 为准，同时要求下一步已知（nextSteps.length === 1）。
    // 不弹框的条件（同时满足）：
    //   ① 下一步是已知的（有且仅有一个步骤）
    //   ② 步骤设置中打勾了"审批不弹框"（noDialog=true）
    // 所有其他情况都弹框：0个步骤、多个步骤、单步骤但未勾"审批不弹框"、end步骤。
    const hasSingleStep = nextSteps.length === 1;
    const step = hasSingleStep ? nextSteps[0] : null;
    const noDialogChecked = step?.noDialog === true;
    const needSelector = !hasSingleStep || !noDialogChecked;
    console.log(
      '[submitstp] nextSteps 数量:',
      nextSteps.length,
      'noDialog:',
      step?.noDialog,
      'needSelector:',
      needSelector
    );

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
      console.log('[detail] StepSelector ref 轮询结果: attempts=', attempts, 'ref=', Boolean(stepSelectorRef.value));
      if (stepSelectorRef.value) {
        // 20260731-新增：兜底取真实流程标题，displayTitle 为空时尝试从 profile.title 取
        const titleForNotice =
          displayTitle.value || (profile.value as any)?.title || (profile.value as any)?.definitionName || '';
        console.log('[detail] StepSelector.show 传入标题:', titleForNotice, {
          displayTitle: displayTitle.value,
          profileTitle: (profile.value as any)?.title,
          profileDefName: (profile.value as any)?.definitionName
        });
        stepSelectorRef.value.show(instanceId.value, taskId.value, stepId.value, titleForNotice);
      } else {
        console.error('[detail] StepSelector ref 未就位，无法打开步骤选择器');
        message.error('步骤选择器加载失败，请重试');
      }
      dataLoading.value = false;
      return;
    }

    // 4. 不需要选择步骤，直接提交（只有 hasSingleStep && noDialogChecked 时才走此分支）
    // end 步骤也走 StepSelector，让用户在选择器里看到"流程结束"的确认，避免误操作。
    if (hasSingleStep && noDialogChecked && step?.stepId !== 'end') {
      // 下一步已知 + 步骤设置了"审批不弹框"：直接提交（后端会校验并返回明确错误）
      await submitTaskToStep(step);
    } else {
      // 不应该走到这里：所有其他情况 needSelector 都为 true，已在上面的 if(needSelector) 处理完并 return。
      // 为防万一，抛明确错误而不是静默失败。
      throw new Error('提交条件不满足，请刷新页面重试');
    }

    // 只有真正提交到后端了才显示"提交成功"，后端会抛出明确错误表示失败。
    message.success('提交成功');
    // 20260731-新增：提交成功后清空手动选中的步骤，让 loadProfile 自动定位到最新激活步骤
    //   否则 manualActiveStepId 还在，导致 steps 始终显示老的高亮步骤。
    manualActiveStepId.value = null;
    curClickStepId.value = null;
    // 20260729-新增：提交成功后在日志面板也记录一条（前端 diff + 后端 extraData 下一步骤信息）
    try {
      const user = getCurrentUser();
      // 20260731-区分：自由提交（isRuleJump=false）记 FREE_SUBMIT，普通提交记 SUBMIT
      const logOperateType = ruleJumpFlag.value ? 'SUBMIT' : 'FREE_SUBMIT';
      await fetchAddInstOperateLog({
        instId: instanceId.value,
        stepId: curClickStepId.value || stepId.value,
        taskId: taskId.value,
        operateType: logOperateType,
        content: `[${ruleJumpFlag.value ? '提交' : '自由提交'}] 审批意见：${(opinionTxt.value || '').substring(0, 50)}`,
        opinion: opinionTxt.value || undefined,
        approvalResult: (approvalResultVals.value[0] ? String(Number(approvalResultVals.value[0])) : undefined) as any,
        userId: user.userId,
        userName: user.userName,
        extraData: JSON.stringify({
          opinion: opinionTxt.value || '',
          approvalResult: approvalResultVals.value[0] ? Number(approvalResultVals.value[0]) : null,
          ruleJumpFlag: ruleJumpFlag.value
        })
      } as any);
    } catch (e) {
      console.warn('[detail] 提交日志记录失败:', e);
    }
    await Promise.all([loadProfile(), loadOpinions()]);

    // 通知父窗口关闭（嵌入场景）
    if (window.parent && (window.parent as any).showClose) {
      (window.parent as any).showClose();
    }
  } catch (e: any) {
    console.error('[detail] 提交失败:', e);
    message.error(e?.message || '提交失败');
  } finally {
    dataLoading.value = false;
  }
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

  // 抄送人（如果有）
  if (finalCcUserIds.length > 0) {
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
    content: isHold ? '确定要取消挂起吗？' : '确定要挂起吗？',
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
        await fetchProcessInstHoldUp({
          instId: instanceId.value,
          stepId: curClickStepId.value || stepId.value
        });
        message.success(isHold ? '已取消挂起' : '已挂起');
        // 20260731-追加：记录挂起/恢复日志
        await recordOperationLog(isHold ? 'RESUME' : 'HOLD', isHold ? '取消挂起' : '挂起流程', {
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
    await recordOperationLog('CHANGE_URGENCY', `将紧急程度从 ${oldUrgency || '未知'} 改为 ${englishUrgency}`, {
      oldUrgency,
      newUrgency: englishUrgency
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

// ============================================================
// 折叠菜单调度
// ============================================================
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
  // 20260731-防御：流程已结束时，提交/暂存/退回等按钮必须禁用
  //   即使 cmpvisi 没正确同步（vue computed 还没更新），这里也兜底拦住，
  //   避免误点提交后弹"未返回下一步骤"提示（流程结束本不应有下一步骤）。
  const p: any = profile.value;
  const isEnded = p && (p.status === 3 || p.status === 9 || p.status === 99);
  if (
    isEnded &&
    ['submit', 'savedraft', 'refund', 'sendBack', 'freeSubmit', 'holdUp', 'instEnd', 'entrust', 'hungup'].includes(key)
  ) {
    message.warning('该流程已结束，该操作不可用');
    return;
  }
  const fn = buttonDispatch[key];
  if (fn) {
    fn();
  } else {
    message.info(`功能开发中: ${key}`);
  }
}

// ============================================================
// 选人回调（统一走文档版 UserSelector，对齐 docs/20260515-UserSelector 用户选择器使用指南.md）
// userSelectorType 决定业务路由：
//   'ccInstInfo'      → 抄送
//   'tempSignUser'    → 加签
//   'addSponsor'      → StepSelector 添加主办人
//   'addParticipant'  → StepSelector 添加经办人
//   'addCopy'         → StepSelector 添加抄送人
// ============================================================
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
      await fetchAddTempSignUser({
        taskId: taskId.value,
        targetUserIds: userIds,
        reason: '临时加签'
      });
      message.success('加签成功');
      // 20260731-追加：记录加签日志
      await recordOperationLog('ADD_SIGN_USER', `临时加签给 ${userNames}`, {
        targetUserIds: userIds,
        targetUserNames: userNames
      });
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

// ============================================================
// 委托选择器回调（对齐 tr entrustSelectorModel.ok 回调）
// ============================================================
async function onEntrustOk(data: { userId: string; userName: string; msg: string }) {
  try {
    await fetchEntrustInstUser({
      taskId: taskId.value,
      targetUserIds: data.userId,
      reason: data.msg || '委托'
    });
    message.success('委托成功');
    // 20260731-追加：记录委托日志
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
    showEntrustSelector.value = false;
  } catch (e: any) {
    message.error(e?.message || '委托失败');
  }
}

// ============================================================
// StepSelector 回调（对齐 tr selstepok line 2454-2490）
// ============================================================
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

  dataLoading.value = true;
  try {
    // 1. 构建下一步骤信息对象（人员数据从字符串转为数组）
    // StepSelector 返回 sponsor/participants/ccUserIds 都是逗号分隔的字符串
    const nextStepInfo = {
      stepId: payload.isFlowEnd ? 'end' : payload.nextStepId,
      sponsors: payload.sponsor || '',
      participants: payload.participants || '',
      ccUserIds: payload.ccUserIds || '',
      // 优先使用 StepSelector 中填写的意见，否则使用主页面意见
      opinion: payload.opinion || opinionTxt.value,
      // 20260731-新增：动作类型与退回二级模式
      actionType: payload.actionType || 'next',
      rejectMode: payload.rejectMode
    };

    // 2. 调用统一的提交函数（内部已做人员去重和参数标准化）
    await submitTaskToStep(nextStepInfo);

    message.success('提交成功');
    showStepSelector.value = false;
    // 20260731-新增：提交成功后清空手动选中的步骤，让 loadProfile 自动定位到最新激活步骤
    manualActiveStepId.value = null;
    curClickStepId.value = null;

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
      await fetchAddInstOperateLog({
        instId: instanceId.value,
        stepId: curClickStepId.value || stepId.value,
        taskId: taskId.value,
        operateType: logOperateType,
        content: `[${actionLabel}] → ${payload.nextStepId || 'end'}，意见：${(payload.opinion || opinionTxt.value || '').substring(0, 50)}`,
        opinion: payload.opinion || opinionTxt.value || undefined,
        approvalResult: (approvalResultVals.value[0] ? String(Number(approvalResultVals.value[0])) : undefined) as any,
        userId: user.userId,
        userName: user.userName,
        extraData: JSON.stringify({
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
    } catch (e) {
      console.warn('[detail] 提交日志记录失败:', e);
    }

    // 刷新数据
    await Promise.all([loadProfile(), loadOpinions()]);

    // 通知父窗口关闭（嵌入场景）
    if (window.parent && (window.parent as any).showClose) {
      (window.parent as any).showClose();
    }
  } catch (e: any) {
    console.error('[detail] 步骤提交失败:', e);
    message.error(e?.message || '提交失败');
  } finally {
    dataLoading.value = false;
  }
}

// ============================================================
// 数据选择器回调（对齐 tr selectData line 3374-3498）
// ============================================================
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

// ============================================================
// FormDetail 关联表单展示回调（对齐 tr openForm / seemore / editmore line 3792-3812）
// ============================================================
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

// ============================================================
// 提交意见（对齐 tr submitopi line 2762-2792）
// ============================================================
async function submitopi() {
  if (submitOpinionLoading.value) return;
  // 20260801-防御：流程已结束时直接拒绝提交意见（与 _isEnded 判断一致）。
  // 即便前端 UI 没及时隐藏意见编辑区，也不允许已结束流程再产生意见记录。
  const _opiProfile: any = profile.value;
  const _opiIsEnded =
    _opiProfile && (_opiProfile.status === 3 || _opiProfile.status === 9 || _opiProfile.status === 99);
  if (_opiIsEnded) {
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
      approvalResult: approvalCsv
    });
    message.success('意见已提交');
    // 20260731-追加：记录提交意见日志
    await recordOperationLog(
      'SUBMIT_OPINION',
      `提交意见：${(opinionTxt.value || '').substring(0, 50)}`,
      {
        approvalResult: approvalCsv,
        attachmentCount: opiattaches.value?.length || 0
      },
      opinionTxt.value,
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

// ============================================================
// 公共附件 attachchg（对齐 tr attachchg('step', $event) line 2800-2845）
// 当文件上传成功时调用 fetchUploadAttachment
// ============================================================
async function onPublicUploadChange(opt: { fileList: any[]; file: any }) {
  fileList.value = opt.fileList;
  if (opt.file?.status === 'done' && opt.file.response) {
    const data = opt.file.response;
    if (data.code === 0 || data.code === '0' || data.success) {
      try {
        await fetchUploadAttachment({
          instId: instanceId.value,
          stepId: curClickStepId.value || stepId.value,
          fileUrl: data.data?.url || data.data?.relativeUrl,
          fileName: opt.file.name
        });
        message.success('附件上传成功');
        // 20260731-追加：记录上传附件日志
        await recordOperationLog('UPLOAD_ATT', `上传附件：${opt.file.name}`, {
          fileName: opt.file.name,
          fileUrl: data.data?.url || data.data?.relativeUrl
        });
        await loadAttachments();
      } catch (e: any) {
        message.error(e?.message || '附件保存失败');
      }
    } else {
      message.error(data.msg || '附件上传失败');
    }
  }
}

/**
 * 20260729-修复：区分公共附件 vs 意见附件。
 * - public：上传后只需入库公共附件表，不写入 opiattaches。
 * - opinion：上传后写入 opiattaches 等待提交意见时落库。
 * 之前 source 缺失，公共附件上传会被误累加到 opiattaches（UI 错乱：上传"添加附件"的文件出现在"意见反馈"区）。
 */
async function onOpinionUploadChange(opt: { fileList: any[]; file: any; source?: 'public' | 'opinion' }) {
  const source = opt.source || 'opinion';

  // 20260729-修复：handleUpload 已把响应 URL 直接挂到 file.url / file.response（custom-request 模式下
  // NUpload 不会自动注入 xhr.responseText 到 file.response）。这里两种来源都兼容：先看 f.url，
  // 再看 f.response.data.url/relativeUrl/relativePath。
  const resolveUrl = (f: any): string =>
    f?.url || f?.response?.data?.url || f?.response?.data?.relativeUrl || f?.response?.data?.relativePath || '';

  if (source === 'public') {
    // 20260801-防御：已办/已结束步骤不允许上传公共附件。
    if (!canEditStepData()) {
      message.warning('当前步骤不可上传公共附件');
      return;
    }
    // 公共附件：每上传成功一个文件立即入库公共附件表，UI 通过 attachmentList 重新加载展示
    const finishedFiles = (opt.fileList || []).filter((f: any) => f?.status === 'finished' && resolveUrl(f));
    for (const f of finishedFiles) {
      try {
        const url = resolveUrl(f);
        const fileName = f.name;
        const fileSize = f.file?.size;
        await fetchUploadAttachment({
          instId: instanceId.value,
          stepId: curClickStepId.value || stepId.value || undefined,
          fileName,
          fileUrl: url,
          fileSize
        } as any);
      } catch (e) {
        console.warn('[Detail] 公共附件入库失败:', e);
        message.error(`公共附件 "${f.name}" 关联到实例失败`);
      }
    }
    // 入库后立即重新拉取公共附件列表（而不是叠加到 opiattaches）
    await loadAttachments();
    return;
  }

  // source === 'opinion'：更新 opiattaches 等待提交意见时落库
  opiattaches.value = (opt.fileList || [])
    .filter((f: any) => f?.status === 'finished' && resolveUrl(f))
    .map((f: any) => ({
      id: f.uid || f.id || f.name,
      name: f.name,
      status: f.status,
      url: resolveUrl(f)
    }));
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
async function downloadAttachment(att: FlowAttachmentItem) {
  if (!att) {
    message.warning('附件为空');
    return;
  }
  // 没有 fileId 时直接走 fileurl 兜底
  if (!att.fileId) {
    if (att.fileurl) {
      window.open(`${formhost}${att.fileurl}`, '_blank');
    } else {
      message.warning('附件无 ID 也无 URL，无法下载');
    }
    return;
  }
  let url = '';
  try {
    const res = await fetchAttachmentDownloadUrl(att.fileId);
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
    // 改走 safeOpenUrl 协议白名单，拼址规则不变
    const finalUrl =
      url.startsWith('http') || url.startsWith('//') ? url : `${formhost}${url.startsWith('/') ? '' : '/'}${url}`;
    if (!safeOpenUrl(finalUrl, '_blank')) {
      message.error('下载链接包含不安全协议，已拦截');
    }
    return;
  }
  // 降级用 fileurl 直连（兜底）
  if (att.fileurl) {
    message.info('已切换到文件直连下载');
    window.open(`${formhost}${att.fileurl}`, '_blank');
  } else {
    message.warning('无法获取下载链接');
  }
  // 20260731-新增：记录下载附件日志
  recordOperationLog('DOWNLOAD_ATT', `下载附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[downloadAttachment] 记录下载日志失败:', e));
}
function readAtt(att: FlowAttachmentItem) {
  if (!att || !att.fileurl) {
    message.warning('附件无预览链接');
    return;
  }
  openFilePreview({
    fileName: att.filename || att.fileName || '文件',
    fileHref: att.fileurl ? `${formhost}${att.fileurl}` : '',
    fileId: att.fileId || null,
    fileSize: (att as any).fileSize ?? (att as any).filesize ?? null
  });
  // 20260731-新增：记录查看附件日志
  recordOperationLog('VIEW_ATT', `预览附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[readAtt] 记录预览日志失败:', e));
}
function editAtt(att: FlowAttachmentItem) {
  if (!att || !att.fileurl) {
    message.warning('附件无预览链接');
    return;
  }
  openFilePreview({
    fileName: att.filename || att.fileName || '文件',
    fileHref: att.fileurl ? `${formhost}${att.fileurl}` : '',
    fileId: att.fileId || null,
    fileSize: (att as any).fileSize ?? (att as any).filesize ?? null
  });
  // 20260731-新增：记录编辑附件日志
  recordOperationLog('EDIT_ATT', `编辑附件：${att.filename}`, {
    attId: att.id,
    fileName: att.filename
  }).catch(e => console.warn('[editAtt] 记录编辑日志失败:', e));
}

// ============================================================
// 删除相关数据（对齐 tr removeRelevant line 3685-3687）
// 20260720-修复：删除后立即持久化，避免下次加载时数据"复活"。
// ============================================================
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

// ============================================================
// 20260801-新增：判断当前能否在【公共附件/相关数据/意见】等模块"新建/编辑"。
// 规则与 FormBody.canEditStepData 一致（额外保留与后端/backUp 的差异）：
//   - 流程已结束（status 3/9/99）→ 禁止
//   - 流程挂起（holdUpStatus === 1）→ 禁止
//   - readOnly=true → 禁止
//   - 当前步骤非 current（不是待办）→ 禁止（公共附件/相关数据无后补概念）
// 与"提交意见"不同：意见允许"已办 + allowBackupOpinion"时仍可编辑，所以单独判断。
// 返回 true 表示可以编辑/新建；false 表示已锁定，调用方应直接 return。
// ============================================================
function canEditStepData(): boolean {
  const p: any = profile.value;
  const isEnded = p && (p.status === 3 || p.status === 9 || p.status === 99);
  if (isEnded) return false;
  if (readOnly.value || holdUpStatus.value === 1) return false;
  const stepStatus = (currentStep.value as any)?.status as string | undefined;
  // 20260802-修复：后端 buildStepsForFrontend() 返回的 status 是 'process'/'finish'/'wait'，
  //   而不是 'current'。之前写的是 'current' 导致 canEditStepData() 永远返回 false，
  //   待办人无法编辑公共附件/相关数据/意见反馈（即使当前步骤 status='process'）。
  return stepStatus === 'process';
}

// ============================================================
// 打开数据选择器（对齐 tr getDataList(2) line 3365-3372）
// 20260801-防御：已办/已结束步骤不能打开数据选择器添加相关数据。
// ============================================================
function getDataList(_type: number) {
  if (dealFlag.value || readOnly.value) return;
  if (!canEditStepData()) {
    message.warning('当前步骤不可编辑相关数据');
    return;
  }
  showDataSelector.value = true;
}

// ============================================================
// 提交按钮（提交意见，调用 submitopi）
// 20260721-健壮性：提交中再次点击直接 return，避免重复提交插入多条意见。
// ============================================================
const submitOpinionLoading = ref(false);
async function submitOpinion() {
  if (submitOpinionLoading.value) return;
  await submitopi();
}

// ============================================================
// 上传返回头
// ============================================================
function getApprovalResult(): (string | number)[] {
  return approvalResultVals.value;
}

// ============================================================
// 初始化（对齐 tr mounted line 1949-2003 + created setTimer）
// ============================================================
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

  // 20260731-新增：记录页面访问日志
  recordOperationLog('VIEW_PAGE', '访问流程详情页').catch(e => {
    console.warn('[Detail] 记录页面访问日志失败:', e);
  });

  // 20260803-核心修改：只需一次 loadProfile 调用。
  // 后端在 activeStepId 为空时会自动用 po.getCurrentStepId() 取配置，
  // 同时返回完整 steps 列表；前端根据 steps 中 status='process' 的步骤
  // 一次性设置 activeStepIdx / manualActiveStepId / curClickStepId。
  loadProfile().catch(e => {
    console.error('[Detail] onMounted loadProfile 异常:', e);
  });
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

// ============================================================
// 销毁清理（对齐 tr beforeDestroy line 2004-2006）
// ============================================================
onBeforeUnmount(() => {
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
  console.log(
    '[Detail] onActivated：已清空 manualActiveStepId/curClickStepId，重新加载时根据步骤状态自动确定 activeStepIdx'
  );
  // 20260803-简化：组件重新激活时只需一次 loadProfile，后端按 currentStepId 自动选配置
  if (instanceId.value) {
    loadProfile();
  }
});

// onDeactivated 暂时不做处理（保持当前会话内的手动选择状态），
// 仅在组件重新激活时强制重置。

// ============================================================
// 返回 / 关闭
// ============================================================
function handleBack() {
  router.back();
}

// ============================================================
// 受控配置：tr 中意见编辑受 getSet() 控制，新前端简化为 holdUpStatus===1 隐藏
// ============================================================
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

// ============================================================
// 步骤布局判断
// ============================================================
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
  activeStepIdx.value = idx;
  const defId = step.stepDefinitionId || step.id;
  curClickStepId.value = defId;
  // 20260728-新增：用户点击步骤时，记录 manualActiveStepId，让 loadProfile 按这个 step 取 stepSetting
  manualActiveStepId.value = defId;
  opinionTxt.value = '';
  approvalResultVals.value = [];
  opiattaches.value = [];
  splicingList.value = [];
  // 20260728-新增：重新拉取 profile，使 formConfig/funList/各 flag 切换为被点击 step 的配置
  // 走纯前端内存变量（不写 URL query、不持久化），刷新页面后无 activeStepId 会回到默认 curStepId
  Promise.all([loadProfile(), loadOpinions(), loadAttachments(), loadRelatedData()]);
  void loadSplicing();
}

// 折叠下拉的菜单项
// 20260731-修复：流程已结束时折叠 dropdown 仍可能显示"操作类"按钮（如临时加签/抄送/挂起/委托/结束流程等），
//   必须按 cmpvisi 过滤：流程相关按钮在流程已结束时直接不显示。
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
  foldedButtons.value
    .filter(b => (OPERATION_KEYS.includes(b.key) ? isOperationAllowed(b.key) : true))
    .map(b => ({
      key: b.key,
      label: b.label,
      disabled: false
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

    ★ 20260716-诊断：用 v-if="!instanceId" 兜底，
    当路由参数没传过来时直接给出错误提示，避免空白。

    ★ 20260716-调试面板：固定显示在右上角，
    收集路由参数 / 加载状态 / profile 信息，方便定位"空白"问题。
  -->
  <NSpin :show="profileLoading || dataLoading">
    <!-- 路由参数异常兜底 -->
    <NAlert v-if="!instanceId" type="error" title="流程实例 ID 缺失" :show-icon="true" style="margin: 16px">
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
      <!-- ============== 顶部最近保存提示（对齐 tr line 38-40） ============== -->
      <div v-if="time" class="wf-recent-save">
        <NAlert type="success" :show-icon="true" :title="`最近保存：${time}`" />
      </div>

      <!--
        ============== 顶部信息条 topbar ==============
        对齐 tr line 41-232 的 topbar / btns 区
        含：标题、流水号、开始时间、发起人（hover 卡片）、部门、紧急程度、挂起图标、13 个按钮 + 折叠 dropdown + moreForms
      -->
      <NCard
        v-if="profile"
        :bordered="false"
        class="wf-detail-topbar"
        :content-style="{ padding: '16px 20px' }"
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
            <!-- 业务标题 -->
            <span class="wf-ptitle">{{ displayTitle }}</span>

            <!-- 流水号 + 开始时间 + 发起人 + 部门 + 紧急程度 + 挂起图标 -->
            <div class="wf-info-row" style="color: #798293">
              <span class="wf-fldlbl" style="padding: 0">流水号:</span>
              <span>{{ (profile as any).sn || (profile as any).businessKey || '-' }}</span>

              <span class="wf-fldlbl">开始时间:</span>
              <span>{{ (profile as any).startime || (profile as any).startTime || '-' }}</span>

              <span class="wf-fldlbl">发起人:</span>
              <NPopover trigger="hover" placement="bottom">
                <template #trigger>
                  <span style="cursor: pointer; color: #0376f6">
                    <img
                      v-if="(profile as any).userPhoto || profile.starterAvatar"
                      :src="avatarSrc((profile as any).userPhoto || profile.starterAvatar)"
                      class="wf-avatar-xs"
                      alt=""
                      @error="onAvatarError"
                    />
                    <img v-else :src="FALLBACK_AVATAR" class="wf-avatar-xs" alt="" @error="onAvatarError" />
                    {{ (profile as any).userName || profile.starterName || (profile as any).starter || '-' }}
                  </span>
                </template>
                <div>
                  用户名: {{ (profile as any).userName || profile.starterName || (profile as any).starter || '-' }}
                </div>
              </NPopover>

              <span class="wf-fldlbl">部门:</span>
              <span>{{ (profile as any).department || profile.deptName || '-' }}</span>

              <span class="wf-fldlbl">紧急程度:</span>
              <NSelect
                v-model:value="flowInstUrgency"
                size="small"
                :options="urgencyOptions"
                class="wf-urgency-select"
                style="width: 120px"
                @update:value="changeUrgency"
              />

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
            <!-- 调试面板：显示 funList 数据 -->
            <NTag v-if="funList.length === 0" type="warning" size="small">⚠️ funList 为空（后端未返回按钮配置）</NTag>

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
            <NButton
              v-if="setButton('saveDraft') && !btnObj['saveDraft'].foldFlag && cmpvisi.savedraft"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('saveDraft')"
            >
              {{ btnObj['saveDraft']?.label || '暂存' }}
            </NButton>

            <!-- 提交 -->
            <NButton
              v-if="setButton('submit') && !btnObj['submit'].foldFlag && cmpvisi.submit"
              type="primary"
              size="small"
              @click="dispatchButton('submit')"
            >
              {{ btnObj['submit']?.label || '提交' }}
            </NButton>

            <!-- 临时加签 -->
            <NButton
              v-if="setButton('addTempSignUser') && !btnObj['addTempSignUser'].foldFlag && !cmpvisi.addtmphdl"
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
              v-if="setButton('sendBack') && !btnObj['sendBack'].foldFlag && cmpvisi.refund"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('sendBack')"
            >
              {{ btnObj['sendBack']?.label || '退回' }}
            </NButton>

            <!-- 抄送 -->
            <NButton
              v-if="setButton('copyTo') && !btnObj['copyTo'].foldFlag && cmpvisi.cc"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('copyTo')"
            >
              {{ btnObj['copyTo']?.label || '抄送' }}
            </NButton>

            <!-- 挂起 / 取消挂起 -->
            <NButton
              v-if="showHoldUpFlag && setButton('holdUp') && !btnObj['holdUp'].foldFlag && cmpvisi.hungup"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('holdUp')"
            >
              <template v-if="holdUpStatus === 1">取消挂起</template>
              <template v-else>{{ btnObj['holdUp']?.label || '挂起' }}</template>
            </NButton>

            <!-- 自由调转 -->
            <NButton
              v-if="setButton('freeSubmit') && !btnObj['freeSubmit'].foldFlag && cmpvisi.submit"
              ghost
              type="primary"
              size="small"
              @click="dispatchButton('freeSubmit')"
            >
              {{ btnObj['freeSubmit']?.label || '自由调转' }}
            </NButton>

            <!-- 结束 -->
            <NButton
              v-if="setButton('instEnd') && !btnObj['instEnd'].foldFlag && cmpvisi.complete"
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
              v-if="setButton('entrust') && !btnObj['entrust'].foldFlag && cmpvisi.complete"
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

      <!-- ============== 步骤条 left/right 模式（对齐 tr line 4-36 / 761-792） ============== -->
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
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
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
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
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
              @update:opinionTxt="(v: string) => (opinionTxt = v)"
              @update:approvalResult="(v: any) => setApprovalResult(v)"
              @att-download="downloadAttachment"
              @att-remove="removeatt"
              @att-read="readAtt"
              @att-edit="editAtt"
              @upload-change="onOpinionUploadChange"
              @upload-submit="submitOpinion"
              @add-relevant-data="getDataList(2)"
              @remove-relevant-data="removeRelevant"
              @diag-load="onDiagLoad"
            />
          </slot>
        </div>
      </div>

      <!-- ============== 步骤条 up/down 模式 ============== -->
      <div v-else-if="isTopOrBottom && showStepFlag" class="wf-steps-stack">
        <!-- 调试用：临时切换步骤条样式（始终显示，不受底部渲染状态影响） -->
        <div style="display: flex; align-items: center; gap: 8px; padding: 4px 20px 0; font-size: 12px; color: #999">
          <span>调试-强制样式：</span>
          <NSelect
            :value="debugForceStepStyle.value"
            :options="[
              { label: '跟随后端', value: 0 },
              { label: '样式一（默认NSteps）', value: 1 },
              { label: '样式二（progress-dot时间轴）', value: 2 },
              { label: '样式三（NSteps默认）', value: 3 },
              { label: '样式四（NSteps原生）', value: 4 }
            ]"
            placeholder="跟随后端"
            size="small"
            style="width: 180px"
            @update:value="onDebugStepStyleChange"
          />
          <span>
            当前生效样式: {{ debugForceStepStyle.value === 0 ? '0(跟随后端)' : debugForceStepStyle.value }} |
            pcStepShowStyle: {{ pcStepShowStyle }}
          </span>
        </div>

        <!-- ============== 顶部步骤条 ============== -->
        <div v-if="pcStepShowPosition === 'up' || pcStepShowPosition === 'top'" class="wf-steps-bar">
          <NCard
            :bordered="false"
            class="wf-steps-card"
            :style="{
              borderRadius: headRadius,
              width: flowWidthStyle,
              margin: flowWidthStyle === '100%' ? '0' : '0 auto'
            }"
            :content-style="{ padding: '12px 20px' }"
          >
            <!-- ============== 样式一：NSteps 原生横向步骤条（圆形节点+连线+步骤名） ============== -->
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

            <!-- ============== 样式二：NSteps progress-dot 横向时间轴（带节点指示器） ============== -->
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

            <!-- ============== 样式三：NSteps default 横向标签列表 ============== -->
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

            <!-- ============== 样式四：NSteps 原生样式（Naive UI 默认样式） ============== -->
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
              @update:opinionTxt="(v: string) => (opinionTxt = v)"
              @update:approvalResult="(v: any) => setApprovalResult(v)"
              @att-download="downloadAttachment"
              @att-remove="removeatt"
              @att-read="readAtt"
              @att-edit="editAtt"
              @upload-change="onOpinionUploadChange"
              @upload-submit="submitOpinion"
              @add-relevant-data="getDataList(2)"
              @remove-relevant-data="removeRelevant"
              @diag-load="onDiagLoad"
            />
          </slot>
        </div>

        <!-- ============== 底部步骤条（调试模式下 debugForceStepStyle 有值时也强制渲染） ============== -->
        <div
          v-if="pcStepShowPosition === 'down' || pcStepShowPosition === 'bottom' || debugForceStepStyle.value > 0"
          class="wf-steps-bar"
        >
          <NCard
            :bordered="false"
            class="wf-steps-card"
            :style="{
              borderRadius: headRadius,
              width: flowWidthStyle,
              margin: flowWidthStyle === '100%' ? '0' : '0 auto'
            }"
            :content-style="{ padding: '12px 20px' }"
          >
            <!-- ============== 样式一：NSteps 原生横向步骤条（圆形节点+连线+步骤名） ============== -->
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

      <!-- ============== 无步骤条模式 ============== -->
      <div v-else class="wf-content-full">
        <slot name="content">
          <FormBody
            :profile="profile"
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
            @update:opinionTxt="(v: string) => (opinionTxt = v)"
            @update:approvalResult="(v: any) => setApprovalResult(v)"
            @att-download="downloadAttachment"
            @att-remove="removeatt"
            @att-read="readAtt"
            @att-edit="editAtt"
            @upload-change="onOpinionUploadChange"
            @upload-submit="submitOpinion"
            @add-relevant-data="getDataList(2)"
            @remove-relevant-data="removeRelevant"
            @diag-load="onDiagLoad"
          />
        </slot>
      </div>
    </div>

    <!--
      ============== 子组件 Modal / Drawer ==============
      对齐 tr 中 8 个 ref + 子组件调用方式
    -->
    <!-- 流程图（对齐 tr line 1702 procImage.showImage('inst', instId, name, stepId)） -->
    <ProcessImage
      v-if="showProcessImage"
      :id="instanceId"
      v-model:visible="showProcessImage"
      type="inst"
      :step-id="stepId"
      :name="displayTitle"
    />

    <!-- 日志（对齐 tr line 1703 procInstOperateLog.showLog(instId, name, stepId)） -->
    <ProcessInstOperateLog
      v-if="showLogDrawer"
      v-model:visible="showLogDrawer"
      :inst-id="instanceId"
      :step-id="stepId"
      :name="displayTitle"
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
      20260801-调试面板：右下角浮窗，显示暂存/加载的请求体与后端响应。
      点 ▲/▼ 展开/折叠。展开时显示 5 个区块：暂存请求、暂存响应、加载请求、加载响应、加载过程。
      仅显示调试字段，不暴露表单内容（fieldCount/fields 元数据）。

      20261014-chenweihua：内联样式统一提到 <style scoped> 的 .wf-diag-* 类里 ——
      本块原有 12 处 style 属性，加上「加载过程」会到 15 处，既踩 vue/no-static-inline-styles，
      又让这 60 行模板的可读性塌掉（改动前是存量告警，不该继续加）。
    -->
    <div class="wf-diag-panel">
      <NButton
        size="tiny"
        class="wf-diag-toggle"
        :type="diagPanelOpen ? 'primary' : 'default'"
        @click="diagPanelOpen = !diagPanelOpen"
      >
        {{ diagPanelOpen ? '▼' : '▲' }} 调试面板（暂存/加载请求与响应 / 加载过程）
      </NButton>
      <div v-if="diagPanelOpen" class="wf-diag-body">
        <div class="wf-diag-block">
          <div class="wf-diag-title wf-diag-title--req">📤 暂存请求（POST /workflow/formdata/save）</div>
          <pre class="wf-diag-pre">{{ JSON.stringify(diagSaveReq, null, 2) || '(尚未触发暂存)' }}</pre>
        </div>
        <div class="wf-diag-block">
          <div class="wf-diag-title wf-diag-title--res">📥 暂存响应（后端返回）</div>
          <pre class="wf-diag-pre">{{ JSON.stringify(diagSaveRes, null, 2) || '(尚未触发暂存)' }}</pre>
        </div>
        <div class="wf-diag-block">
          <div class="wf-diag-title wf-diag-title--req">📤 加载请求（GET /workflow/formdata/load）</div>
          <pre class="wf-diag-pre">{{ JSON.stringify(diagLoadReq, null, 2) || '(尚未触发加载)' }}</pre>
        </div>
        <div class="wf-diag-block">
          <div class="wf-diag-title wf-diag-title--res">📥 加载响应（后端返回）</div>
          <pre class="wf-diag-pre">{{ JSON.stringify(diagLoadRes, null, 2) || '(尚未触发加载)' }}</pre>
        </div>
        <div>
          <div class="wf-diag-title wf-diag-title--trace">📊 加载过程（本次 loadBizFormData 的时序与判定依据）</div>
          <pre class="wf-diag-pre">{{ JSON.stringify(diagLoadTrace, null, 2) || '(尚未触发加载)' }}</pre>
        </div>
      </div>
    </div>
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

/*
  20261014-chenweihua：调试面板样式（原为 12 处内联 style）。
  配色刻意保留原深色主题（#1e1e1e 底 + 各语义色标题），与浏览器 DevTools 观感一致，
  纯调试用途、不参与产品视觉规范。
*/
.wf-diag-panel {
  position: fixed;
  right: 12px;
  bottom: 12px;
  z-index: 9999;
  width: 460px;
  max-width: 90vw;
}

.wf-diag-toggle {
  width: 100%;
  margin-bottom: 4px;
}

.wf-diag-body {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 8px;
  border-radius: 4px;
  max-height: 60vh;
  overflow-y: auto;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
}

.wf-diag-block {
  margin-bottom: 6px;
}

.wf-diag-title {
  font-weight: bold;
  margin-bottom: 2px;
}

/* 请求标题（蓝）/ 响应标题（青绿）/ 轨迹标题（黄），沿用原内联色值 */
.wf-diag-title--req {
  color: #569cd6;
}

.wf-diag-title--res {
  color: #4ec9b0;
}

.wf-diag-title--trace {
  color: #dcdcaa;
}

.wf-diag-pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.wf-recent-save {
  margin-bottom: 8px;
}

.wf-detail-topbar {
  position: relative;
}

.wf-topbar-row {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.wf-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.wf-ptitle {
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
  display: block;
}

.wf-info-row {
  font-size: 13px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0;
  min-width: 0;
  white-space: nowrap;
}

.wf-fldlbl {
  color: #9ca3af;
  padding: 0 4px;
  flex-shrink: 0;
}

.wf-fldlbl:not(:first-child) {
  margin-left: 8px;
}

.wf-fldval {
  color: #374151;
  font-weight: 500;
  white-space: nowrap;
}

.wf-btns {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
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
  color: #6b7280;
  font-size: 13px;
}

.wf-head-field-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

// ============== 操作按钮区（对齐 tr line 77 btns class） ==============
.wf-btns {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: nowrap;
  flex-shrink: 0;
  flex-basis: auto;
}

// ============== 步骤条 left/right 模式 ==============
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
  background: #f9fafb;
}

.wf-step-active {
  background: #eff6ff !important;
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
  color: #1f2937;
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
  color: #6b7280;
  margin-top: 2px;
}

.wf-step-time {
  font-size: 12px;
  color: #9ca3af;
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

// ============== 步骤条 style=3 左侧 Tab ==============
.wf-steps-tab-left {
  display: flex;
}

.wf-step-tab-content {
  display: flex;
  align-items: center;
  padding: 6px 0;
}

// ============== 步骤条 up/down 模式 ==============
.wf-steps-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.wf-steps-bar {
  width: 100%;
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
  background: #f9fafb;
}

.wf-step-h-active {
  background: #eff6ff;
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
  color: #1f2937;
  text-align: center;
}

.wf-step-h-meta {
  font-size: 12px;
  color: #6b7280;
  text-align: center;
}

.wf-step-h-time {
  font-size: 12px;
  color: #9ca3af;
  text-align: center;
}

// ============== 样式二/三/四：统一使用 NSteps 原生组件 ==============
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

// ============== 内容区 ==============
.wf-content-main {
  flex: 1;
  min-width: 0;
}

.wf-content-full {
  width: 100%;
}
</style>
