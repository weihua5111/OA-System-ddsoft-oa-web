<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="最大长度">
      <el-input-number v-model="data.maxlength" controls-position="right" placeholder="最大长度"></el-input-number>
    </el-form-item>
    <el-form-item label="显示计数">
      <el-switch v-model="data.showWordLimit"></el-switch>
    </el-form-item>
    <el-form-item label="最小行">
      <el-input-number v-model="data.minRows" controls-position="right" placeholder="最小行" :min="1"></el-input-number>
    </el-form-item>
    <el-form-item label="最大行">
      <el-input-number v-model="data.maxRows" controls-position="right" placeholder="最大行" :min="2"></el-input-number>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="值逐个保存">
      <el-switch v-model="data.multipleValue"></el-switch>
    </el-form-item>
    <el-form-item label="当前用户可修改">
      <el-switch v-model="data.currentUserModify"></el-switch>
    </el-form-item>
    <el-form-item label="图片签名">
      <el-switch v-model="data.pictureSignature"></el-switch>
    </el-form-item>
    <el-form-item label="日期格式">
      <el-autocomplete
        :style="{width: '100%'}"
        v-model="data.dateFormat"
        :fetch-suggestions="getDateFormatList"
        placeholder="请输入日期格式"
      ></el-autocomplete>
    </el-form-item>
    <el-form-item label="选择意见替换">
      <el-switch v-model="data.selectReplace"></el-switch>
    </el-form-item>
    <el-form-item label="校验">
      <br />是否必填：
      <el-switch v-model="data.required"></el-switch>
      <el-input v-model.lazy="data.pattern" placeholder="正则表达式"></el-input>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue'

const props = defineProps<{
  data: any
}>()

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
})

function generateRule() {
  const rules: any[] = []
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key])
  })
  props.data.rules = rules
}

function getDateFormatList(queryString: string, cb: (data: any[]) => void) {
  cb([
    { value: 'YYYY-MM-DD HH:mm:ss' },
    { value: 'YYYY年MM月DD日 HH:mm:ss' },
    { value: 'YYYY MM DD HH:mm:ss' },
    { value: 'YYYY-MM-DD' },
    { value: 'YYYY年MM月DD日' }
  ])
}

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
