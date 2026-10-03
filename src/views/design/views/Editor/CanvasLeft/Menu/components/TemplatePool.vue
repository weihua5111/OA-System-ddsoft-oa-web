<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';
import { Document, FolderOpened, Search, Star } from '@element-plus/icons-vue';
import { useTemplatesStore } from '@/views/design/store';
// 20260109-陈伟华-导入用户模板API
import { getUserTemplateDetail, getUserTemplateList } from '@/views/design/api/userTemplate';
import { isBizSuccess } from '@/views/design/utils/apiResponse';

const templatesStore = useTemplatesStore();
const activeTemplate = ref('myTemplates'); // 默认显示我的模板
const searchKeyword = ref('');

// 用户模板接口
interface UserTemplate {
  id: string;
  name: string;
  description: string;
  preview: string;
  createDate?: string;
  data?: any;
}

// 我的模板（用户保存的模板）
const myTemplates = ref<UserTemplate[]>([]);
// 收藏的模板列表
const collectedTemplates = ref<UserTemplate[]>([]);

// 20260109-陈伟华-从后台加载我的模板
const loadMyTemplates = async () => {
  try {
    const response = await getUserTemplateList();
    if (isBizSuccess(response) && Array.isArray(response.data)) {
      myTemplates.value = response.data.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description || '',
        preview: item.preview || '',
        createDate: item.createDate
      }));
      console.log('[TemplatePool] 加载我的模板成功，共', myTemplates.value.length, '个');
    } else {
      myTemplates.value = [];
    }
  } catch (e) {
    console.error('[TemplatePool] 加载我的模板失败:', e);
    myTemplates.value = [];
  }
};

// 20260109-陈伟华-从后台加载收藏的模板
const loadCollectedTemplates = async () => {
  try {
    const { getCollectedTemplateList } = await import('@/views/design/api/userTemplate');
    const response = await getCollectedTemplateList();
    if (isBizSuccess(response) && Array.isArray(response.data)) {
      collectedTemplates.value = response.data.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description || '',
        preview: item.preview || '',
        createDate: item.createDate
      }));
      console.log('[TemplatePool] 加载收藏模板成功，共', collectedTemplates.value.length, '个');
    } else {
      collectedTemplates.value = [];
    }
  } catch (e) {
    console.error('[TemplatePool] 加载收藏模板失败:', e);
    collectedTemplates.value = [];
  }
};

