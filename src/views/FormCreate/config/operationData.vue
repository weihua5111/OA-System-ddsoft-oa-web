<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    prop: string;
    childColumns: any[];
    data: any;
    isPrompt?: boolean;
  }>(),
  {
    prop: '',
    childColumns: () => [],
    isPrompt: false,
    data: () => ({
      type: 'fixedValue',
      value: '',
      formulas: [
        { type: 'column', value: '' },
        { type: 'operator', value: '+' },
        { type: 'column', value: '' }
      ]
    })
  }
);

const arithmeticOperators = ['+', '-', '*', '/'];

function isValidType() {
  return ![null, undefined].includes(props.data.type);
}

function addFormula() {
  props.data.formulas.push({ type: 'operator', value: '+' });
  props.data.formulas.push({ type: 'column', value: '' });
}

function delFormulas() {
  const num = props.data.formulas.length - 2;
  if (num > 2) {
    props.data.formulas.splice(num);
  }
}

function findObject(arr: any[], val: any, key: string) {
  return arr.find(item => item[key] === val);
}

watch(
  () => props.data.formulas,
  val => {
    val.forEach((f: any) => {
      let name = f.value;
      if (f.type == 'column') {
        const col = findObject(props.childColumns, f.value, 'prop');
        if (col && col.label) {
          name = col.label;
        }
      }
      f.name = name;
    });
  },
  { deep: true }
);
</script>

<template>
  <div>
    <ElSelect v-if="isValidType()" v-model="data.type" placeholder="值类型" class="mini-box" @change="data.value = ''">
      <ElOption value="fixedValue" label="固定值"></ElOption>
      <ElOption value="column" label="子组件"></ElOption>
      <ElOption value="formula" label="公式"></ElOption>
    </ElSelect>
    <div class="flex-item-box">
      <!-- 固定值 -->
      <ElInput
        v-if="data.type == 'fixedValue'"
        v-model="data.value"
        placeholder="输入固定值"
        style="width: 100%"
        :class="{ 'error-prompt': isPrompt && data.value == '' }"
      />
      <!-- 子组件 -->
      <ElSelect
        v-else-if="data.type == 'column'"
        v-model="data.value"
        placeholder="子组件"
        style="width: 100%"
        :class="{ 'error-prompt': isPrompt && data.value == '' }"
      >
        <ElOption
          v-for="(c, i) in childColumns"
          :key="i"
          :value="c.prop"
          :label="c.label"
          :disabled="c.prop == prop"
        ></ElOption>
      </ElSelect>
      <!-- 公式 -->
      <template v-else>
        <span v-for="(f, i) in data.formulas" :key="i">
          <ElSelect v-if="f.type == 'operator'" v-model="f.value" class="operator-box">
            <ElOption v-for="(label, i) in arithmeticOperators" :key="i" :value="label"></ElOption>
          </ElSelect>
          <template v-else>
            <ElSelect v-model="f.type" placeholder="数值类型" class="mini-box" @change="f.value = ''">
              <ElOption value="column" label="子组件"></ElOption>
              <ElOption value="constant" label="常量"></ElOption>
            </ElSelect>
            <!-- 子组件 -->
            <ElSelect
              v-if="f.type == 'column'"
              v-model="f.value"
              placeholder="子组件"
              class="small-box"
              :class="{ 'error-prompt': isPrompt && f.value == '' }"
            >
              <ElOption
                v-for="(c, i) in childColumns"
                :key="i"
                :value="c.prop"
                :label="c.label"
                :disabled="c.prop == prop"
              ></ElOption>
            </ElSelect>
            <!-- 常量 -->
            <ElInputNumber
              v-if="f.type == 'constant'"
              v-model="f.value"
              controls-position="right"
              :min="0"
              class="small-box"
            ></ElInputNumber>
          </template>
        </span>
        <ElButton type="primary" icon="el-icon-plus" :size="'mini' as any" circle @click="addFormula"></ElButton>
        <ElButton type="danger" icon="el-icon-delete" :size="'mini' as any" circle @click="delFormulas"></ElButton>
      </template>
    </div>
  </div>
</template>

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
