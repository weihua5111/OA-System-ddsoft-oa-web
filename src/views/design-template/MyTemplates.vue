<template>
  <div class="my-templates-container">
    <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
      <!-- 我创建的模板 -->
      <n-tab-pane name="created" tab="我创建的模板">
        <template #tab>
          <n-space align="center">
            <span>我创建的模板</span>
            <n-badge :value="myTemplates.length" :max="99" />
          </n-space>
        </template>

        <n-card :bordered="false">
          <template #header>
            <n-space justify="space-between">
              <n-text strong>我创建的模板</n-text>
              <n-button type="primary" size="small" @click="handleCreate">
                <template #icon>
                  <n-icon aria-hidden="true"><add /></n-icon>
                </template>
                创建模板
              </n-button>
            </n-space>
          </template>

          <n-spin :show="loading">
            <n-empty v-if="myTemplates.length === 0 && !loading" description="暂无创建的模板">
              <template #extra>
                <n-button size="small" type="primary" @click="handleCreate">
                  立即创建
                </n-button>
              </template>
            </n-empty>

            <n-grid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
              <n-gi v-for="template in myTemplates" :key="template.id">
                <template-card
                  :template="template"
                  @click="handleTemplateClick"
                  @collect="handleCollect"
                  @preview="handlePreview"
                  @use="handleUse"
                >
                  <template #extra>
                    <n-space>
                      <n-button size="tiny" @click="handleEdit(template)">编辑</n-button>
                      <n-button size="tiny" type="error" @click="handleDelete(template)">
                        删除
                      </n-button>
                    </n-space>
                  </template>
                </template-card>
              </n-gi>
            </n-grid>
          </n-spin>
        </n-card>
      </n-tab-pane>

      <!-- 我收藏的模板 -->
      <n-tab-pane name="collected" tab="我收藏的模板">
        <template #tab>
          <n-space align="center">
            <span>我收藏的模板</span>
            <n-badge :value="collectedTemplates.length" :max="99" />
          </n-space>
        </template>

        <n-card :bordered="false">
          <template #header>
            <n-space justify="space-between">
              <n-text strong>我收藏的模板</n-text>
              <n-button size="small" @click="loadCollectedTemplates">
                <template #icon>
                  <n-icon aria-hidden="true"><refresh /></n-icon>
                </template>
                刷新
              </n-button>
            </n-space>
          </template>

          <n-spin :show="loading">
            <n-empty
              v-if="collectedTemplates.length === 0 && !loading"
              description="暂无收藏的模板"
            >
              <template #extra>
                <n-button size="small" type="primary" @click="goToMarket">
                  前往模板市场
                </n-button>
              </template>
            </n-empty>

            <n-grid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
              <n-gi v-for="template in collectedTemplates" :key="template.id">
                <template-card
                  :template="template"
                  @click="handleTemplateClick"
                  @collect="handleCollect"
                  @preview="handlePreview"
                  @use="handleUse"
                />
              </n-gi>
            </n-grid>
          </n-spin>
        </n-card>
      </n-tab-pane>
    </n-tabs>

    <!-- 创建/编辑窗口 -->
    <create-modal
      v-model:show="showCreateModal"
      :template="currentTemplate"
      @success="handleSaveSuccess"
    />

    <!-- 详情窗口 -->
    <detail-modal
      v-model:show="showDetail"
      :template-id="currentTemplateId"
      @use="handleUseTemplate"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useMessage, useDialog } from 'naive-ui';
;
import {
  getMyTemplates,
  getCollectedTemplates,
  toggleCollect,
  deleteTemplate,
  type DesignTemplate,
} from './api/designTemplate';
import TemplateCard from './components/TemplateCard.vue';
import CreateModal from './components/CreateModal.vue';
import DetailModal from './components/DetailModal.vue';

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const activeTab = ref('created');
const myTemplates = ref<DesignTemplate[]>([]);
const collectedTemplates = ref<DesignTemplate[]>([]);

const showCreateModal = ref(false);
const currentTemplate = ref<DesignTemplate | null>(null);
const showDetail = ref(false);
const currentTemplateId = ref<string>();

const loadMyTemplates = async () => {
  loading.value = true;
  try {
    const res = await getMyTemplates();
    myTemplates.value = res || [];
  } catch (error) {
    message.error('加载我的模板失败');
  } finally {
    loading.value = false;
  }
};

const loadCollectedTemplates = async () => {
  loading.value = true;
  try {
    const res = await getCollectedTemplates();
    collectedTemplates.value = res || [];
  } catch (error) {
    message.error('加载收藏模板失败');
  } finally {
    loading.value = false;
  }
};

const handleTabChange = (tab: string) => {
  if (tab === 'created' && myTemplates.value.length === 0) {
    loadMyTemplates();
  } else if (tab === 'collected' && collectedTemplates.value.length === 0) {
    loadCollectedTemplates();
  }
};

const handleCreate = () => {
  currentTemplate.value = null;
  showCreateModal.value = true;
};

const handleEdit = (template: DesignTemplate) => {
  currentTemplate.value = template;
  showCreateModal.value = true;
};

const handleDelete = (template: DesignTemplate) => {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除模板"${template.templateName}"吗？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteTemplate(template.id!);
        message.success('删除成功');
        loadMyTemplates();
      } catch (error: any) {
        message.error(error.message || '删除失败');
      }
    },
  });
};

const handleCollect = async (template: DesignTemplate) => {
  try {
    await toggleCollect(template.id!, !template.collected);
    template.collected = !template.collected;
    message.success(template.collected ? '收藏成功' : '取消收藏成功');
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
};

const handleTemplateClick = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handlePreview = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handleUse = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handleUseTemplate = (template: DesignTemplate) => {
  message.success('模板使用成功，即将跳转到表单设计器');
};

const handleSaveSuccess = () => {
  loadMyTemplates();
};

const goToMarket = () => {
  // 跳转到模板市场
  // window.location.href = '/design-template/market';
};

onMounted(() => {
  loadMyTemplates();
});
</script>

<style scoped>
.my-templates-container {
  padding: 16px;
}
</style>
