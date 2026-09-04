<template>
  <div class="forum-publish-container">
    <n-card class="publish-card">
      <template #header>
        <div class="card-header">
          <n-icon size="24" color="#667eea" aria-hidden="true"><component :is="CreateIcon" /></n-icon>
          <span>发布帖子</span>
        </div>
      </template>

      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <!-- 帖子标题 -->
        <n-form-item label="帖子标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入帖子标题，简洁明了更能吸引关注"
            maxlength="200"
            show-count
            clearable
            :style="{ borderRadius: '12px' }"
          />
        </n-form-item>

        <!-- 分类选择 -->
        <n-form-item label="选择分类" path="category">
          <n-select
            v-model:value="formData.category"
            :options="categoryOptions"
            placeholder="请选择帖子分类"
            :style="{ borderRadius: '12px' }"
          />
        </n-form-item>

        <!-- 标签 -->
        <n-form-item label="添加标签" path="tags">
          <n-dynamic-tags v-model:value="formData.tags" :style="{ borderRadius: '12px' }" />
        </n-form-item>

        <!-- 正文内容 -->
        <n-form-item label="帖子正文" path="content">
          <n-input
            v-model:value="formData.content"
            type="textarea"
            placeholder="请输入正文内容，至少50个字符。支持 Markdown 语法。"
            :autosize="{ minRows: 10, maxRows: 20 }"
            clearable
            :style="{ borderRadius: '12px' }"
          />
        </n-form-item>

        <!-- 附件上传 -->
        <n-form-item label="上传附件">
          <n-upload
            action="#"
            :multiple="true"
            :max="5"
            :file-list="fileList"
            @update:file-list="handleFileChange"
            @change="handleUploadChange"
          >
            <n-button quaternary>
              <template #icon>
                <n-icon aria-hidden="true"><component :is="CloudUploadIcon" /></n-icon>
              </template>
              上传附件
            </n-button>
          </n-upload>
          <div class="upload-tip">支持 rar、zip、pdf、doc 等格式，单个文件不超过 20MB</div>
        </n-form-item>

        <!-- 操作按钮 -->
        <div class="form-actions">
          <n-space justify="space-between" align="center">
            <n-button tertiary @click="saveDraft" :loading="draftLoading">
              <template #icon>
                <n-icon aria-hidden="true"><component :is="SaveIcon" /></n-icon>
              </template>
              保存草稿
            </n-button>
            <n-space>
              <n-button @click="cancelPublish">取消</n-button>
              <n-button type="primary" @click="handleSubmit" :loading="submitLoading" :disabled="!isFormValid">
                <template #icon>
                  <n-icon aria-hidden="true"><component :is="SendIcon" /></n-icon>
                </template>
                发布帖子
              </n-button>
            </n-space>
          </n-space>
        </div>
      </n-form>
    </n-card>

    <!-- 发布须知 -->
    <n-card class="tips-card">
      <template #header>
        <div class="tips-header">
          <n-icon color="#667eea" aria-hidden="true"><component :is="InformationCircleIcon" /></n-icon>
          <span>发帖须知</span>
        </div>
      </template>
      <ul class="tips-list">
        <li>请确保发帖内容真实、有价值，禁止发布广告、垃圾信息</li>
        <li>标题应简洁明了，准确描述帖子内容</li>
        <li>选择正确的分类，便于他人浏览和搜索</li>
        <li>合理使用标签，提高帖子曝光度</li>
        <li>尊重他人，文明发言，禁止人身攻击</li>
      </ul>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { NIcon } from 'naive-ui';
import type { FormInst, UploadFileInfo } from 'naive-ui';




const router = useRouter()
const formRef = ref<FormInst | null>(null)
const submitLoading = ref(false)
const draftLoading = ref(false)
const fileList = ref<UploadFileInfo[]>([])

const formData = reactive({
  title: '',
  category: null as string | null,
  tags: [] as string[],
  content: ''
})

const categoryOptions = [
  { label: '技术交流', value: 'tech', description: '分享技术心得，讨论技术问题' },
  { label: '经验分享', value: 'experience', description: '记录成长历程，沉淀项目经验' },
  { label: '问题求助', value: 'help', description: '遇到问题？来这里寻求帮助' },
  { label: '资源下载', value: 'resource', description: '分享优质资源，互帮互助' }
]

const rules = {
  title: {
    required: true,
    message: '请输入帖子标题',
    trigger: ['blur', 'input']
  },
  category: {
    required: true,
    type: 'number',
    message: '请选择帖子分类',
    trigger: ['blur', 'change']
  },
  content: {
    required: true,
    message: '请输入正文内容，至少50个字符',
    trigger: ['blur', 'input']
  }
}

const isFormValid = computed(() => {
  return (
    formData.title.trim().length > 0 &&
    formData.category !== null &&
    formData.content.trim().length >= 50
  )
})

const handleFileChange = (fileList: UploadFileInfo[]) => {
  console.log('File list updated:', fileList)
}

const handleUploadChange = (options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) => {
  console.log('Upload changed:', options)
}

const handleSubmit = async () => {
  try {
    await formRef.value?.validate()
    
    submitLoading.value = true
    
    // 模拟提交
    await new Promise(resolve => setTimeout(resolve, 1500))
    
    window.$message?.success('帖子发布成功！')
    router.push('/market/module/forum')
  } catch (errors: any) {
    console.error('Validation failed:', errors)
    window.$message?.error('请完善帖子信息')
  } finally {
    submitLoading.value = false
  }
}

const saveDraft = async () => {
  draftLoading.value = true
  
  try {
    // 模拟保存草稿
    await new Promise(resolve => setTimeout(resolve, 1000))
    window.$message?.success('草稿保存成功')
  } finally {
    draftLoading.value = false
  }
}

const cancelPublish = () => {
  if (formData.title || formData.content) {
    window.$dialog?.warning({
      title: '确认取消',
      content: '编辑内容尚未保存，确定要离开吗？',
      positiveText: '确定离开',
      negativeText: '继续编辑',
      onPositiveClick: () => {
        router.back()
      }
    })
  } else {
    router.back()
  }
}
</script>

<style scoped>
.forum-publish-container {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.publish-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
}

:deep(.n-input) {
  border-radius: 12px;
}

:deep(.n-select) {
  border-radius: 12px;
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}

.form-actions {
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid #f0f0f0;
}

:deep(.n-button) {
  border-radius: 8px;
}

.tips-card {
  border-radius: 12px;
}

.tips-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  color: #666;
  font-size: 14px;
  line-height: 2;
}

.tips-list li {
  margin-bottom: 4px;
}
</style>
