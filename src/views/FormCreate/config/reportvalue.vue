<template>
	<div>
    <a-modal style="z-index: 9999;" title="创建计算公式" :width="720" :open="visible" @ok="handleSubmit" @cancel="handleCancel">
      <a-spin :spinning="confirmLoading">
        <a-form :model="formState" :label-col="labelCol" :wrapper-col="wrapperCol">
          <a-form-item label="选择字段" :label-col="labelCol" :wrapper-col="wrapperCol">
            <a-select labelInValue :value="formState.selectWorkFlow" placeholder="请选择业务" @change="selectProcess">
              <a-select-option v-for="d in selectWorkFlows" :key="d.value">{{d.text}}</a-select-option>
            </a-select>
            <a-select labelInValue :value="formState.selectWorkFlowStep" placeholder="请选择步骤" @change="selectProcssStep">
              <a-select-option v-for="d in selectWorkFlowSteps" :key="d.value">{{d.text}}</a-select-option>
            </a-select>
            <a-select labelInValue :value="formState.selectWorkFlowStepForm" placeholder="请选择表单" @change="selectStepForm">
              <a-select-option v-for="d in selectWorkFlowStepForms" :key="d.value">{{d.text}}</a-select-option>
            </a-select>
            <a-select labelInValue :value="formState.selectFormField" placeholder="请选择字段">
              <a-select-option v-for="d in selectFormFields" :key="d.value">{{d.text}}</a-select-option>
            </a-select>
          </a-form-item>

          <a-form-item label="选择范围" :label-col="labelCol" :wrapper-col="wrapperCol" >
            <a-select labelInValue :value="formState.dataRange" placeholder="请选择" @change="selectDataRange">
              <a-select-option value="all">全部</a-select-option>
              <a-select-option value="dept">部门</a-select-option>
              <a-select-option value="deptUser">人员</a-select-option>
            </a-select>
            <template v-if="showDataRageFlag">
              <a-textarea readonly style="margin-top: 5px;height: 60px;display: none;" :rows="4" :value="formState.dataRangeValue"></a-textarea>
              <a-textarea readonly placeholder="选择部门或者用户时,需要在部门或用户列表中选择数据" style="margin-top: 5px;height: 60px;" :rows="4" :value="formState.dataRangeValueName"></a-textarea>
            </template>
          </a-form-item>

          <a-form-item label="值类型" :label-col="labelCol" :wrapper-col="wrapperCol" >
            <a-select labelInValue :value="formState.valueType" placeholder="请选择">
              <a-select-option value="sum">求和</a-select-option>
              <a-select-option value="avg">平均</a-select-option>
              <a-select-option value="max">最大</a-select-option>
              <a-select-option value="min">最小</a-select-option>
              <a-select-option value="mnew">最新</a-select-option>
            </a-select>
            &nbsp;
            <label style="color: red;padding-left: 10px;">* </label>取值时间:
            <a-select labelInValue :value="formState.valueTimeRange" placeholder="请选择">
              <a-select-option value="curWeek">本周</a-select-option>
              <a-select-option value="prevWeek">上周</a-select-option>
              <a-select-option value="curMonth">本月</a-select-option>
              <a-select-option value="prevMonth">上月</a-select-option>
              <a-select-option value="curQuarter">本季度</a-select-option>
              <a-select-option value="prevQuarter">上季度</a-select-option>
              <a-select-option value="curYear">本年</a-select-option>
              <a-select-option value="prevYear">上年</a-select-option>
              <a-select-option value="historySum">历史总和</a-select-option>
            </a-select>
          </a-form-item>

          <a-form-item label="" :label-col="labelCol" :wrapper-col="wrapperCol" style="padding-left: 85px;" >
            <el-button icon="el-icon-download" @click="addCalculateField">添加字段</el-button>
            <el-button style="margin-left: 40px;" icon="el-icon-download" @click="insertCalculateField">插入字段</el-button>
          </a-form-item>

          <a-form-item label="计算公式" :label-col="labelCol" :wrapper-col="wrapperCol" >
            <template v-for="(tag, index) in calTags" >
              <div style="float: left;">
                <template v-if="index !== 0">
                  <a-select style="width: 55px;" v-model="tag.cal" size="small" @change="editOperatorValue">
                    <a-select-option :value="tag.index+'_+'">+</a-select-option>
                    <a-select-option :value="tag.index+'_-'">-</a-select-option>
                    <a-select-option :value="tag.index+'_*'">*</a-select-option>
                    <a-select-option :value="tag.index+'_%'">%</a-select-option>
                  </a-select>
                </template>
                <a-tag closable :key="tag.index" @close="closableField(tag)" @click="tagChange(tag)">{{tag.formFieldName}}</a-tag>
              </div>
            </template>
          </a-form-item>

          <a-form-item label="字段信息" v-if="selectFieldDesVisible == true" :label-col="labelCol" :wrapper-col="wrapperCol" >
            <div style="color: red;">{{selectFieldDes.wfName}}</div>
            <div style="color: red;">{{selectFieldDes.stepName}}</div>
            <div style="color: red;">{{selectFieldDes.formName}}</div>
            <div style="color: red;">{{selectFieldDes.formFieldName}}</div>
            <div style="color: red;">{{selectFieldDes.dataRangeName}}</div>
            <div style="color: red;">{{selectFieldDes.dataTypeName}}</div>
            <div style="color: red;">{{selectFieldDes.dataTimeRangeName}}</div>
          </a-form-item>
        </a-form>
      </a-spin>
    </a-modal>

    <a-modal title="选择部门" style="z-index:999999" :width="720" :open="deptVisible" @ok="deptHandleSubmit" @cancel="deptHandleCancel">
      <a-tree checkable  v-model:checkedKeys="checkedDeptKeys" @expand="onDeptExpand" :expandedKeys="expandedDeptKeys"
        :autoExpandParent="autoExpandDeptParent" @check="onDeptCheck" :treeData="deptTreeData"
      />
    </a-modal>

    <a-modal title="选择用户" :width="720" :open="deptUserVisible" @ok="deptUserHandleSubmit" @cancel="deptUserHandleCancel">
      <a-tree checkable v-model:checkedKeys="checkedDeptUserKeys" @expand="onDeptUserExpand" :expandedKeys="expandedDeptUserKeys"
        :autoExpandParent="autoExpandDeptUserParent" @check="onDeptUserCheck" :treeData="deptUserTreeData"
      />
    </a-modal>

    <a-modal title="插入字段" :width="720" :open="insertCalculateFieldVisible" @ok="insertCalculateFieldConfirm" @cancel="insertCalculateFieldConcel">
      <a-form-item label="计算公式" :label-col="labelCol" :wrapper-col="wrapperCol" >
        <template v-for="(tag, index) in calTags" >
          <div style="float: left;">
            <template v-if="index !== 0">{{tag.cal}}</template>
            <a-checkable-tag :key="tag.index" v-model:checked="tag.calChecked" @change="tagInsertFieldChange(tag)">{{tag.formFieldName}}</a-checkable-tag>
          </div>
        </template>
      </a-form-item>
      <a-form-item label="插入位置" :label-col="labelCol" :wrapper-col="wrapperCol" >
        <a-select style="width: 205px;" v-model="insertFieldSite" placeholder="请选择" size="small">
          <a-select-option value="prev">在选择字段之前插入</a-select-option>
          <a-select-option value="next">在选择字段之后插入</a-select-option>
        </a-select>
      </a-form-item>
    </a-modal>

    <el-form-item label="前缀">
      <el-input v-model="data.prepend" placeholder="前缀"></el-input>
    </el-form-item>
    <el-form-item label="后缀">
      <el-input v-model="data.append" placeholder="后缀"></el-input>
    </el-form-item>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值" ></el-input>
    </el-form-item>
		<el-form-item label="计算公式">
      <el-button @click="insertCalculateMethod" icon="el-icon-download">插入公式</el-button>
      <el-input v-model="data.calculateMethodName" placeholder="计算公式" readonly></el-input>
      <el-input v-model="data.calculateMethodSqlData" placeholder="计算公式SQL数据" readonly style="display: none;"></el-input>
      <el-input v-model="data.calculateMethod" placeholder="计算公式" readonly style="display: none;"></el-input>
		</el-form-item>
    <el-form-item label="数值精度">
      <el-input-number v-model="data.precision"
                       controls-position="right"
                       placeholder="数值精度"
                       :min="0"
                       :max="10"></el-input-number>
    </el-form-item>
    <el-form-item label="是否读取当前实例数据">
    	<el-switch v-model="data.curInst"></el-switch>
    </el-form-item>
		<el-form-item label="是否可见">
			<el-switch v-model="data.display"></el-switch>
		</el-form-item>
	</div>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { commonApi } from '@/service/api/common'
