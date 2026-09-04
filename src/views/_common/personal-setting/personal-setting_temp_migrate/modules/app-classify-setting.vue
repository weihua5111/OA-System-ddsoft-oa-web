<template>
  <n-card :title="$t('personalSetting.appClassifySetting.title')" :bordered="false" class="app-classify-setting">
    <n-spin :show="loading">
      <n-tabs type="line" animated trigger="click">
        <!-- Tab1: 个人信息 -->
        <n-tab-pane name="personal" :tab="$t('personalSetting.appClassifySetting.tabs.personal')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.personal.topApps')">
                <n-dynamic-input
                  v-model:value="formData.personal.topApps"
                  :min="0"
                  preset="pair"
                  key-placeholder="App Name"
                  value-placeholder="Select App"
                >
                  <template #create-button-default>
                    {{ $t('common.add') }}
                  </template>
                </n-dynamic-input>
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.personal.bottomApps')">
                <n-dynamic-input
                  v-model:value="formData.personal.bottomApps"
                  :min="0"
                  preset="pair"
                  key-placeholder="App Name"
                  value-placeholder="Select App"
                >
                  <template #create-button-default>
                    {{ $t('common.add') }}
                  </template>
                </n-dynamic-input>
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab2: 主页信息 -->
        <n-tab-pane name="home" :tab="$t('personalSetting.appClassifySetting.tabs.home')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.home.carouselSource')">
                <n-tree-select
                  v-model:value="formData.home.carouselColumn"
                  :options="columnOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.home.newsSource')">
                <n-select
                  v-model:value="formData.home.newsColumns"
                  :options="columnOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.home.panelApps')">
                <n-select
                  v-model:value="formData.home.panelApps"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab3: IM底部应用 -->
        <n-tab-pane name="im" :tab="$t('personalSetting.appClassifySetting.tabs.im')">
          <n-form-item :label="$t('personalSetting.appClassifySetting.im.apps')">
            <n-dynamic-input
              v-model:value="formData.im.apps"
              :min="0"
              preset="pair"
              key-placeholder="App Name"
              value-placeholder="Select App"
            >
              <template #create-button-default>
                {{ $t('common.add') }}
              </template>
            </n-dynamic-input>
          </n-form-item>

          <n-form-item :label="$t('personalSetting.appClassifySetting.im.position')">
            <n-select
              v-model:value="formData.im.position"
              :options="positionOptions"
              :placeholder="$t('common.selectPlaceholder')"
            />
          </n-form-item>

          <n-form-item :label="$t('personalSetting.appClassifySetting.im.permission')">
            <n-tree-select
              v-model:value="formData.im.permission"
              :options="permissionOptions"
              :placeholder="$t('common.selectPlaceholder')"
              multiple
              clearable
            />
          </n-form-item>
        </n-tab-pane>

        <!-- Tab4: 悬浮组件 -->
        <n-tab-pane name="floating" :tab="$t('personalSetting.appClassifySetting.tabs.floating')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.floating.name')">
                <n-input v-model:value="formData.floating.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.floating.app')">
                <n-select
                  v-model:value="formData.floating.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.floating.pages')">
                <n-select
                  v-model:value="formData.floating.pages"
                  :options="pageOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.floating.permission')">
                <n-tree-select
                  v-model:value="formData.floating.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.floating.style')">
                <n-color-picker
                  v-model:value="formData.floating.bgColor"
                  :show-alpha="true"
                  :swatches="colorSwatches"
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab5: 党建应用 -->
        <n-tab-pane name="party" :tab="$t('personalSetting.appClassifySetting.tabs.party')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.party.name')">
                <n-input v-model:value="formData.party.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.party.app')">
                <n-select
                  v-model:value="formData.party.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.party.permission')">
                <n-tree-select
                  v-model:value="formData.party.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab6: APP主页应用 -->
        <n-tab-pane name="appHome" :tab="$t('personalSetting.appClassifySetting.tabs.appHome')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appHome.name')">
                <n-input v-model:value="formData.appHome.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appHome.app')">
                <n-select
                  v-model:value="formData.appHome.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.appHome.permission')">
                <n-tree-select
                  v-model:value="formData.appHome.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab7: 特色专栏 -->
        <n-tab-pane name="feature" :tab="$t('personalSetting.appClassifySetting.tabs.feature')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.feature.name')">
                <n-input v-model:value="formData.feature.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.feature.image')">
                <n-upload
                  v-model:file-list="formData.feature.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <n-button size="small">
                    {{ $t('common.upload') }}
                  </n-button>
                </n-upload>
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.feature.app')">
                <n-select
                  v-model:value="formData.feature.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.feature.permission')">
                <n-tree-select
                  v-model:value="formData.feature.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab8: 应用程序 -->
        <n-tab-pane name="appPage" :tab="$t('personalSetting.appClassifySetting.tabs.appPage')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appPage.name')">
                <n-input v-model:value="formData.appPage.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appPage.app')">
                <n-select
                  v-model:value="formData.appPage.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appPage.url')">
                <n-input :value="formData.appPage.autoUrl" disabled />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appPage.permission')">
                <n-tree-select
                  v-model:value="formData.appPage.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.appPage.style')">
                <n-grid :cols="4" :x-gap="12">
                  <n-gi>
                    <n-form-item :show-label="false">
                      <n-color-picker
                        v-model:value="formData.appPage.bgColor"
                        :show-alpha="true"
                        :swatches="colorSwatches"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-input-number v-model:value="formData.appPage.width" :min="0" :max="100" suffix="%" />
                  </n-gi>
                  <n-gi>
                    <n-input-number v-model:value="formData.appPage.height" :min="0" suffix="px" />
                  </n-gi>
                </n-grid>
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab9: 专题应用 -->
        <n-tab-pane name="topic" :tab="$t('personalSetting.appClassifySetting.tabs.topic')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.title')">
                <n-input v-model:value="formData.topic.title" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.category')">
                <n-select
                  v-model:value="formData.topic.categoryId"
                  :options="categoryOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.intro')">
                <n-input
                  v-model:value="formData.topic.intro"
                  type="textarea"
                  :placeholder="$t('common.inputPlaceholder')"
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.app')">
                <n-select
                  v-model:value="formData.topic.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.url')">
                <n-input v-model:value="formData.topic.url" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.permission')">
                <n-tree-select
                  v-model:value="formData.topic.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item :label="$t('personalSetting.appClassifySetting.topic.style')">
                <n-color-picker
                  v-model:value="formData.topic.bgColor"
                  :show-alpha="true"
                  :swatches="colorSwatches"
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab10: 特色专题 -->
        <n-tab-pane name="featureTopic" :tab="$t('personalSetting.appClassifySetting.tabs.featureTopic')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.featureTopic.name')">
                <n-input v-model:value="formData.featureTopic.name" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.featureTopic.image')">
                <n-upload
                  v-model:file-list="formData.featureTopic.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <n-button size="small">
                    {{ $t('common.upload') }}
                  </n-button>
                </n-upload>
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.featureTopic.app')">
                <n-select
                  v-model:value="formData.featureTopic.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.featureTopic.permission')">
                <n-tree-select
                  v-model:value="formData.featureTopic.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- Tab11: 应用图片 -->
        <n-tab-pane name="appImage" :tab="$t('personalSetting.appClassifySetting.tabs.appImage')">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appImage.image')">
                <n-upload
                  v-model:file-list="formData.appImage.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <n-button size="small">
                    {{ $t('common.upload') }}
                  </n-button>
                </n-upload>
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appImage.link')">
                <n-input v-model:value="formData.appImage.link" :placeholder="$t('common.inputPlaceholder')" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appImage.platform')">
                <n-select
                  v-model:value="formData.appImage.platform"
                  :options="platformOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item :label="$t('personalSetting.appClassifySetting.appImage.permission')">
                <n-tree-select
                  v-model:value="formData.appImage.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>
      </n-tabs>

      <n-divider />

      <n-space justify="end">
        <n-button @click="handleReset">{{ $t('common.reset') }}</n-button>
        <n-button type="primary" :loading="saving" @click="handleSave">{{ $t('common.save') }}</n-button>
      </n-space>
    </n-spin>
  </n-card>
