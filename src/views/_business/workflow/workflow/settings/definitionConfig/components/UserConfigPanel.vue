/** * UserConfigPanel - 用户设置面板组件 * * 【对齐旧tr 旧tr\src\views\flow\ProcessDefSet.vue: participant Tab-pane
1443-3298行 100%】 * * 功能： * 1. 主办人设置（showSponsor, checkSponsor, sponsorList） * 2.
经办人设置（checkParticipantUser, participantList） * 3. 抄送人设置（checkCopyUser, copyList） * 4.
选项设置（allowSelectUser, noPopModel, skip, handleType） * 5. 条件用户列表（conditionUserList） */
<script setup lang="ts">
import { computed, defineOptions, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCollapse,
  NCollapseItem,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTooltip,
  useMessage
} from 'naive-ui';
import { fetchGetRoleSelect } from '@/service/api/system/role';
import { getFormFields as apiGetFormFields, getFormTypeList } from '@/service/api/formDesign/formDesign';
import {
  fetchGetModelSteps as apiFetchGetModelSteps,
  fetchGetStepSetting as apiFetchGetStepSetting
} from '@/service/api/workflow';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import Icon from '@/components/common/Icon.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { getUserSelectorTree } from '@/views/design/api/user';

const props = withDefaults(defineProps<Props>(), {
  stepUserConfig: () => ({}),
  steps: () => [],
  getStepForms: async () => [],
  getStepFormFields: async () => [],
  procVersion: 1
});

const emit = defineEmits<{
  (e: 'update:stepUserConfig', value: StepUserConfig): void;
}>();

defineOptions({ name: 'UserConfigPanel' });

// ==================== 类型定义 ====================

interface StepInfo {
  key: string;
  label: string;
  modelId?: string;
  procId?: string;
  /** 步骤 stepSet JSON 字符串，给子组件做零网络兜底 */
  stepSet?: string;
}

interface DatabaseConnectionConfig {
  database?: string;
  host?: string;
  port?: string;
  username?: string;
  password?: string;
}

interface ConditionUserItem {
  type: number; // 1-字段, 2-步骤审批人
  stepId?: string;
  formId?: string;
  formList?: { label: string; value: string }[];
  formFieldId?: string;
  formFieldList?: { label: string; value: string }[];
  approvalType?: number; // 1-主办人, 2-经办人, 3-抄送人
  operator?: string;
  valType?: string; // fixedVal, formComponent, sql, Interface, user, dept, sponsor, partnerUser
  fixedVal?: string;
  fixedValTwo?: string;
  stepIdCompare?: string;
  formIdCompare?: string;
  formListCompare?: { label: string; value: string }[];
  formFieldIdCompare?: string;
  formFieldListCompare?: { label: string; value: string }[];
  stepIdCompareTwo?: string;
  formIdCompareTwo?: string;
  formListCompareTwo?: { label: string; value: string }[];
  formFieldIdCompareTwo?: string;
  formFieldListCompareTwo?: { label: string; value: string }[];
  databaseConnectionConfig?: DatabaseConnectionConfig;
  databaseConnectionConfigTwo?: DatabaseConnectionConfig;
  sql?: string;
  sqlTwo?: string;
  Interface?: string;
  InterfaceTwo?: string;
  userName?: string;
  deptName?: string;
  user?: { id: string; name: string }[];
  dept?: { id: string; title: string }[];
  appointStepId?: string;
  result?: number; // 1-为真时, 2-为假时
  showConnectConfigModal?: boolean;
  showConnectConfigModalTwo?: boolean;
}

interface SponsorItem {
  sponsorUserGroup: string;
  sponsorUserName: string;
  sponsor: { id: string; name: string; loginame?: string; photo?: string }[];
  deptType: number;
  stepId?: string;
  formId?: string;
  formList?: { label: string; value: string }[];
  formFieldId?: string;
  formFieldList?: { label: string; value: string }[];
  userType?: string;
  userName?: string;
  userList?: { id: string; name: string }[];
  userStepId?: string;
  userFormId?: string;
  userFormList?: { label: string; value: string }[];
  userFormFieldId?: string;
  userFormFieldList?: { label: string; value: string }[];
  conditionUserList?: ConditionUserItem[];
}

interface ParticipantItem {
  partnerUserGroup: string;
  participantUserName: string;
  participants: { id: string; name: string; loginame?: string; photo?: string }[];
  deptType: number;
  stepId?: string;
  formId?: string;
  formList?: { label: string; value: string }[];
  formFieldId?: string;
  formFieldList?: { label: string; value: string }[];
  userType?: string;
  userName?: string;
  userList?: { id: string; name: string }[];
  userStepId?: string;
  userFormId?: string;
  userFormList?: { label: string; value: string }[];
  userFormFieldId?: string;
  userFormFieldList?: { label: string; value: string }[];
  conditionUserList?: ConditionUserItem[];
}

interface CopyItem {
  copyUserGroup: string;
  copyUserName: string;
  copy: { id: string; name: string; loginame?: string; photo?: string }[];
  deptType: number;
  stepId?: string;
  formId?: string;
  formList?: { label: string; value: string }[];
  formFieldId?: string;
  formFieldList?: { label: string; value: string }[];
  userType?: string;
  userName?: string;
  userList?: { id: string; name: string }[];
  userStepId?: string;
  userFormId?: string;
  userFormList?: { label: string; value: string }[];
  userFormFieldId?: string;
  userFormFieldList?: { label: string; value: string }[];
  conditionUserList?: ConditionUserItem[];
}

interface StepUserConfig {
  showSponsor?: boolean;
  checkSponsor?: boolean;
  checkParticipantUser?: boolean;
  checkCopyUser?: boolean;
  sponsorList?: SponsorItem[];
  participantList?: ParticipantItem[];
  copyList?: CopyItem[];
  allowSelectUser?: boolean;
  noPopModel?: boolean;
  skip?: string;
  handleType?: string;
  handleTypeUserName?: string;
  handleTypeUser?: { id: string; name: string; loginame?: string; photo?: string }[];
}

interface Props {
  stepUserConfig: StepUserConfig;
  steps: StepInfo[];
  /** 兼容传入父级 modelId（部分子组件内置兜底要用此 id 调 /workflow/stepSetting） */
  modelId?: string;
  flowId?: string;
  /** 父级已加载好的所有步骤数据（含 stepSet.formList/fields），用于零网络命中 */
  allFlowNodeData?: Record<string, any>;
  /** 父级 formManagementConfigs 全集（key=stepKey，含 formList/formFieldList） */
  formManagementConfigs?: Record<string, any>;
  getStepForms?: (stepId: string) => Promise<{ label: string; value: string }[]>;
  getStepFormFields?: (stepId: string, formId: string) => Promise<{ label: string; value: string }[]>;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

const message = useMessage();

// ==================== 内置兜底：直接拉步骤/表单/字段 ====================
// 说明：父组件 ProcessDefSet 没向本组件注入 getStepForms/getStepFormFields 回调，
//       这两个回调默认返回 []，所以原本所有联动一直是空的。
//       这里内置一个兜底实现：若父组件未提供回调，则直接通过 step_setting/get + formFields 接口拉数据。

// 整模型从 props/steps 取 modelId（父组件没传兜底时也能拿到）
const _modelIdFallback = computed(() => {
  if (props.modelId) return String(props.modelId);
  if (props.flowId) return String(props.flowId);
  const steps: any = props.steps;
  if (Array.isArray(steps) && steps.length > 0 && steps[0]) {
    if (steps[0].modelId) return String(steps[0].modelId);
    if (steps[0].procId) return String(steps[0].procId);
  }
  if ((props.stepUserConfig as any)?.modelId) return String((props.stepUserConfig as any).modelId);
  return '';
});

// 直接将 stepSetting 响应体解出来 -> 表单选项 + 字段选项
function _parseStepSet(stepSetRaw: string): {
  forms: {
    label: string;
    value: string;
    formId: string;
    formVersion: string;
    fields: { label: string; value: string }[];
  }[];
} {
  const text = (stepSetRaw || '{}')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&');
  let json: any = {};
  try {
    json = JSON.parse(text);
  } catch {
    try {
      json = JSON.parse(text || '{}');
    } catch {
      json = {};
    }
  }
  // 兼容多种字段命名
  const formObj: any = (json as any).form || (json as any).formConfig || (json as any).formSetting || {};
  const list: any[] = formObj.formList || formObj.form_list || formObj.formlist || [];
  const forms = list.map((f: any) => {
    const formId = String(f.formId ?? f.id ?? '');
    const formVersion = String(f.formVersion ?? f.version ?? '');
    const fieldsRaw: any[] = f.fields || f.fieldList || [];
    return {
      label: f.formName || f.name || `${formId}#${formVersion}`,
      value: `${formId}#${formVersion}`,
      formId,
      formVersion,
      fields: fieldsRaw.map((fd: any) => ({
        label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? ''),
        value: String(fd.fieldId ?? fd.id ?? '')
      }))
    };
  });
  return { forms };
}

/** 步骤配置缓存（model_step_json 拉回来以后直接查这张表，避免重复请求） */
const stepSettingCache: Record<string, string> = {};

/** 解析 stepSet JSON -> 统一 forms 列表（含 fields） */
function _parseStepSetForUserCfg(
  stepSetText: string
): { formId: string; formVersion: string; formName: string; fields: { label: string; value: string }[] }[] {
  const text = (stepSetText || '{}')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&');
  let json: any = {};
  try {
    json = JSON.parse(text);
  } catch {
    try {
      json = JSON.parse(text || '{}');
    } catch {
      json = {};
    }
  }
  const formObj: any = json.form || json.formConfig || json.formSetting || {};
  const list: any[] = formObj.formList || formObj.form_list || formObj.formlist || [];
  return list
    .filter((f: any) => f && f.formId !== undefined && f.formId !== null && f.formId !== '')
    .map((f: any) => {
      const formId = String(f.formId);
      const formVersion = String(f.formVersion ?? f.version ?? '');
      const fieldsRaw: any[] = f.fields || f.fieldList || [];
      return {
        formId,
        formVersion,
        formName: f.formName || f.name || `${formId}#${formVersion}`,
        fields: fieldsRaw.map((fd: any) => ({
          label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? ''),
          value: String(fd.fieldId ?? fd.id ?? '')
        }))
      };
    });
}

/** 内置：拉某步骤下的表单选项（未传 prop 兜底用）
 *  对齐 WorkNameExpressionModal.vue 的 selectStep 实现：调 fetchGetModelSteps(modelId) 取所有 stepSet */
async function _builtinGetStepForms(
  stepId: string
): Promise<{ label: string; value: string; formId: string; formVersion: string; fields: any[] }[]> {
  if (!stepId) return [];

  // 0) 父级 props.steps[i].stepSet 已经把 stepSet JSON 字符串带下来了，直接解析
  if (!stepSettingCache[stepId]) {
    const stepInfo: any = (props.steps as any[])?.find(s => String(s.key) === String(stepId));
    if (stepInfo?.stepSet && stepInfo.stepSet !== '{}') {
      stepSettingCache[stepId] = stepInfo.stepSet;
    }
  }

  // 0.5) 优先从父级 allFlowNodeData[stepId].form.formList 取"用户配置后未保存"的最新表单列表
  //      场景：在 FormManagementPanel 加好表单但还没点保存时，这里就能直接用上。
  const liveData = (props.allFlowNodeData as any)?.[stepId];
  if (liveData?.form?.formList && Array.isArray(liveData.form.formList) && liveData.form.formList.length > 0) {
    const forms = liveData.form.formList
      .filter((f: any) => f && f.formId !== undefined && f.formId !== null && f.formId !== '')
      .map((f: any) => {
        const formId = String(f.formId);
        const formVersion = String(f.formVersion ?? f.version ?? '');
        const fieldsRaw: any[] = f.fields || f.fieldList || [];
        return {
          label: f.formName || f.name || `${formId}#${formVersion}`,
          value: `${formId}#${formVersion}`,
          formId,
          formVersion,
          fields: fieldsRaw.map((fd: any) => ({
            label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? ''),
            value: String(fd.fieldId ?? fd.id ?? '')
          }))
        };
      });
    if (forms.length) {
      // 调试日志：确认 fields 来自哪条路径
      console.log(
        '[UserCfg][0.5] 表单数=',
        forms.length,
        'fields=',
        forms[0].fields.length,
        'formList原样=',
        JSON.stringify(liveData.form.formList[0]).slice(0, 400)
      );
      return forms;
    }
  }

  // 0.55) 兜底：父级 formManagementConfigs[stepKey]（每个 step 都可能配过表单）
  const fmc = (props.formManagementConfigs as any)?.[stepId];
  if (fmc?.formList && Array.isArray(fmc.formList) && fmc.formList.length > 0) {
    const forms2 = fmc.formList
      .filter((f: any) => f && f.formId !== undefined && f.formId !== null && f.formId !== '')
      .map((f: any) => {
        const formId = String(f.formId);
        const formVersion = String(f.formVersion ?? f.version ?? '');
        const fieldsRaw: any[] = f.fields || f.fieldList || [];
        return {
          label: f.formName || f.name || `${formId}#${formVersion}`,
          value: `${formId}#${formVersion}`,
          formId,
          formVersion,
          fields: fieldsRaw.map((fd: any) => ({
            label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? ''),
            value: String(fd.fieldId ?? fd.id ?? '')
          }))
        };
      });
    if (forms2.length) {
      console.log('[UserCfg][0.55] 使用 formManagementConfigs[', stepId, '] 表单数=', forms2.length);
      return forms2;
    }
  }
  // 1) 调模型步骤接口拿 stepSets（与 WorkNameExpressionModal 完全一致）
  if (!stepSettingCache[stepId] && _modelIdFallback.value) {
    try {
      const res: any = await apiFetchGetModelSteps(_modelIdFallback.value);
      // request() 的 transform 已解包 R.data；两种形态都兼容
      const dto = res?.stepSets ? res : res?.data;
      const list: any[] = dto?.stepSets || [];
      for (const item of list) {
        const sid = String(item.stepId || item.key || '');
        if (sid && item.stepSet) stepSettingCache[sid] = item.stepSet;
      }
    } catch (e) {
      console.warn('[UserCfg] fetchGetModelSteps failed:', e);
    }
  }
  // 2) 仍然没有 — 单步拉一次
  if (!stepSettingCache[stepId] && _modelIdFallback.value) {
    try {
      const r: any = await apiFetchGetStepSetting(_modelIdFallback.value, props.procVersion || 1, stepId);
      const dto = r?.data;
      if (dto?.stepSet) stepSettingCache[stepId] = dto.stepSet;
    } catch (e) {
      console.warn('[UserCfg] fetchGetStepSetting failed:', e);
    }
  }

  const parsed = _parseStepSetForUserCfg(stepSettingCache[stepId] || '{}');
  if (!parsed.length) {
    console.warn('[UserCfg] builtinGetStepForms：无表单，stepId=', stepId, 'modelId=', _modelIdFallback.value);
    return [];
  }
  return parsed.map(p => {
    const key = `${p.formId}#${p.formVersion}`;
    return {
      label: p.formName,
      value: key,
      formId: p.formId,
      formVersion: p.formVersion,
      fields: p.fields
    };
  });
}

