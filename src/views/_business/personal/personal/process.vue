<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch
} from 'naive-ui';
import { fetchGetProcessConfig, fetchSaveProcessConfig } from '@/service/api/system/personal-setting';
import type { ProcessConfig } from '@/types/api/personal-setting';

defineOptions({ name: 'ProcessSettings' });

const data = ref<ProcessConfig>({});
const loading = ref(false);
const saving = ref(false);

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetProcessConfig();
    if (res.data) {
      data.value = res.data;
    }
  } finally {
    loading.value = false;
  }
}

async function onSaveProcessWidth(field: string) {
  saving.value = true;
  try {
    await fetchSaveProcessConfig({
      id: data.value.id || '1',
      [field]: data.value[field as keyof ProcessConfig]
    } as unknown as Parameters<typeof fetchSaveProcessConfig>[0]);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSavePlugInWith() {
  saving.value = true;
  try {
    await fetchSaveProcessConfig({
      id: data.value.id || '1',
      plugInWith: data.value.plugInWith,
      plugInWithUrl: data.value.plugInWithUrl?.replace('http://', ''),
      plugInWithPost: data.value.plugInWithPost,
      plugInWithFileUrl: data.value.plugInWithFileUrl?.replace('http://', '')
    } as unknown as Parameters<typeof fetchSaveProcessConfig>[0]);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSavePerview() {
  saving.value = true;
  try {
    await fetchSaveProcessConfig({
      id: data.value.id || '1',
      perview: data.value.perview,
      perviewUrl: data.value.perviewUrl?.replace('http://', ''),
      perviewPost: data.value.perviewPost,
      perviewFileUrl: data.value.perviewFileUrl?.replace('http://', '')
    } as unknown as Parameters<typeof fetchSaveProcessConfig>[0]);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveWps() {
  saving.value = true;
  try {
    await fetchSaveProcessConfig({
      id: data.value.id || '1',
      appid: data.value.appid,
      appkey: data.value.appkey,
      downloadHost: data.value.downloadHost,
      domain: data.value.domain,
      modifier: data.value.modifier
    } as unknown as Parameters<typeof fetchSaveProcessConfig>[0]);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveFileServer() {
  saving.value = true;
  try {
    await fetchSaveProcessConfig({
      id: data.value.id || '1',
      fileServerFlag: data.value.fileServerFlag,
      fileServerIp: data.value.fileServerIp,
      fileServerPort: data.value.fileServerPort,
      fileServerRouteOne: data.value.fileServerRouteOne,
      fileServerRouteTwo: data.value.fileServerRouteTwo,
      fileServerRouteThree: data.value.fileServerRouteThree
    } as unknown as Parameters<typeof fetchSaveProcessConfig>[0]);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NCard title="流程详情界面设置" :bordered="false" class="process-card">
    <NCollapse default-expanded-names="['width', 'plugin']" accordion>
      <!-- 流程宽度设置 -->
      <NCollapseItem title="流程宽度设置" name="width">
        <NForm label-placement="left" label-width="140">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="流程整体宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.indexWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('indexWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="流程头宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.headWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('headWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="步骤条宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.flowWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('flowWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="表单区宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.formWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('formWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="公共附件宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.publicFileWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('publicFileWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="相关数据宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.relatedDataWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('relatedDataWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="意见区宽度">
                <NSpace>
                  <NInputNumber
                    v-model:value="data.opinionWith"
                    :min="0"
                    :precision="0"
                    :show-button="false"
                    placeholder="px"
                    style="width: 120px"
                  />
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveProcessWidth('opinionWith')">
                    保存
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>

      <!-- 附件插件配置 -->
      <NCollapseItem title="附件插件配置" name="plugin">
        <NForm label-placement="left" label-width="140">
          <NGrid :cols="1" :x-gap="16">
            <NGi>
              <NFormItem label="附件阅读插件">
                <NSpace vertical align="start">
                  <NSelect
                    v-model:value="data.plugInWith"
                    :options="[
                      { label: 'onlyoffice', value: 1 },
                      { label: '专用阅读器', value: 2 },
                      { label: 'wps桌面', value: 3 },
                      { label: 'wps协同', value: 4 }
                    ]"
                    style="width: 200px"
                  />
                  <NSpace v-if="data.plugInWith === 1 || data.plugInWith === 2" align="center">
                    <span>配置地址：</span>
                    <NInput v-model:value="data.plugInWithUrl" style="width: 200px" placeholder="地址" />
                    <span>端口号：</span>
                    <NInput v-model:value="data.plugInWithPost" style="width: 100px" placeholder="端口" />
                    <span>文件来源地址：</span>
                    <NInput v-model:value="data.plugInWithFileUrl" style="width: 200px" placeholder="文件来源" />
                  </NSpace>
                  <NButton type="primary" size="small" :loading="saving" @click="onSavePlugInWith">保存</NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="附件编辑插件">
                <NSpace vertical align="start">
                  <NSelect
                    v-model:value="data.perview"
                    :options="[
                      { label: 'onlyoffice', value: 1 },
                      { label: '专用阅读器', value: 2 },
                      { label: 'wps桌面', value: 3 },
                      { label: 'wps协同', value: 4 }
                    ]"
                    style="width: 200px"
                  />
                  <NSpace v-if="data.perview === 1 || data.perview === 2" align="center">
                    <span>配置地址：</span>
                    <NInput v-model:value="data.perviewUrl" style="width: 200px" placeholder="地址" />
                    <span>端口号：</span>
                    <NInput v-model:value="data.perviewPost" style="width: 100px" placeholder="端口" />
                    <span>文件来源地址：</span>
                    <NInput v-model:value="data.perviewFileUrl" style="width: 200px" placeholder="文件来源" />
                  </NSpace>
                  <NButton type="primary" size="small" :loading="saving" @click="onSavePerview">保存</NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>

      <!-- WPS协同配置 -->
      <NCollapseItem title="WPS协同配置" name="wps">
        <NForm label-placement="left" label-width="140">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="AppId">
                <NInput v-model:value="data.appid" placeholder="请输入AppId" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="AppKey">
                <NInput v-model:value="data.appkey" placeholder="请输入AppKey" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="WPS下载地址">
                <NInput v-model:value="data.downloadHost" placeholder="请输入下载地址" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="WPS原生地址">
                <NInput v-model:value="data.domain" placeholder="请输入原生地址" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="加密规则">
                <NInput v-model:value="data.modifier" placeholder="请输入加密规则" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label=" ">
                <NButton type="primary" :loading="saving" @click="onSaveWps">保存WPS配置</NButton>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>

      <!-- 文件服务器配置 -->
      <NCollapseItem title="文件服务器配置" name="file">
        <NForm label-placement="left" label-width="140">
          <NGrid :cols="1" :x-gap="16">
            <NGi>
              <NFormItem label="启用文件服务器">
                <NSpace align="center">
                  <NSwitch v-model:value="data.fileServerFlag" />
                  <NInput
                    v-model:value="data.fileServerIp"
                    placeholder="输入独立文件服务器IP"
                    :disabled="!data.fileServerFlag"
                    style="width: 200px"
                  />
                  <NInput
                    v-model:value="data.fileServerPort"
                    placeholder="端口（如有）"
                    :disabled="!data.fileServerFlag"
                    style="width: 120px"
                  />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="存放路径">
                <NSpace align="center">
                  <NInput
                    v-model:value="data.fileServerRouteOne"
                    placeholder="存放路径1"
                    :disabled="!data.fileServerFlag"
                    style="width: 200px"
                  />
                  <NInput
                    v-model:value="data.fileServerRouteTwo"
                    placeholder="存放路径2"
                    :disabled="!data.fileServerFlag"
                    style="width: 200px"
                  />
                  <NInput
                    v-model:value="data.fileServerRouteThree"
                    placeholder="存放路径3"
                    :disabled="!data.fileServerFlag"
                    style="width: 200px"
                  />
                  <NButton type="primary" :loading="saving" @click="onSaveFileServer">保存</NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>
    </NCollapse>
  </NCard>
</template>

<style scoped>
.process-card {
  max-width: 1000px;
}
</style>
