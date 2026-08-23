<template>
  <div>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault"
                placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="最大星数">
      <el-input-number v-model="data.max"
                       controls-position="right"
                       placeholder="最大星数"></el-input-number>
    </el-form-item>
    <el-form-item label="是否显示文本">
      <el-switch v-model="data.showText"></el-switch>
    </el-form-item>
    <el-form-item label="自定义文本"
                  v-if="data.showText">
      <el-tag :key="index"
              v-for="(tag,index) in data.texts"
              closable
              @close="handleTextClose(tag)">{{tag}}
      </el-tag>
      <el-input class="input-new-tag"
                v-if="textVisible"
                v-model="textValue"
                size="mini"
                ref="textTagRef"
                @keyup.enter="handleTextConfirm"
                @blur="handleTextConfirm">
      </el-input>
      <el-button v-else
                 @click="showTextInput"
                 size="mini"
                 icon="el-icon-plus"
                 circle
                 style="margin-left: 5px;"></el-button>
    </el-form-item>
    <el-form-item label="自定义颜色">
      <el-tag :key="index"
              v-for="(tag,index) in data.colors"
              closable
              @close="handleColorClose(tag)"
              :style="{color: tag}">{{tag}}
      </el-tag>
      <el-color-picker v-model="colorValue"
                       size="mini"
                       @change="handleColorConfirm"
                       class="color-picker"></el-color-picker>
    </el-form-item>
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
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';

const props = defineProps<{
  data: any;
}>();

const validator = ref({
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
const textTagRef = ref<HTMLInputElement | null>(null);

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

watch(() => props.data.required, (val) => {
  if (val) validator.value.required = { required: true, message: `${props.data.label}必须填写` };
  else validator.value.required = null;
  generateRule();
});
</script>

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
