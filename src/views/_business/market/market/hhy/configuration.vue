<script setup lang="ts">
import { reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NTabPane,
  NTabs,
  NText,
  useMessage
} from 'naive-ui';

const message = useMessage();
const saving = ref(false);
const activeTab = ref('basic');

const basicConfig = reactive({
  enterpriseName: '某某科技有限公司',
  logo: '',
  defaultLanguage: 'zh_CN',
  timezone: 'Asia/Shanghai',
  dateFormat: 'YYYY-MM-DD',
  notice: ''
});

const advancedConfig = reactive({
  smtpHost: 'smtp.exmail.qq.com',
  smtpPort: 465,
  fromEmail: 'noreply@company.com',
  smtpUsername: 'noreply@company.com',
  smtpPassword: '',
  smsProvider: 'aliyun',
  smsAppKey: '',
  smsAppSecret: '',
  smsSign: ''
});

const integrationConfig = reactive({
  dingtalkEnabled: false,
  dingtalkAppKey: '',
  dingtalkAppSecret: '',
  wecomEnabled: false,
  wecomCorpId: '',
  wecomSecret: '',
  wecomAgentId: '',
  ssoEnabled: false,
  oauth2Server: ''
});

const languageOptions = [
  { label: '简体中文', value: 'zh_CN' },
  { label: '繁体中文', value: 'zh_TW' },
  { label: 'English', value: 'en_US' }
];

const timezoneOptions = [
  { label: '北京时间 (UTC+8)', value: 'Asia/Shanghai' },
  { label: '东京时间 (UTC+9)', value: 'Asia/Tokyo' },
  { label: '格林威治时间 (UTC+0)', value: 'Europe/London' },
  { label: '纽约时间 (UTC-5)', value: 'America/New_York' }
];

const dateFormatOptions = [
  { label: 'YYYY-MM-DD (2026-04-02)', value: 'YYYY-MM-DD' },
  { label: 'YYYY/MM/DD (2026/04/02)', value: 'YYYY/MM/DD' },
  { label: 'DD/MM/YYYY (02/04/2026)', value: 'DD/MM/YYYY' }
];

const smsProviderOptions = [
  { label: '阿里云短信', value: 'aliyun' },
  { label: '腾讯云短信', value: 'qcloud' },
  { label: '华为云短信', value: 'huawei' }
];

const handleSave = async () => {
  saving.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1000));
    message.success('配置保存成功');
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
};

const handleReset = () => {
  message.info('已重置为默认值');
};
</script>

