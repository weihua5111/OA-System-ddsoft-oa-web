<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  NColorPicker,
  NDrawer,
  NForm,
  NFormItemGi,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSelect,
  NText,
  useMessage
} from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import { useI18n } from 'vue-i18n';
import { getFormFields } from '@/service/api/formDesign/formDesign';
import { getModelSteps, loadProcs } from '@/api-legacy/flow';
import DatabaseConnectionConfig from '../components/DatabaseConnectionConfig.vue';

// props
const props = defineProps<{
  lightUpList?: any[];
  showVisible: boolean;
  showForm?: boolean;
}>();
// emit
const emit = defineEmits<{
  (e: 'close', list: any[]): void;
}>();
const { t } = useI18n();
const message = useMessage();

defineOptions({ name: 'LightUp' });

// 响应式数据
const formItemLayout = {
  labelCol: { span: 1 },
  wrapperCol: { span: 23 }
};

const predefineColorsclone = ref([
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#c7158577'
]);

const compareTypeList = [
  { label: '等于', value: 'EQ' },
  { label: '大于', value: 'GT' },
  { label: '小于', value: 'LT' },
  { label: '大于等于', value: 'GE' },
  { label: '小于等于', value: 'LE' },
  { label: '不等于', value: 'NE' },
  { label: '介于', value: 'BT' }
];

const dataSourceList = ref([
  { id: 'form', name: '表单字段' },
  { id: 'sql', name: 'sql值' },
  { id: 'Interface', name: '接口值' },
  { id: 'fixed', name: '固定值' }
]);

const dataSourceOptions = computed(() => {
  return dataSourceList.value.map(item => ({
    label: item.name,
    value: item.id
  }));
});

/**
 * 【修复下拉回显 Bug】NSelect 取值字段是 valueField（默认 'value'），
 * 只写 { key, label } 会让所有选项取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，
 * 表现为"选哪项都回显成最后一项"。这里补 value = key，同时保留 key 兼容既有按 key 的逻辑。
 */
const statisticsTypeList = [
  { key: 'Sum', label: '求和' },
  { key: 'maximum', label: '最大' },
  { key: 'minimum', label: '最小' },
  { key: 'average', label: '平均' },
  { key: 'newest', label: '最新' }
].map(it => ({ ...it, value: it.key }));

const lightWarningList = ref<any[]>([]);
const processList = ref<any[]>([]);
const selectIndex = ref(0);
const selectType = ref('');

// 监听
watch(
  () => props.lightUpList,
  data => {
    if (data) {
      lightWarningList.value = JSON.parse(JSON.stringify(data));
      getProcessList();
    }
  },
  { immediate: true }
);

watch(
  () => props.showVisible,
  data => {
    if (data) {
      lightWarningList.value = props.lightUpList ? JSON.parse(JSON.stringify(props.lightUpList)) : [];
      getProcessList();
    }
  }
);

// 生命周期
onMounted(() => {
  if (!props.showForm) {
    dataSourceList.value = dataSourceList.value.filter((item, index) => index != 0);
  }
});

// 关闭
function handleHide() {
  emit('close', lightWarningList.value);
}

// 显示配置弹窗
function showConfigModal(idx: number, type?: string) {
  selectType.value = type || '';
  selectIndex.value = idx;
  if (type == 'two') {
    lightWarningList.value[idx].showConnectConfigModalTwo = true;
  } else {
    lightWarningList.value[idx].showConnectConfigModal = true;
  }
}

// 确认数据库连接
function confirm(data: any) {
  if (selectType.value == 'two') {
    lightWarningList.value[selectIndex.value].databaseConnectionConfigTwo = data;
  } else {
    lightWarningList.value[selectIndex.value].databaseConnectionConfig = data;
  }
}

// 设置业务值（index 缺省时重置全部亮灯项，对应 getProcessList 无业务列表时的全局清空）
function setProcessFormProcess(value: string, index?: number, type?: string) {
  const targets = index === undefined ? lightWarningList.value : [lightWarningList.value[index]];
  targets.forEach(item => {
    if (type == 'two') {
      item.processTwo = value;
    } else {
      item.process = value;
    }
  });
}

