/** * ProcessRouterPanel - 自动化配置面板组件 * * 【对齐旧tr ProcessDefSet.vue: processRouters Tab 100%】 * * 功能： *
1. 步骤路由配置（条件判断、运算结果） * 2. 自动化审批设置 */
<script setup lang="ts">
import type { UploadFileInfo } from 'naive-ui';

import { computed, defineOptions, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopover,
  NSelect,
  NSpace,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
import { fetchGetModelSteps as apiFetchGetModelSteps, fetchGetStepSetting as apiFetchGetStepSetting } from '@/service/api/workflow';
import { getFormFields } from '@/service/api/formDesign/formDesign';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import Icon from '@/components/common/Icon.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import StartProcessSet from './StartProcessSet.vue';
import ContentExpressionModal from './ContentExpressionModal.vue';

const props = withDefaults(defineProps<Props>(), {
  routerConfig: () => ({}),
  steps: () => [],
  publicAttStepList: () => [],
  stepList: () => [],
  allFlowNodeData: () => ({}),
  formId: '',
  flowId: '',
  procVersion: 1
});

const emit = defineEmits<{
  (e: 'update:routerConfig', value: any): void;
  (e: 'change', value: any): void;
}>();

defineOptions({ name: 'ProcessRouterPanel' });

interface Props {
  routerConfig: any;
  steps: any[];
  publicAttStepList?: any[];
  stepList?: any[];
  allFlowNodeData?: any;
  /** 父级表单管理面板按步骤缓存的表单配置（运行时可能传入，用于兜底取表单列表） */
  formManagementConfigs?: Record<string, any>;
  formId?: string;
  flowId?: string;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

const message = useMessage();

// 内置兜底：拉步骤/表单/字段
function _parseStepSetForms(stepSetRaw: string) {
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
  const formObj: any = (json as any).form || (json as any).formConfig || (json as any).formSetting || {};
  const list: any[] = formObj.formList || formObj.form_list || formObj.formlist || [];
  return list.map((f: any) => {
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
}

async function _fetchStepFormsAndFields(
  stepId: string
): Promise<{ formList: any[]; fieldListByForm: Record<string, any[]> }> {
  const out = { formList: [] as any[], fieldListByForm: {} as Record<string, any[]> };
  if (!stepId) return out;

  let rawForms: any[] = [];

  // 0) 父级 props.allFlowNodeData[stepId].form.formList
  const ad = (props.allFlowNodeData as any)?.[stepId];
  if (ad?.form?.formList) rawForms = ad.form.formList;

  // 0.5) 父级 props.formManagementConfigs[stepId].formList
  if (rawForms.length === 0) {
    const fmc = (props.formManagementConfigs as any)?.[stepId];
    if (fmc?.formList) rawForms = fmc.formList;
  }

  // 1) props.steps[i].stepSet
  if (rawForms.length === 0 && Array.isArray(props.steps)) {
    const stepInfo = (props.steps as any[]).find(s => String(s.key) === String(stepId));
    if (stepInfo?.stepSet) rawForms = _parseStepSetForms(stepInfo.stepSet);
  }

  // 2) API: fetchGetStepSetting 单步
  if (rawForms.length === 0 && props.flowId) {
    try {
      const r: any = await apiFetchGetStepSetting(String(props.flowId), props.procVersion || 1, stepId);
      const dto = r?.data;
      if (dto?.stepSet) rawForms = _parseStepSetForms(dto.stepSet);
    } catch (e) {
      console.warn('[ProcessRouter] fetch step setting failed:', e);
    }
  }

  // 3) API: fetchGetModelSteps 批量
  if (rawForms.length === 0 && props.flowId) {
    try {
      const r: any = await apiFetchGetModelSteps(String(props.flowId));
      // request() 的 transform 已解包 R.data；两种形态都兼容
      const sets = r?.stepSets || r?.data?.stepSets || [];
      const ss = sets.find((s: any) => String(s.stepId) === String(stepId));
      if (ss?.stepSet) rawForms = _parseStepSetForms(ss.stepSet);
    } catch (e) {
      console.warn('[ProcessRouter] fetchGetModelSteps failed:', e);
    }
  }

  // 统一格式化为 [{ label, value, formId, formVersion, fields }]
  const normalized: any[] = rawForms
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

  out.formList = normalized.map(f => ({ label: f.label, value: f.value }));
  for (const f of normalized) {
    if (f.fields && f.fields.length) out.fieldListByForm[f.value] = f.fields;
  }

  // 4) 字段兜底：fields 为空时主动调 getFormFields
  for (const f of out.formList) {
    if (out.fieldListByForm[f.value] && out.fieldListByForm[f.value].length > 0) continue;
    const [fid] = String(f.value || '').split('#');
    if (!fid) continue;
    try {
      const res: any = await getFormFields({ formId: fid });
      const arr: any[] =
        res?.data?.rows ||
        res?.data?.records ||
        res?.data?.list ||
        res?.data?.items ||
        res?.data?.fields ||
        res?.data ||
        [];
      if (Array.isArray(arr) && arr.length) {
        out.fieldListByForm[f.value] = arr.map(fd => ({
          label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? fd.key ?? ''),
          value: String(fd.fieldId ?? fd.id ?? fd.key ?? '')
        }));
      }
    } catch (error) {
      // 单个表单取字段失败不能影响其他表单；留痕便于定位字段接口异常
      console.warn('[ProcessRouterPanel] 加载表单字段失败', f.value, error);
    }
  }
  return out;
}

// Refs
/** 下一步骤选项列表 - 确保响应式更新 */
const nextStepOptions = ref<any[]>([]);
const startProcessSetRef = ref();
const userSelectorRef = ref();
/** 内容表达式弹窗 */
const contentExpressionModalRef = ref();
/** 内容表达式弹窗可见性 */
const contentExpressionVisible = ref(false);
/** 内容表达式选中的类型 */
const contentExpressionType = ref('');
/** 内容表达式选中的路由索引 */
const contentExpressionRouterIndex = ref(0);
/** 内容表达式选中的结果索引 */
const contentExpressionIndex = ref(0);
/** 内容表达式当前数据 */
const contentExpressionData = ref<any>(null);

// 状态
/** 自动审批配置 */
const autoApproval = ref({
  isAuto: false,
  robotName: '',
  photo: ''
});

/** 路由配置列表 - 【对齐旧tr: 初始化时使用steps作为stepList】 */
const processRouterInitConfig = ref<any[]>(
  props.routerConfig?.processRouterInitConfig?.length > 0
    ? props.routerConfig.processRouterInitConfig
    : [
        {
          conditionList: [
            {
              stepId: '',
              stepList: props.steps || [],
              formId: '',
              formList: [],
              formFieldId: '',
              formFieldList: [],
              operator: 'GT', // 【对齐旧tr: 默认值GT而非EQ】
              valType: 'fixedVal',
              fixedValOne: '',
              fixedValTwo: '',
              cellValOne: '',
              cellValTwo: '',
              stepIdOne: '',
              stepListOne: props.steps || [],
              formIdOne: '',
              formListOne: [],
              formFieldIdOne: '',
              formFieldListOne: [],
              stepIdTwo: '',
              formIdTwo: '',
              formListTwo: [],
              formFieldIdTwo: '',
              formFieldListTwo: '',
              errorMsg: ''
            }
          ],
          resultTrue: {
            submitType: 'nextStep',
            nextStepId: '',
            ccUserId: '',
            ccUserName: '',
            noticeUserId: '',
            noticeUserName: '',
            startPro: '',
            startProName: '',
            startProParams: [],
            resultFieldList: [
              {
                formFieldId: '',
                expression: {
                  autoBeginNumber: 1,
                  autoNumberLength: 0,
                  workNameExpression: ''
                },
                fileList: []
              }
            ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象，字段选择行才显示】
            formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
            opinionExpression: '',
            fileList: []
          },
          resultFalse: {
            submitType: 'nextStep',
            nextStepId: '',
            ccUserId: '',
            ccUserName: '',
            noticeUserId: '',
            noticeUserName: '',
            startPro: '',
            startProName: '',
            startProParams: [],
            resultFieldList: [
              {
                formFieldId: '',
                expression: {
                  autoBeginNumber: 1,
                  autoNumberLength: 0,
                  workNameExpression: ''
                },
                fileList: []
              }
            ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象，字段选择行才显示】
            formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
            opinionExpression: '',
            isErrorMsg: false
          }
        }
      ]
);

/** 对齐 旧tr：归一化 resultFieldList，防止服务端数据缺少该字段或为空数组时字段选择行不显示 */
function normalizeResultFieldList() {
  if (!processRouterInitConfig.value || processRouterInitConfig.value.length === 0) return;
  processRouterInitConfig.value.forEach((router: any) => {
    ['resultTrue', 'resultFalse'].forEach(type => {
      const result = router[type];
      if (!result) return;
      // 2026-10-16 审计 N17：原判断是 `!list || list.length === 0` 一律补一条空行，
      // 于是用户主动删光"字段赋值"行后，重新加载又长出一行空的，并被再次保存 ——
      // 这一层永远清不掉。改为只在字段"缺失"时补默认行；空数组视作用户的显式清空。
      if (!result.resultFieldList) {
        result.resultFieldList = [
          {
            formFieldId: '',
            expression: {
              autoBeginNumber: 1,
              autoNumberLength: 0,
              workNameExpression: ''
            },
            fileList: []
          }
        ];
      }
      if (!result.formFieldList) {
        result.formFieldList = [];
      }
    });
  });
}
normalizeResultFieldList();

// 当前编辑的路由索引
const currentRouterIndex = ref(0);

// 常量

/** 操作符选项 */
const operators = [
  { label: '大于', value: 'GT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于', value: 'LT' },
  { label: '小于等于', value: 'LTE' },
  { label: '等于', value: 'EQ' },
  { label: '不等于', value: 'NEQ' },
  { label: '介于', value: 'BETWEEN' }
];

/** 值类型选项 */
const valueTypes = [
  { label: '固定值', value: 'fixedVal' },
  { label: '表单字段', value: 'formComponent' },
  { label: '单元格', value: 'cellVal' }
];

/** 提交类型选项 */
const submitResults = [
  { label: '下一步骤', value: 'nextStep' },
  { label: '抄送人', value: 'ccUser' },
  { label: '通知人', value: 'noticeUser' },
  { label: '启动业务', value: 'startPro' }
];

// 上传相关

const fileAction = '/api/flow/definition/upload';
const headers = {
  Authorization: getAuthorization() || ''
};
const document = {}; // 【对齐旧tr: 上传附加参数】

// 方法

/** 重置路由配置 - 【对齐旧tr: reLoadSetRouter】 */
function reLoadSetRouter(routerIndex: number) {
  processRouterInitConfig.value[routerIndex] = {
    conditionList: [
      {
        stepId: '',
        stepList: props.steps || [],
        formId: '',
        formList: [],
        formFieldId: '',
        formFieldList: [],
        operator: 'GT', // 【对齐旧tr: 默认值GT】
        valType: 'fixedVal',
        fixedValOne: '',
        fixedValTwo: '',
        cellValOne: '',
        cellValTwo: '',
        stepIdOne: '',
        stepListOne: props.steps || [],
        formIdOne: '',
        formListOne: [],
        formFieldIdOne: '',
        formFieldListOne: [],
        stepIdTwo: '',
        formIdTwo: '',
        formListTwo: [],
        formFieldIdTwo: '',
        formFieldListTwo: '',
        errorMsg: ''
      }
    ],
    resultTrue: {
      submitType: 'nextStep',
      nextStepId: '',
      ccUserId: '',
      ccUserName: '',
      noticeUserId: '',
      noticeUserName: '',
      startPro: '',
      startProName: '',
      startProParams: [],
      resultFieldList: [
        {
          formFieldId: '',
          expression: {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: ''
          },
          fileList: []
        }
      ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象，这样字段选择行才显示】
      formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
      opinionExpression: '',
      fileList: []
    },
    resultFalse: {
      submitType: 'nextStep',
      nextStepId: '',
      ccUserId: '',
      ccUserName: '',
      noticeUserId: '',
      noticeUserName: '',
      startPro: '',
      startProName: '',
      startProParams: [],
      resultFieldList: [
        {
          formFieldId: '',
          expression: {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: ''
          },
          fileList: []
        }
      ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象，这样字段选择行才显示】
      formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
      opinionExpression: '',
      isErrorMsg: false
    }
  };
  updateConfig();
}

/** 添加路由配置 - 【对齐旧tr: copyStepRouter】 */
function addRouterConfig() {
  processRouterInitConfig.value.push({
    conditionList: [
      {
        stepId: '',
        stepList: props.steps || [],
        formId: '',
        formList: [],
        formFieldId: '',
        formFieldList: [],
        operator: 'GT', // 【对齐旧tr: 默认值GT】
        valType: 'fixedVal',
        fixedValOne: '',
        fixedValTwo: '',
        cellValOne: '',
        cellValTwo: '',
        stepIdOne: '',
        stepListOne: props.steps || [],
        formIdOne: '',
        formListOne: [],
        formFieldIdOne: '',
        formFieldListOne: [],
        stepIdTwo: '',
        formIdTwo: '',
        formListTwo: [],
        formFieldIdTwo: '',
        formFieldListTwo: '',
        errorMsg: ''
      }
    ],
    resultTrue: {
      submitType: 'nextStep',
      nextStepId: '',
      ccUserId: '',
      ccUserName: '',
      noticeUserId: '',
      noticeUserName: '',
      startPro: '',
      startProName: '',
      startProParams: [],
      resultFieldList: [
        {
          formFieldId: '',
          expression: {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: ''
          },
          fileList: []
        }
      ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象】
      formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
      opinionExpression: '',
      fileList: []
    },
    resultFalse: {
      submitType: 'nextStep',
      nextStepId: '',
      ccUserId: '',
      ccUserName: '',
      noticeUserId: '',
      noticeUserName: '',
      startPro: '',
      startProName: '',
      startProParams: [],
      resultFieldList: [
        {
          formFieldId: '',
          expression: {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: ''
          },
          fileList: []
        }
      ], // 【对齐fix: 旧tr里resultFieldList初始有1个空对象】
      formFieldList: [], // 【对齐fix: 旧tr里是空数组，不使用publicAttStepList】
      opinionExpression: '',
      isErrorMsg: false
    }
  });
  updateConfig();
}

/** 删除路由配置 */
function deleteRouterConfig(routerIndex: number) {
  if (processRouterInitConfig.value.length > 1) {
    processRouterInitConfig.value.splice(routerIndex, 1);
    updateConfig();
  }
}

/** 复制路由条件 */
function copyStepRouter(index: number, routerIndex: number) {
  const item = JSON.parse(JSON.stringify(processRouterInitConfig.value[routerIndex].conditionList[index]));
  processRouterInitConfig.value[routerIndex].conditionList.push(item);
  updateConfig();
}

/** 删除路由条件 */
function deleteStepRouter(index: number, routerIndex: number) {
  if (processRouterInitConfig.value[routerIndex].conditionList.length > 1) {
    processRouterInitConfig.value[routerIndex].conditionList.splice(index, 1);
    updateConfig();
  }
}

/** 改变步骤选择 - 主条件 */
async function changeRouterStep(stepId: string, index: number, routerIndex: number) {
  const item = processRouterInitConfig.value[routerIndex].conditionList[index];
  item.formId = '';
  item.formFieldId = '';
  item.formList = [];
  item.formFieldList = [];
  if (!stepId) {
    updateConfig();
    return;
  }
  const { formList, fieldListByForm } = await _fetchStepFormsAndFields(stepId);
  item.formList = formList;
  // 默认选第一个表单（如果有），并写入对应字段列表
  if (formList.length > 0) {
    item.formId = formList[0].value;
    item.formFieldList = fieldListByForm[formList[0].value] || [];
  }
  updateConfig();
}

/** 改变步骤选择 - 值1 */
async function changeRouterStepValOne(stepId: string, index: number, routerIndex: number) {
  const item = processRouterInitConfig.value[routerIndex].conditionList[index];
  item.formIdOne = '';
  item.formFieldIdOne = '';
  item.formListOne = [];
  item.formFieldListOne = [];
  if (!stepId) {
    updateConfig();
    return;
  }
  const { formList, fieldListByForm } = await _fetchStepFormsAndFields(stepId);
  item.formListOne = formList;
  if (formList.length > 0) {
    item.formIdOne = formList[0].value;
    item.formFieldListOne = fieldListByForm[formList[0].value] || [];
  }
  updateConfig();
}

/** 改变步骤选择 - 值2 */
async function changeRouterStepValTwo(stepId: string, index: number, routerIndex: number) {
  const item = processRouterInitConfig.value[routerIndex].conditionList[index];
  item.formIdTwo = '';
  item.formFieldIdTwo = '';
  item.formListTwo = [];
  item.formFieldListTwo = [];
  if (!stepId) {
    updateConfig();
    return;
  }
  const { formList, fieldListByForm } = await _fetchStepFormsAndFields(stepId);
  item.formListTwo = formList;
  if (formList.length > 0) {
    item.formIdTwo = formList[0].value;
    item.formFieldListTwo = fieldListByForm[formList[0].value] || [];
  }
  updateConfig();
}

/**
 * 切换表单时刷新字段列表（路由结果槽位 main/one/two）
 * - slot='main' 路由主线，slot='one' 路由分支1，slot='two' 路由分支2
 * - 每个槽位维护独立的 stepId/formId/formFieldId/formFieldList（路由结果3条独立管线）
 * - 切换表单后清空对应槽位的 formFieldId（旧字段可能不再适用）
 * - 仅"表单层"调用此函数，字段层 select 不要再调用（避免清空字段ID）
 */
async function onRouterFormChange(item: any, formValue: string, slot: 'main' | 'one' | 'two') {
  const stepId = slot === 'main' ? item.stepId : slot === 'one' ? item.stepIdOne : item.stepIdTwo;
  // 步骤或表单为空 → 清空对应槽位字段列表
  if (!stepId || !formValue) {
    if (slot === 'main') {
      item.formFieldList = [];
      item.formFieldId = '';
    }
    if (slot === 'one') {
      item.formFieldListOne = [];
      item.formFieldIdOne = '';
    }
    if (slot === 'two') {
      item.formFieldListTwo = [];
      item.formFieldIdTwo = '';
    }
    updateConfig();
    return;
  }
  // 拉取该步骤下所有表单的字段映射（一次请求拿全，避免每个表单单独请求）
  const { fieldListByForm } = await _fetchStepFormsAndFields(stepId);
  const fields = fieldListByForm[formValue] || [];
  // 写入字段列表并清空旧字段ID（用户需要重新选字段）
  if (slot === 'main') {
    item.formFieldList = fields;
    item.formFieldId = '';
  }
  if (slot === 'one') {
    item.formFieldListOne = fields;
    item.formFieldIdOne = '';
  }
  if (slot === 'two') {
    item.formFieldListTwo = fields;
    item.formFieldIdTwo = '';
  }
  updateConfig();
}

/** 改变提交类型 */
function changeSubmitType(type: string, resultType: string, routerIndex: number) {
  updateConfig();
}

/** 改变路由步骤结果 - 【对齐旧tr: 填充formId和formFieldList】 */
function changeRouterStepResult(nextStepId: string, routerIndex: number, resultType: string) {
  const result = processRouterInitConfig.value[routerIndex][resultType];
  const flowNodeData = props.allFlowNodeData?.[nextStepId];
  if (flowNodeData) {
    const formArr = flowNodeData.form?.formList;
    if (formArr) {
      const formFieldList: any[] = [];
      for (const item of formArr) {
        if (item.defaultForm) {
          const key = `${item.formId}#${item.formVersion}`;
          if (formFieldList.length === 0 && item.fields) {
            for (const field of item.fields) {
              // 【对齐fix: Naive UI NSelect 使用 value 字段而非 key】
              formFieldList.push({ label: field.fieldName, value: field.fieldId });
            }
          }
          if (result.formFieldList.length === 0) {
            result.formId = key;
            result.formFieldList = [...formFieldList];
          }
        }
      }
    }
  }
  updateConfig();
}

/**
 * 字段选择变化 - 路由结果槽位 main/one/two
 * - 字段层 NSelect 调用此函数（v-model 已写 formFieldId，此处只同步 + updateConfig）
 * - 不再调 onRouterFormChange（避免清空刚选好的字段ID）
 */
function onRouterFieldChange(item: any, val: string, slot: 'main' | 'one' | 'two') {
  // v-model 已经写好 val，这里不再重复赋值（仅作安全兜底）
  if (slot === 'main') item.formFieldId = val;
  else if (slot === 'one') item.formFieldIdOne = val;
  else if (slot === 'two') item.formFieldIdTwo = val;
  updateConfig();
}

/** 添加路由结果字段 */
function addRouterResult(routerIndex: number, resultType: string) {
  const result = processRouterInitConfig.value[routerIndex][resultType];
  if (!result.resultFieldList) {
    result.resultFieldList = [];
  }
  result.resultFieldList.push({
    formFieldId: '',
    expression: {
      workNameExpression: ''
    },
    fileList: []
  });
  updateConfig();
}

/** 删除路由结果字段 */
function delRouterResult(routerIndex: number, index: number, resultType: string) {
  const result = processRouterInitConfig.value[routerIndex][resultType];
  if (result.resultFieldList.length > 1) {
    result.resultFieldList.splice(index, 1);
    updateConfig();
  }
}

/** 处理字段行上传附件变化 - 【对齐旧tr handleChangeFile】 */
function handleChangeFile(info: any, routerIndex: number, index: number) {
  const fileList = [...info.fileList].map((file: any) => {
    if (file.response) {
      file.url = file.response.data.url;
      file.relativeUrl = file.response.data.relativeUrl;
    }
    return file;
  });
  processRouterInitConfig.value[routerIndex].resultTrue.resultFieldList[index].fileList = fileList;
  updateConfig();
}

/** 处理本步骤意见上传附件变化 - 【对齐旧tr handleResultChangeFile】 */
function handleResultChangeFile(info: any, routerIndex: number) {
  const fileList = [...info.fileList].map((file: any) => {
    if (file.response) {
      file.url = file.response.data.url;
      file.relativeUrl = file.response.data.relativeUrl;
    }
    return file;
  });
  processRouterInitConfig.value[routerIndex].resultTrue.fileList = fileList;
  updateConfig();
}

/** 选择抄送人 */
function setRouterCcUser(type: string, routerIndex: number) {
  currentRouterIndex.value = routerIndex;
  const resultType = type.includes('resultTrue') ? 'resultTrue' : 'resultFalse';
  const result = processRouterInitConfig.value[routerIndex][resultType];
  userSelectorRef.value?.open({
    visible: true,
    multiple: true,
    limit: 0,
    defaultValues: result.ccUserId ? result.ccUserId.split(',') : [],
    onConfirm: (users: any[]) => {
      result.ccUserId = users.map((u: any) => u.key).join(',');
      result.ccUserName = users.map((u: any) => u.name).join(',');
      updateConfig();
    }
  });
}

/** 选择通知人 */
function setRouterNoticeUser(type: string, routerIndex: number) {
  currentRouterIndex.value = routerIndex;
  const resultType = type.includes('resultTrue') ? 'resultTrue' : 'resultFalse';
  const result = processRouterInitConfig.value[routerIndex][resultType];
  userSelectorRef.value?.open({
    visible: true,
    multiple: true,
    limit: 0,
    defaultValues: result.noticeUserId ? result.noticeUserId.split(',') : [],
    onConfirm: (users: any[]) => {
      result.noticeUserId = users.map((u: any) => u.key).join(',');
      result.noticeUserName = users.map((u: any) => u.name).join(',');
      updateConfig();
    }
  });
}

/** 启动业务选择 */
function changeFlowModel(type: number, routerIndex: number) {
  const resultType = type === 1 ? 'resultTrue' : 'resultFalse';
  const result = processRouterInitConfig.value[routerIndex][resultType];
  startProcessSetRef.value?.add(
    result.startPro || '',
    result.startProName || '',
    result.startProParams || [],
    [],
    type,
    'stepRouter'
  );
}

/** 处理启动业务选择结果 */
function handleFlowModalOk(data: any) {
  const routerIndex = currentRouterIndex.value;
  const resultType = data.resultType === 1 ? 'resultTrue' : 'resultFalse';
  const result = processRouterInitConfig.value[routerIndex][resultType];
  result.startPro = data.processId;
  result.startProName = data.processName;
  result.startProParams = data.processParams || [];
  updateConfig();
}

/** 内容表达式 - 【对齐旧tr setContentExpression】 */
function setContentExpression(expression: any, type: string, routerIndex: number, index?: number) {
  contentExpressionType.value = type;
  contentExpressionRouterIndex.value = routerIndex;
  contentExpressionIndex.value = index ?? 0;
  contentExpressionData.value = expression || { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' };
  contentExpressionVisible.value = true;
}

/** 内容表达式确认 - 【对齐旧tr setWorkNameExp】 */
function handleContentExpressionOk(data: any) {
  const routerIndex = contentExpressionRouterIndex.value;
  const index = contentExpressionIndex.value;
  const type = contentExpressionType.value;

  if (type === 'resultTrue') {
    processRouterInitConfig.value[routerIndex].resultTrue.resultFieldList[index].expression = data;
  } else if (type === 'resultFalse') {
    processRouterInitConfig.value[routerIndex].resultFalse.resultFieldList[index].expression = data;
  } else if (type === 'resultTrueOpinionExpression') {
    processRouterInitConfig.value[routerIndex].resultTrue.opinionExpression = data;
  } else if (type === 'resultFalseOpinionExpression') {
    processRouterInitConfig.value[routerIndex].resultFalse.opinionExpression = data;
  }
  updateConfig();
}

/** 验证单元格值 */
function getExcelOneCellVal(cellVal: string, routerIndex: number) {
  message.info(`验证单元格值: ${cellVal}`);
}

/** 上传头像 */
function changeUploadIcon(options: any) {
  if (options.file.status === 'finished') {
    autoApproval.value.photo = options.file.response.data;
    updateConfig();
  }
}

/** 上传前校验 */
function beforeUpload(options: any) {
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(options.file)) return false;
  const isImage = options.file.type === 'image/jpeg' || options.file.type === 'image/png';
  if (!isImage) {
    message.error('只能上传图片文件!');
    return false;
  }
  const isLt2M = options.file.size / 1024 / 1024 < 2;
  if (!isLt2M) {
    message.error('图片大小不能超过 2MB!');
    return false;
  }
  return true;
}

/** 更新配置 */
function updateConfig() {
  const config = {
    autoApproval: autoApproval.value,
    processRouterInitConfig: processRouterInitConfig.value
  };
  emit('update:routerConfig', config);
  emit('change', config);
}

// 监听器
/** 监听 routerConfig prop 变化（切换步骤时重新加载） */
watch(
  () => props.routerConfig,
  newConfig => {
    // 2026-10-16 审计 N10：本监听器此前只处理 processRouterInitConfig，从不回填 autoApproval，
    // 导致"自动审批"开关/机器人名称/图标能设能存，重新打开却是默认关闭；
    // 而 updateConfig() 每次都把 autoApproval 一并下发，于是编辑任意一条路由条件
    // 就会用默认值把库里已保存的值覆盖掉。这里补齐回读。
    if (newConfig?.autoApproval && typeof newConfig.autoApproval === 'object') {
      autoApproval.value = {
        ...autoApproval.value,
        ...(newConfig.autoApproval as any)
      };
    }
    if (newConfig?.processRouterInitConfig && newConfig.processRouterInitConfig.length > 0) {
      // 服务端有数据：深克隆并归一化
      processRouterInitConfig.value = JSON.parse(JSON.stringify(newConfig.processRouterInitConfig));
      normalizeResultFieldList();
    } else if (!newConfig?.processRouterInitConfig || newConfig.processRouterInitConfig.length === 0) {
      // 服务端无数据：使用默认空配置并归一化
      processRouterInitConfig.value = [
        {
          conditionList: [
            {
              stepId: '',
              stepList: props.steps || [],
              formId: '',
              formList: [],
              formFieldId: '',
              formFieldList: [],
              operator: 'GT',
              valType: 'fixedVal',
              fixedValOne: '',
              fixedValTwo: '',
              cellValOne: '',
              cellValTwo: '',
              stepIdOne: '',
              stepListOne: props.steps || [],
              formIdOne: '',
              formListOne: [],
              formFieldIdOne: '',
              formFieldListOne: [],
              stepIdTwo: '',
              formIdTwo: '',
              formListTwo: [],
              formFieldIdTwo: '',
              formFieldListTwo: '',
              errorMsg: ''
            }
          ],
          resultTrue: {
            submitType: 'nextStep',
            nextStepId: '',
            ccUserId: '',
            ccUserName: '',
            noticeUserId: '',
            noticeUserName: '',
            startPro: '',
            startProName: '',
            startProParams: [],
            resultFieldList: [
              {
                formFieldId: '',
                expression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
                fileList: []
              }
            ],
            formFieldList: [],
            opinionExpression: '',
            fileList: []
          },
          resultFalse: {
            submitType: 'nextStep',
            nextStepId: '',
            ccUserId: '',
            ccUserName: '',
            noticeUserId: '',
            noticeUserName: '',
            startPro: '',
            startProName: '',
            startProParams: [],
            resultFieldList: [
              {
                formFieldId: '',
                expression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
                fileList: []
              }
            ],
            formFieldList: [],
            opinionExpression: '',
            isErrorMsg: false
          }
        }
      ];
      normalizeResultFieldList();
    }
  },
  { immediate: true }
);

/** 监听 steps 更新 - 确保下一步骤选项始终可用 */
watch(
  () => props.steps,
  newSteps => {
    if (newSteps && newSteps.length > 0) {
      nextStepOptions.value = newSteps;
    }
  },
  { immediate: true }
);

/** 监听 publicAttStepList 更新 - 优先使用 */
watch(
  () => props.publicAttStepList,
  newList => {
    if (newList && newList.length > 0) {
      nextStepOptions.value = newList;
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="process-router-panel">
    <NSpace vertical :size="16">
      <!-- 自动审批设置 - 【对齐旧tr: autoApproval】 -->
      <NCard title="自动审批设置" size="small">
        <div class="auto-approval-section">
          <span>本步骤自动审批:</span>
          <NSwitch v-model:value="autoApproval.isAuto" style="margin-left: 10px" @update:value="updateConfig" />
          <NInput
            v-model:value="autoApproval.robotName"
            placeholder="机器人名称"
            style="width: 120px; margin-left: 10px"
            @update:value="updateConfig"
          />
          <span style="margin-left: 10px">机器人头像:</span>
          <span class="iconsMain">
            <NUpload
              :action="fileAction"
              list-type="image"
              class="avatar-uploader"
              :headers="headers"
              :show-upload-list="false"
              :before-upload="beforeUpload"
              @change="changeUploadIcon"
            >
              <img v-if="autoApproval.photo" :src="'/api' + autoApproval.photo" alt="icons" width="40" height="40" />
              <!-- 【对齐旧tr: plus-circle 上传占位图标】 -->
              <Icon
                v-else
                icon="ant-design:plus-circle-outlined"
                style="position: relative; top: 0px; left: 0px; color: rgba(151, 152, 152, 1); font-size: 28px"
                aria-hidden="true"
              />
            </NUpload>
          </span>
        </div>
      </NCard>

      <!-- 步骤路由配置 - 【对齐旧tr: processRouterInitConfig】 -->
      <NCard title="步骤路由配置" size="small">
        <div
          v-for="(routerItem, routerIndex) in processRouterInitConfig"
          :key="routerIndex + 'f'"
          class="router-config-item"
        >
          <!-- 运算值配置 -->
          <div style="margin-left: 20px">
            <div class="router-title">
              运算值:
              <a href="#" @click.prevent="reLoadSetRouter(routerIndex)">重置</a>
            </div>

            <div v-for="(item, index) in routerItem.conditionList" :key="index" class="condition-row">
              <!--
                步骤选择：options 元素结构是 { key, label }（见 ProcessDefSet.mergeStepSources），
                没有 value 字段。NSelect 用哪个字段当值由 value-field 决定（默认取 'value'）。
                旧写法误写成 key-field="key"，而 NSelect 并没有 key-field 这个 prop，相当于没传，
                于是所有选项的值都解析成 undefined，表现为：
                  1) 选中任意步骤，v-model 只会收到 undefined，changeRouterStep 里 !stepId 直接 return，
                     后面"选表单 / 选组件"永远加载不出来；
                  2) naive-ui 内部用 valOptMap.set(option[valueField], option) 缓存"值→选项"，
                     全部落在同一个 undefined 键上、后遍历的覆盖先遍历的，
                     所以不管选哪一步，输入框回显都是步骤列表的最后一项「结束事件」。
                改成 value-field="key" 后：值取步骤 key、显示取 label，回显与联动都正确。
                本文件另 4 处同构下拉（值1/值2 的步骤、真假分支的下一步骤）已一并修正。
              -->
              <NSelect
                v-model:value="item.stepId"
                placeholder="选择业务步骤"
                style="width: 100px"
                :options="item.stepList || props.steps || []"
                value-field="key"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => changeRouterStep(val, Number(index), routerIndex)"
              />
              的
              <NSelect
                v-model:value="item.formId"
                placeholder="选择表单"
                style="width: 120px; margin-left: 10px"
                :options="item.formList"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => onRouterFormChange(item, val, 'main')"
              />
              的
              <NSelect
                v-model:value="item.formFieldId"
                placeholder="选择组件"
                style="width: 100px; margin-left: 10px"
                :options="item.formFieldList"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => onRouterFieldChange(item, val, 'main')"
              />
              的值

              <!-- 运算符 -->
              <NSelect
                v-model:value="item.operator"
                placeholder="选择运算符"
                style="width: 100px; margin-left: 10px"
                :options="operators"
                clearable
                filterable
                class="mgr10"
                @update:value="updateConfig"
              />

              <!-- 值类型 -->
              <NSelect
                v-model:value="item.valType"
                placeholder="选择值类型"
                style="width: 120px"
                :options="valueTypes"
                clearable
                filterable
                class="mgr10"
                @update:value="updateConfig"
              />

              <!-- 固定值 -->
              <template v-if="item.operator == 'BETWEEN'">值1：</template>
              <NInput
                v-if="item.valType == 'fixedVal'"
                v-model:value="item.fixedValOne"
                placeholder="输入固定值"
                style="width: 220px"
                class="mgr10"
                @update:value="updateConfig"
              />

              <!-- 单元格值 -->
              <NInput
                v-if="item.valType == 'cellVal'"
                v-model:value="item.cellValOne"
                placeholder="表格ID+sheet名称+单元格"
                style="width: 220px"
                class="mgr10"
                @update:value="updateConfig"
              />
              <!-- 【对齐旧tr: check-circle 验证按钮】 -->
              <Icon
                v-if="item.valType == 'cellVal'"
                icon="ant-design:check-circle-outlined"
                class="clickable-icon"
                style="margin-left: 5px; color: #08c; font-size: 16px"
                title="验证单元格值"
                aria-hidden="true"
                @click="getExcelOneCellVal(item.cellValOne, routerIndex)"
              />

              <!-- 表单字段值 - 第一组 -->
              <NSelect
                v-if="item.valType == 'formComponent'"
                v-model:value="item.stepIdOne"
                placeholder="选择步骤"
                style="width: 120px"
                :options="item.stepListOne || props.steps || []"
                value-field="key"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => changeRouterStepValOne(val, Number(index), routerIndex)"
              />
              <NSelect
                v-if="item.valType == 'formComponent'"
                v-model:value="item.formIdOne"
                placeholder="选择表单"
                style="width: 120px"
                :options="item.formListOne"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => onRouterFormChange(item, val, 'one')"
              />
              <NSelect
                v-if="item.valType == 'formComponent'"
                v-model:value="item.formFieldIdOne"
                placeholder="选择组件"
                style="width: 100px"
                :options="item.formFieldListOne"
                clearable
                filterable
                class="mgr10"
                @update:value="(val: string) => onRouterFieldChange(item, val, 'one')"
              />

              <!-- BETWEEN 的第二个值 -->
              <template v-if="item.operator == 'BETWEEN'">
                与 值2：
                <NInput
                  v-if="item.valType == 'fixedVal'"
                  v-model:value="item.fixedValTwo"
                  placeholder="输入固定值"
                  style="width: 220px; margin-top: 5px"
                  class="mgr10"
                  @update:value="updateConfig"
                />
                <NInput
                  v-if="item.valType == 'cellVal'"
                  v-model:value="item.cellValTwo"
                  placeholder="表格ID+sheet名称+单元格"
                  style="width: 220px; margin-top: 5px"
                  class="mgr10"
                  @update:value="updateConfig"
                />
                <!-- 【对齐旧tr: check-circle 验证按钮】 -->
                <Icon
                  v-if="item.valType == 'cellVal'"
                  icon="ant-design:check-circle-outlined"
                  class="clickable-icon"
                  style="margin-left: 5px; color: #08c; font-size: 16px"
                  title="验证单元格值"
                  aria-hidden="true"
                  @click="getExcelOneCellVal(item.cellValTwo, routerIndex)"
                />
                <NSelect
                  v-if="item.valType == 'formComponent'"
                  v-model:value="item.stepIdTwo"
                  placeholder="选择步骤"
                  style="width: 120px; margin-top: 5px"
                  :options="item.stepListTwo || props.steps || []"
                  value-field="key"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="(val: string) => changeRouterStepValTwo(val, Number(index), routerIndex)"
                />
                <NSelect
                  v-if="item.valType == 'formComponent'"
                  v-model:value="item.formIdTwo"
                  placeholder="选择表单"
                  style="width: 120px"
                  :options="item.formListTwo"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="(val: string) => onRouterFormChange(item, val, 'two')"
                />
                <NSelect
                  v-if="item.valType == 'formComponent'"
                  v-model:value="item.formFieldIdTwo"
                  placeholder="选择组件"
                  style="width: 100px"
                  :options="item.formFieldListTwo"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="(val: string) => onRouterFieldChange(item, val, 'two')"
                />
                之间
              </template>

              <!-- 错误提示 -->
              <NInput
                v-model:value="item.errorMsg"
                placeholder="输入错误提示"
                style="width: 180px"
                @update:value="updateConfig"
              />

              <!-- 操作按钮 - 【对齐旧tr: 4467-4475行 - 加号/减号按钮】 -->
              <!-- 加号按钮 - 【对齐旧tr: plus-circle】 -->
              <Icon
                icon="ant-design:plus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 5px; color: #18a058; font-size: 16px"
                aria-hidden="true"
                @click="copyStepRouter(Number(index), routerIndex)"
              />
              <!-- 减号按钮 - 【对齐旧tr: minus-circle, twoToneColor=red】 -->
              <Icon
                v-if="routerItem.conditionList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                class="clickable-icon"
                style="margin-left: 5px; color: #d03050; font-size: 16px"
                @click="deleteStepRouter(Number(index), routerIndex)"
              />

              <!-- 帮助提示 - 使用 #trigger 和 #content slot -->
              <NPopover v-if="item.valType == 'cellVal'" title="指定表格单元格规则说明" trigger="hover">
                <template #trigger>
                  <Icon
                    icon="ant-design:question-circle-outlined"
                    class="clickable-icon"
                    style="font-size: 14px; color: #08c; margin-left: 5px"
                    aria-hidden="true"
                  />
                </template>
                <template #default>
                  <p>示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2</p>
                  <p>格式：[表格名称].[表格ID]![sheet名称]![单元格]</p>
                  <p>备注：写入表格ID+!，系统自动获取表格ID对应的表格名称</p>
                </template>
              </NPopover>

              <NPopover v-if="item.valType == 'fixedVal'" title="日期格式说明" trigger="hover">
                <template #trigger>
                  <Icon
                    icon="ant-design:question-circle-outlined"
                    class="clickable-icon"
                    style="font-size: 14px; color: #08c; margin-left: 5px"
                    aria-hidden="true"
                  />
                </template>
                <template #default>
                  <p>日期格式：yyyy-MM-dd（2020-05-20）</p>
                  <p>日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）</p>
                  <p>日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）</p>
                  <p>日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）</p>
                </template>
              </NPopover>
            </div>

            <!-- 运算结果配置 -->
            <div style="margin-top: 10px">
              <div class="result-title">运算结果:</div>

              <!-- 结果为真 -->
              <div
                style="
                  margin-left: 20px;
                  margin-top: 10px;
                  display: flex;
                  align-items: center;
                  flex-wrap: wrap;
                  gap: 4px;
                "
              >
                <span>结果为真:</span>
                <NSelect
                  v-model:value="routerItem.resultTrue.submitType"
                  placeholder="选择操作类型"
                  style="width: 180px"
                  :options="submitResults"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="changeSubmitType('stepRouter', 'resultTrue', routerIndex)"
                />

                <!-- 下一步骤 -->
                <NSelect
                  v-if="routerItem.resultTrue.submitType == 'nextStep'"
                  v-model:value="routerItem.resultTrue.nextStepId"
                  placeholder="选择下一步骤"
                  style="width: 250px"
                  :options="nextStepOptions"
                  value-field="key"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="val => changeRouterStepResult(val, routerIndex, 'resultTrue')"
                />

                <!-- 下一步骤的字段设置 -->
                <template v-if="routerItem.resultTrue.submitType == 'nextStep'">
                  <div
                    v-for="(item, trueIndex) in routerItem.resultTrue.resultFieldList"
                    :key="trueIndex + 'g'"
                    class="result-row"
                  >
                    <NSelect
                      v-model:value="item.formFieldId"
                      placeholder="选择字段"
                      style="width: 140px"
                      :options="routerItem.resultTrue.formFieldList"
                      clearable
                      filterable
                      class="mgr10"
                    />
                    <span class="mgr10">的值设置为</span>
                    <!-- 【对齐旧tr: 上传附件】 -->
                    <NUpload
                      :action="fileAction"
                      :headers="headers"
                      :data="document"
                      :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                      :file-list="item.fileList"
                      @update:file-list="fileList => handleChangeFile({ fileList }, routerIndex, Number(trueIndex))"
                    >
                      <a class="mgr10" style="color: #18a058; cursor: pointer; white-space: nowrap">上传附件</a>
                    </NUpload>
                    <a
                      class="mgr10"
                      style="color: #18a058; cursor: pointer; white-space: nowrap"
                      @click="setContentExpression(item.expression, 'resultTrue', routerIndex, Number(trueIndex))"
                    >
                      内容表达式
                    </a>
                    <NInput
                      v-if="item.expression?.workNameExpression"
                      v-model:value="item.expression.workNameExpression"
                      :readonly="true"
                      style="width: 120px"
                      @click="setContentExpression(item.expression, 'resultTrue', routerIndex, Number(trueIndex))"
                    />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      style="color: #18a058; font-size: 16px"
                      aria-hidden="true"
                      @click="addRouterResult(routerIndex, 'resultTrue')"
                    />
                    <span v-if="routerItem.resultTrue.resultFieldList.length > 1" style="padding-left: 6px">
                      <Icon
                        icon="ant-design:minus-circle-outlined"
                        class="clickable-icon"
                        style="color: #d03050; font-size: 16px"
                        aria-hidden="true"
                        @click="delRouterResult(routerIndex, Number(trueIndex), 'resultTrue')"
                      />
                    </span>
                  </div>
                  <!-- 【对齐旧tr: 本步骤意见为 单独一行】 -->
                  <div class="result-row" style="margin-top: 8px">
                    <span class="mgr10">本步骤意见为</span>
                    <!-- 【对齐旧tr: 上传附件】 -->
                    <NUpload
                      :action="fileAction"
                      :headers="headers"
                      :data="document"
                      :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                      :file-list="routerItem.resultTrue.fileList"
                      @update:file-list="fileList => handleResultChangeFile({ fileList }, routerIndex)"
                    >
                      <a class="mgr10" style="color: #18a058; cursor: pointer; white-space: nowrap">上传附件</a>
                    </NUpload>
                    <a
                      class="mgr10"
                      style="color: #18a058; cursor: pointer; white-space: nowrap"
                      @click="
                        setContentExpression(
                          routerItem.resultTrue.opinionExpression,
                          'resultTrueOpinionExpression',
                          routerIndex
                        )
                      "
                    >
                      内容表达式
                    </a>
                    <NInput
                      v-if="routerItem.resultTrue.opinionExpression?.workNameExpression"
                      v-model:value="routerItem.resultTrue.opinionExpression.workNameExpression"
                      :readonly="true"
                      style="width: 120px"
                      @click="
                        setContentExpression(
                          routerItem.resultTrue.opinionExpression,
                          'resultTrueOpinionExpression',
                          routerIndex
                        )
                      "
                    />
                    （
                    <span style="color: red">都为真</span>
                    ）
                  </div>
                </template>

                <!-- 抄送人 -->
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'ccUser'"
                  v-model:value="routerItem.resultTrue.ccUserId"
                  placeholder="请选择抄送人"
                  style="display: none"
                  :read-only="true"
                  class="mgr10"
                />
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'ccUser'"
                  v-model:value="routerItem.resultTrue.ccUserName"
                  placeholder="请选择抄送人"
                  style="width: 250px"
                  :read-only="true"
                  @click="setRouterCcUser('stepRouter-resultTrue-ccUser', routerIndex)"
                >
                  <!-- 【对齐旧tr: plus-circle】 -->
                  <template #suffix>
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="setRouterCcUser('stepRouter-resultTrue-ccUser', routerIndex)"
                    />
                  </template>
                </NInput>
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'noticeUser'"
                  v-model:value="routerItem.resultTrue.noticeUserId"
                  placeholder="请选择通知人"
                  style="display: none"
                  :read-only="true"
                  class="mgr10"
                />
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'noticeUser'"
                  v-model:value="routerItem.resultTrue.noticeUserName"
                  placeholder="请选择通知人"
                  style="width: 250px"
                  :read-only="true"
                  @click="setRouterNoticeUser('stepRouter-resultTrue-noticeUser', routerIndex)"
                >
                  <template #suffix>
                    <!-- 【对齐旧tr: plus-circle】 -->
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="setRouterNoticeUser('stepRouter-resultTrue-noticeUser', routerIndex)"
                    />
                  </template>
                </NInput>

                <!-- 启动业务 -->
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'startPro'"
                  v-model:value="routerItem.resultTrue.startPro"
                  placeholder="选择启动业务"
                  style="display: none"
                  :read-only="true"
                />
                <NInput
                  v-if="routerItem.resultTrue.submitType == 'startPro'"
                  v-model:value="routerItem.resultTrue.startProName"
                  placeholder="选择启动业务"
                  style="width: 250px"
                  :read-only="true"
                  @click="changeFlowModel(1, routerIndex)"
                >
                  <!-- 【对齐旧tr: play-circle + plus-circle】 -->
                  <template #suffix>
                    <Icon
                      icon="ant-design:play-circle-outlined"
                      class="clickable-icon"
                      style="margin-right: 4px"
                      aria-hidden="true"
                    />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="changeFlowModel(1, routerIndex)"
                    />
                  </template>
                </NInput>
              </div>

              <!-- 结果为假 -->
              <div
                style="
                  margin-left: 20px;
                  margin-top: 10px;
                  display: flex;
                  align-items: center;
                  flex-wrap: wrap;
                  gap: 4px;
                "
              >
                <span>结果为假:</span>
                <NSelect
                  v-model:value="routerItem.resultFalse.submitType"
                  placeholder="选择操作类型"
                  style="width: 180px"
                  :options="submitResults"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="changeSubmitType('stepRouter', 'resultFalse', routerIndex)"
                />

                <!-- 下一步骤 -->
                <NSelect
                  v-if="routerItem.resultFalse.submitType == 'nextStep'"
                  v-model:value="routerItem.resultFalse.nextStepId"
                  placeholder="选择下一步骤"
                  style="width: 250px"
                  :options="nextStepOptions"
                  value-field="key"
                  clearable
                  filterable
                  class="mgr10"
                  @update:value="val => changeRouterStepResult(val, routerIndex, 'resultFalse')"
                />

                <!-- 下一步骤的字段设置 -->
                <template v-if="routerItem.resultFalse.submitType == 'nextStep'">
                  <div
                    v-for="(item, trueIndex) in routerItem.resultFalse.resultFieldList"
                    :key="trueIndex + 'h'"
                    class="result-row"
                  >
                    <NSelect
                      v-model:value="item.formFieldId"
                      placeholder="选择字段"
                      style="width: 140px"
                      :options="routerItem.resultFalse.formFieldList"
                      clearable
                      filterable
                      class="mgr10"
                    />
                    <span class="mgr10">的值设置为</span>
                    <a
                      class="mgr10"
                      style="color: #18a058; cursor: pointer; white-space: nowrap"
                      @click="setContentExpression(item.expression, 'resultFalse', routerIndex, Number(trueIndex))"
                    >
                      内容表达式
                    </a>
                    <NInput
                      v-if="item.expression?.workNameExpression"
                      v-model:value="item.expression.workNameExpression"
                      :readonly="true"
                      style="width: 120px"
                      @click="setContentExpression(item.expression, 'resultFalse', routerIndex, Number(trueIndex))"
                    />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      style="color: #18a058; font-size: 16px"
                      aria-hidden="true"
                      @click="addRouterResult(routerIndex, 'resultFalse')"
                    />
                    <span v-if="routerItem.resultFalse.resultFieldList.length > 1" style="padding-left: 6px">
                      <Icon
                        icon="ant-design:minus-circle-outlined"
                        class="clickable-icon"
                        style="color: #d03050; font-size: 16px"
                        aria-hidden="true"
                        @click="delRouterResult(routerIndex, Number(trueIndex), 'resultFalse')"
                      />
                    </span>
                  </div>
                  <!-- 【对齐旧tr: 本步骤意见为 单独一行】 -->
                  <div class="result-row" style="margin-top: 8px">
                    <span class="mgr10">本步骤意见为</span>
                    <a
                      class="mgr10"
                      style="color: #18a058; cursor: pointer; white-space: nowrap"
                      @click="
                        setContentExpression(
                          routerItem.resultFalse.opinionExpression,
                          'resultFalseOpinionExpression',
                          routerIndex
                        )
                      "
                    >
                      内容表达式
                    </a>
                    <NInput
                      v-if="routerItem.resultFalse.opinionExpression?.workNameExpression"
                      v-model:value="routerItem.resultFalse.opinionExpression.workNameExpression"
                      :readonly="true"
                      style="width: 120px"
                      @click="
                        setContentExpression(
                          routerItem.resultFalse.opinionExpression,
                          'resultFalseOpinionExpression',
                          routerIndex
                        )
                      "
                    />
                    <NCheckbox
                      v-model:checked="routerItem.resultFalse.isErrorMsg"
                      style="margin-left: 10px"
                      @update:checked="updateConfig"
                    >
                      显示错误提示
                    </NCheckbox>
                    （
                    <span style="color: red">都为假</span>
                    ）
                  </div>
                </template>

                <!-- 抄送人 -->
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'ccUser'"
                  v-model:value="routerItem.resultFalse.ccUserId"
                  placeholder="请选择抄送人"
                  style="display: none"
                  :read-only="true"
                />
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'ccUser'"
                  v-model:value="routerItem.resultFalse.ccUserName"
                  placeholder="请选择抄送人"
                  style="width: 250px"
                  :read-only="true"
                  @click="setRouterCcUser('stepRouter-resultFalse-ccUser', routerIndex)"
                >
                  <!-- 【对齐旧tr: plus-circle】 -->
                  <template #suffix>
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="setRouterCcUser('stepRouter-resultFalse-ccUser', routerIndex)"
                    />
                  </template>
                </NInput>

                <!-- 通知人 -->
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'noticeUser'"
                  v-model:value="routerItem.resultFalse.noticeUserId"
                  placeholder="请选择通知人"
                  style="display: none"
                  :read-only="true"
                />
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'noticeUser'"
                  v-model:value="routerItem.resultFalse.noticeUserName"
                  placeholder="请选择通知人"
                  style="width: 250px"
                  :read-only="true"
                  @click="setRouterNoticeUser('stepRouter-resultFalse-noticeUser', routerIndex)"
                >
                  <!-- 【对齐旧tr: plus-circle】 -->
                  <template #suffix>
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="setRouterNoticeUser('stepRouter-resultFalse-noticeUser', routerIndex)"
                    />
                  </template>
                </NInput>

                <!-- 启动业务 -->
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'startPro'"
                  v-model:value="routerItem.resultFalse.startPro"
                  placeholder="选择启动业务"
                  style="display: none"
                  :read-only="true"
                />
                <NInput
                  v-if="routerItem.resultFalse.submitType == 'startPro'"
                  v-model:value="routerItem.resultFalse.startProName"
                  placeholder="选择启动业务"
                  style="width: 250px"
                  :read-only="true"
                  @click="changeFlowModel(2, routerIndex)"
                >
                  <!-- 【对齐旧tr: play-circle + plus-circle】 -->
                  <template #suffix>
                    <Icon
                      icon="ant-design:play-circle-outlined"
                      class="clickable-icon"
                      style="margin-right: 4px"
                      aria-hidden="true"
                    />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      class="clickable-icon"
                      aria-hidden="true"
                      @click="changeFlowModel(2, routerIndex)"
                    />
                  </template>
                </NInput>

                （
                <span style="color: red">其中一项为假</span>
                ）
                <span style="display: inline-flex; align-items: center; gap: 4px; margin-left: 5px">
                  <!-- 加号按钮 -->
                  <Icon
                    icon="ant-design:plus-circle-outlined"
                    class="clickable-icon"
                    style="color: #18a058; font-size: 16px"
                    aria-hidden="true"
                    @click="addRouterConfig"
                  />
                  <!-- 减号按钮 -->
                  <Icon
                    v-if="processRouterInitConfig.length > 1"
                    aria-hidden="true"
                    icon="ant-design:minus-circle-outlined"
                    class="clickable-icon"
                    style="color: #d03050; font-size: 16px"
                    @click="deleteRouterConfig(routerIndex)"
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
      </NCard>
    </NSpace>

    <!-- 启动业务设置组件 -->
    <StartProcessSet ref="startProcessSetRef" @ok="handleFlowModalOk" />

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" />

    <!-- 内容表达式弹窗 - 【对齐旧tr: workNameExpression】 -->
    <ContentExpressionModal
      ref="contentExpressionModalRef"
      v-model:visible="contentExpressionVisible"
      :steps="props.steps"
      :step-sets="props.publicAttStepList"
      @ok="handleContentExpressionOk"
    />
  </div>
</template>

<style scoped lang="scss">
.process-router-panel {
  padding: 8px 0;
}

.auto-approval-section {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.iconsMain {
  display: inline-flex;
  align-items: center;
  margin-left: 5px;
}

.avatar-uploader {
  display: inline-block;
}

.router-config-item {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 2px dashed rgb(173, 173, 173);

  &:last-child {
    border-bottom: none;
  }
}

.router-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  font-weight: 500;

  a {
    color: var(--n-primary-color);
    text-decoration: none;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
}

.condition-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-left: 20px;
  margin-top: 10px;
}

.result-title {
  font-weight: 500;
  margin-top: 16px;
  margin-left: 20px;
}

.result-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  overflow-x: auto;
}

.result-row a,
.result-row span,
.result-row .mgr10 {
  white-space: nowrap;
  flex-shrink: 0;
}

.result-row .n-upload-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  line-height: 1;
  height: auto;
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}

.result-row .n-upload {
  align-self: center;
  display: inline-flex;
  align-items: center;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}

.mgr10 {
  margin-right: 10px;
}
</style>
