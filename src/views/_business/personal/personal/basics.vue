<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NUpload
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchGetAppVersion,
  fetchGetApplicationList,
  fetchGetCarouselList,
  fetchGetMenuTypeList,
  fetchGetRegisterSettings,
  fetchGetSystemConfig,
  fetchSaveAppVersion,
  fetchSaveBasicsConfig,
  fetchSaveRegisterSettings,
  fetchSetDefaultMenu
} from '@/service/api/system/personal-setting';
import type {
  AppVersion,
  Application,
  Carousel,
  HomeLogoItem,
  MenuType,
  NavigationItem,
  RegisterSettings,
  SystemConfig
} from '@/types/api/personal-setting';

defineOptions({ name: 'BasicsSettings' });

// Logo列表
const homeLogoList = ref<HomeLogoItem[]>([]);
// 导航配置项
const navigationItemList = ref<NavigationItem[]>([]);
/**
 * 历史 watermarkShowContent 后端为 JSON 字符串，模板 NCheckboxGroup 却按数组双向绑定；
 * 本地放宽该字段为 any 以通过模板类型检查，不改变运行时取值与提交序列化逻辑。
 */
type BasicsSystemConfig = Omit<SystemConfig, 'watermarkShowContent'> & {
  watermarkShowContent?: any;
};
// 系统配置
const systemConfig = ref<BasicsSystemConfig>({});
// 菜单类型列表
const menuTypeList = ref<MenuType[]>([]);
const selectedDefaultMenuId = ref<string | number>('');
// 登录注册配置
const registerSettings = ref<RegisterSettings>({});
const departmentName = ref('');
// APP版本配置
const appVersion = ref<AppVersion>({});
// 轮播图列表
const carouselList = ref<Carousel[]>([]);
// 应用列表
const applicationList = ref<Application[]>([]);

// 加载状态
const loading = ref(false);
const saving = ref(false);

// 水印预设颜色
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)'
];

// 水印显示内容选项
const watermarkContentOptions = [
  { label: '姓名', value: 'name' },
  { label: '部门', value: 'dept' },
  { label: '工号', value: 'no' },
  { label: '公司', value: 'company' },
  { label: '手机', value: 'phone' }
];

// 默认首页布局选项
const homeLayoutOptions = [
  { label: '顶部菜单布局', value: '/HomeTop' },
  { label: '左侧菜单布局', value: '/panelHomeLeft' },
  { label: '顶部+左侧菜单布局', value: '/panelHomeTopLeft' },
  { label: '标准首页布局', value: '/panelHome' },
  { label: '自定义首页布局', value: '/layoutHome' }
];

// 同时登录限制
const loginLimitOptions = [
  { label: '1台', value: 1 },
  { label: '2台', value: 2 },
  { label: '3台', value: 3 },
  { label: '4台', value: 4 },
  { label: '5台', value: 5 }
];

// 注册方式选项
const regMethodOptions = [
  { label: '手机', value: 'phone' },
  { label: '微信', value: 'wechat' }
];

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');

function openImagePreview(src: string) {
  previewImage.value = src;
  previewVisible.value = true;
}

// 上传Logo
function handleLogoUpload(options: { file: File; fileList: UploadFileInfo[] }, index: number, type: 'home' | 'app') {
  const { file } = options;
  // TODO: 调用文件上传接口
}

// 删除Logo
function deleteLogo(index: number, type: 'home' | 'app') {
  if (type === 'home') {
    homeLogoList.value[index].filePath = '';
  } else {
    homeLogoList.value[index].mobileFilepath = '';
  }
}

// 添加Logo项
function addHomeLogoList(index: number) {
  homeLogoList.value.splice(index + 1, 0, {
    userList: '[]',
    deptList: '[]',
    roleList: '[]'
  });
}

// 删除Logo项
function delHomeLogoList(index: number) {
  homeLogoList.value.splice(index, 1);
}

// 添加导航项
function addNavigationItem(index: number) {
  navigationItemList.value.splice(index + 1, 0, {
    itemName: '',
    itemLink: '',
    itemFlag: true,
    sortOrder: index + 2
  });
}