// 设置步骤值
function setProcessFormStep(value: string, index?: number, type?: string) {
  const targets = index === undefined ? lightWarningList.value : [lightWarningList.value[index]];
  targets.forEach(item => {
    if (type == 'two') {
      item.stepIdTwo = value;
    } else {
      item.stepId = value;
    }
  });
}

// 设置表单值
function setProcessFormForm(value: string, index?: number, type?: string) {
  const targets = index === undefined ? lightWarningList.value : [lightWarningList.value[index]];
  targets.forEach(item => {
    if (type == 'two') {
      item.formIdTwo = value;
    } else {
      item.formId = value;
    }
  });
}

// 设置字段值
function setProcessFormField(value: string, index?: number, type?: string) {
  const targets = index === undefined ? lightWarningList.value : [lightWarningList.value[index]];
  targets.forEach(item => {
    if (type == 'two') {
      item.formFieldIdTwo = value;
    } else {
      item.formFieldId = value;
    }
  });
}

// 业务变更
function processChange(value: string, option: any, index: number, type?: string) {
  if (type == 'two') {
    setProcessFormStep('', index, type);
    setProcessFormForm('', index, type);
    setProcessFormField('', index, type);
    getStepList(processList.value[option.key]?.modelid, index, type);
    setProcessFormProcess(value, index, type);
    lightWarningList.value[index].formListTwo = [];
    lightWarningList.value[index].fieldListTwo = [];
  } else {
    setProcessFormStep('', index);
    setProcessFormForm('', index);
    setProcessFormField('', index);
    getStepList(processList.value[option.key]?.modelid, index);
    setProcessFormProcess(value, index);
    lightWarningList.value[index].formList = [];
    lightWarningList.value[index].fieldList = [];
  }
}

// 步骤变更
function processStepChange(value: string, index: number, type?: string) {
  if (type == 'two') {
    setProcessFormForm('', index, type);
    setProcessFormField('', index, type);
    getProcessFormList(value, index, type);
    setProcessFormStep(value, index, type);
  } else {
    setProcessFormForm('', index);
    setProcessFormField('', index);
    getProcessFormList(value, index);
    setProcessFormStep(value, index);
  }
}

// 表单变更
function processFormChange(value: string, index: number, type?: string) {
  if (type == 'two') {
    setProcessFormField('', index, type);
    getProcessFormFieldList(value, index, type);
    setProcessFormForm(value, index, type);
  } else {
    setProcessFormField('', index);
    getProcessFormFieldList(value, index);
    setProcessFormForm(value, index);
  }
}

// 字段变更
function processFormFieldChange(value: string, index: number, type?: string) {
  setProcessFormField(value, index, type);
}

// 获取业务列表
async function getProcessList() {
  try {
    const res = await loadProcs();
    const data = res.data;
    if (data && data.length > 0) {
      processList.value = data;
    } else {
      setProcessFormProcess('');
      setProcessFormStep('');
      setProcessFormForm('');
      setProcessFormField('');
      processList.value = [];
    }
  } catch (error) {
    console.error('获取业务列表失败:', error);
    processList.value = [];
  }
}

// 获取业务步骤
async function getStepList(modelid: string, index: number, type?: string) {
  if (!modelid) return;
  try {
    const res = await getModelSteps(modelid);
    const data = res.data;
    if (type == 'two') {
      if (data?.steps?.length > 0) {
        lightWarningList.value[index].stepListTwo = data.steps;
        const stepSet: any = {};
        for (const item of data.stepSets || []) {
          stepSet[item.stepId] = item;
        }
        lightWarningList.value[index].stepSetTwo = stepSet;
      } else {
        setProcessFormStep('', index, type);
        setProcessFormForm('', index, type);
        setProcessFormField('', index, type);
        lightWarningList.value[index].stepListTwo = [];
        lightWarningList.value[index].stepSetTwo = {};
        lightWarningList.value[index].formListTwo = [];
        lightWarningList.value[index].fieldListTwo = [];
      }
    } else if (data?.steps?.length > 0) {
      lightWarningList.value[index].stepList = data.steps;
      const stepSet: any = {};
      for (const item of data.stepSets || []) {
        stepSet[item.stepId] = item;
      }
      lightWarningList.value[index].stepSet = stepSet;
    } else {
      setProcessFormStep('', index);
      setProcessFormForm('', index);
      setProcessFormField('', index);
      lightWarningList.value[index].stepList = [];
      lightWarningList.value[index].stepSet = {};
      lightWarningList.value[index].formList = [];
      lightWarningList.value[index].fieldList = [];
    }
  } catch (error) {
    console.error('获取步骤列表失败:', error);
  }
}

