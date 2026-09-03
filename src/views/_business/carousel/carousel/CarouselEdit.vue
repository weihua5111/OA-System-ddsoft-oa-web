<script setup lang="ts">
/**
 * 轮播图编辑页面
 * FlowEngine 工具与配置模块
 * 功能：创建/编辑轮播图，包含图片上传、链接配置、时间配置等
 */
import { defineOptions } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ref, reactive, onMounted, computed } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NImage,
  NImageGroup,
  NUpload,
  NGrid,
  NGi,
  NDatePicker,
  NTimePicker,
  NIcon,
  NPopconfirm,
  useMessage,
  useDialog,
  type UploadFileInfo,
  type FormItemRule
} from 'naive-ui';
import {
  fetchCarouselById,
  saveCarousel
} from '@/service/api/carousel';
import { fetchUploadFile } from '@/service/api/system/oss';
import type { HomeCarousel, CarouselSaveParams } from '@/types/api/carousel';
import { TARGET_OPTIONS, STATUS_OPTIONS } from '@/types/api/carousel';

defineOptions({ name: 'CarouselEdit' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const loading = ref(false);
const submitting = ref(false);
const uploading = ref(false);
const isEdit = computed(() => !!route.query.id);
const carouselId = computed(() => route.query.id as string);

// 表单数据
const formData = reactive<CarouselSaveParams>({
  id: undefined,
  title: '',
  imageUrl: '',
  linkUrl: '',
  target: '_self',
  sortOrder: 0,
  status: 1,
  remark: ''
});

// 有效期配置
const validRange = ref<[number, number] | null>(null);

// 表单规则
const formRules: Record<string, FormItemRule[]> = {
  title: [
    { required: true, message: '请输入轮播图标题', trigger: 'blur' },
    { max: 50, message: '标题不能超过50个字符', trigger: 'blur' }
  ],
  imageUrl: [
    { required: true, message: '请上传封面图片', trigger: 'blur' }
  ]
};

// ==================== 方法 ====================

/** 加载轮播图详情 */
async function loadDetail() {
  if (!carouselId.value) return;

  loading.value = true;
  try {
    const data = await fetchCarouselById(Number(carouselId.value));

    Object.assign(formData, {
      id: data.id,
      title: data.title || '',
      imageUrl: data.imageUrl || '',
      linkUrl: data.linkUrl || '',
      target: data.target || '_self',
      sortOrder: data.sortOrder ?? 0,
      status: data.status ?? 1,
      remark: data.remark || ''
    });

    // 处理有效期
    if (data.startTime || data.endTime) {
      const start = data.startTime ? new Date(data.startTime).getTime() : Date.now();
      const end = data.endTime ? new Date(data.endTime).getTime() : Date.now() + 30 * 24 * 60 * 60 * 1000;
      validRange.value = [start, end];
    }
  } catch (error) {
    console.error('加载轮播图详情失败:', error);
    message.error('加载轮播图详情失败');
  } finally {
    loading.value = false;
  }
}

/** 处理图片上传 */
async function handleUpload(options: { file: UploadFileInfo }) {
  const { file } = options;
  if (!file.file) return;

  uploading.value = true;
  try {
    const res = await fetchUploadFile(file.file as File);
    if (res.data?.url) {
      formData.imageUrl = res.data.url;
      message.success('上传成功');
    } else if (res.url) {
      formData.imageUrl = res.url;
      message.success('上传成功');
    } else {
      throw new Error('上传返回格式错误');
    }
  } catch (error) {
    console.error('上传失败:', error);
    message.error('上传失败，请重试');
  } finally {
    uploading.value = false;
  }
}

/** 移除图片 */
function handleRemoveImage() {
  formData.imageUrl = '';
}

/** 提交保存 */
async function handleSubmit() {
  // 基础验证
  if (!formData.title?.trim()) {
    message.warning('请输入轮播图标题');
    return;
  }
  if (!formData.imageUrl) {
    message.warning('请上传封面图片');
    return;
  }

  submitting.value = true;
  try {
    // 处理有效期
    const submitData: CarouselSaveParams & { startTime?: string; endTime?: string } = {
      ...formData
    };

    if (validRange.value) {
      const [start, end] = validRange.value;
      submitData.startTime = new Date(start).toISOString();
      submitData.endTime = new Date(end).toISOString();
    }

    await saveCarousel(submitData);
    message.success(isEdit.value ? '更新成功' : '创建成功');
    router.push('/carousel/list');
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败，请重试');
  } finally {
    submitting.value = false;
  }
}

/** 返回列表 */
function goBack() {
  router.push('/carousel/list');
}

/** 保存并继续添加 */
async function handleSaveAndContinue() {
  if (!formData.title?.trim()) {
    message.warning('请输入轮播图标题');
    return;
  }
  if (!formData.imageUrl) {
    message.warning('请上传封面图片');
    return;
  }

  submitting.value = true;
  try {
    await saveCarousel(formData);
    message.success('保存成功');

    // 重置表单
    Object.assign(formData, {
      id: undefined,
      title: '',
      imageUrl: '',
      linkUrl: '',
      target: '_self',
      sortOrder: (formData.sortOrder || 0) + 1,
      status: 1,
      remark: ''
    });
    validRange.value = null;

    message.info('已保存，可继续添加');
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败，请重试');
  } finally {
    submitting.value = false;
  }
}

// 跳转方式选项
const targetOptions = [
  { label: '当前窗口', value: '_self' },
  { label: '新窗口', value: '_blank' }
];

// 状态选项
const statusOptions = [
  { label: '启用', value: 1 },
  { label: '禁用', value: 0 }
];

onMounted(() => {
  if (isEdit.value) {
    loadDetail();
  }
});
</script>

<template>
  <div class="carousel-edit-container">
    <NCard :bordered="false" class="edit-card">
      <template #header>
        <div class="card-header">
          <NSpace align="center">
            <NButton @click="goBack" quaternary :aria-label="$t('common.ariaLabel.back')">
              <template #icon>
                <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
              </template>
              返回
            </NButton>
            <div class="header-divider" />
            <span class="header-title">{{ isEdit ? '编辑轮播图' : '新增轮播图' }}</span>
          </NSpace>
        </div>
      </template>

      <NGrid :cols="2" :x-gap="32" class="form-grid">
        <!-- 左侧：表单 -->
        <NGi>
          <NForm
            :model="formData"
            :rules="formRules"
            label-placement="top"
            require-mark-placement="right-hanging"
          >
            <!-- 基础信息 -->
            <NCard title="基础信息" :bordered="true" class="form-section">
              <NFormItem label="轮播图标题" path="title" required>
                <NInput
                  v-model:value="formData.title"
                  placeholder="请输入轮播图标题"
                  maxlength="50"
                  show-count
                  clearable
                />
              </NFormItem>

              <NGrid :cols="2" :x-gap="16">
                <NGi>
                  <NFormItem label="排序值" path="sortOrder">
                    <NInputNumber
                      v-model:value="formData.sortOrder"
                      :min="0"
                      :max="9999"
                      placeholder="数字越小越靠前"
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="状态" path="status">
                    <NSwitch
                      v-model:value="formData.status"
                      :checked-value="1"
                      :unchecked-value="0"
                    >
                      <template #checked>启用</template>
                      <template #unchecked>禁用</template>
                    </NSwitch>
                  </NFormItem>
                </NGi>
              </NGrid>

              <NFormItem label="备注" path="remark">
                <NInput
                  v-model:value="formData.remark"
                  type="textarea"
                  placeholder="请输入备注信息"
                  :rows="3"
                  maxlength="200"
                  show-count
                />
              </NFormItem>
            </NCard>

            <!-- 链接配置 -->
            <NCard title="链接配置" :bordered="true" class="form-section">
              <NFormItem label="跳转链接" path="linkUrl">
                <NInput
                  v-model:value="formData.linkUrl"
                  placeholder="请输入跳转链接（可输入内部路由或外部URL）"
                  clearable
                >
                  <template #prefix>
                    <NIcon aria-hidden="true">
                      <i class="i-ant-design-link-outlined" />
                    </NIcon>
                  </template>
                </NInput>
              </NFormItem>

              <NFormItem label="跳转方式" path="target">
                <NSelect
                  v-model:value="formData.target"
                  :options="targetOptions"
                  placeholder="请选择跳转方式"
                />
              </NFormItem>

              <div class="link-tips">
                <NIcon color="#86909c" size="14" aria-hidden="true">
                  <i class="i-ant-design-info-circle-outlined" />
                </NIcon>
                <span>内部路由示例：/workflow/start，外部URL示例：https://www.example.com</span>
              </div>
            </NCard>

            <!-- 时间配置 -->
            <NCard title="时间配置" :bordered="true" class="form-section">
              <NFormItem label="有效期">
                <NDatePicker
                  v-model:value="validRange"
                  type="datetimerange"
                  clearable
                  style="width: 100%"
                  :is-date-disabled="(ts: number) => ts < Date.now() - 86400000"
                />
              </NFormItem>

              <div class="time-tips">
                <NIcon color="#86909c" size="14" aria-hidden="true">
                  <i class="i-ant-design-info-circle-outlined" />
                </NIcon>
                <span>设置轮播图的显示时间段，超出时间将自动隐藏</span>
              </div>
            </NCard>
          </NForm>
        </NGi>

        <!-- 右侧：图片上传 -->
        <NGi>
          <NCard title="封面图片" :bordered="true" class="upload-section">
            <template #header-extra>
              <NTag type="info" size="small">建议尺寸 1920x600</NTag>
            </template>

            <div v-if="formData.imageUrl" class="cover-preview">
              <NImage
                :src="formData.imageUrl"
                width="100%"
                object-fit="cover"
                style="border-radius: 8px"
              />
              <div class="preview-actions">
                <NSpace>
                  <NButton size="small" @click="handleRemoveImage">
                    <template #icon>
                      <i class="i-ant-design-delete-outlined" />
                    </template>
                    移除
                  </NButton>
                  <NUpload
                    :max="1"
                    accept="image/*"
                    :custom-request="handleUpload"
                    :show-file-list="false"
                  >
                    <NButton size="small" type="primary" :loading="uploading">
                      <template #icon>
                        <i class="i-ant-design-cloud-upload-outlined" />
                      </template>
                      更换图片
                    </NButton>
                  </NUpload>
                </NSpace>
              </div>
            </div>

            <NUpload
              v-else
              accept="image/*"
              :max="1"
              :custom-request="handleUpload"
              :show-file-list="false"
              class="upload-area"
            >
              <div class="upload-placeholder">
                <NIcon size="64" color="#c0c0c0" aria-hidden="true">
                  <i class="i-ant-design-cloud-upload-outlined" />
                </NIcon>
                <p class="upload-text">点击或拖拽上传图片</p>
                <p class="upload-hint">支持 JPG、PNG、WebP 格式</p>
              </div>
            </NUpload>

            <!-- 图片要求说明 -->
            <div class="upload-tips">
              <div class="tip-item">
                <NIcon color="#86909c" size="14" aria-hidden="true">
                  <i class="i-ant-design-check-circle-outlined" />
                </NIcon>
                <span>建议图片尺寸 1920 x 600 像素</span>
              </div>
              <div class="tip-item">
                <NIcon color="#86909c" size="14" aria-hidden="true">
                  <i class="i-ant-design-check-circle-outlined" />
                </NIcon>
                <span>支持 JPG、PNG、WebP 格式</span>
              </div>
              <div class="tip-item">
                <NIcon color="#86909c" size="14" aria-hidden="true">
                  <i class="i-ant-design-check-circle-outlined" />
                </NIcon>
                <span>单张图片不超过 5MB</span>
              </div>
            </div>
          </NCard>

          <!-- 快捷链接 -->
          <NCard title="快捷链接" :bordered="true" class="quick-links">
            <template #header-extra>
              <NTag type="success" size="small">快速插入</NTag>
            </template>
            <NSpace vertical>
              <NButton
                size="small"
                quaternary
                block
                @click="formData.linkUrl = '/home'"
              >
                <template #icon>
                  <i class="i-ant-design-home-outlined" />
                </template>
                首页
              </NButton>
              <NButton
                size="small"
                quaternary
                block
                @click="formData.linkUrl = '/workflow/start'"
              >
                <template #icon>
                  <i class="i-ant-design-play-circle-outlined" />
                </template>
                工作流发起
              </NButton>
              <NButton
                size="small"
                quaternary
                block
                @click="formData.linkUrl = '/service/index'"
              >
                <template #icon>
                  <i class="i-ant-design-appstore-outlined" />
                </template>
                应用中心
              </NButton>
            </NSpace>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 操作按钮 -->
      <div class="form-actions">
        <NSpace justify="end">
          <NButton @click="goBack">取消</NButton>
          <NButton @click="handleSaveAndContinue" :loading="submitting">
            保存并继续添加
          </NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">
            {{ isEdit ? '保存修改' : '创建' }}
          </NButton>
        </NSpace>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.carousel-edit-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.edit-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-divider {
  width: 1px;
  height: 20px;
  background: var(--hover-bg-color);
  margin: 0 8px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a2e;
}

.form-grid {
  padding: 16px 0;
}

.form-section {
  margin-bottom: 16px;
  border-radius: 8px;
}

.link-tips,
.time-tips {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #86909c;
  margin-top: -8px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.upload-section {
  border-radius: 8px;
  margin-bottom: 16px;
}

.upload-area {
  width: 100%;
}

.upload-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 40px;
  border: 2px dashed #d9d9d9;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  background: var(--hover-bg-color);
}

.upload-placeholder:hover {
  border-color: #667eea;
  background: var(--surface-bg-color);
}

.upload-text {
  margin: 16px 0 4px 0;
  color: #333;
  font-size: 16px;
}

.upload-hint {
  margin: 0;
  color: #999;
  font-size: 12px;
}

.cover-preview {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
}

.preview-actions {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.6);
  padding: 8px 12px;
  border-radius: 8px;
}

.upload-tips {
  margin-top: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.tip-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #666;
  margin-bottom: 6px;
}

.tip-item:last-child {
  margin-bottom: 0;
}

.quick-links {
  border-radius: 8px;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
