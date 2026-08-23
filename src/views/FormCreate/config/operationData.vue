<template>
  <div>
    <el-select
      v-if="isValidType()"
      v-model="data.type"
      placeholder="值类型"
      class="mini-box"
      @change="data.value=''"
    >
      <el-option value="fixedValue" label="固定值"></el-option>
      <el-option value="column" label="子组件"></el-option>
      <el-option value="formula" label="公式"></el-option>
    </el-select>
    <div class="flex-item-box">
      <!-- 固定值 -->
      <el-input
        v-if="data.type == 'fixedValue'"
        v-model="data.value"
        placeholder="输入固定值"
        style="width:100%"
        :class="{'error-prompt': isPrompt && data.value == ''}"
      />
      <!-- 子组件 -->
      <el-select
        v-else-if="data.type == 'column'"
        v-model="data.value"
        placeholder="子组件"
        style="width:100%"
        :class="{'error-prompt': isPrompt && data.value == ''}"
      >
        <el-option
          v-for="(c,i) in childColumns"
          :key="i"
          :value="c.prop"
          :label="c.label"
          :disabled="c.prop == prop"
        ></el-option>
      </el-select>
      <!-- 公式 -->
      <template v-else>
        <span v-for="(f,i) in data.formulas" :key="i">
          <el-select v-model="f.value" v-if="f.type == 'operator'" class="operator-box">
            <el-option v-for="(label,i) in arithmeticOperators" :key="i" :value="label"></el-option>
          </el-select>
          <template v-else>
            <el-select v-model="f.type" placeholder="数值类型" class="mini-box" @change="f.value=''">
              <el-option value="column" label="子组件"></el-option>
              <el-option value="constant" label="常量"></el-option>
            </el-select>
            <!-- 子组件 -->
            <el-select
              v-if="f.type == 'column'"
              v-model="f.value"
              placeholder="子组件"
              :class="{'small-box':true,'error-prompt': isPrompt && f.value == ''}"
            >
              <el-option
                v-for="(c,i) in childColumns"
                :key="i"
                :value="c.prop"
                :label="c.label"
                :disabled="c.prop == prop"
              ></el-option>
            </el-select>
            <!-- 常量 -->
            <el-input-number
              v-if="f.type == 'constant'"
              controls-position="right"
              :min="0"
              v-model="f.value"
              class="small-box"
            ></el-input-number>
          </template>
        </span>
        <el-button type="primary" icon="el-icon-plus" size="mini" circle @click="addFormula"></el-button>
        <el-button type="danger" icon="el-icon-delete" size="mini" circle @click="delFormulas"></el-button>
      </template>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  prop: string
  childColumns: any[]
  data: any
  isPrompt?: boolean
}>(), {
  prop: '',
  childColumns: () => [],
  isPrompt: false,
  data: () => ({
    type: 'fixedValue',
    value: '',
    formulas: [
      { type: 'column', value: '' },
      { type: 'operator', value: '+' },
      { type: 'column', value: '' },
    ]
  })
})

const arithmeticOperators = ['+', '-', '*', '/']

function isValidType() {
  return ![null, undefined].includes(props.data.type)
}

function addFormula() {
  props.data.formulas.push({ type: 'operator', value: '+' })
  props.data.formulas.push({ type: 'column', value: '' })
}

function delFormulas() {
  const num = props.data.formulas.length - 2
  if (num > 2) {
    props.data.formulas.splice(num)
  }
}

function findObject(arr: any[], val: any, key: string) {
  return arr.find(item => item[key] === val)
}

watch(() => props.data.formulas, (val) => {
  val.forEach((f: any) => {
    let name = f.value
    if (f.type == 'column') {
      const col = findObject(props.childColumns, f.value, 'prop')
      if (col && col.label) {
        name = col.label
      }
    }
    f.name = name
  })
}, { deep: true })
</script>
<style lang="scss" scoped>
.el-input,
.el-input-number,
.el-select {
  margin: 5px;
}

.mini-box {
  width: 100px;
}
.small-box {
  width: 150px;
}

.medium-box {
  width: 200px;
}

.large-box {
  width: 470px;
}

.operator-box {
  width: 60px;
  :deep(.el-input__inner) {
    color: #67c23a;
    background: #f0f9eb;
    border-color: #c2e7b0;
  }
}

.flex-item-box {
  flex: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.error-prompt,
.error-prompt :deep(input) {
  border-color: red !important;
}
</style>