// 搜索过滤后的收藏模板
const filteredCollectedTemplates = computed(() => {
  if (!searchKeyword.value.trim()) {
    return collectedTemplates.value;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return collectedTemplates.value.filter(
    t => t.name.toLowerCase().includes(keyword) || (t.description && t.description.toLowerCase().includes(keyword))
  );
});

// 搜索过滤后的我的模板
const filteredMyTemplates = computed(() => {
  if (!searchKeyword.value.trim()) {
    return myTemplates.value;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return myTemplates.value.filter(
    t => t.name.toLowerCase().includes(keyword) || (t.description && t.description.toLowerCase().includes(keyword))
  );
});

// 使用用户模板 - 20260111-保持页面ID不变，只替换内容
const handleUseUserTemplate = async (item: UserTemplate) => {
  try {
    await ElMessageBox.confirm('是否确认使用此模板？将用模板内容替换当前页面', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });

    const loadingInstance = ElLoading.service({ fullscreen: true, background: 'rgba(122, 122, 122, 0.5)' });

    try {
      // 从后台获取完整模板数据
      const response = await getUserTemplateDetail(item.id);
      if (!isBizSuccess(response) || !response.data) {
        loadingInstance.close();
        ElMessage.error('获取模板数据失败');
        return;
      }

      const fullTemplate = response.data;
      const templateData = fullTemplate.data ? JSON.parse(fullTemplate.data) : null;

      if (!templateData) {
        loadingInstance.close();
        ElMessage.error('模板数据为空');
        return;
      }

      // 用模板内容替换当前页面，保持页面ID不变
      await templatesStore.applyTemplateToCurrentPage(templateData);

      nextTick(() => loadingInstance.close());
      ElMessage.success('模板应用成功');
    } catch (e) {
      loadingInstance.close();
      console.error('加载模板失败:', e);
      ElMessage.error('模板加载失败');
    }
  } catch (e) {
    // 用户取消
  }
};

onMounted(async () => {
  await loadMyTemplates();
  await loadCollectedTemplates();
});

// 切换 Tab 时重新加载
watch(activeTemplate, async val => {
  if (val === 'collected') {
    await loadCollectedTemplates();
  } else if (val === 'myTemplates') {
    await loadMyTemplates();
  }
});
</script>

<template>
  <div class="template-pool">
    <ElRow class="layout-search">
      <ElInput v-model="searchKeyword" :prefix-icon="Search" placeholder="搜索模板" clearable></ElInput>
    </ElRow>
    <ElTabs v-model="activeTemplate" class="layout-tabs">
      <!-- 收藏模板 Tab -->
      <ElTabPane label="收藏模板" name="collected">
        <div class="template-grid">
          <div v-if="filteredCollectedTemplates.length === 0" class="empty-tip">
            <ElIcon :size="40"><Star /></ElIcon>
            <span>暂无收藏的模板</span>
          </div>
          <div
            v-for="item in filteredCollectedTemplates"
            :key="item.id"
            class="template-card"
            role="button"
            tabindex="0"
            @click="handleUseUserTemplate(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="card-preview">
              <img v-if="item.preview" :src="item.preview" alt="" />
              <div v-else class="preview-placeholder">
                <ElIcon :size="32"><Document /></ElIcon>
              </div>
            </div>
            <div class="card-info">
              <span class="card-name" :title="item.name">{{ item.name }}</span>
            </div>
          </div>
        </div>
      </ElTabPane>
      <!-- 我的模板 Tab -->
      <ElTabPane label="我的模板" name="myTemplates">
        <div class="template-grid">
          <div v-if="filteredMyTemplates.length === 0" class="empty-tip">
            <ElIcon :size="40"><FolderOpened /></ElIcon>
            <span>暂无保存的模板</span>
          </div>
          <div
            v-for="item in filteredMyTemplates"
            :key="item.id"
            class="template-card"
            role="button"
            tabindex="0"
            @click="handleUseUserTemplate(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="card-preview">
              <img v-if="item.preview" :src="item.preview" alt="" />
              <div v-else class="preview-placeholder">
                <ElIcon :size="32"><Document /></ElIcon>
              </div>
            </div>
            <div class="card-info">
              <span class="card-name" :title="item.name">{{ item.name }}</span>
            </div>
          </div>
        </div>
      </ElTabPane>
    </ElTabs>
  </div>
</template>

<style lang="scss" scoped>
.template-pool {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.layout-search {
  padding: 16px 16px 12px;

  :deep(.el-input) {
    .el-input__wrapper {
      border-radius: 20px;
      background: #f5f5f5;
      box-shadow: none;

      &:hover,
      &:focus-within {
        background: #fff;
        box-shadow: 0 0 0 1px $themeColor;
      }
    }
  }
}

.layout-tabs {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 12px;

  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }

  :deep(.el-tabs__nav) {
    display: flex;
    width: 100%;
  }

  :deep(.el-tabs__item) {
    flex: 1;
    text-align: center;
    padding: 0 !important;
    font-size: 14px;

    &.is-active {
      color: $themeColor;
      font-weight: 500;
    }
  }

  :deep(.el-tabs__content) {
    flex: 1;
    overflow: hidden;
  }

  :deep(.el-tab-pane) {
    height: 100%;
  }
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  padding: 4px;
  overflow-y: auto;
  max-height: calc(100vh - 200px);

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #ddd;
    border-radius: 2px;
  }
}

.template-card {
  background: #fff;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  height: fit-content;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12);

    .card-preview img {
      transform: scale(1.02);
    }
  }

  .card-preview {
    width: 100%;
    height: 70px;
    overflow: hidden;
    background: #f8f8f8;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.3s ease;
    }

    .preview-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ccc;
      background: linear-gradient(135deg, #f5f5f5 0%, #e8e8e8 100%);
    }
  }

  .card-info {
    padding: 6px 8px;
    background: #fff;

    .card-name {
      display: block;
      font-size: 11px;
      color: #333;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.3;
    }
  }
}

.empty-tip {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: #999;

  .el-icon {
    margin-bottom: 12px;
    color: #ddd;
  }

  span {
    font-size: 13px;
  }
}
</style>
