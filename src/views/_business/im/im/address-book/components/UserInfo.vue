<script setup lang="ts">
/**
 * FlowEngine 当前用户信息编辑页面
 * 从 旧tr addressBook/userInfo.vue 迁移
 * 支持当前用户修改个人资料、头像、签名、身份证等
 */
import { onMounted, reactive, ref } from 'vue';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NImagePreview,
  NInput,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { resolveImStaticUrl } from '../../utils/media-url';
import * as addressBookApi from '../api';

const message = useMessage();

/** 提交加载状态 */
const submitting = ref(false);

/** 表单数据 */
const formData = reactive({
  id: '',
  name: '',
  mobile: '',
  phone: '',
  email: '',
  cardId: '',
  address: '',
  photo: '',
  autographPhoto: '',
  frontcardImage: '',
  backcardImage: ''
});

/** 头像预览 */
const avatarPreviewUrl = ref('');

/** 签名预览 */
const autographPreviewUrl = ref('');

/** 身份证正面预览 */
const frontcardPreviewUrl = ref('');

/** 身份证反面预览 */
const backcardPreviewUrl = ref('');

/** 上传加载状态 */
const uploadLoading = ref(false);

/** 上传配置 */
const uploadHeaders = {};
const uploadAction = '/api/flow/FileUploadServer/uploadFile';
const uploadData = { direName: 'userAvatar' };

/** 身份证验证正则 */
const idCardRules =
  /^(([1-9][0-9]{5}(19|20)[0-9]{2}((0[1-9])|(1[0-2]))([0-2][1-9]|10|20|30|31)[0-9]{3}([0-9]|X|x))|([1-9][0-9]{5}[0-9]{2}((0[1-9])|(1[0-2]))([0-2][1-9]|10|20|30|31)[0-9]{3}))$/;

/** 加载用户信息 */
async function loadUserInfo() {
  try {
    const { data: res, error } = await addressBookApi.fetchCurrentUserInfo();
    if (error || !res) {
      message.error('获取用户信息失败');
      return;
    }
    {
      Object.assign(formData, {
        id: res.id,
        name: res.name,
        mobile: res.mobile || '',
        phone: res.phone || '',
        email: res.email || '',
        cardId: res.cardId || '',
        address: res.currentAddress || '',
        photo: res.photo || '',
        autographPhoto: res.autographPhoto || '',
        frontcardImage: res.frontcardImage || '',
        backcardImage: res.backcardImage || ''
      });
      avatarPreviewUrl.value = res.photo ? resolveImStaticUrl(res.photo) : '';
      autographPreviewUrl.value = res.autographPhoto ? resolveImStaticUrl(res.autographPhoto) : '';
      frontcardPreviewUrl.value = res.frontcardImage ? resolveImStaticUrl(res.frontcardImage) : '';
      backcardPreviewUrl.value = res.backcardImage ? resolveImStaticUrl(res.backcardImage) : '';
    }
  } catch (error) {
    console.error('获取用户信息失败:', error);
    message.error('获取用户信息失败');
  }
}

/** 提交表单 */
async function handleSubmit() {
  if (formData.mobile && formData.mobile.length !== 11) {
    message.error('手机号码格式不正确');
    return;
  }
  if (formData.cardId && formData.cardId.length > 0) {
    if (formData.cardId.length !== 18) {
      message.error('身份证号码格式不正确');
      return;
    }
    if (!idCardRules.test(formData.cardId)) {
      message.error('身份证号码格式不正确');
      return;
    }
  }

  submitting.value = true;

  try {
    const submitData = {
      id: formData.id,
      name: formData.name,
      mobile: formData.mobile,
      phone: formData.phone,
      email: formData.email,
      cardId: formData.cardId,
      currentAddress: formData.address,
      photo: formData.photo,
      autographPhoto: formData.autographPhoto,
      frontcardImage: formData.frontcardImage,
      backcardImage: formData.backcardImage
    };

    await addressBookApi.fetchUpdateUser(submitData as any);
    message.success('保存成功');
    loadUserInfo();
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/** 上传前验证 */
function beforeUpload(file: File) {
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard((file as any).file ?? file)) return false;
  const isPicture = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/bmp';
  if (!isPicture) {
    message.error('只能上传图片文件');
  }
  return isPicture;
}

/** 头像上传成功 */
function handleAvatarUpload({ file, event }: { file: UploadFileInfo; event?: ProgressEvent }) {
  uploadLoading.value = true;
  const response = (event?.target as XMLHttpRequest)?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.code === '0') {
        formData.photo = res.data.relativeUrl;
        avatarPreviewUrl.value = resolveImStaticUrl(res.data.relativeUrl);
        message.success('头像上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch {
      message.error('上传失败');
    }
  }
  uploadLoading.value = false;
  return false;
}

/** 签名上传成功 */
function handleAutographUpload({ file, event }: { file: UploadFileInfo; event?: ProgressEvent }) {
  uploadLoading.value = true;
  const response = (event?.target as XMLHttpRequest)?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.code === '0') {
        formData.autographPhoto = res.data.relativeUrl;
        autographPreviewUrl.value = resolveImStaticUrl(res.data.relativeUrl);
        message.success('签名上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch {
      message.error('上传失败');
    }
  }
  uploadLoading.value = false;
  return false;
}

