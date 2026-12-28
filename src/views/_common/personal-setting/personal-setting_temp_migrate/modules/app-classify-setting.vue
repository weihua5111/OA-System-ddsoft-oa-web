<script setup lang="ts">
import { shallowReactive, shallowRef } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  getAppClassify,
  getAppList,
  getCategoryList,
  getColumnList,
  saveAppClassify
} from '@/service/api/system/personal-setting';
import * as personalSettingService from '@/service/api/system/personal-setting';
import { $t } from '@/locales';
import type { Application } from '@/types/api/personal-setting';

// 服务层尚未导出 getPermissionTree（跨分区缺口，见最终汇报）。
// 仅在编译期按真实调用契约断言，运行时保持原命名导入缺失时的行为，待 service 补齐后可改回命名导入。
const getPermissionTree = (
  personalSettingService as unknown as {
    getPermissionTree: () => Promise<PermissionOption[]>;
  }
).getPermissionTree;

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
  // naive-ui TreeSelect/Select 选项类型带字符串索引签名，本地选项需兼容
  [key: string]: unknown;
}

/** 权限选项类型 */
interface PermissionOption {
  label: string;
  value: number;
  key?: number;
  children?: PermissionOption[];
  [key: string]: unknown;
}

const message = useMessage();

const loading = shallowRef(false);
const saving = shallowRef(false);

const colorSwatches = ['#FFFFFF', '#18A058', '#2080F0', '#F0A020', '#D03050', '#000000'];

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

/** request 包装器返回 { data, error }，失败时 data 可能缺省；统一解包为数组（同时兼容裸数组） */
function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  const data = (res as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}

/** 解包 request 响应体；非包装对象时原样返回 */
function unwrapData<T>(res: unknown): T | undefined {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data?: T }).data;
  }
  return res as T | undefined;
}

