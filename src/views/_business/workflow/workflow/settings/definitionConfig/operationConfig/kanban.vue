<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NColorPicker,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
// 2026-11-09：图标上传改用系统统一附件上传能力（见 docs/20260812-统一附件上传使用指南.md）
import { uploadFile } from '@/service/api/system/personal-setting';

// Props
const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  flowkbSet?: Record<string, any>;
}>();

// Emit
const emit = defineEmits<{
  (e: 'update:flowkbSet', value: Record<string, any>): void;
}>();

const message = useMessage();

defineOptions({
  name: 'Kanban',
  inheritAttrs: false
});

/**
 * 【关键修复】把 props.stepList（StepInfo[] 结构 {key, label}）转换为 NSelect 期望的 {label, value} 格式。
 * 之前直接 :options="stepList" 会让下拉打开后看不到任何选项，与 Bug 56 同根因。
 */
const stepOptions = computed(() => {
  const raw = props.stepList || [];
  return raw.map((s: any) => ({
    label: s.label || s.stepName || s.name || s.key || s.stepId || s.id,
    value: s.key || s.stepId || s.id || s.value
  }));
});

// 内部状态 - 必须先声明所有变量
const stepList = ref<any[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});
const flowkbSet = ref<Record<string, any>>({});

// 状态变量 - 【必须放在watch之前】
const tabFlag = ref(false);
const stepFlag = ref(false);
const showTabFlag = ref(false);
const tabStepIdList = ref<any[]>([]);
const tabStepStyle = ref('1');
const listFlag = ref(false);
const listStepIdList = ref<any[]>([]);
const listStepStyle = ref('1');
const badgeStyle = ref('1');
const listPosition = ref('top');
const statisticsFlag = ref(false);
const stepKbList = ref<any[]>([]);
const listKbList = ref<any[]>([]);

// 2026-11-09：字段清单配置的字典必须在 watch(immediate) 之前定义，
// 否则 watch 立即执行时 ensureColumnConfig() 会踩到 const 的暂时性死区（TDZ）。
/** 固定流程属性（红色行）：按需求固定为 7 项（2026-11-09：流程标题排在新建时间之前） */
const FIXED_COLUMN_FIELDS = [
  { key: 'title', name: '流程标题' },
  { key: 'startime', name: '新建时间' },
  { key: 'creator', name: '新建人' },
  { key: 'department', name: '所属部门' },
  { key: 'businessCate', name: '业务分类' },
  { key: 'businessStatus', name: '业务状态' },
  { key: 'businessStep', name: '业务步骤' }
];

/** 计算方式下拉 */
const computeTypeList = [
  { value: 'sum', label: '求和' },
  { value: 'avg', label: '均值' }
];

/** 统计方式下拉 */
const statTypeList = [
  { value: 'sum', label: '求和' },
  { value: 'count', label: '次数' },
  { value: 'avg', label: '均值' }
];