// 获取表单列表
function getProcessFormList(value: string, index: number, type?: string) {
  if (type == 'two') {
    const step = lightWarningList.value[index].stepSetTwo?.[value];
    if (step && step.stepSet) {
      const stepSetObj = typeof step.stepSet === 'string' ? JSON.parse(step.stepSet) : step.stepSet;
      lightWarningList.value[index].formListTwo = stepSetObj.form?.formList || [];
      if (lightWarningList.value[index].formListTwo?.length > 0) {
        if (lightWarningList.value[index].formIdTwo) {
          getProcessFormFieldList(lightWarningList.value[index].formIdTwo, index, type);
        } else {
          setProcessFormForm(lightWarningList.value[index].formListTwo[0].formId, index, type);
          getProcessFormFieldList(lightWarningList.value[index].formListTwo[0].formId, index, type);
        }
      } else {
        setProcessFormForm('', index, type);
        setProcessFormField('', index, type);
        lightWarningList.value[index].formListTwo = [];
        lightWarningList.value[index].fieldListTwo = [];
      }
    }
  } else {
    const step = lightWarningList.value[index].stepSet?.[value];
    if (step && step.stepSet) {
      const stepSetObj = typeof step.stepSet === 'string' ? JSON.parse(step.stepSet) : step.stepSet;
      lightWarningList.value[index].formList = stepSetObj.form?.formList || [];
      if (lightWarningList.value[index].formList?.length > 0) {
        if (lightWarningList.value[index].formId) {
          getProcessFormFieldList(lightWarningList.value[index].formId, index);
        } else {
          setProcessFormForm(lightWarningList.value[index].formList[0].formId, index);
          getProcessFormFieldList(lightWarningList.value[index].formList[0].formId, index);
        }
      } else {
        setProcessFormForm('', index);
        setProcessFormField('', index);
        lightWarningList.value[index].formList = [];
        lightWarningList.value[index].fieldList = [];
      }
    }
  }
}

// 获取表单字段列表
async function getProcessFormFieldList(formId: string, index: number, type?: string) {
  try {
    const res = await getFormFields({ formId });
    // 接口泛型未给出字段数组结构，运行时为字段对象数组，按边界数据局部断言
    const data = res.data as any;
    if (type == 'two') {
      if (data && data.length > 0) {
        lightWarningList.value[index].fieldListTwo = data;
        if (lightWarningList.value[index].formFieldIdTwo) {
          setProcessFormField(lightWarningList.value[index].formFieldIdTwo, index, type);
        } else {
          setProcessFormField(data[0].fieldId, index, type);
        }
      } else {
        setProcessFormField('', index, type);
        lightWarningList.value[index].fieldListTwo = [];
      }
    } else if (data && data.length > 0) {
      lightWarningList.value[index].fieldList = data;
      if (lightWarningList.value[index].formFieldId) {
        setProcessFormField(lightWarningList.value[index].formFieldId, index);
      } else {
        setProcessFormField(data[0].fieldId, index);
      }
    } else {
      setProcessFormField('', index);
      lightWarningList.value[index].fieldList = [];
    }
  } catch (error) {
    console.error('获取表单字段列表失败:', error);
  }
}

// 添加
function copy() {
  const obj = {
    compareType: undefined,
    dataSource: 'sql',
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    statisticsType: undefined,
    stepList: [],
    stepSet: {},
    formList: [],
    fieldList: [],
    showConnectConfigModal: false,
    databaseConnectionConfig: {},
    sql: '',
    Interface: '',
    fixed: '',
    color: '',
    prompt: '',
    stepListTwo: [],
    stepSetTwo: {},
    formListTwo: [],
    fieldListTwo: [],
    showConnectConfigModalTwo: false,
    databaseConnectionConfigTwo: {},
    sqlTwo: '',
    InterfaceTwo: '',
    fixedTwo: ''
  };
  lightWarningList.value.push(JSON.parse(JSON.stringify(obj)));
}