// 删除导航项
function delNavigationItem(index: number) {
  navigationItemList.value.splice(index, 1);
}

// 加载所有数据
async function loadAllData() {
  loading.value = true;
  try {
    const [configRes, menuTypeRes, regRes, appVerRes, carouselRes, appListRes] = await Promise.allSettled([
      fetchGetSystemConfig(),
      fetchGetMenuTypeList(),
      fetchGetRegisterSettings(),
      fetchGetAppVersion(),
      fetchGetCarouselList({ pageNo: 1, pageSize: 99 }),
      fetchGetApplicationList()
    ]);

    if (configRes.status === 'fulfilled' && configRes.value.data) {
      // API 泛型为 defs.flowengine.SystemConfig（嵌套列表字段为宽松 {}），边界收敛到本页本地类型
      const configData = configRes.value.data as unknown as SystemConfig;
      systemConfig.value = configData;
      if (configData.homeLogoList) {
        homeLogoList.value = configData.homeLogoList;
      }
      if (configData.navigationItemList) {
        navigationItemList.value = configData.navigationItemList;
      }
    }

    if (menuTypeRes.status === 'fulfilled' && menuTypeRes.value.data) {
      // 菜单类型接口声明为 Record<string, unknown>[]，按本页 MenuType 结构收敛
      menuTypeList.value = menuTypeRes.value.data as unknown as MenuType[];
      const defaultMenu = menuTypeList.value.find(m => m.choose === '1');
      if (defaultMenu) {
        selectedDefaultMenuId.value = defaultMenu.id;
      }
    }

    if (regRes.status === 'fulfilled' && regRes.value.data) {
      registerSettings.value = regRes.value.data;
    }

    if (appVerRes.status === 'fulfilled' && appVerRes.value.data) {
      appVersion.value = appVerRes.value.data;
    }

    if (carouselRes.status === 'fulfilled' && carouselRes.value.data) {
      carouselList.value = carouselRes.value.data;
    }

    if (appListRes.status === 'fulfilled' && appListRes.value.data) {
      applicationList.value = appListRes.value.data;
    }
  } finally {
    loading.value = false;
  }
}

