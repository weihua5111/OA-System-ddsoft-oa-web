<template>
  <div class="add-encyclopedia-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <n-button @click="handleBack">
        <template #icon>
          <n-icon aria-hidden="true"><arrow-back-icon /></n-icon>
        </template>
        返回列表
      </n-button>
      <h2>{{ isEdit ? '编辑词条' : '创建词条' }}</h2>
    </div>

    <div class="form-content" v-loading="loading">
      <n-grid :cols="1" :y-gap="20">
        <!-- 基本信息 -->
        <n-gi>
          <n-card title="词条基本信息" class="form-card">
            <n-form ref="formRef" :model="formData" :rules="rules" label-placement="top">
              <n-grid :cols="2" :x-gap="24">
                <n-gi>
                  <n-form-item label="词条标题" path="entryTitle">
                    <n-input v-model:value="formData.entryTitle" placeholder="请输入词条标题" />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="词条分类" path="categoryId">
                    <n-select
                      v-model:value="formData.categoryId"
                      :options="categoryOptions"
                      placeholder="请选择分类"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
            </n-form>
          </n-card>
        </n-gi>

        <!-- 词条内容 -->
        <n-gi>
          <n-card title="词条内容" class="form-card">
            <n-form-item label="正文内容">
              <div class="rich-editor">
                <n-input
                  v-model:value="formData.entryContent"
                  type="textarea"
                  :rows="12"
                  placeholder="请输入词条正文内容（支持富文本 HTML）"
                />
              </div>
            </n-form-item>
          </n-card>
        </n-gi>

        <!-- 参考资料 -->
        <n-gi>
          <n-card title="参考资料" class="form-card">
            <template #header-extra>
              <n-button type="primary" size="small" @click="handleAddReference">
                <template #icon>
                  <n-icon aria-hidden="true"><add-icon /></n-icon>
                </template>
                添加来源
              </n-button>
            </template>

            <n-empty v-if="formData.references.length === 0" description="暂无参考资料" />

            <div v-else class="reference-list">
              <div
                v-for="(ref, index) in formData.references"
                :key="index"
                class="reference-item"
              >
                <n-grid :cols="12" :x-gap="12">
                  <n-gi :span="5">
                    <n-input v-model="ref.title" placeholder="来源标题" />
                  </n-gi>
                  <n-gi :span="6">
                    <n-input v-model="ref.url" placeholder="来源链接" />
                  </n-gi>
                  <n-gi :span="1">
                    <n-button
                      type="error"
                      size="small"
                      text
                      @click="handleRemoveReference(index)"
                    >
                      <n-icon aria-hidden="true"><trash-icon /></n-icon>
                    </n-button>
                  </n-gi>
                </n-grid>
              </div>
            </div>
          </n-card>
        </n-gi>

        <!-- 版本说明 -->
        <n-gi>
          <n-card title="版本说明" class="form-card">
            <n-form-item label="本次修改说明">
              <n-input
                v-model:value="formData.changeContent"
                type="textarea"
                :rows="3"
                :placeholder="isEdit ? '请输入本次修改内容说明' : '首次创建，无需填写'"
                :disabled="!isEdit"
              />
            </n-form-item>
            <div v-if="isEdit" class="version-info">
              <n-tag type="info">当前版本: v{{ currentVersion }}</n-tag>
              <span class="version-tip">每次修改将自动递增版本号</span>
            </div>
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
              {{ isEdit ? '保存修改' : '提交词条' }}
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
  NButton, NIcon, NCard, NForm, NFormItem, NInput, NSelect,
  NGrid, NGi, NEmpty, NTag, useMessage, useLoadingBar
} from 'naive-ui';
;
import {
  fetchWikiEntryDetail,
  fetchWikiCategoryList
} from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const loadingBar = useLoadingBar();

const formRef = ref();
const loading = ref(false);
const submitting = ref(false);

const isEdit = computed(() => !!route.query.id);
const entryId = computed(() => route.query.id as string | undefined);
const currentVersion = ref(1);

interface Reference {
  title: string;
  url: string;
}

const formData = reactive({
  entryTitle: '',
  categoryId: null as number | null,
  entryContent: '',
  changeContent: '',
  references: [] as Reference[]
});

const categoryOptions = ref<{ label: string; value: number }[]>([]);

const rules = {
  entryTitle: { required: true, message: '请输入词条标题', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择词条分类', trigger: 'change' }
};

onMounted(async () => {
  await loadOptions();
  if (isEdit.value) {
    await loadEntryDetail();
  }
});

const loadOptions = async () => {
  try {
    const res = await fetchWikiCategoryList();
    if (res) {
      categoryOptions.value = (res as any[]).map((item: any) => ({
        label: item.categoryName,
        value: Number(item.id)
      }));
    }
  } catch {
    message.error('加载分类失败');
  }
};

const loadEntryDetail = async () => {
  if (!entryId.value) return;
  loading.value = true;
  try {
    loadingBar.start();
    const res = await fetchWikiEntryDetail(entryId.value);
    loadingBar.finish();
    if (res) {
      const data = res as any;
      formData.entryTitle = data.entryTitle || '';
      formData.categoryId = data.categoryId ? Number(data.categoryId) : null;
      formData.entryContent = data.entryContent || '';
      currentVersion.value = data.version || 1;
    }
  } catch {
    loadingBar.error();
    message.error('加载词条详情失败');
  } finally {
    loading.value = false;
  }
};

const handleAddReference = () => {
  formData.references.push({
    title: '',
    url: ''
  });
};

const handleRemoveReference = (index: number) => {
  formData.references.splice(index, 1);
};

const handleSubmit = async () => {
  if (!formData.entryTitle) {
    message.warning('请输入词条标题');
    return;
  }
  if (!formData.categoryId) {
    message.warning('请选择词条分类');
    return;
  }

  submitting.value = true;
  try {
    loadingBar.start();
    const data = {
      entryTitle: formData.entryTitle,
      categoryId: formData.categoryId,
      entryContent: formData.entryContent,
      changeContent: formData.changeContent,
      references: formData.references
    };

    if (isEdit.value) {
      await fetch(`/api/wiki/entry/update/${entryId.value}`, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('词条修改成功');
    } else {
      await fetch('/api/wiki/entry/create', {
        method: 'post',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('词条创建成功');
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
  router.push('/module/encyclopedia');
};
</script>

<style scoped>
.add-encyclopedia-container {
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

.rich-editor {
  width: 100%;
}

.reference-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reference-item {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 12px;
}

.version-info {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.version-tip {
  font-size: 12px;
  color: #999;
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  padding: 20px 0;
}
</style>