<template>
  <div class="config-container">
    <NCard class="header-card" :bordered="false">
      <div class="header-content">
        <h2 class="page-title">配置中心</h2>
        <p class="page-desc">管理系统全局配置和第三方集成设置</p>
      </div>
    </NCard>

    <NCard class="tabs-card" :bordered="false">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 基础配置 -->
        <NTabPane name="basic" tab="基础配置">
          <NForm :model="basicConfig" label-placement="left" label-width="140">
            <NFormItem label="企业名称">
              <NInput v-model:value="basicConfig.enterpriseName" placeholder="请输入企业名称" />
            </NFormItem>
            <NFormItem label="企业Logo">
              <NInput v-model:value="basicConfig.logo" placeholder="请输入Logo URL">
                <template #suffix>
                  <NButton text type="primary" size="small">上传</NButton>
                </template>
              </NInput>
            </NFormItem>
            <NFormItem label="默认语言">
              <NSelect
                v-model:value="basicConfig.defaultLanguage"
                :options="languageOptions"
                placeholder="选择默认语言"
              />
            </NFormItem>
            <NFormItem label="时区">
              <NSelect v-model:value="basicConfig.timezone" :options="timezoneOptions" placeholder="选择时区" />
            </NFormItem>
            <NFormItem label="日期格式">
              <NSelect v-model:value="basicConfig.dateFormat" :options="dateFormatOptions" placeholder="选择日期格式" />
            </NFormItem>
            <NFormItem label="系统公告">
              <NInput
                v-model:value="basicConfig.notice"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                placeholder="输入系统公告内容"
              />
            </NFormItem>
          </NForm>
        </NTabPane>

        <!-- 高级配置 -->
        <NTabPane name="advanced" tab="高级配置">
          <NForm :model="advancedConfig" label-placement="left" label-width="140">
            <NFormItem label="邮件服务器">
              <NInput v-model:value="advancedConfig.smtpHost" placeholder="SMTP服务器地址" />
            </NFormItem>
            <NFormItem label="邮件端口">
              <NInputNumber v-model:value="advancedConfig.smtpPort" :min="1" :max="65535" />
            </NFormItem>
            <NFormItem label="发件人邮箱">
              <NInput v-model:value="advancedConfig.fromEmail" placeholder="发件人邮箱地址" />
            </NFormItem>
            <NFormItem label="邮箱用户名">
              <NInput v-model:value="advancedConfig.smtpUsername" placeholder="邮箱登录用户名" />
            </NFormItem>
            <NFormItem label="邮箱密码">
              <NInput
                v-model:value="advancedConfig.smtpPassword"
                type="password"
                placeholder="邮箱登录密码"
                show-password-on="click"
              />
            </NFormItem>
            <NDivider title-placement="left">短信配置</NDivider>
            <NFormItem label="短信网关">
              <NSelect
                v-model:value="advancedConfig.smsProvider"
                :options="smsProviderOptions"
                placeholder="选择短信服务商"
              />
            </NFormItem>
            <NFormItem label="AppKey">
              <NInput v-model:value="advancedConfig.smsAppKey" placeholder="短信平台AppKey" />
            </NFormItem>
            <NFormItem label="AppSecret">
              <NInput
                v-model:value="advancedConfig.smsAppSecret"
                type="password"
                placeholder="短信平台AppSecret"
                show-password-on="click"
              />
            </NFormItem>
            <NFormItem label="签名">
              <NInput v-model:value="advancedConfig.smsSign" placeholder="短信签名" />
            </NFormItem>
          </NForm>
        </NTabPane>

        <!-- 第三方集成 -->
        <NTabPane name="integration" tab="第三方集成">
          <NForm :model="integrationConfig" label-placement="left" label-width="160">
            <NDivider title-placement="left">钉钉集成</NDivider>
            <NFormItem label="启用钉钉集成">
              <NSwitch v-model:value="integrationConfig.dingtalkEnabled" />
              <NText depth="3" style="margin-left: 12px">开启后将同步钉钉组织架构和用户</NText>
            </NFormItem>
            <NFormItem label="钉钉AppKey">
              <NInput v-model:value="integrationConfig.dingtalkAppKey" placeholder="钉钉应用AppKey" />
            </NFormItem>
            <NFormItem label="钉钉AppSecret">
              <NInput
                v-model:value="integrationConfig.dingtalkAppSecret"
                type="password"
                placeholder="钉钉应用AppSecret"
                show-password-on="click"
              />
            </NFormItem>

            <NDivider title-placement="left">企业微信集成</NDivider>
            <NFormItem label="启用企业微信集成">
              <NSwitch v-model:value="integrationConfig.wecomEnabled" />
              <NText depth="3" style="margin-left: 12px">开启后将同步企业微信组织架构</NText>
            </NFormItem>
            <NFormItem label="企业ID">
              <NInput v-model:value="integrationConfig.wecomCorpId" placeholder="企业微信企业ID" />
            </NFormItem>
            <NFormItem label="应用Secret">
              <NInput
                v-model:value="integrationConfig.wecomSecret"
                type="password"
                placeholder="企业微信应用Secret"
                show-password-on="click"
              />
            </NFormItem>
            <NFormItem label="AgentId">
              <NInput v-model:value="integrationConfig.wecomAgentId" placeholder="企业微信应用AgentId" />
            </NFormItem>

            <NDivider title-placement="left">其他集成</NDivider>
            <NFormItem label="启用SSO单点登录">
              <NSwitch v-model:value="integrationConfig.ssoEnabled" />
            </NFormItem>
            <NFormItem label="OAuth2服务端">
              <NInput v-model:value="integrationConfig.oauth2Server" placeholder="OAuth2授权服务器地址" />
            </NFormItem>
          </NForm>
        </NTabPane>
      </NTabs>

      <div class="form-actions">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存配置</NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.config-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.header-content {
  display: flex;
  flex-direction: column;
}

.page-title {
  margin: 0 0 4px;
  font-size: 20px;
  color: var(--text-1);
}

.page-desc {
  margin: 0;
  color: var(--text-2);
  font-size: 14px;
}

.tabs-card {
  border-radius: 12px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>