// 保存基础设置
async function onSaveBasics() {
  saving.value = true;
  try {
    const params: Record<string, unknown> = {
      id: systemConfig.value.id,
      isDefault: systemConfig.value.isDefault === '1' ? '1' : '0',
      defaultPassword: systemConfig.value.defaultPassword,
      forceModifyFlag: systemConfig.value.forceModifyFlag,
      isEnableWatermark: systemConfig.value.isEnableWatermark,
      watermarkType: systemConfig.value.watermarkType || 'visible',
      watermarkTransparent: systemConfig.value.watermarkTransparent,
      watermarkShowContent: JSON.stringify(systemConfig.value.watermarkShowContent || []),
      invisibleWatermarkMode: systemConfig.value.invisibleWatermarkMode || 1,
      maxConcurrentLogins: systemConfig.value.maxConcurrentLogins || 3,
      defaultHomeLayout: systemConfig.value.defaultHomeLayout || '/HomeTop',
      loginRedirectRoute: systemConfig.value.loginRedirectRoute || '',
      homeLogoList: homeLogoList.value.map(item => ({
        filePath: item.filePath,
        mobileFilepath: item.mobileFilepath,
        userList: typeof item.userList === 'string' ? item.userList : JSON.stringify(item.userList),
        deptList: typeof item.deptList === 'string' ? item.deptList : JSON.stringify(item.deptList),
        roleList: typeof item.roleList === 'string' ? item.roleList : JSON.stringify(item.roleList)
      })),
      navigationItemList: navigationItemList.value.map((item, i) => ({
        id: item.id || '',
        itemName: item.itemName,
        itemLink: item.itemLink,
        itemFlag: item.itemFlag ? '1' : '0',
        sortOrder: i + 1
      }))
    };

    await fetchSaveBasicsConfig(params);
    window.$message?.success('基础设置保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存默认菜单
async function onSaveDefaultMenu() {
  if (!selectedDefaultMenuId.value) {
    window.$message?.warning('请选择默认菜单');
    return;
  }
  try {
    await fetchSetDefaultMenu(selectedDefaultMenuId.value);
    window.$message?.success('默认菜单设置成功');
  } catch {
    window.$message?.error('保存失败');
  }
}

// 保存登录注册配置
async function onSaveRegister() {
  saving.value = true;
  try {
    await fetchSaveRegisterSettings(registerSettings.value);
    window.$message?.success('登录注册配置保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存APP版本配置
async function onSaveAppVersion() {
  saving.value = true;
  try {
    await fetchSaveAppVersion(appVersion.value);
    window.$message?.success('APP版本配置保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NCard title="基础设置" :bordered="false" class="basics-card">
    <NCollapse default-expanded-names="['logo', 'watermark', 'system', 'app']" accordion>
      <!-- 首页Logo设置 -->
      <NCollapseItem title="首页Logo设置" name="logo">
        <div class="section-content">
          <div v-for="(item, index) in homeLogoList" :key="index" class="logo-item">
            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="首页Logo">
                  <div class="upload-box" @click="() => {}">
                    <img v-if="item.filePath" :src="item.filePath" alt="logo" class="upload-img" />
                    <div v-else class="upload-placeholder">
                      <NIcon aria-hidden="true"><i class="ant-design:plus-outlined" /></NIcon>
                      <span>上传</span>
                    </div>
                    <div v-if="item.filePath" class="upload-mask">
                      <NButton text @click.stop="openImagePreview(item.filePath!)">
                        <NIcon aria-hidden="true"><i class="ant-design:eye-outlined" /></NIcon>
                      </NButton>
                      <NButton text @click.stop="deleteLogo(index, 'home')">
                        <NIcon aria-hidden="true"><i class="ant-design:delete-outlined" /></NIcon>
                      </NButton>
                    </div>
                  </div>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="移动端Logo">
                  <div class="upload-box" @click="() => {}">
                    <img v-if="item.mobileFilepath" :src="item.mobileFilepath" alt="logo" class="upload-img" />
                    <div v-else class="upload-placeholder">
                      <NIcon aria-hidden="true"><i class="ant-design:plus-outlined" /></NIcon>
                      <span>上传</span>
                    </div>
                    <div v-if="item.mobileFilepath" class="upload-mask">
                      <NButton text @click.stop="openImagePreview(item.mobileFilepath!)">
                        <NIcon aria-hidden="true"><i class="ant-design:eye-outlined" /></NIcon>
                      </NButton>
                      <NButton text @click.stop="deleteLogo(index, 'app')">
                        <NIcon aria-hidden="true"><i class="ant-design:delete-outlined" /></NIcon>
                      </NButton>
                    </div>
                  </div>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="操作">
                  <NSpace>
                    <NButton size="small" type="primary" ghost @click="addHomeLogoList(index)">
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ant-design:plus-outlined" /></NIcon>
                      </template>
                      新增
                    </NButton>
                    <NButton
                      v-if="homeLogoList.length > 1"
                      size="small"
                      type="error"
                      ghost
                      @click="delHomeLogoList(index)"
                    >
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="ant-design:minus-outlined" /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
          <div class="section-footer">
            <NButton type="primary" :loading="saving" @click="onSaveBasics">保存Logo设置</NButton>
          </div>
        </div>
      </NCollapseItem>

      <!-- 导航配置项 -->
      <NCollapseItem title="导航配置项" name="nav">
        <div class="section-content">
          <div v-for="(item, index) in navigationItemList" :key="index" class="nav-item">
            <NGrid :cols="4" :x-gap="12" align="center">
              <NGi>
                <NFormItem label="启用" :show-feedback="false">
                  <NSwitch v-model:value="item.itemFlag" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="配置项名称" :show-feedback="false">
                  <NInput v-model:value="item.itemName" placeholder="如：在线客服" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="链接地址" :show-feedback="false">
                  <NInput v-model:value="item.itemLink" placeholder="输入链接" />
                </NFormItem>
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" @click="addNavigationItem(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="ant-design:plus-outlined" /></NIcon>
                    </template>
                  </NButton>
                  <NButton
                    v-if="navigationItemList.length > 1"
                    size="small"
                    type="error"
                    @click="delNavigationItem(index)"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="ant-design:minus-outlined" /></NIcon>
                    </template>
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
          <div class="section-footer">
            <NButton type="primary" :loading="saving" @click="onSaveBasics">保存导航配置</NButton>
          </div>
        </div>
      </NCollapseItem>

      <!-- 水印设置 -->
      <NCollapseItem title="水印设置" name="watermark">
        <div class="section-content">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="水印开关">
                <NSwitch v-model:value="systemConfig.isEnableWatermark" checked-value="1" unchecked-value="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem v-if="systemConfig.isEnableWatermark === '1'" label="水印类型">
                <NSelect
                  v-model:value="systemConfig.watermarkType"
                  :options="[
                    { label: '可见水印', value: 'visible' },
                    { label: '隐形水印', value: 'invisible' }
                  ]"
                  placeholder="请选择水印类型"
                />
              </NFormItem>
            </NGi>
          </NGrid>
          <NGrid v-if="systemConfig.isEnableWatermark === '1'" :cols="2" :x-gap="16">
            <NGi v-if="systemConfig.watermarkType === 'visible'">
              <NFormItem label="文字颜色">
                <NColorPicker
                  v-model:value="systemConfig.watermarkTransparent"
                  :swatches="predefineColors"
                  :show-alpha="true"
                  :modes="['hex', 'rgb', 'hsl']"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="systemConfig.watermarkType === 'invisible'">
              <NFormItem label="隐形模式">
                <NSelect
                  v-model:value="systemConfig.invisibleWatermarkMode"
                  :options="[
                    { label: '极低透明度', value: 1 },
                    { label: 'Canvas频域', value: 2 },
                    { label: '混合模式', value: 3 }
                  ]"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示内容">
                <NCheckboxGroup v-model:value="systemConfig.watermarkShowContent">
                  <NSpace>
                    <NCheckbox value="name" label="姓名" />
                    <NCheckbox value="dept" label="部门" />
                    <NCheckbox value="no" label="工号" />
                    <NCheckbox value="company" label="公司" />
                    <NCheckbox value="phone" label="手机" />
                  </NSpace>
                </NCheckboxGroup>
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="section-footer">
            <NButton type="primary" :loading="saving" @click="onSaveBasics">保存水印设置</NButton>
          </div>
        </div>
      </NCollapseItem>

      <!-- 系统设置 -->
      <NCollapseItem title="系统设置" name="system">
        <div class="section-content">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="同时登录限制">
                <NInputNumber
                  v-model:value="systemConfig.maxConcurrentLogins"
                  :min="1"
                  :max="10"
                  placeholder="默认为3"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="默认菜单">
                <NSelect
                  v-model:value="selectedDefaultMenuId"
                  :options="menuTypeList.map(m => ({ label: m.name, value: m.id }))"
                  placeholder="请选择默认菜单"
                  clearable
                  @update:value="() => {}"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="首页布局">
                <NSelect
                  v-model:value="systemConfig.defaultHomeLayout"
                  :options="homeLayoutOptions"
                  placeholder="请选择首页布局"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="默认主页">
                <NInput
                  v-model:value="systemConfig.loginRedirectRoute"
                  placeholder="输入默认主页路由，如 /dashboard"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="统一默认密码">
                <NSpace>
                  <NSwitch v-model:value="systemConfig.isDefault" checked-value="1" unchecked-value="0" />
                  <NInput
                    v-model:value="systemConfig.defaultPassword"
                    placeholder="默认密码"
                    style="width: 160px"
                    clearable
                  />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="强制修改密码">
                <NRadioGroup v-model:value="systemConfig.forceModifyFlag">
                  <NSpace>
                    <NRadio value="1">是</NRadio>
                    <NRadio value="2">否</NRadio>
                  </NSpace>
                </NRadioGroup>
              </NFormItem>
            </NGi>
          </NGrid>
          <NSpace>
            <NButton type="primary" :loading="saving" @click="onSaveBasics">保存系统配置</NButton>
            <NButton type="info" @click="onSaveDefaultMenu">保存默认菜单</NButton>
          </NSpace>
        </div>
      </NCollapseItem>

      <!-- 登录页面设置 -->
      <NCollapseItem title="登录页面设置" name="login">
        <div class="section-content">
          <NAlert type="info" :show-icon="true" class="mb-16px">配置用户登录页面的注册方式、微信登录等信息</NAlert>
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="注册与手机登录集成">
                <NSwitch
                  v-model:value="registerSettings.registrationAndMobileLogin"
                  :checked-value="1"
                  :unchecked-value="0"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示注册账号">
                <NSwitch
                  v-model:value="registerSettings.isLoginPageShowRegister"
                  :checked-value="1"
                  :unchecked-value="0"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="默认注册方式">
                <NSelect
                  v-model:value="registerSettings.defaultRegistrationMethod"
                  :options="regMethodOptions"
                  multiple
                  placeholder="请选择"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="注册后跳转URL">
                <NInput v-model:value="registerSettings.url" placeholder="输入新用户注册后跳转地址" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信登录APPID">
                <NInput v-model:value="registerSettings.wxAppId" placeholder="微信登录APPID" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信登录AppSecret">
                <NInput v-model:value="registerSettings.wxAppSecret" placeholder="微信登录AppSecret" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信登录回调地址">
                <NInput v-model:value="registerSettings.wxCallBack" placeholder="微信登录回调地址" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="手机号绑定">
                <NSpace vertical>
                  <NSwitch
                    v-model:value="registerSettings.displayBoundPhone"
                    :checked-value="1"
                    :unchecked-value="0"
                    size="small"
                  >
                    <template #checked>显示手机号绑定</template>
                    <template #unchecked>不显示手机号绑定</template>
                  </NSwitch>
                  <NSwitch
                    v-model:value="registerSettings.displayUnbindPhone"
                    :checked-value="1"
                    :unchecked-value="0"
                    size="small"
                  >
                    <template #checked>显示暂不绑定</template>
                    <template #unchecked>不显示暂不绑定</template>
                  </NSwitch>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="section-footer">
            <NButton type="primary" :loading="saving" @click="onSaveRegister">保存登录设置</NButton>
          </div>
        </div>
      </NCollapseItem>

      <!-- APP版本设置 -->
      <NCollapseItem title="APP版本设置" name="app">
        <div class="section-content">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="APP版本号">
                <NInputNumber
                  v-model:value="appVersion.appVersion"
                  :min="0"
                  :step="0.1"
                  placeholder="请输入APP版本"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="桌面版本号">
                <NInputNumber
                  v-model:value="appVersion.pcVersion"
                  :min="0"
                  :step="0.1"
                  placeholder="请输入桌面版本"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="APP更新提示">
                <NInput
                  v-model:value="appVersion.appUpdateContent"
                  type="textarea"
                  :rows="2"
                  placeholder="APP更新提示内容"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="桌面更新提示">
                <NInput
                  v-model:value="appVersion.pcUpdateContent"
                  type="textarea"
                  :rows="2"
                  placeholder="桌面版更新提示内容"
                />
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="section-footer">
            <NButton type="primary" :loading="saving" @click="onSaveAppVersion">保存版本设置</NButton>
          </div>
        </div>
      </NCollapseItem>
    </NCollapse>

    <!-- 图片预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="max-width: 800px; width: 90vw">
      <NImageGroup>
        <NImage :src="previewImage" width="100%" />
      </NImageGroup>
    </NModal>
  </NCard>
</template>

<style scoped>
.basics-card {
  max-width: 1000px;
}

.section-content {
  padding: 8px 0;
}

.section-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.logo-item {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.nav-item {
  margin-bottom: 12px;
  padding: 8px 12px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.upload-box {
  position: relative;
  width: 80px;
  height: 80px;
  border: 1px dashed var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.upload-box:hover {
  border-color: var(--n-primary-color);
}

.upload-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--n-text-color-3);
  font-size: 12px;
  gap: 4px;
}

.upload-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.2s;
  color: #fff;
}

.upload-box:hover .upload-mask {
  opacity: 1;
}

.mb-16px {
  margin-bottom: 16px;
}
</style>
