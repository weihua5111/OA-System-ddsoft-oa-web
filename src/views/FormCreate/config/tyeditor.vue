<template>
  <div>
    <!-- 20260104-陈伟华-ty编辑器配置项，参考ueditor配置 -->
    <el-form-item label="图片上传地址">
      <el-input v-model="data.upload.action"
                placeholder="图片上传地址"></el-input>
    </el-form-item>
    <el-form-item label="配置参数">
      <a href="https://www.tiny.cloud/docs/"
         target="_blank"
         style="color: #409EFF;">TinyMCE文档</a><br>
      返回的数据结构层次
      <el-input v-model="data.upload.props.res"
                placeholder="返回的数据结构层次"></el-input>
      返回结构体图片地址字段
      <el-input v-model="data.upload.props.url"
                placeholder="返回结构体图片地址字段"></el-input>
    </el-form-item>
    <el-form-item label="oss">
      <el-select v-model="data.upload.oss"
                 placeholder="oss不写则为普通上传"
                 clearable>
        <el-option label="阿里"
                   value="ali"></el-option>
        <el-option label="七牛"
                   value="qiniu"></el-option>
      </el-select>
    </el-form-item>
    <template v-if="data.upload.oss == 'qiniu'">
      <el-form-item label="七牛oss配置"><br>
        AK
        <el-input v-model="data.upload.qiniu.AK"
                  placeholder="七牛云的密钥(AK)"></el-input>
        SK
        <el-input v-model="data.upload.qiniu.SK"
                  placeholder="七牛云的密钥(SK)"></el-input>
        scope
        <el-input v-model="data.upload.qiniu.scope"
                  placeholder="七牛云存储的空间名"></el-input>
        url
        <el-input v-model="data.upload.qiniu.url"
                  placeholder="空间的自定义域名"></el-input>
        deadline
        <el-input v-model="data.upload.qiniu.deadline"
                  placeholder="token的过期时间"></el-input>
      </el-form-item>
    </template>
    <template v-if="data.upload.oss == 'ali'">
      <el-form-item label="阿里oss配置"><br>
        region
        <el-input v-model="data.upload.ali.region"
                  placeholder="region"></el-input>
        endpoint
        <el-input v-model="data.upload.ali.endpoint"
                  placeholder="endpoint"></el-input>
        accessKeyId
        <el-input v-model="data.upload.ali.accessKeyId"
                  placeholder="accessKeyId"></el-input>
        accessKeySecret
        <el-input v-model="data.upload.ali.accessKeySecret"
                  placeholder="accessKeySecret"></el-input>
        bucket
        <el-input v-model="data.upload.ali.bucket"
                  placeholder="bucket	"></el-input>
      </el-form-item>
    </template>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <!-- 20260105-陈伟华-添加显示版本开关 -->
    <el-form-item label="显示版本">
      <el-switch v-model="data.showVersion"></el-switch>
    </el-form-item>
    <!-- 20260105-陈伟华-添加编辑器高度设置 -->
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
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
  </div>
</template>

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

watch(() => props.data.required, (val) => {
  if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
  else validator.required = null;
  generateRule();
});

watch(() => props.data.upload.oss, (val) => {
  if (val == 'ali') props.data.upload.qiniu = {};
  else if (val == 'qiniu') props.data.upload.ali = {};
});
</script>
