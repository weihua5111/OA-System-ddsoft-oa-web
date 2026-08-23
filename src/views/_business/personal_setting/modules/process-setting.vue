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
import { ref, reactive, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NInputNumber,
  NSelect,
  NInput,
  NButton,
  NSwitch,
  NSpace,
  NText,
  NDivider
} from 'naive-ui';
import setSystemApi from '@/service/api/system/setSystem';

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
  { label: '专用阅读器', value: 2 },
  { label: 'wps桌面', value: 3 },
  { label: 'wps协同', value: 4 }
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
 * 保存附件插件配置到localStorage
 */
function saveFlowAttachmentToLocalStorage() {
  const flowAttachment: Record<string, any> = {};
  flowAttachment.plugInWith = readPlugIn.plugInWith;
  flowAttachment.plugInWithUrl = readPlugIn.plugInWithUrl;
  flowAttachment.plugInWithPost = readPlugIn.plugInWithPost;
  flowAttachment.plugInWithFileUrl = readPlugIn.plugInWithFileUrl;
  flowAttachment.perview = editPlugIn.perview;
  flowAttachment.perviewUrl = editPlugIn.perviewUrl;
  flowAttachment.perviewPost = editPlugIn.perviewPost;
  flowAttachment.perviewFileUrl = editPlugIn.perviewFileUrl;
  localStorage.setItem('flowAttachment', JSON.stringify(flowAttachment));
}

/**
 * 保存宽度设置
 */