/** 身份证正面上传成功 */
function handleFrontCardUpload({ file, event }: { file: UploadFileInfo; event?: ProgressEvent }) {
  uploadLoading.value = true;
  const response = (event?.target as XMLHttpRequest)?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.code === '0') {
        formData.frontcardImage = res.data.relativeUrl;
        frontcardPreviewUrl.value = resolveImStaticUrl(res.data.relativeUrl);
        message.success('身份证正面上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch {
      message.error('上传失败');
    }
  }
  uploadLoading.value = false;
  return false;
}

/** 身份证反面上传成功 */
function handleBackCardUpload({ file, event }: { file: UploadFileInfo; event?: ProgressEvent }) {
  uploadLoading.value = true;
  const response = (event?.target as XMLHttpRequest)?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.code === '0') {
        formData.backcardImage = res.data.relativeUrl;
        backcardPreviewUrl.value = resolveImStaticUrl(res.data.relativeUrl);
        message.success('身份证反面上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch {
      message.error('上传失败');
    }
  }
  uploadLoading.value = false;
  return false;
}

/** 删除头像 */
function handleDeleteAvatar() {
  formData.photo = '';
  avatarPreviewUrl.value = '';
}

/** 删除签名 */
function handleDeleteAutograph() {
  formData.autographPhoto = '';
  autographPreviewUrl.value = '';
}

/** 删除身份证正面 */
function handleDeleteFrontCard() {
  formData.frontcardImage = '';
  frontcardPreviewUrl.value = '';
}

/** 删除身份证反面 */
function handleDeleteBackCard() {
  formData.backcardImage = '';
  backcardPreviewUrl.value = '';
}

/** 预览图片 */
function previewImage(url: string) {
  NImagePreview.singleton().show([{ src: url }]);
}

onMounted(() => {
  loadUserInfo();
});
</script>

<template>
  <div class="user-info-container">
    <NCard title="个人资料" :bordered="false" size="small">
      <NForm :model="formData" label-placement="left" label-width="100" require-mark-placement="right-hanging">
        <NGrid :cols="3" :x-gap="24" :y-gap="16">
          <NGridItem>
            <NFormItem label="姓名">
              <NInput v-model:value="formData.name" placeholder="请输入姓名" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="手机号">
              <NInput v-model:value="formData.mobile" placeholder="请输入手机号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="电话">
              <NInput v-model:value="formData.phone" placeholder="请输入电话" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="邮箱">
              <NInput v-model:value="formData.email" placeholder="请输入邮箱" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="身份证号">
              <NInput v-model:value="formData.cardId" placeholder="请输入身份证号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="地址">
              <NInput v-model:value="formData.address" placeholder="请输入地址" />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NDivider>证件照片</NDivider>

        <NGrid :cols="3" :x-gap="24" :y-gap="16">
          <NGridItem>
            <NFormItem label="头像">
              <div class="upload-container">
                <NUpload
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  :before-upload="beforeUpload"
                  :on-success="handleAvatarUpload"
                  accept="image/*"
                >
                  <div v-if="avatarPreviewUrl" class="upload-preview">
                    <img :src="avatarPreviewUrl" alt="头像" @click="previewImage(avatarPreviewUrl)" />
                    <div class="upload-mask">
                      <NButton size="small" text @click.stop="handleDeleteAvatar">删除</NButton>
                    </div>
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传头像
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="签名照片">
              <div class="upload-container">
                <NUpload
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  :before-upload="beforeUpload"
                  :on-success="handleAutographUpload"
                  accept="image/*"
                >
                  <div v-if="autographPreviewUrl" class="upload-preview">
                    <img :src="autographPreviewUrl" alt="签名" @click="previewImage(autographPreviewUrl)" />
                    <div class="upload-mask">
                      <NButton size="small" text @click.stop="handleDeleteAutograph">删除</NButton>
                    </div>
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传签名
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NDivider>身份证照片</NDivider>

        <NGrid :cols="2" :x-gap="24" :y-gap="16">
          <NGridItem>
            <NFormItem label="身份证正面">
              <div class="upload-container">
                <NUpload
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  :before-upload="beforeUpload"
                  :on-success="handleFrontCardUpload"
                  accept="image/*"
                >
                  <div v-if="frontcardPreviewUrl" class="upload-preview large">
                    <img :src="frontcardPreviewUrl" alt="身份证正面" @click="previewImage(frontcardPreviewUrl)" />
                    <div class="upload-mask">
                      <NButton size="small" text @click.stop="handleDeleteFrontCard">删除</NButton>
                    </div>
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传身份证正面
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="身份证反面">
              <div class="upload-container">
                <NUpload
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  :before-upload="beforeUpload"
                  :on-success="handleBackCardUpload"
                  accept="image/*"
                >
                  <div v-if="backcardPreviewUrl" class="upload-preview large">
                    <img :src="backcardPreviewUrl" alt="身份证反面" @click="previewImage(backcardPreviewUrl)" />
                    <div class="upload-mask">
                      <NButton size="small" text @click.stop="handleDeleteBackCard">删除</NButton>
                    </div>
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传身份证反面
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>
        </NGrid>

        <div class="form-actions">
          <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
        </div>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.user-info-container {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 16px;
}

.upload-container {
  display: inline-block;
}

.upload-preview {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
}

.upload-preview.large {
  width: 160px;
  height: 100px;
}

.upload-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s;
}

.upload-preview:hover .upload-mask {
  opacity: 1;
}

.form-actions {
  margin-top: 24px;
  text-align: right;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}

:deep(.n-divider:not(.n-divider--vertical)) {
  margin: 24px 0;
}
</style>
