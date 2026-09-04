<script setup lang="ts">
import { ref, watch } from 'vue';
import { NDrawer, NDrawerContent, NForm, NFormItem, NInput, NSwitch, NButton, NSpace, NCard, NImage, NImageGroup, NIcon, NUpload } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';


;;;

const props = defineProps<{
  visible: boolean;
  id: number | null;
  initialData: any | null;
}>();

const emit = defineEmits<{
  (e: 'save', data: any): void;
  (e: 'close'): void;
}>();

const formData = ref<any>({
  name: '',
  description: '',
  coverImage: '',
  images: [],
  status: 1
});

watch(
  () => props.visible,
  (val) => {
    if (val) {
      if (props.id && props.initialData) {
        formData.value = { ...props.initialData };
      } else {
        resetForm();
      }
    }
  }
);

function resetForm() {
  formData.value = {
    name: '',
    description: '',
    coverImage: '',
    images: [],
    status: 1
  };
}

function addImage() {
  formData.value.images.push({
    name: '',
    imageUrl: '',
    description: '',
    sortOrder: formData.value.images.length + 1
  });
}

function removeImage(index: number) {
  formData.value.images.splice(index, 1);
}

function handleSave() {
  if (!formData.value.name) {
    window.$message.warning('请输入图集名称');
    return;
  }
  emit('save', formData.value);
}

function handleClose() {
  emit('close');
}

function handleCoverUpload(options: { file: UploadFileInfo }) {
  const { file } = options;
  if (file.url) {
    formData.value.coverImage = file.url;
  }
}

function handleImageUpload(options: { file: UploadFileInfo; index: number }) {
  const { file, index } = options;
  if (file.url && formData.value.images[index]) {
    formData.value.images[index].imageUrl = file.url;
  }
}
</script>

<template>
  <NDrawer
    :show="visible"
    :width="720"
    @update:show="(val) => !val && handleClose()"
  >
    <NDrawerContent :title="id ? '编辑图集' : '新增图集'" closable>
      <NForm label-placement="left" label-width="100">
        <NFormItem label="图集名称">
          <NInput
            v-model:value="formData.name"
            placeholder="请输入图集名称"
          />
        </NFormItem>

        <NFormItem label="描述">
          <NInput
            v-model:value="formData.description"
            type="textarea"
            :rows="2"
            placeholder="请输入描述"
          />
        </NFormItem>

        <NFormItem label="封面图片">
          <NSpace vertical :size="12">
            <NImage
              v-if="formData.coverImage"
              :src="formData.coverImage"
              width="200"
              height="150"
              object-fit="cover"
            />
            <NUpload
              :show-file-list="false"
              @change="(file: UploadFileInfo) => handleCoverUpload({ file })"
            >
              <NButton size="small">{{ formData.coverImage ? '替换封面' : '上传封面' }}</NButton>
            </NUpload>
          </NSpace>
        </NFormItem>

        <NFormItem label="状态">
          <NSwitch v-model:value="formData.status" :checked-value="1" :unchecked-value="0" />
        </NFormItem>

        <NFormItem label="图片列表">
          <NCard title="图集图片" size="small">
            <NSpace vertical :size="12">
              <NButton size="small" @click="addImage">添加图片</NButton>

              <div v-for="(img, index) in formData.images" :key="index" class="image-item">
                <NCard size="small">
                  <NSpace>
                    <NImage
                      v-if="img.imageUrl"
                      :src="img.imageUrl"
                      width="80"
                      height="80"
                      object-fit="cover"
                    />
                    <NUpload
                      :show-file-list="false"
                      @change="(file: UploadFileInfo) => handleImageUpload({ file, index })"
                    >
                      <NButton size="small">上传图片</NButton>
                    </NUpload>
                    <NButton size="small" type="error" @click="removeImage(index)">
                      删除
                    </NButton>
                  </NSpace>
                  <NSpace vertical :size="8" style="margin-top: 12px">
                    <NInput
                      v-model:value="img.name"
                      size="small"
                      placeholder="图片名称"
                    />
                    <NInput
                      v-model:value="img.description"
                      size="small"
                      placeholder="图片描述"
                    />
                  </NSpace>
                </NCard>
              </div>

              <div v-if="formData.images.length === 0" class="empty-tip">
                暂无图片，请点击添加
              </div>
            </NSpace>
          </NCard>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.image-item {
  margin-bottom: 8px;
}

.empty-tip {
  color: #999;
  text-align: center;
  padding: 20px;
}
</style>
