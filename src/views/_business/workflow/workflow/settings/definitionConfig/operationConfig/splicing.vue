<script setup lang="ts">
/**
 * 拼接设置组件
 * 【对齐旧tr 旧tr\src\views\flow\operationConfig\splicing.vue 100%】
 *
 * 功能：
 * 1. 拼接条件设置 - 当某步骤某表单某字段的值满足条件时
 * 2. 选择业务/任务/项目/会议类型
 * 3. 步骤列表设置
 * 4. 拼接方向选择（正向/反向）
 * 5. 生效对象配置（全部/指定人员/指定部门/指定角色/指定职位）
 * 6. 时间范围和数据范围配置
 * 7. 业务选择器集成
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NInputNumber, NSelect, NSpace, NText, useMessage } from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import { getFormFields, getFormTypeList } from '@/service/api/formDesign/formDesign';
import RoleSelector from '@/views/_business/workflow/workflow/settings/legacyConfig/roleSelector.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import { getModelStepsTo } from '@/api-legacy/flow';
// 【修复控制台 "Failed to resolve component: FlowModal"】模板用 <FlowModal />，
// 导入名必须与模板标签一致（小驼峰 flowModal 解析不到 PascalCase 标签）。
import FlowModal from '../components/flowModal.vue';
import { operators } from '../common/dict';
import { deepCloneOr } from '../common/deepClone';
// 【修复控制台 "Failed to resolve component: SelectStep"】模板里用的是 <SelectStep />，
// Vue 解析组件时按标识符精确匹配，小驼峰导入名 selectStep 解析不到，必须与模板同名。
import SelectStep from './selectStep.vue';

const props = withDefaults(defineProps<Props>(), {
  stepList: () => [],
  allFlowNodeData: () => ({}),
  splicingSet: () => [],
  publicAttStepList: () => []
});

// 定义emit - 【新增：通知父组件splicingSet变更】
const emit = defineEmits<{
  (e: 'update:splicingSet', val: any[]): void;
}>();

defineOptions({
  name: 'Splicing'
});

interface Props {
  stepList: Array<any>;
  allFlowNodeData: Record<string, any>;
  splicingSet: Array<any>;
  publicAttStepList?: Array<any>;
}

// ==================== 计算属性 ====================

/**
 * 【关键修复】把 props.stepList（StepInfo[] 结构 {key, label}）转换为 NSelect 期望的 {label, value} 格式。
 * 之前直接 :options="stepList" 会让下拉打开后看不到任何选项，
 * 看起来像"选不上"，与 BasicOptionsPanel 的 Bug 56 是同样的根因。
 */
const stepOptions = computed(() => {
  const list = Array.isArray(props.stepList) ? props.stepList : [];
  return list.map((s: any) => {
    const value = s.value ?? s.stepId ?? s.id ?? s.key;
    const label = s.label ?? s.stepName ?? s.name ?? value;
    return { label, value };
  });
});

// ==================== 本地响应式数据 ====================

/**
 * 本地拼接设置数据 - 【新增：对齐数据双向绑定】
 * 使用本地变量避免 props 变化无法触发模板更新
 */
const localSplicingSet = ref<any[]>([]);

// 标记是否正在从父组件同步数据，避免循环触发
let isSyncingFromProps = false;

/**
 * 获取空的拼接设置项 - 【对齐旧tr: copySplicing方法中的obj对象】
 * 注意：此函数在 watch 中使用，必须在 watch 之前定义
 */
const getEmptySplicingItem = () => ({
  tableName: '',
  direction: '1',
  effective: '1',
  scope: '1',
  dataName: '',
  dataId: '',
  scopeName: '',
  scopeId: '',
  timeRange: null,
  stepId: undefined,
  formId: undefined,
  formFieldId: undefined,
  formList: [],
  formFieldList: [],
  operator: undefined,
  stepIdOne: undefined,
  stepOneList: [],
  formIdOne: undefined,
  formFieldIdOne: undefined,
  formOneList: [],
  formFieldOneList: [],
  processId: '',
  processName: '',
  valType: '1',
  type: '1',
  stepSet: {},
  splicingList: [
    {
      stepId: undefined,
      formId: undefined,
      formFieldId: undefined,
      formList: [],
      formFieldList: []
    }
  ]
});

