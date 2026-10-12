/**
 * useStepFormFieldCascade
 * ------------------------------------------------------------
 * 通用"步骤 → 表单 → 字段"三级级联选择 hook。
 *
 * 解决的问题（多个组件复用的同一类 bug）：
 *   - stepSet JSON 中 fields 为空时，字段下拉无内容
 *   - allStepSeting/stepSettingCache 命中不到时，表单单拉一次接口
 *   - 非 active step 时 allFlowNodeData/formManagementConfigs 没同步
 *   - 不同响应结构（root 是 array / data / rows / fields...）解析不一致
 *
 * 用法（典型三件套）：
 *
 *   const cascade = useStepFormFieldCascade({
 *     definitionId: () => props.definitionId,
 *     // 可选：父级已经传好的内存数据，命中率最高
 *     stepSets: () => props.stepSets,           // 形如 [{ stepId, stepSet }]
 *     steps: () => props.steps,                 // 形如 [{ key, label, stepSet }]
 *     allFlowNodeData: () => props.allFlowNodeData,
 *     formManagementConfigs: () => props.formManagementConfigs
 *   });
 *
 *   // 模板里
 *   cascade.steps / cascade.forms / cascade.fields  // 都是 computed Ref<Option[]>
 *
 *   // 选步骤/表单时调用
 *   cascade.onStepChange(stepId);   // 会重置 forms/fields 并填充 cascade.forms
 *   cascade.onFormChange(formKey);  // 会填充 cascade.fields
 *
 * 返回数据结构：
 *   steps:    Ref<{ label, value, ...raw }[]>
 *   forms:    Ref<{ label, value, formId, formVersion, fields: [...] }[]>
 *   fields:   Ref<{ label, value }[]>
 *   loading:  Ref<boolean>
 *
 * 兜底链路（按顺序尝试）：
 *   1) 父级传入的 stepSets 内存缓存
 *   2) 父级传入的 steps[i].stepSet
 *   3) 父级 allFlowNodeData[stepId].form.formList
 *   4) 父级 formManagementConfigs[stepId].formList
 *   5) API: fetchGetModelSteps(definitionId) 一次拉全部
 *   6) API: fetchGetStepSetting(definitionId, stepId) 单步兜底
 *   7) 字段兜底：API getFormFields(formId) 拉一次并缓存
 */

import { computed, ref, watch } from 'vue';
import { fetchGetModelSteps, fetchGetStepSetting } from '@/service/api/workflow';
import { getFormFields } from '@/service/api/formDesign/formDesign';

export interface StepOption {
  label: string;
  value: string;
  [k: string]: any;
}

export interface FormOption {
  label: string;
  value: string; // `${formId}#${formVersion}`
  formId: string;
  formVersion: string;
  fields: { label: string; value: string }[];
  [k: string]: any;
}

export interface FieldOption {
  label: string;
  value: string;
  [k: string]: any;
}

export interface UseStepFormFieldCascadeOptions {
  /** definitionId/modelId（用于调 API 兜底），传函数式让其保持响应式 */
  definitionId?: () => string | undefined;
  /** 20260805-P0-fix：步骤配置三元组隔离需要的 procVersion */
  procVersion?: () => number | undefined;
  /** 父级已加载的 stepSets 列表（包含 stepId / stepSet） */
  stepSets?: () => Array<{ stepId: string; stepSet?: string }> | undefined;
  /** 父级已加载的 steps 列表（包含 key / stepSet） */
  steps?: () => Array<{ key: string; stepSet?: string }> | undefined;
  /** 父级已加载的 allFlowNodeData（key=stepId） */
  allFlowNodeData?: () => Record<string, any> | undefined;
  /** 父级已加载的 formManagementConfigs（key=stepId） */
  formManagementConfigs?: () => Record<string, any> | undefined;
  /** 是否在外层 v-model 受控（默认 false：内部维护） */
  controlledStep?: () => string | undefined;
  controlledForm?: () => string | undefined;
  controlledField?: () => string | undefined;
}

