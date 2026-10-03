<script setup lang="ts">
import { ref } from 'vue';
import QuestionnaireHome from './components/QuestionnaireHome.vue';
import QuestionnaireList from './components/QuestionnaireList.vue';
import QuestionnaireBackLog from './components/QuestionnaireBackLog.vue';
import ParticipationList from './components/ParticipationList.vue';
import AddQuestionnaire from './components/AddQuestionnaire.vue';
import QuestionnairePreview from './components/QuestionnairePreview.vue';
import QuestionnairePage from './components/QuestionnairePage.vue';

const activeTab = ref('home');
const showAddModal = ref(false);
const showPreviewModal = ref(false);
const showQuestionnairePage = ref(false);
const currentEdit = ref<any>(null);
const previewData = ref<any>(null);
const currentQuestionnaireId = ref<string | null>(null);

const handleTabChange = (tab: string) => {
  activeTab.value = tab;
};

const handleListRefresh = () => {
  // 刷新列表
};

const handleAddSuccess = () => {
  if (activeTab.value !== 'list') {
    activeTab.value = 'list';
  }
};

const handleSubmitSuccess = () => {
  activeTab.value = 'participation';
  showQuestionnairePage.value = false;
};

// 暴露方法供子组件调用
const openAddModal = (data?: any) => {
  currentEdit.value = data;
  showAddModal.value = true;
};

const openPreviewModal = (data: any) => {
  previewData.value = data;
  showPreviewModal.value = true;
};

const openQuestionnairePage = (id: string) => {
  currentQuestionnaireId.value = id;
  showQuestionnairePage.value = true;
};

defineExpose({
  openAddModal,
  openPreviewModal,
  openQuestionnairePage
});
</script>

<template>
  <div class="questionnaire-container">
    <NTabs v-model:value="activeTab" type="line" class="questionnaire-tabs" @update:value="handleTabChange">
      <NTabPane name="home" tab="问卷首页" />
      <NTabPane name="list" tab="问卷列表" />
      <NTabPane name="backlog" tab="待答问卷" />
      <NTabPane name="participation" tab="参与记录" />
    </NTabs>

    <div class="tab-content">
      <QuestionnaireHome
        v-if="activeTab === 'home'"
        @go-to-list="activeTab = 'list'"
        @go-to-backlog="activeTab = 'backlog'"
        @go-to-participation="activeTab = 'participation'"
      />
      <QuestionnaireList v-else-if="activeTab === 'list'" @refresh="handleListRefresh" @open-add="openAddModal" />
      <QuestionnaireBackLog v-else-if="activeTab === 'backlog'" />
      <ParticipationList v-else-if="activeTab === 'participation'" />
    </div>

    <!-- 新建问卷弹窗 -->
    <AddQuestionnaire v-model:show="showAddModal" :edit-data="currentEdit" @success="handleAddSuccess" />

    <!-- 预览弹窗 -->
    <QuestionnairePreview v-model:show="showPreviewModal" :questionnaire-data="previewData" />

    <!-- 问卷答题页 -->
    <QuestionnairePage
      v-model:show="showQuestionnairePage"
      :questionnaire-id="currentQuestionnaireId"
      @submit-success="handleSubmitSuccess"
    />
  </div>
</template>

<style scoped>
.questionnaire-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
}

.questionnaire-tabs {
  margin-bottom: 20px;
  width: 100%;
}

.tab-content {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 20px;
  min-height: 500px;
  width: 100%;
  box-sizing: border-box;
}
</style>
