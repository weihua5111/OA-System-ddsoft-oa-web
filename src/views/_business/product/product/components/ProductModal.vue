<template>
  <n-modal
    v-model:show="visible"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑产品' : '新建产品'"
    style="width: 900px; max-width: 95vw"
    :segmented="{ content: true, footer: true }"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="产品名称" path="productName">
            <n-input v-model:value="formData.productName" placeholder="请输入产品名称" maxlength="100" show-count />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="产品版本" path="version">
            <n-input v-model:value="formData.version" placeholder="请输入产品版本，如：V1.0" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="产品介绍页URL" path="url">
            <n-input v-model:value="formData.url" placeholder="请输入产品介绍页面地址" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="所在公司" path="companyName">
            <n-input v-model:value="formData.companyName" placeholder="请输入所属公司名称" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-form-item label="标准内容（简介）" path="des">
        <n-input
          v-model:value="formData.des"
          type="textarea"
          placeholder="请输入产品标准内容简介，支持HTML格式"
          :autosize="{ minRows: 3, maxRows: 8 }"
          maxlength="2000"
          show-count
        />
      </n-form-item>

      <n-form-item label="产品详细介绍" path="description">
        <n-input
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入产品详细介绍，支持富文本"
          :autosize="{ minRows: 5, maxRows: 12 }"
        />
      </n-form-item>

      <!-- 版本差异对比说明 -->
      <n-form-item label="版本差异对比说明" path="versionDifferences">
        <n-input
          v-model:value="formData.versionDifferences"
          type="textarea"
          placeholder="请输入各版本之间的差异对比说明"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </n-form-item>

      <!-- 产品介绍图片 -->
      <n-form-item label="产品介绍图片" path="introImages">
        <n-space vertical>
          <n-text depth="3" style="font-size: 12px">支持上传多张图片，建议尺寸 800x600，支持 jpg/png/gif 格式</n-text>
          <n-upload
            action="/api/fe/FileUploadServer/uploadFile"
            :headers="headers"
            :data="{ direName: 'product' }"
            list-type="image-card"
            :max="9"
            v-model:file-list="fileList"
            @preview="handlePreview"
          />
        </n-space>
      </n-form-item>

      <!-- 产品介绍URL -->
      <n-form-item label="产品介绍URL" path="introUrl">
        <n-input v-model:value="formData.introUrl" placeholder="产品详细介绍页面URL，可使用iframe嵌入" />
      </n-form-item>
    </n-form>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" :loading="submitting" @click="handleSubmit">确定</n-button>
      </div>
    </template>
  </n-modal>

  <!-- 图片预览 -->
  <n-modal v-model:show="previewVisible" preset="card" title="图片预览" style="width: 800px">
    <img :src="previewUrl" style="width: 100%" alt="" />
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal, NForm, NFormItem, NInput, NGrid, NGi, NSpace, NText,
  NUpload, NButton, useMessage
} from 'naive-ui';
import { ACCESS_TOKEN } from '@/store/mutation-types';
import Vue from 'vue';
import { saveProduct, fetchProductDetail } from '@/service/api/modules/product';
import type { ProductItem, ProductSaveParams } from '@/types/api/product';

interface Props {
  visible: boolean;
  productData?: ProductItem | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'refresh'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const message = useMessage();

const visible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit('update:visible', val)
});

const isEdit = computed(() => !!props.productData?.id);
const submitting = ref(false);
const formRef = ref();
const fileList = ref<any[]>([]);
const previewVisible = ref(false);
const previewUrl = ref('');

const headers = {
  userAccessToken: Vue.ls.get(ACCESS_TOKEN) as string
};

const formData = reactive<ProductSaveParams>({
  productName: '',
  version: '',
  url: '',
  des: '',
  description: '',
  versionDifferences: '',
  introImages: [],
  introUrl: '',
  companyName: ''
});

const rules = {
  productName: { required: true, message: '请输入产品名称', trigger: 'blur' }
};

// 监听 visible 变化，加载数据
watch(() => props.visible, async (val) => {
  if (val) {
    if (props.productData?.id) {
      await loadDetail(props.productData.id);
    } else {
      resetForm();
    }
  }
});

const loadDetail = async (id: string) => {
  try {
    const res = await fetchProductDetail(id);
    if (res) {
      Object.assign(formData, res);
      if (res.introImages && res.introImages.length > 0) {
        fileList.value = res.introImages.map((url, index) => ({
          id: String(index),
          url,
          name: `image_${index}.png`,
          status: 'finished'
        }));
      }
    }
  } catch {
    message.error('加载产品详情失败');
  }
};

const resetForm = () => {
  Object.assign(formData, {
    id: undefined,
    productName: '',
    version: '',
    url: '',
    des: '',
    description: '',
    versionDifferences: '',
    introImages: [],
    introUrl: '',
    companyName: ''
  });
  fileList.value = [];
};

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    // 收集图片列表
    formData.introImages = fileList.value.map(f => f.url || f.response?.data?.url).filter(Boolean);

    await saveProduct(formData);
    message.success(isEdit.value ? '更新成功' : '创建成功');
    emit('update:visible', false);
    emit('refresh');
  } catch {
    message.error(isEdit.value ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
};

const handlePreview = (file: any) => {
  previewUrl.value = file.url || file.response?.data?.url;
  previewVisible.value = true;
};
</script>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
