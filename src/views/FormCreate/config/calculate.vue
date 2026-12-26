<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
}>();

const emit = defineEmits(['changeCondition']);

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

const calElement = ref<any[]>([]);
const controlElement = ref<any[]>([]);

let calculateMethodStr = '';
let formColumnJson: any = null;
let relaceIndex = 0;

function generateRule() {
  const rules: any[] = [];
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
}

function selectCalculateMethod() {
  props.data.valueDefault = props.data.calculateMethod;
  props.data.placeholder = props.data.valueDefault;
  calculateMethodStr = props.data.calculateMethod;
  props.data.calculateMethod = '';
  relaceIndex = 0;
}

function selectCalElement() {
  let elementName = '';
  if (formColumnJson != null) {
    elementName = `[${formColumnJson[props.data.calElement]}]`;
  }

  const valueDefault = props.data.valueDefault;
  if (valueDefault == undefined || valueDefault == '') {
    props.data.valueDefault = elementName;
  } else {
    const _inx = valueDefault.indexOf('[控件]');
    if (_inx >= 0) {
      relaceIndex = _inx + elementName.length;
      props.data.valueDefault = valueDefault.replace('[控件]', elementName);
    } else {
      props.data.valueDefault = `${valueDefault.slice(0, relaceIndex)},${elementName}${valueDefault.slice(relaceIndex)}`;
      relaceIndex = relaceIndex + elementName.length + 1;
    }
  }
  props.data.placeholder = props.data.valueDefault;
  props.data.calFormula = synCalFormula(props.data.valueDefault);
  props.data.calElement = '';
}

function updateValueDefault() {
  props.data.placeholder = props.data.valueDefault;
  props.data.calFormula = synCalFormula(props.data.valueDefault);
}

// 添加条件
function copyCondition() {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
}

// 删除条件
function delCondition(index: number | string) {
  props.data.condition.splice(Number(index), 1);
}

function handleChange(controlFields: any) {
  emit('changeCondition', controlFields);
}

onMounted(() => {
  const fcFormColumnArr = localStorage.getItem('fc-form-column-arr');
  if (fcFormColumnArr != null) {
    calElement.value = JSON.parse(fcFormColumnArr);
  }

  const fcFormColumnObj = localStorage.getItem('fc-form-column-json');
  if (fcFormColumnObj != null) {
    formColumnJson = JSON.parse(fcFormColumnObj);
  }

  const obj = resetControlData(props.data.condition, { data: props.data });
  controlElement.value = obj.controlElement;
  props.data.condition = obj.condition;
});

watch(
  () => props.data?.required,
  (val: boolean) => {
    if (val)
      validator.required = {
        required: true,
        message: `${props.data.label}必须填写`
      };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data?.pattern,
  (val: string) => {
    if (val)
      validator.pattern = {
        pattern: new RegExp(val),
        message: `${props.data.label}格式不匹配`
      };
    else validator.pattern = null;
    generateRule();
  }
);

function synCalFormula(_calFormula: string) {
  let _newCalFormula = '';
  if (_calFormula != undefined && _calFormula != null && _calFormula != '' && _calFormula.includes('[')) {
    const calFormulaArr = _calFormula.split('[');
    for (const i in calFormulaArr) {
      const formulaStr = calFormulaArr[i];
      if (formulaStr.includes(']')) {
        let flag = false;
        const cormulaArr = formulaStr.split(']');
        for (const key in formColumnJson) {
          if (cormulaArr[0] == formColumnJson[key]) {
            flag = true;
            _newCalFormula += `[${key}]${cormulaArr[1]}`;
          }
        }
        if (!flag) {
          _newCalFormula += formulaStr;
        }
      } else {
        _newCalFormula += formulaStr;
      }
    }
  }
  if (_newCalFormula != '') {
    return _newCalFormula;
  }
  return _calFormula;
}
</script>

<template>
  <div>
    <ElFormItem label="前缀">
      <ElInput v-model="data.prepend" placeholder="前缀"></ElInput>
    </ElFormItem>
    <ElFormItem label="后缀">
      <ElInput v-model="data.append" placeholder="后缀"></ElInput>
    </ElFormItem>
    <ElFormItem label="计算方式">
      <ElSelect v-model="data.calculateMethod" style="width: 100%" @change="selectCalculateMethod">
        <ElOption label="求和(数字相加)" value="SUM([控件])"></ElOption>
        <ElOption label="求差(数字相减)" value="DIFF([控件])"></ElOption>
        <ElOption label="求最大值" value="MAX([控件])"></ElOption>
        <ElOption label="求最小值" value="MIN([控件])"></ElOption>
        <ElOption label="求绝对值" value="ABS([控件])"></ElOption>
        <ElOption label="求平均值" value="AVG([控件])"></ElOption>
        <ElOption label="求人民币大写形式" value="RMB([控件])"></ElOption>
        <ElOption label="计算两个日期相差天数" value="DAY([控件])"></ElOption>
        <ElOption label="计算两个日期相差小时数" value="HOUR([控件])"></ElOption>
        <ElOption label="计算两个日期的时间差" value="DATE([控件])"></ElOption>
        <ElOption label="表单组件拼接" value="SPLICE([控件])"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="选择计算控件">
      <ElSelect v-model="data.calElement" style="width: 100%" @change="selectCalElement">
        <ElOption v-for="item in calElement" :key="item.key" :label="item.value" :value="item.key"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="计算公式">
      <ElInput v-model="data.valueDefault" placeholder="计算公式" @change="updateValueDefault"></ElInput>
    </ElFormItem>
    <ElFormItem label="数值精度">
      <ElInputNumber
        v-model="data.precision"
        controls-position="right"
        placeholder="数值精度"
        :min="0"
        :max="10"
      ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="是否动态显示">
      <ElSwitch v-model="data.isShowCondition"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <ElInput v-model="item.conditionValue" placeholder="条件值" style="width: 89%; margin-bottom: 5px"></ElInput>
        <ElSelect
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%; margin-bottom: 5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)"
        >
          <ElOption v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></ElOption>
        </ElSelect>
        <AIcon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <AIcon
          v-if="data.condition.length > 1"
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          two-tone-color="red"
          @click="delCondition(index)"
        />
      </div>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
  </div>
</template>