// 监听 props.splicingSet 变化，初始化本地数据
watch(
  () => JSON.stringify(props.splicingSet ?? []),
  () => {
    // 旧值（newStr）被丢弃；我们只需要 props 当前引用，因此 JSON.stringify 后判定变更
    if (isSyncingFromProps) return;
    isSyncingFromProps = true;
    try {
      // 【20260806-P1-fix #F6】改深拷贝替代逐字段赋值，性能约 4x
      // 【20261013-P0-fix】structuredClone 无法克隆 Vue 响应式 Proxy（DataCloneError），
      // 改用对 Proxy 安全的 deepCloneOr（见 common/deepClone.ts 背景说明）。
      if (props.splicingSet && props.splicingSet.length > 0) {
        localSplicingSet.value = deepCloneOr(props.splicingSet, []);
      } else if (!localSplicingSet.value || localSplicingSet.value.length === 0) {
        localSplicingSet.value = [getEmptySplicingItem()];
      }
    } finally {
      isSyncingFromProps = false;
    }
  },
  { immediate: true }
);

// ==================== 常量定义 ====================

/** 运算符列表 - 【对齐旧tr: operators变量】 */
const operatorsRef = computed(() => operators);

/** 拼接方向选项 - 【对齐旧tr: 正向/反向选项】 */
const directionOptions = [
  { value: '1', label: '正向' },
  { value: '2', label: '反向' }
];

/** 生效对象选项 - 【对齐旧tr: objectList】 */
const objectList = ref([
  { value: '1', label: '全部' },
  { value: '2', label: '指定人员' },
  { value: '3', label: '指定部门' },
  { value: '4', label: '指定角色' },
  { value: '5', label: '指定职位' }
]);

/** 类型选项 - 业务/任务/项目/会议 */
const typeOptions = [
  { value: '1', label: '选择业务' },
  { value: '2', label: '选择任务' },
  { value: '3', label: '选择项目' },
  { value: '4', label: '选择会议' }
];

/** 真假选项 */
const booleanOptions = [
  { value: '1', label: '真' },
  { value: '2', label: '假' }
];

/** 数据范围选项 - 【对齐旧tr: dataScopeList】 */
const dataScopeList = ref([
  { value: '1', label: '当前用户' },
  { value: '2', label: '当前用户部门' },
  { value: '3', label: '当前用户公司' },
  { value: '4', label: '当前用户下属' },
  { value: '5', label: '指定用户' },
  { value: '6', label: '指定部门' },
  { value: '7', label: '指定角色' },
  { value: '8', label: '指定职位' }
]);

/** 职位列表 - 【对齐旧tr: positionList】 */
const positionList = ref<any[]>([]);

/** 当前选择的索引 */
const selectIndex = ref(0);

/** 当前选择类型（effective/scope） */
const selectType = ref('');

// ==================== 组件引用 ====================

const flowModalRef = ref();
const stepModalRef = ref();
const userSelectorRef = ref();
const deptSelectorRef = ref();
const roleSelectorRef = ref();

// ==================== 生命周期 ====================

onMounted(() => {
  getPositionList();
  // 【对齐旧tr: 初始化时如果没有数据，添加一个空项】
  if (!localSplicingSet.value || localSplicingSet.value.length === 0) {
    localSplicingSet.value = [getEmptySplicingItem()];
    emit('update:splicingSet', localSplicingSet.value);
  }
});

// ==================== 数据同步 ====================

/**
 * 监听 localSplicingSet 变化，同步到父组件 - 【新增：对齐数据联动】
 * 【20260806-P1-fix #F6】加 30ms debounce + 深拷贝避免 watch + 父组件回流导致的 N²
 * 【20261013-P0-fix】emit 侧 localSplicingSet 是响应式数组，structuredClone 会抛 DataCloneError
 */
let _splicingEmitTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  localSplicingSet,
  newVal => {
    if (_splicingEmitTimer) clearTimeout(_splicingEmitTimer);
    _splicingEmitTimer = setTimeout(() => {
      emit('update:splicingSet', deepCloneOr(newVal, []));
    }, 30);
  },
  { deep: true }
);

// ==================== 工具方法 ====================