async function onSaveWidth(field: 'indexWith' | 'headWith' | 'flowWith' | 'formWith' | 'publicFileWith' | 'relatedDataWith' | 'opinionWith') {
  saving.value = true;
  try {
    const params: Record<string, any> = {
      id: '1'
    };
    params[field] = widthSettings[field] == null ? 0 : widthSettings[field];

    await setSystemApi.updateInfo(params);
    saveFlowAttachmentToLocalStorage();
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
      id: '1',
      plugInWith: readPlugIn.plugInWith == null ? 1 : readPlugIn.plugInWith,
      plugInWithUrl: removeHttpPrefix(readPlugIn.plugInWithUrl),
      plugInWithPost: readPlugIn.plugInWithPost == null ? '' : readPlugIn.plugInWithPost,
      plugInWithFileUrl: removeHttpPrefix(readPlugIn.plugInWithFileUrl)
    };

    await setSystemApi.updateInfo(params);
    saveFlowAttachmentToLocalStorage();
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
      id: '1',
      perview: editPlugIn.perview == null ? 1 : editPlugIn.perview,
      perviewUrl: removeHttpPrefix(editPlugIn.perviewUrl),
      perviewPost: editPlugIn.perviewPost == null ? '' : editPlugIn.perviewPost,
      perviewFileUrl: removeHttpPrefix(editPlugIn.perviewFileUrl)
    };

    await setSystemApi.updateInfo(params);
    saveFlowAttachmentToLocalStorage();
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
      id: '1',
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
      id: '1',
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
  <NCard title="流程详情界面设置" :bordered="false" class="process-card">
    <NForm
      :label-col="{ xs: { span: 24 }, sm: { span: 6 }, md: { span: 5 }, lg: { span: 4 }, xl: { span: 3 }, xxl: { span: 2 } }"
      :wrapper-col="{ xs: { span: 24 }, sm: { span: 16 }, md: { span: 16 }, lg: { span: 12 }, xl: { span: 12 }, xxl: { span: 18 } }"
      labelPlacement="left"
    >
      <!-- 流程整体宽度 -->
      <NFormItem label="流程整体宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.indexWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('indexWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 流程头宽度 -->
      <NFormItem label="流程头宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.headWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('headWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 步骤条宽度 -->
      <NFormItem label="步骤条宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.flowWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('flowWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 表单区宽度 -->
      <NFormItem label="表单区宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.formWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('formWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 公共附件宽度 -->
      <NFormItem label="公共附件宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.publicFileWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('publicFileWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 相关数据宽度 -->
      <NFormItem label="相关数据宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.relatedDataWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('relatedDataWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <!-- 意见区宽度 -->
      <NFormItem label="意见区宽度">
        <NSpace align="center">
          <NInputNumber
            v-model:value="widthSettings.opinionWith"
            :min="0"
            :precision="0"
            :show-button="false"
            style="width: 100px"
          />
          <span style="color: #999; margin-left: 4px">px</span>
          <NButton type="primary" size="small" :loading="saving" @click="onSaveWidth('opinionWith')">保存</NButton>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- 附件阅读插件 -->
      <NFormItem label="附件阅读插件">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NSelect
              v-model:value="readPlugIn.plugInWith"
              :options="plugInOptions"
              style="width: 120px"
            />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveReadPlugIn">保存</NButton>
          </NSpace>
          <NSpace v-if="readPlugIn.plugInWith === 1 || readPlugIn.plugInWith === 2" align="center" style="margin-top: 12px">
            <NText>配置地址：</NText>
            <NInput v-model:value="readPlugIn.plugInWithUrl" placeholder="请输入配置地址" style="width: 130px" />
            <NText>端口号：</NText>
            <NInput v-model:value="readPlugIn.plugInWithPost" placeholder="请输入端口号" style="width: 80px" />
            <NText>文件来源地址：</NText>
            <NInput v-model:value="readPlugIn.plugInWithFileUrl" placeholder="请输入文件来源地址" style="width: 200px" />
          </NSpace>
        </NSpace>
      </NFormItem>

      <!-- 附件编辑插件 -->
      <NFormItem label="附件编辑插件">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NSelect
              v-model:value="editPlugIn.perview"
              :options="plugInOptions"
              style="width: 120px"
            />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveEditPlugIn">保存</NButton>
          </NSpace>
          <NSpace v-if="editPlugIn.perview === 1 || editPlugIn.perview === 2" align="center" style="margin-top: 12px">
            <NText>配置地址：</NText>
            <NInput v-model:value="editPlugIn.perviewUrl" placeholder="请输入配置地址" style="width: 130px" />
            <NText>端口号：</NText>
            <NInput v-model:value="editPlugIn.perviewPost" placeholder="请输入端口号" style="width: 80px" />
            <NText>文件来源地址：</NText>
            <NInput v-model:value="editPlugIn.perviewFileUrl" placeholder="请输入文件来源地址" style="width: 200px" />
          </NSpace>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- WPS协同配置 -->
      <NFormItem label="WPS协同配置">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center" wrap>
            <NText>appid：</NText>
            <NInput v-model:value="wpsConfig.appid" placeholder="请输入appid" style="width: 200px" />
            <NText>appkey：</NText>
            <NInput v-model:value="wpsConfig.appkey" placeholder="请输入appkey" style="width: 200px" />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 8px">
            <NText>wps下载地址：</NText>
            <NInput v-model:value="wpsConfig.downloadHost" placeholder="请输入wps下载地址" style="width: 200px" />
            <NText>wps原生地址：</NText>
            <NInput v-model:value="wpsConfig.domain" placeholder="请输入wps原生地址" style="width: 200px" />
          </NSpace>
          <NSpace align="center" style="margin-top: 8px">
            <NText>加密规则：</NText>
            <NInput v-model:value="wpsConfig.modifier" placeholder="请输入加密规则" style="width: 200px" />
            <NButton type="primary" size="small" :loading="saving" @click="onSaveWpsConfig">保存</NButton>
          </NSpace>
        </NSpace>
      </NFormItem>

      <NDivider />

      <!-- 文件服务器配置 -->
      <NFormItem label="文件服务器">
        <NSpace align="center" vertical style="width: 100%">
          <NSpace align="center">
            <NText>启用独立文件服务器</NText>
            <NSwitch v-model:value="fileServer.fileServerFlag" />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 12px">
            <NText>IP：</NText>
            <NInput v-model:value="fileServer.fileServerIp" placeholder="输入独立文件服务器IP" style="width: 200px" />
            <NText>端口：</NText>
            <NInput v-model:value="fileServer.fileServerPort" placeholder="端口（如有）" style="width: 100px" />
          </NSpace>
          <NSpace align="center" wrap style="margin-top: 8px">
            <NText>存放路径1：</NText>
            <NInput v-model:value="fileServer.fileServerRouteOne" placeholder="存放路径1" style="width: 200px" />
            <NText>存放路径2：</NText>
            <NInput v-model:value="fileServer.fileServerRouteTwo" placeholder="存放路径2" style="width: 200px" />
            <NText>存放路径3：</NText>
            <NInput v-model:value="fileServer.fileServerRouteThree" placeholder="存放路径3" style="width: 200px" />
          </NSpace>
          <NSpace align="center" style="margin-top: 8px">
            <NButton type="primary" size="small" :loading="saving" @click="onSaveFileServer">保存</NButton>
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
