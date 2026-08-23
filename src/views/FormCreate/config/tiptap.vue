<template>
  <div>
    <!-- 20260307-陈伟华-Tiptap编辑器配置项 -->
    <el-form-item label="占位符">
      <el-input v-model="data.placeholder" placeholder="请输入占位符文本"></el-input>
    </el-form-item>

    <!-- 20260308-陈伟华-添加编辑器高度设置，与ty编辑器保持一致 -->
    <el-form-item label="编辑器高度">
      <el-radio-group v-model="data.heightMode">
        <el-radio label="auto">自动到底部</el-radio>
        <el-radio label="fixed">固定高度</el-radio>
      </el-radio-group>
      <el-input-number
        v-if="data.heightMode === 'fixed'"
        v-model="data.height"
        :min="200"
        :max="2000"
        :step="50"
        placeholder="编辑器高度(px)"
        style="width: 100%; margin-top: 10px;">
      </el-input-number>
      <div v-if="data.heightMode === 'auto'" style="color: #909399; font-size: 12px; margin-top: 5px;">
        编辑器将自动填充到页面底部
      </div>
    </el-form-item>

    <el-form-item label="最大长度">
      <el-input-number
        v-model="data.maxLength"
        :min="0"
        :max="1000000"
        :step="1000"
        placeholder="最大字符数"
        style="width: 100%;">
      </el-input-number>
      <div style="color: #909399; font-size: 12px; margin-top: 5px;">
        0表示不限制长度
      </div>
    </el-form-item>

    <el-form-item label="图片上传地址">
      <el-input v-model="data.uploadUrl" placeholder="图片上传地址"></el-input>
    </el-form-item>

    <el-form-item label="工具栏按钮">
      <el-checkbox-group v-model="data.toolbar">
        <!-- 20260307-陈伟华-剪贴板操作 -->
        <el-checkbox label="copy">复制</el-checkbox>
        <el-checkbox label="cut">剪切</el-checkbox>
        <el-checkbox label="paste">粘贴</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-基础格式 -->
        <el-checkbox label="bold">加粗</el-checkbox>
        <el-checkbox label="italic">斜体</el-checkbox>
        <el-checkbox label="underline">下划线</el-checkbox>
        <el-checkbox label="strike">删除线</el-checkbox>
        <el-checkbox label="superscript">上标</el-checkbox>
        <el-checkbox label="subscript">下标</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-字体和字号 -->
        <el-checkbox label="fontFamily">字体</el-checkbox>
        <el-checkbox label="fontSize">字号</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-颜色 -->
        <el-checkbox label="textColor">文字颜色</el-checkbox>
        <el-checkbox label="backgroundColor">背景色</el-checkbox>
        <el-checkbox label="shading">底纹</el-checkbox>
        <el-checkbox label="border">边框</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-标题 -->
        <el-checkbox label="heading">标题</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-对齐和行间距 -->
        <el-checkbox label="alignment">对齐方式</el-checkbox>
        <el-checkbox label="lineHeight">行间距</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-列表和缩进 -->
        <el-checkbox label="bulletList">无序列表</el-checkbox>
        <el-checkbox label="orderedList">有序列表</el-checkbox>
        <el-checkbox label="increaseIndent">增加缩进</el-checkbox>
        <el-checkbox label="decreaseIndent">减少缩进</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-引用和代码 -->
        <el-checkbox label="blockquote">引用</el-checkbox>
        <el-checkbox label="codeBlock">代码块</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-插入元素 -->
        <el-checkbox label="link">链接</el-checkbox>
        <el-checkbox label="image">图片</el-checkbox>
        <el-checkbox label="table">表格</el-checkbox>
        <el-checkbox label="horizontalRule">水平线</el-checkbox>
        <el-checkbox label="specialSymbol">特殊符号</el-checkbox>
        <el-checkbox label="dateTime">日期时间</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-格式操作 -->
        <el-checkbox label="clearFormat">清除格式</el-checkbox>
        <el-checkbox label="formatPainter">格式刷</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-编辑操作 -->
        <el-checkbox label="undo">撤销</el-checkbox>
        <el-checkbox label="redo">重做</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-高级功能 -->
        <el-checkbox label="findReplace">查找替换</el-checkbox>
        <el-checkbox label="comment">批注</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-文档导入导出 -->
        <el-checkbox label="importWord">导入Word</el-checkbox>
        <el-checkbox label="exportWord">导出Word</el-checkbox>
        <el-checkbox label="exportPdf">导出PDF</el-checkbox>
        <br/>
        <!-- 20260308-陈伟华-页面设置 -->
        <el-checkbox label="pageBackground">页面背景</el-checkbox>
        <el-checkbox label="pageSize">页面大小</el-checkbox>
        <br/>
        <!-- 20260307-陈伟华-视图控制 -->
        <el-checkbox label="fullscreen">全屏</el-checkbox>
      </el-checkbox-group>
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

    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>

    <!-- 20260307-陈伟华-动态显示条件配置 -->
    <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>

    <el-form-item v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input
          v-model="item.conditionValue"
          placeholder="条件值"
          style="width: 89%; margin-bottom: 5px">
        </el-input>
        <el-select
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%; margin-bottom: 5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)">
          <el-option
            v-for="i in controlElement"
            :key="i.key"
            :label="i.value"
            :value="i">
          </el-option>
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
import { ref, onMounted, watch } from 'vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{ data: any }>();

const validator = ref({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});
const controlElement = ref<any[]>([]);

const emit = defineEmits(['changeCondition']);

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

const delCondition = (index: number) => {
  props.data.condition.splice(index, 1);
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

watch(() => props.data.required, (val) => {
  if (val) validator.value.required = { required: true, message: `${props.data.label}必须填写` };
  else validator.value.required = null;
  generateRule();
});
</script>