</template>

<script setup lang="ts">
import { shallowRef, shallowReactive } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';


import {
  saveAppClassify,
  getAppClassify,
  getAppList,
  getColumnList,
  getCategoryList,
  getPermissionTree
} from '@/service/api/system/personal-setting';
import type { Application } from '@/types/api/personal-setting';

defineOptions({
  name: 'AppClassifySetting'
});

/** 应用列表项类型 */
interface AppListItem {
  id: string | number;
  name: string;
}

/** 分类列表项类型 */
interface CategoryListItem {
  id: string | number;
  name: string;
}

/** 栏目选项类型 */
interface ColumnOption {
  label: string;
  value: number;
  key?: number;
  children?: ColumnOption[];
}

/** 权限选项类型 */
interface PermissionOption {
  label: string;
  value: number;
  key?: number;
  children?: PermissionOption[];
}

const message = useMessage();

const loading = shallowRef(false);
const saving = shallowRef(false);

const colorSwatches = [
  '#FFFFFF',
  '#18A058',
  '#2080F0',
  '#F0A020',
  '#D03050',
  '#000000'
];

const formData = shallowReactive({
  personal: {
    topApps: [] as Array<{ key: string; value: string }>,
    bottomApps: [] as Array<{ key: string; value: string }>
  },
  home: {
    carouselColumn: null as number | null,
    newsColumns: [] as number[],
    panelApps: [] as number[]
  },
  im: {
    apps: [] as Array<{ key: string; value: string }>,
    position: null as string | null,
    permission: [] as number[]
  },
  floating: {
    name: '',
    appId: null as number | null,
    pages: [] as string[],
    permission: [] as number[],
    bgColor: '#2080F0'
  },
  party: {
    name: '',
    appId: null as number | null,
    permission: [] as number[]
  },
  appHome: {
    name: '',
    appId: null as number | null,
    permission: [] as number[]
  },
  feature: {
    name: '',
    imageList: [] as any[],
    appId: null as number | null,
    permission: [] as number[]
  },
  appPage: {
    name: '',
    appId: null as number | null,
    autoUrl: '',
    permission: [] as number[],
    bgColor: '#FFFFFF',
    width: 100,
    height: 200
  },
  topic: {
    title: '',
    intro: '',
    categoryId: null as number | null,
    appId: null as number | null,
    url: '',
    permission: [] as number[],
    bgColor: '#FFFFFF'
  },
  featureTopic: {
    name: '',
    imageList: [] as any[],
    appId: null as number | null,
    permission: [] as number[]
  },
  appImage: {
    imageList: [] as any[],
    link: '',
    platform: null as string | null,
    permission: [] as number[]
  }
});