/**
 * 过滤选项
 */
const filterOption = (pattern: string, option: any) => {
  return option.label?.toLowerCase().includes(pattern.toLowerCase()) ?? false;
};

// ==================== 核心业务方法 ====================

/**
 * 选择步骤 - 根据步骤加载表单和字段列表
 * 【对齐旧tr: changeStep方法】
 * 【修复】展示该步骤下所有表单（原代码仅过滤 defaultForm=true，且会因没默认表单导致空表单）
 *      + 兜底：当 fields 为空时主动调 getFormFields 拉一次
 */
/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 changeForm 填好
 * - v-model 已自动写 item.formFieldId.value
 */
const onFieldChange = () => {
  // 占位：选字段本身不触发额外数据加载
};

const changeStep = async (stepId: any, index: number) => {
  if (!stepId) return;
  const flowNodeData = props.allFlowNodeData[stepId];
  if (flowNodeData == undefined) return;
  const formArr: any[] = flowNodeData.form?.formList;
  if (!Array.isArray(formArr) || formArr.length === 0) return;

  // 列出所有表单（不再仅 defaultForm）
  const formList: any[] = formArr
    .filter((f: any) => f && f.formId != null && f.formId !== '')
    .map((f: any) => ({
      label: f.formName,
      value: `${f.formId}.${f.formVersion}`
    }));
  localSplicingSet.value[index].formList = formList;

  // 选第一个表单，并加载它的字段
  const firstForm = formArr.find((f: any) => f && f.formId != null && f.formId !== '');
  if (!firstForm) return;
  const firstKey = `${firstForm.formId}.${firstForm.formVersion}`;
  localSplicingSet.value[index].formId = firstKey;

  let fields = Array.isArray(firstForm.fields) ? firstForm.fields : [];
  if (fields.length === 0) {
    // 兜底：主动调 getFormFields
    try {
      const { getFormFields: apiGetFormFields } = await import('@/service/api/formDesign/formDesign');
      const res: any = await apiGetFormFields({ formId: firstForm.formId });
      const arr: any[] =
        res?.data?.rows ||
        res?.data?.records ||
        res?.data?.list ||
        res?.data?.items ||
        res?.data?.fields ||
        res?.data ||
        [];
      if (Array.isArray(arr)) fields = arr;
    } catch (e) {
      console.warn('[splicing] changeStep getFormFields fallback failed:', e);
    }
  }
  localSplicingSet.value[index].formFieldList = fields.map((f: any) => ({
    label: f.fieldName || f.name || String(f.fieldId ?? f.id ?? ''),
    value: String(f.fieldId ?? f.id ?? '')
  }));
  if (!localSplicingSet.value[index].formFieldId && fields[0]) {
    localSplicingSet.value[index].formFieldId = fields[0].fieldId ?? fields[0].id;
  }
};

/**
 * 改变表单 - 重新拉字段列表
 */
const changeForm = async (formId: any, index: number) => {
  if (!formId) return;
  const [formIdOnly] = String(formId).split('.');
  if (!formIdOnly) return;
  let fields: any[] = [];
  try {
    const { getFormFields: apiGetFormFields } = await import('@/service/api/formDesign/formDesign');
    const res: any = await apiGetFormFields({ formId: formIdOnly });
    const arr: any[] =
      res?.data?.rows ||
      res?.data?.records ||
      res?.data?.list ||
      res?.data?.items ||
      res?.data?.fields ||
      res?.data ||
      [];
    if (Array.isArray(arr)) fields = arr;
  } catch (e) {
    console.warn('[splicing] changeForm getFormFields failed:', e);
  }
  localSplicingSet.value[index].formFieldList = fields.map((f: any) => ({
    label: f.fieldName || f.name || String(f.fieldId ?? f.id ?? ''),
    value: String(f.fieldId ?? f.id ?? '')
  }));
  localSplicingSet.value[index].formFieldId = '';
};

/**
 * 添加新拼接设置项
 */
const addNewSplicing = () => {
  localSplicingSet.value.push(JSON.parse(JSON.stringify(getEmptySplicingItem())));
};

/**
 * 复制拼接设置项
 * 【对齐旧tr: copySplicing方法】
 */
