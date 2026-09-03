<template>
  <div class="wiki-add-container">
    <!-- 面包屑导航 -->
    <div class="breadcrumb-section">
      <n-breadcrumb>
        <n-breadcrumb-item>
          <router-link to="/wiki">百科</router-link>
        </n-breadcrumb-item>
        <n-breadcrumb-item>{{ isEdit ? '编辑词条' : '创建词条' }}</n-breadcrumb-item>
      </n-breadcrumb>
    </div>

    <!-- 主内容 -->
    <n-grid :cols="3" :x-gap="24" class="main-content">
      <!-- 左侧表单 -->
      <n-gi :span="2">
        <n-card class="form-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <n-icon size="24" color="#667eea" aria-hidden="true"><NIcon aria-hidden="true"><DocumentTextOutline /></NIcon></n-icon>
              <span>{{ isEdit ? '编辑词条' : '创建新词条' }}</span>
            </div>
          </template>

          <n-form
            ref="formRef"
            :model="formData"
            :rules="rules"
            label-placement="top"
            require-mark-placement="right-hanging"
          >
            <!-- 基本信息 -->
            <n-divider title-text="基本信息" />

            <n-grid :cols="2" :x-gap="24">
              <n-gi>
                <n-form-item label="词条标题" path="entryTitle">
                  <n-input
                    v-model:value="formData.entryTitle"
                    placeholder="请输入词条标题"
                    maxlength="100"
                    show-count
                  />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="词条分类" path="categoryId">
                  <n-select
                    v-model:value="formData.categoryId"
                    :options="categoryOptions"
                    placeholder="请选择分类"
                    filterable
                  />
                </n-form-item>
              </n-gi>
            </n-grid>

            <!-- 标签 -->
            <n-form-item label="标签" path="tags">
              <div class="tags-input">
                <n-tag
                  v-for="tag in formData.tags"
                  :key="tag"
                  closable
                  @close="handleRemoveTag(tag)"
                >
                  {{ tag }}
                </n-tag>
                <n-input
                  v-model:value="tagInput"
                  placeholder="输入标签后按回车添加"
                  style="width: 180px"
                  @keyup.enter="handleAddTag"
                />
              </div>
            </n-form-item>

            <!-- 词条内容 -->
            <n-divider title-text="词条内容" />

            <n-form-item label="正文内容" path="entryContent">
              <n-input
                v-model:value="formData.entryContent"
                type="textarea"
                placeholder="请输入词条正文内容..."
                :rows="20"
                maxlength="50000"
                show-count
                class="content-textarea"
              />
            </n-form-item>

            <!-- 参考资料 -->
            <n-divider title-text="参考资料" />

            <div class="references-section">
              <div class="references-header">
                <span>参考资料</span>
                <n-button text type="primary" size="small" @click="handleAddReference">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><AddOutline /></NIcon></n-icon>
                  </template>
                  添加引用
                </n-button>
              </div>

              <div v-if="formData.references.length === 0" class="empty-references">
                <n-empty description="暂无参考资料" size="small" />
              </div>

              <div v-else class="references-list">
                <div
                  v-for="(ref, index) in formData.references"
                  :key="index"
                  class="reference-item"
                >
                  <div class="reference-index">{{ index + 1 }}</div>
                  <n-input
                    v-model:value="ref.url"
                    placeholder="请输入参考链接"
                    class="reference-url"
                  />
                  <n-input
                    v-model:value="ref.description"
                    placeholder="请输入说明"
                    class="reference-desc"
                  />
                  <n-button text type="error" @click="handleRemoveReference(index)">
                    <template #icon>
                      <n-icon aria-hidden="true"><NIcon aria-hidden="true"><TrashOutline /></NIcon></n-icon>
                    </template>
                  </n-button>
                </div>
              </div>
            </div>

            <!-- 版本说明 -->
            <n-divider title-text="版本说明" v-if="isEdit" />

            <n-form-item v-if="isEdit" label="本次修改说明" path="changeContent">
              <n-input
                v-model:value="formData.changeContent"
                type="textarea"
                placeholder="请简要说明本次修改内容..."
                :rows="3"
                maxlength="500"
                show-count
              />
            </n-form-item>
          </n-form>

          <!-- 操作按钮 -->
          <div class="form-actions">
            <n-button size="large" @click="handleCancel">取消</n-button>
            <n-button type="primary" size="large" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '发布词条' }}
            </n-button>
          </div>
        </n-card>
      </n-gi>

      <!-- 右侧提示 -->
      <n-gi :span="1">
        <n-card class="tips-card" :bordered="false">
          <template #header>
            <div class="tips-header">
              <n-icon size="20" color="#667eea" aria-hidden="true"><Icon icon="ion:-bulb-outline" aria-hidden="true" /></n-icon>
              <span>编辑指南</span>
            </div>
          </template>

          <div class="tips-content">
            <div class="tips-item">
              <h4>标题规范</h4>
              <ul>
                <li>使用标准全称或通用简称</li>
                <li>避免使用不规范的缩写</li>
                <li>一个词条一个主题</li>
              </ul>
            </div>

            <div class="tips-item">
              <h4>内容规范</h4>
              <ul>
                <li>使用客观、中性的语言</li>
                <li>内容需有可靠来源支持</li>
                <li>避免原创研究或观点</li>
                <li>图文并茂更佳</li>
              </ul>
            </div>

            <div class="tips-item">
              <h4>格式建议</h4>
              <ul>
                <li>结构清晰，层次分明</li>
                <li>重要信息放在开头</li>
                <li>适当使用列表和表格</li>
              </ul>
            </div>
          </div>
        </n-card>

        <!-- 分类说明 -->
        <n-card class="category-info-card" :bordered="false">
          <template #header>
            <div class="tips-header">
              <n-icon size="20" color="#667eea" aria-hidden="true"><NIcon aria-hidden="true"><FolderOutline /></NIcon></n-icon>
              <span>分类说明</span>
            </div>
          </template>

          <div class="category-list">
            <div v-for="cat in categoryOptions" :key="cat.value" class="category-item">
              <n-tag size="small">{{ cat.label }}</n-tag>
            </div>
          </div>
        </n-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useMessage, useDialog } from 'naive-ui';
