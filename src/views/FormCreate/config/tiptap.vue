<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{ data: any }>();

const emit = defineEmits(['changeCondition']);
const validator = ref({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});
const controlElement = ref<any[]>([]);

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator.value).forEach(key => {
    if ((validator.value as any)[key]) rules.push((validator.value as any)[key]);
  });
  props.data.rules = rules;
};

const copyCondition = () => {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
};

const delCondition = (index: number | string) => {
  props.data.condition.splice(Number(index), 1);
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

onMounted(() => {
  const obj = resetControlData(props.data.condition, { data: props.data });
  controlElement.value = obj.controlElement;
  props.data.condition = obj.condition;

  if (!props.data.heightMode) {
    props.data.heightMode = 'auto';
  }
  if (!props.data.height) {
    props.data.height = 400;
  }
});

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
    <!-- 20260307-陈伟华-Tiptap编辑器配置项 -->
    <ElFormItem label="占位符">
      <ElInput v-model="data.placeholder" placeholder="请输入占位符文本"></ElInput>
    </ElFormItem>

    <!-- 20260308-陈伟华-添加编辑器高度设置，与ty编辑器保持一致 -->
    <ElFormItem label="编辑器高度">
      <ElRadioGroup v-model="data.heightMode">
        <ElRadio label="auto">自动到底部</ElRadio>
        <ElRadio label="fixed">固定高度</ElRadio>
      </ElRadioGroup>
      <ElInputNumber
        v-if="data.heightMode === 'fixed'"
        v-model="data.height"
        :min="200"
        :max="2000"
        :step="50"
        placeholder="编辑器高度(px)"
        style="width: 100%; margin-top: 10px"
      ></ElInputNumber>
      <div v-if="data.heightMode === 'auto'" style="color: #909399; font-size: 12px; margin-top: 5px">
        编辑器将自动填充到页面底部
      </div>
    </ElFormItem>

    <ElFormItem label="最大长度">
      <ElInputNumber
        v-model="data.maxLength"
        :min="0"
        :max="1000000"
        :step="1000"
        placeholder="最大字符数"
        style="width: 100%"
      ></ElInputNumber>
      <div style="color: #909399; font-size: 12px; margin-top: 5px">0表示不限制长度</div>
    </ElFormItem>

    <ElFormItem label="图片上传地址">
      <ElInput v-model="data.uploadUrl" placeholder="图片上传地址"></ElInput>
    </ElFormItem>

    <ElFormItem label="工具栏按钮">
      <ElCheckboxGroup v-model="data.toolbar">
        <!-- 20260307-陈伟华-剪贴板操作 -->
        <ElCheckbox label="copy">复制</ElCheckbox>
        <ElCheckbox label="cut">剪切</ElCheckbox>
        <ElCheckbox label="paste">粘贴</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-基础格式 -->
        <ElCheckbox label="bold">加粗</ElCheckbox>
        <ElCheckbox label="italic">斜体</ElCheckbox>
        <ElCheckbox label="underline">下划线</ElCheckbox>
        <ElCheckbox label="strike">删除线</ElCheckbox>
        <ElCheckbox label="superscript">上标</ElCheckbox>
        <ElCheckbox label="subscript">下标</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-字体和字号 -->
        <ElCheckbox label="fontFamily">字体</ElCheckbox>
        <ElCheckbox label="fontSize">字号</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-颜色 -->
        <ElCheckbox label="textColor">文字颜色</ElCheckbox>
        <ElCheckbox label="backgroundColor">背景色</ElCheckbox>
        <ElCheckbox label="shading">底纹</ElCheckbox>
        <ElCheckbox label="border">边框</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-标题 -->
        <ElCheckbox label="heading">标题</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-对齐和行间距 -->
        <ElCheckbox label="alignment">对齐方式</ElCheckbox>
        <ElCheckbox label="lineHeight">行间距</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-列表和缩进 -->
        <ElCheckbox label="bulletList">无序列表</ElCheckbox>
        <ElCheckbox label="orderedList">有序列表</ElCheckbox>
        <ElCheckbox label="increaseIndent">增加缩进</ElCheckbox>
        <ElCheckbox label="decreaseIndent">减少缩进</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-引用和代码 -->
        <ElCheckbox label="blockquote">引用</ElCheckbox>
        <ElCheckbox label="codeBlock">代码块</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-插入元素 -->
        <ElCheckbox label="link">链接</ElCheckbox>
        <ElCheckbox label="image">图片</ElCheckbox>
        <ElCheckbox label="table">表格</ElCheckbox>
        <ElCheckbox label="horizontalRule">水平线</ElCheckbox>
        <ElCheckbox label="specialSymbol">特殊符号</ElCheckbox>
        <ElCheckbox label="dateTime">日期时间</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-格式操作 -->
        <ElCheckbox label="clearFormat">清除格式</ElCheckbox>
        <ElCheckbox label="formatPainter">格式刷</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-编辑操作 -->
        <ElCheckbox label="undo">撤销</ElCheckbox>
        <ElCheckbox label="redo">重做</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-高级功能 -->
        <ElCheckbox label="findReplace">查找替换</ElCheckbox>
        <ElCheckbox label="comment">批注</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-文档导入导出 -->
        <ElCheckbox label="importWord">导入Word</ElCheckbox>
        <ElCheckbox label="exportWord">导出Word</ElCheckbox>
        <ElCheckbox label="exportPdf">导出PDF</ElCheckbox>
        <br />
        <!-- 20260308-陈伟华-页面设置 -->
        <ElCheckbox label="pageBackground">页面背景</ElCheckbox>
        <ElCheckbox label="pageSize">页面大小</ElCheckbox>
        <br />
        <!-- 20260307-陈伟华-视图控制 -->
        <ElCheckbox label="fullscreen">全屏</ElCheckbox>
      </ElCheckboxGroup>
    </ElFormItem>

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

    <!-- 20260307-陈伟华-动态显示条件配置 -->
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
  </div>
</template>