const copySplicing = (index: number) => {
  const newItem = JSON.parse(JSON.stringify(getEmptySplicingItem()));
  localSplicingSet.value.push(newItem);
};

/**
 * 删除拼接设置项
 * 【对齐旧tr: deleteSplicing方法】
 */
const deleteSplicing = (idx: number) => {
  localSplicingSet.value.splice(idx, 1);
};

/**
 * 业务步骤变化 - 加载业务表单列表
 * 【对齐旧tr: processStepChange方法】
 */
const processStepChange = (value: any, index: number) => {
  setProcessFormForm('', index);
  setProcessFormField('', index);
  getProcessFormList(value, index);
  setProcessFormStep(value, index);
};

/**
 * 业务表单变化 - 加载业务表单字段列表
 * 【对齐旧tr: processFormChange方法】
 */
const processFormChange = (value: any, index: number) => {
  setProcessFormField('', index);
  getProcessFormFieldList(value, index);
  setProcessFormForm(value, index);
};

/**
 * 业务表单字段变化
 * 【对齐旧tr: processFormFieldChange方法】
 */
const processFormFieldChange = (value: any, index: number) => {
  setProcessFormField(value, index);
};

/**
 * 设置业务步骤值
 * 【对齐旧tr: setProcessFormStep方法】
 */
const setProcessFormStep = (value: any, index: number) => {
  localSplicingSet.value[index].stepIdOne = value;
};

/**
 * 设置业务表单值
 * 【对齐旧tr: setProcessFormForm方法】
 */
const setProcessFormForm = (value: any, index: number) => {
  localSplicingSet.value[index].formIdOne = value;
};

/**
 * 设置业务表单字段值
 * 【对齐旧tr: setProcessFormField方法】
 */
const setProcessFormField = (value: any, index: number) => {
  localSplicingSet.value[index].formFieldIdOne = value;
};

/**
 * 打开业务选择弹窗
 * 【对齐旧tr: changeFlowModel方法】
 */
const changeFlowModel = (index: number) => {
  flowModalRef.value?.show();
  selectIndex.value = index;
};

/**
 * 设置选中的业务
 * 【对齐旧tr: setFlowModal方法】
 */
const setFlowModal = (value: any[]) => {
  if (value && value.length > 0) {
    const flowData = value[0];

    localSplicingSet.value[selectIndex.value].processId = flowData.id;
    localSplicingSet.value[selectIndex.value].processName = flowData.name;

    setProcessFormStep('', selectIndex.value);
    setProcessFormForm('', selectIndex.value);
    setProcessFormField('', selectIndex.value);

    // 使用modelid加载业务步骤
    const modelId = flowData.modelid || flowData.id;
    getStepList(modelId, selectIndex.value);
  }
};

/**
 * 打开步骤列表设置弹窗
 * 【对齐旧tr: changeStepModal方法】
 */
const changeStepModal = (stepList: any[], stepSet: any, index: number) => {
  selectIndex.value = index;
  stepModalRef.value?.init(stepList, stepSet, localSplicingSet.value[index].splicingList);
};

/**
 * 设置步骤列表
 * 【对齐旧tr: setStepModal方法】
 */
const setStepModal = (value: any[]) => {
  if (value && value.length > 0) {
    localSplicingSet.value[selectIndex.value].splicingList = value;
  }
};

/**
 * 获取业务步骤列表
 * 【对齐旧tr: getStepList方法】
 */
const getStepList = async (modelid: string, index: number) => {
  if (!modelid) {
    return;
  }

  try {
    const res = await getModelStepsTo(modelid);

    if (res.success && res.code === 0 && res.data) {
      const steps = res.data.steps || [];

      if (steps.length > 0) {
        // 将步骤数据转换为 n-select 可用的 options 格式
        const stepOptions = steps.map((step: any) => ({
          label: step.name || step.stepName || step.label || step.id,
          value: step.id || step.stepId || step.value,
          ...step // 保留原始数据
        }));

        localSplicingSet.value[index].stepOneList = stepOptions;

        const stepSet: Record<string, any> = {};
        for (const item of res.data.stepSets || []) {
          stepSet[item.stepId] = item;
        }
        localSplicingSet.value[index].stepSet = stepSet;
      } else {
        setProcessFormStep('', index);
        setProcessFormForm('', index);
        setProcessFormField('', index);
        localSplicingSet.value[index].stepOneList = [];
        localSplicingSet.value[index].stepSet = {};
        localSplicingSet.value[index].formOneList = [];
        localSplicingSet.value[index].formFieldOneList = [];
      }
    } else {
      localSplicingSet.value[index].stepOneList = [];
    }
  } catch (error) {
    console.error('获取业务步骤失败:', error);
    setProcessFormStep('', index);
    setProcessFormForm('', index);
    setProcessFormField('', index);
    localSplicingSet.value[index].stepOneList = [];
    localSplicingSet.value[index].stepSet = {};
    localSplicingSet.value[index].formOneList = [];
    localSplicingSet.value[index].formFieldOneList = [];
  }
};

