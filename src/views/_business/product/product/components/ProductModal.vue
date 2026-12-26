<script setup lang="ts">
import type { UploadFileInfo } from 'naive-ui';

import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NGi, NGrid, NInput, NModal, NSpace, NText, NUpload, useMessage } from 'naive-ui';
import { fetchProductDetail, saveProduct } from '@/service/api/modules/product';
import { ACCESS_TOKEN } from '@/store/mutation-types';
import type { ProductItem, ProductSaveParams } from '@/types/api/product';
import { getSessionToken } from '@/utils/auth/tokenStore';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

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

const isEdit = computed(() => Boolean(props.productData?.id));
const submitting = ref(false);
const formRef = ref();
const fileList = ref<any[]>([]);
const previewVisible = ref(false);
const previewUrl = ref('');

const headers = {
  userAccessToken: getSessionToken()
};

/** 表单模型：companyName 为页面历史字段，未包含在 ProductSaveParams 中，本地扩展 */
type ProductFormData = ProductSaveParams & { companyName?: string };

const formData = reactive<ProductFormData>({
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
watch(
  () => props.visible,
  async val => {
    if (val) {
      if (props.productData?.id) {
        await loadDetail(props.productData.id);
      } else {
        resetForm();
      }
    }
  }
);

const loadDetail = async (id: string) => {
  try {
    const res = await fetchProductDetail(id);
    if (res) {
      Object.assign(formData, res);
      // 历史代码直接从响应对象读取 introImages（flat 信封下该字段可能不存在，属存量缺陷）；仅做类型断言，访问路径不变
      const legacyDetail = res as unknown as { introImages?: string[] };
      if (legacyDetail.introImages && legacyDetail.introImages.length > 0) {
        fileList.value = legacyDetail.introImages.map((url: string, index: number) => ({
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

<template>
  <NModal
    v-model:show="visible"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑产品' : '新建产品'"
    style="width: 900px; max-width: 95vw"
    :segmented="{ content: true, footer: true }"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top" require-mark-placement="right-hanging">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="产品名称" path="productName">
            <NInput v-model:value="formData.productName" placeholder="请输入产品名称" maxlength="100" show-count />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="产品版本" path="version">
            <NInput v-model:value="formData.version" placeholder="请输入产品版本，如：V1.0" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="产品介绍页URL" path="url">
            <NInput v-model:value="formData.url" placeholder="请输入产品介绍页面地址" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="所在公司" path="companyName">
            <NInput v-model:value="formData.companyName" placeholder="请输入所属公司名称" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem label="标准内容（简介）" path="des">
        <NInput
          v-model:value="formData.des"
          type="textarea"
          placeholder="请输入产品标准内容简介，支持HTML格式"
          :autosize="{ minRows: 3, maxRows: 8 }"
          maxlength="2000"
          show-count
        />
      </NFormItem>

      <NFormItem label="产品详细介绍" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入产品详细介绍，支持富文本"
          :autosize="{ minRows: 5, maxRows: 12 }"
        />
      </NFormItem>

      <!-- 版本差异对比说明 -->
      <NFormItem label="版本差异对比说明" path="versionDifferences">
        <NInput
          v-model:value="formData.versionDifferences"
          type="textarea"
          placeholder="请输入各版本之间的差异对比说明"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>

      <!-- 产品介绍图片 -->
      <NFormItem label="产品介绍图片" path="introImages">
        <NSpace vertical>
          <NText depth="3" style="font-size: 12px">支持上传多张图片，建议尺寸 800x600，支持 jpg/png/gif 格式</NText>
          <NUpload
            v-model:file-list="fileList"
            action="/api/fe/FileUploadServer/uploadFile"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            :headers="headers"
            :data="{ direName: 'product' }"
            list-type="image-card"
            :max="9"
            @preview="handlePreview"
          />
        </NSpace>
      </NFormItem>

      <!-- 产品介绍URL -->
      <NFormItem label="产品介绍URL" path="introUrl">
        <NInput v-model:value="formData.introUrl" placeholder="产品详细介绍页面URL，可使用iframe嵌入" />
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </div>
    </template>
  </NModal>

  <!-- 图片预览 -->
  <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="width: 800px">
    <img :src="previewUrl" style="width: 100%" alt="" />
  </NModal>
</template>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