const appOptions = shallowRef<Array<{ label: string; value: number }>>([]);
const columnOptions = shallowRef<ColumnOption[]>([]);
const categoryOptions = shallowRef<Array<{ label: string; value: number }>>([]);
const permissionOptions = shallowRef<PermissionOption[]>([]);

const positionOptions = [
  { label: 'Top', value: 'top' },
  { label: 'Top Right', value: 'topRight' },
  { label: 'Right Middle', value: 'rightMiddle' },
  { label: 'Bottom Right', value: 'bottomRight' }
];

const pageOptions = [
  { label: 'Home', value: 'home' },
  { label: 'News', value: 'news' },
  { label: 'Workbench', value: 'workbench' },
  { label: 'All Pages', value: 'all' }
];

const platformOptions = [
  { label: 'PC', value: 'pc' },
  { label: 'APP', value: 'app' },
  { label: 'Both', value: 'both' }
];

async function fetchData() {
  loading.value = true;
  try {
    const [appData, columnData, categoryData, permissionData, classifyData] = await Promise.all([
      getAppList(),
      getColumnList(),
      getCategoryList(),
      getPermissionTree(),
      getAppClassify()
    ]);

    appOptions.value = appData.map((item: AppListItem) => ({ label: item.name, value: item.id }));
    columnOptions.value = columnData;
    categoryOptions.value = categoryData.map((item: CategoryListItem) => ({ label: item.name, value: item.id }));
    permissionOptions.value = permissionData;

    if (classifyData) {
      Object.assign(formData, classifyData);
    }
  } catch {
    message.error(window.$t('common.loadFailed'));
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (saving.value) return;

  saving.value = true;
  try {
    await saveAppClassify(formData);
    message.success(window.$t('common.saveSuccess'));
  } catch {
    message.error(window.$t('common.saveFailed'));
  } finally {
    saving.value = false;
  }
}

function handleReset() {
  fetchData();
}

function handleImageUpload({ file }: UploadCustomRequestOptions) {
  return false;
}

fetchData();
</script>

<style scoped>
.app-classify-setting {
  height: 100%;
}
</style>
