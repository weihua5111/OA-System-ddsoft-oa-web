<script setup lang="ts">
/**
 * 步骤选择器（StepSelector）- 提交流程中选择下一步骤和办理人。
 *
 * 100% 对齐旧前端（trunk）stpselector 组件，与 detail.vue submitstp 流程联动。
 *
 * === 业务流程（与 trunk 一致）===
 * 1. 用户点击"提交"按钮 → detail.vue submitstp()
 * 2. submitstp 调用 fetchNextSteps(taskId) 获取下一步骤列表
 * 3. 如果需要用户选择步骤 → 调用 stepSelectorRef.value.show() 打开本组件
 * 4. 用户选择步骤+人员，点击"确认提交" → 触发 @ok 事件
 * 5. detail.vue onStepSelectorOk() 收到回调，完成最终提交
 *
 * === 本组件职责（6 步引导）===
 * 第一步：选择下一步骤（Radio，单选；从 fetchNextSteps 返回的 nextStepList 中选）
 * 第二步：选择主办人（单选 checkbox，可选可不选，默认不选中，用户手动点选 1 人）
 * 第三步：选择经办人（多选 checkbox；当前主办人自动勾选且不可取消/移除）
 * 第四步：选择抄送人（多选 checkbox，默认显示，由步骤配置的 showCopyUser 控制）
 * 第五步：填写通知消息（自动生成模板，用户可编辑）
 * 第六步：填写审批意见 + 上传附件（可选）
 *
 * === 主办人自动经办机制（20261121-chenweihua：注释对齐现行实现）===
 * - 主办人选中时，自动把此人加入经办人列表第一位（handleSponsorToggle → syncSponsorToParticipants，
 *   watch(selectedSponsor) 兜底所有赋值路径）
 * - 当前主办人对应的经办人 checkbox 置 disabled、× 移除按钮隐藏，
 *   removeParticipant / handleParticipantChange 双重拦截，不允许人为取消或删除
 * - 主办人取消/变更瞬间，原主办人的经办人条目自动解除锁定（保留在经办人里，可人为取消）
 * - 抄送人与主办人/经办人允许重叠（业务上允许知会同一人）
 * - 最终提交时经办人列表去重（Set），主办人必然包含在 participants 中
 *
 * === 步骤切换逻辑（stepChg 对齐）===
 * watch(selectedStepId) 监听步骤切换：
 * - 从 fullStepData 中找到选中步骤的配置（sponsorsOffice/participantsOffice/copyUserOffice）
 * - 更新 stepConfig 对应的人员数据，实现动态切换
 * - 清空已选的主办人/经办人/抄送人（主办人默认不选中，由用户手动点选）
 *
 * === 后端 API ===
 * - GET /workflow/task/{taskId}/next-steps → 获取下一步骤列表（含人员配置）
 * - POST /workflow/task/complete → 完成任务（由 detail.vue 调用）
 *
 * === 使用方式（20260722 更新）===
 * ```vue
 * <StepSelector ref="stepSelectorRef" @ok="onStepSelectorOk" @cancel="showStepSelector = false" />
 *
 * // 在提交逻辑中：
 * stepSelectorRef.value?.show(instId, taskId, stepId, workName);
 *
 * // 处理确认回调：
 * async function onStepSelectorOk(payload: StepConfirmData) { ... }
 * ```
 *
 * === 事件说明 ===
 * - @ok: 用户点击"确认提交"后触发，回调参数 StepConfirmData
 * - @cancel: 用户点击"取消"后触发
 * - @update:visible: 双向绑定弹窗显隐
 *
 * @see trunk/src/views/flow/StepSelector.vue
 */
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDivider,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSpace,
  NSpin,
  NText,
  NTooltip,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchAllSubmitSteps,
  fetchFlowDiagnose,
  fetchNextSteps,
  fetchPreviousSourceStep,
  fetchRejectableSteps
} from '@/service/api/workflow';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'StepSelector' });

// ==================== Props & Emits ====================

interface Props {
  visible?: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  /**
   * 确认事件。
   * 对齐 tr 的 stpselector.ok 回调语义：用户选择步骤和人员后点击确认触发。
   * detail.vue 侧统一监听 @ok 事件。
   */
  (e: 'ok', data: StepConfirmData): void;
  (e: 'cancel'): void;
  /**
   * 20260802-新增：用户点击"添加"按钮请求父组件打开选人弹窗。
   * kind: sponsor | participant | copy
   */
  (e: 'add-user', kind: 'sponsor' | 'participant' | 'copy'): void;
}

interface StepConfirmData {
  /** 流程实例ID */
  instId: string;
  /** 任务ID */
  taskId: string;
  /** 步骤ID */
  stepId: string;
  /** 下一步骤ID */
  nextStepId: string;
  /** 主办人用户ID */
  sponsor: string;
  /** 经办人用户ID列表（逗号分隔） */
  participants: string;
  /** 抄送人用户ID列表（逗号分隔） */
  ccUserIds: string;
  /**
   * 20261121-chenweihua：用户是否显式增删改过抄送人。
   * 抄送候选默认不勾选（未触碰=按步骤预设抄送），只有用户动过抄送选择，
   * 最终勾选结果（含清空=不抄送）才作为最终抄送人回传后端（需求 1.3）。
   */
  ccUserIdsTouched?: boolean;
  /** 消息通知内容 */
  message: string;
  /** 审批意见 */
  opinion: string;
  /** 附件列表 */
  attachments?: UploadFileInfo[];
  /** 是否流程结束 */
  isFlowEnd?: boolean;
  /**
   * 20260731-新增：动作类型
   *   - next    选择下一步骤（默认）
   *   - reject  退回（再细看 rejectMode）
   *   - free    自由提交
   */
  actionType?: 'next' | 'reject' | 'free';
  /** 20260731-新增：动作类型=reject 时的二级模式 */
  rejectMode?: 'source' | 'target';
  /** 20260731-新增：审批不弹窗（免选步骤） */
  noDialog?: boolean;
  /** 20260731-新增：自动下一步（步骤跳过） */
  autoNextStep?: boolean;
  /** 20260731-新增：找不到经办人处理策略 */
  noParticipantStrategy?: string;
}

// ==================== 常量 ====================

const UPLOAD_URL = '/api/flow/sys/file/webupload/upload';

// ==================== 状态 ====================

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 流程基本信息 */
const flowInfo = reactive({
  instId: '',
  taskId: '',
  stepId: '',
  workName: ''
});

/** 下一步骤配置 */
const stepConfig = reactive<{
  /** 下一步骤列表 */
  nextStepList: StepItem[];
  /** 主办人数据 */
  sponsorsOffice: OfficeGroup[];
  /** 经办人数据 */
  participantsOffice: OfficeGroup[];
  /** 抄送人数据 */
  copyUserOffice: OfficeGroup[];
  /** 是否显示主办人选择 */
  showSponsor: boolean;
  /** 是否显示经办人选择 */
  showParticipant: boolean;
  /** 是否显示抄送人选择 */
  showCopyUser: boolean;
  /** 是否允许自选办理人（增删人员） */
  allowSelectUser: boolean;
  /** 审批不弹窗（免选步骤） */
  noDialog: boolean;
  /** 自动下一步（步骤跳过） */
  autoNextStep: boolean;
  /** 找不到经办人处理策略: skip-跳过, alert-提示, error-报错 */
  noParticipantStrategy: string;
}>({
  nextStepList: [],
  sponsorsOffice: [],
  participantsOffice: [],
  copyUserOffice: [],
  showSponsor: true,
  showParticipant: true,
  // 20260802-说明：抄送人 section 默认一直显示（与主办人/经办人保持一致），
  // 由后端 stepData.showCopyUser 字段控制，false 才隐藏，undefined/true 都显示。
  showCopyUser: true,
  allowSelectUser: true,
  noDialog: false,
  autoNextStep: false,
  noParticipantStrategy: 'alert'
});

/** 已选中的下一步骤 */
const selectedStepId = ref<string>('');

/** 已选中的主办人 */
const selectedSponsor = ref<string>('');

/** 已选中的经办人 */
const selectedParticipants = ref<string[]>([]);

/** 已选中的抄送人 */
const selectedCopyUsers = ref<string[]>([]);
// 20261121-chenweihua：抄送选择是否被用户显式修改过（勾选/取消/删除候选/追加）。
// 用于区分"未触碰（按预设抄送）"与"显式清空（不抄送）"——两者勾选结果都是空数组。
const copyUserTouched = ref(false);

/** 审批意见 */
const opinionText = ref('');

/** 消息通知内容 - 20260731-调整：默认空字符串，由父级通过 show(workName) 注入 */
const noticeMessage = ref('');

/** 20260731-新增：步骤列表加载错误信息（显示在选择下一步骤区域顶部） */
const loadError = ref('');

/** 20260803-新增：自由提交步骤加载错误信息（与 loadError 拆开，避免污染 next 区域提示） */
const freeLoadError = ref('');

/** 附件列表 */
const fileList = ref<UploadFileInfo[]>([]);

/**
 * next-steps 是否已完成首次加载（成功或失败都算）。
 * 20261111-chenweihua：用于空状态提示，避免弹窗刚打开、列表还是初始空数组时
 * 先渲染一帧"没有可选的下一步骤"，数据回来后再被真实列表替换（用户看到的闪一下）。
 */
const nextStepsLoaded = ref(false);
/**
 * 20261111-chenweihua：自由提交步骤是否已加载完成。
 * 与 nextStepsLoaded 同理——数据回来之前不显示"没有可选的步骤"告警，
 * 否则会出现"先闪一下空状态、随后又正常显示步骤"的过渡，体验很差。
 */
const freeStepsLoaded = ref(false);

/** 20260731-新增：标记 show() 是否已完成初始化，防止 watch 在 taskId 就绪前误触发 */
const initialized = ref(false);

/** 是否为流程结束（无需选人） */
const isFlowEnd = ref(false);

/** 流程结束的判断：只有一个 step 且 ID 为 'end' */
const isSingleEndStep = computed(
  () => stepConfig.nextStepList.length === 1 && stepConfig.nextStepList[0].value === 'end'
);

/**
 * 20260731-新增：当前选中的步骤名称（用于"退回/自由提交"提示文案）。
 * <p>
 * 优先级：
 *   - nextStepList（"选择下一步骤"列表）中查找
 *   - previousStep（"退回上一步"唯一项）
 *   - rejectSteps（"退回指定步"列表）中查找
 *   - allSteps（"自由提交"列表）中查找
 *   - 默认显示 stepId 本身
 */
const selectedStepLabel = computed(() => {
  const sid = selectedStepId.value;
  if (!sid) return '（未选择）';
  const found =
    stepConfig.nextStepList.find(s => s.value === sid) ||
    (previousStep.value && previousStep.value.stepId === sid ? previousStep.value : null) ||
    rejectSteps.value.find(s => s.stepId === sid) ||
    allSteps.value.find(s => s.stepId === sid);
  if (found) {
    // 优先 stepName，回退到 value / label，最后才是 stepId。
    // 这样即使后端漏给 stepName（只有 Activity_1tjbncb），仍能给出合理的回退。
    const label = (found as any).stepName || (found as any).label || (found as any).value;
    if (label && !label.startsWith('Activity_')) {
      return label;
    }
    // 如果走到这里，说明 stepName 就是 Activity_xxx（后端没解析出中文名）。
    // 此时不能原样回退（那就是用户看到的 bug），而是给一个明确的回退提示。
    return '未知步骤';
  }
  // 找不到时也避免直接显示 Activity_xxx，给"未知步骤"提示。
  return sid && sid.startsWith('Activity_') ? '未知步骤' : sid;
});

/**
 * 20260731-新增：第一步的"动作类型"单选框值。
 * - next：选择下一步骤（默认）
 * - reject：退回（再分 rejectMode）
 * - free：自由提交
 */
type ActionMode = 'next' | 'reject' | 'free';
const actionMode = ref<ActionMode>('next');

/**
 * 20261111-chenweihua：是否由「自由调转」入口打开。
 *
 * 自由调转只允许自由提交，所以打开时强制 actionMode='free'，
 * 并把「选择动作类型」那一行（下一步/退回/自由提交）整行隐藏，不给用户切换。
 * 由「提交」入口打开时该值为 false，弹窗与原来完全一致。
 */
const freeMode = ref(false);

/**
 * 20260731-新增：actionMode === 'reject' 时的二级单选。
 * - source：退回上一步（唯一）
 * - target：退回指定步（可多选）
 */
type RejectMode = 'source' | 'target';
const rejectMode = ref<RejectMode>('source');

/** 20260731-新增：退回上一步（单条） */
const previousStep = ref<{ stepId: string; stepName: string; assignee?: string } | null>(null);
const loadingPrevious = ref(false);

/** 20260731-新增：退回指定步（列表） */
const rejectSteps = ref<{ stepId: string; stepName: string }[]>([]);
const loadingReject = ref(false);

/** 20260731-新增：自由提交步骤（列表，含完整人员配置） */
interface FreeStepItem {
  stepId: string;
  stepName: string;
  sponsorsOffice: OfficeGroup[];
  participantsOffice: OfficeGroup[];
  copyUserOffice: OfficeGroup[];
  showSponsor: boolean;
  showParticipant: boolean;
  showCopyUser: boolean;
  allowSelectUser: boolean;
}
const allSteps = ref<FreeStepItem[]>([]);
const loadingAll = ref(false);

