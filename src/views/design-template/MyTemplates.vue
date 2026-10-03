<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import {
  type DesignTemplate,
  deleteTemplate,
  getCollectedTemplates,
  getMyTemplates,
  toggleCollect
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
    }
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

<template>
  <div class="my-templates-container">
    <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
      <!-- 我创建的模板 -->
      <NTabPane name="created" tab="我创建的模板">
        <template #tab>
          <NSpace align="center">
            <span>我创建的模板</span>
            <NBadge :value="myTemplates.length" :max="99" />
          </NSpace>
        </template>

        <NCard :bordered="false">
          <template #header>
            <NSpace justify="space-between">
              <NText strong>我创建的模板</NText>
              <NButton type="primary" size="small" @click="handleCreate">
                <template #icon>
                  <NIcon aria-hidden="true"><Add /></NIcon>
                </template>
                创建模板
              </NButton>
            </NSpace>
          </template>

          <NSpin :show="loading">
            <NEmpty v-if="myTemplates.length === 0 && !loading" description="暂无创建的模板">
              <template #extra>
                <NButton size="small" type="primary" @click="handleCreate">立即创建</NButton>
              </template>
            </NEmpty>

            <NGrid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
              <NGi v-for="template in myTemplates" :key="template.id">
                <TemplateCard
                  :template="template"
                  @click="handleTemplateClick"
                  @collect="handleCollect"
                  @preview="handlePreview"
                  @use="handleUse"
                >
                  <template #extra>
                    <NSpace>
                      <NButton size="tiny" @click="handleEdit(template)">编辑</NButton>
                      <NButton size="tiny" type="error" @click="handleDelete(template)">
                        删除
                      </NButton>
                    </NSpace>
                  </template>
                </TemplateCard>
              </NGi>
            </NGrid>
          </NSpin>
        </NCard>
      </NTabPane>

      <!-- 我收藏的模板 -->
      <NTabPane name="collected" tab="我收藏的模板">
        <template #tab>
          <NSpace align="center">
            <span>我收藏的模板</span>
            <NBadge :value="collectedTemplates.length" :max="99" />
          </NSpace>
        </template>

        <NCard :bordered="false">
          <template #header>
            <NSpace justify="space-between">
              <NText strong>我收藏的模板</NText>
              <NButton size="small" @click="loadCollectedTemplates">
                <template #icon>
                  <NIcon aria-hidden="true"><Refresh /></NIcon>
                </template>
                刷新
              </NButton>
            </NSpace>
          </template>

          <NSpin :show="loading">
            <NEmpty v-if="collectedTemplates.length === 0 && !loading" description="暂无收藏的模板">
              <template #extra>
                <NButton size="small" type="primary" @click="goToMarket">前往模板市场</NButton>
              </template>
            </NEmpty>

            <NGrid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
              <NGi v-for="template in collectedTemplates" :key="template.id">
                <TemplateCard
                  :template="template"
                  @click="handleTemplateClick"
                  @collect="handleCollect"
                  @preview="handlePreview"
                  @use="handleUse"
                />
              </NGi>
            </NGrid>
          </NSpin>
        </NCard>
      </NTabPane>
    </NTabs>

    <!-- 创建/编辑窗口 -->
    <CreateModal v-model:show="showCreateModal" :template="currentTemplate" @success="handleSaveSuccess" />

    <!-- 详情窗口 -->
    <DetailModal v-model:show="showDetail" :template-id="currentTemplateId" @use="handleUseTemplate" />
  </div>
</template>

<style scoped>
.my-templates-container {
  padding: 16px;
}
</style>