/**
 * 获取业务表单列表
 * 【对齐旧tr: getProcessFormList方法】
 */
const getProcessFormList = (value: any, index: number) => {
  if (!value) return;

  const step = localSplicingSet.value[index].stepSet[value];
  if (step && step.stepSet) {
    let formArr: any[] = [];
    try {
      formArr = JSON.parse(step.stepSet)?.form?.formList || [];
    } catch {
      formArr = [];
    }
    if (Array.isArray(formArr) && formArr.length > 0) {
      // 【修复】展示所有表单（原代码仅过滤 defaultForm=true）
      // 同时补 value：NSelect 取值字段是 'value'，只有 key 会导致回显恒为最后一项。
      const formList: any[] = formArr
        .filter((f: any) => f && f.formId != null && f.formId !== '')
        .map((f: any) => {
          const key = `${f.formId}.${f.formVersion}`;
          return { label: f.formName, key, value: key };
        });
      localSplicingSet.value[index].formOneList = formList;

      // 取第一个表单加载字段
      const firstForm = formArr.find((f: any) => f && f.formId != null && f.formId !== '');
      if (firstForm) {
        const key = `${firstForm.formId}.${firstForm.formVersion}`;
        localSplicingSet.value[index].formIdOne = key;
        const fields = Array.isArray(firstForm.fields) ? firstForm.fields : [];
        localSplicingSet.value[index].formFieldOneList = fields.map((f: any) => {
          const fk = f.fieldId ?? f.id ?? '';
          return {
            label: f.fieldName || f.name || String(fk),
            key: fk,
            value: fk
          };
        });
        if (!localSplicingSet.value[index].formFieldIdOne && fields[0]) {
          localSplicingSet.value[index].formFieldIdOne = fields[0].fieldId ?? fields[0].id;
        }
      }
    }
  }
};

/**
 * 获取业务表单字段列表
 * 【对齐旧tr: getProcessFormFieldList方法】
 */
const getProcessFormFieldList = async (formId: string, index: number) => {
  if (!formId) return;

  const arr = formId.split('.');
  const param = {
    formId: arr[0],
    version: arr[1]
  };

  try {
    const { data } = await getFormFields(param);
    if (data && data.length > 0) {
      for (const i in data) {
        data[i].key = data[i].fieldId;
        // NSelect 取值字段是 'value'，缺它会让所有选项取值都是 undefined、
        // naive-ui 的 valOptMap 互相覆盖，表现为"选哪项都回显成最后一项"。
        data[i].value = data[i].fieldId;
        data[i].label = data[i].fieldName;
      }
      localSplicingSet.value[index].formFieldOneList = data;
      if (localSplicingSet.value[index].formFieldIdOne) {
        setProcessFormField(localSplicingSet.value[index].formFieldIdOne, index);
      } else {
        setProcessFormField(data[0].fieldId, index);
      }
    } else {
      setProcessFormField('', index);
      localSplicingSet.value[index].formFieldOneList = [];
    }
  } catch (error) {
    console.error('获取表单字段失败:', error);
    setProcessFormField('', index);
    localSplicingSet.value[index].formFieldOneList = [];
  }
};

/**
 * 处理生效对象变化
 * 【对齐旧tr: handleObj方法】
 */
const handleObj = (e: any, index: number) => {
  localSplicingSet.value[index].dataName = '';
  localSplicingSet.value[index].dataId = '';
};

/**
 * 处理数据范围变化
 * 【对齐旧tr: handleScope方法】
 */
