<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Delete } from '@element-plus/icons-vue';
import { nanoid } from 'nanoid';
import type { AppConfig, AppItem } from '@/views/design/types/businessContainer';
import { getAppsByCategory, mockAppCategories } from '@/views/design/mocks/businessContainer';
import { uploadDesignAsset } from '@/views/design/api/file';

const props = defineProps<{
  modelValue: AppConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: AppConfig): void;
}>();

const categoryList = mockAppCategories;

const source = ref<'api' | 'custom'>(props.modelValue.source || 'custom');
const categoryIds = ref<string[]>(props.modelValue.categoryIds || []);
const appIds = ref<string[]>(props.modelValue.appIds || []);
const customApps = ref<AppItem[]>(props.modelValue.customApps || []);
const styleId = ref<'style1' | 'style2'>(props.modelValue.styleId || 'style1');
const itemsPerRow = ref<number>(props.modelValue.itemsPerRow || 5);

const filteredAppList = computed(() => getAppsByCategory(categoryIds.value));

const onSourceChange = () => {
  emitUpdate();
};

const addApp = () => {
  customApps.value.push({
    id: nanoid(),
    icon: '',
    name: '',
    link: '',
    openMode: 'current',
    category: '',
    description: ''
  });
  emitUpdate();
};

const removeApp = (index: number) => {
  customApps.value.splice(index, 1);
  emitUpdate();
};

const handleIconUpload = (file: File, row: AppItem) => {
  // 20260914-chenweihua-应用图标走统一附件
  void uploadDesignAsset(file)
    .then(url => {
      row.icon = url;
      emitUpdate();
    })
    .catch(() => {
      ElMessage.error('图标上传失败');
    });
  return false;
};

const emitUpdate = () => {
  emit('update:modelValue', {
    source: source.value,
    categoryIds: categoryIds.value,
    appIds: appIds.value,
    customApps: customApps.value,
    styleId: styleId.value,
    itemsPerRow: itemsPerRow.value
  });
};

watch([categoryIds, appIds, styleId, itemsPerRow], emitUpdate);
watch(customApps, emitUpdate, { deep: true });

watch(
  () => props.modelValue,
  val => {
    source.value = val.source || 'custom';
    categoryIds.value = val.categoryIds || [];
    appIds.value = val.appIds || [];
    customApps.value = val.customApps || [];
    styleId.value = val.styleId || 'style1';
    itemsPerRow.value = val.itemsPerRow || 5;
  },
  { deep: true }
);
</script>