import { getAllProcess, getProcStepList, getStepForms } from '@/service/api/flow'
import { getFormFields } from '@/service/api/formDesign'

const props = defineProps<{
  data: any
}>()

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
})

const labelCol = { xs: { span: 24 }, sm: { span: 4 } }
const wrapperCol = { xs: { span: 24 }, sm: { span: 20 } }

const visible = ref(false)
const selectFieldDesVisible = ref(false)
const confirmLoading = ref(false)
const formState = reactive({
  selectWorkFlow: { key: '', label: '' },
  selectWorkFlowStep: { key: '', label: '' },
  selectWorkFlowStepForm: { key: '', label: '' },
  selectFormField: { key: '', label: '' },
  dataRange: { key: '', label: '' },
  dataRangeValue: '',
  dataRangeValueName: '',
  valueType: { key: '', label: '' },
  valueTimeRange: { key: '', label: '' }
})

const deptVisible = ref(false)
const expandedDeptKeys = ref<any[]>([])
const autoExpandDeptParent = ref(true)
const checkedDeptKeys = ref<any[]>([])
const deptTreeData = ref<any[]>([])

const deptUserVisible = ref(false)
const expandedDeptUserKeys = ref<any[]>([])
const autoExpandDeptUserParent = ref(true)
const checkedDeptUserKeys = ref<any[]>([])
const deptUserTreeData = ref<any[]>([])