/** 完整的后端返回数据（用于切换步骤时获取新的人员配置） */
const fullStepData = ref<Record<string, any>[]>([]);

/**
 * ★★★ 20260803-架构重构：统一缓存所有模式的数据。
 * 设计目标：
 *   1. show() 时一次性并发加载所有 4 类数据（nextSteps / previousSourceStep / rejectableSteps / allSubmitSteps），
 *      缓存到这里，不依赖异步赋值时序。
 *   2. 切换 actionMode 不再请求后端——直接从 cache 同步读，赋值给响应式数据。
 *   3. 切换 selectedStepId 也不依赖 mode：从 cache 里按 stepId 找到 stepData → 调 applyStepData 同步应用。
 * 4 类数据互不干扰，避免 race condition（之前 reject 模式清空 fullStepData.value=[]，
 * 切回 next 时 fullStepData 是空，watch(selectedStepId) 找不到 stepData）。
 */
const dataCache = ref<{
  nextSteps: Record<string, any>[]; // next 模式候选步骤（含完整人员配置）
  previousSourceStep: { stepId: string; stepName: string; assignee?: string } | null; // 退回上一步（唯一）
  rejectableSteps: { stepId: string; stepName: string }[]; // 退回指定步列表
  allSubmitSteps: Record<string, any>[]; // 自由提交候选步骤（含完整人员配置）
}>({
  nextSteps: [],
  previousSourceStep: null,
  rejectableSteps: [],
  allSubmitSteps: []
});

/**
 * 标记每个模式是否加载完成（用于显示 loading 和允许切换）
 * - 全部为 true 时，watch(actionMode) 才能允许切换（否则还在初始加载中，切了会看到空）
 */
const cacheLoaded = ref<{
  next: boolean;
  previous: boolean;
  rejectable: boolean;
  all: boolean;
}>({
  next: false,
  previous: false,
  rejectable: false,
  all: false
});

/**
 * ★★★ 20260803-新增：统一应用步骤数据的 helper。
 * 把"找到 stepData 后更新 stepConfig.*"的逻辑封装到这里，
 * 让 watch(selectedStepId)、watch(actionMode)、show() 都可以调用，避免代码重复。
 */
function applyStepData(stepData: Record<string, any> | undefined | null) {
  if (!stepData) {
    // 找不到步骤数据：保留上一次的 show* 状态，但清空人员配置
    stepConfig.sponsorsOffice = [];
    stepConfig.participantsOffice = [];
    stepConfig.copyUserOffice = [];
    applyDefaultSelection(null);
    return;
  }
  stepConfig.sponsorsOffice = stepData.sponsorsOffice || [];
  stepConfig.participantsOffice = stepData.participantsOffice || [];
  stepConfig.copyUserOffice = stepData.copyUserOffice || [];
  stepConfig.showSponsor = stepData.showSponsor !== false;
  stepConfig.showParticipant = stepData.showParticipant !== false;
  // 20260802-说明：抄送人 section 默认一直显示（与主办人/经办人保持一致），
  // 只有后端显式返回 showCopyUser=false 才隐藏。
  stepConfig.showCopyUser = stepData.showCopyUser !== false;
  stepConfig.allowSelectUser = stepData.allowSelectUser !== false;
  // 20260731-新增：noDialog 审批不弹窗（免选步骤）
  stepConfig.noDialog = stepData.noDialog === true;
  // 20260731-新增：autoNextStep 自动下一步（步骤跳过）
  stepConfig.autoNextStep = stepData.autoNextStep === true;
  // 20260731-新增：noParticipantStrategy 找不到经办人处理策略
  stepConfig.noParticipantStrategy = stepData.noParticipantStrategy || 'alert';
  // 20261126-chenweihua：清空/默认选中统一收口到这里（checkXxx=true 按预设预选）
  applyDefaultSelection(stepData);
}

/**
 * 20261126-chenweihua：展平人员 id —— 优先后端返回的扁平列表，
 * 缺失时从部门分组候选展平；统一 String 化 + 去重，防 number/string 比较错位。
 */
function flatStepUserIds(flat: any, officeList: any): string[] {
  let src: any[] = Array.isArray(flat) && flat.length > 0 ? flat : [];
  if (src.length === 0 && Array.isArray(officeList)) {
    src = [];
    for (const office of officeList) {
      if (Array.isArray(office?.childUser)) {
        for (const u of office.childUser) if (u?.id != null) src.push(u.id);
      }
    }
  }
  return Array.from(new Set(src.map(v => String(v)).filter(Boolean)));
}

/**
 * 20261126-chenweihua：按步骤配置 checkXxx 应用"默认勾选" ——
 * true（含缺省，保存量行为）按预设预选：主办取首个候选、经办/抄送全选；
 * false 只列候选不选中，提交时由提交者手动选人。
 * reject 模式保持原有"清空"行为（退回不显示人员区）。
 * 主办预选复用 handleSponsorToggle，保证"主办必在经办人"不变量与候选同步。
 */
function applyDefaultSelection(stepData: Record<string, any> | undefined | null) {
  selectedSponsor.value = '';
  selectedParticipants.value = [];
  selectedCopyUsers.value = [];
  copyUserTouched.value = false;
  if (!stepData || actionMode.value === 'reject') return;
  if (stepData.checkParticipantUser !== false) {
    selectedParticipants.value = flatStepUserIds(stepData.participantUserIds, stepData.participantsOffice);
  }
  if (stepData.checkCopyUser !== false) {
    selectedCopyUsers.value = flatStepUserIds(stepData.copyUserIds, stepData.copyUserOffice);
  }
  if (stepData.checkSponsor !== false) {
    const sponsorIds = flatStepUserIds(stepData.sponsorUserIds, stepData.sponsorsOffice);
    if (sponsorIds.length > 0) handleSponsorToggle(sponsorIds[0], true);
  }
}

/** 监听步骤变化，应用对应的人员配置（不再请求后端，从 cache 同步读） */
watch(selectedStepId, newStepId => {
  // 20260803-修复：增加 initialized 守卫。
  // 场景：show() 末尾 await preloadAllData() 完成 → 设 initialized=true 之前，
  //       applyNextStepsToUI/applyAllSubmitToUI 等"程序主动设值"已经触发了若干次 selectedStepId 变化，
  //       此时 cache 可能尚未稳定，watch 误触会清空人员配置或写出脏数据。
  if (!initialized.value) return;
  if (!newStepId || isFlowEnd.value) return;

  // ★ 20260803-重构：从 dataCache 同步查找（与当前模式无关）
  // 优先级：nextSteps > allSubmitSteps > previousSourceStep > rejectableSteps
  let stepData: Record<string, any> | undefined;
  if (actionMode.value === 'free') {
    stepData = dataCache.value.allSubmitSteps.find(item => item.stepId === newStepId);
  } else if (actionMode.value === 'reject') {
    // reject 模式：source 是单个，target 是列表
    const prev = dataCache.value.previousSourceStep;
    if (prev && prev.stepId === newStepId) {
      // previousSourceStep 不含完整人员配置，但来源是已完成的步骤，不会再有"主办人/经办人"配置
      // 用 allSubmitSteps 里找（allSubmitSteps 是所有 UserTask 的全集）
      stepData = dataCache.value.allSubmitSteps.find(item => item.stepId === newStepId);
      if (!stepData && prev) {
        stepData = {
          ...prev,
          sponsorsOffice: [],
          participantsOffice: [],
          copyUserOffice: [],
          showSponsor: false,
          showParticipant: false,
          showCopyUser: false,
          allowSelectUser: false
        };
      }
    } else {
      const rejectItem = dataCache.value.rejectableSteps.find(item => item.stepId === newStepId);
      if (rejectItem) {
        stepData = dataCache.value.allSubmitSteps.find(item => item.stepId === newStepId);
        if (!stepData) {
          stepData = {
            ...rejectItem,
            sponsorsOffice: [],
            participantsOffice: [],
            copyUserOffice: [],
            showSponsor: false,
            showParticipant: false,
            showCopyUser: false,
            allowSelectUser: false
          };
        }
      }
    }
  } else {
    // next 模式
    stepData = dataCache.value.nextSteps.find(item => item.stepId === newStepId);
  }

  // 20261126-chenweihua：清空/默认选中统一在 applyStepData→applyDefaultSelection 处理
  applyStepData(stepData);
});

/**
 * 判断用户是否在某个办公组列表中（用于跨组去重检查）
 */