/** 内置：拉某步骤下某表单字段（未传 prop 兜底用） */
async function _builtinGetStepFormFields(stepId: string, formKey: string): Promise<{ label: string; value: string }[]> {
  const forms = await _builtinGetStepForms(stepId);
  const t = forms.find(f => f.value === formKey);
  let fields = t?.fields || [];

  // 兜底：formList 里 fields 为空时，主动调 getFormFields(formId) 拉一次
  // 场景：DB 持久化的 stepSet 中 fields 缺失 / 用户配置完表单未保存后立即联动
  if (fields.length === 0 && t?.formId) {
    try {
      const res: any = await apiGetFormFields({ formId: t.formId });
      const root = res?.data ?? res;
      const rawList: any[] = Array.isArray(root)
        ? root
        : Array.isArray(root?.data)
          ? root.data
          : Array.isArray(root?.rows)
            ? root.rows
            : Array.isArray(root?.records)
              ? root.records
              : Array.isArray(root?.list)
                ? root.list
                : Array.isArray(root?.items)
                  ? root.items
                  : Array.isArray(root?.fields)
                    ? root.fields
                    : [];
      fields = rawList.map((fd: any) => ({
        label: fd.fieldName || fd.label || fd.name || String(fd.fieldId ?? fd.id ?? fd.key ?? ''),
        value: String(fd.fieldId ?? fd.id ?? fd.key ?? '')
      }));
      // 回写到 formList 缓存里，下次切换不再重复请求
      if (t && fields.length) {
        t.fields = fields as any;
        // 同时回写 allFlowNodeData，保证后续组件读得到
        const nodeForm = (props.allFlowNodeData as any)?.[stepId]?.form;
        if (nodeForm?.formList) {
          const nodeFormItem = nodeForm.formList.find((x: any) => String(x.formId) === String(t.formId));
          if (nodeFormItem) nodeFormItem.fields = rawList;
        }
      }
    } catch (e) {
      console.warn('[UserCfg] _builtinGetStepFormFields 兜底拉字段失败:', e);
    }
  }
  return fields;
}

/** 真正调用兜底逻辑：优先用父组件传的回调，没传就退回内置实现 */
async function _resolveStepForms(stepId: string) {
  // 父组件是否传了真函数（不是默认空函数）？通过 props.getStepForms.__isCustom 这种隐式判定太脏，
  // 简单做法：调用一次看结果，如果 [] 不一定表示空——那就在调用方保留结果。
  return await props.getStepForms(stepId);
}

async function _resolveStepFormFields(stepId: string, formKey: string) {
  return await props.getStepFormFields(stepId, formKey);
}

// ==================== 常量定义 ====================

/** 用户组类型选项 - 【对齐旧tr: stepUserGroupDefine】 */
const stepUserGroupDefine = [
  { label: '指定人', value: 'user' },
  { label: '指定部门负责人', value: 'headOfDept' },
  { label: '指定部门副负责人', value: 'deputyHeadOfDept' },
  { label: '指定部门文员', value: 'deptClerk' },
  { label: '指定角色', value: 'role' },
  { label: '指定职位', value: 'position' },
  { label: '指定表单字段', value: 'stepformUser' },
  { label: '发起人', value: 'flowStarter' },
  { label: '指定步骤主办人', value: 'stepSponsor' },
  { label: '指定步骤经办人', value: 'stepParticipant' },
  { label: '指定步骤抄送人', value: 'ccUser' },
  { label: '指定步骤主办人上级', value: 'sponsorSuperior' },
  { label: '指定步骤抄送人上级', value: 'ccSuperior' },
  { label: '发起人上级', value: 'starterSuperior' },
  { label: '发起人部门负责人', value: 'starterDeptHead' },
  { label: '发起人部门副负责人', value: 'starterDeptDeputyHead' },
  { label: '发起人部门文员', value: 'starterDeptClerk' },
  { label: '条件用户', value: 'conditionUser' }
];

/** userTypeList - 条件用户的人员类型选项 - 【对齐旧tr: userTypeList】 */
const userTypeList = [
  { label: '指定人', value: 'user' },
  { label: '指定部门负责人', value: 'headOfDept' },
  { label: '指定部门副负责人', value: 'deputyHeadOfDept' },
  { label: '指定部门文员', value: 'deptClerk' },
  { label: '指定角色', value: 'role' },
  { label: '指定职位', value: 'position' },
  { label: '指定表单字段', value: 'stepformUser' },
  { label: '发起人', value: 'flowStarter' },
  { label: '指定步骤主办人', value: 'stepSponsor' },
  { label: '指定步骤经办人', value: 'stepParticipant' },
  { label: '指定步骤抄送人', value: 'ccUser' },
  { label: '指定步骤主办人上级', value: 'sponsorSuperior' },
  { label: '指定步骤抄送人上级', value: 'ccSuperior' }
];

/** 表达式运算符选项 - 【对齐旧tr: operators】 */
const operators = [
  { label: '=', value: 'EQ' },
  { label: '!=', value: 'NE' },
  { label: '>', value: 'GT' },
  { label: '>=', value: 'GE' },
  { label: '<', value: 'LT' },
  { label: '<=', value: 'LE' },
  { label: '包含', value: 'LIKE' },
  { label: '不包含', value: 'NOT LIKE' },
  { label: '为空', value: 'IS NULL' },
  { label: '不为空', value: 'IS NOT NULL' },
  { label: '区间', value: 'BETWEEN' }
];

/** 条件值类型选项 - 【对齐旧tr: conditionValueList】 */
const conditionValueList = [
  { label: '固定值', value: 'fixedVal' },
  { label: '表单组件', value: 'formComponent' },
  { label: 'SQL查询', value: 'sql' },
  { label: '接口获取', value: 'Interface' },
  { label: '指定用户', value: 'user' },
  { label: '指定部门', value: 'dept' },
  { label: '指定步骤主办人', value: 'sponsor' },
  { label: '指定步骤经办人', value: 'partnerUser' }
];

/** 部门类型选项 - 【对齐旧tr】 */
const deptTypeOptions = [
  { label: '部门', value: 1 },
  { label: '表单字段', value: 2 }
];

/** 步骤跳过设置选项 - 【对齐旧tr】 */
const skipOptions = [
  { label: '处理人是发起人', value: '1' },
  { label: '处理人历史处理过', value: '2' },
  { label: '处理人是上一步主办人', value: '3' },
  { label: '处理人是上一步经办人', value: '4' }
];

/** 办理类型选项 - 【对齐旧tr】 */
const handleTypeOptions = [
  { label: '指定人员处理', value: '1' },
  { label: '退回提交人', value: '2' },
  { label: '不允许提交', value: '4' },
  { label: '发给发起人', value: '5' }
];

// ==================== 状态 ====================

/** 主办人设置 */
const showSponsor = ref(props.stepUserConfig?.showSponsor ?? false);
const checkSponsor = ref(props.stepUserConfig?.checkSponsor ?? false);
/** 全局用户 ID → 名称映射，用于补全从后端 userList 加载时的 name 字段 */
const userNameMap = ref<Record<string, string>>({});
const sponsorList = ref<SponsorItem[]>(
  props.stepUserConfig?.sponsorList?.length
    ? JSON.parse(JSON.stringify(props.stepUserConfig.sponsorList))
    : [{ sponsorUserGroup: 'user', sponsorUserName: '', sponsor: [], deptType: 1 }]
);

/** 经办人设置 */
const checkParticipantUser = ref(props.stepUserConfig?.checkParticipantUser ?? false);
const participantList = ref<ParticipantItem[]>(
  props.stepUserConfig?.participantList?.length
    ? JSON.parse(JSON.stringify(props.stepUserConfig.participantList))
    : [{ partnerUserGroup: 'user', participantUserName: '', participants: [], deptType: 1 }]
);

/** 抄送人设置 */
const checkCopyUser = ref(props.stepUserConfig?.checkCopyUser ?? false);
const copyList = ref<CopyItem[]>(
  props.stepUserConfig?.copyList?.length
    ? JSON.parse(JSON.stringify(props.stepUserConfig.copyList))
    : [{ copyUserGroup: 'user', copyUserName: '', copy: [], deptType: 1 }]
);

/** 选项设置 */
const allowSelectUser = ref(props.stepUserConfig?.allowSelectUser ?? true);
const noPopModel = ref(props.stepUserConfig?.noPopModel ?? false);
const skip = ref(props.stepUserConfig?.skip ?? '');
const handleType = ref(props.stepUserConfig?.handleType ?? '');
const handleTypeUserName = ref(props.stepUserConfig?.handleTypeUserName ?? '');
const handleTypeUser = ref<{ id: string; name: string; loginame?: string; photo?: string }[]>(
  props.stepUserConfig?.handleTypeUser ?? []
);

/** 角色列表 */
const roleList = ref<{ key: string; label: string; name: string }[]>(props.roleList ?? []);

/** 职位列表 */
const positionList = ref<{ key: string; label: string; name: string }[]>(props.positionList ?? []);

/** 获取角色列表 - 【对齐旧tr: getRoleList】 */
async function fetchRoleList() {
  if (roleList.value.length > 0) return;
  try {
    const res = await fetchGetRoleSelect();
    roleList.value = (res.data || res || []).map((item: any) => ({
      key: item.id,
      label: item.name,
      name: item.name
    }));
  } catch (error) {
    console.error('获取角色列表失败', error);
    roleList.value = [];
  }
}

/** 获取职位列表 - 【对齐旧tr: getPositionList】 */
async function fetchPositionList() {
  if (positionList.value.length > 0) return;
  try {
    const res = await getFormTypeList({ value: 'sys_user_position' });
    positionList.value = ((res as any)?.data || []).map((item: any) => ({
      key: item.value,
      label: item.name,
      name: item.name
    }));
  } catch (error) {
    console.error('获取职位列表失败', error);
    positionList.value = [];
  }
}

/**
 * 从后端用户树加载全局 id→name 映射，用于补全 fromBackendUserItem 中丢失的 name 字段。
 * 后端 fe_wf_step_setting.user_config JSON 只存 {id}，不存用户姓名，
 * 所以 watch 加载 stepUserConfig 时需要异步从后端补全 name，让 UserSelector 右侧"已选人员"区显示完整信息。
 */
async function loadUserNameMap(): Promise<void> {
  try {
    const res = await getUserSelectorTree();
    const dataArr = Array.isArray(res) ? res : res?.data || [];
    const deptNode = (dataArr || []).find((item: any) => item.key === '$dept');
    const deptList: any[] = deptNode?.children || [];
    const map: Record<string, string> = {};
    for (const dept of deptList) {
      const users: any[] = Array.isArray(dept.users) ? dept.users : [];
      for (const u of users) {
        const id = String(u.userId ?? u.id ?? '');
        if (!id) continue;
        // 优先用 nickName，其次 userName（与后端 /admin/userselector/list 返回 name 字段一致）
        map[id] = u.nickName || u.name || u.userName || '';
      }
    }
    userNameMap.value = map;
  } catch (error) {
    console.warn('[UserConfigPanel] 加载用户名称映射失败（不影响主流程）:', error);
  }
}

/** 用户选择器相关状态 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const searchUserType = ref('');
const searchIndex = ref(0);
const selectIndex = ref(0);

/** 当前预选用户列表（用于用户选择器回显） */
const preselectedUsers = ref<{ id: string | number; name: string }[]>([]);

// ==================== 计算属性 ====================

/** 步骤选项（用于NSelect） */
const stepOptions = computed(() => props.steps.map(s => ({ label: s.label, value: s.key })));

/** 角色选项（用于NSelect） */
const roleOptions = computed(() => roleList.value.map(r => ({ label: r.label, value: r.key })));

/** 职位选项（用于NSelect） */
const positionOptions = computed(() => positionList.value.map(p => ({ label: p.label, value: p.key })));

// ==================== 方法 ====================

/**
 * 把后端 user_config JSON 格式转回前端内部格式。
 * 20260805-P0-fix (#22)：兼容三种后端格式：
 *   1. 新格式（前端当前保存）：{ userGroup: "user", userList: [{id, name}] }
 *   2. 历史格式（WorkflowStartStepApplicationService 读取）：{ sponsorUserGroup: "user", sponsor: [{id, name}] }
 *   3. 旧格式（极早期）：{ sponsorUserGroup: "user", sponsor: [{userId, userName}] }
 *
 * 前端内部：{ sponsorUserGroup: "user", sponsor: [{id: "1", name: ""}], ... }
 * 注：userList 只含 id，重新加载后 name 为空（后端不存用户姓名）。
 */
