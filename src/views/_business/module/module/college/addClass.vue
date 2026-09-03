<template>
  <div class="add-class-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <n-button @click="handleBack">
        <template #icon>
          <n-icon aria-hidden="true"><arrow-back-icon /></n-icon>
        </template>
        返回列表
      </n-button>
      <h2>{{ isEdit ? '编辑课程' : '新增课程' }}</h2>
    </div>

    <div class="form-content" v-loading="loading">
      <n-grid :cols="1" :y-gap="20">
        <!-- 基本信息 -->
        <n-gi>
          <n-card title="基本信息" class="form-card">
            <n-form ref="formRef" :model="formData" :rules="rules" label-placement="top">
              <n-grid :cols="2" :x-gap="24">
                <n-gi>
                  <n-form-item label="课程名称" path="courseName">
                    <n-input v-model:value="formData.courseName" placeholder="请输入课程名称" />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="课程分类" path="categoryId">
                    <n-select
                      v-model:value="formData.categoryId"
                      :options="categoryOptions"
                      placeholder="请选择分类"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="所属栏目" path="columnId">
                    <n-select
                      v-model:value="formData.columnId"
                      :options="columnOptions"
                      placeholder="请选择栏目"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="课程封面" path="coverImage">
                    <n-upload
                      :action="uploadUrl"
                      :headers="uploadHeaders"
                      :on-success="handleCoverSuccess"
                      :on-error="handleCoverError"
                      :max="1"
                      list-type="image-card"
                      accept="image/*"
                    >
                      <n-button size="small">上传封面</n-button>
                    </n-upload>
                  </n-form-item>
                </n-gi>
                <n-gi :span="2">
                  <n-form-item label="课程简介" path="courseDesc">
                    <n-input
                      v-model:value="formData.courseDesc"
                      type="textarea"
                      :rows="3"
                      placeholder="请输入课程简介"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
            </n-form>
          </n-card>
        </n-gi>

        <!-- 课程详情 -->
        <n-gi>
          <n-card title="课程详情" class="form-card">
            <n-form-item label="详情内容">
              <div class="rich-editor">
                <n-input
                  v-model:value="formData.courseContent"
                  type="textarea"
                  :rows="10"
                  placeholder="请输入课程详情（支持富文本 HTML）"
                />
              </div>
            </n-form-item>
          </n-card>
        </n-gi>

        <!-- 章节管理 -->
        <n-gi>
          <n-card title="章节管理" class="form-card">
            <template #header-extra>
              <n-button type="primary" size="small" @click="handleAddChapter">
                <template #icon>
                  <n-icon aria-hidden="true"><add-icon /></n-icon>
                </template>
                添加章节
              </n-button>
            </template>

            <n-empty v-if="formData.chapters.length === 0" description="暂无章节，请点击添加" />

            <div v-else class="chapter-list">
              <div
                v-for="(chapter, index) in formData.chapters"
                :key="index"
                class="chapter-item"
              >
                <div class="chapter-header">
                  <n-icon aria-hidden="true"><folder-icon /></n-icon>
                  <span class="chapter-no">第 {{ index + 1 }} 章</span>
                  <n-button
                    type="error"
                    size="tiny"
                    text
                    @click="handleRemoveChapter(index)"
                  >
                    <n-icon aria-hidden="true"><trash-icon /></n-icon>
                  </n-button>
                </div>
                <div class="chapter-body">
                  <n-grid :cols="3" :x-gap="16">
                    <n-gi>
                      <n-input
                        v-model="chapter.chapterName"
                        placeholder="章节名称"
                      />
                    </n-gi>
                    <n-gi>
                      <n-input
                        v-model="chapter.videoUrl"
                        placeholder="视频 URL"
                      />
                    </n-gi>
                    <n-gi>
                      <n-input-number
                        v-model="chapter.duration"
                        :min="0"
                        placeholder="时长(分钟)"
                      />
                    </n-gi>
                  </n-grid>
                </div>
              </div>
            </div>
          </n-card>
        </n-gi>

        <!-- 价格设置 -->
        <n-gi>
          <n-card title="价格设置" class="form-card">
            <n-grid :cols="2" :x-gap="24">
              <n-gi>
                <n-form-item label="是否免费">
                  <n-switch v-model:value="formData.isFree" />
                  <span class="switch-label">{{ formData.isFree ? '免费课程' : '付费课程' }}</span>
                </n-form-item>
              </n-gi>
              <n-gi v-if="!formData.isFree">
                <n-form-item label="课程价格" path="price">
                  <n-input-number
                    v-model:value="formData.price"
                    :min="0"
                    :precision="2"
                    placeholder="请输入价格"
                  >
                    <template #suffix>元</template>
                  </n-input-number>
                </n-form-item>
              </n-gi>
            </n-grid>
          </n-card>
        </n-gi>

        <!-- 操作按钮 -->
        <n-gi>
          <div class="form-actions">
            <n-button size="large" @click="handleBack">取消</n-button>
            <n-button
              type="primary"
              size="large"
              :loading="submitting"
              @click="handleSubmit"
            >
              {{ isEdit ? '保存修改' : '创建课程' }}
            </n-button>
          </div>
        </n-gi>
      </n-grid>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  NButton, NIcon, NCard, NForm, NFormItem, NInput, NInputNumber,
  NSelect, NSwitch, NUpload, NGrid, NGi, NEmpty, useMessage, useLoadingBar
} from 'naive-ui';
;
import {
  fetchCollegeCourseDetail,
  fetchCollegeCategoryList,
  fetchCollegeColumnList
} from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const loadingBar = useLoadingBar();