function isUserInOfficeList(userId: string, officeList: OfficeGroup[]): boolean {
  if (!userId || !Array.isArray(officeList)) return false;
  for (const office of officeList) {
    if (Array.isArray(office?.childUser)) {
      for (const user of office.childUser) {
        if (user?.id && String(user.id) === String(userId)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * 判断办公组列表中是否有可用用户
 * @description 用于模板中条件渲染，避免显示空部门
 */
function hasAnyUser(officeList: OfficeGroup[] | undefined): boolean {
  if (!Array.isArray(officeList)) return false;
  return officeList.some(office => Array.isArray(office?.childUser) && office.childUser.length > 0);
}

/**
 * 20260802-新增：每类人员"实际是否可自选"判定（各自独立判断）。
 *
 * 【产品规则 / +/- 按钮显示条件】
 *   主办人、经办人、抄送人 各自独立判断：
 *     ① 该类默认人员为空 → +/- 按钮**强制显示**（让用户能补人，避免流程卡死）；
 *     ② 该类默认人员非空 → +/- 按钮按 `stepConfig.allowSelectUser` 决定。
 *
 * 即：
 *   +/- 显示 = (该 kind 默认人员为空) OR (allowSelectUser = true)
 *   ±/ 显示 = (该 kind 默认人员非空) AND (allowSelectUser = false)
 *
 * 场景：
 *   - 主办人空 → 显示 +/-；主办人有 → 看 allowSelectUser
 *   - 经办人空 → 显示 +/-；经办人有 → 看 allowSelectUser
 *   - 抄送人空 → 显示 +/-；抄送人有 → 看 allowSelectUser
 *
 * 这与 §10.1.1 的"目标步骤必须有办理人"强制规则配合——空人员强制允许用户补。
 */
function isAddAllowed(kind: 'sponsor' | 'participant' | 'copy'): boolean {
  const targetKey =
    kind === 'sponsor' ? 'sponsorsOffice' : kind === 'participant' ? 'participantsOffice' : 'copyUserOffice';
  const isEmpty = !hasAnyUser((stepConfig as any)[targetKey]);
  // 空 → 强制显示；有 → 看 allowSelectUser
  return isEmpty || stepConfig.allowSelectUser === true;
}
const canAddSponsor = computed(() => isAddAllowed('sponsor'));
const canAddParticipant = computed(() => isAddAllowed('participant'));
const canAddCopy = computed(() => isAddAllowed('copy'));

/**
 * 20260802-新增：是否显示"重新加载人员配置"按钮。
 * 显示条件：所有三类人员都是空 + 允许自选（用户能手动补）。
 * 用法：当用户怀疑后端接口不稳定时，可以点此按钮重新拉一次数据。
 */
const canReloadFromBackend = computed(() => {
  return (
    canAddSponsor.value && canAddParticipant.value && canAddCopy.value && Boolean(flowInfo.taskId) && !isFlowEnd.value
  );
});

/**
 * 20260802-新增：手动重新加载当前步骤的人员配置。
 * 20260803-重构：重新拉所有 4 类数据，覆盖 cache + 当前 UI。
 */
async function reloadStepData() {
  if (!flowInfo.taskId) {
    message.error('任务ID为空，无法重新加载');
    return;
  }
  loading.value = true;
  try {
    await preloadAllData();
    // 根据当前 actionMode 同步应用
    if (actionMode.value === 'next') applyNextStepsToUI();
    else if (actionMode.value === 'reject') {
      if (rejectMode.value === 'source') applyRejectSourceToUI();
      else applyRejectTargetToUI();
    } else if (actionMode.value === 'free') applyAllSubmitToUI();
    message.success('人员配置已重新加载');
  } catch (err: any) {
    console.error('[StepSelector] reloadStepData failed:', err);
    message.error(err?.message || '重新加载失败');
  } finally {
    loading.value = false;
  }
}

/**
 * ★★★ 20260803-新增：自由提交模式的"重新加载"按钮回调。
 * 只重新拉 all-submit-steps（避免不必要地重新拉其他数据）。
 */
async function reloadFreeSteps() {
  if (!flowInfo.taskId) return;
  loadingAll.value = true;
  freeLoadError.value = ''; // 20260803-新增：清空旧错误
  try {
    const res: any = await fetchAllSubmitSteps(flowInfo.taskId);
    const data = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    dataCache.value.allSubmitSteps = data
      .filter((it: any) => it && (it.stepId || it.id))
      .map((it: any) => ({
        ...it,
        stepId: String(it.stepId || it.id || ''),
        stepName: String(it.stepName || it.stepId || it.id || '')
      }));
    cacheLoaded.value.all = true;
    applyAllSubmitToUI();
  } catch (err: any) {
    console.error('[StepSelector] reloadFreeSteps 失败:', err);
    const msg = err?.response?.data?.msg || err?.message || '重新加载失败';
    freeLoadError.value = msg;
    message.error(msg);
  } finally {
    loadingAll.value = false;
    // 20261111-chenweihua：手动重试结束（成功或失败）后，空状态提示才允许显示
    freeStepsLoaded.value = true;
  }
}

/**
 * 20260802-新增：经办人 UI 候选列表 = participantsOffice + sponsorsOffice 合并去重。
 *
 * 设计动机：保证"主办人 A 选中后一定能出现在经办人 UI 中（带 disabled 锁）"。
 *  - 当后端 stepData.participantsOffice 不含 A 但 sponsorsOffice 含 A 时，
 *    如果 UI 只渲染 participantsOffice，A 永远不会出现 → 用户体验断裂。
 *  - 把 sponsorsOffice 也合并进来，让所有可能的候选人可见。
 *
 * 实现：
 *  1. 先取 participantsOffice（主力来源）；
 *  2. 再追加 sponsorsOffice 中不含的 user（去重 by userId）；
 *  3. 仍按"部门"分组展示（视觉一致）。
 */
const mergedParticipantCandidates = computed<OfficeGroup[]>(() => {
  const result: OfficeGroup[] = [];
  const seenUserIds = new Set<string>();

  // 1. participantsOffice 优先（保真，原顺序）
  const participantsList: OfficeGroup[] = Array.isArray(stepConfig.participantsOffice)
    ? stepConfig.participantsOffice
    : [];
  for (const office of participantsList) {
    const childUser = (office.childUser || []).filter((u: UserItem) => {
      if (!u || u.id === undefined || u.id === null) return false;
      const uid = String(u.id);
      if (seenUserIds.has(uid)) return false;
      seenUserIds.add(uid);
      return true;
    });
    if (childUser.length > 0) {
      result.push({
        id: office.id,
        name: office.name || '未命名部门',
        childUser
      });
    }
  }

  // 2. sponsorsOffice 中尚未出现的人，按部门分组追加
  const sponsorsList: OfficeGroup[] = Array.isArray(stepConfig.sponsorsOffice) ? stepConfig.sponsorsOffice : [];
  for (const office of sponsorsList) {
    const newUsers: UserItem[] = [];
    for (const u of office.childUser || []) {
      if (!u || u.id === undefined || u.id === null) continue;
      const uid = String(u.id);
      if (!seenUserIds.has(uid)) {
        seenUserIds.add(uid);
        newUsers.push(u);
      }
    }
    if (newUsers.length > 0) {
      result.push({
        id: `${office.id}__sponsor-source`,
        name: `${office.name || '未命名部门'}（主办人候选）`,
        childUser: newUsers
      });
    }
  }

  return result;
});

/**
 * 20260802-新增：点击"添加"按钮，把请求抛给父组件。
 * 父组件（detail.vue）打开 UserSelector 选人，选完后回调 StepSelector 的 setAddedUsers。
 */
function emitAddUser(kind: 'sponsor' | 'participant' | 'copy') {
  emit('add-user', kind);
}

/**
 * 20260802-新增：供父组件调用，把选好的人员追加到对应类别。
 * users: [{ id, name, nickName, userName, photo }]
 *
 * 20260802-调整：人员选择器选 sponsor 时强制单选（detail.vue 传 limit=1），
 *                选完后自动设为当前主办人；经办人 / 抄送人 保持原"追加候选 + 自动勾选"逻辑。
 */
function setAddedUsers(kind: 'sponsor' | 'participant' | 'copy', users: Array<Record<string, any>>) {
  if (!Array.isArray(users) || users.length === 0) return;
  const targetKey =
    kind === 'sponsor' ? 'sponsorsOffice' : kind === 'participant' ? 'participantsOffice' : 'copyUserOffice';
  const currentList: OfficeGroup[] = Array.isArray((stepConfig as any)[targetKey])
    ? (stepConfig as any)[targetKey]
    : [];
  // 合并到第一个 office，若无 office 则新增一个
  const nextList: OfficeGroup[] = JSON.parse(JSON.stringify(currentList));
  if (nextList.length === 0) {
    nextList.push({ id: 'manual', name: '手动选择', childUser: [] });
  }
  // 去重追加
  for (const u of users) {
    const uid = String(u.id || u.userId || '');
    if (!uid) continue;
    const exist = nextList.some(o => Array.isArray(o.childUser) && o.childUser.some(cu => String(cu.id) === uid));
    if (exist) continue;
    nextList[0].childUser = nextList[0].childUser || [];
    nextList[0].childUser.push({
      id: uid,
      name: u.name || u.nickName || u.userName || '',
      nickName: u.nickName || u.name || u.userName || '',
      userName: u.userName || u.name || '',
      photo: u.photo || ''
    });
  }
  (stepConfig as any)[targetKey] = nextList;
  // 选中态：
  //   - sponsor（强约束单选 1 人）：取第一个人直接设为主办人 → 自动同步到经办人
  //   - participant / copy：追加勾选
  if (kind === 'sponsor') {
    // 防御性截断：sponsor 强约束单选，多余的人丢掉
    const firstUser = users[0];
    const firstUid = String(firstUser.id || firstUser.userId || '');
    if (firstUid) {
      // 走 handleSponsorToggle 复用"主办人→自动加入经办人"的同步逻辑
      handleSponsorToggle(firstUid, true);
    }
  } else if (kind === 'participant') {
    const ids = users.map(u => String(u.id || u.userId || '')).filter(Boolean);
    const set = new Set([...selectedParticipants.value, ...ids]);
    selectedParticipants.value = Array.from(set);
  } else if (kind === 'copy') {
    const ids = users.map(u => String(u.id || u.userId || '')).filter(Boolean);
    const set = new Set([...selectedCopyUsers.value, ...ids]);
    selectedCopyUsers.value = Array.from(set);
    copyUserTouched.value = true; // 20261121-chenweihua：追加抄送人=显式修改，最终选择生效
  }
}

// ==================== 类型定义 ====================

interface StepItem {
  label: string;
  value: string;
  key?: string;
  defaultStep?: boolean;
}

interface UserItem {
  id: string;
  loginName?: string;
  name: string;
  nickName?: string;
  photo?: string;
  userName?: string;
}

interface OfficeGroup {
  id: string;
  name: string;
  childUser: UserItem[];
}

// ==================== 方法 ====================

/**
 * 显示选择器弹窗
 * @description 重置所有状态后显示弹窗，并加载下一步骤数据。
 * @param instId 流程实例ID（会用它在 workName 缺失时去后端抓真实标题）
 * @param taskId 任务ID
 * @param stepId 当前步骤ID
 * @param workName 流程实际标题（如果没有传，函数内部会用 instId 调用 fetchProcessInstance 兜底拉取）
 */
async function show(instId: string, taskId: string, stepId: string, workName: string, freeSubmitOnly = false) {
  // 20261111-chenweihua：记录本次打开是否来自「自由调转」，决定是否隐藏动作类型选择
  freeMode.value = freeSubmitOnly === true;
  // 20260731-新增：重置 initialized，防止旧数据残留导致 watch 误触发
  initialized.value = false;
  // 20261111-chenweihua：新一轮加载重新计数，加载完成前不显示空状态提示
  nextStepsLoaded.value = false;
  freeStepsLoaded.value = false;

  // 参数校验（防止空参数导致后端错误）
  if (!taskId) {
    message.error('任务ID为空，无法显示步骤选择器');
    return;
  }

  // 20260731-新增：先调用诊断接口，检查流程是否已结束。
  // 如果已结束（status=3/9/99），直接提示用户，不要打开步骤选择器。
  if (instId) {
    try {
      const diag: any = await fetchFlowDiagnose(instId);
      // request 拦截器已解包 R.data，diag 直接是 Map
      if (diag && typeof diag === 'object' && !Array.isArray(diag)) {
        const instStatus = diag['inst_info.status'];
        if (instStatus === 3 || instStatus === 9 || instStatus === 99) {
          message.warning('该流程已结束，无需再提交');
          // 触发 detail.vue 刷新
          const evt = new CustomEvent('flow-ended', { detail: { instId } });
          window.dispatchEvent(evt);
          return;
        }
      }
    } catch (e) {
      console.warn('[StepSelector] diagnose check failed:', e);
    }
  }

  // 重置状态（统一使用字符串安全处理）
  Object.assign(flowInfo, {
    instId: instId || '',
    taskId: taskId || '',
    stepId: stepId || '',
    workName: workName || ''
  });

  // 20260731-调整：标题完全依赖父级传入的 workName（来自 detail.vue 的 displayTitle / profile.name）。
  // 不再自行调用 fetchProcessInstance，避免重复请求和延迟打开弹窗。
  // 兜底策略：如果父级没传（理论上不会），就保持空字符串，textarea 由用户自己填。
  selectedStepId.value = '';
  selectedSponsor.value = '';
  loadError.value = '';
  selectedParticipants.value = [];
  selectedCopyUsers.value = [];
  copyUserTouched.value = false; // 20261121-chenweihua：每次打开弹框重置抄送触碰标记
  opinionText.value = '';
  // 20260731-调整：仅当 noticeMessage 是空或仍然匹配模板时，才注入真实标题。
  // 已有用户自定义内容时绝不覆盖。
  const currentNotice = noticeMessage.value || '';
  const isDefaultOrEmpty = currentNotice === '' || /^您有一条"[^"]*"待办通知$/.test(currentNotice);
  if (isDefaultOrEmpty) {
    // 真实标题优先（来自父级或后端兜底），没有就留空，绝不写占位符
    noticeMessage.value = flowInfo.workName ? `您有一条"${flowInfo.workName}"待办通知` : '';
  }

  // 20260731-新增：清空上一次的加载错误
  loadError.value = '';
  freeLoadError.value = '';
  fileList.value = [];

  // 20260803-重构：show() 默认值（被 preloadAllData 之后 watch(actionMode) 覆盖）
  stepConfig.showSponsor = true;
  stepConfig.showParticipant = true;
  // 20260802-调整：抄送人默认显示（与主办人/经办人保持一致）
  stepConfig.showCopyUser = true;
  stepConfig.allowSelectUser = true;

  // 20260731-新增：重置新引入的单选框 + 三类步骤清单
  // 20261111-chenweihua：自由调转入口直接锁定为「自由提交」
  actionMode.value = freeMode.value ? 'free' : 'next';
  rejectMode.value = 'source';
  previousStep.value = null;
  rejectSteps.value = [];
  allSteps.value = [];
  fullStepData.value = [];
  stepConfig.nextStepList = [];
  stepConfig.sponsorsOffice = [];
  stepConfig.participantsOffice = [];
  stepConfig.copyUserOffice = [];
  isFlowEnd.value = false;

  // 显示弹窗
  emit('update:visible', true);

  // 20260803-重构：show() 只负责打开弹窗 + 重置 UI 状态，
  //   不再直接调具体 load 函数（避免 watch(actionMode) 和 show() 重复请求）。
  //   改由 watch(actionMode, immediate:true) 触发各模式数据加载（首次 show 时）。

  // 20260803-重构：重置所有 cache + 响应式数据
  dataCache.value = {
    nextSteps: [],
    previousSourceStep: null,
    rejectableSteps: [],
    allSubmitSteps: []
  };
  cacheLoaded.value = { next: false, previous: false, rejectable: false, all: false };

  // 重置响应式数据
  fullStepData.value = [];
  allSteps.value = [];
  previousStep.value = null;
  rejectSteps.value = [];

  // 20260803-说明：selectedStepId 重置放在下面 watch(actionMode) 之前，
  //   watch 会基于初始 actionMode='next' 触发加载。

  // 20260803-修复：移除冗余的 emit('update:visible', true) 重复调用。
  //   上方 L1285 已经发过一次，避免父组件 v-model 多次触发不必要的 watch/副作用。

  // 20260803-重构：手动触发首次 next 模式加载（替代之前的 await loadNextSteps()）。
  // 这里直接同步加载 4 类数据，但只把 nextSteps 同步赋值给 UI。
  // 其余 3 类缓存到 dataCache，watch(actionMode) 切到对应模式时直接从 cache 同步读。
  await preloadAllData();
  // 20260803-修复：等 watch 队列 flush 完再标记 initialized，
  //   否则 watch(selectedStepId) 看到 initialized=false 直接 return，会错过
  //   applyXxxToUI 内"程序主动设值"那次（虽然设置了，但响应链断了）。
  await nextTick();

  // 20260803-重构：所有数据加载完成后标记 initialized=true，解除 watch 的守卫
  initialized.value = true;

  // 20261111-chenweihua：自由提交模式（含自由调转入口）首次打开时，applyAllSubmitToUI 只设置了
  // 选中步骤，人员配置本来依赖 watch(selectedStepId) 应用，而初始化期间这个 watch 被守卫挡住，
  // 这里补一次，避免"主办人/经办人"列表空白。
  if (actionMode.value === 'free' && selectedStepId.value) {
    applyStepData(dataCache.value.allSubmitSteps.find(item => item.stepId === selectedStepId.value));
  }
}

/**
 * ★★★ 20260803-架构重构：show() 时一次性并发预加载所有 4 类数据到 dataCache。
 * 不依赖异步赋值时序（4 类数据互相独立）。
 *
 * 20260803-增强：每个子任务独立"自动重试"——
 *   - 网络抖动 / 后端短暂 502 / 跨域代理超时 → 第一次失败重试 2 次（共 3 次机会）
 *   - 业务错误（如 task 不存在） → 不重试，直接走错误分支
 *   - 全部失败 → 才把 loadError / freeLoadError 写到 UI（之前是 1 次失败就报错）
 *
 * 设计动机：用户报告"用着用着【下一步】/【自由提交】没数据，但【退回】正常"。
 *   偶发的并发请求竞争或后端节点繁忙只会让 1-2 个请求失败，自动重试能彻底消除。
 */

/**
 * 20260803-新增：判断 HTTP 错误是否值得重试。
 * 业务错误（4xx: 401/403/404/业务 500）直接失败，不浪费重试机会。
 * 网络错误（断网、超时、代理 502/503/504）才重试。
 */
function isRetryableError(err: any): boolean {
  if (!err) return false;
  const status = err?.response?.status;
  // HTTP 5xx：502/503/504 网关错误、500 服务器异常
  if (status >= 500 && status < 600) return true;
  // axios 网络层错误码
  const code = err?.code;
  if (code === 'ECONNABORTED' || code === 'ERR_NETWORK' || code === 'ECONNRESET' || code === 'ETIMEDOUT') return true;
  // 没有 response 但有 message（fetch 抛出 / CORS / 浏览器中断）也算网络错误
  if (!err?.response && err?.message) return true;
  return false;
}

async function preloadAllData() {
  if (!flowInfo.taskId) return;

  /**
   * 通用重试包装器。
   * - fn: 业务请求（返回 Promise<any>）
   * - label: 错误日志标签
   * - shouldRetry: 判断错误是否值得重试（默认只重试网络/HTTP 5xx/超时，不重试业务 4xx）
   * - maxRetries: 重试次数（默认 2，共 3 次）
   */
  async function withRetry(
    fn: () => Promise<any>,
    label: string,
    shouldRetry: (err: any) => boolean = isRetryableError,
    maxRetries = 2
  ): Promise<any> {
    let lastErr: any = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err: any) {
        lastErr = err;
        if (!shouldRetry(err) || attempt === maxRetries) {
          throw err;
        }
        // 指数退避：第 1 次失败等 300ms，第 2 次等 600ms
        const delay = 300 * (attempt + 1);
        console.warn(`[StepSelector] ${label} 第 ${attempt + 1} 次失败，${delay}ms 后重试:`, err?.message || err);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    throw lastErr;
  }

  // 并发请求所有 4 类数据（互不依赖）
  const tasks: Promise<void>[] = [];

  // 1. next-steps
  tasks.push(
    withRetry(() => fetchNextSteps(flowInfo.taskId), '预加载 next-steps')
      .then((res: any) => {
        const rawArr = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        const safeData = rawArr
          .map((item: Record<string, any>) => ({
            ...item,
            stepId: String(item?.stepId || ''),
            stepName: String(item?.stepName || item?.stepId || '')
          }))
          .filter((item: Record<string, any>) => item.stepId);
        dataCache.value.nextSteps = safeData;
        cacheLoaded.value.next = true;
        loadError.value = ''; // 20260803-新增：成功后清掉旧错误

        // next 模式默认选中第一个步骤
        if (actionMode.value === 'next') {
          applyNextStepsToUI();
        }
      })
      .catch((err: any) => {
        console.error('[StepSelector] 预加载 next-steps 最终失败（已重试 3 次）:', err);
        dataCache.value.nextSteps = [];
        cacheLoaded.value.next = true;
        // 20260803-修复：弹窗在 show() 末尾已 emit('update:visible', true) 显示，
        //   但 fetchNextSteps 失败时没有给用户任何反馈，next 区域空着很迷惑。
        //   这里同时记录错误文案到 loadError，由模板 NAlert 渲染。
        const msg = err?.response?.data?.msg || err?.message || '加载下一步骤失败';
        loadError.value = `加载下一步骤失败：${msg}`;
        // 20261111-chenweihua：失败也算本次加载结束（错误态由 loadError 的告警展示）
        nextStepsLoaded.value = true;
      })
  );

  // 2. previous-source-step
  tasks.push(
    withRetry(() => fetchPreviousSourceStep(flowInfo.taskId), '预加载 previous-source-step')
      .then((res: any) => {
        const data = res && typeof res === 'object' && !Array.isArray(res) ? res : null;
        if (data && data.stepId) {
          dataCache.value.previousSourceStep = {
            stepId: String(data.stepId),
            stepName: String(data.stepName || data.stepId),
            assignee: data.assignee || ''
          };
        } else {
          dataCache.value.previousSourceStep = null;
        }
        cacheLoaded.value.previous = true;

        // 如果当前是 reject source 模式，同步到 UI
        if (actionMode.value === 'reject' && rejectMode.value === 'source') {
          applyRejectSourceToUI();
        }
      })
      .catch((err: any) => {
        console.error('[StepSelector] 预加载 previous-source-step 最终失败（已重试 3 次）:', err);
        dataCache.value.previousSourceStep = null;
        cacheLoaded.value.previous = true;
      })
  );

  // 3. rejectable-steps
  tasks.push(
    withRetry(() => fetchRejectableSteps(flowInfo.taskId), '预加载 rejectable-steps')
      .then((res: any) => {
        const data = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        dataCache.value.rejectableSteps = data
          .filter((it: any) => it && it.stepId)
          .map((it: any) => ({
            stepId: String(it.stepId),
            stepName: String(it.stepName || it.stepId)
          }));
        cacheLoaded.value.rejectable = true;

        if (actionMode.value === 'reject' && rejectMode.value === 'target') {
          applyRejectTargetToUI();
        }
      })
      .catch((err: any) => {
        console.error('[StepSelector] 预加载 rejectable-steps 最终失败（已重试 3 次）:', err);
        dataCache.value.rejectableSteps = [];
        cacheLoaded.value.rejectable = true;
      })
  );

  // 4. all-submit-steps
  tasks.push(
    withRetry(() => fetchAllSubmitSteps(flowInfo.taskId), '预加载 all-submit-steps')
      .then((res: any) => {
        const data = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        dataCache.value.allSubmitSteps = data
          .filter((it: any) => it && (it.stepId || it.id))
          .map((it: any) => ({
            ...it,
            stepId: String(it.stepId || it.id || ''),
            stepName: String(it.stepName || it.stepId || it.id || '')
          }));
        cacheLoaded.value.all = true;
        freeLoadError.value = ''; // 20260803-新增：成功后清掉旧错误
        // 20261111-chenweihua：标记自由提交步骤已加载，空状态提示才允许出现
        freeStepsLoaded.value = true;

        if (actionMode.value === 'free') {
          applyAllSubmitToUI();
        }
      })
      .catch((err: any) => {
        console.error('[StepSelector] 预加载 all-submit-steps 最终失败（已重试 3 次）:', err);
        dataCache.value.allSubmitSteps = [];
        cacheLoaded.value.all = true;
        // 20261111-chenweihua：失败也要放行空状态提示，否则用户看不到任何反馈
        freeStepsLoaded.value = true;
        // 20260803-修复：失败时也保留一个错误提示文案，方便用户在 free 模式 alert 里看到根因。
        const msg = err?.response?.data?.msg || err?.message || '加载自由提交步骤失败';
        freeLoadError.value = msg;
      })
  );

  await Promise.allSettled(tasks);
}

/**
 * ★★★ 20260803-重构：把 dataCache.nextSteps 同步到 UI（nextStepList / fullStepData）。
 */
function applyNextStepsToUI() {
  const safeData = dataCache.value.nextSteps;
  // 20261111-chenweihua：走到这里说明 next-steps 已有结果，允许空状态提示出现在界面上
  nextStepsLoaded.value = true;
  if (safeData.length === 0) {
    // 20261121-chenweihua：D6 —— 空列表 ≠ 流程结束。
    // 后端 getNextStepInfosByTaskId 在下一节点是结束事件时会返回 stepType='end' 的标记条目，
    // 因此"真正的流程结束"一定带 end 条目；空列表只可能是任务已被办理/回收、
    // 流程定义异常或接口异常，绝不能据此判结束（否则会绕过人员校验直接结束流程）。
    // 这里保持 isFlowEnd=false，界面走"没有可选的下一步骤"空态提示（含重新加载按钮），
    // handleConfirm 里另有拦截，空列表时不允许提交。
    stepConfig.nextStepList = [];
    fullStepData.value = [];
    isFlowEnd.value = false;
    selectedStepId.value = '';
    return;
  }
  fullStepData.value = safeData;
  stepConfig.nextStepList = safeData.map(item => ({
    label: item.stepName || item.stepId,
    value: item.stepId,
    key: item.stepId,
    defaultStep: Boolean(item.defaultStep)
  }));

  // 20261121-chenweihua：D6 —— 仅当列表里出现结束标记条目（stepId='end' 或 stepType='end'）才算流程结束
  const isEnd = safeData.length === 1 && (safeData[0].stepId === 'end' || safeData[0].stepType === 'end');
  if (isEnd) {
    isFlowEnd.value = true;
    stepConfig.sponsorsOffice = [];
    stepConfig.participantsOffice = [];
    stepConfig.copyUserOffice = [];
    selectedStepId.value = '';
  } else {
    isFlowEnd.value = false;
    const defaultStep = safeData.find(item => item.defaultStep);
    const targetStepId = defaultStep ? defaultStep.stepId : safeData[0]?.stepId || '';
    const targetStep = defaultStep || safeData[0] || {};
    stepConfig.sponsorsOffice = Array.isArray(targetStep.sponsorsOffice) ? targetStep.sponsorsOffice : [];
    stepConfig.participantsOffice = Array.isArray(targetStep.participantsOffice) ? targetStep.participantsOffice : [];
    stepConfig.copyUserOffice = Array.isArray(targetStep.copyUserOffice) ? targetStep.copyUserOffice : [];
    stepConfig.showSponsor = targetStep.showSponsor !== false;
    stepConfig.showParticipant = targetStep.showParticipant !== false;
    stepConfig.showCopyUser = targetStep.showCopyUser !== false;
    stepConfig.allowSelectUser = targetStep.allowSelectUser !== false;
    stepConfig.noDialog = targetStep.noDialog === true;
    stepConfig.autoNextStep = targetStep.autoNextStep === true;
    stepConfig.noParticipantStrategy = targetStep.noParticipantStrategy || 'alert';
    selectedStepId.value = targetStepId;
    // 20261126-chenweihua：首载时 watch 尚未 initialized，默认选中需在这里同样应用
    applyDefaultSelection(targetStep);
  }
}

/**
 * ★★★ 20260803-重构：把 dataCache.previousSourceStep 同步到 UI。
 */
function applyRejectSourceToUI() {
  const prev = dataCache.value.previousSourceStep;
  previousStep.value = prev;
  selectedStepId.value = prev?.stepId || '';
}

/**
 * ★★★ 20260803-重构：把 dataCache.rejectableSteps 同步到 UI。
 */
function applyRejectTargetToUI() {
  rejectSteps.value = dataCache.value.rejectableSteps;
  selectedStepId.value = dataCache.value.rejectableSteps[0]?.stepId || '';
}

/**
 * ★★★ 20260803-重构：把 dataCache.allSubmitSteps 同步到 UI。
 */
function applyAllSubmitToUI() {
  const data = dataCache.value.allSubmitSteps;
  allSteps.value = data.map(it => ({
    stepId: String(it.stepId || it.id || ''),
    stepName: String(it.stepName || it.stepId || it.id || ''),
    sponsorsOffice: Array.isArray(it.sponsorsOffice) ? it.sponsorsOffice : [],
    participantsOffice: Array.isArray(it.participantsOffice) ? it.participantsOffice : [],
    copyUserOffice: Array.isArray(it.copyUserOffice) ? it.copyUserOffice : [],
    showSponsor: it.showSponsor !== false,
    showParticipant: it.showParticipant !== false,
    showCopyUser: it.showCopyUser !== false,
    allowSelectUser: it.allowSelectUser !== false
  }));
  selectedStepId.value = allSteps.value[0]?.stepId || '';
}

/**
 * ★★★ 20260803-架构重构：删除所有 loadXxx() 函数。
 * 数据加载已统一在 preloadAllData() 中并发预加载到 dataCache，
 * 模式切换由 watch(actionMode) 同步从 dataCache 读取 → applyXxxToUI()。
 * 旧函数保留会有 race condition：reject 切换 free 同步清空 fullStepData.value=[]，
 * 导致 watch(selectedStepId) 找不到 stepData。
 */

/**
 * 20260731-新增：监听动作类型变化，加载对应类型的步骤数据。
 * 切换动作时清空已选步骤和人员，强制用户重新选。
 */
watch(actionMode, async newMode => {
  // 20260731-新增：initialized 为 false 时跳过，防止 modal 已显示但 show() 尚未初始化 taskId
  if (!initialized.value || !flowInfo.taskId) return;

  // ★★★ 20260803-架构重构：不再调后端！只从 dataCache 同步读，赋值给响应式数据。
  // 清空已选步骤
  selectedStepId.value = '';
  // 清空已选人员
  selectedSponsor.value = '';
  selectedParticipants.value = [];
  selectedCopyUsers.value = [];
  copyUserTouched.value = false; // 20261121-chenweihua：切换动作类型重置抄送触碰标记

  if (newMode === 'next') {
    // 切到 next：清空 reject/free 的残留人员配置
    stepConfig.sponsorsOffice = [];
    stepConfig.participantsOffice = [];
    stepConfig.copyUserOffice = [];
    // 应用 cache.nextSteps 到 UI
    applyNextStepsToUI();
    // 如果 applyNextStepsToUI 没设 selectedStepId（流程已结束的情况），watch(selectedStepId) 不会触发
    // 所以这里手动触发一次人员配置应用
    if (selectedStepId.value && !isFlowEnd.value) {
      const stepData = dataCache.value.nextSteps.find(s => s.stepId === selectedStepId.value);
      applyStepData(stepData);
    }
  } else if (newMode === 'reject') {
    // 切到 reject：清空人员配置（reject 模式下不显示）
    stepConfig.sponsorsOffice = [];
    stepConfig.participantsOffice = [];
    stepConfig.copyUserOffice = [];
    stepConfig.showSponsor = false;
    stepConfig.showParticipant = false;
    stepConfig.showCopyUser = false;
    fullStepData.value = [];
    // 二级模式默认 source
    rejectMode.value = 'source';
    applyRejectSourceToUI();
  } else if (newMode === 'free') {
    // 切到 free：清空人员配置 + 应用 cache.allSubmitSteps
    stepConfig.sponsorsOffice = [];
    stepConfig.participantsOffice = [];
    stepConfig.copyUserOffice = [];
    stepConfig.showSponsor = false;
    stepConfig.showParticipant = false;
    stepConfig.showCopyUser = false;
    fullStepData.value = [];
    applyAllSubmitToUI();
    // 手动应用人员配置（applyAllSubmitToUI 设了 selectedStepId 但 watch 已被上面 selectedStepId.value='' 清掉）
    if (selectedStepId.value) {
      const stepData = dataCache.value.allSubmitSteps.find(s => s.stepId === selectedStepId.value);
      applyStepData(stepData);
    }
  }
});

/**
 * 20260731-新增：监听二级退回模式联动。
 */
watch(rejectMode, async mode => {
  // 20260731-新增：initialized 为 false 时跳过，防止 modal 已显示但 show() 尚未初始化 taskId
  if (!initialized.value || actionMode.value !== 'reject' || !flowInfo.taskId) return;
  selectedStepId.value = '';
  selectedSponsor.value = '';
  selectedParticipants.value = [];
  selectedCopyUsers.value = [];
  copyUserTouched.value = false; // 20261121-chenweihua：切换退回模式重置抄送触碰标记

  // ★★★ 20260803-架构重构：从 dataCache 同步读，不再调后端
  if (mode === 'source') {
    applyRejectSourceToUI();
  } else if (mode === 'target') {
    applyRejectTargetToUI();
  }
});

/**
 * 处理主办人勾选切换（强约束"只能 1 人"）
 * @description 20260802-调整：
 *              1. 主办人 UI 改为 NCheckbox 列表（与经办人/抄送人统一），单选语义。
 *              2. 选中主办人 → 自动加入经办人（已存在则跳过）。
 *              3. 取消主办人 → 经办人中的他 **保留**（可以人为取消），
 *                 区别于"主办人变更前后"的强制 disabled —— 主办人变非主办人瞬间自动解除 disabled。
 *              注："主办人必是经办人之一"是对**当前主办人**的运行时约束，
 *                  不是要把历史经办人强制保留。本函数只负责自动加入，不强制移除。
 */
function handleSponsorToggle(userId: string, checked: boolean) {
  if (!userId) return;
  const uid = String(userId);
  if (checked) {
    // ★★★ 关键修复 1：把 sponsor 的 user 同步到 participantsOffice 候选列表
    // （如果 A 只在 sponsorsOffice 但不在 participantsOffice，A 不会在经办人 UI 显示）
    const sponsorUser = findUserInOfficeList(uid, stepConfig.sponsorsOffice);
    if (sponsorUser) {
      ensureUserInOfficeList('participantsOffice', sponsorUser);
    }
    // ★★★ 关键修复 2：先改经办人，再改 sponsor —— 避免响应式触发顺序问题
    syncSponsorToParticipants(uid);
    selectedSponsor.value = uid;
    // ★★★ 关键修复 3：nextTick 后再次强制同步（应对 NCheckboxGroup 渲染竞争）
    //   - 上面设置后，NCheckboxGroup 收到新 value，会重新计算 valueSetRef
    //   - 但 NCheckbox 是 reactive computed + watch，可能有微小延迟
    //   - 下一帧再确认一次，确保 UI 最终状态正确
    nextTick(() => {
      syncSponsorToParticipants(selectedSponsor.value);
    });
  } else {
    // 仅当取消的是当前选中项时才清空
    if (selectedSponsor.value === uid) {
      selectedSponsor.value = '';
      // 经办人中的他保留 —— 用户可以后续手动取消（since 张三不再是主办人，disabled 自动解除）
    }
  }
}

/**
 * 20260802-新增：在指定 office 候选列表中查找完整 user 对象。
 */
function findUserInOfficeList(userId: string, officeList: OfficeGroup[]): UserItem | undefined {
  if (!userId || !Array.isArray(officeList)) return undefined;
  const uid = String(userId);
  for (const office of officeList) {
    if (Array.isArray(office.childUser)) {
      const found = office.childUser.find((u: UserItem) => String(u?.id) === uid);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * 20260802-新增：把主办人强制同步到经办人数组（覆盖式）。
 *
 * 设计要点：
 *  1. 不调用 .includes() 判断（避免边缘场景 NCheckboxGroup 视觉不刷新）；
 *  2. 强制创建新数组引用 → 触发 Vue 响应式更新；
 *  3. 全部 String 化 → 防御后端返回 number 类型 userId 与 UI 字符串对比失败；
 *  4. 主办人固定在经办人数组第一位（语义清晰）。
 *
 * 调用方：
 *  - handleSponsorToggle(checked=true)（用户点击主办人 checkbox）
 *  - removeSponsor 兜底逻辑（删 × 后自动选新主办人）
 *  - setAddedUsers('sponsor', [...])（外部 addUser 弹窗确认）
 *  - watch(selectedSponsor) 兜底（任何路径变更）
 */
function syncSponsorToParticipants(userId: string) {
  const uid = String(userId);
  if (!uid) return;
  const otherParticipants = selectedParticipants.value.filter(id => String(id) !== uid).map(id => String(id));
  selectedParticipants.value = [uid, ...otherParticipants];
}

/**
 * 兼容保留：弱同步版本（仅在不存在时追加），实际走强制同步路径。
 */
function ensureSponsorInParticipants(userId: string) {
  syncSponsorToParticipants(userId);
}

/**
 * 监听 selectedSponsor 变化 → 强制把主办人同步到 selectedParticipants。
 * 兜底所有"主办人变更"路径：
 *  - handleSponsorToggle（点击 checkbox）
 *  - removeSponsor（× 移除并自动选新主办人）
 *  - setAddedUsers(participant 后追加)（如果这里也改了主办人）
 *  - 任何外部赋值（未来重构不会漏）
 * @description 20260802-保留
 */
watch(selectedSponsor, (newSponsor, oldSponsor) => {
  if (!newSponsor) return; // 取消主办人时不强制补回（保留用户的取消语义）
  syncSponsorToParticipants(newSponsor);
});

/**
 * 处理经办人选择变化
 * @description 20260802-加固守门：
 *              1. 当前主办人对应的 checkbox 已设 disabled（模板 line 251），
 *                 NCheckbox 的 handleClick 检查 mergedDisabled=true → 不触发 toggle → 不会发出 update:value。
 *                 所以正常 UI 路径下，selectedSponsor 永远在 values 里。
 *              2. 但仍要做**双保险兜底**：如果 values 中缺少当前主办人（程序异常路径），
 *                 强制把 sponsor 注入回 selectedParticipants（保证"主办人必在经办人"不变量）。
 *              3. 主办人变非主办人后（sponsor 清空），对应 checkbox 的 disabled 自动解除，
 *                 用户可以人为取消他的经办人位置 —— 这种情况 uniqueValues 不会包含原 sponsor，正常接受。
 */
function handleParticipantChange(values: string[]) {
  if (!Array.isArray(values)) {
    // 异常路径：values 不是数组。如果当前有主办人，仍保留他在经办人里。
    const sponsor = selectedSponsor.value;
    selectedParticipants.value = sponsor ? [sponsor] : [];
    return;
  }

  // 去重（过滤空字符串）
  const uniqueValues = Array.from(new Set(values.filter(v => v && v !== '')));

  // 兜底：主办人 必是 经办人之一
  // ① 当前有主办人：强制把 sponsor 注入 uniqueValues（即使缺也不补回其他已删除项，保持用户意图）
  const sponsor = selectedSponsor.value;
  if (sponsor && !uniqueValues.includes(sponsor)) {
    uniqueValues.push(sponsor);
  }

  selectedParticipants.value = uniqueValues;
}

/**
 * 20260802-重做：主办人 × 移除按钮——**真删除**候选人员。
 *
 * 行为：
 *  1. 清空 selectedSponsor（如果该 userId 正是当前主办人）；
 *  2. 从 `stepConfig.sponsorsOffice` 候选列表中**永久删除**该 userId；
 *  3. 兜底体验：sponsorsOffice 还有其他候选时，自动选**第一个**为新主办人，
 *     并同步把他加入经办人（复用 handleSponsorToggle 走"主办人→自动加入经办人"逻辑）。
 *
 * 注意：经办人列表中"被移除的主办人"会自动随 disabled 解除，**保留**在经办人里，
 *       用户后续可手动取消他的经办人位置。
 */
function removeSponsor(userId: string) {
  if (!userId) return;
  const uid = String(userId);

  // 1. 清空当前主办人（如果是）
  if (selectedSponsor.value === uid) {
    selectedSponsor.value = '';
  }
  // 同时从 selectedParticipants 中去掉他（避免被 disabled 锁死）
  selectedParticipants.value = selectedParticipants.value.filter(id => String(id) !== uid);

  // 2. 从 sponsorsOffice 候选列表真删除
  removeUserFromOfficeList('sponsorsOffice', uid);

  // 3. 兜底：自动选新主办人（候选列表的第一个 user）
  const remainingOffices = stepConfig.sponsorsOffice || [];
  const firstUser = remainingOffices.flatMap(o => (Array.isArray(o.childUser) ? o.childUser : []))[0];
  if (firstUser && String(firstUser.id)) {
    handleSponsorToggle(String(firstUser.id), true);
  }
}

/**
 * 20260802-重做：经办人 × 移除按钮——**真删除**候选人员。
 *
 * 行为：
 *  1. 从 `selectedParticipants` 选中数组中移除该 userId（取消勾选）；
 *  2. 从 `stepConfig.participantsOffice` 候选列表（每组的 childUser）中**永久删除**该 userId，
 *     用户无法再次通过 checkbox 选中（除非再点"添加"按钮从选人弹窗拉回）。
 *
 * 兜底：
 *  - 如果当前是主办人，禁止删除（先取消主办人身份）；
 *  - 如果删完 selectedParticipants 为空且有主办人，保留主办人（与 handleParticipantChange 一致）。
 */
function removeParticipant(userId: string) {
  if (!userId) return;
  const uid = String(userId);

  // 防御：主办人不允许 × 移除
  if (selectedSponsor.value === uid) {
    message.warning('请先取消该人员的主办人身份，再移除');
    return;
  }

  // 1. 取消勾选
  const next = selectedParticipants.value.filter(id => String(id) !== uid);
  if (next.length === 0 && selectedSponsor.value) {
    next.push(selectedSponsor.value);
  }
  selectedParticipants.value = next;

  // 2. 从候选列表 participantsOffice 中**真删除**该人员
  removeUserFromOfficeList('participantsOffice', uid);
}

/**
 * 20260802-重做：抄送人 × 移除按钮——**真删除**候选人员。
 * 与 removeParticipant 行为一致：从选中数组 + 候选列表两步同步移除。
 */
function removeCopyUser(userId: string) {
  if (!userId) return;
  const uid = String(userId);

  // 1. 取消勾选
  selectedCopyUsers.value = selectedCopyUsers.value.filter(id => String(id) !== uid);
  copyUserTouched.value = true; // 20261121-chenweihua：删除抄送候选=显式修改，最终选择生效

  // 2. 从候选列表 copyUserOffice 中真删除该人员
  removeUserFromOfficeList('copyUserOffice', uid);
}

/**
 * 20260802-新增：从 stepConfig 的某个 office 列表（sponsorsOffice / participantsOffice / copyUserOffice）中
 * 移除指定 userId，**真删除**——该用户会从候选列表里消失，UI 也不再渲染。
 *
 * 实现：
 *  - 深拷贝 officeList 避免直接改 reactive 源；
 *  - 遍历每组，过滤掉 childUser 中 id 匹配的 user；
 *  - 过滤后某组 childUser 为空 → 删除该组（避免出现"空部门"标题）；
 *  - 所有组都没人了 → 整组置空数组（前端模板会走"暂无默认XXX"提示）。
 */
function removeUserFromOfficeList(
  targetKey: 'sponsorsOffice' | 'participantsOffice' | 'copyUserOffice',
  userId: string
) {
  const currentList: OfficeGroup[] = Array.isArray((stepConfig as any)[targetKey])
    ? (stepConfig as any)[targetKey]
    : [];
  const nextList: OfficeGroup[] = currentList
    .map(office => ({
      ...office,
      childUser: Array.isArray(office.childUser)
        ? office.childUser.filter((u: UserItem) => String(u?.id) !== String(userId))
        : []
    }))
    // 空部门不要保留（视觉上不会显示空标题）
    .filter(office => Array.isArray(office.childUser) && office.childUser.length > 0);

  // 整组赋值，触发 reactive 通知
  (stepConfig as any)[targetKey] = nextList;
}

/**
 * 20260802-新增：把指定 userId 强制加入某 office 候选列表（如果不存在）。
 *
 * 应用场景：主办人 A 在 sponsorsOffice 但不在 participantsOffice 时，
 * 选中 A 为主办人需要把 A 同步到 participantsOffice 候选列表，
 * 这样 A 才能在经办人 UI 中显示（disabled 状态）。
 *
 * @param targetKey 目标列表（sponsorsOffice / participantsOffice / copyUserOffice）
 * @param user 完整的 user 对象（包含 id, name, nickName, userName 等）
 * @returns true=已添加/false=原本就存在/列表为空
 */
function ensureUserInOfficeList(targetKey: 'sponsorsOffice' | 'participantsOffice' | 'copyUserOffice', user: UserItem) {
  if (!user || user.id === undefined || user.id === null) return false;
  const uid = String(user.id);
  const currentList: OfficeGroup[] = Array.isArray((stepConfig as any)[targetKey])
    ? (stepConfig as any)[targetKey]
    : [];
  if (currentList.length === 0) {
    // 列表为空 → 创建一个"默认部门"组来容纳该用户
    (stepConfig as any)[targetKey] = [
      {
        id: `sponsor-office-${uid}`,
        name: '默认部门',
        childUser: [user]
      }
    ];
    return true;
  }
  // 检查是否已在列表里
  for (const office of currentList) {
    if (Array.isArray(office.childUser) && office.childUser.some((u: UserItem) => String(u?.id) === uid)) {
      return false; // 已存在
    }
  }
  // 不存在 → 添加到第一个部门
  const nextList = currentList.map((office, idx) => {
    if (idx === 0) {
      return {
        ...office,
        childUser: Array.isArray(office.childUser) ? [...office.childUser, user] : [user]
      };
    }
    return office;
  });
  (stepConfig as any)[targetKey] = nextList;
  return true;
}

/**
 * 处理抄送人选择变化
 * @description 抄送人允许与主办人、经办人重叠，不需要去重
 */
function handleCopyUserChange(values: string[]) {
  // 20261121-chenweihua：勾选/取消即显式修改——即使全部取消（清空=不抄送）也要让最终选择生效
  copyUserTouched.value = true;
  if (!Array.isArray(values)) {
    selectedCopyUsers.value = [];
    return;
  }
  // 去重
  selectedCopyUsers.value = Array.from(new Set(values.filter(Boolean)));
}

/**
 * 自定义上传（XHR 带进度）
 */
function handleUpload(options: {
  file: UploadFileInfo;
  onProgress: (percent: number) => void;
  onFinish: () => void;
  onError: (error: Error) => void;
}) {
  const fileObj = options.file.file as File;
  if (!fileObj) return;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(fileObj)) return;

  const formData = new FormData();
  formData.append('file', fileObj);

  const xhr = new XMLHttpRequest();
  xhr.upload.onprogress = e => {
    if (e.lengthComputable) {
      options.onProgress(Math.round((e.loaded / e.total) * 100));
    }
  };
  xhr.onload = () => {
    if (xhr.status >= 200 && xhr.status < 300) {
      try {
        const res = JSON.parse(xhr.responseText);
        if (res.code === 200 || res.code === 0) {
          message.success('上传成功');
          options.onFinish();
        } else {
          options.onError(new Error(res.msg || '上传失败'));
        }
      } catch {
        options.onError(new Error('响应解析失败'));
      }
    } else {
      options.onError(new Error('上传失败'));
    }
  };
  xhr.onerror = () => options.onError(new Error('网络错误'));
  xhr.open('POST', UPLOAD_URL);
  xhr.setRequestHeader('Authorization', getAuthorization() || '');
  xhr.send(formData);
}

/**
 * 确认提交
 * @description 提交前校验所有必填项（20261121-chenweihua 更新人员规则）：
 * 1. 必须选择下一步骤（除非流程结束或noDialog免选步骤）
 * 2. 主办人可有可无（可选）；有主办人时后端自动把主办人计入经办人之一
 * 3. 经办人必须有：主办人、经办人都未选时拦截提交，
 *    提示「流程步骤办理人（主办人或经办人）不能空」
 * 4. 如果步骤配置显示抄送人选择，可以多选
 * 5. allowSelectUser控制是否允许增删人员
 */
function handleConfirm() {
  // 流程结束无需选人，直接提交
  if (isFlowEnd.value || isSingleEndStep.value) {
    emitConfirm();
    return;
  }

  // 20261121-chenweihua：D6 —— next 模式下下一步列表为空（且不是结束标记）时禁止提交。
  // 空列表说明任务状态或流程定义异常，不能当作"流程结束"放行，提示用户排查。
  if (actionMode.value === 'next' && stepConfig.nextStepList.length === 0) {
    message.error('未获取到下一步骤信息，无法提交，请重新加载或联系管理员检查流程配置');
    return;
  }

  // 20260731-新增：noDialog 免选步骤 - 直接跳过人员选择
  if (stepConfig.noDialog) {
    emitConfirm();
    return;
  }

  // 20260731-新增：先校验"动作类型"特定的必要条件
  if (actionMode.value === 'reject' && rejectMode.value === 'source' && !previousStep.value) {
    message.warning('本步骤没有可退回的上一步，无法提交');
    return;
  }

  // 校验下一步骤
  if (!selectedStepId.value) {
    message.warning('请选择下一步骤');
    return;
  }

  // 20261121-chenweihua：主办人改为可选（可有可无），移除原「必须选择主办人」校验。
  // 有主办人时后端自动把主办人计入经办人之一，因此只选主办人也满足「经办人必须有」。

  // 校验经办人（20261121-chenweihua：主办人、经办人都未选才拦截；
  // 只选了主办人视为已有办理人，后端自动合并。showParticipant=false /
  // canAddParticipant=false 时跳过本项，由末尾兜底校验拦截）
  // 20261121-chenweihua：D6 补全——退回（reject）目标是历史步骤，办理人由后端按历史
  // 办理记录确定，弹框不展示人员选择区，本项与末尾兜底一样跳过；此前仅兜底处加了
  // reject 豁免，退回未选人时仍被本项拦截，与后端退回语义不一致。
  if (
    actionMode.value !== 'reject' &&
    stepConfig.showParticipant &&
    canAddParticipant.value &&
    selectedParticipants.value.length === 0 &&
    !selectedSponsor.value
  ) {
    message.warning('流程步骤办理人（主办人或经办人）不能空');
    return;
  }

  // 20260731-新增：校验找不到经办人时的处理策略
  // 【20260802-调整】条件从 "!allowSelectUser" 改成 "!canAddParticipant"，
  // 即"实际不允许自选"（默认人员为空且未勾选允许自选）时才走 noParticipantStrategy 兜底。
  // 20261121-chenweihua：已选主办人时视为有办理人（主办人自动是经办人之一），跳过策略阻断；
  // 提示文案统一为「流程步骤办理人（主办人或经办人）不能空」。
  // 20261121-chenweihua：D6 补全——同上，退回模式办理人由后端按历史记录确定，
  // 不走 noParticipantStrategy 阻断（error/alert 策略仅约束 next/free 目标步骤）
  if (
    actionMode.value !== 'reject' &&
    stepConfig.showParticipant &&
    !canAddParticipant.value &&
    !selectedSponsor.value
  ) {
    if (!hasAnyUser(stepConfig.participantsOffice)) {
      const strategy = stepConfig.noParticipantStrategy || 'alert';
      if (strategy === 'error') {
        message.error('流程步骤办理人（主办人或经办人）不能空，请联系管理员在流程设计器中配置');
        return;
      } else if (strategy === 'alert') {
        message.warning('流程步骤办理人（主办人或经办人）不能空，请联系管理员');
        return;
      }
      // skip: 允许跳过继续（交给末尾强制兜底校验）
    }
  }

  // ============ 目标步骤必须有办理人（强制兜底校验）============
  // 【产品规则 20261121-chenweihua】经办人必须有，主办人可有可无：
  // 主办人、经办人两者只要有一个有实际选择值就算通过（OR 逻辑），
  // 只选主办人时后端自动把主办人计入经办人之一；两者都空则拦截提交。
  // 抄送人不在校验范围内——抄送不参与办理。
  // 20261121-chenweihua：D6 —— 退回（reject）目标是历史步骤，办理人由后端按历史办理记录确定，
  // 弹框里也不展示人员选择区，故跳过本项校验；next/free 目标为用户任务步骤，必须有办理人。
  if (actionMode.value !== 'reject') {
    const hasSelectedSponsor = Boolean(selectedSponsor.value);
    const hasSelectedParticipants = Array.isArray(selectedParticipants.value) && selectedParticipants.value.length > 0;

    if (!hasSelectedSponsor && !hasSelectedParticipants) {
      message.warning('流程步骤办理人（主办人或经办人）不能空');
      return;
    }
  }

  emitConfirm();
}

/**
 * 触发确认事件
 * @description 发送选中的步骤和人员数据到父组件
 */
function emitConfirm() {
  // 校验数据有效性（防止空数据传递）
  if (!flowInfo.instId || !flowInfo.taskId) {
    message.error('流程信息不完整，无法提交');
    return;
  }

  // 构建人员数据
  const sponsor = selectedSponsor.value || '';
  const participants = Array.isArray(selectedParticipants.value)
    ? selectedParticipants.value.filter(Boolean).join(',')
    : '';
  const ccUserIds = Array.isArray(selectedCopyUsers.value) ? selectedCopyUsers.value.filter(Boolean).join(',') : '';

  emit('ok', {
    instId: flowInfo.instId,
    taskId: flowInfo.taskId,
    stepId: flowInfo.stepId,
    // 20261121-chenweihua：D6 —— 只有真结束（end 标记）才回退为 'end'；
    // 未选步骤时回传空串，由 detail.vue/后端按默认连线处理，杜绝误判结束
    nextStepId: selectedStepId.value || (isFlowEnd.value || isSingleEndStep.value ? 'end' : ''),
    sponsor,
    participants,
    ccUserIds,
    // 20261121-chenweihua：仅当用户显式动过抄送选择时，后端才以最终勾选为准（需求 1.3）
    ccUserIdsTouched: copyUserTouched.value,
    message: noticeMessage.value || '',
    opinion: opinionText.value || '',
    attachments: Array.isArray(fileList.value) ? [...fileList.value] : [],
    isFlowEnd: isFlowEnd.value || isSingleEndStep.value,
    actionType: actionMode.value,
    rejectMode: actionMode.value === 'reject' ? rejectMode.value : undefined,
    // 20260731-新增：步骤配置信息
    noDialog: stepConfig.noDialog,
    autoNextStep: stepConfig.autoNextStep,
    noParticipantStrategy: stepConfig.noParticipantStrategy
  });
  emit('update:visible', false);
}

/**
 * 取消
 */
function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}

// ==================== 暴露方法 ====================

defineExpose({ show, setAddedUsers });
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="step-selector-modal"
    style="width: 1020px; height: 680px; max-height: 85vh"
    title="选择下一步骤"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NSpin :show="loading">
      <!-- 无步骤时提示 -->
      <NAlert v-if="isFlowEnd || isSingleEndStep" type="success" title="流程即将结束">
        该流程已流转到最后一步，提交后将结束流程。
      </NAlert>

      <!-- 20260731-新增：noDialog免选步骤提示 -->
      <NAlert v-else-if="stepConfig.noDialog" type="info" title="免选步骤">
        本步骤已配置为免选步骤模式，提交后将自动按默认配置流转到下一步。
      </NAlert>

      <div v-else class="step-selector-body">
        <!--
 选择动作类型（20260731-调整：去掉"第一步："序号；20260803-调整：说明文字改为悬浮 tooltip）
             20260803-布局调整：把"下一步/退回/自由提交"三个 radio 放到"选择动作类型"标题同一行右侧，
               节省纵向空间，避免用户在首次进入时把"选择动作类型"误认为一段说明文字。 
-->
        <!-- 20261111-chenweihua：自由调转入口不显示动作类型选择，动作固定为「自由提交」 -->
        <div v-if="!freeMode" class="section">
          <div class="section-title-row">
            <div class="section-title">选择动作类型</div>
            <NTooltip placement="top" :show-arrow="true">
              <template #trigger>
                <NIcon class="section-title-hint-trigger" :size="14" aria-hidden="true">
                  <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                </NIcon>
              </template>
              决定本次提交的目标步骤范围与人员处理方式
            </NTooltip>
            <NRadioGroup
              v-model:value="actionMode"
              class="step-radio-group step-radio-group--inline action-mode-inline"
            >
              <NRadio value="next">下一步</NRadio>
              <NRadio value="reject">退回</NRadio>
              <NRadio value="free">自由提交</NRadio>
            </NRadioGroup>
          </div>
        </div>

        <!-- 第一步下半段：根据 actionMode 切换不同的步骤列表 -->
        <!-- (a) 选择下一步骤 -->
        <div v-if="actionMode === 'next'" class="section">
          <!--
 20260803-布局调整：把"选择下一步骤"标题 + 后续步骤 radio 合并到同一行，
               放不下时自动换行（flex-wrap: wrap）。
               错误/空状态 NAlert 用 section-full-row 强制独占整行，不破坏布局。 
-->
          <div class="section-title-row">
            <div class="section-title">选择下一步骤</div>
            <NTooltip placement="top" :show-arrow="true">
              <template #trigger>
                <NIcon class="section-title-hint-trigger" :size="14" aria-hidden="true">
                  <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                </NIcon>
              </template>
              列出当前任务按流程图可流转到的下一步骤（一个或多个），单选其一作为本步骤提交后的目标步骤
            </NTooltip>
            <!--
 20260803-布局细化：用一层 wrapper 接住 flex，让 NRadioGroup 自身保持 Naive UI 默认行为，
                 避免它内部的 splitor / display 规则与父级 flex 布局打架。 
-->
            <div v-if="!loadError && stepConfig.nextStepList.length > 0" class="step-radio-group--inline-title">
              <NRadioGroup v-model:value="selectedStepId" class="step-radio-group step-radio-group--flush">
                <NRadio
                  v-for="step in stepConfig.nextStepList"
                  :key="step.value"
                  :value="step.value"
                  :label="step.label"
                />
              </NRadioGroup>
            </div>
          </div>
          <!-- 20260731-调整：后端错误时显示空状态 + 错误提示，不当作可选项 -->
          <NAlert v-if="loadError" type="error" :title="loadError" class="section-full-row" />
          <!-- 20260803-新增：未报错但 nextStepList 也为空时的空状态（一般是流程已结束或极端 race condition） -->
          <template v-else-if="nextStepsLoaded && stepConfig.nextStepList.length === 0">
            <NAlert type="info" title="没有可选的下一步骤" class="section-full-row compact-alert">
              <div style="font-size: 12px; line-height: 1.6">
                可能原因：① 当前任务已结束或被回收；② 流程定义中没有可用的 UserTask；③ 接口异常。
                <div style="margin-top: 6px">
                  taskId:
                  <NText code>{{ flowInfo.taskId || '(空)' }}</NText>
                </div>
              </div>
              <NButton size="tiny" style="margin-top: 8px" @click="reloadStepData">
                <template #icon><Icon icon="ant-design:reload-outlined" aria-hidden="true" /></template>
                重新加载
              </NButton>
            </NAlert>
          </template>
        </div>

        <!-- (b) 退回：二级单选 + 联动步骤列表 -->
        <div v-else-if="actionMode === 'reject'" class="section">
          <!--
 20260803-布局调整：把"退回方式"标题 + 两个退回方式 radio 放到同一行，节省纵向空间。
               走和其他同模式一样的 section-title-row 样式。 
-->
          <div class="section-title-row">
            <div class="section-title">选择退回方式</div>
            <NTooltip placement="top" :show-arrow="true">
              <template #trigger>
                <NIcon class="section-title-hint-trigger" :size="14" aria-hidden="true">
                  <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                </NIcon>
              </template>
              选择本步骤驳回到哪个步骤：默认退回上一步，或明确指定流程前面某个审批步骤
            </NTooltip>
            <NRadioGroup v-model:value="rejectMode" class="step-radio-group step-radio-group--flush">
              <NRadio value="source">退回上一步（触发本步骤的那一步）</NRadio>
              <NRadio value="target">退回指定步（本流程前面所有审批步骤）</NRadio>
            </NRadioGroup>
          </div>

          <div v-if="rejectMode === 'source'" style="margin-top: 12px">
            <template v-if="loadingPrevious">
              <NSpin size="small" />
            </template>
            <template v-else-if="previousStep">
              <NRadioGroup v-model:value="selectedStepId" class="step-radio-group step-radio-group--inline">
                <NSpace>
                  <NRadio
                    :value="previousStep.stepId"
                    :label="`${previousStep.stepName}${previousStep.assignee ? '（办理人：' + previousStep.assignee + '）' : ''}`"
                  />
                </NSpace>
              </NRadioGroup>
            </template>
            <template v-else>
              <!-- 20260803-调整：删除左侧感叹号 icon（show-icon=false），样式更紧凑 -->
              <NAlert :show-icon="false" type="info" title="没有上一步">
                本步骤是流程的第一步，前面没有可退回的步骤。
              </NAlert>
            </template>
          </div>

          <div v-else-if="rejectMode === 'target'" style="margin-top: 12px">
            <template v-if="loadingReject">
              <NSpin size="small" />
            </template>
            <template v-else-if="rejectSteps.length > 0">
              <NRadioGroup v-model:value="selectedStepId" class="step-radio-group step-radio-group--inline">
                <NSpace>
                  <NRadio v-for="step in rejectSteps" :key="step.stepId" :value="step.stepId" :label="step.stepName" />
                </NSpace>
              </NRadioGroup>
            </template>
            <template v-else>
              <NAlert type="info" title="暂无可退回的步骤">本流程前面没有已完成的审批步骤。</NAlert>
            </template>
          </div>
        </div>

        <!-- (c) 自由提交 -->
        <div v-else-if="actionMode === 'free'" class="section">
          <!--
 20260803-布局对齐：把"自由选择步骤"标题 + Radio 组合并到同一行，
               放不下时自动换行（与 next/reject 区域一致）。 
-->
          <div class="section-title-row">
            <div class="section-title">自由选择步骤</div>
            <!-- 20260803-新增：标题旁的 ? 图标 + tooltip，hover 展示说明文字，与 next/reject 区域一致 -->
            <NTooltip placement="top" :show-arrow="true">
              <template #trigger>
                <NIcon class="section-title-hint-trigger" :size="14" aria-hidden="true">
                  <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                </NIcon>
              </template>
              列出当前流程图中所有可选的 UserTask
              步骤（不仅限于流程图直接可达的下一节点），单选其一作为本步骤提交后的目标步骤；常用于跨节点跳转或特殊审批路由。
            </NTooltip>
            <template v-if="!freeStepsLoaded || loadingAll">
              <NSpin size="small" />
            </template>
            <template v-else-if="allSteps.length > 0">
              <!--
 20260803-布局对齐：套一层 wrapper(step-radio-group--inline-title) 占剩余空间，
                   与 next/reject 区域结构保持完全一致，确保父级 .section-title-row 的
                   flex-wrap: wrap 能正确生效（步骤过多时自动换行）。 
-->
              <div class="step-radio-group--inline-title">
                <NRadioGroup v-model:value="selectedStepId" class="step-radio-group step-radio-group--flush">
                  <NRadio v-for="step in allSteps" :key="step.stepId" :value="step.stepId" :label="step.stepName" />
                </NRadioGroup>
              </div>
            </template>
          </div>
          <template v-if="freeStepsLoaded && !loadingAll && allSteps.length === 0">
            <!--
 20260731-调整：精确提示可能原因，并提供重试按钮
                 20260803-调整：freeLoadError 非空时显示具体错误信息，帮助定位"用着用着挂掉"问题 
-->
            <NAlert type="warning" title="没有可选的步骤">
              <div style="font-size: 12px; line-height: 1.6">
                <template v-if="freeLoadError">接口错误：{{ freeLoadError }}</template>
                <template v-else>
                  可能原因：① 当前任务已结束或被回收；② 流程定义中没有可用的 UserTask；③ 接口异常。
                </template>
                <div style="margin-top: 6px">
                  taskId:
                  <NText code>{{ flowInfo.taskId || '(空)' }}</NText>
                </div>
              </div>
              <NButton size="tiny" style="margin-top: 8px" @click="reloadFreeSteps">
                <template #icon><Icon icon="ant-design:reload-outlined" aria-hidden="true" /></template>
                重新加载
              </NButton>
            </NAlert>
          </template>
        </div>

        <!-- 第二步~第四步：选择主办人/经办人/抄送人（20260802-调整：任何情况都显示 3 行，+/− 按钮由 allowSelectUser 控制） -->
        <template v-if="actionMode === 'next' || actionMode === 'free'">
          <!-- 选择主办人 -->
          <div v-if="stepConfig.showSponsor" class="section">
            <div class="section-title">
              <span>选择主办人</span>
              <NTooltip placement="top" :show-arrow="true">
                <template #trigger>
                  <NIcon class="section-title-hint-trigger" :size="12" aria-hidden="true">
                    <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                  </NIcon>
                </template>
                主办理人，最多 1 人
              </NTooltip>
              <NButton
                v-if="canAddSponsor"
                size="tiny"
                type="primary"
                ghost
                style="margin-left: 8px"
                :disabled="!!selectedSponsor"
                @click="emitAddUser('sponsor')"
              >
                <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                添加
              </NButton>
            </div>
            <div v-if="hasAnyUser(stepConfig.sponsorsOffice)" class="user-office-list">
              <!--
 20260802-调整：主办人样式与经办人/抄送人保持一致（统一为 NCheckbox 列表）。
                   强约束"最终只能选 1 人"：使用单选交互（选中 A 后再点 B 会自动取消 A），
                   由 handleSponsorToggle 实现，selectedSponsor 始终只持有一个 userId。
                   注意：不能用 NCheckboxGroup（其 value 是数组，无法在多选场景下做"再次点击取消选中"的精确单选语义）。 
-->
              <div v-for="office in stepConfig.sponsorsOffice" :key="office.id" class="user-office">
                <div class="office-name">{{ office.name || '未命名部门' }}</div>
                <div class="user-list">
                  <div
                    v-for="user in office.childUser || []"
                    :key="user.id"
                    class="user-checkbox-row"
                    :class="{ 'is-selected': selectedSponsor === String(user.id) }"
                  >
                    <NCheckbox
                      :checked="selectedSponsor === String(user.id)"
                      :label="user.name || user.nickName || user.userName || '未知'"
                      style="flex: 1"
                      @update:checked="(checked: boolean) => handleSponsorToggle(String(user.id), checked)"
                    />
                    <!--
 20260802-新增：主办人 × 移除按钮——真删除候选人员（不仅取消选中）。
                     主办人强约束"必须有 1 人"——如果当前是主办人，点 × 后：
                       1. 清空 selectedSponsor
                       2. 从 sponsorsOffice 候选列表移除该 user
                       3. 如果 sponsorsOffice 还有其他人，自动选第一个为新主办人（兜底体验）
                       4. 经办人中的他保留（disabled 自动解除） 
-->
                    <!--
 20261121-chenweihua：D5 不允许自选（allowSelectUser=false）时
                         隐藏 × 移除按钮——预设人员禁止增删改，与"添加"按钮同口径。
                         勾选/取消勾选仍保留（预设默认不勾选，需用户手动点选，见 D4 设计）。 
-->
                    <NButton
                      v-if="stepConfig.allowSelectUser && selectedSponsor !== String(user.id)"
                      text
                      type="error"
                      size="tiny"
                      class="remove-btn"
                      :title="selectedSponsor === String(user.id) ? '移除该主办人候选' : '清除该候选'"
                      @click="removeSponsor(String(user.id))"
                    >
                      <template #icon><Icon icon="ant-design:close-circle-filled" aria-hidden="true" /></template>
                    </NButton>
                  </div>
                </div>
              </div>
            </div>
            <NAlert v-else type="info" :show-icon="false" class="compact-alert" style="font-size: 12px">
              暂无默认主办人{{
                canAddSponsor ? '，请点击上方"添加"按钮选择' : '（步骤未配置默认经办人，将提交至系统兜底）'
              }}
              <!-- 20260802-新增：数据为空时给出重试按钮，区分后端接口问题 vs 配置问题 -->
              <NButton v-if="canReloadFromBackend" size="tiny" style="margin-top: 6px" @click="reloadStepData">
                <template #icon><Icon icon="ant-design:reload-outlined" aria-hidden="true" /></template>
                重新加载人员配置
              </NButton>
            </NAlert>
          </div>

          <!-- 选择经办人（可选） -->
          <div v-if="stepConfig.showParticipant" class="section">
            <div class="section-title">
              <span>选择经办人</span>
              <NTooltip placement="top" :show-arrow="true">
                <template #trigger>
                  <NIcon class="section-title-hint-trigger" :size="12" aria-hidden="true">
                    <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                  </NIcon>
                </template>
                协办人员，可多选
              </NTooltip>
              <NButton
                v-if="canAddParticipant"
                size="tiny"
                type="primary"
                ghost
                style="margin-left: 8px"
                @click="emitAddUser('participant')"
              >
                <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                添加
              </NButton>
            </div>
            <!--
 20260802-修复：经办人 UI 候选列表 = participantsOffice + sponsorsOffice 合并
                 原因：当主办人 A 在 sponsorsOffice 但不在 participantsOffice 时（后端数据划分），
                 A 选中为主办人后，必须能在经办人 UI 显示（带 disabled 锁）。
                 把 sponsorsOffice 也合并进来，确保所有候选人可见。 
-->
            <div v-if="hasAnyUser(mergedParticipantCandidates)" class="user-office-list">
              <!--
 20260802-调整：经办人 checkbox 中"当前主办人"对应的项 disabled（不可人为取消）。
                   注意：变非主办人瞬间（selectedSponsor 改变）自动解除 disabled，可人为取消他的经办人位置。 
-->
              <NCheckboxGroup :value="selectedParticipants" @update:value="handleParticipantChange">
                <div v-for="office in mergedParticipantCandidates" :key="office.id" class="user-office">
                  <div class="office-name">{{ office.name || '未命名部门' }}</div>
                  <div class="user-list">
                    <div
                      v-for="user in office.childUser || []"
                      :key="user.id"
                      class="user-checkbox-row"
                      :class="{ 'is-selected': selectedParticipants.includes(String(user.id)) }"
                    >
                      <NCheckbox
                        :value="String(user.id)"
                        :label="user.name || user.nickName || user.userName || '未知'"
                        :disabled="selectedSponsor === String(user.id)"
                        style="flex: 1"
                      />
                      <!--
 20260802-新增：明显的 × 移除按钮（替代"再次点击取消"语义）。
                           已选中且不是当前主办人时显示，点击直接从 selectedParticipants 移除。
                           注：合并后这里的 × 会真删经办人候选 + 选中态（participantsOffice 来源的）。
                           sponsorsOffice 来源的人 × 不删 sponsorsOffice（那是主办人候选）。 
-->
                      <!--
 20260803-重构：X 按钮改为"始终显示"（只要不是当前主办人）。
                           语义：移除该候选（无论是否已选）。
                           - 已选时：X 等价"取消选中 + 从候选列表删除"
                           - 未选时：X 等价"清除该候选（不选中）"
                           这样候选列表里所有非主办人都有"一键移除"按钮。 
-->
                      <!-- 20261121-chenweihua：D5 不允许自选时隐藏 × 移除按钮（预设人员禁止增删改） -->
                      <NButton
                        v-if="stepConfig.allowSelectUser && selectedSponsor !== String(user.id)"
                        text
                        type="error"
                        size="tiny"
                        class="remove-btn"
                        :title="selectedParticipants.includes(String(user.id)) ? '移除该经办人' : '清除该候选'"
                        @click="removeParticipant(String(user.id))"
                      >
                        <template #icon><Icon icon="ant-design:close-circle-filled" aria-hidden="true" /></template>
                      </NButton>
                    </div>
                  </div>
                </div>
              </NCheckboxGroup>
            </div>
            <NAlert v-else type="info" :show-icon="false" class="compact-alert" style="font-size: 12px">
              暂无默认经办人{{
                canAddParticipant ? '，请点击上方"添加"按钮选择' : '（未配置默认经办人，将提交至系统兜底）'
              }}
              <NButton v-if="canReloadFromBackend" size="tiny" style="margin-top: 4px" @click="reloadStepData">
                <template #icon><Icon icon="ant-design:reload-outlined" aria-hidden="true" /></template>
                重新加载人员配置
              </NButton>
            </NAlert>
          </div>

          <!-- 选择抄送人（可选） -->
          <div v-if="stepConfig.showCopyUser" class="section">
            <div class="section-title">
              <span>选择抄送人</span>
              <NTooltip placement="top" :show-arrow="true">
                <template #trigger>
                  <NIcon class="section-title-hint-trigger" :size="12" aria-hidden="true">
                    <Icon icon="ant-design:question-circle-outlined" aria-hidden="true" />
                  </NIcon>
                </template>
                提交后通知，可多选
              </NTooltip>
              <NButton
                v-if="canAddCopy"
                size="tiny"
                type="primary"
                ghost
                style="margin-left: 8px"
                @click="emitAddUser('copy')"
              >
                <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                添加
              </NButton>
            </div>
            <div v-if="hasAnyUser(stepConfig.copyUserOffice)" class="user-office-list">
              <NCheckboxGroup :value="selectedCopyUsers" @update:value="handleCopyUserChange">
                <div v-for="office in stepConfig.copyUserOffice" :key="office.id" class="user-office">
                  <div class="office-name">{{ office.name || '未命名部门' }}</div>
                  <div class="user-list">
                    <div
                      v-for="user in office.childUser || []"
                      :key="user.id"
                      class="user-checkbox-row"
                      :class="{ 'is-selected': selectedCopyUsers.includes(String(user.id)) }"
                    >
                      <NCheckbox
                        :value="String(user.id)"
                        :label="user.name || user.nickName || user.userName || '未知'"
                        style="flex: 1"
                      />
                      <!--
 20260803-重构：X 按钮始终显示（与主办人/经办人 X 同步）。
                           语义：移除该候选（无论是否已选）。
                           - 已选时：X 等价"取消选中 + 从候选列表删除"
                           - 未选时：X 等价"清除该候选（不选中）" 
-->
                      <!-- 20261121-chenweihua：D5 不允许自选时隐藏 × 移除按钮（预设人员禁止增删改） -->
                      <NButton
                        v-if="stepConfig.allowSelectUser"
                        text
                        type="error"
                        size="tiny"
                        class="remove-btn"
                        :title="selectedCopyUsers.includes(String(user.id)) ? '移除该抄送人' : '清除该候选'"
                        @click="removeCopyUser(String(user.id))"
                      >
                        <template #icon><Icon icon="ant-design:close-circle-filled" aria-hidden="true" /></template>
                      </NButton>
                    </div>
                  </div>
                </div>
              </NCheckboxGroup>
            </div>
            <NAlert v-else type="info" :show-icon="false" class="compact-alert" style="font-size: 12px">
              暂无默认抄送人{{ canAddCopy ? '，请点击上方"添加"按钮选择' : '（未配置默认人员，无法自选）' }}
              <NButton v-if="canReloadFromBackend" size="tiny" style="margin-top: 4px" @click="reloadStepData">
                <template #icon><Icon icon="ant-design:reload-outlined" aria-hidden="true" /></template>
                重新加载人员配置
              </NButton>
            </NAlert>
          </div>
        </template>

        <!-- 通知消息 -->
        <div class="section">
          <div class="section-title">通知消息</div>
          <NInput v-model:value="noticeMessage" type="textarea" :rows="2" placeholder="填写通知消息内容..." />
        </div>

        <!-- 20261126-chenweihua：「审批意见（可选）」「附件（可选）」两个区块暂时停用，以后启用。
             启用时去掉本外层注释即可（内部原有小注释已合并到本说明，避免注释嵌套）；
             脚本中 opinionText / fileList / handleUpload 逻辑保留，隐藏期间提交传空意见、空附件，无副作用。
        <div class="section">
          <div class="section-title">审批意见（可选）</div>
          <NInput v-model:value="opinionText" type="textarea" :rows="2" placeholder="填写审批意见..." />
        </div>

        <div class="section">
          <div class="section-title">附件（可选）</div>
          <NUpload
            v-model:file-list="fileList"
            :multiple="true"
            :max="5"
            accept="image/*"
            :custom-request="handleUpload"
            :show-file-list="true"
          >
            <NButton size="small">
              <template #icon>
                <Icon icon="ant-design:upload-outlined" aria-hidden="true" />
              </template>
              上传图片附件
            </NButton>
          </NUpload>
        </div>
        -->
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.step-selector-modal :deep(.n-card__content) {
  overflow-y: auto;
  /* 20261111-chenweihua：弹窗高度固定 680px，内容区上限同步收敛到 560px，
     否则内容会顶出卡片；小屏仍以 85vh 为上限，避免超出可视区。 */
  max-height: min(calc(85vh - 140px), 560px);
  padding-top: 12px;
  padding-bottom: 12px;
}

/* 20260731-调整：缩小段与段之间的间距，避免弹窗内容过长导致 footer 出框 */
.step-selector-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color);
  margin-bottom: 2px;
}

/* 20260731-调整：去掉所有 NDivider 的上下 margin，让分割线更紧凑
   ⚠️ NModal preset=card 会 Teleport 到 body，scoped data-attribute 不会过去。
   真正的覆盖规则在下方 <style>（非 scoped）块里。 */
.step-selector-modal :deep(.n-divider),
.step-selector-modal :deep(.n-divider--no-title) {
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}

.step-radio-group {
  padding-left: 8px;
}

/* 20260803-新增：紧贴在标题和 ? 图标右侧的 radio 组（in-title-row 用），
   显式去掉左侧 8px 缩进，避免和前面 ? 图标之间出现突兀的空白。
   仅标记 .step-radio-group--flush 的 radio 命中，不会影响其他 section 里
   单独占一行的步骤 radio（继续保留 8px 缩进对齐 section 标题）。 */
.step-radio-group--flush {
  padding-left: 0 !important;
}

/* 20260731-调整：步骤列表的 radio 横向排列（NSpace 不带 vertical 即横向 + 自动换行） */
.step-radio-group--inline :deep(.n-space) {
  width: 100%;
}

.step-radio-group--inline :deep(.n-radio) {
  margin-right: 0;
}

.user-office-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-left: 8px;
}

.user-office {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.office-name {
  font-size: 13px;
  color: var(--n-text-color-3);
  font-weight: 500;
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.user-checkbox-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.user-checkbox-item:hover {
  background-color: var(--n-color-hover);
}

/* 20260802-新增：checkbox + × 按钮的横向布局容器（替代原 NCheckbox 单行） */
.user-checkbox-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.user-checkbox-row:hover {
  background-color: var(--n-color-hover);
}

.user-checkbox-row.is-selected {
  background-color: rgba(24, 160, 255, 0.06);
}

.user-checkbox-row .remove-btn {
  flex: 0 0 auto;
  margin-left: 4px;
  font-size: 18px;
  opacity: 0.55;
  transition: opacity 0.2s;
}

.user-checkbox-row .remove-btn:hover {
  opacity: 1;
  transform: scale(1.15);
}

.user-checkbox-row.is-selected .remove-btn {
  opacity: 1;
}
</style>

<!--
 20260731-新增：NModal preset=card 渲染到 body 时会跨 Teleport，
     scoped data-attribute 不会带过去，所以必须用 <style>（非 scoped）做覆盖。
     限制：只针对 .step-selector-modal 内的 .n-divider，避免污染全局。 
-->
<style>
.step-selector-modal .n-divider,
.step-selector-modal .n-divider--no-title {
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}

/* 20261111-chenweihua：主办人/经办人/抄送人的"暂无默认XX"提示条改为白底，
   不再用 NAlert 默认的浅蓝底；只作用于带 .compact-alert 的这三处，
   不影响"流程即将结束""没有可选步骤"等错误/警告提示。 */
.step-selector-modal .n-alert.compact-alert {
  background-color: var(--surface-bg-color) !important;
}

/* 20260803-新增：把"暂无默认XX" alert 压到只剩文字高度。
   覆盖 NAlert 内部 .n-alert-body / .n-alert-body__content 的默认 padding + margin。 */
.step-selector-modal .n-alert {
  padding: 2px 8px !important;
  margin: 0 !important;
  line-height: 1.6 !important;
}
.step-selector-modal .n-alert-body,
.step-selector-modal .n-alert-body--bordered {
  padding: 0 !important;
  margin: 0 !important;
  min-height: 0 !important;
}
.step-selector-modal .n-alert-body__content {
  padding: 0 !important;
  margin: 0 !important;
}
.step-selector-modal .n-alert .n-button {
  margin-top: 2px !important;
}

/* 20260803-新增：modal 内所有 NAlert 强制隐藏左侧 icon（除非模板显式写 show-icon=true）。
   避免哪个 alert 漏写 :show-icon="false" 仍显示感叹号。 */
.step-selector-modal .n-alert__icon,
.step-selector-modal div.n-alert__icon {
  display: none !important;
}
.step-selector-modal .n-alert-body {
  margin-left: 0 !important;
}
.step-selector-modal .n-alert-body--show-icon {
  padding-left: 12px !important;
}

/* 20260803-新增：让"section-title 与说明文本"横排同一行，标题左对齐，说明文字浅灰、靠左。 */
.section-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.section-title-row .section-title {
  flex-shrink: 0;
}

/* 20260803-新增：动作类型 radio 组（下一步/退回/自由提交）紧贴标题右侧、与标题垂直居中。
   重置 NRadioGroup 默认 display 为 inline-flex，并清除它自己的 margin/padding，
   否则会出现"radio 与标题中间一大段空白"的视觉问题。 */
.action-mode-inline {
  display: inline-flex !important;
  margin-left: 4px;
  align-items: center;
}
.action-mode-inline,
.action-mode-inline .n-radio-group__splitor {
  margin: 0 !important;
  padding: 0 !important;
}

/* 20260803-新增：标题行内的步骤 radio 组（选择下一步骤 / 退回指定步）。
   与上面 action-mode-inline 的区别：本组一般 step 数比较多（3-10 个），
   放不下时需要 flex-wrap 自动换行（继承自 .section-title-row 的 flex-wrap: wrap）。

   实现：
   - 外层 div(step-radio-group--inline-title) 设为 inline-flex，flex 1 1 auto 占满剩余空间，
     max-width 100% 保证不会被父容器挤出。
   - 内部的 NRadioGroup 用 Naive UI 默认渲染（display: inline-flex），不影响父级 flex-wrap。
   - flex-wrap 行为由父级 .section-title-row 决定，无需在本类重复。 */
.step-radio-group--inline-title {
  display: inline-flex !important;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 16px;
}

/* 20260803-新增：在 section-title-row 内、NAlert 必须独占整行，
   用来显示"加载失败"或"没有可选的下一步骤"等全局性提示。
   flex-basis: 100% 让它强制换行 + 100% 宽度。 */
.section-full-row {
  flex-basis: 100% !important;
  width: 100% !important;
  margin-top: 8px;
}

/* 20260803-新增：标题旁 ? 提示图标（鼠标悬停显示说明 tooltip）。
   默认灰色 45%，与 section-title 基色和谐；hover 时变蓝色并显示手型。 */
.section-title-hint-trigger {
  color: rgba(0, 0, 0, 0.45);
  cursor: help;
  transition: color 0.15s ease;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}
.section-title-hint-trigger:hover {
  color: #18a058;
}

/* 20260803-新增：disabled 状态下的 checkbox 文字保持黑色（与普通状态一致）。
   覆盖 Naive UI 默认的 var(--n-text-color-disabled) 淡灰色。 */
.step-selector-modal .n-checkbox--disabled .n-checkbox__label,
.step-selector-modal .n-checkbox.n-checkbox--disabled .n-checkbox__label,
.step-selector-modal .n-checkbox--disabled span.n-checkbox__label {
  color: rgba(0, 0, 0, 0.88) !important;
  opacity: 1 !important;
}
</style>
