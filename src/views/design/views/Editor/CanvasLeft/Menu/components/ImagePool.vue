<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Search } from '@element-plus/icons-vue';
import { uploadDesignAsset } from '@/views/design/api/file';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useI18n from '@/views/design/hooks/useI18n';
import { POSTER_ASSETS_DISABLED_TIP, isPosterAssetsEnabled } from '@/views/design/configs/designFeatureFlags';
import ImageCategory from './ImageComponents/ImageCategory.vue';
import IllustrationCategory from './ImageComponents/IllustrationCategory.vue';

const { t } = useI18n();
const { createImageElement } = useHandleCreate();

const activeImage = ref('data');
const drawImage = (files: FileList) => {
  if (!isPosterAssetsEnabled()) {
    ElMessage.warning(POSTER_ASSETS_DISABLED_TIP);
    return;
  }
  const imageFile = files[0];
  if (!imageFile) return;
  void uploadDesignAsset(imageFile)
    .then(url => createImageElement(url))
    .catch(() => {
      ElMessage.error('图片上传失败');
    });
};
</script>

<template>
  <div class="layout-pool">
    <ElRow class="layout-search">
      <ElCol :span="5">
        <FileInput @change="(files: FileList) => drawImage(files)">
          <ElTooltip placement="top" :hide-after="0" :content="$t('message.uploadImages')">
            <ElButton type="primary">
              <IconUpload />
            </ElButton>
          </ElTooltip>
        </FileInput>
      </ElCol>
      <ElCol :span="19">
        <ElInput :prefix-icon="Search" :placeholder="$t('message.searchImages')"></ElInput>
      </ElCol>
    </ElRow>
    <ElTabs v-model="activeImage" class="layout-tabs">
      <ElTabPane :label="$t('message.recommendImages')" name="data">
        <IllustrationCategory />
      </ElTabPane>
      <ElTabPane :label="$t('message.myBookmarks')" name="self">{{ $t('message.myBookmarks') }}</ElTabPane>
      <ElTabPane :label="$t('message.teamTemplates')" name="team">{{ $t('message.teamTemplates') }}</ElTabPane>
    </ElTabs>
  </div>
</template>

<style lang="scss" scoped>
:deep(.el-tabs__item) {
  padding: 0;
}
.layout-search {
  margin: 0 auto;
  width: 80%;
  padding: 20px 10px 10px;
}
.layout-upload {
  justify-content: center;
}
.layout-tabs {
  width: 90%;
  margin: 0 auto;
}
.layout-templates {
  display: flex;
  flex-wrap: wrap;
  padding: 2px;
  .thumbnail {
    display: flex;
    width: 124px;
    margin: 2px;
  }
  .thumbnail img {
    outline: 1px solid $borderColor;
    margin: 0 5px;
    cursor: pointer;
    &:hover {
      outline-color: $themeColor;
    }
  }
}
.col-img {
  height: 100px;
  img {
    max-height: 100%;
  }
}
</style>

<style>
.el-tabs .el-tabs__nav {
  display: flex;
  flex-wrap: nowrap;
  justify-content: space-around;
  width: 100%;
}
</style>