// 删除
function deleteLight(idx: number) {
  lightWarningList.value.splice(idx, 1);
}

// 过滤选项
function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
}

// 数据源变更
function changeDataSoure(e: string, index: number) {
  if (e == 'sql') {
    lightWarningList.value[index].showConnectConfigModal = false;
    lightWarningList.value[index].databaseConnectionConfig = {};
  }
}

// 数据源变更（第二个）
function changeDataSoureTwo(e: string, index: number) {
  if (e == 'sql') {
    lightWarningList.value[index].showConnectConfigModalTwo = false;
    lightWarningList.value[index].databaseConnectionConfigTwo = {};
  }
}

// 关闭回调
function onClose() {
  // noop
}
</script>

<template>
  <NDrawer
    class="authordrawer"
    :title="t('亮灯预警')"
    placement="right"
    :show="showVisible"
    width="40%"
    @update:show="handleHide"
  >
    <div v-for="(item, index) in lightWarningList" :key="index" style="margin-bottom: 10px">
      <NForm style="margin-top: 15px" v-bind="formItemLayout">
        <NFormItemGi label="值">
          <NSelect
            v-model:value="item.compareType"
            :options="compareTypeList"
            clearable
            style="width: 200px"
            placeholder="表达式"
          />
          <NSelect
            v-model:value="item.dataSource"
            clearable
            style="width: 200px"
            placeholder="请选择数据来源"
            :options="dataSourceOptions"
            @update:value="val => changeDataSoure(val, index)"
          />

          <!-- 表单字段数据来源 -->
          <template v-if="item.dataSource == 'form'">
            <NSelect
              class="specify-form-select"
              placeholder="选择业务"
              :value="item.process"
              :options="processList.map(i => ({ label: i.name, value: i.id }))"
              @update:value="(value, option) => processChange(value, option, index)"
            />
            <NSelect
              class="specify-form-select"
              placeholder="选择步骤"
              :value="item.stepId"
              :options="(item.stepList || []).map((i: any) => ({ label: i.label, value: i.key }))"
              @update:value="value => processStepChange(value, index)"
            />
            <NSelect
              class="specify-form-select"
              placeholder="选择表单"
              :value="item.formId"
              :options="(item.formList || []).map((i: any) => ({ label: i.formName, value: i.formId }))"
              @update:value="value => processFormChange(value, index)"
            />
            <NSelect
              class="specify-form-select"
              placeholder="选择组件"
              :value="item.formFieldId"
              :options="(item.fieldList || []).map((i: any) => ({ label: i.fieldName, value: i.fieldId }))"
              @update:value="value => processFormFieldChange(value, index)"
            />
            <NSelect
              v-model:value="item.statisticsType"
              :options="statisticsTypeList"
              clearable
              filterable
              placeholder="统计类型"
              style="width: 200px"
              :filter="filterOption"
              :style="{ minWidth: '120px', overflow: 'auto' }"
            />
          </template>

          <!-- SQL数据来源 -->
          <template v-if="item.dataSource == 'sql'">
            <NText tag="a" style="color: #1890ff; cursor: pointer" @click="showConfigModal(index)">设置连接：</NText>
            <NInput
              :value="item.databaseConnectionConfig?.database || ''"
              readonly
              placeholder="点击设置"
              style="width: 200px; margin-left: 15px"
              @click="showConfigModal(index)"
            />
            <NInput v-model:value="item.sql" placeholder="输入sql语句" style="width: 500px" />
            <DatabaseConnectionConfig
              :visible="item.showConnectConfigModal"
              :data="item.databaseConnectionConfig"
              @confirm="confirm"
              @cancel="onClose"
            />
          </template>

          <!-- 接口数据来源 -->
          <template v-if="item.dataSource == 'Interface'">
            <NInput v-model:value="item.Interface" placeholder="输入接口" style="width: 400px; margin-left: 15px" />
          </template>

          <!-- 固定值数据来源 -->
          <template v-if="item.dataSource == 'fixed'">
            <NInput v-model:value="item.fixed" placeholder="输入固定值" style="width: 400px; margin-left: 15px" />
          </template>

          <!-- 介于条件（第二个数据源） -->
          <template v-if="item.compareType == 'BT'">
            与
            <NSelect
              v-model:value="item.dataSourceTwo"
              clearable
              style="width: 200px"
              placeholder="请选择数据来源"
              :options="dataSourceOptions"
              @update:value="val => changeDataSoureTwo(val, index)"
            />

            <!-- 第二个数据源 - 表单字段 -->
            <template v-if="item.dataSourceTwo == 'form'">
              <NSelect
                class="specify-form-select"
                placeholder="选择业务"
                :value="item.processTwo"
                :options="processList.map(i => ({ label: i.name, value: i.id }))"
                @update:value="(value, option) => processChange(value, option, index, 'two')"
              />
              <NSelect
                class="specify-form-select"
                placeholder="选择步骤"
                :value="item.stepIdTwo"
                :options="item.stepListTwo?.map((i: any) => ({ label: i.label, value: i.key })) || []"
                @update:value="value => processStepChange(value, index, 'two')"
              />
              <NSelect
                class="specify-form-select"
                placeholder="选择表单"
                :value="item.formIdTwo"
                :options="item.formListTwo?.map((i: any) => ({ label: i.formName, value: i.formId })) || []"
                @update:value="value => processFormChange(value, index, 'two')"
              />
              <NSelect
                class="specify-form-select"
                placeholder="选择组件"
                :value="item.formFieldIdTwo"
                :options="item.fieldListTwo?.map((i: any) => ({ label: i.fieldName, value: i.fieldId })) || []"
                @update:value="value => processFormFieldChange(value, index, 'two')"
              />
              <NSelect
                v-model:value="item.statisticsTypeTwo"
                :options="statisticsTypeList"
                clearable
                filterable
                placeholder="统计类型"
                style="width: 200px"
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
              />
            </template>

            <!-- 第二个数据源 - SQL -->
            <template v-if="item.dataSourceTwo == 'sql'">
              <NText tag="a" style="color: #1890ff; cursor: pointer" @click="showConfigModal(index, 'two')">
                设置连接：
              </NText>
              <NInput
                :value="item.databaseConnectionConfigTwo?.database || ''"
                readonly
                placeholder="点击设置"
                style="width: 200px; margin-left: 15px"
                @click="showConfigModal(index, 'two')"
              />
              <NInput v-model:value="item.sqlTwo" placeholder="输入sql语句" style="width: 500px; margin-left: 15px" />
              <DatabaseConnectionConfig
                :visible="item.showConnectConfigModalTwo"
                :data="item.databaseConnectionConfigTwo"
                @confirm="confirm"
                @cancel="onClose"
              />
            </template>

            <!-- 第二个数据源 - 接口 -->
            <template v-if="item.dataSourceTwo == 'Interface'">
              <NInput
                v-model:value="item.InterfaceTwo"
                placeholder="输入接口"
                style="width: 400px; margin-left: 15px"
              />
            </template>

            <!-- 第二个数据源 - 固定值 -->
            <template v-if="item.dataSourceTwo == 'fixed'">
              <NInput v-model:value="item.fixedTwo" placeholder="输入固定值" style="width: 400px; margin-left: 15px" />
            </template>
            之间
          </template>

          <div class="btnblock">
            <span>亮灯颜色:</span>
            <div class="picker">
              <NColorPicker
                v-model:value="item.color"
                :show-alpha="true"
                :swatches="predefineColorsclone"
              ></NColorPicker>
            </div>
          </div>
          <NInput v-model:value="item.prompt" placeholder="风险提示" style="width: 200px" />
          <NIcon
            :component="AddOutline"
            style="margin-left: 5px; cursor: pointer"
            aria-hidden="true"
            @click="copy()"
          />
          <NIcon
            v-if="lightWarningList.length > 1"
            :component="RemoveOutline"
            aria-hidden="true"
            style="margin-left: 5px; color: red; cursor: pointer"
            @click="deleteLight(index)"
          />
        </NFormItemGi>
      </NForm>
    </div>
  </NDrawer>
</template>

<style lang="less" scoped>
:deep(.n-form-item) {
  height: auto;
}
.specify-form-select {
  width: 200px;
  flex-shrink: 0;
}
.btnblock {
  position: relative;
  display: inline-block;
  margin-right: 6px;
}
.picker {
  display: inline-block;
  position: relative;
  top: 10px;
  margin-left: 10px;
}
</style>