const insertCalculateFieldVisible = ref(false)
const insertFieldSite = ref("prev")
const showDataRageFlag = ref(false)

const calculateFieldsStr = ref("")
const selectWorkFlows = ref<any[]>([])
const selectWorkFlowSteps = ref<any[]>([])
const selectWorkFlowStepForms = ref<any[]>([])
const selectFormFields = ref<any[]>([])
const selectFieldDes = ref<any>({})
const calTags = ref<any[]>([])

let deptRange: any = { key: "", title: "" }
let deptUserRange: any = { key: "", title: "" }

function generateRule() {
  const rules: any[] = []
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key])
  })
  props.data.rules = rules
}

function loadProcessData() {
  const wfParams = new Object()
  getAllProcess(wfParams).then(response => {
    const resultCode = response.code
    if (resultCode == "0") {
      const procArray: any[] = []
      const procData = response.data
      for (const i in procData) {
        const procObj: any = {}
        procObj["value"] = procData[i].id
        procObj["text"] = procData[i].name
        procArray.push(procObj)
      }
      selectWorkFlows.value = procArray
    }
  })
  .catch(() => {
    ElMessage.warning("业务数据加载失败")
  })
}

function selectProcess(value: any) {
  formState.selectWorkFlowStep = { key: '', label: '' }
  formState.selectWorkFlowStepForm = { key: '', label: '' }
  formState.selectFormField = { key: '', label: '' }
  formState.dataRange = { key: '', label: '' }
  formState.dataRangeValue = ''
  formState.dataRangeValueName = ''
  formState.valueType = { key: '', label: '' }
  formState.valueTimeRange = { key: '', label: '' }

  const processId = value.key
  getProcStepList({ "procId": processId }).then(response => {
    const resultCode = response.code
    if (resultCode == "0") {
      const procStepArray: any[] = []
      const stepData = response.data
      for (const i in stepData) {
        const stepObj: any = {}
        stepObj["value"] = processId + "#" + stepData[i].stepId
        stepObj["text"] = stepData[i].stepName
        procStepArray.push(stepObj)
      }
      selectWorkFlowSteps.value = procStepArray
    }
  })
  .catch(() => {
    ElMessage.warning("业务步骤数据加载失败")
  })
}