export interface UseStepFormFieldCascadeReturn {
  steps: ReturnType<typeof ref<StepOption[]>>;
  forms: ReturnType<typeof ref<FormOption[]>>;
  fields: ReturnType<typeof ref<FieldOption[]>>;
  stepVal: ReturnType<typeof ref<string>>;
  formVal: ReturnType<typeof ref<string>>;
  formFieldVal: ReturnType<typeof ref<string>>;
  loading: ReturnType<typeof ref<boolean>>;

  /** 选项数据 */
  stepOptions: ReturnType<typeof computed<StepOption[]>>;
  formOptions: ReturnType<typeof computed<FormOption[]>>;
  fieldOptions: ReturnType<typeof computed<FieldOption[]>>;

  /** 事件 */
  onStepChange: (val: string) => Promise<void>;
  onFormChange: (val: string) => Promise<void>;
  onFieldChange: (val: string) => void;

  /** 主动重置 */
  reset: () => void;
}

// ============== 内部状态：跨实例共享 ==============
//
// 多个弹窗同时打开时，复用同一份 stepSet 缓存以减少接口。
// key 用 definitionId + stepId 区分，避免跨流程污染。
const globalStepSetCache: Record<string, string> = {};
const globalFormFieldsCache: Record<string, { label: string; value: string }[]> = {};
const globalFormListCache: Record<string, FormOption[]> = {};

function cacheKey(definitionId: string, stepId: string) {
  return `${definitionId}::${stepId}`;
}

// ============== 工具函数 ==============

/**
 * 解析 stepSet 文本（兼容 &quot; / 双层 JSON）
 */
export function parseStepSetJson(stepSetText: string | undefined): any {
  if (!stepSetText || stepSetText === '{}') return {};
  const text = stepSetText
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&');
  try {
    return JSON.parse(text);
  } catch {
    try {
      return JSON.parse(text || '{}');
    } catch {
      return {};
    }
  }
}

/**
 * 从 formListData（任意形态）抽出统一的 FormOption[]
 */
export function normalizeFormList(formListData: any[]): FormOption[] {
  if (!Array.isArray(formListData)) return [];
  return formListData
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
}

/**
 * 从任意响应根里抽出字段数组（getFormFields 兼容 5 种响应结构）
 */
export function extractFieldListFromResponse(res: any): any[] {
  if (!res) return [];
  const root = res?.data ?? res;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.rows)) return root.rows;
  if (Array.isArray(root?.records)) return root.records;
  if (Array.isArray(root?.list)) return root.list;
  if (Array.isArray(root?.items)) return root.items;
  if (Array.isArray(root?.fields)) return root.fields;
  return [];
}

/**
 * 把 stepSets 数组转成以多键索引的 dict。
 *
 * 背景：各 modal 的 NSelect v-model 用的是 steps[].key（或 stepId），而 stepSets 数组里每项用 stepId 作为主键。
 * 如果两套字段值不一致，就会出现 allStepSeting[stepVal.value] 永远 undefined。
 *
 * 这里同时按 stepId / key / id 三种字段名索引，调用方用 key 查找就能命中。
 *
 * @example
 *   const allStepSeting: Record<string, any> = buildStepSettingIndex(stepSets);
 *   const setting = allStepSeting[stepVal.value];
 */
export function buildStepSettingIndex(stepSets: any[] | undefined | null): Record<string, any> {
  const out: Record<string, any> = {};
  if (!Array.isArray(stepSets)) return out;
  for (const item of stepSets) {
    const ids = [item?.stepId, item?.key, item?.id].filter(v => v !== undefined && v !== null && v !== '').map(String);
    for (const k of ids) {
      if (!out[k]) out[k] = item;
    }
  }
  return out;
}

/**
 * 拉取某个 formId 的字段列表（带全局缓存）
 */
export async function loadFormFieldsForForm(
  definitionId: string,
  formId: string
): Promise<{ label: string; value: string }[]> {
  const key = `${definitionId}::form::${formId}`;
  if (globalFormFieldsCache[key]) return globalFormFieldsCache[key];

  try {
    const res: any = await getFormFields({ formId });
    const rawList = extractFieldListFromResponse(res);
    const list = rawList.map((fd: any) => ({
      label: fd.fieldName || fd.label || fd.name || String(fd.fieldId ?? fd.id ?? fd.key ?? ''),
      value: String(fd.fieldId ?? fd.id ?? fd.key ?? '')
    }));
    globalFormFieldsCache[key] = list;
    return list;
  } catch (e) {
    console.warn('[useStepFormFieldCascade] loadFormFields failed:', e);
    return [];
  }
}