const formRef = ref();
const loading = ref(false);
const submitting = ref(false);

const isEdit = computed(() => !!route.query.id);
const courseId = computed(() => route.query.id as string | undefined);

const uploadUrl = '/api/oss/upload';
const uploadHeaders = {
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`
};

const formData = reactive({
  courseName: '',
  categoryId: null as number | null,
  columnId: null as number | null,
  coverImage: '',
  courseDesc: '',
  courseContent: '',
  isFree: true,
  price: 0,
  chapters: [] as { chapterName: string; videoUrl: string; duration: number }[]
});

const categoryOptions = ref<{ label: string; value: number }[]>([]);
const columnOptions = ref<{ label: string; value: number }[]>([]);

const rules = {
  courseName: { required: true, message: '请输入课程名称', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择课程分类', trigger: 'change' }
};

onMounted(async () => {
  await loadOptions();
  if (isEdit.value) {
    await loadCourseDetail();
  }
});

const loadOptions = async () => {
  try {
    const [categoryRes, columnRes] = await Promise.all([
      fetchCollegeCategoryList(),
      fetchCollegeColumnList()
    ]);
    if (categoryRes) {
      categoryOptions.value = (categoryRes as any[]).map((item: any) => ({
        label: item.name,
        value: Number(item.id)
      }));
    }
    if (columnRes) {
      columnOptions.value = (columnRes as any[]).map((item: any) => ({
        label: item.name,
        value: Number(item.id)
      }));
    }
  } catch {
    message.error('加载选项失败');
  }
};

const loadCourseDetail = async () => {
  if (!courseId.value) return;
  loading.value = true;
  try {
    loadingBar.start();
    const res = await fetchCollegeCourseDetail(courseId.value);
    loadingBar.finish();
    if (res) {
      const data = res as any;
      formData.courseName = data.courseName || '';
      formData.categoryId = data.categoryId ? Number(data.categoryId) : null;
      formData.columnId = data.columnId ? Number(data.columnId) : null;
      formData.coverImage = data.coverImage || '';
      formData.courseDesc = data.courseDesc || '';
      formData.courseContent = data.courseContent || '';
      formData.isFree = data.isFree ?? true;
      formData.price = data.price || 0;
      formData.chapters = (data.chapters || []).map((ch: any) => ({
        chapterName: ch.chapterName,
        videoUrl: ch.videoUrl || '',
        duration: ch.duration || 0
      }));
    }
  } catch {
    loadingBar.error();
    message.error('加载课程详情失败');
  } finally {
    loading.value = false;
  }
};

const handleAddChapter = () => {
  formData.chapters.push({
    chapterName: '',
    videoUrl: '',
    duration: 0
  });
};

const handleRemoveChapter = (index: number) => {
  formData.chapters.splice(index, 1);
};

const handleCoverSuccess = (options: any) => {
  const { file } = options;
  formData.coverImage = (file.response as any)?.data?.url || '';
  message.success('封面上传成功');
};

const handleCoverError = () => {
  message.error('封面上传失败');
};

const handleSubmit = async () => {
  if (!formData.courseName) {
    message.warning('请输入课程名称');
    return;
  }
  if (!formData.categoryId) {
    message.warning('请选择课程分类');
    return;
  }

  submitting.value = true;
  try {
    loadingBar.start();
    const data = {
      courseName: formData.courseName,
      categoryId: formData.categoryId,
      columnId: formData.columnId,
      coverImage: formData.coverImage,
      courseDesc: formData.courseDesc,
      courseContent: formData.courseContent,
      isFree: formData.isFree,
      price: formData.isFree ? 0 : formData.price,
      chapters: formData.chapters
    };

    if (isEdit.value) {
      await fetch(`/api/college/course/update/${courseId.value}`, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('课程修改成功');
    } else {
      await fetch('/api/college/course/create', {
        method: 'post',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('课程创建成功');
    }
    loadingBar.finish();
    handleBack();
  } catch {
    loadingBar.error();
    message.error(isEdit.value ? '修改失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
};

const handleBack = () => {
  router.push('/module/college');
};
</script>

<style scoped>
.add-class-container {
  padding: 20px;
  max-width: 1000px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
  color: #333;
}

.form-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.switch-label {
  margin-left: 12px;
  color: #666;
}

.rich-editor {
  width: 100%;
}

.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chapter-item {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 16px;
}

.chapter-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: #667eea;
}

.chapter-no {
  font-weight: 500;
  flex: 1;
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  padding: 20px 0;
}
</style>