function selectProcssStep(value: any) {
  formState.selectWorkFlowStepForm = { key: '', label: '' }
  formState.selectFormField = { key: '', label: '' }
  formState.dataRange = { key: '', label: '' }
  formState.dataRangeValue = ''
  formState.dataRangeValueName = ''
  formState.valueType = { key: '', label: '' }
  formState.valueTimeRange = { key: '', label: '' }

  const stepIds = value.key.split("#")
  const params = {
    procId: stepIds[0],
    stepId: stepIds[1]
  }
  getStepForms(params).then(response => {
    const resultCode = response.code
    if (resultCode == "0") {
      const formArray: any[] = []
      const formData = response.data
      for (const i in formData) {
        const formObj: any = {}
        formObj["value"] = formData[i].formId + "#" + formData[i].version
        formObj["text"] = formData[i].formName
        formArray.push(formObj)
      }
      selectWorkFlowStepForms.value = formArray
    }
  }).catch(() => {
    ElMessage.warning("业务步骤表单数据加载失败")
  })
}

function selectStepForm(value: any) {
  formState.selectFormField = { key: '', label: '' }
  formState.dataRange = { key: '', label: '' }
  formState.dataRangeValue = ''
  formState.dataRangeValueName = ''
  formState.valueType = { key: '', label: '' }
  formState.valueTimeRange = { key: '', label: '' }

  const formIds = value.key.split("#")
  const params = {
    formId: formIds[0],
    version: formIds[1]
  }
  getFormFields(params).then(response => {
    const resultCode = response.code
    if (resultCode == "0") {
      const fieldArray: any[] = []
      const fieldData = response.data
      for (const i in fieldData) {
        const fieldObj: any = {}
        fieldObj["value"] = fieldData[i].fieldId
        fieldObj["text"] = fieldData[i].fieldName
        fieldArray.push(fieldObj)
      }
      selectFormFields.value = fieldArray
    }
  })
  .catch(() => {
    ElMessage.warning("业务步骤表单数据加载失败")
  })
}

function insertCalculateMethod() {
  formState.selectWorkFlow = { key: '', label: '' }
  formState.selectWorkFlowStep = { key: '', label: '' }
  formState.selectWorkFlowStepForm = { key: '', label: '' }
  formState.selectFormField = { key: '', label: '' }
  formState.dataRange = { key: '', label: '' }
  formState.dataRangeValue = ''
  formState.dataRangeValueName = ''
  formState.valueType = { key: '', label: '' }
  formState.valueTimeRange = { key: '', label: '' }

  confirmLoading.value = false
  visible.value = true
  selectFieldDesVisible.value = false
  const calculateMethodSqlData = props.data.calculateMethodSqlData
  if (calculateMethodSqlData != undefined && calculateMethodSqlData != null) {
    calTags.value = calculateMethodSqlData
  }
  loadProcessData()
}

function addCalculateField(_insertSite?: string) {
  showDataRageFlag.value = false
  selectFieldDesVisible.value = false

  const selectWorkFlow = formState.selectWorkFlow
  const selectWorkFlowStep = formState.selectWorkFlowStep
  const selectWorkFlowStepForm = formState.selectWorkFlowStepForm
  const selectFormField = formState.selectFormField
  const dataRange = formState.dataRange
  const dataRangeValue = formState.dataRangeValue
  const dataRangeValueName = formState.dataRangeValueName
  const valueType = formState.valueType
  const valueTimeRange = formState.valueTimeRange

  if (selectFormField == undefined || selectFormField == null || !selectFormField.key) {
    ElMessage.error("字段不能为空")
    return
  }

  let _index = 0
  for (const i in calTags.value) {
    const _idx = calTags.value[i].index
    if (_idx > _index) {
      _index = _idx
    }
  }
  _index++

  for (const i in selectFormFields.value) {
    if (selectFormFields.value[i].value == selectFormField.key) {
      const _value = selectFormFields.value[i].value
      const _text = selectFormFields.value[i].text

      const tagObj: any = {}
      tagObj["index"] = _index
      tagObj["flowId"] = selectWorkFlow.key
      tagObj["flowName"] = selectWorkFlow.label
      tagObj["flowStepId"] = selectWorkFlowStep.key
      tagObj["flowStepName"] = selectWorkFlowStep.label
      tagObj["stepFormId"] = selectWorkFlowStepForm.key
      tagObj["stepFormName"] = selectWorkFlowStepForm.label
      tagObj["formField"] = selectFormField.key
      tagObj["formFieldName"] = selectFormField.label
      tagObj["dataRange"] = dataRange.key
      tagObj["dataRangeName"] = dataRange.label
      tagObj["dataRangeValue"] = dataRangeValue
      tagObj["dataRangeValueName"] = dataRangeValueName
      tagObj["valueType"] = valueType.key
      tagObj["valueTypeName"] = valueType.label
      tagObj["valueTimeRange"] = valueTimeRange.key
      tagObj["valueTimeRangeName"] = valueTimeRange.label
      tagObj["cal"] = "+"
      tagObj["calChecked"] = false

      if (_insertSite == "prev") {
        let ind = -1
        for (const i in calTags.value) {
          if (calTags.value[i].calChecked && ind == -1) {
            ind = parseInt(i)
          }
        }
        calTags.value.splice(ind, 0, tagObj)
      } else if (_insertSite == "next") {
        let ind = -1
        for (const i in calTags.value) {
          if (calTags.value[i].calChecked && ind == -1) {
            ind = parseInt(i) + 1
          }
        }
        calTags.value.splice(ind, 0, tagObj)
      } else {
        calTags.value.push(tagObj)
      }
    }
  }

  formState.selectWorkFlowStep = { key: '', label: '' }
  formState.selectWorkFlowStepForm = { key: '', label: '' }
  formState.selectFormField = { key: '', label: '' }
  formState.dataRange = { key: '', label: '' }
  formState.dataRangeValue = ''
  formState.dataRangeValueName = ''
  formState.valueType = { key: '', label: '' }
  formState.valueTimeRange = { key: '', label: '' }
}