/**
 * 从 stepSet 文本中抽出 formList（兼容 form/formConfig/formSetting 多种字段名）
 */
export function extractFormListFromStepSet(stepSetText: string | undefined): any[] {
  const json = parseStepSetJson(stepSetText);
  const formObj: any = json.form || json.formConfig || json.formSetting || {};
  return formObj.formList || formObj.form_list || formObj.formlist || [];
}

// ============== Hook 主函数 ==============

export function useStepFormFieldCascade(opts: UseStepFormFieldCascadeOptions = {}): UseStepFormFieldCascadeReturn {
  // ----- 内部 ref -----
  const stepVal = ref<string>(opts.controlledStep?.() ?? '');
  const formVal = ref<string>(opts.controlledForm?.() ?? '');
  const formFieldVal = ref<string>(opts.controlledField?.() ?? '');
  const steps = ref<StepOption[]>([]);
  const forms = ref<FormOption[]>([]);
  const fields = ref<FieldOption[]>([]);
  const loading = ref(false);

  // ----- computed 选项 -----
  const stepOptions = computed(() => steps.value);
  const formOptions = computed(() => forms.value.map(f => ({ label: f.label, value: f.value })));
  const fieldOptions = computed(() => fields.value);

  // ----- 受控值同步 -----
  if (opts.controlledStep) {
    watch(
      () => opts.controlledStep?.(),
      v => {
        if (v !== undefined && v !== stepVal.value) stepVal.value = v;
      }
    );
  }
  if (opts.controlledForm) {
    watch(
      () => opts.controlledForm?.(),
      v => {
        if (v !== undefined && v !== formVal.value) formVal.value = v;
      }
    );
  }
  if (opts.controlledField) {
    watch(
      () => opts.controlledField?.(),
      v => {
        if (v !== undefined && v !== formFieldVal.value) formFieldVal.value = v;
      }
    );
  }

  // ----- 步骤选项初始化 -----
  async function ensureStepOptions() {
    const stepSets = opts.stepSets?.();
    const stepList = opts.steps?.();

    if (Array.isArray(stepSets) && stepSets.length > 0) {
      steps.value = stepSets.map((s: any) => ({
        label: s.stepName || s.label || s.name || s.stepId || '',
        value: String(s.stepId || s.key || ''),
        ...s
      }));
      return;
    }
    if (Array.isArray(stepList) && stepList.length > 0) {
      steps.value = stepList.map((s: any) => ({
        label: s.label || s.stepName || s.name || '',
        value: String(s.key || s.stepId || ''),
        ...s
      }));
      return;
    }

    // 兜底：调 API
    const defId = opts.definitionId?.();
    if (!defId) return;
    loading.value = true;
    try {
      const res: any = await fetchGetModelSteps(defId);
      // request() 的 transform 已解包 R.data（return response.data.data），
      // 这里再取 .data 会拿到 undefined；两种形态都兼容。
      const dto = res?.steps ? res : res?.data;
      const list = dto?.steps || [];
      steps.value = list.map((s: any) => ({
        label: s.label || s.stepName || s.name || '',
        value: String(s.key || s.stepId || s.id || ''),
        ...s
      }));
    } catch (e) {
      console.warn('[useStepFormFieldCascade] fetchGetModelSteps failed:', e);
    } finally {
      loading.value = false;
    }
  }

  // ----- 拉取某步骤下的表单列表 -----
  async function loadFormsForStep(stepId: string): Promise<FormOption[]> {
    if (!stepId) return [];
    const defId = opts.definitionId?.() || '';
    const ck = cacheKey(defId, stepId);

    // 缓存命中
    if (globalFormListCache[ck]) return globalFormListCache[ck];

    let formList: any[] = [];

    // 1) stepSets / steps（父级已带）
    const stepSets = opts.stepSets?.() || [];
    if (stepSets.length > 0) {
      const ss = stepSets.find((s: any) => String(s.stepId) === String(stepId));
      if (ss?.stepSet) formList = extractFormListFromStepSet(ss.stepSet);
    }
    if (formList.length === 0) {
      const stepList = opts.steps?.() || [];
      const ss2 = stepList.find((s: any) => String(s.key) === String(stepId));
      if (ss2?.stepSet) formList = extractFormListFromStepSet(ss2.stepSet);
    }

    // 2) allFlowNodeData
    if (formList.length === 0) {
      const ad = opts.allFlowNodeData?.();
      const nodeData = ad?.[stepId];
      if (nodeData?.form?.formList) formList = nodeData.form.formList;
    }

    // 3) formManagementConfigs
    if (formList.length === 0) {
      const fmc = opts.formManagementConfigs?.()?.[stepId];
      if (fmc?.formList) formList = fmc.formList;
    }

    // 4) API 兜底：fetchGetModelSteps 一次拉全部 stepSet
    if (formList.length === 0 && defId) {
      try {
        const res: any = await fetchGetModelSteps(defId);
        const list = res?.stepSets || res?.data?.stepSets || [];
        for (const item of list) {
          const sid = String(item.stepId || item.key || '');
          if (sid && item.stepSet) globalStepSetCache[cacheKey(defId, sid)] = item.stepSet;
        }
        const ss = globalStepSetCache[ck];
        if (ss) formList = extractFormListFromStepSet(ss);
      } catch (e) {
        console.warn('[useStepFormFieldCascade] fetchGetModelSteps failed:', e);
      }
    }

    // 5) API 单步兜底
    if (formList.length === 0 && defId) {
      try {
        // 20260805-P0-fix：按 (modelId, procVersion, stepId) 三元组读取
        const procVersion = opts.procVersion?.() || 1;
        const r: any = await fetchGetStepSetting(defId, procVersion, stepId);
        const dto = r?.data;
        if (dto?.stepSet) {
          globalStepSetCache[ck] = dto.stepSet;
          formList = extractFormListFromStepSet(dto.stepSet);
        }
      } catch (e) {
        console.warn('[useStepFormFieldCascade] fetchGetStepSetting failed:', e);
      }
    }

    const normalized = normalizeFormList(formList);
    globalFormListCache[ck] = normalized;
    return normalized;
  }

  // ----- 选步骤事件 -----
  async function onStepChange(val: string) {
    stepVal.value = val;
    formVal.value = '';
    formFieldVal.value = '';
    forms.value = [];
    fields.value = [];
    if (!val) return;

    loading.value = true;
    try {
      forms.value = await loadFormsForStep(val);
    } finally {
      loading.value = false;
    }
  }

  // ----- 选表单事件 -----
  async function onFormChange(val: string) {
    formVal.value = val;
    formFieldVal.value = '';
    fields.value = [];
    if (!val) return;

    const target = forms.value.find(f => f.value === val);
    let fieldList = target?.fields || [];

    // 兜底：fields 为空时主动拉
    if (fieldList.length === 0 && target?.formId) {
      const defId = opts.definitionId?.() || '';
      fieldList = await loadFormFields(defId, target.formId);
      // 回写到 formList 缓存
      if (target && fieldList.length) {
        target.fields = fieldList;
      }
    }
    fields.value = fieldList;
  }

  function onFieldChange(val: string) {
    formFieldVal.value = val;
  }

  function reset() {
    stepVal.value = '';
    formVal.value = '';
    formFieldVal.value = '';
    forms.value = [];
    fields.value = [];
  }

  // 首次自动加载步骤选项（若已传入内存数据）
  if ((opts.stepSets?.()?.length ?? 0) > 0 || (opts.steps?.()?.length ?? 0) > 0) {
    ensureStepOptions();
  }

  return {
    steps,
    forms,
    fields,
    stepVal,
    formVal,
    formFieldVal,
    loading,
    stepOptions,
    formOptions,
    fieldOptions,
    onStepChange,
    onFormChange,
    onFieldChange,
    reset
  };
}
