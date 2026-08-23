<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="前缀">
      <el-input v-model="data.prepend" placeholder="前缀"></el-input>
    </el-form-item>
    <el-form-item label="后缀">
      <el-input v-model="data.append" placeholder="后缀"></el-input>
    </el-form-item>
    <el-form-item label="最大长度">
      <el-input-number v-model="data.maxlength" controls-position="right" placeholder="最大长度"></el-input-number>
    </el-form-item>
    <el-form-item label="允许多选">
      <el-switch v-model="data.multiple"></el-switch>
    </el-form-item>
    <el-form-item label="是否可输入">
      <el-switch v-model="data.allowInput"></el-switch>
    </el-form-item>
    <el-form-item label="默认当前用户">
      <el-switch v-model="data.currentUser"></el-switch>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="详情是否显示边框">
      <el-switch v-model="data.showBorder"></el-switch>
    </el-form-item>

    <el-form-item label="校验">
      <br />是否必填：
      <el-switch v-model="data.required"></el-switch>
      <el-input v-model.lazy="data.pattern" placeholder="正则表达式"></el-input>
    </el-form-item>
    <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>
    <el-form-item v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input v-model="item.conditionValue" placeholder="条件值" style="width: 89%;margin-bottom:5px"></el-input>
        <el-select
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%;margin-bottom:5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)"
        >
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
  length: null as any,
})

const controlElement = ref<any[]>([])

function generateRule() {
  const rules: any[] = []
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key])
  })
  props.data.rules = rules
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
  const obj = resetControlData(props.data.condition, { data: props.data })
  controlElement.value = obj.controlElement
  props.data.condition = obj.condition
})

watch(() => props.data?.required, (val: boolean) => {
  if (val) validator.required = { required: true, message: `${props.data.label}必须填写` }
  else validator.required = null
  generateRule()
})

watch(() => props.data?.pattern, (val: string) => {
  if (val) validator.pattern = { pattern: new RegExp(val), message: `${props.data.label}格式不匹配` }
  else validator.pattern = null
  generateRule()
})
</script>
