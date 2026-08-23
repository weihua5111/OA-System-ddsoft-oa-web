<template>
  <div>
    <el-form-item label="前缀">
      <el-input v-model="data.prepend" placeholder="前缀"></el-input>
    </el-form-item>
    <el-form-item label="后缀">
      <el-input v-model="data.append" placeholder="后缀"></el-input>
    </el-form-item>
    <el-form-item label="计算方式">
      <el-select
        v-model="data.calculateMethod"
        style="width: 100%;"
        @change="selectCalculateMethod"
      >
        <el-option label="求和(数字相加)" value="SUM([控件])"></el-option>
        <el-option label="求差(数字相减)" value="DIFF([控件])"></el-option>
        <el-option label="求最大值" value="MAX([控件])"></el-option>
        <el-option label="求最小值" value="MIN([控件])"></el-option>
        <el-option label="求绝对值" value="ABS([控件])"></el-option>
        <el-option label="求平均值" value="AVG([控件])"></el-option>
        <el-option label="求人民币大写形式" value="RMB([控件])"></el-option>
        <el-option label="计算两个日期相差天数" value="DAY([控件])"></el-option>
        <el-option label="计算两个日期相差小时数" value="HOUR([控件])"></el-option>
        <el-option label="计算两个日期的时间差" value="DATE([控件])"></el-option>
        <el-option label="表单组件拼接" value="SPLICE([控件])"></el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="选择计算控件">
      <el-select v-model="data.calElement" style="width: 100%;" @change="selectCalElement">
        <el-option v-for="item in calElement" :label="item.value" :value="item.key" :key="item.key"></el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="计算公式">
      <el-input v-model="data.valueDefault" placeholder="计算公式" @change="updateValueDefault"></el-input>
    </el-form-item>
    <el-form-item label="数值精度">
      <el-input-number
        v-model="data.precision"
        controls-position="right"
        placeholder="数值精度"
        :min="0"
        :max="10"
      ></el-input-number>
    </el-form-item>
        <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>
    <el-form-item v-if="data.isShowCondition">
      <div>
        显隐字段
      </div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input v-model="item.conditionValue" placeholder="条件值" style="width: 89%;margin-bottom:5px"></el-input>
        <el-select v-model="item.controlFields" value-key="key" style="width: 89%;margin-bottom:5px" multiple placeholder="请选择显隐字段" @change="handleChange(item.controlFields)">
          <el-option v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></el-option>
        </el-select>
        <a-icon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <a-icon
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          twoToneColor="red"
          v-if="data.condition.length > 1"
          @click="delCondition(index)"
        />
      </div>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { resetControlData } from '../widget/index'

const props = defineProps<{
  data: any
}>()

const emit = defineEmits(['changeCondition'])

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
})

const calElement = ref<any[]>([])
const controlElement = ref<any[]>([])

let calculateMethodStr = ''
let formColumnJson: any = null
let relaceIndex = 0

function generateRule() {
  const rules: any[] = []
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key])
  })
  props.data.rules = rules
}

function selectCalculateMethod() {
  props.data.valueDefault = props.data.calculateMethod
  props.data.placeholder = props.data.valueDefault
  calculateMethodStr = props.data.calculateMethod
  props.data.calculateMethod = ''
  relaceIndex = 0
}

function selectCalElement() {
  let elementName = ''
  if (formColumnJson != null) {
    elementName = '[' + formColumnJson[props.data.calElement] + ']'
  }

  let valueDefault = props.data.valueDefault
  if (valueDefault == undefined || valueDefault == '') {
    props.data.valueDefault = elementName
  } else {
    let _inx = valueDefault.indexOf('[控件]')
    if (_inx >= 0) {
      relaceIndex = _inx + elementName.length
      props.data.valueDefault = valueDefault.replace('[控件]', elementName)
    } else {
      props.data.valueDefault = valueDefault.slice(0, relaceIndex) + ',' + elementName + valueDefault.slice(relaceIndex)
      relaceIndex = relaceIndex + elementName.length + 1
    }
  }
  props.data.placeholder = props.data.valueDefault
  props.data.calFormula = synCalFormula(props.data.valueDefault)
  props.data.calElement = ''
}

function updateValueDefault() {
  props.data.placeholder = props.data.valueDefault
  props.data.calFormula = synCalFormula(props.data.valueDefault)
}

// 添加条件
function copyCondition() {
  props.data.condition.push({
    conditionValue: '',
    controlFields: [],
  })
}

// 删除条件
function delCondition(index: number) {
  props.data.condition.splice(index, 1)
}

function handleChange(controlFields: any) {
  emit('changeCondition', controlFields)
}

onMounted(() => {
  let fcFormColumnArr = localStorage.getItem('fc-form-column-arr')
  if (fcFormColumnArr != null) {
    calElement.value = JSON.parse(fcFormColumnArr)
  }

  let fcFormColumnObj = localStorage.getItem('fc-form-column-json')
  if (fcFormColumnObj != null) {
    formColumnJson = JSON.parse(fcFormColumnObj)
  }

  const obj = resetControlData(props.data.condition, { data: props.data })
  controlElement.value = obj.controlElement
  props.data.condition = obj.condition
})

watch(() => props.data?.required, (val: boolean) => {
  if (val)
    validator.required = {
      required: true,
      message: `${props.data.label}必须填写`
    }
  else validator.required = null
  generateRule()
})

watch(() => props.data?.pattern, (val: string) => {
  if (val)
    validator.pattern = {
      pattern: new RegExp(val),
      message: `${props.data.label}格式不匹配`
    }
  else validator.pattern = null
  generateRule()
})

function synCalFormula(_calFormula: string) {
  let _newCalFormula = ''
  if (_calFormula != undefined && _calFormula != null && _calFormula != '' && _calFormula.indexOf('[') >= 0) {
    let calFormulaArr = _calFormula.split('[')
    for (let i in calFormulaArr) {
      let formulaStr = calFormulaArr[i]
      if (formulaStr.indexOf(']') >= 0) {
        let flag = false
        let cormulaArr = formulaStr.split(']')
        for (let key in formColumnJson) {
          if (cormulaArr[0] == formColumnJson[key]) {
            flag = true
            _newCalFormula += '[' + key + ']' + cormulaArr[1]
          }
        }
        if (!flag) {
          _newCalFormula += formulaStr
        }
      } else {
        _newCalFormula += formulaStr
      }
    }
  }
  if (_newCalFormula != '') {
    return _newCalFormula
  } else {
    return _calFormula
  }
}
</script>