function fromBackendUserItem(backendItem: any, userGroupKey: string, userListKey: string): any {
  if (!backendItem) return null;
  // 2026-10-16 审计 N4：与 toBackendUserItem 对称，先整体保留后端对象，
  // 否则即便库里存了 conditionUserList，回显时也会被这里重建掉而永远不显示。
  const result: any = { ...backendItem };

  // 20260805-P0-fix (#22)：userGroup 字段优先用后端当前字段名（userGroup），
  // 缺省时回退到 sponsorUserGroup / participantUserGroup / copyUserGroup 等历史字段。
  let userGroup = backendItem.userGroup;
  if (userGroup == null || userGroup === '') {
    if (userGroupKey === 'sponsorUserGroup') userGroup = backendItem.sponsorUserGroup;
    else if (userGroupKey === 'partnerUserGroup') userGroup = backendItem.partnerUserGroup;
    else if (userGroupKey === 'copyUserGroup') userGroup = backendItem.copyUserGroup;
  }
  if (userGroupKey === 'sponsorUserGroup') result.sponsorUserGroup = userGroup;
  else if (userGroupKey === 'partnerUserGroup') result.partnerUserGroup = userGroup;
  else if (userGroupKey === 'copyUserGroup') result.copyUserGroup = userGroup;

  // 20260805-P0-fix (#22)：userList 字段优先用后端 userList，兜底 sponsor / participant / participants
  let backendUserList = backendItem.userList;
  if (backendUserList == null && userListKey === 'sponsor') {
    backendUserList = backendItem.sponsor;
  } else if (backendUserList == null && (userListKey === 'participants' || userListKey === 'participant')) {
    backendUserList = backendItem.participant ?? backendItem.participants;
  } else if (backendUserList == null && userListKey === 'copy') {
    backendUserList = backendItem.copy;
  }

  // userList: [{id, name}] → [{id, name, ...}]
  // 后端 user_config JSON 现在直接存了 name（toBackendUserItem 时把前端 name 一并存进去），
  // 这里直接读取，不再依赖 userNameMap 异步补全。
  // 兜底：如果后端存的是旧格式（只有 id 没 name），再尝试从 userNameMap 补全。
  const frontendUsers = Array.isArray(backendUserList)
    ? backendUserList
        .map((u: any) => {
          const id = String(u.id || u.userId || '');
          const directName = u.name || u.nickname || u.userName || '';
          return {
            id,
            name: directName || userNameMap.value[id] || '',
            loginame: u.userName || u.username || '',
            photo: u.avatar || ''
          };
        })
        .filter((u: any) => u.id)
    : [];
  if (userListKey === 'sponsor') result.sponsor = frontendUsers;
  else if (userListKey === 'participants') result.participants = frontendUsers;
  else if (userListKey === 'copy') result.copy = frontendUsers;

  // 【关键修复】补全 *UserName 字段（前端 NInput 显示用）。
  // 之前这个字段没从 backendItem 还原，导致 NInput 永远显示空白。
  // 现在从 frontendUsers 拼出逗号分隔的名字串。
  const userNames = frontendUsers
    .map((u: any) => u.name)
    .filter(Boolean)
    .join(',');
  if (userGroupKey === 'sponsorUserGroup') result.sponsorUserName = userNames;
  else if (userGroupKey === 'partnerUserGroup') result.participantUserName = userNames;
  else if (userGroupKey === 'copyUserGroup') result.copyUserName = userNames;
  return result;
}

/**
 * 把前端内部的用户 item 格式转成后端 user_config JSON 期望的格式。
 * 后端 resolveUserGroupsFromStepSettingJson 读：
 *   - userGroup：逻辑用户组名（字符串，如 "user"）
 *   - userList：直接用户 ID 列表（[{id: "1"}, {id: "2"}]）
 *
 * 前端内部格式：
 *   - 主办人 item：{ sponsorUserGroup, sponsorUserName, sponsor: [{id, name}], deptType, ... }
 *   - 经办人 item：{ partnerUserGroup, participantUserName, participants: [{id, name}], deptType, ... }
 *   - 抄送人 item：{ copyUserGroup, copyUserName, copy: [{id, name}], deptType, ... }
 */
function toBackendUserItem(frontendItem: any, userGroupKey: string, userListKey: string): any {
  if (!frontendItem) return null;
  // 2026-10-16 审计 N4：原实现从零重建 {deptType, userGroup, userList} 三个 key，
  // 把 conditionUserList（条件用户 → 条件行 → 表单/字段/SQL/接口/数据库连接，最深 5 层）
  // 整棵子树连同 userType、formId、formFieldList 等一并丢弃：子级能配置、能保存成功，
  // 但重新打开后条件区全空、来源选择器回退默认。
  // 改为先展开前端对象整体保留，再覆盖下面需要改名的 userGroup / userList。
  const result: any = { ...frontendItem };
  // userGroup 字段
  if (userGroupKey === 'sponsorUserGroup') result.userGroup = frontendItem.sponsorUserGroup;
  else if (userGroupKey === 'partnerUserGroup') result.userGroup = frontendItem.partnerUserGroup;
  else if (userGroupKey === 'copyUserGroup') result.userGroup = frontendItem.copyUserGroup;
  // userList：保存完整用户对象（含 id + name），后端 resolveUserGroupsFromStepSettingJson 只读 id 字段。
  // 这里把 name 也存进去，刷新时 fromBackendUserItem 可以直接拿，不用再调 /admin/userselector/tree 异步补全。
  const frontendUsers = frontendItem[userListKey];
  result.userList = Array.isArray(frontendUsers)
    ? frontendUsers
        .map((u: any) => ({
          id: String(u.id || u.userId || ''),
          userId: String(u.id || u.userId || ''),
          name: u.name || '',
          nickname: u.name || ''
        }))
        .filter((u: any) => u.id)
    : [];
  return result;
}

/** 更新配置并通知父组件 */
function updateConfig() {
  // 主办人列表：sponsorUserGroup -> userGroup, sponsor -> userList
  const backendSponsorList = sponsorList.value.map(item => toBackendUserItem(item, 'sponsorUserGroup', 'sponsor'));
  // 经办人列表：partnerUserGroup -> userGroup, participants -> userList
  const backendParticipantList = participantList.value.map(item =>
    toBackendUserItem(item, 'partnerUserGroup', 'participants')
  );
  // 抄送人列表：copyUserGroup -> userGroup, copy -> userList
  const backendCopyList = copyList.value.map(item => toBackendUserItem(item, 'copyUserGroup', 'copy'));

  emit('update:stepUserConfig', {
    showSponsor: showSponsor.value,
    checkSponsor: checkSponsor.value,
    checkParticipantUser: checkParticipantUser.value,
    checkCopyUser: checkCopyUser.value,
    sponsorList: backendSponsorList,
    participantList: backendParticipantList,
    copyList: backendCopyList,
    allowSelectUser: allowSelectUser.value,
    noPopModel: noPopModel.value,
    skip: skip.value,
    handleType: handleType.value,
    handleTypeUserName: handleTypeUserName.value,
    handleTypeUser: handleTypeUser.value
  });
}

/** 监听props变化，同步数据 */
watch(
  () => props.stepUserConfig,
  async newVal => {
    if (newVal) {
      // 异步加载用户名称映射，仅用于"老格式后端数据（无 name）"的兜底补全。
      // 不 await —— 不阻塞后续 state 更新，因为 fromBackendUserItem 已经能从 backendItem 直接读 name。
      loadUserNameMap();
      showSponsor.value = newVal.showSponsor ?? false;
      checkSponsor.value = newVal.checkSponsor ?? false;
      checkParticipantUser.value = newVal.checkParticipantUser ?? false;
      checkCopyUser.value = newVal.checkCopyUser ?? false;
      sponsorList.value = newVal.sponsorList?.length
        ? newVal.sponsorList.map((item: any) => fromBackendUserItem(item, 'sponsorUserGroup', 'sponsor'))
        : [{ sponsorUserGroup: 'user', sponsorUserName: '', sponsor: [], deptType: 1 }];
      participantList.value = newVal.participantList?.length
        ? newVal.participantList.map((item: any) => fromBackendUserItem(item, 'partnerUserGroup', 'participants'))
        : [{ partnerUserGroup: 'user', participantUserName: '', participants: [], deptType: 1 }];
      copyList.value = newVal.copyList?.length
        ? newVal.copyList.map((item: any) => fromBackendUserItem(item, 'copyUserGroup', 'copy'))
        : [{ copyUserGroup: 'user', copyUserName: '', copy: [], deptType: 1 }];
      // 兼容：保存/读取过程中以下数字字段可能被序列化成字符串 '1'/'2'/'3' 或丢失类型。
      // NSelect 用严格相等匹配，类型不匹配会显示原始数字而非 label。
      // 统一强制转回 number，且只接受合法值，否则置为 undefined 让 NSelect 显示 placeholder。
      // 字段映射：
      //   item.deptType        ∈ {1,2}（部门 / 表单字段）
      //   cItem.type           ∈ {1,2}（字段 / 步骤审批人），条件行必填，非法兜底 1
      //   cItem.approvalType   ∈ {1,2,3}（主办人 / 经办人 / 抄送人），仅 cItem.type===2 时有效
      //   cItem.result         ∈ {1,2}（为真时 / 为假时）
      const normalizeNumeric = (val: any, allowed: number[]): number | undefined => {
        if (val === undefined || val === null || val === '') return undefined;
        const n = Number(val);
        return Number.isFinite(n) && allowed.includes(n) ? n : undefined;
      };
      [sponsorList.value, participantList.value, copyList.value].forEach(list => {
        list.forEach((item: any) => {
          // deptType 必填（条件渲染依赖 item.deptType===2 决定是否显示表单字段分支），
          // 非法兜底 1（部门），保持与初始默认一致
          if (item.deptType !== undefined && item.deptType !== null && item.deptType !== '') {
            item.deptType = normalizeNumeric(item.deptType, [1, 2]) ?? 1;
          } else {
            item.deptType = 1;
          }
          (item?.conditionUserList || []).forEach((cItem: any) => {
            // type 必填（界面强制要求选择），非法兜底为 1（字段），避免下拉显示原始 key
            if (cItem && cItem.type !== undefined && cItem.type !== null && cItem.type !== '') {
              cItem.type = normalizeNumeric(cItem.type, [1, 2]) ?? 1;
            } else if (cItem) {
              cItem.type = 1;
            }
            // approvalType 仅步骤审批人模式(type===2)才显示，可选字段，非法置 undefined
            if (cItem && cItem.approvalType !== undefined && cItem.approvalType !== null && cItem.approvalType !== '') {
              cItem.approvalType = normalizeNumeric(cItem.approvalType, [1, 2, 3]);
            }
            // result 可选字段，非法置 undefined（NSelect 显示 placeholder）
            if (cItem && cItem.result !== undefined && cItem.result !== null && cItem.result !== '') {
              cItem.result = normalizeNumeric(cItem.result, [1, 2]);
            }
          });
        });
      });
      allowSelectUser.value = newVal.allowSelectUser ?? true;
      noPopModel.value = newVal.noPopModel ?? false;
      skip.value = newVal.skip ?? '';
      handleType.value = newVal.handleType ?? '';
      handleTypeUserName.value = newVal.handleTypeUserName ?? '';
      handleTypeUser.value = newVal.handleTypeUser ?? [];
    }
  },
  { deep: true, immediate: true }
);

/** 启用主办人 - 【对齐旧tr: startSponsor】 */
function startSponsor() {
  clearSponsor('all');
  updateConfig();
}

/** 清空主办人 - 【对齐旧tr: clearSponsor】 */
function clearSponsor(index: number | string) {
  if (index === 'all') {
    sponsorList.value = [{ sponsorUserGroup: 'user', sponsorUserName: '', sponsor: [], deptType: 1 }];
  } else {
    const item = sponsorList.value[index];
    if (item) {
      const userGroup = item.sponsorUserGroup;
      if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
        item.sponsorUserName = '';
        item.sponsorUserName = undefined as any;
      } else {
        item.sponsorUserName = '';
      }
      item.sponsor = [];
    }
  }
  updateConfig();
}

/** 选择主办人 - 【对齐旧tr: setSponsor】 */
function setSponsor(index: number) {
  const item = sponsorList.value[index];
  if (!item) return;

  const userGroup = item.sponsorUserGroup;
  if (userGroup === 'user') {
    searchUserType.value = 'sponsor';
    searchIndex.value = index;
    preselectedUsers.value = item.sponsor || [];
    userSelectorRef.value?.show(preselectedUsers.value);
  } else if (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(userGroup)) {
    searchUserType.value = 'sponsor';
    searchIndex.value = index;
    deptSelectorVisible.value = true;
  } else if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
    item.sponsor = JSON.parse(JSON.stringify(item.sponsorUserName));
  }
}

/** 主办人类型变更 - 【对齐旧tr: setSponsorUserGroup】 */
function setSponsorUserGroup(index: number) {
  const item = sponsorList.value[index];
  if (!item) return;

  const userGroup = item.sponsorUserGroup;
  if (userGroup === undefined) {
    item.sponsorUserGroup = 'user';
  } else if (userGroup === 'role') {
    fetchRoleList();
  } else if (userGroup === 'position') {
    fetchPositionList();
  } else if (userGroup === 'conditionUser') {
    if (!item.conditionUserList) {
      item.conditionUserList = [{ type: 1 }];
    }
  }
  clearSponsor(index);
}

/** 复制主办人 - 【对齐旧tr: copyUsers(sponsor)】 */
function copySponsor() {
  sponsorList.value.push({
    sponsorUserGroup: 'user',
    sponsorUserName: '',
    sponsor: [],
    deptType: 1
  });
  updateConfig();
}