const handleScope = (e: any, index: number) => {
  localSplicingSet.value[index].scopeName = '';
  localSplicingSet.value[index].scopeId = '';
};

/**
 * 获取职位列表
 * 【对齐旧tr: getPositionList方法】
 */
const getPositionList = () => {
  if (positionList.value.length == 0) {
    positionList.value = [];
    getFormTypeList({ value: 'sys_user_position' }).then((res: any) => {
      if (res.code == 0) {
        positionList.value = [];
        const data = res.data;
        for (const i in data) {
          // 补 value：NSelect 默认取值字段是 'value'，只有 key 会让所有选项取值都是
          // undefined、naive-ui 的 valOptMap 互相覆盖，表现为"选哪项都回显最后一项"。
          const obj = {
            key: data[i].value,
            value: data[i].value,
            label: data[i].name,
            name: data[i].name
          };
          positionList.value.push(obj);
        }
      }
    });
  }
};

// ==================== 选择器方法 ====================

/**
 * 打开用户选择器
 * 【对齐旧tr: setUser方法】
 */
const setUser = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;
  const currentData = localSplicingSet.value[index];
  const selectedUsers = currentData.dataId ? [{ id: currentData.dataId, name: currentData.dataName }] : [];
  userSelectorRef.value?.show(selectedUsers);
};

/**
 * 用户选择器确认
 * 【对齐旧tr: userSelectorFun方法】
 */
const userSelectorFun = (data: any[]) => {
  if (data && data.length > 0) {
    if (selectType.value == 'effective') {
      localSplicingSet.value[selectIndex.value].dataName = data[0].name || data[0].nickName;
      localSplicingSet.value[selectIndex.value].dataId = data[0].id || data[0].userId;
    } else {
      localSplicingSet.value[selectIndex.value].scopeName = data[0].name || data[0].nickName;
      localSplicingSet.value[selectIndex.value].scopeId = data[0].id || data[0].userId;
    }
  }
};

/**
 * 打开部门选择器
 * 【对齐旧tr: setDept方法】
 */
const setDept = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;
  const currentData = localSplicingSet.value[index];
  // 部门选择器使用 key 作为 id，title 作为 name
  const selectedDept = currentData.dataId ? [{ key: currentData.dataId, title: currentData.dataName }] : [];
  deptSelectorRef.value?.show(selectedDept);
};

/**
 * 部门选择器确认
 * 【对齐旧tr: setSelectDept方法】
 */
const setSelectDept = (deptsList: any[]) => {
  if (deptsList && deptsList.length > 0) {
    if (selectType.value == 'effective') {
      localSplicingSet.value[selectIndex.value].dataName = deptsList[0].title || deptsList[0].name;
      localSplicingSet.value[selectIndex.value].dataId = deptsList[0].key || deptsList[0].id;
    } else {
      localSplicingSet.value[selectIndex.value].scopeName = deptsList[0].title || deptsList[0].name;
      localSplicingSet.value[selectIndex.value].scopeId = deptsList[0].key || deptsList[0].id;
    }
  }
};

/**
 * 打开角色选择器
 * 【对齐旧tr: setRole方法】
 */
const setRole = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;

  roleSelectorRef.value?.showSelect();
};

/**
 * 角色选择器确认
 * 【对齐旧tr: selectRole方法】
 */
const selectRole = (data: any[]) => {
  if (data && data.length > 0) {
    if (selectType.value == 'effective') {
      localSplicingSet.value[selectIndex.value].dataName = data[0].roleName || data[0].name;
      localSplicingSet.value[selectIndex.value].dataId = data[0].cloumId || data[0].id;
    } else {
      localSplicingSet.value[selectIndex.value].scopeName = data[0].roleName || data[0].name;
      localSplicingSet.value[selectIndex.value].scopeId = data[0].cloumId || data[0].id;
    }
  }
};

/**
 * 职位选择变化
 * 【对齐旧tr: handleRole方法】
 */