<template>
  <div class="app-config">
    <!-- 应用来源选择 -->
    <div class="config-row">
      <span class="config-label">应用来源：</span>
      <ElRadioGroup v-model="source" @change="onSourceChange">
        <ElRadio value="api">接口应用</ElRadio>
        <ElRadio value="custom">自定义</ElRadio>
      </ElRadioGroup>

      <span class="config-label" style="margin-left: 20px">选择样式：</span>
      <div class="style-selector">
        <div
          class="style-option"
          :class="{ active: styleId === 'style1' }"
          role="button"
          tabindex="0"
          @click="styleId = 'style1'"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="style-icon style1-icon">
            <div class="icon-grid">
              <div v-for="i in 6" :key="i" class="grid-item"></div>
            </div>
          </div>
        </div>
        <div
          class="style-option"
          :class="{ active: styleId === 'style2' }"
          role="button"
          tabindex="0"
          @click="styleId = 'style2'"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="style-icon style2-icon">
            <div v-for="i in 3" :key="i" class="list-item">
              <div class="item-icon"></div>
              <div class="item-lines">
                <div class="line"></div>
                <div class="line short"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 接口应用时显示 -->
    <template v-if="source === 'api'">
      <div class="config-row">
        <ElSelect v-model="categoryIds" multiple placeholder="选择应用分类(可多选)" class="full-width">
          <ElOption v-for="cat in categoryList" :key="cat.id" :label="cat.name" :value="cat.id" />
        </ElSelect>
      </div>

      <div class="config-row">
        <span class="config-label">选择应用：</span>
        <ElSelect v-model="appIds" multiple filterable placeholder="请选择" class="flex-1">
          <ElOption v-for="app in filteredAppList" :key="app.id" :label="app.name" :value="app.id" />
        </ElSelect>
      </div>
    </template>

    <!-- 自定义时显示 -->
    <template v-if="source === 'custom'">
      <div class="config-row">
        <ElButton type="primary" size="small" @click="addApp">新建应用</ElButton>
      </div>

      <ElTable :data="customApps" border size="small" class="app-table">
        <ElTableColumn label="图标" width="80" align="center">
          <template #default="{ row }">
            <ElUpload
              class="icon-uploader"
              :show-file-list="false"
              :before-upload="(file: File) => handleIconUpload(file, row)"
            >
              <img v-if="row.icon" :src="row.icon" class="app-icon" />
              <span v-else class="upload-placeholder">编辑</span>
            </ElUpload>
          </template>
        </ElTableColumn>
        <ElTableColumn label="应用名称" width="100">
          <template #default="{ row }">
            <ElInput v-model="row.name" size="small" placeholder="名称" @change="emitUpdate" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="应用链接" min-width="140">
          <template #default="{ row }">
            <ElInput v-model="row.link" size="small" placeholder="https://..." @change="emitUpdate" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="打开方式" width="100">
          <template #default="{ row }">
            <ElSelect v-model="row.openMode" size="small" @change="emitUpdate">
              <ElOption label="当前窗口" value="current" />
              <ElOption label="新浏览器窗口" value="new" />
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="分类" width="80">
          <template #default="{ row }">
            <ElInput v-model="row.category" size="small" placeholder="分类" @change="emitUpdate" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="应用介绍" min-width="120">
          <template #default="{ row }">
            <ElInput v-model="row.description" size="small" placeholder="介绍" @change="emitUpdate" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="70" align="center">
          <template #default="{ row, $index }">
            <ElButton type="danger" :icon="Delete" size="small" circle @click="removeApp($index)" />
          </template>
        </ElTableColumn>
      </ElTable>
    </template>

    <!-- 每行显示数量 -->
    <div class="config-row">
      <span class="config-label">每行：</span>
      <ElInputNumber v-model="itemsPerRow" :min="1" :max="20" size="small" style="width: 100px" />
      <span class="config-label">个应用</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-config {
  padding: 8px 0;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.config-label {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
}

.full-width {
  width: 100%;
}

.flex-1 {
  flex: 1;
}

.style-selector {
  display: flex;
  gap: 10px;
}

.style-option {
  width: 50px;
  height: 50px;
  border: 2px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;

  &.active {
    border-color: #409eff;
  }

  &:hover {
    border-color: #79bbff;
  }
}

.style1-icon .icon-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;

  .grid-item {
    width: 10px;
    height: 12px;
    background: #ddd;
    border-radius: 2px;
  }
}

.style2-icon {
  display: flex;
  flex-direction: column;
  gap: 3px;

  .list-item {
    display: flex;
    align-items: center;
    gap: 3px;

    .item-icon {
      width: 10px;
      height: 10px;
      background: #ddd;
      border-radius: 50%;
    }

    .item-lines {
      display: flex;
      flex-direction: column;
      gap: 2px;

      .line {
        width: 24px;
        height: 3px;
        background: #ddd;
        border-radius: 1px;

        &.short {
          width: 16px;
        }
      }
    }
  }
}

.app-table {
  margin-bottom: 16px;
}

.icon-uploader {
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;

  .app-icon {
    width: 40px;
    height: 40px;
    object-fit: contain;
    border-radius: 4px;
  }

  .upload-placeholder {
    font-size: 12px;
    color: #999;
  }
}
</style>