import {
  NInput, NButton, NIcon, NGrid, NGi, NCard, NForm, NFormItem,
  NSelect, NTag, NDivider, NBreadcrumb, NBreadcrumbItem, NEmpty
} from 'naive-ui';
import {
  TrashOutline,
  AddOutline,
  DocumentTextOutline,
  FolderOutline
} from '@vicons/ionicons5';;;
import { fetchWikiEntryCreate, fetchWikiEntryUpdate, fetchWikiEntryDetail, fetchWikiCategoryList } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

// 状态
const isEdit = computed(() => !!route.query.id);
const submitting = ref(false);
const formRef = ref();
const tagInput = ref('');

// 分类选项
const categoryOptions = ref<any[]>([
  { label: 'IT技术', value: 'tech' },
  { label: '企业管理', value: 'biz' },
  { label: '行业知识', value: 'industry' },
  { label: '生活百科', value: 'life' },
  { label: '其他', value: 'other' }
]);

// 表单数据
const formData = reactive({
  entryTitle: '',
  categoryId: null as string | null,
  tags: [] as string[],
  entryContent: '',
  references: [] as { url: string; description: string }[],
  changeContent: ''
});

// 表单验证规则
const rules = {
  entryTitle: {
    required: true,
    message: '请输入词条标题',
    trigger: 'blur'
  },
  categoryId: {
    required: true,
    type: 'number',
    message: '请选择分类',
    trigger: 'change'
  },
  entryContent: {
    required: true,
    message: '请输入正文内容',
    trigger: 'blur'
  }
};

// 初始化
onMounted(async () => {
  await loadCategories();
  if (isEdit.value) {
    await loadEntryDetail();
  }
});

// 加载分类
const loadCategories = async () => {
  try {
    const res = await fetchWikiCategoryList();
    if (res && res.length > 0) {
      categoryOptions.value = res.map((item: any) => ({
        label: item.categoryName,
        value: item.id
      }));
    }
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

// 加载词条详情
const loadEntryDetail = async () => {
  const id = route.query.id as string;
  if (!id) return;

  try {
    const res = await fetchWikiEntryDetail(id);
    if (res) {
      formData.entryTitle = res.entryTitle || '';
      formData.categoryId = res.categoryId || null;
      formData.entryContent = res.entryContent || '';
      formData.tags = res.tags || [];
      formData.changeContent = '';
    }
  } catch (error) {
    message.error('加载词条详情失败');
  }
};

// 添加标签
const handleAddTag = () => {
  const tag = tagInput.value.trim();
  if (!tag) return;
  if (formData.tags.includes(tag)) {
    message.warning('标签已存在');
    return;
  }
  if (formData.tags.length >= 10) {
    message.warning('最多添加10个标签');
    return;
  }
  formData.tags.push(tag);
  tagInput.value = '';
};

// 移除标签
const handleRemoveTag = (tag: string) => {
  const index = formData.tags.indexOf(tag);
  if (index > -1) {
    formData.tags.splice(index, 1);
  }
};

// 添加参考资料
const handleAddReference = () => {
  formData.references.push({ url: '', description: '' });
};

// 移除参考资料
const handleRemoveReference = (index: number) => {
  formData.references.splice(index, 1);
};

// 提交表单
const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const data = {
      entryTitle: formData.entryTitle,
      entryContent: formData.entryContent,
      categoryId: formData.categoryId as string | undefined
    };

    if (isEdit.value) {
      await fetchWikiEntryUpdate(route.query.id as string, {
        ...data,
        changeContent: formData.changeContent
      });
      message.success('修改成功');
    } else {
      await fetchWikiEntryCreate(data);
      message.success('发布成功');
    }
    router.push('/wiki');
  } catch (error) {
    message.error(isEdit.value ? '修改失败' : '发布失败');
  } finally {
    submitting.value = false;
  }
};

// 取消
const handleCancel = () => {
  dialog.warning({
    title: '确认取消',
    content: '确定要取消编辑吗？未保存的内容将会丢失。',
    positiveText: '确定',
    negativeText: '继续编辑',
    onPositiveClick: () => {
      router.push('/wiki');
    }
  });
};
</script>

<style scoped>
.wiki-add-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.breadcrumb-section {
  margin-bottom: 24px;
}

.main-content {
  align-items: start;
}

.form-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.tags-input {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: #f9fafb;
  border-radius: 8px;
  min-height: 42px;
}

.content-textarea {
  font-family: 'Monaco', 'Menlo', monospace;
  line-height: 1.8;
}

.references-section {
  background: #f9fafb;
  border-radius: 12px;
  padding: 16px;
}

.references-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.empty-references {
  padding: 24px;
  text-align: center;
}

.references-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reference-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.reference-index {
  width: 24px;
  height: 24px;
  background: #667eea;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.reference-url {
  flex: 2;
}

.reference-desc {
  flex: 1;
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid #f0f0f0;
}

.tips-card,
.category-info-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.tips-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.tips-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.tips-item h4 {
  margin: 0 0 8px;
  font-size: 14px;
  color: #333;
}

.tips-item ul {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  color: #666;
  line-height: 1.8;
}

.category-info-card {
  margin-top: 16px;
}

.category-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.category-item {
  margin-bottom: 4px;
}
</style>