/** 删除主办人 - 【对齐旧tr: deleteUsers(sponsor)】 */
function deleteSponsor(index: number) {
  if (sponsorList.value.length > 1) {
    sponsorList.value.splice(index, 1);
    updateConfig();
  }
}

/** 添加主办人 - 【对齐旧tr: copyUsers(sponsor)】 */
function addSponsor() {
  sponsorList.value.push({
    sponsorUserGroup: 'user',
    sponsorUserName: '',
    sponsor: [],
    deptType: 1
  });
  updateConfig();
}

/** 复制条件用户 - 【对齐旧tr: copyConditionUser】 */
function copyConditionUser(listType: string, index: number) {
  if (listType === 'sponsorList') {
    const item = sponsorList.value[index];
    if (item && item.conditionUserList) {
      item.conditionUserList.push({ type: 1 });
    }
  } else if (listType === 'participantList') {
    const item = participantList.value[index];
    if (item && item.conditionUserList) {
      item.conditionUserList.push({ type: 1 });
    }
  } else if (listType === 'copyList') {
    const item = copyList.value[index];
    if (item && item.conditionUserList) {
      item.conditionUserList.push({ type: 1 });
    }
  }
  updateConfig();
}

/** 删除条件用户 - 【对齐旧tr: deleteConditionUser】 */
function deleteConditionUser(listType: string, index: number, cIndex: number) {
  if (listType === 'sponsorList') {
    const item = sponsorList.value[index];
    if (item && item.conditionUserList && item.conditionUserList.length > 1) {
      item.conditionUserList.splice(cIndex, 1);
    }
  } else if (listType === 'participantList') {
    const item = participantList.value[index];
    if (item && item.conditionUserList && item.conditionUserList.length > 1) {
      item.conditionUserList.splice(cIndex, 1);
    }
  } else if (listType === 'copyList') {
    const item = copyList.value[index];
    if (item && item.conditionUserList && item.conditionUserList.length > 1) {
      item.conditionUserList.splice(cIndex, 1);
    }
  }
  updateConfig();
}

/** 设置条件用户类型 - 【对齐旧tr: setConditionUserType】 */
function setConditionUserType(listType: string, index: number) {
  if (listType === 'sponsorList') {
    const item = sponsorList.value[index];
    if (item && item.userType === 'conditionUser') {
      if (!item.conditionUserList) {
        item.conditionUserList = [{ type: 1 }];
      }
    }
  } else if (listType === 'participantList') {
    const item = participantList.value[index];
    if (item && item.userType === 'conditionUser') {
      if (!item.conditionUserList) {
        item.conditionUserList = [{ type: 1 }];
      }
    }
  } else if (listType === 'copyList') {
    const item = copyList.value[index];
    if (item && item.userType === 'conditionUser') {
      if (!item.conditionUserList) {
        item.conditionUserList = [{ type: 1 }];
      }
    }
  }
  updateConfig();
}

/** 选择条件用户 - 【对齐旧tr: setConditionUser】 */
function setConditionUser(type: string, index: number, cIndex?: number) {
  searchUserType.value = type;
  searchIndex.value = index;
  selectIndex.value = cIndex ?? 0;

  // 根据类型获取当前预选用户
  let currentUsers: { id: string | number; name: string }[] = [];
  if (type === 'conditionSponsor') {
    const sponsor = sponsorList.value[index];
    if (sponsor?.conditionUserList?.[selectIndex.value]) {
      currentUsers = sponsor.conditionUserList[selectIndex.value].valUserName || [];
    }
  } else if (type === 'conditionPartner') {
    const partner = participantList.value[index];
    if (partner?.conditionUserList?.[selectIndex.value]) {
      currentUsers = partner.conditionUserList[selectIndex.value].valUserName || [];
    }
  } else if (type === 'conditionCopy') {
    const copy = copyList.value[index];
    if (copy?.conditionUserList?.[selectIndex.value]) {
      currentUsers = copy.conditionUserList[selectIndex.value].valUserName || [];
    }
  }
  preselectedUsers.value = currentUsers;
  userSelectorRef.value?.show(preselectedUsers.value);
}

/** 清空经办人 - 【对齐旧tr: clearParticipants】 */
function clearParticipants(index: number) {
  const item = participantList.value[index];
  if (item) {
    const userGroup = item.partnerUserGroup;
    if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
      item.participantUserName = '';
      item.participantUserName = undefined as any;
    } else {
      item.participantUserName = '';
    }
    item.participants = [];
  }
  updateConfig();
}

/** 选择经办人 - 【对齐旧tr: setParticipants】 */
function setParticipants(index: number) {
  const item = participantList.value[index];
  if (!item) return;

  const userGroup = item.partnerUserGroup;
  if (userGroup === 'user') {
    searchUserType.value = 'participants';
    searchIndex.value = index;
    preselectedUsers.value = item.participants || [];
    userSelectorRef.value?.show(preselectedUsers.value);
  } else if (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(userGroup)) {
    searchUserType.value = 'participants';
    searchIndex.value = index;
    deptSelectorVisible.value = true;
  } else if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
    item.participants = JSON.parse(JSON.stringify(item.participantUserName));
  }
  updateConfig();
}

/** 经办人类型变更 - 【对齐旧tr: setPartnerUserGroup】 */
function setPartnerUserGroup(index: number) {
  const item = participantList.value[index];
  if (!item) return;

  const userGroup = item.partnerUserGroup;
  if (userGroup === undefined) {
    item.partnerUserGroup = 'user';
  } else if (userGroup === 'role') {
    fetchRoleList();
  } else if (userGroup === 'position') {
    fetchPositionList();
  } else if (userGroup === 'conditionUser') {
    if (!item.conditionUserList) {
      item.conditionUserList = [{ type: 1 }];
    }
  }
  clearParticipants(index);
}

/** 添加经办人 - 【对齐旧tr: copyUsers(participant)】 */
function addParticipant() {
  participantList.value.push({
    partnerUserGroup: 'user',
    participantUserName: '',
    participants: [],
    deptType: 1
  });
  updateConfig();
}

/** 删除经办人 - 【对齐旧tr: deleteUsers(participant)】 */
function deleteParticipant(index: number) {
  if (participantList.value.length > 1) {
    participantList.value.splice(index, 1);
    updateConfig();
  }
}

/** 清空抄送人 - 【对齐旧tr: clearCopy】 */
function clearCopy(index: number) {
  const item = copyList.value[index];
  if (item) {
    const userGroup = item.copyUserGroup;
    if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
      item.copyUserName = '';
      item.copyUserName = undefined as any;
    } else {
      item.copyUserName = '';
    }
    item.copy = [];
  }
  updateConfig();
}

/** 选择抄送人 - 【对齐旧tr: setCopy】 */
function setCopy(index: number) {
  const item = copyList.value[index];
  if (!item) return;

  const userGroup = item.copyUserGroup;
  if (userGroup === 'user') {
    searchUserType.value = 'copy';
    searchIndex.value = index;
    preselectedUsers.value = item.copy || [];
    userSelectorRef.value?.show(preselectedUsers.value);
  } else if (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(userGroup)) {
    searchUserType.value = 'copy';
    searchIndex.value = index;
    deptSelectorVisible.value = true;
  } else if (['stepSponsor', 'stepParticipant', 'role', 'position'].includes(userGroup)) {
    item.copy = JSON.parse(JSON.stringify(item.copyUserName));
  }
  updateConfig();
}

/** 抄送人类型变更 - 【对齐旧tr: setCopyUserGroup】 */
function setCopyUserGroup(index: number) {
  const item = copyList.value[index];
  if (!item) return;

  const userGroup = item.copyUserGroup;
  if (userGroup === undefined) {
    item.copyUserGroup = 'user';
  } else if (userGroup === 'role') {
    emit('getRoleList');
  } else if (userGroup === 'position') {
    emit('getPositionList');
  } else if (userGroup === 'conditionUser') {
    if (!item.conditionUserList) {
      item.conditionUserList = [{ type: 1 }];
    }
  }
  clearCopy(index);
}

/** 添加抄送人 - 【对齐旧tr: copyUsers(copy)】 */
function addCopy() {
  copyList.value.push({
    copyUserGroup: 'user',
    copyUserName: '',
    copy: [],
    deptType: 1
  });
  updateConfig();
}

/** 删除抄送人 - 【对齐旧tr: deleteUsers(copy)】 */
function deleteCopy(index: number) {
  if (copyList.value.length > 1) {
    copyList.value.splice(index, 1);
    updateConfig();
  }
}

/** 用户选择器回调 - 【对齐旧tr: userSelectorFun】 */
function handleUserSelected(users: { id: string; name: string; loginame?: string; photo?: string }[]) {
  const userName = users.map(u => u.name).join('、');
  const userIds = users.map(u => u.id).join(',');

  if (searchUserType.value === 'sponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item) {
      item.sponsorUserName = userName;
      item.sponsor = users;
    }
  } else if (searchUserType.value === 'participants') {
    const item = participantList.value[searchIndex.value];
    if (item) {
      item.participantUserName = userName;
      item.participants = users;
    }
  } else if (searchUserType.value === 'copy') {
    const item = copyList.value[searchIndex.value];
    if (item) {
      item.copyUserName = userName;
      item.copy = users;
    }
  } else if (searchUserType.value === 'handleUser') {
    handleTypeUserName.value = userName;
    handleTypeUser.value = users;
  } else if (searchUserType.value === 'conditionSponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.userName = userName;
        cItem.user = users;
      }
    }
  } else if (searchUserType.value === 'appointSponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item) {
      item.userName = userName;
      item.userList = users;
    }
  } else if (searchUserType.value === 'conditionPartner') {
    const item = participantList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.userName = userName;
        cItem.user = users;
      }
    }
  } else if (searchUserType.value === 'appointPartner') {
    const item = participantList.value[searchIndex.value];
    if (item) {
      item.userName = userName;
      item.userList = users;
    }
  } else if (searchUserType.value === 'conditionCopy') {
    const item = copyList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.userName = userName;
        cItem.user = users;
      }
    }
  } else if (searchUserType.value === 'appointCopy') {
    const item = copyList.value[searchIndex.value];
    if (item) {
      item.userName = userName;
      item.userList = users;
    }
  }

  searchUserType.value = '';
  updateConfig();
}

/** 部门选择器回调 - 【对齐旧tr: setSelectDept】 */
function handleDeptSelected(depts: { id: string; title: string }[]) {
  const titles = depts.map(d => d.title).join('、');

  if (searchUserType.value === 'sponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item) {
      item.sponsorUserName = titles;
      item.sponsor = depts as any;
    }
  } else if (searchUserType.value === 'participants') {
    const item = participantList.value[searchIndex.value];
    if (item) {
      item.participantUserName = titles;
      item.participants = depts as any;
    }
  } else if (searchUserType.value === 'copy') {
    const item = copyList.value[searchIndex.value];
    if (item) {
      item.copyUserName = titles;
      item.copy = depts as any;
    }
  } else if (searchUserType.value === 'conditionSponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.deptName = titles;
        cItem.dept = depts;
      }
    }
  } else if (searchUserType.value === 'appointSponsor') {
    const item = sponsorList.value[searchIndex.value];
    if (item) {
      item.userName = titles;
      item.userList = depts as any;
    }
  } else if (searchUserType.value === 'conditionPartner') {
    const item = participantList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.deptName = titles;
        cItem.dept = depts;
      }
    }
  } else if (searchUserType.value === 'appointPartner') {
    const item = participantList.value[searchIndex.value];
    if (item) {
      item.userName = titles;
      item.userList = depts as any;
    }
  } else if (searchUserType.value === 'conditionCopy') {
    const item = copyList.value[searchIndex.value];
    if (item && item.conditionUserList) {
      const cItem = item.conditionUserList[selectIndex.value];
      if (cItem) {
        cItem.deptName = titles;
        cItem.dept = depts;
      }
    }
  } else if (searchUserType.value === 'appointCopy') {
    const item = copyList.value[searchIndex.value];
    if (item) {
      item.userName = titles;
      item.userList = depts as any;
    }
  }

  deptSelectorVisible.value = false;
  searchUserType.value = '';
  updateConfig();
}

/** 选择步骤后获取表单列表 - 【对齐旧tr: changeUserStep】 */
async function changeUserStep(stepId: string, index: number, type: string, cIndex?: number) {
  if (!stepId) return;

  try {
    // 优先父组件回调；为空时退回内置兜底
    let forms = await _resolveStepForms(stepId);
    if (!forms || (Array.isArray(forms) && forms.length === 0)) {
      forms = await _builtinGetStepForms(stepId);
    }
    if (!forms || forms.length === 0) {
      console.warn(
        '[UserCfg] changeUserStep 无表单数据：stepId=',
        stepId,
        'type=',
        type,
        'modelId=',
        _modelIdFallback.value
      );
    }

    if (type === 'sponsor') {
      const item = sponsorList.value[index];
      if (item) {
        item.formList = forms;
        item.formId = '';
        item.formFieldList = [];
        item.formFieldId = '';
      }
    } else if (type === 'sponsorCondition') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formList = forms;
          cItem.formId = '';
          cItem.formFieldList = [];
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'sponsorCompare') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompare = forms;
          cItem.formIdCompare = '';
          cItem.formFieldListCompare = [];
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'sponsorCompareTwo') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompareTwo = forms;
          cItem.formIdCompareTwo = '';
          cItem.formFieldListCompareTwo = [];
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'sponsorStep') {
      const item = sponsorList.value[index];
      if (item) {
        item.userFormList = forms;
        item.userFormId = '';
        item.userFormFieldList = [];
        item.userFormFieldId = '';
      }
    } else if (type === 'participant') {
      const item = participantList.value[index];
      if (item) {
        item.formList = forms;
        item.formId = '';
        item.formFieldList = [];
        item.formFieldId = '';
      }
    } else if (type === 'partnerCondition') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formList = forms;
          cItem.formId = '';
          cItem.formFieldList = [];
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'partnerCompare') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompare = forms;
          cItem.formIdCompare = '';
          cItem.formFieldListCompare = [];
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'partnerCompareTwo') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompareTwo = forms;
          cItem.formIdCompareTwo = '';
          cItem.formFieldListCompareTwo = [];
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'partnerStep') {
      const item = participantList.value[index];
      if (item) {
        item.userFormList = forms;
        item.userFormId = '';
        item.userFormFieldList = [];
        item.userFormFieldId = '';
      }
    } else if (type === 'copy') {
      const item = copyList.value[index];
      if (item) {
        item.formList = forms;
        item.formId = '';
        item.formFieldList = [];
        item.formFieldId = '';
      }
    } else if (type === 'copyCondition') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formList = forms;
          cItem.formId = '';
          cItem.formFieldList = [];
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'copyCompare') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompare = forms;
          cItem.formIdCompare = '';
          cItem.formFieldListCompare = [];
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'copyCompareTwo') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formListCompareTwo = forms;
          cItem.formIdCompareTwo = '';
          cItem.formFieldListCompareTwo = [];
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'copyStep') {
      const item = copyList.value[index];
      if (item) {
        item.userFormList = forms;
        item.userFormId = '';
        item.userFormFieldList = [];
        item.userFormFieldId = '';
      }
    }

    updateConfig();
  } catch (error) {
    console.error('获取表单列表失败', error);
  }
}