function insertCalculateField() {
  insertCalculateFieldVisible.value = true
  for (const i in calTags.value) {
    calTags.value[i].calChecked = false
  }
}

function tagInsertFieldChange(tag: any) {
  for (const i in calTags.value) {
    if (calTags.value[i].index != tag.index) {
      calTags.value[i].calChecked = false
    }
  }
}

function insertCalculateFieldConfirm() {
  let flag = false
  for (const i in calTags.value) {
    if (calTags.value[i].calChecked) {
      flag = true
    }
  }
  if (flag) {
    addCalculateField(insertFieldSite.value)
    insertCalculateFieldVisible.value = false
  } else {
    ElMessage.warning("请选择字段")
  }
}

function insertCalculateFieldConcel() {
  insertCalculateFieldVisible.value = false
}

function handleSubmit() {
  let calculateMethodVal = ""
  let calculateMethodStr = ""
  for (const i in calTags.value) {
    if (i == "0") {
      calculateMethodVal += calTags.value[i].formField + "_" + calTags.value[i].index
      calculateMethodStr += calTags.value[i].formFieldName
    } else {
      calculateMethodVal += " " + calTags.value[i].cal + " " + calTags.value[i].formField + "_" + calTags.value[i].index
      calculateMethodStr += " " + calTags.value[i].cal + " " + calTags.value[i].formFieldName
    }
  }
  props.data.calculateMethod = calculateMethodVal
  props.data.calculateMethodName = calculateMethodStr
  props.data.calculateMethodSqlData = calTags.value
  visible.value = false
}

function handleCancel() {
  visible.value = false
}

function selectDataRange(value: any) {
  console.log("value", value)

  deptRange["key"] = ""
  deptRange["title"] = ""
  deptUserRange["key"] = ""
  deptUserRange["title"] = ""
  formState.dataRangeValue = ""
  formState.dataRangeValueName = ""

  if (value.key != "all") {
    showDataRageFlag.value = true
    if (value.key == "dept") {
      deptVisible.value = true
      return commonApi.getDeptTreeData(null)
        .then(response => {
          const resultCode = response.code
          if (resultCode == "0") {
            deptTreeData.value = response.data
          }
        })
        .catch(() => {
          ElMessage.warning("部门数据加载失败")
        })
    } else if (value.key == "deptUser") {
      deptUserVisible.value = true
      return commonApi.getDeptUserTreeData(null)
        .then(response => {
          const resultCode = response.code
          if (resultCode == "0") {
            deptUserTreeData.value = response.data
          }
        })
        .catch(() => {
          ElMessage.warning("用户数据加载失败")
        })
    }
  } else {
    showDataRageFlag.value = false
  }
}

function deptHandleSubmit() {
  formState.dataRangeValue = deptRange["key"]
  formState.dataRangeValueName = deptRange["title"]
  deptVisible.value = false
}

function deptHandleCancel() {
  deptVisible.value = false
}

function onDeptExpand(expandedDeptKeysVal: any[]) {
  expandedDeptKeys.value = expandedDeptKeysVal
  autoExpandDeptParent.value = true
}