const handleRole = (e: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="splicing-wrapper">
    <!-- 20260105-陈伟华-性能优化:添加虚拟滚动容器 -->
    <div style="max-height: 70vh; overflow-y: auto">
      <div v-for="(item, index) in localSplicingSet" :key="index" class="splicing-item">
        <!-- 第一行：触发条件 -->
        <div class="splicing-row">
          <span class="label">当：</span>
          <NSelect
            v-model:value="item.stepId"
            placeholder="选择步骤"
            style="width: 140px"
            :options="stepOptions"
            clearable
            filterable
            :filter="filterOption"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="val => changeStep(val, index)"
          />
          <NSelect
            v-model:value="item.formId"
            placeholder="请选择表单"
            style="width: 140px"
            :options="item.formList"
            clearable
            filterable
            :filter="filterOption"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="val => changeForm(val, index)"
          />
          <!-- 字段层 NSelect：选字段后 v-model 自动写 formFieldId，此处仅占位（无需额外数据加载） -->
          <NSelect
            v-model:value="item.formFieldId"
            placeholder="请选择字段"
            style="width: 140px"
            :options="item.formFieldList"
            clearable
            filterable
            :filter="filterOption"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="onFieldChange"
          />
          <NSelect
            v-model:value="item.operator"
            placeholder="选择运算符"
            style="width: 100px"
            :options="operatorsRef"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
          />
        </div>

        <!-- 第二行：目标条件 -->
        <div class="splicing-row">
          <span class="label">时：</span>
          <NSelect
            v-model:value="item.type"
            placeholder="请选择"
            style="width: 140px"
            :options="typeOptions"
            clearable
            class="mgr10"
          />
          <NInput
            v-model:value="item.processName"
            placeholder="请选择业务"
            style="width: 200px"
            class="mgr10"
            readonly
            @click="changeFlowModel(index)"
          />
          <NSelect
            v-model:value="item.stepIdOne"
            placeholder="选择步骤"
            style="width: 140px"
            :options="item.stepOneList"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            @update:value="val => processStepChange(val, index)"
          />
          <NSelect
            v-model:value="item.formIdOne"
            placeholder="请选择表单"
            style="width: 140px"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            :options="item.formOneList"
            @update:value="val => processFormChange(val, index)"
          />
          <NSelect
            v-model:value="item.formFieldIdOne"
            placeholder="请选择字段"
            style="width: 140px"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
            :options="item.formFieldOneList"
            @update:value="val => processFormFieldChange(val, index)"
          />
        </div>

        <!-- 第三行：条件值 -->
        <div class="splicing-row">
          <span class="label">条件值：</span>
          <NSelect
            v-model:value="item.valType"
            placeholder="请选择"
            style="width: 100px"
            :options="booleanOptions"
            clearable
            class="mgr10"
          />
          <span class="label" style="margin-left: 10px">设置列表：</span>
          <span
            class="link-btn"
            role="button"
            tabindex="0"
            @click="changeStepModal(item.stepOneList, item.stepSet, index)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            配置列表
          </span>
        </div>

        <!-- 第四行：表格配置 -->
        <div class="splicing-row">
          <span class="label">表格名称：</span>
          <NInput
            v-model:value="item.tableName"
            placeholder="输入自定义表格名（默认业务名）"
            style="width: 220px"
            class="mgr10"
          />
          <span class="label">拼接方向：</span>
          <NSelect
            v-model:value="item.direction"
            placeholder="请选择拼接方向"
            style="width: 140px"
            class="mgr10"
            :options="directionOptions"
          />
        </div>

        <!-- 第五行：生效对象 -->
        <div class="splicing-row">
          <span class="label">生效对象：</span>
          <NSelect
            v-model:value="item.effective"
            placeholder="生效对象"
            style="width: 140px"
            clearable
            class="mgr10"
            :options="objectList"
            @update:value="val => handleObj(val, index)"
          />
          <NInput
            v-if="item.effective == 2"
            v-model:value="item.dataName"
            placeholder="请选择指定人"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setUser(index, 'effective')"
          />
          <NInput
            v-if="item.effective == 3"
            v-model:value="item.dataName"
            placeholder="请选择指定部门"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setDept(index, 'effective')"
          />
          <NInput
            v-if="item.effective == 4"
            v-model:value="item.dataName"
            placeholder="请选择指定角色"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setRole(index, 'effective')"
          />
          <NSelect
            v-if="item.effective == '5'"
            v-model:value="item.dataName"
            style="width: 140px"
            placeholder="请选择职位"
            :options="positionList"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            @update:value="handleRole"
          />
        </div>

        <!-- 第六行：时间范围 -->
        <div class="splicing-row">
          <span class="label">时间范围：</span>
          <NText>近</NText>
          <NInputNumber
            v-model:value="item.timeRange"
            :min="1"
            placeholder="为空是全部"
            style="width: 100px; margin-left: 10px"
            class="mgr10"
          />
          <NText>天</NText>
        </div>

        <!-- 第七行：数据范围 -->
        <div class="splicing-row">
          <span class="label">数据范围：</span>
          <NSelect
            v-model:value="item.scope"
            placeholder="请选择数据范围"
            style="width: 140px"
            clearable
            class="mgr10"
            :options="dataScopeList"
            @update:value="val => handleScope(val, index)"
          />
          <NInput
            v-if="item.scope == 5"
            v-model:value="item.scopeName"
            placeholder="请选择指定用户"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setUser(index, 'scope')"
          />
          <NInput
            v-if="item.scope == 6"
            v-model:value="item.scopeName"
            placeholder="请选择指定部门"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setDept(index, 'scope')"
          />
          <NInput
            v-if="item.scope == 7"
            v-model:value="item.scopeName"
            placeholder="请选择指定角色"
            style="width: 140px"
            readonly
            class="mgr10"
            @click="setRole(index, 'scope')"
          />
          <NSelect
            v-if="item.scope == '8'"
            v-model:value="item.scopeName"
            style="width: 140px"
            placeholder="请选择职位"
            :options="positionList"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            @update:value="handleRole"
          />
        </div>

        <!-- 操作按钮 -->
        <div class="splicing-actions">
          <NIcon :size="18" class="action-icon add" title="复制" aria-hidden="true" @click="copySplicing(index)">
            <AddOutline />
          </NIcon>
          <NIcon
            v-if="localSplicingSet.length > 1"
            :size="18"
            class="action-icon delete"
            aria-hidden="true"
            title="删除"
            @click="deleteSplicing(index)"
          >
            <RemoveOutline />
          </NIcon>
        </div>
      </div>

      <!-- 添加按钮 -->
      <NButton type="primary" ghost style="margin-top: 10px" @click="addNewSplicing">
        <template #icon>
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </template>
        添加拼接规则
      </NButton>
    </div>

    <!-- flowModal - 业务选择器 -->
    <FlowModal ref="flowModalRef" @confirm="setFlowModal"></FlowModal>
    <!-- selectStep - 步骤列表设置弹窗 -->
    <SelectStep ref="stepModalRef" @confirm="setStepModal"></SelectStep>
    <!-- userSelector - 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="1" v-bind="$attrs" @confirm="userSelectorFun" />
    <!-- deptSelector - 部门选择器 -->
    <DepartmentSelector ref="deptSelectorRef" v-bind="$attrs" @confirm="setSelectDept" />
    <!-- roleSelector - 角色选择器 -->
    <RoleSelector ref="roleSelectorRef" v-bind="$attrs" @confirm="selectRole"></RoleSelector>
  </div>
</template>

<style scoped lang="less">
.splicing-wrapper {
  padding: 10px;
}

.splicing-item {
  position: relative;
  padding: 12px;
  margin-bottom: 12px;
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 4px;
}

.splicing-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.splicing-row:last-child {
  margin-bottom: 0;
}

.label {
  color: var(--text-1);
  font-weight: 500;
  margin-right: 8px;
  min-width: 70px;
  /* 20261115-chenweihua：标签统一右对齐，等宽后冒号成一条竖线，右侧控件起点对齐 */
  text-align: right;
}

.mgr10 {
  margin-right: 10px;
}

.link-btn {
  cursor: pointer;
  color: #18a058;
  text-decoration: underline;
}

.link-btn:hover {
  color: #1bab6d;
}

.splicing-actions {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
}

.action-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.action-icon.add {
  color: #52c41a;
}

.action-icon.add:hover {
  color: #73d13d;
  background: #f6ffed;
}

.action-icon.delete {
  color: #ff4d4f;
}

.action-icon.delete:hover {
  color: #ff7875;
  background: #fff2f0;
}
</style>
