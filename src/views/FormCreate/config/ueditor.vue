<script>
export default {
  name: 'ConfigUeditor',
  props: ['data'],
  data() {
    return {
      validator: {
        type: null,
        required: null,
        pattern: null,
        length: null
      }
    };
  },
  watch: {
    'data.required': function (val) {
      if (val) this.validator.required = { required: true, message: `${this.data.label}必须填写` };
      else this.validator.required = null;
      this.generateRule();
    },
    'data.upload.oss': function (val) {
      if (val == 'ali') this.data.upload.qiniu = {};
      else if (val == 'qiniu') this.data.upload.ali = {};
    }
  },
  methods: {
    generateRule() {
      const rules = [];
      Object.keys(this.validator).forEach(key => {
        if (this.validator[key]) rules.push(this.validator[key]);
      });
      this.data.rules = rules;
    }
  }
};
</script>

<template>
  <div>
    <ElFormItem label="图片上传地址">
      <ElInput v-model="data.upload.action" placeholder="图片上传地址"></ElInput>
    </ElFormItem>
    <ElFormItem label="配置参数">
      <a href="https://github.com/fex-team/ueditor" target="_blank" style="color: #409eff">详细文档</a>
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
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>
