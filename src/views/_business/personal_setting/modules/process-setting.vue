<script setup lang="ts">
/**
 * 流程详情界面设置组件
 * 功能对齐j前端 Process.vue
 * - 流程宽度设置（整体、头、步骤条、表单区、公共附件、相关数据、意见区）
 * - 附件阅读插件配置
 * - 附件编辑插件配置
 * - WPS协同配置
 * - 文件服务器配置
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  NText
} from 'naive-ui';
import setSystemApi from '@/service/api/system/setSystem';
import { $t } from '@/locales';

defineOptions({ name: 'ProcessSetting' });

// ========== 状态定义 ==========

const loading = ref(false);
const saving = ref(false);

// 宽度设置
const widthSettings = reactive({
  indexWith: 0 as number, // 流程整体宽度
  headWith: 0 as number, // 流程头宽度
  flowWith: 0 as number, // 步骤条宽度
  formWith: 0 as number, // 表单区宽度
  publicFileWith: 0 as number, // 公共附件宽度
  relatedDataWith: 0 as number, // 相关数据宽度
  opinionWith: 0 as number // 意见区宽度
});

// 附件阅读插件配置
const readPlugIn = reactive({
  plugInWith: 1 as number, // 插件类型：1-onlyoffice, 2-专用阅读器, 3-wps桌面, 4-wps协同
  plugInWithUrl: '' as string, // 配置地址
  plugInWithPost: '' as string, // 端口号
  plugInWithFileUrl: '' as string // 文件来源地址
});

// 附件编辑插件配置
const editPlugIn = reactive({
  perview: 1 as number, // 插件类型：1-onlyoffice, 2-专用阅读器, 3-wps桌面, 4-wps协同
  perviewUrl: '' as string, // 配置地址
  perviewPost: '' as string, // 端口号
  perviewFileUrl: '' as string // 文件来源地址
});

// WPS协同配置
const wpsConfig = reactive({
  appid: '' as string,
  appkey: '' as string,
  downloadHost: '' as string,
  domain: '' as string,
  modifier: '' as string
});

// 文件服务器配置
const fileServer = reactive({
  fileServerFlag: false as boolean,
  fileServerIp: '' as string,
  fileServerPort: '' as string,
  fileServerRouteOne: '' as string,
  fileServerRouteTwo: '' as string,
  fileServerRouteThree: '' as string
});

// 插件类型选项
const plugInOptions = [
  { label: 'onlyoffice', value: 1 },
  { label: $t('page.personalSetting.process.text1'), value: 2 },
  { label: $t('page.personalSetting.process.text2'), value: 3 },
  { label: $t('page.personalSetting.process.text3'), value: 4 }
];

// ========== 方法定义 ==========

/**
 * 加载所有数据
 */
