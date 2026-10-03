<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';

const props = defineProps<{
  data: any;
}>();

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

function generateRule() {
  const rules: any[] = [];
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
}

function initUploadData() {
  // 20251223-修复：使用公共上传接口，绕过 Spring MVC multipart 解析问题
  // 修复：去掉 /api 前缀，避免双重 /api
  props.data.action = '/admin/common/upload?direName=formFile';
}

onMounted(() => {
  initUploadData();
});

watch(
  () => props.data?.prop,
  () => {
    initUploadData();
  }
);

watch(
  () => props.data?.required,
  (val: boolean) => {
    if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data?.drag,
  (val: boolean) => {
    if (val) props.data.listType = '';
  }
);

watch(
  () => props.data?.filesize,
  (val: number) => {
    if (['', null, undefined].includes(val as any)) {
      props.data.filesize = 262144000;
    }
  }
);
</script>

<template>
  <div>
    <ElFormItem v-if="!data.oss" label="上传地址" style="display: none">
      <ElInput v-model="data.action" placeholder="上传地址"></ElInput>
    </ElFormItem>
    <ElFormItem v-if="!data.oss" label="接受文件类型" style="display: none">
      <ElInput v-model="data.accept" placeholder="接受文件类型"></ElInput>
    </ElFormItem>
    <ElFormItem label="oss" style="display: none">
      <a href="https://element-plus.org/zh-CN/component/upload.html" target="_blank" style="color: #409eff">
        请先按照相关文档配置七牛/阿里OSS配置
      </a>
      <br />
      <ElSelect v-model="data.oss" placeholder="oss不写则为普通上传" clearable style="width: 100%">
        <ElOption label="阿里" value="ali"></ElOption>
        <ElOption label="七牛" value="qiniu"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="是否拖拽上传" style="display: none">
      <ElSwitch v-model="data.drag"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="!data.drag" label="文件列表类型" style="display: none">
      <ElSelect v-model="data.listType" placeholder="文件列表类型">
        <ElOption label="附件" value="text"></ElOption>
        <ElOption label="照片墙" value="picture-card"></ElOption>
        <ElOption label="头像" value="picture-img"></ElOption>
        <ElOption label="缩略图" value="picture"></ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="参数设置" style="display: none">
      <a href="https://element-plus.org/zh-CN/component/upload.html" target="_blank" style="color: #409eff">详细文档</a>
      <br />
      数据对象的图片地址
      <ElInput v-model="data.props.label" placeholder="数据对象的图片地址"></ElInput>
      数据对象的图片名称
      <ElInput v-model="data.props.value" placeholder="数据对象的图片地址"></ElInput>
    </ElFormItem>
    <ElFormItem label="服务器返回参数设置" style="display: none">
      <br />
      上传成功返回结构体的图片地址
      <ElInput v-model="data.propsHttp.url" placeholder="上传成功返回结构体的图片地址"></ElInput>
      上传成功返回结构体的图片的姓名
      <ElInput v-model="data.propsHttp.name" placeholder="上传成功返回结构体的图片的姓名"></ElInput>
      返回结构体的层次
      <ElInput v-model="data.propsHttp.res" placeholder="返回结构体的层次"></ElInput>
      上传文件流时的名称
      <ElInput v-model="data.propsHttp.fileName" placeholder="fileName"></ElInput>
    </ElFormItem>
    <ElFormItem label="是否显示已上传文件列表" style="display: none">
      <ElSwitch v-model="data.showFileList"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="文件大小限制（字节）">
      <ElInputNumber v-model="data.filesize" controls-position="right" :min="0" ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="上传限制提示" style="display: none">
      <ElInput v-model="data.tip" placeholder="上传限制提示"></ElInput>
    </ElFormItem>
    <ElFormItem label="上传中提示" style="display: none">
      <ElInput v-model="data.loadText" placeholder="上传中提示"></ElInput>
    </ElFormItem>
    <ElFormItem label="是否多文件上传" style="display: none">
      <ElSwitch v-model="data.multiple"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="多文件上传数量限制" style="display: none">
      <ElInputNumber v-model="data.limit" controls-position="right" placeholder="多文件上传数量限制" :min="1" style="width: 100%"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="图片水印设置" style="display: none">
      <br />
      水印文字
      <ElInput v-model="data.canvasOption.text" placeholder="水印文字"></ElInput>
      字体类型
      <ElInput v-model="data.canvasOption.fontFamily" placeholder="字体类型"></ElInput>
      字体颜色
      <ElInput v-model="data.canvasOption.color" placeholder="字体颜色"></ElInput>
      字体大小
      <ElInput v-model="data.canvasOption.fontSize" placeholder="字体大小"></ElInput>
      文字的透明度
      <ElInput v-model="data.canvasOption.opacity" placeholder="文字的透明度"></ElInput>
      文字距离图片底部的距离
      <br />
      <ElInputNumber
        v-model="data.canvasOption.bottom"
        controls-position="right"
        placeholder="文字距离图片底部的距离"
        style="width: 100%"
      ></ElInputNumber
      文字距离图片右边的距离
      <br />
      <ElInputNumber
        v-model="data.canvasOption.right"
        controls-position="right"
        placeholder="文字距离图片右边的距离"
        style="width: 100%"
      ></ElInputNumber
      压缩图片比率
      <br />
      <ElInputNumber
        v-model="data.canvasOption.ratio"
        controls-position="right"
        placeholder="压缩图片比率"
        :min="0"
        :max="1"
        style="width: 100%"
      ></ElInputNumber>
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
  </div>
</template>
