<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{
  data: any;
}>();

const validator = ref<any>({
  type: null,
  required: null,
  pattern: null,
  length: null
});

const textVisible = ref(false);
const textValue = ref('');
const colorVisible = ref(false);
const colorValue = ref('');
const iconVisible = ref(false);
const iconValue = ref('');
// 模板 ref 绑定的是 ElInput 组件实例（含 $el），按 any 保留旧访问方式
const textTagRef = ref<any>(null);

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator.value).forEach(key => {
    if ((validator.value as any)[key]) rules.push((validator.value as any)[key]);
  });
  props.data.rules = rules;
};

const handleTextClose = (tag: string) => {
  props.data.texts.splice(props.data.texts.indexOf(tag), 1);
};

const showTextInput = () => {
  textVisible.value = true;
  nextTick(() => {
    const input = textTagRef.value?.$el?.querySelector('input') || textTagRef.value;
    if (input) (input as HTMLInputElement).focus();
  });
};

const handleTextConfirm = () => {
  if (textValue.value) props.data.texts.push(textValue.value);
  textVisible.value = false;
  textValue.value = '';
};

const handleColorClose = (tag: string) => {
  props.data.colors.splice(props.data.colors.indexOf(tag), 1);
};

const handleColorConfirm = () => {
  if (colorValue.value) props.data.colors.push(colorValue.value);
  colorValue.value = '';
};

// handleIconClose(tag) {
//   this.data.iconClasses.splice(this.data.iconClasses.indexOf(tag), 1);
// },
// showIconInput() {
//   this.iconVisible = true;
//   this.$nextTick(() => {
//     this.$refs.iconTag.$refs.input.focus();
//   });
// },
// handleIconConfirm() {
//   if (this.iconValue) this.data.iconClasses.push(this.iconValue);
//   this.iconVisible = false;
//   this.iconValue = '';
// }

watch(
  () => props.data.required,
  val => {
    if (val) validator.value.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.value.required = null;
    generateRule();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
    </ElFormItem>
    <ElFormItem label="最大星数">
      <ElInputNumber v-model="data.max" controls-position="right" placeholder="最大星数"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="是否显示文本">
      <ElSwitch v-model="data.showText"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.showText" label="自定义文本">
      <ElTag v-for="(tag, index) in data.texts" :key="index" closable @close="handleTextClose(tag)">{{ tag }}</ElTag>
      <ElInput
        v-if="textVisible"
        ref="textTagRef"
        v-model="textValue"
        class="input-new-tag"
        :size="'mini' as any"
        @keyup.enter="handleTextConfirm"
        @blur="handleTextConfirm"
      ></ElInput>
      <ElButton
        v-else
        :size="'mini' as any"
        icon="el-icon-plus"
        circle
        style="margin-left: 5px"
        @click="showTextInput"
      ></ElButton>
    </ElFormItem>
    <ElFormItem label="自定义颜色">
      <ElTag
        v-for="(tag, index) in data.colors"
        :key="index"
        closable
        :style="{ color: tag }"
        @close="handleColorClose(tag)"
      >
        {{ tag }}
      </ElTag>
      <ElColorPicker v-model="colorValue" size="mini" class="color-picker" @change="handleColorConfirm"></ElColorPicker>
    </ElFormItem>
    <!--    <el-form-item label="自定义图标">-->
    <!--      <el-tag :key="index" v-for="(tag,index) in data.iconClasses" closable @close="handleIconClose(tag)">{{tag}}-->
    <!--      </el-tag>-->
    <!--      <el-input class="input-new-tag"-->
    <!--                v-if="iconVisible"-->
    <!--                v-model="iconValue"-->
    <!--                size="mini"-->
    <!--                ref="iconTag"-->
    <!--                @keyup.enter.native="handleIconConfirm"-->
    <!--                @blur="handleIconConfirm">-->
    <!--      </el-input>-->
    <!--      <el-button v-else @click="showIconInput" size="mini" icon="el-icon-plus" circle-->
    <!--                 style="margin-left: 5px;"></el-button>-->
    <!--    </el-form-item>-->
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped>
.el-tag {
  vertical-align: top;
}

.el-tag + .el-tag {
  margin-left: 5px;
}

.input-new-tag {
  width: 90px;
  margin-left: 5px;
  vertical-align: bottom;
}

.color-picker {
  left: 10px;
  vertical-align: top;
}
</style>
