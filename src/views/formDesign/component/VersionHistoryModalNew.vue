<script setup>
import { computed, ref, watch } from 'vue';
import { NButton, NModal, NPagination, NSpace, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';
import formVersionApi from '@/service/api/formDesign/formVersion';
import VersionItemNew from './VersionItemNew.vue';
import VersionCompareNew from './VersionCompareNew.vue';
import VersionTagModalNew from './VersionTagModalNew.vue';

const props = defineProps({
  formId: {
    type: String,
    required: true
  },
  visible: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['update:visible', 'restore', 'preview']);

defineOptions({
  name: 'VersionHistoryModalNew'
});

const message = useMessage();

const loading = ref(false);
const activeTab = ref('list');
const versionList = ref([]);
const selectedVersions = ref([]);
const pageNo = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);

const showCompare = ref(false);
const compareVersion1 = ref(null);
const compareVersion2 = ref(null);
const diffResult = ref(null);

const tagModalVisible = ref(false);
const currentFormId = ref('');
const currentVersionNo = ref(0);
const currentTag = ref(null);

const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const modalTitle = computed(() => `版本历史 - ${props.formId}`);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

watch(
  () => props.visible,
  val => {
    if (val) {
      loadVersionHistory();
    }
  }
);

async function loadVersionHistory() {
  loading.value = true;
  try {
    const res = await formVersionApi.getVersionHistory(props.formId, {
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res.code === 200) {
      versionList.value = res.data.records || [];
      totalCount.value = res.data.total || 0;
    }
  } catch (e) {
    message.error('加载版本历史失败');
  } finally {
    loading.value = false;
  }
}

function handleSelect(version) {
  const idx = selectedVersions.value.findIndex(v => v.id === version.id);
  if (idx > -1) {
    selectedVersions.value.splice(idx, 1);
  } else {
    if (selectedVersions.value.length >= 2) {
      selectedVersions.value.shift();
    }
    selectedVersions.value.push(version);
  }
}

async function handleCompare() {
  if (selectedVersions.value.length !== 2) {
    message.warning('请选择两个版本进行对比');
    return;
  }

  const [v1, v2] = selectedVersions.value.sort((a, b) => a.versionNo - b.versionNo);
  compareVersion1.value = v1;
  compareVersion2.value = v2;

  try {
    const res = await formVersionApi.compareVersions({
      formId: props.formId,
      versionFrom: v1.versionNo,
      versionTo: v2.versionNo,
      saveHistory: true
    });
    if (res.code === 200) {
      diffResult.value = res.data;
      activeTab.value = 'compare';
      showCompare.value = true;
    }
  } catch (e) {
    message.error('版本对比失败');
  }
}

function handleCompareBack() {
  activeTab.value = 'list';
  showCompare.value = false;
}

function handlePreview(version) {
  emit('preview', version);
}

async function handleRestore(version) {
  try {
    const res = await formVersionApi.restoreVersion(props.formId, version.versionNo);
    if (res.code === 200) {
      message.success(`已恢复为版本 ${res.data}`);
      loadVersionHistory();
      emit('restore', res.data);
    }
  } catch (e) {
    message.error('恢复版本失败');
  }
}

async function handleLock(version) {
  if (version.isLocked) {
    try {
      await formVersionApi.unlockVersion(props.formId, version.versionNo);
      message.success('版本已解锁');
      loadVersionHistory();
    } catch (e) {
      message.error('解锁失败');
    }
  } else {
    try {
      await formVersionApi.lockVersion(props.formId, version.versionNo);
      message.success('版本已锁定');
      loadVersionHistory();
    } catch (e) {
      message.error('锁定失败');
    }
  }
}

function handleTag(version) {
  currentFormId.value = props.formId;
  currentVersionNo.value = version.versionNo;
  currentTag.value = null;
  tagModalVisible.value = true;
}

function handleTagSuccess() {
  loadVersionHistory();
}

function handlePageChange(page) {
  pageNo.value = page;
  loadVersionHistory();
}

function handleRefresh() {
  loadVersionHistory();
}
</script>

<template>
  <div class="version-history-modal">
    <NModal
      v-model:show="visible"
      :mask-closable="false"
      preset="card"
      :title="modalTitle"
      :style="{ width: '900px', maxHeight: '80vh' }"
    >
      <template #header-extra>
        <NSpace>
          <NButton v-if="selectedVersions.length === 2" type="primary" @click="handleCompare">
            <template #icon><CompareIcon /></template>
            对比版本
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon><RefreshIcon /></template>
            刷新
          </NButton>
        </NSpace>
      </template>

      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="list" tab="版本列表">
          <div class="version-list-container">
            <NSpin :show="loading">
              <div class="version-list">
                <VersionItemNew
                  v-for="version in versionList"
                  :key="version.id"
                  :version="version"
                  :selected-versions="selectedVersions"
                  @select="handleSelect"
                  @preview="handlePreview"
                  @restore="handleRestore"
                  @lock="handleLock"
                  @tag="handleTag"
                />
              </div>
            </NSpin>
            <NPagination
              v-model:page="pageNo"
              :page-count="totalPages"
              :page-slot="5"
              style="margin-top: 16px; justify-content: center"
              @update:page="handlePageChange"
            />
          </div>
        </NTabPane>

        <NTabPane v-if="showCompare" name="compare" tab="版本对比">
          <VersionCompareNew
            :version1="compareVersion1"
            :version2="compareVersion2"
            :diff-result="diffResult"
            @back="handleCompareBack"
          />
        </NTabPane>
      </NTabs>
    </NModal>

    <!-- 标签管理弹窗 -->
    <VersionTagModalNew
      v-model:visible="tagModalVisible"
      :form-id="currentFormId"
      :version-no="currentVersionNo"
      :tag="currentTag"
      @success="handleTagSuccess"
    />
  </div>
</template>

<style scoped>
.version-history-modal {
  width: 100%;
}

.version-list-container {
  min-height: 300px;
}

.version-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