async function loadAllData() {
  loading.value = true;
  try {
    const res = await setSystemApi.findData();
    const data = res?.data;
    if (data) {
      // 宽度设置
      if (data.indexWith !== undefined && data.indexWith !== null) {
        widthSettings.indexWith = Number(data.indexWith);
      }
      if (data.headWith !== undefined && data.headWith !== null) {
        widthSettings.headWith = Number(data.headWith);
      }
      if (data.flowWith !== undefined && data.flowWith !== null) {
        widthSettings.flowWith = Number(data.flowWith);
      }
      if (data.formWith !== undefined && data.formWith !== null) {
        widthSettings.formWith = Number(data.formWith);
      }
      if (data.publicFileWith !== undefined && data.publicFileWith !== null) {
        widthSettings.publicFileWith = Number(data.publicFileWith);
      }
      if (data.relatedDataWith !== undefined && data.relatedDataWith !== null) {
        widthSettings.relatedDataWith = Number(data.relatedDataWith);
      }
      if (data.opinionWith !== undefined && data.opinionWith !== null) {
        widthSettings.opinionWith = Number(data.opinionWith);
      }

      // 附件阅读插件
      if (data.plugInWith !== undefined && data.plugInWith !== null) {
        readPlugIn.plugInWith = Number(data.plugInWith);
      }
      if (data.plugInWithUrl) {
        readPlugIn.plugInWithUrl = data.plugInWithUrl;
      }
      if (data.plugInWithPost) {
        readPlugIn.plugInWithPost = data.plugInWithPost;
      }
      if (data.plugInWithFileUrl) {
        readPlugIn.plugInWithFileUrl = data.plugInWithFileUrl;
      }

      // 附件编辑插件
      if (data.perview !== undefined && data.perview !== null) {
        editPlugIn.perview = Number(data.perview);
      }
      if (data.perviewUrl) {
        editPlugIn.perviewUrl = data.perviewUrl;
      }
      if (data.perviewPost) {
        editPlugIn.perviewPost = data.perviewPost;
      }
      if (data.perviewFileUrl) {
        editPlugIn.perviewFileUrl = data.perviewFileUrl;
      }

      // WPS协同配置
      if (data.appid) {
        wpsConfig.appid = data.appid;
      }
      if (data.appkey) {
        wpsConfig.appkey = data.appkey;
      }
      if (data.downloadHost) {
        wpsConfig.downloadHost = data.downloadHost;
      }
      if (data.domain) {
        wpsConfig.domain = data.domain;
      }
      if (data.modifier) {
        wpsConfig.modifier = data.modifier;
      }

      // 文件服务器配置
      if (data.fileServerFlag) {
        fileServer.fileServerFlag = data.fileServerFlag === '1' || data.fileServerFlag === true;
      }
      if (data.fileServerIp) {
        fileServer.fileServerIp = data.fileServerIp;
      }
      if (data.fileServerPort) {
        fileServer.fileServerPort = data.fileServerPort;
      }
      if (data.fileServerRouteOne) {
        fileServer.fileServerRouteOne = data.fileServerRouteOne;
      }
      if (data.fileServerRouteTwo) {
        fileServer.fileServerRouteTwo = data.fileServerRouteTwo;
      }
      if (data.fileServerRouteThree) {
        fileServer.fileServerRouteThree = data.fileServerRouteThree;
      }
    }
  } catch (error) {
    console.error('加载数据失败', error);
    window.$message?.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 处理http前缀移除
 */
function removeHttpPrefix(value: string | number | null | undefined): string {
  if (!value) return '';
  return String(value).replace(/^http:\/\//, '');
}

/**
 * 保存宽度设置
 */
async function onSaveWidth(
  field: 'indexWith' | 'headWith' | 'flowWith' | 'formWith' | 'publicFileWith' | 'relatedDataWith' | 'opinionWith'
) {
  saving.value = true;
  try {
    const params: Record<string, any> = {};
    params[field] = widthSettings[field] == null ? 0 : widthSettings[field];

    // 20261002-改造：移除 saveFlowAttachmentToLocalStorage（只写不读），附件插件配置随 updateInfo 一并保存到后端
    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 保存附件阅读插件配置
 */
async function onSaveReadPlugIn() {
  saving.value = true;
  try {
    const params = {
      plugInWith: readPlugIn.plugInWith == null ? 1 : readPlugIn.plugInWith,
      plugInWithUrl: removeHttpPrefix(readPlugIn.plugInWithUrl),
      plugInWithPost: readPlugIn.plugInWithPost == null ? '' : readPlugIn.plugInWithPost,
      plugInWithFileUrl: removeHttpPrefix(readPlugIn.plugInWithFileUrl)
    };

    // 20261002-改造：移除 saveFlowAttachmentToLocalStorage（只写不读）
    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 保存附件编辑插件配置
 */
async function onSaveEditPlugIn() {
  saving.value = true;
  try {
    const params = {
      perview: editPlugIn.perview == null ? 1 : editPlugIn.perview,
      perviewUrl: removeHttpPrefix(editPlugIn.perviewUrl),
      perviewPost: editPlugIn.perviewPost == null ? '' : editPlugIn.perviewPost,
      perviewFileUrl: removeHttpPrefix(editPlugIn.perviewFileUrl)
    };

    // 20261002-改造：移除 saveFlowAttachmentToLocalStorage（只写不读）
    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 保存WPS协同配置
 */
async function onSaveWpsConfig() {
  saving.value = true;
  try {
    const params = {
      appid: wpsConfig.appid == null ? '' : wpsConfig.appid,
      appkey: wpsConfig.appkey == null ? '' : wpsConfig.appkey,
      downloadHost: wpsConfig.downloadHost == null ? '' : wpsConfig.downloadHost,
      domain: wpsConfig.domain == null ? '' : wpsConfig.domain,
      modifier: wpsConfig.modifier == null ? '' : wpsConfig.modifier
    };

    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 保存文件服务器配置
 */
async function onSaveFileServer() {
  saving.value = true;
  try {
    const params = {
      fileServerFlag: fileServer.fileServerFlag ? '1' : '0',
      fileServerIp: fileServer.fileServerIp == null ? '' : fileServer.fileServerIp,
      fileServerPort: fileServer.fileServerPort == null ? '' : fileServer.fileServerPort,
      fileServerRouteOne: fileServer.fileServerRouteOne == null ? '' : fileServer.fileServerRouteOne,
      fileServerRouteTwo: fileServer.fileServerRouteTwo == null ? '' : fileServer.fileServerRouteTwo,
      fileServerRouteThree: fileServer.fileServerRouteThree == null ? '' : fileServer.fileServerRouteThree
    };

    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// ========== 生命周期 ==========

onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.process.text1')" :bordered="false" class="process-card">
    <NForm
      :label-col="{
        xs: { span: 24 },
        sm: { span: 6 },
        md: { span: 5 },
        lg: { span: 4 },
        xl: { span: 3 },
        xxl: { span: 2 }
      }"
      :wrapper-col="{
        xs: { span: 24 },
        sm: { span: 16 },
        md: { span: 16 },
        lg: { span: 12 },
        xl: { span: 12 },
        xxl: { span: 18 }
      }"
      label-placement="left"
    >
      <!-- 流程整体宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text2')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.indexWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('indexWith')">
            {{ $t('page.personalSetting.process.text29') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 流程头宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text3')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.headWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('headWith')">
            {{ $t('page.personalSetting.process.text30') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 步骤条宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text4')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.flowWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('flowWith')">
            {{ $t('page.personalSetting.process.text31') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 表单区宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text5')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.formWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('formWith')">
            {{ $t('page.personalSetting.process.text32') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 公共附件宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text6')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.publicFileWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('publicFileWith')">
            {{ $t('page.personalSetting.process.text33') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 相关数据宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text7')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.relatedDataWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('relatedDataWith')">
            {{ $t('page.personalSetting.process.text34') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 意见区宽度 -->
      <NFormItem :label="$t('page.personalSetting.process.text8')">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.opinionWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('opinionWith')">
            {{ $t('page.personalSetting.process.text35') }}
          </NButton>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- 附件阅读插件 -->
      <NFormItem :label="$t('page.personalSetting.process.text9')">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NSelect v-model:value="readPlugIn.plugInWith" :options="plugInOptions" style="width: 120px" />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveReadPlugIn">
              {{ $t('page.personalSetting.process.text36') }}
            </NButton>
          </NSpace>
          <NSpace
            v-if="readPlugIn.plugInWith === 1 || readPlugIn.plugInWith === 2"
            align="center"
            style="margin-top: 12px"
          >
            <NText>{{ $t('page.personalSetting.process.text37') }}</NText>
            <NInput
              v-model:value="readPlugIn.plugInWithUrl"
              :placeholder="$t('page.personalSetting.process.text10')"
              style="width: 130px"
            />
            <NText>{{ $t('page.personalSetting.process.text38') }}</NText>
            <NInput
              v-model:value="readPlugIn.plugInWithPost"
              :placeholder="$t('page.personalSetting.process.text11')"
              style="width: 80px"
            />
            <NText>{{ $t('page.personalSetting.process.text39') }}</NText>
            <NInput
              v-model:value="readPlugIn.plugInWithFileUrl"
              :placeholder="$t('page.personalSetting.process.text12')"
              style="width: 200px"
            />
          </NSpace>
        </NSpace>
      </NFormItem>

      <!-- 附件编辑插件 -->
      <NFormItem :label="$t('page.personalSetting.process.text13')">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NSelect v-model:value="editPlugIn.perview" :options="plugInOptions" style="width: 120px" />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveEditPlugIn">
              {{ $t('page.personalSetting.process.text40') }}
            </NButton>
          </NSpace>
          <NSpace v-if="editPlugIn.perview === 1 || editPlugIn.perview === 2" align="center" style="margin-top: 12px">
            <NText>{{ $t('page.personalSetting.process.text41') }}</NText>
            <NInput
              v-model:value="editPlugIn.perviewUrl"
              :placeholder="$t('page.personalSetting.process.text14')"
              style="width: 130px"
            />
            <NText>{{ $t('page.personalSetting.process.text42') }}</NText>
            <NInput
              v-model:value="editPlugIn.perviewPost"
              :placeholder="$t('page.personalSetting.process.text15')"
              style="width: 80px"
            />
            <NText>{{ $t('page.personalSetting.process.text43') }}</NText>
            <NInput
              v-model:value="editPlugIn.perviewFileUrl"
              :placeholder="$t('page.personalSetting.process.text16')"
              style="width: 200px"
            />
          </NSpace>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- WPS协同配置 -->
      <NFormItem :label="$t('page.personalSetting.process.text17')">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center" wrap>
            <NText>appid：</NText>
            <NInput
              v-model:value="wpsConfig.appid"
              :placeholder="$t('page.personalSetting.process.text18')"
              style="width: 200px"
            />
            <NText>appkey：</NText>
            <NInput
              v-model:value="wpsConfig.appkey"
              :placeholder="$t('page.personalSetting.process.text19')"
              style="width: 200px"
            />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 8px">
            <NText>{{ $t('page.personalSetting.process.text44') }}</NText>
            <NInput
              v-model:value="wpsConfig.downloadHost"
              :placeholder="$t('page.personalSetting.process.text20')"
              style="width: 200px"
            />
            <NText>{{ $t('page.personalSetting.process.text45') }}</NText>
            <NInput
              v-model:value="wpsConfig.domain"
              :placeholder="$t('page.personalSetting.process.text21')"
              style="width: 200px"
            />
          </NSpace>
          <NSpace align="center" style="margin-top: 8px">
            <NText>{{ $t('page.personalSetting.process.text46') }}</NText>
            <NInput
              v-model:value="wpsConfig.modifier"
              :placeholder="$t('page.personalSetting.process.text22')"
              style="width: 200px"
            />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveWpsConfig">
              {{ $t('page.personalSetting.process.text47') }}
            </NButton>
          </NSpace>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- 文件服务器配置 -->
      <NFormItem :label="$t('page.personalSetting.process.text23')">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NText>{{ $t('page.personalSetting.process.text48') }}</NText>
            <NSwitch v-model:value="fileServer.fileServerFlag" />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 12px">
            <NText>IP：</NText>
            <NInput
              v-model:value="fileServer.fileServerIp"
              :placeholder="$t('page.personalSetting.process.text24')"
              style="width: 200px"
            />
            <NText>{{ $t('page.personalSetting.process.text49') }}</NText>
            <NInput
              v-model:value="fileServer.fileServerPort"
              :placeholder="$t('page.personalSetting.process.text25')"
              style="width: 100px"
            />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 8px">
            <NText>{{ $t('page.personalSetting.process.text50') }}</NText>
            <NInput
              v-model:value="fileServer.fileServerRouteOne"
              :placeholder="$t('page.personalSetting.process.text26')"
              style="width: 200px"
            />
            <NText>{{ $t('page.personalSetting.process.text51') }}</NText>
            <NInput
              v-model:value="fileServer.fileServerRouteTwo"
              :placeholder="$t('page.personalSetting.process.text27')"
              style="width: 200px"
            />
            <NText>{{ $t('page.personalSetting.process.text52') }}</NText>
            <NInput
              v-model:value="fileServer.fileServerRouteThree"
              :placeholder="$t('page.personalSetting.process.text28')"
              style="width: 200px"
            />
          </NSpace>
          <NSpace align="center" style="margin-top: 8px">
            <NButton type="primary" size="small" :loading="saving" @click="onSaveFileServer">
              {{ $t('page.personalSetting.process.text53') }}
            </NButton>
          </NSpace>
        </NSpace>
      </NFormItem>
    </NForm>
  </NCard>
</template>

<style scoped>
.process-card {
  max-width: 1200px;
}

:deep(.n-form-item) {
  min-height: auto;
}
</style>