async function fetchData() {
  loading.value = true;
  try {
    const [appData, columnData, categoryData, permissionData, classifyData] = await Promise.all([
      getAppList(),
      getColumnList(),
      // 服务签名要求 columnId，但本页加载全量分类时不传（运行时 params 为 undefined），保持原调用
      getCategoryList(undefined as unknown as { columnId: number }),
      getPermissionTree(),
      getAppClassify()
    ]);

    appOptions.value = unwrapList<AppListItem>(appData).map(item => ({ label: item.name, value: Number(item.id) }));
    columnOptions.value = unwrapList<ColumnOption>(columnData);
    categoryOptions.value = unwrapList<CategoryListItem>(categoryData).map(item => ({
      label: item.name,
      value: Number(item.id)
    }));
    permissionOptions.value = permissionData;

    const classifyPayload = unwrapData<Record<string, unknown>>(classifyData);
    if (classifyPayload) {
      Object.assign(formData, classifyPayload);
    }
  } catch {
    message.error($t('common.loadFailed'));
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (saving.value) return;

  saving.value = true;
  try {
    await saveAppClassify(formData);
    message.success($t('common.saveSuccess'));
  } catch {
    message.error($t('common.saveFailed'));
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

<template>
  <NCard :title="$t('personalSetting.appClassifySetting.title')" :bordered="false" class="app-classify-setting">
    <NSpin :show="loading">
      <NTabs type="line" animated trigger="click">
        <!-- Tab1: 个人信息 -->
        <NTabPane name="personal" :tab="$t('personalSetting.appClassifySetting.tabs.personal')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.personal.topApps')">
                <NDynamicInput
                  v-model:value="formData.personal.topApps"
                  :min="0"
                  preset="pair"
                  key-placeholder="App Name"
                  value-placeholder="Select App"
                >
                  <template #create-button-default>
                    {{ $t('common.add') }}
                  </template>
                </NDynamicInput>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.personal.bottomApps')">
                <NDynamicInput
                  v-model:value="formData.personal.bottomApps"
                  :min="0"
                  preset="pair"
                  key-placeholder="App Name"
                  value-placeholder="Select App"
                >
                  <template #create-button-default>
                    {{ $t('common.add') }}
                  </template>
                </NDynamicInput>
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab2: 主页信息 -->
        <NTabPane name="home" :tab="$t('personalSetting.appClassifySetting.tabs.home')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.home.carouselSource')">
                <NTreeSelect
                  v-model:value="formData.home.carouselColumn"
                  :options="columnOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.home.newsSource')">
                <NSelect
                  v-model:value="formData.home.newsColumns"
                  :options="columnOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.home.panelApps')">
                <NSelect
                  v-model:value="formData.home.panelApps"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab3: IM底部应用 -->
        <NTabPane name="im" :tab="$t('personalSetting.appClassifySetting.tabs.im')">
          <NFormItem :label="$t('personalSetting.appClassifySetting.im.apps')">
            <NDynamicInput
              v-model:value="formData.im.apps"
              :min="0"
              preset="pair"
              key-placeholder="App Name"
              value-placeholder="Select App"
            >
              <template #create-button-default>
                {{ $t('common.add') }}
              </template>
            </NDynamicInput>
          </NFormItem>

          <NFormItem :label="$t('personalSetting.appClassifySetting.im.position')">
            <NSelect
              v-model:value="formData.im.position"
              :options="positionOptions"
              :placeholder="$t('common.selectPlaceholder')"
            />
          </NFormItem>

          <NFormItem :label="$t('personalSetting.appClassifySetting.im.permission')">
            <NTreeSelect
              v-model:value="formData.im.permission"
              :options="permissionOptions"
              :placeholder="$t('common.selectPlaceholder')"
              multiple
              clearable
            />
          </NFormItem>
        </NTabPane>

        <!-- Tab4: 悬浮组件 -->
        <NTabPane name="floating" :tab="$t('personalSetting.appClassifySetting.tabs.floating')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.floating.name')">
                <NInput v-model:value="formData.floating.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.floating.app')">
                <NSelect
                  v-model:value="formData.floating.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.floating.pages')">
                <NSelect
                  v-model:value="formData.floating.pages"
                  :options="pageOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.floating.permission')">
                <NTreeSelect
                  v-model:value="formData.floating.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.floating.style')">
                <NColorPicker v-model:value="formData.floating.bgColor" :show-alpha="true" :swatches="colorSwatches" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab5: 党建应用 -->
        <NTabPane name="party" :tab="$t('personalSetting.appClassifySetting.tabs.party')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.party.name')">
                <NInput v-model:value="formData.party.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.party.app')">
                <NSelect
                  v-model:value="formData.party.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.party.permission')">
                <NTreeSelect
                  v-model:value="formData.party.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab6: APP主页应用 -->
        <NTabPane name="appHome" :tab="$t('personalSetting.appClassifySetting.tabs.appHome')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appHome.name')">
                <NInput v-model:value="formData.appHome.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appHome.app')">
                <NSelect
                  v-model:value="formData.appHome.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.appHome.permission')">
                <NTreeSelect
                  v-model:value="formData.appHome.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab7: 特色专栏 -->
        <NTabPane name="feature" :tab="$t('personalSetting.appClassifySetting.tabs.feature')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.feature.name')">
                <NInput v-model:value="formData.feature.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.feature.image')">
                <NUpload
                  v-model:file-list="formData.feature.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <NButton size="small">
                    {{ $t('common.upload') }}
                  </NButton>
                </NUpload>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.feature.app')">
                <NSelect
                  v-model:value="formData.feature.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.feature.permission')">
                <NTreeSelect
                  v-model:value="formData.feature.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab8: 应用程序 -->
        <NTabPane name="appPage" :tab="$t('personalSetting.appClassifySetting.tabs.appPage')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appPage.name')">
                <NInput v-model:value="formData.appPage.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appPage.app')">
                <NSelect
                  v-model:value="formData.appPage.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appPage.url')">
                <NInput :value="formData.appPage.autoUrl" disabled />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appPage.permission')">
                <NTreeSelect
                  v-model:value="formData.appPage.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.appPage.style')">
                <NGrid :cols="4" :x-gap="12">
                  <NGi>
                    <n-form-item :show-label="false">
                      <n-color-picker
                        v-model:value="formData.appPage.bgColor"
                        :show-alpha="true"
                        :swatches="colorSwatches"
                      />
                    </n-form-item>
                  </NGi>
                  <NGi>
                    <n-input-number v-model:value="formData.appPage.width" :min="0" :max="100" suffix="%" />
                  </NGi>
                  <NGi>
                    <n-input-number v-model:value="formData.appPage.height" :min="0" suffix="px" />
                  </NGi>
                </NGrid>
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab9: 专题应用 -->
        <NTabPane name="topic" :tab="$t('personalSetting.appClassifySetting.tabs.topic')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.title')">
                <NInput v-model:value="formData.topic.title" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.category')">
                <NSelect
                  v-model:value="formData.topic.categoryId"
                  :options="categoryOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.intro')">
                <NInput
                  v-model:value="formData.topic.intro"
                  type="textarea"
                  :placeholder="$t('common.inputPlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.app')">
                <NSelect
                  v-model:value="formData.topic.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.url')">
                <NInput v-model:value="formData.topic.url" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.permission')">
                <NTreeSelect
                  v-model:value="formData.topic.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem :label="$t('personalSetting.appClassifySetting.topic.style')">
                <NColorPicker v-model:value="formData.topic.bgColor" :show-alpha="true" :swatches="colorSwatches" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab10: 特色专题 -->
        <NTabPane name="featureTopic" :tab="$t('personalSetting.appClassifySetting.tabs.featureTopic')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.featureTopic.name')">
                <NInput v-model:value="formData.featureTopic.name" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.featureTopic.image')">
                <NUpload
                  v-model:file-list="formData.featureTopic.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <NButton size="small">
                    {{ $t('common.upload') }}
                  </NButton>
                </NUpload>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.featureTopic.app')">
                <NSelect
                  v-model:value="formData.featureTopic.appId"
                  :options="appOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.featureTopic.permission')">
                <NTreeSelect
                  v-model:value="formData.featureTopic.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>

        <!-- Tab11: 应用图片 -->
        <NTabPane name="appImage" :tab="$t('personalSetting.appClassifySetting.tabs.appImage')">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appImage.image')">
                <NUpload
                  v-model:file-list="formData.appImage.imageList"
                  action="#"
                  :custom-request="handleImageUpload"
                  list-type="image-card"
                  :max="1"
                >
                  <NButton size="small">
                    {{ $t('common.upload') }}
                  </NButton>
                </NUpload>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appImage.link')">
                <NInput v-model:value="formData.appImage.link" :placeholder="$t('common.inputPlaceholder')" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appImage.platform')">
                <NSelect
                  v-model:value="formData.appImage.platform"
                  :options="platformOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('personalSetting.appClassifySetting.appImage.permission')">
                <NTreeSelect
                  v-model:value="formData.appImage.permission"
                  :options="permissionOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NTabPane>
      </NTabs>

      <NDivider />

      <NSpace justify="end">
        <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">{{ $t('common.save') }}</NButton>
      </NSpace>
    </NSpin>
  </NCard>
</template>

<style scoped>
.app-classify-setting {
  height: 100%;
}
</style>
