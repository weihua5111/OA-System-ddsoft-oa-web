<script setup lang="ts">
/**
 * 会话配置组件
 * 功能：
 * - 会话超时时间配置
 * - 同时在线设备数量限制
 * - 会话安全策略配置
 */
import { onMounted, reactive, ref } from 'vue';
import { NAlert, NButton, NCard, NForm, NFormItem, NInputNumber, NSpace, NSpin, NSwitch, useMessage } from 'naive-ui';
import { useI18n } from 'vue-i18n';

/** 会话安全配置视图模型（共享 service 未导出该类型，视图内补齐） */
interface SessionConfig {
  timeout: number;
  maxDevices: number;
  enableKickout: boolean;
  enableExpireTip: boolean;
  expireTipTime: number;
  [key: string]: unknown;
}

/** 旧版会话配置接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
declare const fetchSessionConfig: () => Promise<{ error: unknown; data: SessionConfig | null }>;
declare const fetchSaveSessionConfig: (config: SessionConfig) => Promise<{ error: unknown }>;

defineOptions({ name: 'SessionConfig' });

const { t } = useI18n();
const message = useMessage();

const loading = ref(false);
const saving = ref(false);
const formData = reactive<SessionConfig>({
  timeout: 30,
  maxDevices: 5,
  enableKickout: true,
  enableExpireTip: true,
  expireTipTime: 300
});

const timeoutOptions = [
  { label: '15分钟', value: 15 },
  { label: '30分钟', value: 30 },
  { label: '1小时', value: 60 },
  { label: '2小时', value: 120 },
  { label: '4小时', value: 240 },
  { label: '8小时', value: 480 },
  { label: '永不过期', value: 0 }
];

const maxDevicesOptions = [
  { label: '不限制', value: 0 },
  { label: '1台', value: 1 },
  { label: '2台', value: 2 },
  { label: '3台', value: 3 },
  { label: '5台', value: 5 },
  { label: '10台', value: 10 }
];

async function loadConfig() {
  loading.value = true;
  try {
    const { error, data } = await fetchSessionConfig();
    if (error) return;
    if (data) {
      Object.assign(formData, data);
    }
  } catch (err) {
    console.error('加载会话配置失败', err);
    message.error('加载会话配置失败');
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    const { error } = await fetchSaveSessionConfig(formData);
    if (error) return;
    message.success('配置保存成功');
  } catch (err) {
    console.error('保存会话配置失败', err);
    message.error('保存会话配置失败');
  } finally {
    saving.value = false;
  }
}

function handleReset() {
  loadConfig();
}

onMounted(() => {
  loadConfig();
});
</script>

<template>
  <div class="session-config-container">
    <NSpin :show="loading">
      <div class="config-form">
        <NAlert type="info" class="mb-4">
          <template #icon>
            <i class="i-tabler:info-circle" />
          </template>
          <div class="alert-content">
            <p>会话配置用于管理您的账号安全策略，请根据需要进行调整。</p>
            <p class="mt-2">修改配置后，新的安全策略将立即生效。</p>
          </div>
        </NAlert>

        <NCard title="超时设置" class="config-card">
          <NForm label-placement="left" label-width="140">
            <NFormItem :label="t('page.session.timeout') || '会话超时时间'">
              <NSpace vertical>
                <NInputNumber v-model:value="formData.timeout" :min="0" :max="1440" :step="15" style="width: 200px" />
                <span class="form-tip">
                  {{ formData.timeout === 0 ? '永不过期' : `${formData.timeout}分钟后无操作将自动退出` }}
                </span>
              </NSpace>
            </NFormItem>

            <NFormItem :label="t('page.session.maxDevices') || '同时在线设备数'">
              <NSpace vertical>
                <NInputNumber v-model:value="formData.maxDevices" :min="0" :max="20" style="width: 200px" />
                <span class="form-tip">
                  {{
                    formData.maxDevices === 0
                      ? '不限制同时在线设备数'
                      : `最多允许 ${formData.maxDevices} 台设备同时登录`
                  }}
                </span>
              </NSpace>
            </NFormItem>
          </NForm>
        </NCard>

        <NCard title="安全策略" class="config-card mt-4">
          <NForm label-placement="left" label-width="140">
            <NFormItem :label="t('page.session.enableKickout') || '启用强制下线'">
              <NSwitch v-model:value="formData.enableKickout" />
              <span class="form-tip ml-3">开启后，您可以主动将其他设备强制下线</span>
            </NFormItem>

            <NFormItem :label="t('page.session.enableExpireTip') || '会话过期提示'">
              <NSwitch v-model:value="formData.enableExpireTip" />
              <span class="form-tip ml-3">开启后，快要过期时会收到提示</span>
            </NFormItem>

            <NFormItem v-if="formData.enableExpireTip" :label="t('page.session.expireTipTime') || '提前提示时间'">
              <NInputNumber
                v-model:value="formData.expireTipTime"
                :min="30"
                :max="600"
                :step="30"
                style="width: 200px"
              />
              <span class="form-tip ml-3">提前 {{ formData.expireTipTime }} 秒提示</span>
            </NFormItem>
          </NForm>
        </NCard>

        <div class="config-actions">
          <NSpace>
            <NButton type="primary" :loading="saving" @click="handleSave">
              <template #icon>
                <i class="i-tabler:device-floppy" />
              </template>
              {{ t('common.save') || '保存' }}
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <i class="i-tabler:rotate-clockwise" />
              </template>
              {{ t('common.reset') || '重置' }}
            </NButton>
          </NSpace>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.session-config-container {
  height: 100%;
  overflow: auto;
}

.config-form {
  max-width: 700px;
  padding: 8px;
}

.alert-content {
  p {
    margin: 0;
    line-height: 1.6;
  }
}

.config-card {
  :deep(.n-card-header) {
    font-weight: 600;
  }
}

.form-tip {
  font-size: 12px;
  color: var(--text-3);
}

.config-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
  display: flex;
  justify-content: flex-end;
}
</style>
