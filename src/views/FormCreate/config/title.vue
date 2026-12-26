<script setup lang="ts">
const props = defineProps<{ data: any }>();

// 旧版 @/config/defaultSettings 模块已移除，按项目通用预定义色板本地化（与 workflow 配置页一致）
const predefineColors = ['#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#1e90ff', '#c71585'];
const titleName = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const setStyleValue = (key: string, val: string) => {
  props.data.style[key] = val;
};
</script>

<template>
  <div>
    <ElFormItem v-if="data.name != 'div'" label="标题类型">
      <ElSelect v-model="data.name">
        <ElOption v-for="(tn, i) in titleName" :key="i" :label="tn" :value="tn"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="显示内容">
      <ElInput
        v-model="data.value"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="显示内容"
      ></ElInput>
    </ElFormItem>
    <ElFormItem label="文字样式" class="flex-center-item">
      <ATag :color="data.style.color">颜色</ATag>
      <ElColorPicker v-model="data.style.color" show-alpha :predefine="predefineColors" size="mini"></ElColorPicker>
      <AIcon
        class="basis-icon"
        :class="{ 'black-icon': data.style.textAlign == 'left' }"
        type="align-left"
        @click="setStyleValue('textAlign', 'left')"
      />
      <AIcon
        class="basis-icon"
        :class="{ 'black-icon': data.style.textAlign == 'center' }"
        type="align-center"
        @click="setStyleValue('textAlign', 'center')"
      />
      <AIcon
        class="basis-icon"
        :class="{ 'black-icon': data.style.textAlign == 'right' }"
        type="align-right"
        @click="setStyleValue('textAlign', 'right')"
      />
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped>
.flex-center-item :deep(.el-form-item__content) {
  display: flex;
  align-items: center;
}
.basis-icon {
  margin-left: 25px;
  font-size: 25px;
  color: rgba(0, 0, 0, 0.3);
  cursor: pointer;
}
.black-icon {
  color: rgba(0, 0, 0, 1);
}
</style>