/**
 * 选择表单后获取字段列表
 * - 【对齐旧tr: changeUserStep】
 * - 仅供"表单层 NSelect"调用（第二步：表单），不应用于"字段层 NSelect"（第三步：字段）
 * - 字段层事件不应再调用本函数，否则会把刚选好的字段ID清空（详见 line 1389 等）
 */
async function changeFormField(stepId: string, formId: string, index: number, type: string, cIndex?: number) {
  if (!stepId || !formId) return;

  try {
    // 1) 从 stepSet 中解出字段列表（兼容多种格式）
    let fields = await _resolveStepFormFields(stepId, formId);
    // 2) 兜底：内置字段（滑块/日期区间/颜色选择器等 9 个内置选项）
    if (!fields || (Array.isArray(fields) && fields.length === 0)) {
      fields = await _builtinGetStepFormFields(stepId, formId);
    }

    // 3) 按 type 分支更新对应的 formFieldList，并把 formFieldId 置空
    //    注意：formFieldId 置空是设计意图（用户切换表单后，旧字段可能不再适用）
    //    字段层 NSelect 不应调用本函数，避免把用户选好的字段ID误清空
    if (type === 'sponsor') {
      const item = sponsorList.value[index];
      if (item) {
        item.formFieldList = fields;
        item.formFieldId = '';
      }
    } else if (type === 'sponsorCondition') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldList = fields;
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'sponsorCompare') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompare = fields;
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'sponsorCompareTwo') {
      const item = sponsorList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompareTwo = fields;
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'sponsorStep') {
      const item = sponsorList.value[index];
      if (item) {
        item.userFormFieldList = fields;
        item.userFormFieldId = '';
      }
    } else if (type === 'participant') {
      const item = participantList.value[index];
      if (item) {
        item.formFieldList = fields;
        item.formFieldId = '';
      }
    } else if (type === 'partnerCondition') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldList = fields;
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'partnerCompare') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompare = fields;
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'partnerCompareTwo') {
      const item = participantList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompareTwo = fields;
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'partnerStep') {
      const item = participantList.value[index];
      if (item) {
        item.userFormFieldList = fields;
        item.userFormFieldId = '';
      }
    } else if (type === 'copy') {
      const item = copyList.value[index];
      if (item) {
        item.formFieldList = fields;
        item.formFieldId = '';
      }
    } else if (type === 'copyCondition') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldList = fields;
          cItem.formFieldId = '';
        }
      }
    } else if (type === 'copyCompare') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompare = fields;
          cItem.formFieldIdCompare = '';
        }
      }
    } else if (type === 'copyCompareTwo') {
      const item = copyList.value[index];
      if (item && item.conditionUserList && cIndex !== undefined) {
        const cItem = item.conditionUserList[cIndex];
        if (cItem) {
          cItem.formFieldListCompareTwo = fields;
          cItem.formFieldIdCompareTwo = '';
        }
      }
    } else if (type === 'copyStep') {
      const item = copyList.value[index];
      if (item) {
        item.userFormFieldList = fields;
        item.userFormFieldId = '';
      }
    }

    updateConfig();
  } catch (error) {
    console.error('获取字段列表失败', error);
  }
}

/** 设置允许自选发送人 - 【对齐旧tr: setAllowSelectUser】 */
function setAllowSelectUser() {
  allowSelectUser.value = !allowSelectUser.value;
  updateConfig();
}

/** 设置审批不弹窗 - 【对齐旧tr: setNoPopModel】 */
function setNoPopModel() {
  noPopModel.value = !noPopModel.value;
  updateConfig();
}

/** 步骤跳过设置变更 - 【对齐旧tr: handleChangeSkip】 */
function handleChangeSkip() {
  updateConfig();
}

/** 办理类型变更 - 【对齐旧tr: handleChangeType】 */
function handleChangeType() {
  updateConfig();
}

/** 选择指定处理人员 - 【对齐旧tr: sethandleType】 */
function sethandleType() {
  searchUserType.value = 'handleUser';
  preselectedUsers.value = handleTypeUser.value ? [...handleTypeUser.value] : [];
  userSelectorRef.value?.show(preselectedUsers.value);
}

/** 获取用户选择器limitNum */
function getUserSelectorLimit() {
  if (searchUserType.value === 'sponsor') {
    return 1;
  } else if (searchUserType.value === 'handleUser') {
    return 1;
  }
  return 0;
}

/** 打开条件用户选择器（用于模板中的点击事件） */
function openConditionUserSelector(
  type: string,
  index: number,
  cIndex: number,
  currentUsers: { id: string | number; name: string }[]
) {
  searchUserType.value = type;
  searchIndex.value = index;
  selectIndex.value = cIndex;
  preselectedUsers.value = currentUsers;
  userSelectorRef.value?.show(preselectedUsers.value);
}

/** 获取部门选择器limitNum */
function getDeptSelectorLimit() {
  if (searchUserType.value === 'sponsor') {
    return 1;
  }
  return 0;
}

// ==================== 暴露方法给父组件 ====================

defineExpose({
  sponsorList,
  participantList,
  copyList,
  updateConfig
});
</script>

