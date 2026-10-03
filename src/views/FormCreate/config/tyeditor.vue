<script setup lang="ts">
import { reactive, watch } from 'vue';

const props = defineProps<{ data: any }>();

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator).forEach(key => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
};

watch(
  () => props.data.required,
  val => {
    if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data.upload.oss,
  val => {
    if (val == 'ali') props.data.upload.qiniu = {};
    else if (val == 'qiniu') props.data.upload.ali = {};
  }
);
</script>

<template>
  <div>
    <!-- 20260104-陈伟华-ty编辑器配置项，参考ueditor配置 -->
    <ElFormItem label="图片上传地址">
      <ElInput v-model="data.upload.action" placeholder="图片上传地址"></ElInput>
    </ElFormItem>
    <ElFormItem label="配置参数">
      <a href="https://www.tiny.cloud/docs/" target="_blank" style="color: #409eff">TinyMCE文档</a>
      <br />
      返回的数据结构层次
      <ElInput v-model="data.upload.props.res" placeholder="返回的数据结构层次"></ElInput>
      返回结构体图片地址字段
      <ElInput v-model="data.upload.props.url" placeholder="返回结构体图片地址字段"></ElInput>
    </ElFormItem>
    <ElFormItem label="oss">
      <ElSelect v-model="data.upload.oss" placeholder="oss不写则为普通上传" clearable>
        <ElOption label="阿里" value="ali"></ElOption>
        <ElOption label="七牛" value="qiniu"></ElOption>
      </ElSelect>
    </ElFormItem>
    <template v-if="data.upload.oss == 'qiniu'">
      <ElFormItem label="七牛oss配置">
        <br />
        AK
        <ElInput v-model="data.upload.qiniu.AK" placeholder="七牛云的密钥(AK)"></ElInput>
        SK
        <ElInput v-model="data.upload.qiniu.SK" placeholder="七牛云的密钥(SK)"></ElInput>
        scope
        <ElInput v-model="data.upload.qiniu.scope" placeholder="七牛云存储的空间名"></ElInput>
        url
        <ElInput v-model="data.upload.qiniu.url" placeholder="空间的自定义域名"></ElInput>
        deadline
        <ElInput v-model="data.upload.qiniu.deadline" placeholder="token的过期时间"></ElInput>
      </ElFormItem>
    </template>
    <template v-if="data.upload.oss == 'ali'">
      <ElFormItem label="阿里oss配置">
        <br />
        region
        <ElInput v-model="data.upload.ali.region" placeholder="region"></ElInput>
        endpoint
        <ElInput v-model="data.upload.ali.endpoint" placeholder="endpoint"></ElInput>
        accessKeyId
        <ElInput v-model="data.upload.ali.accessKeyId" placeholder="accessKeyId"></ElInput>
        accessKeySecret
        <ElInput v-model="data.upload.ali.accessKeySecret" placeholder="accessKeySecret"></ElInput>
        bucket
        <ElInput v-model="data.upload.ali.bucket" placeholder="bucket	"></ElInput>
      </ElFormItem>
    </template>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <!-- 20260105-陈伟华-添加显示版本开关 -->
    <ElFormItem label="显示版本">
      <ElSwitch v-model="data.showVersion"></ElSwitch>
    </ElFormItem>
    <!-- 20260105-陈伟华-添加编辑器高度设置 -->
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
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>
