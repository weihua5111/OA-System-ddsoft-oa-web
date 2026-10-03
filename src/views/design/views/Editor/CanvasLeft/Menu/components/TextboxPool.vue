<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { Search } from '@element-plus/icons-vue';
import useI18n from '@/views/design/hooks/useI18n';

const { t } = useI18n();

const activeTemplate = ref('data');
</script>

<template>
  <div class="layout-pool">
    <ElRow class="layout-search">
      <ElInput :prefix-icon="Search" :placeholder="t('message.searchText')"></ElInput>
    </ElRow>
    <!-- 20260914-chenweihua-删除「添加标题/副标题/正文文本」三个文本条目，仅保留搜索与风格配置 -->
    <ElRow class="layout-style">
      <ElCol :span="16">
        <ElRadioGroup v-model="textStyle" class="full-ratio">
          <ElRadioButton value="transverse">
            <IconTextRotationNone />
            {{ t('message.transverse') }}
          </ElRadioButton>
          <ElRadioButton value="direction">
            <IconTextRotationDown />
            {{ t('message.direction') }}
          </ElRadioButton>
        </ElRadioGroup>
      </ElCol>
      <ElCol :span="8">
        <ElCheckboxButton v-model="textHollow">
          <IconText />
          {{ t('message.hollowOut') }}
        </ElCheckboxButton>
      </ElCol>
    </ElRow>
    <ElTabs v-model="activeTemplate" class="layout-tabs">
      <ElTabPane :label="t('message.recommendText')" name="data">{{ t('message.recommendText') }}</ElTabPane>
      <ElTabPane :label="t('message.myBookmarksText')" name="self">{{ t('message.myTemplate') }}</ElTabPane>
      <ElTabPane :label="t('message.myPurchasesText')" name="team">{{ t('message.TeamTemplate') }}</ElTabPane>
    </ElTabs>
  </div>
</template>

<style lang="scss" scoped>
:deep(.el-tabs__item) {
  padding: 0;
}
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.layout-style {
  margin: 0 auto;
  padding: 20px;
}
.full-ratio {
  display: flex;
  flex: 1;
  .el-radio-button {
    position: relative;
    display: inline-flex;
    outline: 0;
  }
  .el-radio-button__inner {
    width: 100%;
  }
}
.layout-text {
  margin: 0 auto;
  padding: 10px;
  justify-content: center;
  cursor: pointer;
  .large {
    font-size: 24px;
    font-weight: bold;
    margin-top: 0px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    &:hover {
      overflow: visible;
      padding: 0 5px;
      border-radius: 5px;
      background-color: #f3f3f3;
    }
  }
  .middle {
    font-size: 16px;
    font-weight: bold;
    &:hover {
      padding: 0 5px;
      border-radius: 5px;
      background-color: #f3f3f3;
    }
  }
  .small {
    font-size: 14px;
    &:hover {
      border-radius: 5px;
      padding: 0 5px;
      background-color: #f3f3f3;
    }
  }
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
</style>

<style>
.el-tabs .el-tabs__nav {
  display: flex;
  flex-wrap: nowrap;
  justify-content: space-around;
  width: 100%;
}
</style>

<style scoped>
:deep(.full-ratio .el-radio-button__inner),
:deep(.el-radio-button__inner) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-direction: row;
  gap: 4px;
}
:deep(.full-ratio .el-radio-button) {
  position: relative;
  display: inline-flex;
  outline: 0;
  flex: 1;
  width: 50%;
}
:deep(.el-checkbox-button__inner) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-direction: row;
  gap: 4px;
}
</style>