<template>
  <div class="user-config-panel">
    <NSpace vertical :size="16">
      <!-- 主办人设置 - 【对齐旧tr: sponsorList 1461-2066行】 -->
      <NCard size="small">
        <template #header>
          <span style="display: flex; align-items: center">
            主办人设置
            <NCheckbox
              :checked="showSponsor"
              style="margin-left: 16px"
              @update:checked="
                (val: boolean) => {
                  showSponsor = val;
                  if (val) startSponsor();
                  else {
                    sponsorList = [{ sponsorUserGroup: 'user', sponsorUserName: '', sponsor: [], deptType: 1 }];
                  }
                  updateConfig();
                }
              "
            >
              启用主办人选项
            </NCheckbox>
            <NCheckbox
              v-if="showSponsor"
              :checked="checkSponsor"
              style="margin-left: 24px"
              @update:checked="
                (val: boolean) => {
                  checkSponsor = val;
                  if (!val) {
                    const obj = sponsorList[0];
                    sponsorList = [obj];
                  }
                  updateConfig();
                }
              "
            >
              默认不选中
            </NCheckbox>
          </span>
        </template>

        <template v-if="showSponsor">
          <div class="section-title">主办人列表</div>

          <div v-for="(item, index) in sponsorList" :key="index" class="user-item">
            <!-- 用户类型选择 -->
            <NSelect
              v-model:value="item.sponsorUserGroup"
              :options="stepUserGroupDefine"
              placeholder="请选择主办人类型"
              style="width: 180px"
              filterable
              @update:value="() => setSponsorUserGroup(index)"
            />

            <!-- 指定人 - 用户选择器 -->
            <NInput
              v-if="item.sponsorUserGroup === 'user'"
              :value="item.sponsorUserName"
              placeholder="请选择主办人"
              readonly
              style="width: 280px"
              @click="() => setSponsor(index)"
            >
              <template #prefix>
                <Icon icon="ant-design:user-outlined" aria-hidden="true" />
              </template>
              <template #suffix>
                <Icon
                  icon="ant-design:plus-circle-outlined"
                  class="clickable-icon"
                  aria-hidden="true"
                  @click.stop="() => setSponsor(index)"
                />
              </template>
            </NInput>

            <!-- 部门负责人/副负责人/文员 - 部门类型选择 + 部门选择器 -->
            <NSelect
              v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.sponsorUserGroup)"
              v-model:value="item.deptType"
              :options="deptTypeOptions"
              style="width: 120px; margin-left: 8px"
              @update:value="() => updateConfig()"
            />

            <NInput
              v-if="
                ['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.sponsorUserGroup) && item.deptType !== 2
              "
              :value="item.sponsorUserName"
              placeholder="请选择部门"
              readonly
              style="width: 280px; margin-left: 8px"
              @click="() => setSponsor(index)"
            >
              <template #prefix>
                <Icon icon="ant-design:user-outlined" aria-hidden="true" />
              </template>
              <template #suffix>
                <Icon
                  icon="ant-design:plus-circle-outlined"
                  class="clickable-icon"
                  aria-hidden="true"
                  @click.stop="() => setSponsor(index)"
                />
              </template>
            </NInput>

            <!-- 步骤主办人/步骤经办人 - 步骤选择器 -->
            <NSelect
              v-if="['stepSponsor', 'stepParticipant'].includes(item.sponsorUserGroup)"
              v-model:value="item.sponsorUserName"
              :options="stepOptions"
              placeholder="请选择步骤"
              style="width: 280px; margin-left: 8px"
              filterable
              @update:value="() => setSponsor(index)"
            />

            <!-- 角色 - 角色选择器 -->
            <NSelect
              v-if="item.sponsorUserGroup === 'role'"
              v-model:value="item.sponsorUserName"
              :options="roleOptions"
              placeholder="请选择角色"
              style="width: 280px; margin-left: 8px"
              filterable
              @update:value="() => setSponsor(index)"
            />

            <!-- 职位 - 职位选择器 -->
            <NSelect
              v-if="item.sponsorUserGroup === 'position'"
              v-model:value="item.sponsorUserName"
              :options="positionOptions"
              placeholder="请选择职位"
              style="width: 280px; margin-left: 8px"
              filterable
              @update:value="() => setSponsor(index)"
            />

            <!-- 表单字段 - 步骤+表单+字段选择 -->
            <template
              v-if="
                item.sponsorUserGroup === 'stepformUser' ||
                (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.sponsorUserGroup) && item.deptType === 2)
              "
            >
              <NSelect
                v-model:value="item.stepId"
                :options="stepOptions"
                placeholder="选择业务步骤"
                style="width: 150px; margin-left: 8px"
                filterable
                clearable
                @update:value="val => changeUserStep(val, index, 'sponsor')"
              />
              <span style="margin: 0 4px">的</span>
              <NSelect
                v-model:value="item.formId"
                :options="item.formList || []"
                placeholder="选择表单"
                style="width: 140px"
                filterable
                clearable
                @update:value="val => changeFormField(item.stepId, val, index, 'sponsor')"
              />
              <span style="margin: 0 4px">的</span>
              <NSelect
                v-model:value="item.formFieldId"
                :options="item.formFieldList || []"
                placeholder="选择组件"
                style="width: 140px"
                filterable
                clearable
                @update:value="updateConfig"
              />
            </template>

            <!-- 清空按钮 - 特定类型不显示 -->
            <NButton
              v-if="
                ![
                  'flowStarter',
                  'starterSuperior',
                  'starterDeptHead',
                  'starterDeptDeputyHead',
                  'starterDeptClerk',
                  'stepformUser',
                  'conditionUser'
                ].includes(item.sponsorUserGroup)
              "
              type="warning"
              size="small"
              style="margin-left: 8px"
              @click="() => clearSponsor(index)"
            >
              清空主办人
            </NButton>

            <!-- 条件用户 - 【对齐旧tr: conditionUser 1622-2051行】 -->
            <template v-if="item.sponsorUserGroup === 'conditionUser'">
              <div v-for="(cItem, cIndex) in item.conditionUserList" :key="cIndex" class="condition-user-item">
                当
                <NSelect
                  v-model:value="cItem.type"
                  :options="[
                    { label: '字段', value: 1 },
                    { label: '步骤审批人', value: 2 }
                  ]"
                  style="width: 120px; margin-left: 4px"
                  @update:value="() => updateConfig()"
                />

                <!-- 字段类型 - 步骤+表单+字段选择 -->
                <template v-if="cItem.type === 1">
                  <NSelect
                    v-model:value="cItem.stepId"
                    :options="stepOptions"
                    placeholder="选择业务步骤"
                    style="width: 150px; margin-left: 4px"
                    filterable
                    clearable
                    @update:value="val => changeUserStep(val, index, 'sponsorCondition', cIndex)"
                  />
                  <span style="margin: 0 4px">的</span>
                  <NSelect
                    v-model:value="cItem.formId"
                    :options="cItem.formList || []"
                    placeholder="选择表单"
                    style="width: 140px"
                    filterable
                    clearable
                    @update:value="val => changeFormField(cItem.stepId, val, index, 'sponsorCondition', cIndex)"
                  />
                  <span style="margin: 0 4px">的</span>
                  <NSelect
                    v-model:value="cItem.formFieldId"
                    :options="cItem.formFieldList || []"
                    placeholder="选择字段"
                    style="width: 140px"
                    filterable
                    clearable
                    @update:value="updateConfig"
                  />
                </template>

                <!-- 步骤审批人类型 -->
                <template v-if="cItem.type === 2">
                  <NSelect
                    v-model:value="cItem.stepId"
                    :options="stepOptions"
                    placeholder="选择业务步骤"
                    style="width: 150px; margin-left: 4px"
                    filterable
                    clearable
                  />
                  <NSelect
                    v-model:value="cItem.approvalType"
                    :options="[
                      { label: '主办人', value: 1 },
                      { label: '经办人', value: 2 },
                      { label: '抄送人', value: 3 }
                    ]"
                    style="width: 100px; margin-left: 4px"
                    @update:value="() => updateConfig()"
                  />
                </template>

                <!-- 表达式 -->
                <NSelect
                  v-model:value="cItem.operator"
                  :options="operators"
                  placeholder="表达式"
                  style="width: 100px; margin-left: 8px"
                  filterable
                  clearable
                />

                <!-- 值类型 -->
                <NSelect
                  v-model:value="cItem.valType"
                  :options="conditionValueList"
                  placeholder="选择值类型"
                  style="width: 130px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="() => updateConfig()"
                />

                <!-- 固定值 -->
                <template v-if="cItem.operator === 'BETWEEN'">值1：</template>
                <NInput
                  v-if="cItem.valType === 'fixedVal'"
                  v-model:value="cItem.fixedVal"
                  placeholder="输入固定值"
                  style="width: 150px; margin-left: 4px"
                  @blur="() => updateConfig()"
                />

                <!-- 表单组件 - 比较值 -->
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.stepIdCompare"
                  :options="stepOptions"
                  placeholder="选择步骤"
                  style="width: 100px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'sponsorCompare', cIndex)"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formIdCompare"
                  :options="cItem.formListCompare || []"
                  placeholder="选择表单"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(cItem.stepIdCompare, val, index, 'sponsorCompare', cIndex)"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formFieldIdCompare"
                  :options="cItem.formFieldListCompare || []"
                  placeholder="选择组件"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />

                <!-- SQL类型 -->
                <template v-if="cItem.valType === 'sql'">
                  <span style="margin-left: 8px">设置连接：</span>
                  <NInput
                    v-if="cItem.databaseConnectionConfig"
                    :value="cItem.databaseConnectionConfig.database || ''"
                    placeholder="点击设置"
                    readonly
                    style="width: 150px; margin-left: 4px"
                  />
                  <NInput
                    v-model:value="cItem.sql"
                    placeholder="输入sql语句"
                    style="width: 280px; margin-left: 4px"
                    @blur="() => updateConfig()"
                  />
                </template>

                <!-- 接口类型 -->
                <NInput
                  v-if="cItem.valType === 'Interface'"
                  v-model:value="cItem.Interface"
                  placeholder="输入接口值"
                  style="width: 280px; margin-left: 4px"
                  @blur="() => updateConfig()"
                />

                <!-- 指定用户 -->
                <NInput
                  v-if="cItem.valType === 'user'"
                  :value="cItem.userName"
                  placeholder="请选择用户"
                  readonly
                  style="width: 130px; margin-left: 4px"
                  @click="() => openConditionUserSelector('conditionSponsor', index, cIndex, cItem.valUserName || [])"
                />

                <!-- 指定部门 -->
                <NInput
                  v-if="cItem.valType === 'dept'"
                  :value="cItem.deptName"
                  placeholder="请选择部门"
                  readonly
                  style="width: 130px; margin-left: 4px"
                  @click="
                    () => {
                      searchUserType = 'conditionSponsor';
                      searchIndex = index;
                      selectIndex = cIndex;
                      deptSelectorVisible = true;
                    }
                  "
                />

                <!-- 指定步骤主办人/经办人 -->
                <NSelect
                  v-if="cItem.valType === 'sponsor' || cItem.valType === 'partnerUser'"
                  v-model:value="cItem.appointStepId"
                  :options="stepOptions"
                  placeholder="选择指定步骤"
                  style="width: 150px; margin-left: 4px"
                  filterable
                  clearable
                />

                <!-- BETWEEN区间值2 -->
                <template v-if="cItem.operator === 'BETWEEN'">
                  <span style="margin-left: 8px">与</span>
                  <span style="margin-left: 4px">值2：</span>
                  <NInput
                    v-if="cItem.valType === 'fixedVal'"
                    v-model:value="cItem.fixedValTwo"
                    placeholder="输入固定值"
                    style="width: 150px; margin-left: 4px"
                    @blur="() => updateConfig()"
                  />
                  <NSelect
                    v-if="cItem.valType === 'formComponent'"
                    v-model:value="cItem.stepIdCompareTwo"
                    :options="stepOptions"
                    placeholder="选择步骤"
                    style="width: 100px; margin-left: 4px"
                    filterable
                    clearable
                    @update:value="val => changeUserStep(val, index, 'sponsorCompareTwo', cIndex)"
                  />
                  <NSelect
                    v-if="cItem.valType === 'formComponent'"
                    v-model:value="cItem.formIdCompareTwo"
                    :options="cItem.formListCompareTwo || []"
                    placeholder="选择表单"
                    style="width: 100px"
                    filterable
                    clearable
                    @update:value="
                      val => changeFormField(cItem.stepIdCompareTwo, val, index, 'sponsorCompareTwo', cIndex)
                    "
                  />
                  <span style="margin: 0 4px">的</span>
                  <NSelect
                    v-if="cItem.valType === 'formComponent'"
                    v-model:value="cItem.formFieldIdCompareTwo"
                    :options="cItem.formFieldListCompareTwo || []"
                    placeholder="选择组件"
                    style="width: 100px"
                    filterable
                    clearable
                    @update:value="updateConfig"
                  />
                  <NInput
                    v-if="cItem.valType === 'Interface'"
                    v-model:value="cItem.InterfaceTwo"
                    placeholder="输入接口值"
                    style="width: 280px; margin-left: 4px"
                    @blur="() => updateConfig()"
                  />
                  <span style="margin-left: 8px">之间</span>
                </template>

                <!-- 为真/为假 -->
                <NSelect
                  v-model:value="cItem.result"
                  :options="[
                    { label: '为真时', value: 1 },
                    { label: '为假时', value: 2 }
                  ]"
                  style="width: 100px; margin-left: 8px"
                  @update:value="() => updateConfig()"
                />

                <!-- 添加/删除条件 -->
                <Icon
                  icon="ant-design:plus-circle-outlined"
                  class="clickable-icon"
                  style="margin-left: 8px; color: #18a058; font-size: 18px"
                  aria-hidden="true"
                  @click="() => copyConditionUser('sponsorList', index)"
                />
                <Icon
                  v-if="item.conditionUserList && item.conditionUserList.length > 1"
                  aria-hidden="true"
                  icon="ant-design:minus-circle-outlined"
                  class="clickable-icon"
                  style="margin-left: 4px; color: #d03050; font-size: 18px"
                  @click="() => deleteConditionUser('sponsorList', index, cIndex)"
                />
              </div>

              <!-- 条件用户的人员类型选择 -->
              <div class="condition-user-item" style="margin-top: 8px">
                人员为：
                <NSelect
                  v-model:value="item.userType"
                  :options="userTypeList"
                  placeholder="人员类型"
                  style="width: 160px"
                  filterable
                  clearable
                  @update:value="() => setConditionUserType('sponsorList', index)"
                />

                <!-- 指定人 -->
                <NInput
                  v-if="item.userType === 'user'"
                  :value="item.userName"
                  placeholder="请选择指定人"
                  readonly
                  style="width: 160px; margin-left: 8px"
                  @click="() => openConditionUserSelector('appointSponsor', index, 0, item.userList || [])"
                />

                <!-- 部门负责人/副负责人/文员 -->
                <NSelect
                  v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType)"
                  v-model:value="item.deptType"
                  :options="deptTypeOptions"
                  style="width: 100px; margin-left: 8px"
                  @update:value="() => updateConfig()"
                />
                <NInput
                  v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType !== 2"
                  :value="item.userName"
                  placeholder="请选择部门"
                  readonly
                  style="width: 160px; margin-left: 8px"
                  @click="
                    () => {
                      searchUserType = 'appointSponsor';
                      searchIndex = index;
                      deptSelectorVisible = true;
                    }
                  "
                />

                <!-- 步骤主办人/经办人/抄送人/上级 -->
                <NSelect
                  v-if="
                    ['stepSponsor', 'stepParticipant', 'ccUser', 'sponsorSuperior', 'ccSuperior'].includes(
                      item.userType
                    )
                  "
                  v-model:value="item.userName"
                  :options="stepOptions"
                  placeholder="请选择步骤"
                  style="width: 160px; margin-left: 8px"
                  filterable
                  clearable
                />

                <!-- 角色 -->
                <NSelect
                  v-if="item.userType === 'role'"
                  v-model:value="item.userName"
                  :options="roleOptions"
                  placeholder="请选择角色"
                  style="width: 160px; margin-left: 8px"
                  filterable
                  clearable
                />

                <!-- 职位 -->
                <NSelect
                  v-if="item.userType === 'position'"
                  v-model:value="item.userName"
                  :options="positionOptions"
                  placeholder="请选择职位"
                  style="width: 160px; margin-left: 8px"
                  filterable
                  clearable
                />

                <!-- 表单字段 -->
                <template
                  v-if="
                    item.userType === 'stepformUser' ||
                    (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType === 2)
                  "
                >
                  <NSelect
                    v-model:value="item.userStepId"
                    :options="stepOptions"
                    placeholder="选择业务步骤"
                    style="width: 140px; margin-left: 8px"
                    filterable
                    clearable
                    @update:value="val => changeUserStep(val, index, 'sponsorStep')"
                  />
                  <span style="margin: 0 4px">的</span>
                  <NSelect
                    v-model:value="item.userFormId"
                    :options="item.userFormList || []"
                    placeholder="选择表单"
                    style="width: 130px"
                    filterable
                    clearable
                    @update:value="val => changeFormField(item.userStepId, val, index, 'sponsorStep')"
                  />
                  <span style="margin: 0 4px">的</span>
                  <span style="margin: 0 4px">的</span>
                  <NSelect
                    v-model:value="item.userFormFieldId"
                    :options="item.userFormFieldList || []"
                    placeholder="选择组件"
                    style="width: 130px"
                    filterable
                    clearable
                    @update:value="updateConfig"
                  />
                </template>
              </div>
            </template>

            <!-- 【对齐旧tr: 2053-2063行 - 加号仅在checkSponsor为true时显示，减号仅在checkSponsor为true且sponsorList.length > 1时显示】 -->
            <!-- 添加/删除主办人 - 【对齐旧tr: copyUsers('sponsor'), deleteUsers(index, 'sponsor')】 -->
            <Icon
              v-if="checkSponsor"
              icon="ant-design:plus-circle-outlined"
              class="clickable-icon"
              style="margin-left: 8px; color: #18a058; font-size: 18px"
              aria-hidden="true"
              @click="addSponsor"
            />
            <Icon
              v-if="checkSponsor && sponsorList.length > 1"
              aria-hidden="true"
              icon="ant-design:minus-circle-outlined"
              class="clickable-icon"
              style="margin-left: 4px; color: #d03050; font-size: 18px"
              @click="() => deleteSponsor(index)"
            />
          </div>
        </template>
      </NCard>

      <!-- 经办人设置 - 【对齐旧tr: participantList 2069-2666行】 -->
      <NCard size="small">
        <template #header>
          <span style="display: flex; align-items: center">
            经办人设置
            <NCheckbox
              :checked="checkParticipantUser"
              style="margin-left: 16px"
              @update:checked="
                (val: boolean) => {
                  checkParticipantUser = val;
                  if (!val) {
                    const obj = participantList[0];
                    participantList = [obj];
                  }
                  updateConfig();
                }
              "
            >
              默认不选中
            </NCheckbox>
          </span>
        </template>

        <div class="section-title">经办人列表</div>

        <div v-for="(item, index) in participantList" :key="index" class="user-item">
          <!-- 用户类型选择 -->
          <NSelect
            v-model:value="item.partnerUserGroup"
            :options="stepUserGroupDefine"
            placeholder="请选择经办人类型"
            style="width: 180px"
            filterable
            @update:value="() => setPartnerUserGroup(index)"
          />

          <!-- 指定人 - 用户选择器 -->
          <NInput
            v-if="item.partnerUserGroup === 'user'"
            :value="item.participantUserName"
            placeholder="请选择经办人"
            readonly
            style="width: 280px"
            @click="() => setParticipants(index)"
          >
            <template #prefix>
              <Icon icon="ant-design:user-outlined" aria-hidden="true" />
            </template>
            <template #suffix>
              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                aria-hidden="true"
                @click.stop="() => setParticipants(index)"
              />
            </template>
          </NInput>

          <!-- 部门负责人/副负责人/文员 - 部门类型选择 + 部门选择器 -->
          <NSelect
            v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.partnerUserGroup)"
            v-model:value="item.deptType"
            :options="deptTypeOptions"
            style="width: 120px; margin-left: 8px"
            @update:value="() => updateConfig()"
          />

          <NInput
            v-if="
              ['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.partnerUserGroup) && item.deptType !== 2
            "
            :value="item.participantUserName"
            placeholder="请选择部门"
            readonly
            style="width: 280px; margin-left: 8px"
            @click="() => setParticipants(index)"
          >
            <template #prefix>
              <Icon icon="ant-design:user-outlined" aria-hidden="true" />
            </template>
            <template #suffix>
              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                aria-hidden="true"
                @click.stop="() => setParticipants(index)"
              />
            </template>
          </NInput>

          <!-- 步骤主办人/步骤经办人 - 步骤选择器 -->
          <NSelect
            v-if="['stepSponsor', 'stepParticipant'].includes(item.partnerUserGroup)"
            v-model:value="item.participantUserName"
            :options="stepOptions"
            placeholder="请选择步骤"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setParticipants(index)"
          />

          <!-- 角色 - 角色选择器 -->
          <NSelect
            v-if="item.partnerUserGroup === 'role'"
            v-model:value="item.participantUserName"
            :options="roleOptions"
            placeholder="请选择角色"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setParticipants(index)"
          />

          <!-- 职位 - 职位选择器 -->
          <NSelect
            v-if="item.partnerUserGroup === 'position'"
            v-model:value="item.participantUserName"
            :options="positionOptions"
            placeholder="请选择职位"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setParticipants(index)"
          />

          <!-- 表单字段 -->
          <template
            v-if="
              item.partnerUserGroup === 'stepformUser' ||
              (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.partnerUserGroup) && item.deptType === 2)
            "
          >
            <NSelect
              v-model:value="item.stepId"
              :options="stepOptions"
              placeholder="选择业务步骤"
              style="width: 150px; margin-left: 8px"
              filterable
              clearable
              @update:value="val => changeUserStep(val, index, 'participant')"
            />
            <span style="margin: 0 4px">的</span>
            <NSelect
              v-model:value="item.formId"
              :options="item.formList || []"
              placeholder="选择表单"
              style="width: 140px"
              filterable
              clearable
              @update:value="val => changeFormField(item.stepId, val, index, 'participant')"
            />
            <span style="margin: 0 4px">的</span>
            <NSelect
              v-model:value="item.formFieldId"
              :options="item.formFieldList || []"
              placeholder="选择组件"
              style="width: 140px"
              filterable
              clearable
              @update:value="updateConfig"
            />
          </template>

          <!-- 清空按钮 -->
          <NButton
            v-if="!['flowStarter', 'starterSuperior', 'stepformUser', 'conditionUser'].includes(item.partnerUserGroup)"
            type="warning"
            size="small"
            style="margin-left: 8px"
            @click="() => clearParticipants(index)"
          >
            清空经办人
          </NButton>

          <!-- 条件用户 - 与主办人条件用户结构相同 -->
          <template v-if="item.partnerUserGroup === 'conditionUser'">
            <div v-for="(cItem, cIndex) in item.conditionUserList" :key="cIndex" class="condition-user-item">
              当
              <NSelect
                v-model:value="cItem.type"
                :options="[
                  { label: '字段', value: 1 },
                  { label: '步骤审批人', value: 2 }
                ]"
                style="width: 120px; margin-left: 4px"
              />

              <template v-if="cItem.type === 1">
                <NSelect
                  v-model:value="cItem.stepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 150px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'partnerCondition', cIndex)"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="cItem.formId"
                  :options="cItem.formList || []"
                  placeholder="选择表单"
                  style="width: 140px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(cItem.stepId, val, index, 'partnerCondition', cIndex)"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="cItem.formFieldId"
                  :options="cItem.formFieldList || []"
                  placeholder="选择字段"
                  style="width: 140px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
              </template>

              <template v-if="cItem.type === 2">
                <NSelect
                  v-model:value="cItem.stepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 150px; margin-left: 4px"
                  filterable
                  clearable
                />
                <NSelect
                  v-model:value="cItem.approvalType"
                  :options="[
                    { label: '主办人', value: 1 },
                    { label: '经办人', value: 2 },
                    { label: '抄送人', value: 3 }
                  ]"
                  style="width: 100px; margin-left: 4px"
                />
              </template>

              <NSelect
                v-model:value="cItem.operator"
                :options="operators"
                placeholder="表达式"
                style="width: 100px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-model:value="cItem.valType"
                :options="conditionValueList"
                placeholder="选择值类型"
                style="width: 130px; margin-left: 4px"
                filterable
                clearable
              />

              <template v-if="cItem.operator === 'BETWEEN'">值1：</template>
              <NInput
                v-if="cItem.valType === 'fixedVal'"
                v-model:value="cItem.fixedVal"
                placeholder="输入固定值"
                style="width: 150px; margin-left: 4px"
              />

              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.stepIdCompare"
                :options="stepOptions"
                placeholder="选择步骤"
                style="width: 100px; margin-left: 4px"
                filterable
                clearable
                @update:value="val => changeUserStep(val, index, 'partnerCompare', cIndex)"
              />
              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.formIdCompare"
                :options="cItem.formListCompare || []"
                placeholder="选择表单"
                style="width: 100px"
                filterable
                clearable
                @update:value="val => changeFormField(cItem.stepIdCompare, val, index, 'partnerCompare', cIndex)"
              />
              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.formFieldIdCompare"
                :options="cItem.formFieldListCompare || []"
                placeholder="选择组件"
                style="width: 100px"
                filterable
                clearable
                @update:value="updateConfig"
              />

              <template v-if="cItem.valType === 'sql'">
                <span style="margin-left: 8px">设置连接：</span>
                <NInput
                  v-if="cItem.databaseConnectionConfig"
                  :value="cItem.databaseConnectionConfig.database || ''"
                  placeholder="点击设置"
                  readonly
                  style="width: 150px; margin-left: 4px"
                />
                <NInput v-model:value="cItem.sql" placeholder="输入sql语句" style="width: 280px; margin-left: 4px" />
              </template>

              <NInput
                v-if="cItem.valType === 'Interface'"
                v-model:value="cItem.Interface"
                placeholder="输入接口值"
                style="width: 280px; margin-left: 4px"
              />

              <NInput
                v-if="cItem.valType === 'user'"
                :value="cItem.userName"
                placeholder="请选择用户"
                readonly
                style="width: 130px; margin-left: 4px"
                @click="() => openConditionUserSelector('conditionPartner', index, cIndex, cItem.valUserName || [])"
              />

              <NInput
                v-if="cItem.valType === 'dept'"
                :value="cItem.deptName"
                placeholder="请选择部门"
                readonly
                style="width: 130px; margin-left: 4px"
                @click="
                  () => {
                    searchUserType = 'conditionPartner';
                    searchIndex = index;
                    selectIndex = cIndex;
                    deptSelectorVisible = true;
                  }
                "
              />

              <NSelect
                v-if="cItem.valType === 'sponsor' || cItem.valType === 'partnerUser'"
                v-model:value="cItem.appointStepId"
                :options="stepOptions"
                placeholder="选择指定步骤"
                style="width: 150px; margin-left: 4px"
                filterable
                clearable
              />

              <template v-if="cItem.operator === 'BETWEEN'">
                <span style="margin-left: 8px">与</span>
                <span style="margin-left: 4px">值2：</span>
                <NInput
                  v-if="cItem.valType === 'fixedVal'"
                  v-model:value="cItem.fixedValTwo"
                  placeholder="输入固定值"
                  style="width: 150px; margin-left: 4px"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.stepIdCompareTwo"
                  :options="stepOptions"
                  placeholder="选择步骤"
                  style="width: 100px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'partnerCompareTwo', cIndex)"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formIdCompareTwo"
                  :options="cItem.formListCompareTwo || []"
                  placeholder="选择表单"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="
                    val => changeFormField(cItem.stepIdCompareTwo, val, index, 'partnerCompareTwo', cIndex)
                  "
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formFieldIdCompareTwo"
                  :options="cItem.formFieldListCompareTwo || []"
                  placeholder="选择组件"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
                <NInput
                  v-if="cItem.valType === 'Interface'"
                  v-model:value="cItem.InterfaceTwo"
                  placeholder="输入接口值"
                  style="width: 280px; margin-left: 4px"
                />
                <span style="margin-left: 8px">之间</span>
              </template>

              <NSelect
                v-model:value="cItem.result"
                :options="[
                  { label: '为真时', value: 1 },
                  { label: '为假时', value: 2 }
                ]"
                style="width: 100px; margin-left: 8px"
              />

              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 8px; color: #18a058; font-size: 18px"
                aria-hidden="true"
                @click="() => copyConditionUser('participantList', index)"
              />
              <Icon
                v-if="item.conditionUserList && item.conditionUserList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 4px; color: #d03050; font-size: 18px"
                @click="() => deleteConditionUser('participantList', index, cIndex)"
              />
            </div>

            <div class="condition-user-item" style="margin-top: 8px">
              人员为：
              <NSelect
                v-model:value="item.userType"
                :options="userTypeList"
                placeholder="人员类型"
                style="width: 160px"
                filterable
                clearable
                @update:value="() => setConditionUserType('participantList', index)"
              />

              <NInput
                v-if="item.userType === 'user'"
                :value="item.userName"
                placeholder="请选择指定人"
                readonly
                style="width: 160px; margin-left: 8px"
                @click="() => openConditionUserSelector('appointPartner', index, 0, item.userList || [])"
              />

              <NSelect
                v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType)"
                v-model:value="item.deptType"
                :options="deptTypeOptions"
                style="width: 100px; margin-left: 8px"
              />
              <NInput
                v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType !== 2"
                :value="item.userName"
                placeholder="请选择部门"
                readonly
                style="width: 160px; margin-left: 8px"
                @click="
                  () => {
                    searchUserType = 'appointPartner';
                    searchIndex = index;
                    deptSelectorVisible = true;
                  }
                "
              />

              <NSelect
                v-if="
                  ['stepSponsor', 'stepParticipant', 'ccUser', 'sponsorSuperior', 'ccSuperior'].includes(item.userType)
                "
                v-model:value="item.userName"
                :options="stepOptions"
                placeholder="请选择步骤"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-if="item.userType === 'role'"
                v-model:value="item.userName"
                :options="roleOptions"
                placeholder="请选择角色"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-if="item.userType === 'position'"
                v-model:value="item.userName"
                :options="positionOptions"
                placeholder="请选择职位"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <template
                v-if="
                  item.userType === 'stepformUser' ||
                  (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType === 2)
                "
              >
                <NSelect
                  v-model:value="item.userStepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 140px; margin-left: 8px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'copyStep')"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="item.userFormId"
                  :options="item.userFormList || []"
                  placeholder="选择表单"
                  style="width: 130px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(item.userStepId, val, index, 'partnerStep')"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="item.userFormFieldId"
                  :options="item.userFormFieldList || []"
                  placeholder="选择组件"
                  style="width: 130px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
              </template>
            </div>
          </template>

          <!-- 【对齐旧tr: 2654-2664行 - 经办人加号始终显示，减号仅在participantList.length > 1时显示】 -->
          <!-- 添加/删除经办人 - 【对齐旧tr: copyUsers('participant'), deleteUsers(pIndex, 'participant')】 -->
          <Icon
            icon="ant-design:plus-circle-outlined"
            class="clickable-icon"
            style="margin-left: 8px; color: #18a058; font-size: 18px"
            aria-hidden="true"
            @click="addParticipant"
          />
          <Icon
            v-if="participantList.length > 1"
            aria-hidden="true"
            icon="ant-design:minus-circle-outlined"
            class="clickable-icon"
            style="margin-left: 4px; color: #d03050; font-size: 18px"
            @click="() => deleteParticipant(index)"
          />
        </div>
      </NCard>

      <!-- 抄送人设置 - 【对齐旧tr: copyList 2668-3265行】 -->
      <NCard size="small">
        <template #header>
          <span style="display: flex; align-items: center">
            抄送人设置
            <!-- 【对齐旧tr: onChangeCopy 12393-12399行 - 当checkCopyUser从true变为false时清空copyList】 -->
            <NCheckbox
              :checked="checkCopyUser"
              style="margin-left: 16px"
              @update:checked="
                (val: boolean) => {
                  checkCopyUser = val;
                  if (!val) {
                    const obj = copyList[0];
                    copyList = [obj];
                  }
                  updateConfig();
                }
              "
            >
              默认不选中
            </NCheckbox>
          </span>
        </template>

        <div class="section-title">抄送人列表</div>

        <div v-for="(item, index) in copyList" :key="index" class="user-item">
          <!-- 用户类型选择 -->
          <NSelect
            v-model:value="item.copyUserGroup"
            :options="stepUserGroupDefine"
            placeholder="请选择抄送人类型"
            style="width: 180px"
            filterable
            @update:value="() => setCopyUserGroup(index)"
          />

          <!-- 指定人 - 用户选择器 -->
          <NInput
            v-if="item.copyUserGroup === 'user'"
            :value="item.copyUserName"
            placeholder="请选择抄送人"
            readonly
            style="width: 280px"
            @click="() => setCopy(index)"
          >
            <template #prefix>
              <Icon icon="ant-design:user-outlined" aria-hidden="true" />
            </template>
            <template #suffix>
              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                aria-hidden="true"
                @click.stop="() => setCopy(index)"
              />
            </template>
          </NInput>

          <!-- 部门负责人/副负责人/文员 -->
          <NSelect
            v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.copyUserGroup)"
            v-model:value="item.deptType"
            :options="deptTypeOptions"
            style="width: 120px; margin-left: 8px"
          />

          <NInput
            v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.copyUserGroup) && item.deptType !== 2"
            :value="item.copyUserName"
            placeholder="请选择部门"
            readonly
            style="width: 280px; margin-left: 8px"
            @click="() => setCopy(index)"
          >
            <template #prefix>
              <Icon icon="ant-design:user-outlined" aria-hidden="true" />
            </template>
            <template #suffix>
              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                aria-hidden="true"
                @click.stop="() => setCopy(index)"
              />
            </template>
          </NInput>

          <!-- 步骤主办人/步骤经办人 -->
          <NSelect
            v-if="['stepSponsor', 'stepParticipant'].includes(item.copyUserGroup)"
            v-model:value="item.copyUserName"
            :options="stepOptions"
            placeholder="请选择步骤"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setCopy(index)"
          />

          <!-- 角色 -->
          <NSelect
            v-if="item.copyUserGroup === 'role'"
            v-model:value="item.copyUserName"
            :options="roleOptions"
            placeholder="请选择角色"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setCopy(index)"
          />

          <!-- 职位 -->
          <NSelect
            v-if="item.copyUserGroup === 'position'"
            v-model:value="item.copyUserName"
            :options="positionOptions"
            placeholder="请选择职位"
            style="width: 280px; margin-left: 8px"
            filterable
            multiple
            @update:value="() => setCopy(index)"
          />

          <!-- 表单字段 -->
          <template
            v-if="
              item.copyUserGroup === 'stepformUser' ||
              (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.copyUserGroup) && item.deptType === 2)
            "
          >
            <NSelect
              v-model:value="item.stepId"
              :options="stepOptions"
              placeholder="选择业务步骤"
              style="width: 150px; margin-left: 8px"
              filterable
              clearable
              @update:value="val => changeUserStep(val, index, 'copy')"
            />
            <span style="margin: 0 4px">的</span>
            <NSelect
              v-model:value="item.formId"
              :options="item.formList || []"
              placeholder="选择表单"
              style="width: 140px"
              filterable
              clearable
              @update:value="val => changeFormField(item.stepId, val, index, 'copy')"
            />
            <span style="margin: 0 4px">的</span>
            <NSelect
              v-model:value="item.formFieldId"
              :options="item.formFieldList || []"
              placeholder="选择组件"
              style="width: 140px"
              filterable
              clearable
              @update:value="updateConfig"
            />
          </template>

          <!-- 清空按钮 -->
          <NButton
            v-if="
              !['flowStarter', 'starterSuperior', 'stepformUser', 'stepformDept', 'conditionUser'].includes(
                item.copyUserGroup
              )
            "
            type="warning"
            size="small"
            style="margin-left: 8px"
            @click="() => clearCopy(index)"
          >
            清空抄送人
          </NButton>

          <!-- 条件用户 - 与主办人条件用户结构相同 -->
          <template v-if="item.copyUserGroup === 'conditionUser'">
            <div v-for="(cItem, cIndex) in item.conditionUserList" :key="cIndex" class="condition-user-item">
              当
              <NSelect
                v-model:value="cItem.type"
                :options="[
                  { label: '字段', value: 1 },
                  { label: '步骤审批人', value: 2 }
                ]"
                style="width: 120px; margin-left: 4px"
              />

              <template v-if="cItem.type === 1">
                <NSelect
                  v-model:value="cItem.stepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 150px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'copyCondition', cIndex)"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="cItem.formId"
                  :options="cItem.formList || []"
                  placeholder="选择表单"
                  style="width: 140px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(cItem.stepId, val, index, 'copyCondition', cIndex)"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="cItem.formFieldId"
                  :options="cItem.formFieldList || []"
                  placeholder="选择字段"
                  style="width: 140px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
              </template>

              <template v-if="cItem.type === 2">
                <NSelect
                  v-model:value="cItem.stepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 150px; margin-left: 4px"
                  filterable
                  clearable
                />
                <NSelect
                  v-model:value="cItem.approvalType"
                  :options="[
                    { label: '主办人', value: 1 },
                    { label: '经办人', value: 2 },
                    { label: '抄送人', value: 3 }
                  ]"
                  style="width: 100px; margin-left: 4px"
                />
              </template>

              <NSelect
                v-model:value="cItem.operator"
                :options="operators"
                placeholder="表达式"
                style="width: 100px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-model:value="cItem.valType"
                :options="conditionValueList"
                placeholder="选择值类型"
                style="width: 130px; margin-left: 4px"
                filterable
                clearable
              />

              <template v-if="cItem.operator === 'BETWEEN'">值1：</template>
              <NInput
                v-if="cItem.valType === 'fixedVal'"
                v-model:value="cItem.fixedVal"
                placeholder="输入固定值"
                style="width: 150px; margin-left: 4px"
              />

              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.stepIdCompare"
                :options="stepOptions"
                placeholder="选择步骤"
                style="width: 100px; margin-left: 4px"
                filterable
                clearable
                @update:value="val => changeUserStep(val, index, 'copyCompare', cIndex)"
              />
              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.formIdCompare"
                :options="cItem.formListCompare || []"
                placeholder="选择表单"
                style="width: 100px"
                filterable
                clearable
                @update:value="val => changeFormField(cItem.stepIdCompare, val, index, 'copyCompare', cIndex)"
              />
              <NSelect
                v-if="cItem.valType === 'formComponent'"
                v-model:value="cItem.formFieldIdCompare"
                :options="cItem.formFieldListCompare || []"
                placeholder="选择组件"
                style="width: 100px"
                filterable
                clearable
                @update:value="updateConfig"
              />

              <template v-if="cItem.valType === 'sql'">
                <span style="margin-left: 8px">设置连接：</span>
                <NInput
                  v-if="cItem.databaseConnectionConfig"
                  :value="cItem.databaseConnectionConfig.database || ''"
                  placeholder="点击设置"
                  readonly
                  style="width: 150px; margin-left: 4px"
                />
                <NInput v-model:value="cItem.sql" placeholder="输入sql语句" style="width: 280px; margin-left: 4px" />
              </template>

              <NInput
                v-if="cItem.valType === 'Interface'"
                v-model:value="cItem.Interface"
                placeholder="输入接口值"
                style="width: 280px; margin-left: 4px"
              />

              <NInput
                v-if="cItem.valType === 'user'"
                :value="cItem.userName"
                placeholder="请选择用户"
                readonly
                style="width: 130px; margin-left: 4px"
                @click="() => openConditionUserSelector('conditionCopy', index, cIndex, cItem.valUserName || [])"
              />

              <NInput
                v-if="cItem.valType === 'dept'"
                :value="cItem.deptName"
                placeholder="请选择部门"
                readonly
                style="width: 130px; margin-left: 4px"
                @click="
                  () => {
                    searchUserType = 'conditionCopy';
                    searchIndex = index;
                    selectIndex = cIndex;
                    deptSelectorVisible = true;
                  }
                "
              />

              <NSelect
                v-if="cItem.valType === 'sponsor' || cItem.valType === 'partnerUser'"
                v-model:value="cItem.appointStepId"
                :options="stepOptions"
                placeholder="选择指定步骤"
                style="width: 150px; margin-left: 4px"
                filterable
                clearable
              />

              <template v-if="cItem.operator === 'BETWEEN'">
                <span style="margin-left: 8px">与</span>
                <span style="margin-left: 4px">值2：</span>
                <NInput
                  v-if="cItem.valType === 'fixedVal'"
                  v-model:value="cItem.fixedValTwo"
                  placeholder="输入固定值"
                  style="width: 150px; margin-left: 4px"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.stepIdCompareTwo"
                  :options="stepOptions"
                  placeholder="选择步骤"
                  style="width: 100px; margin-left: 4px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'copyCompareTwo', cIndex)"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formIdCompareTwo"
                  :options="cItem.formListCompareTwo || []"
                  placeholder="选择表单"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(cItem.stepIdCompareTwo, val, index, 'copyCompareTwo', cIndex)"
                />
                <NSelect
                  v-if="cItem.valType === 'formComponent'"
                  v-model:value="cItem.formFieldIdCompareTwo"
                  :options="cItem.formFieldListCompareTwo || []"
                  placeholder="选择组件"
                  style="width: 100px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
                <NInput
                  v-if="cItem.valType === 'Interface'"
                  v-model:value="cItem.InterfaceTwo"
                  placeholder="输入接口值"
                  style="width: 280px; margin-left: 4px"
                />
                <span style="margin-left: 8px">之间</span>
              </template>

              <NSelect
                v-model:value="cItem.result"
                :options="[
                  { label: '为真时', value: 1 },
                  { label: '为假时', value: 2 }
                ]"
                style="width: 100px; margin-left: 8px"
              />

              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 8px; color: #18a058; font-size: 18px"
                aria-hidden="true"
                @click="() => copyConditionUser('copyList', index)"
              />
              <Icon
                v-if="item.conditionUserList && item.conditionUserList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 4px; color: #d03050; font-size: 18px"
                @click="() => deleteConditionUser('copyList', index, cIndex)"
              />
            </div>

            <div class="condition-user-item" style="margin-top: 8px">
              人员为：
              <NSelect
                v-model:value="item.userType"
                :options="userTypeList"
                placeholder="人员类型"
                style="width: 160px"
                filterable
                clearable
                @update:value="() => setConditionUserType('copyList', index)"
              />

              <NInput
                v-if="item.userType === 'user'"
                :value="item.userName"
                placeholder="请选择指定人"
                readonly
                style="width: 160px; margin-left: 8px"
                @click="() => openConditionUserSelector('appointCopy', index, 0, item.userList || [])"
              />

              <NSelect
                v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType)"
                v-model:value="item.deptType"
                :options="deptTypeOptions"
                style="width: 100px; margin-left: 8px"
              />
              <NInput
                v-if="['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType !== 2"
                :value="item.userName"
                placeholder="请选择部门"
                readonly
                style="width: 160px; margin-left: 8px"
                @click="
                  () => {
                    searchUserType = 'appointCopy';
                    searchIndex = index;
                    deptSelectorVisible = true;
                  }
                "
              />

              <NSelect
                v-if="
                  ['stepSponsor', 'stepParticipant', 'ccUser', 'sponsorSuperior', 'ccSuperior'].includes(item.userType)
                "
                v-model:value="item.userName"
                :options="stepOptions"
                placeholder="请选择步骤"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-if="item.userType === 'role'"
                v-model:value="item.userName"
                :options="roleOptions"
                placeholder="请选择角色"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <NSelect
                v-if="item.userType === 'position'"
                v-model:value="item.userName"
                :options="positionOptions"
                placeholder="请选择职位"
                style="width: 160px; margin-left: 8px"
                filterable
                clearable
              />

              <template
                v-if="
                  item.userType === 'stepformUser' ||
                  (['headOfDept', 'deputyHeadOfDept', 'deptClerk'].includes(item.userType) && item.deptType === 2)
                "
              >
                <NSelect
                  v-model:value="item.userStepId"
                  :options="stepOptions"
                  placeholder="选择业务步骤"
                  style="width: 140px; margin-left: 8px"
                  filterable
                  clearable
                  @update:value="val => changeUserStep(val, index, 'copyStep')"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="item.userFormId"
                  :options="item.userFormList || []"
                  placeholder="选择表单"
                  style="width: 130px"
                  filterable
                  clearable
                  @update:value="val => changeFormField(item.userStepId, val, index, 'copyStep')"
                />
                <span style="margin: 0 4px">的</span>
                <NSelect
                  v-model:value="item.userFormFieldId"
                  :options="item.userFormFieldList || []"
                  placeholder="选择组件"
                  style="width: 130px"
                  filterable
                  clearable
                  @update:value="updateConfig"
                />
              </template>
            </div>
          </template>

          <!-- 【对齐旧tr: 3254-3264行 - 加号仅在checkCopyUser为true时显示，减号仅在checkCopyUser为true且copyList.length > 1时显示】 -->
          <!-- 【对齐旧tr: 3263-3273行 - 抄送人加号始终显示，减号仅在copyList.length > 1时显示】 -->
          <!-- 添加/删除抄送人 - 【对齐旧tr: copyUsers('copy'), deleteUsers(cIndexs, 'copy')】 -->
          <Icon
            icon="ant-design:plus-circle-outlined"
            class="clickable-icon"
            style="margin-left: 8px; color: #18a058; font-size: 18px"
            aria-hidden="true"
            @click="addCopy"
          />
          <Icon
            v-if="copyList.length > 1"
            aria-hidden="true"
            icon="ant-design:minus-circle-outlined"
            class="clickable-icon"
            style="margin-left: 4px; color: #d03050; font-size: 18px"
            @click="() => deleteCopy(index)"
          />
        </div>
      </NCard>

      <!-- 选项设置 - 【对齐旧tr: 3266-3297行】 -->
      <NCard title="选项设置" size="small">
        <div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: center">
          <NFormItem label="允许自选发送人:" :show-feedback="false" label-placement="left">
            <NCheckbox :checked="allowSelectUser" @update:checked="setAllowSelectUser">允许自选发送人</NCheckbox>
          </NFormItem>

          <NFormItem label="审批不弹窗:" :show-feedback="false" label-placement="left">
            <NCheckbox :checked="noPopModel" @update:checked="setNoPopModel">审批不弹窗</NCheckbox>
          </NFormItem>

          <NFormItem label="步骤跳过设置:" :show-feedback="false" label-placement="left">
            <NSelect
              v-model:value="skip"
              :options="skipOptions"
              placeholder="步骤跳过设置"
              style="width: 200px"
              clearable
              @update:value="handleChangeSkip"
            />
          </NFormItem>

          <NFormItem label="找不到经办人时:" :show-feedback="false" label-placement="left">
            <NSelect
              v-model:value="handleType"
              :options="handleTypeOptions"
              placeholder="选择处理方式"
              style="width: 180px"
              clearable
              @update:value="handleChangeType"
            />
            <NInput
              v-if="handleType === '1'"
              :value="handleTypeUserName"
              placeholder="请选择指定人员"
              readonly
              style="width: 160px; margin-left: 8px"
              @click="sethandleType"
            />
          </NFormItem>
        </div>
      </NCard>
    </NSpace>

    <!-- 用户选择器弹窗 -->
    <UserSelector ref="userSelectorRef" :limit="getUserSelectorLimit()" @confirm="handleUserSelected" />

    <!-- 部门选择器弹窗 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      :single="getDeptSelectorLimit() === 1"
      :limit="getDeptSelectorLimit() || 0"
      @confirm="handleDeptSelected"
    />
  </div>
</template>

<style scoped>
.user-config-panel {
  padding: 8px 0;
}

/* 移除 tabs 底部分隔线 */
:deep(.n-tabs-pad) {
  border-bottom: none !important;
}

/* 隐藏 section-title */
.section-title {
  display: none;
}

.user-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.condition-user-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
  padding: 8px;
  background: var(--n-color);
  border-radius: 4px;
  width: 100%;
}

.clickable-icon {
  cursor: pointer;
  color: var(--n-primary-color);
}

.clickable-icon:hover {
  color: var(--n-primary-color-hover);
}
</style>