function onDeptCheck(checkedDeptKeysVal: any[], info: any) {
  let deptName = ""
  const checkedNodes = info.checkedNodes
  for (const i in checkedNodes) {
    if (deptName.length > 0) {
      deptName += ","
    }
    deptName += checkedNodes[i].data.props.title
  }
  deptRange["title"] = deptName
  checkedDeptKeys.value = checkedDeptKeysVal
}

function deptUserHandleSubmit() {
  formState.dataRangeValue = deptUserRange["key"]
  formState.dataRangeValueName = deptUserRange["title"]
  deptUserVisible.value = false
}

function deptUserHandleCancel() {
  deptUserVisible.value = false
}

function onDeptUserExpand(expandedDeptUserKeysVal: any[]) {
  expandedDeptUserKeys.value = expandedDeptUserKeysVal
  autoExpandDeptUserParent.value = true
}

function onDeptUserCheck(checkedDeptUserKeysVal: any[], info: any) {
  let userName = ""
  const checkedNodes = info.checkedNodes
  for (const i in checkedNodes) {
    if (checkedNodes[i].key.indexOf("user_") >= 0) {
      if (userName.length > 0) {
        userName += ","
      }
      userName += checkedNodes[i].data.props.title
    }
  }
  deptUserRange["title"] = userName
  checkedDeptUserKeys.value = checkedDeptUserKeysVal
}

function editOperatorValue(value: string) {
  const _vals = value.split("_")
  for (const i in calTags.value) {
    if (calTags.value[i].index == _vals[0]) {
      calTags.value[i].cal = _vals[1]
    }
  }
}

function closableField(removedTag: any) {
  selectFieldDesVisible.value = false
  for (const i in calTags.value) {
    if (calTags.value[i].index == removedTag.index) {
      calTags.value.splice(parseInt(i), 1)
    }
  }
}

function tagChange(tag: any) {
  selectFieldDesVisible.value = true
  const selectFieldDesObj: any = {}
  selectFieldDesObj["wfName"] = "工作名称：" + tag.flowName
  selectFieldDesObj["stepName"] = "业务步骤：" + tag.flowStepName
  selectFieldDesObj["formName"] = "步骤表单：" + tag.stepFormName
  selectFieldDesObj["formFieldName"] = "表单计算字段：" + tag.formFieldName
  const dataRange = tag.dataRange
  if (dataRange != "all") {
    selectFieldDesObj["dataRangeName"] = "数据范围：" + tag.dataRangeName + "(" + tag.dataRangeValueName + ")"
  } else {
    selectFieldDesObj["dataRangeName"] = "数据范围：" + tag.dataRangeName
  }
  selectFieldDesObj["dataTypeName"] = "值类型：" + tag.valueTypeName
  selectFieldDesObj["dataTimeRangeName"] = "取值时间：" + tag.valueTimeRangeName
  selectFieldDes.value = selectFieldDesObj
}

watch(() => props.data?.required, (val: boolean) => {
  if (val) validator.required = {
    required: true,
    message: `${props.data.label}必须填写`
  }
  else validator.required = null
  generateRule()
})

watch(() => props.data?.pattern, (val: string) => {
  if (val) validator.pattern = {
    pattern: new RegExp(val),
    message: `${props.data.label}格式不匹配`
  }
  else validator.pattern = null
  generateRule()
})

watch(checkedDeptKeys, (val) => {
  deptRange["key"] = val
})

watch(checkedDeptUserKeys, (val) => {
  const userIdArr: any[] = []
  for (const i in val) {
    if ((val[i] as string).indexOf("user_") >= 0) {
      userIdArr.push((val[i] as string).split("_")[1])
    }
  }
  deptUserRange["key"] = userIdArr
})
</script>
<style scoped>

  .ant-form-item {
    height: auto;
  }
  .ant-form-item, .ant-form-item-with-help {
    margin-bottom: 20PX;
  }
  form .ant-select, form .ant-cascader-picker {
    padding-right: 5px;
     width: 24%;
  }
  .ant-col-sm-7 {
    display: block;
    -webkit-box-sizing: border-box;
    box-sizing: border-box;
    width: 15.16666667%;
  }
  .ant-col-sm-13 {
    display: block;
    -webkit-box-sizing: border-box;
    box-sizing: border-box;
    width: 80.16666667%;
  }
</style>