// 监听 props 变化
watch(
  () => props.flowkbSet,
  val => {
    if (val) {
      flowkbSet.value = val;
      tabFlag.value = val.tabStep?.tabFlag || false;
      stepFlag.value = val.tabStep?.stepFlag || false;
      showTabFlag.value = val.tabStep?.showTabFlag || false;
      listFlag.value = val.listStep?.listFlag || false;
      // 2026-10-16 审计 N12：本监听器漏了 4 个样式 ref，而 initFromProps 里是有的。
      // 结果切换步骤后它们仍保留上一个步骤的值，用户在新步骤动一下样式选择器，
      // changeStyle() 就把上一步的 步骤条样式/列表样式/角标/位置 一并写进新步骤并落库。
      tabStepStyle.value = val.tabStep?.tabStepStyle || '1';
      listStepStyle.value = val.listStep?.listStepStyle || '1';
      badgeStyle.value = val.listStep?.badgeStyle || '1';
      listPosition.value = val.listStep?.listPosition || 'top';
      statisticsFlag.value = val.statisticsFlag || false;
      tabStepIdList.value = val.tabStep?.tabStepIdList || [];
      listStepIdList.value = val.listStep?.listStepIdList || [];
      // 2026-11-09：列配置结构兜底（幂等，仅缺字段时补）
      ensureColumnConfig();
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.stepList,
  val => {
    if (val) {
      stepList.value = val;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.allFlowNodeData,
  val => {
    if (val) {
      allFlowNodeData.value = val;
    }
  },
  { immediate: true, deep: true }
);

// 同步数据到父组件
function syncToParent() {
  emit('update:flowkbSet', flowkbSet.value);
}

/**
 * 业务名称（2026-11-09）：
 * 业务表格页的标题，为空时业务表格页回退显示流程名称。
 */
function handleBusinessNameChange(value: string) {
  flowkbSet.value.businessName = value;
  syncToParent();
}

// 表单布局
const formItemLayout = reactive({
  labelCol: { span: 1 },
  wrapperCol: { span: 23 }
});

// 样式选项列表
const stepStyleList = [
  { value: '1', label: '默认步骤条' },
  { value: '2', label: '迷你步骤条' },
  // 2026-11-09 chenweihua：按需求新增「菜单样式」「tab样式」两个步骤条样式选项
  { value: '3', label: '菜单样式' },
  { value: '4', label: 'tab样式' }
];

const positionOptions = [
  { label: '上', value: 'top' },
  { label: '左', value: 'left' }
];

// 字段清单配置（2026-11-09）

/** 当前选中的步骤 */
const columnStepId = computed(() => flowkbSet.value.columnConfig?.stepId ?? null);

/** 当前选中的表单 */
const columnFormId = computed(() => flowkbSet.value.columnConfig?.formId ?? null);

/** 固定流程属性行 */
const columnFixedList = computed<any[]>(() => flowkbSet.value.columnConfig?.fixedList || []);

/** 所选表单的字段行 */
const columnFieldList = computed<any[]>(() => flowkbSet.value.columnConfig?.fieldList || []);

/** 所选步骤绑定的表单下拉（步骤变化后自动联动） */
const columnFormList = computed(() => {
  const stepId = columnStepId.value;
  if (!stepId) return [];
  const formArr: any[] = allFlowNodeData.value[String(stepId)]?.form?.formList || [];
  return formArr
    .filter((f: any) => f && f.formId)
    .map((f: any) => ({ label: f.formName || `${f.formId}#${f.formVersion}`, value: `${f.formId}.${f.formVersion}` }));
});

/**
 * 合并固定流程属性：保留已保存的显示开关，未保存过的默认显示。
 * 这样后续增删固定属性时老配置不会丢。
 */
function buildColumnFixedList(saved?: any[]) {
  return FIXED_COLUMN_FIELDS.map(def => {
    const hit = saved?.find((s: any) => s.key === def.key);
    return { key: def.key, name: def.name, show: hit?.show !== false };
  });
}

/** 表单字段 → 列配置行（默认全部显示，其余开关关闭） */
function buildColumnFieldList(fields?: any[]) {
  return (fields || []).map((fd: any) => ({
    fieldId: fd.fieldId,
    fieldName: fd.fieldName,
    show: true,
    customName: '',
    searchable: false,
    computed: false,
    computeType: 'sum',
    dynamic: false,
    dynamicName: '',
    statType: 'sum',
    // 2026-11-09：每行支持上传图标与背景色
    iconList: [],
    icon: '',
    backgroundColor: ''
  }));
}

/**
 * 图标上传：统一走系统附件上传（模块 workflow），只保存 fileHref 相对路径。
 * NUpload 的 custom-request 回调入参是 UploadFileInfo，真正的 File 在其 file 字段上。
 */
async function uploadColumnIcon(item: any, uploadFileInfo: any) {
  const raw = uploadFileInfo?.file ?? uploadFileInfo;
  if (!(raw instanceof File)) return;
  try {
    const uploaded = await uploadFile(raw, 'workflow');
    // uploadFile 返回形态可能是对象或数组，统一取第一个
    const info: any = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = info?.fileHref || info?.url || '';
    item.icon = href;
    item.iconList = href ? [href] : [];
    syncToParent();
  } catch (error: any) {
    message.error(error?.msg || error?.message || '图标上传失败');
  }
}

/**
 * fileHref 展示：后端存的是不带前导斜杠的相对路径，展示时补齐；
 * http(s)/data/blob 这类完整地址原样返回；空格等字符做一次编码，避免 src 失效。
 */
function normalizeFileHref(href: string) {
  const value = String(href || '').trim();
  if (!value) return '';
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  return `/${value.replace(/^\/+/, '').replace(/\s/g, '%20')}`;
}

/**
 * 固定属性顺序是否已与字典一致（2026-11-09：流程标题调到新建时间之前，
 * 老配置里存的是旧顺序，按字典重排一次，保证配置面板与业务表格列顺序一致）。
 */
function isFixedOrderMatched(list: any[]) {
  if (list.length !== FIXED_COLUMN_FIELDS.length) return false;
  return FIXED_COLUMN_FIELDS.every((def, index) => list[index]?.key === def.key);
}

/**
 * 确保 flowkbSet 中存在列配置结构。
 * 仅在缺字段或顺序与字典不一致时赋值（幂等），避免反复触发 props 的深层 watch。
 */
function ensureColumnConfig() {
  const cfg: any = flowkbSet.value;
  if (!cfg.columnConfig || typeof cfg.columnConfig !== 'object') {
    cfg.columnConfig = { stepId: null, formId: null, fixedList: buildColumnFixedList(), fieldList: [] };
    return cfg.columnConfig;
  }
  if (!Array.isArray(cfg.columnConfig.fixedList) || !isFixedOrderMatched(cfg.columnConfig.fixedList)) {
    // 重新赋值后顺序与字典一致，深层 watch 再次进来时条件不成立，不会形成循环
    cfg.columnConfig.fixedList = buildColumnFixedList(cfg.columnConfig.fixedList);
  }
  if (!Array.isArray(cfg.columnConfig.fieldList)) {
    cfg.columnConfig.fieldList = [];
  }
  // 兼容旧配置：补齐每行的图标/背景色字段
  cfg.columnConfig.fieldList.forEach((row: any) => {
    if (!row) return;
    if (!Array.isArray(row.iconList)) row.iconList = [];
    if (row.icon === undefined) row.icon = '';
    if (row.backgroundColor === undefined) row.backgroundColor = '';
  });
  return cfg.columnConfig;
}

/** 选择步骤：先清空表单/字段，再默认带出该步骤的默认表单 */
function handleColumnStepChange(stepId: any) {
  const cfg = ensureColumnConfig();
  cfg.stepId = stepId || null;
  cfg.formId = null;
  cfg.fieldList = [];
  const formArr: any[] = allFlowNodeData.value[String(stepId)]?.form?.formList || [];
  const def = formArr.find((f: any) => f && f.formId && f.defaultForm) || formArr.find((f: any) => f && f.formId);
  if (def) {
    cfg.formId = `${def.formId}.${def.formVersion}`;
    cfg.fieldList = buildColumnFieldList(def.fields);
  }
  syncToParent();
}

/** 选择表单：按该表单的字段重建字段清单 */
function handleColumnFormChange(formKey: any) {
  const cfg = ensureColumnConfig();
  cfg.formId = formKey || null;
  const formArr: any[] = allFlowNodeData.value[String(cfg.stepId)]?.form?.formList || [];
  const form = formArr.find((f: any) => f && `${f.formId}.${f.formVersion}` === formKey);
  cfg.fieldList = buildColumnFieldList(form?.fields);
  syncToParent();
}

// Refs
const inputRef = ref<any>(null);

onMounted(() => {
  initFromProps();
  init();
});

function initFromProps() {
  if (props.flowkbSet) {
    flowkbSet.value = props.flowkbSet;
    tabFlag.value = props.flowkbSet.tabStep?.tabFlag || false;
    stepFlag.value = props.flowkbSet.tabStep?.stepFlag || false;
    showTabFlag.value = props.flowkbSet.tabStep?.showTabFlag || false;
    listFlag.value = props.flowkbSet.listStep?.listFlag || false;
    tabStepStyle.value = props.flowkbSet.tabStep?.tabStepStyle || '1';
    listStepStyle.value = props.flowkbSet.listStep?.listStepStyle || '1';
    badgeStyle.value = props.flowkbSet.listStep?.badgeStyle || '1';
    listPosition.value = props.flowkbSet.listStep?.listPosition || 'top';
    statisticsFlag.value = props.flowkbSet.statisticsFlag || false;
    tabStepIdList.value = props.flowkbSet.tabStep?.tabStepIdList || [];
    listStepIdList.value = props.flowkbSet.listStep?.listStepIdList || [];

    // 对齐旧tr: 确保statistics数组存在
    if (!flowkbSet.value.statistics) {
      flowkbSet.value.statistics = [];
    }
  } else {
    // 对齐旧tr: 如果props.flowkbSet为空，初始化默认值
    flowkbSet.value = {
      option: true,
      tabStep: {
        tabFlag: false,
        stepFlag: false,
        showTabFlag: false,
        tabStepStyle: '1',
        tabStepIdList: []
      },
      listStep: {
        listFlag: false,
        listStepStyle: '1',
        badgeStyle: '1',
        listPosition: 'top',
        listStepIdList: []
      },
      statisticsFlag: false,
      statistics: []
    };
  }

  if (props.stepList) {
    stepKbList.value = JSON.parse(JSON.stringify(props.stepList));
    stepKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    stepKbList.value.push({ key: 'finish', label: '已完成' });
    listKbList.value = JSON.parse(JSON.stringify(props.stepList));
    listKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    listKbList.value.push({ key: 'finish', label: '已完成' });
  }

  // 2026-11-09：列配置结构兜底（幂等）
  ensureColumnConfig();
}

function init() {
  if (tabStepIdList.value.length <= 0) {
    tabStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }

  if (listStepIdList.value.length <= 0) {
    listStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }

  for (var i in stepKbList.value) {
    stepKbList.value[i].value = false;
    for (var j in tabStepIdList.value) {
      if (stepKbList.value[i].key == tabStepIdList.value[j].key) {
        stepKbList.value[i] = tabStepIdList.value[j];
        stepKbList.value[i].sort = Number(i) + 2;
      }
    }
  }

  for (var i in listKbList.value) {
    listKbList.value[i].value = false;
    for (var j in listStepIdList.value) {
      if (listKbList.value[i].key == listStepIdList.value[j].key) {
        listKbList.value[i] = listStepIdList.value[j];
        listKbList.value[i].sort = Number(i) + 2;
      }
    }
  }
}

function changeStyle() {
  flowkbSet.value.tabStep.tabStepStyle = tabStepStyle.value;
  flowkbSet.value.listStep.listStepStyle = listStepStyle.value;
  flowkbSet.value.listStep.badgeStyle = badgeStyle.value;
  flowkbSet.value.listStep.listPosition = listPosition.value;
  syncToParent();
}

function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
}

function isEnable(type: string) {
  if (type == 'tab') {
    tabFlag.value = !tabFlag.value;
    flowkbSet.value.tabStep.tabFlag = tabFlag.value;
  } else if (type == 'list') {
    listFlag.value = !listFlag.value;
    flowkbSet.value.listStep.listFlag = listFlag.value;
  } else if (type == 'step') {
    stepFlag.value = !stepFlag.value;
    flowkbSet.value.tabStep.stepFlag = stepFlag.value;
  } else if (type == 'showTabFlag') {
    showTabFlag.value = !showTabFlag.value;
    flowkbSet.value.tabStep.showTabFlag = showTabFlag.value;
  } else {
    statisticsFlag.value = !statisticsFlag.value;
    flowkbSet.value.statisticsFlag = statisticsFlag.value;
  }
  syncToParent();
}

function setFunConfig(index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index].value = !stepKbList.value[index].value;
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else if (type == 'list') {
    listKbList.value[index].value = !listKbList.value[index].value;
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
  syncToParent();
}

function updateStepFunConfig(obj: any, type: string) {
  // 显式初始化并收窄类型；历史 var 声明在非 tab/list 分支为 undefined，后续 push 会抛错
  let funArr: any[];
  if (type == 'tab') {
    funArr = tabStepIdList.value;
  } else if (type == 'list') {
    funArr = listStepIdList.value;
  } else {
    return;
  }

  for (const i in funArr) {
    const children = funArr[i];
    if (children.key == obj.key) {
      // for...in 的 i 为字符串键，splice 需要数字下标
      funArr.splice(Number(i), 1);
    }
  }
  if (obj.value) {
    funArr.push(obj);
  }
  funArr.sort(function (a: any, b: any) {
    return (a.sort || 0) - (b.sort || 0);
  });

  // 同步到 flowkbSet
  if (type == 'tab') {
    flowkbSet.value.tabStep.tabStepIdList = tabStepIdList.value;
  } else if (type == 'list') {
    flowkbSet.value.listStep.listStepIdList = listStepIdList.value;
  }
}

function editButton(index: number, type: string) {
  if (type == 'tab') {
    for (const i in stepKbList.value) {
      if (!stepKbList.value[i].label) {
        stepKbList.value[index].editable = true;
      }
      stepKbList.value[i].editable = false;
    }
    stepKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  } else {
    for (const j in listKbList.value) {
      if (!listKbList.value[j].label) {
        listKbList.value[index].editable = true;
      }
      listKbList.value[j].editable = false;
    }
    listKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  }
}

function handleEdit(value: string, index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index].label = value;
  } else {
    listKbList.value[index].label = value;
  }
}

function hideEdittable(index: number, label: string, type: string) {
  if (!label) {
    return message.error('内容不能为空');
  }
  if (type == 'tab') {
    stepKbList.value[index].label = label;
    for (var i in stepKbList.value) {
      stepKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else {
    listKbList.value[index].label = label;
    for (var i in listKbList.value) {
      listKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
  syncToParent();
}
</script>

<template>
  <NCard :bordered="false" :body-style="{ padding: 0 }">
    <NForm style="margin-top: 2px" v-bind="formItemLayout">
      <!-- 2026-11-09：业务名称与输入框单独占一行（不再和「是否启用」/步骤勾选挤在同一行） -->
      <NFormItem>
        <div class="column-config__name-row">
          <span class="column-config__label">业务名称</span>
          <NInput
            :value="flowkbSet.businessName || ''"
            placeholder="请输入业务名称"
            style="width: 180px"
            @update:value="handleBusinessNameChange"
          />
        </div>
      </NFormItem>
      <!-- tab步骤条配置 - 2026-11-09 chenweihua：按需求去掉「tab步骤条」label -->
      <NFormItem>
        <NCheckbox :checked="tabFlag" style="margin-right: 10px" @update:checked="isEnable('tab')">是否启用</NCheckbox>

        <div v-for="(item, index) in stepKbList" :key="index" style="display: inline-block">
          <NCheckbox
            :checked="item.value"
            :class="0 == index ? null : 'funConfigItem'"
            :disabled="index == 0"
            @update:checked="setFunConfig(index, 'tab')"
          ></NCheckbox>
          <template v-if="!item.editable && item.label">
            <span
              :key="index"
              role="button"
              tabindex="0"
              @click="editButton(index, 'tab')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ item.label }}
            </span>
          </template>
          <NInput
            v-else
            ref="inputRef"
            :value="item.label"
            style="width: 80px; margin-left: 8px"
            @change="(e: any) => handleEdit(e.target.value, index, 'tab')"
            @keyup.enter="hideEdittable(index, item.label, 'tab')"
            @blur="hideEdittable(index, item.label, 'tab')"
          />
        </div>
        <NSelect
          v-model:value="tabStepStyle"
          clearable
          style="margin-left: 10px; width: 130px"
          placeholder="请选择样式"
          :options="stepStyleList"
          @update:value="changeStyle"
        />
        <!-- 2026-11-09 chenweihua：位置下拉自「列表步骤条」行移到这里，紧跟在步骤条样式右侧 -->
        <NSelect
          v-model:value="listPosition"
          style="margin-left: 10px; width: 110px"
          placeholder="显示位置"
          :options="positionOptions"
          @update:value="changeStyle"
        />
      </NFormItem>

      <!--
 字段清单配置 - 2026-11-09 chenweihua：替换原「统计字段」整块。
           先选步骤、再选该步骤绑定的表单，然后按「固定流程属性（红）+ 表单字段（蓝）」列出字段清单
-->
      <NFormItem>
        <div class="column-config">
          <!-- 联动选择：步骤 → 该步骤绑定的表单 -->
          <div class="column-config__selector">
            <span class="column-config__label">选择步骤</span>
            <NSelect
              :value="columnStepId"
              placeholder="选择步骤"
              style="width: 200px"
              :options="stepOptions"
              clearable
              filterable
              :filter="filterOption"
              @update:value="handleColumnStepChange"
            />
            <span class="column-config__label">选择表单</span>
            <NSelect
              :value="columnFormId"
              placeholder="选择此步骤绑定的表单"
              style="width: 220px"
              :options="columnFormList"
              clearable
              filterable
              :filter="filterOption"
              @update:value="handleColumnFormChange"
            />
          </div>

          <!-- 字段清单 -->
          <div class="column-config__list">
            <!-- 固定流程属性（红色）：只控制是否显示，7 项横向排一行 -->
            <div class="column-config__fixed-row">
              <div v-for="item in columnFixedList" :key="item.key" class="column-config__fixed-item">
                <NSwitch v-model:value="item.show" size="small" />
                <span class="column-config__name column-config__name--fixed">{{ item.name }}</span>
              </div>
            </div>
            <!-- 所选表单字段（蓝色）：列显示 / 自定列名 / 设为搜索 / 计算列 / 动态数据 / 上传图标 / 背景色 / 统计方式 -->
            <div v-for="item in columnFieldList" :key="item.fieldId" class="column-config__row">
              <NSwitch v-model:value="item.show" size="small" />
              <span class="column-config__name column-config__name--form">{{ item.fieldName }}</span>
              <NInput v-model:value="item.customName" placeholder="请输入自定列名" style="width: 130px" />
              <span class="column-config__label">设为搜索</span>
              <NSwitch v-model:value="item.searchable" size="small" />
              <span class="column-config__label">计算列</span>
              <NSwitch v-model:value="item.computed" size="small" />
              <NSelect v-model:value="item.computeType" style="width: 90px" :options="computeTypeList" />
              <span class="column-config__label">动态数据</span>
              <NSwitch v-model:value="item.dynamic" size="small" />
              <NInput v-model:value="item.dynamicName" placeholder="请输入动态数据名称" style="width: 130px" />
              <!-- 2026-11-09：图标统一走统一附件上传（模块 workflow），按钮在容器内上下居中 -->
              <span class="column-config__label">上传图标</span>
              <div class="column-config__upload">
                <NUpload
                  :show-file-list="false"
                  accept="image/*"
                  :custom-request="({ file }: any) => uploadColumnIcon(item, file)"
                >
                  <NButton size="small">上传图标</NButton>
                </NUpload>
                <img v-if="item.icon" :src="normalizeFileHref(item.icon)" class="column-config__icon" alt="图标" />
              </div>
              <span class="column-config__label">背景色</span>
              <NColorPicker
                v-model:value="item.backgroundColor"
                class="column-config__color"
                style="width: 35px"
                :show-alpha="true"
              />
              <!-- 2026-11-09：统计方式下拉按截图保持在行末（背景色右侧） -->
              <NSelect v-model:value="item.statType" style="width: 90px" :options="statTypeList" />
            </div>
          </div>
        </div>
      </NFormItem>
    </NForm>
  </NCard>
</template>

<style lang="less" scoped>
.n-form-item {
  height: auto;
  /* 压缩两个表单项之间的默认 24px 空白 */
  margin-bottom: 2px;
}
/* 2026-11-09：NFormItem 会为校验提示预留 24px 高的空容器，这里无校验，直接隐藏去掉多余上下间距 */
.n-form-item :deep(.n-form-item-feedback-wrapper) {
  display: none;
}
/* 顶部标签容器：无 label 时不占位，这里顺带把 label 下方 6px 内边距也去掉 */
.n-form-item :deep(.n-form-item-label) {
  padding-bottom: 0;
}
.funConfigItem {
  margin-left: 20px;
}
.mgr10 {
  margin-right: 10px;
}

/* 字段清单配置（2026-11-09） */
.column-config__selector {
  display: flex;
  align-items: center;
  gap: 8px;
}
.column-config__list {
  margin-top: 4px;
}
/* 固定流程属性：7 项横向排一行，窄屏时自动换行兜底 */
.column-config__fixed-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 4px;
}
.column-config__fixed-item {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
}
/* 一行展示时名称跟随文字宽度，不再固定 100px */
.column-config__fixed-item .column-config__name {
  width: auto;
}
.column-config__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
/* 最后一行不再留底部空白 */
.column-config__row:last-child {
  margin-bottom: 0;
}
/* 上传图标容器：flex 布局让按钮与外层行垂直居中，不再撑宽 */
.column-config__upload {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
}
/* 颜色选择器收窄到 35px；宽度用行内样式，避免 scoped 样式进不到组件根节点不生效 */
.column-config__color {
  flex: none;
}
/* 隐藏控件内部色值文本（:deep 穿透子组件） */
.column-config__row :deep(.n-color-picker__value) {
  display: none;
}
/* 已上传图标预览 */
.column-config__icon {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}
.column-config__name {
  flex: none;
  width: 90px;
  font-size: 14px;
}
/* 固定流程属性：红色 */
.column-config__name--fixed {
  color: #e02e2e;
}
/* 所选表单字段：蓝色 */
.column-config__name--form {
  color: rgb(var(--primary-color));
}
.column-config__label {
  flex: none;
  color: var(--text-1);
  font-size: 14px;
}

/* 业务名称单独一行：占满整行并强制换行，勾选项自然落到下一行 */
.column-config__name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-bottom: 8px;
}
</style>
