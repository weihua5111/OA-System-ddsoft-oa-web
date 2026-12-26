<script setup lang="ts">
/**
 * 数据库连接配置表单组件
 * 选择不同数据库类型时自动填充默认值（主机/端口/用户名/数据库/字符集）
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NDivider,
  NForm,
  NFormItem,
  NFormItemGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch
} from 'naive-ui';
import type { FormRules } from 'naive-ui';
import { fetchTestNewConnection } from '@/service/api/database';
import { DATABASE_PORTS, DATABASE_TYPE_LABELS, type DatabaseConnection, type DatabaseType } from '../types';

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: DatabaseConnection): void;
  (e: 'submit'): void;
  (e: 'test-success'): void;
}>();

defineOptions({
  name: 'ConnectionForm'
});

interface Props {
  modelValue: DatabaseConnection;
  loading?: boolean;
}

const formRef = ref();
const testing = ref(false);
const testResult = ref<{ success: boolean; message?: string; version?: string; responseTime?: number } | null>(null);

/** 数据库类型选项 */
const typeOptions = computed(() => {
  return Object.entries(DATABASE_TYPE_LABELS).map(([value, label]) => ({
    label,
    value
  }));
});

/** 各数据库类型默认值配置（redis 尚未纳入共享 DatabaseType，先在本组件键类型中兼容保留） */
const DB_DEFAULTS: Record<
  DatabaseType | 'redis',
  { host: string; port: number; username: string; charset: string; database?: string }
> = {
  mysql: { host: '127.0.0.1', port: 3306, username: 'root', charset: 'utf8mb4', database: 'mysql' },
  mariadb: { host: '127.0.0.1', port: 3306, username: 'root', charset: 'utf8mb4', database: 'mysql' },
  postgresql: { host: '127.0.0.1', port: 5432, username: 'postgres', charset: 'utf8', database: 'postgres' },
  oracle: { host: '127.0.0.1', port: 1521, username: 'system', charset: 'utf8', database: 'ORCL' },
  sqlserver: { host: '127.0.0.1', port: 1433, username: 'sa', charset: 'utf8', database: 'master' },
  sqlite: { host: '', port: 0, username: '', charset: 'utf8', database: '' },
  redis: { host: '127.0.0.1', port: 6379, username: '', charset: 'utf8', database: '0' }
};

/** 字段是否由用户主动输入过（仅 UI 输入时标记） */
const touched = ref({
  host: false,
  port: false,
  username: false,
  database: false,
  charset: false
});

function markTouched(field: keyof typeof touched.value) {
  touched.value[field] = true;
}

/** 监听数据库类型变化，自动填充默认值 */
watch(
  () => props.modelValue.type,
  (newType, oldType) => {
    if (!newType) return;
    // 首次挂载时不覆盖（由 onMounted 处理），切换类型时强制更新所有字段
    if (oldType !== undefined) {
      applyDefaults(newType, false);
    }
  }
);

/** 把指定类型的默认值应用到 model */
function applyDefaults(type: DatabaseType, onlyEmpty: boolean) {
  const defaults = DB_DEFAULTS[type];
  if (!defaults) return;
  const updates: Partial<DatabaseConnection> = {};
  const isEmpty = (v: any) => v === undefined || v === null || v === '' || v === 0;
  if (onlyEmpty) {
    if (isEmpty(props.modelValue.host)) updates.host = defaults.host;
    if (isEmpty(props.modelValue.port)) updates.port = defaults.port;
    if (isEmpty(props.modelValue.username)) updates.username = defaults.username;
    if (isEmpty(props.modelValue.database)) updates.database = defaults.database;
    if (isEmpty(props.modelValue.charset)) updates.charset = defaults.charset;
  } else {
    updates.host = defaults.host;
    updates.port = defaults.port;
    updates.username = defaults.username;
    updates.database = defaults.database;
    updates.charset = defaults.charset;
  }
  if (isEmpty(props.modelValue.connectTimeout)) updates.connectTimeout = 30;
  if (Object.keys(updates).length) {
    emit('update:modelValue', { ...props.modelValue, ...updates });
  }
}

/** 初始化默认值 */
onMounted(() => {
  if (!props.modelValue.type) {
    emit('update:modelValue', { ...props.modelValue, type: 'mysql' });
    return;
  }
  applyDefaults(props.modelValue.type, true);
});

/** 更新表单数据 */
function updateModel(updates: Partial<DatabaseConnection>) {
  emit('update:modelValue', { ...props.modelValue, ...updates });
}

/** 重置为默认配置 */
function resetToDefault() {
  if (!props.modelValue.type) return;
  touched.value = { host: false, port: false, username: false, database: false, charset: false };
  const defaults = DB_DEFAULTS[props.modelValue.type];
  emit('update:modelValue', {
    ...props.modelValue,
    host: defaults.host,
    port: defaults.port,
    username: defaults.username,
    database: defaults.database,
    charset: defaults.charset,
    connectTimeout: 30
  });
  testResult.value = null;
}

/** 测试连接（新建连接时） */
async function handleTestConnection() {
  testing.value = true;
  testResult.value = null;

  try {
    const { data: result } = await fetchTestNewConnection({
      type: props.modelValue.type!,
      host: props.modelValue.host,
      port: props.modelValue.port,
      database: props.modelValue.database,
      username: props.modelValue.username,
      password: props.modelValue.password,
      connectTimeout: props.modelValue.connectTimeout
    });

    // request() 返回 flat 包装，TestConnectionResult 在 .data 里。
    //    不解构的话 result.success 恒为 undefined，测试连接永远显示「连接失败」。
    testResult.value = {
      success: result?.success === true,
      message: result?.message || (result?.success ? '连接成功' : '连接失败'),
      version: result?.version,
      responseTime: result?.responseTime
    };
    if (result?.success) emit('test-success');
  } catch (err: any) {
    const resp = err?._responseData;
    testResult.value = {
      success: false,
      message: resp?.detail || resp?.message || resp?.msg || err?.message || '连接测试失败，请检查配置'
    };
  } finally {
    testing.value = false;
  }
}

/** 切换密码可见性 */
const showPassword = ref(false);

/** 重置测试结果 */
watch(
  () => [
    props.modelValue.host,
    props.modelValue.port,
    props.modelValue.database,
    props.modelValue.username,
    props.modelValue.password,
    props.modelValue.type
  ],
  () => {
    testResult.value = null;
  }
);

/** 验证规则 */
const rules: FormRules = {
  name: { required: true, message: '请输入连接名称', trigger: 'blur' },
  type: { required: true, message: '请选择数据库类型', trigger: 'change' },
  host: { required: true, message: '请输入主机地址', trigger: 'blur' },
  port: { required: true, message: '请输入端口号', trigger: 'blur', type: 'number' },
  database: { required: true, message: '请输入数据库名称', trigger: 'blur' },
  username: { required: true, message: '请输入用户名', trigger: 'blur' }
};

/** 暴露方法 */
defineExpose({
  validate: () => formRef.value?.validate(),
  restoreValidation: () => formRef.value?.restoreValidation(),
  initDefaults: () => {
    if (!props.modelValue.type) {
      updateModel({ type: 'mysql' });
    } else {
      applyDefaults(props.modelValue.type, true);
    }
  }
});
</script>

<template>
  <NForm
    ref="formRef"
    :model-value="modelValue"
    :rules="rules"
    label-placement="left"
    label-width="100"
    require-mark-placement="right-hanging"
  >
    <NGrid :x-gap="16" :cols="2" responsive="screen" item-responsive>
      <NFormItemGi span="2 m:1" path="name" label="连接名称">
        <NInput
          :value="modelValue.name"
          placeholder="请输入连接名称（如：本机MySQL）"
          @update:value="v => updateModel({ name: v })"
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="type" label="数据库类型">
        <NSelect
          :value="modelValue.type"
          :options="typeOptions"
          placeholder="请选择数据库类型"
          @update:value="v => updateModel({ type: v })"
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="host" label="主机地址">
        <NInput
          :value="modelValue.host"
          placeholder="默认：127.0.0.1（本机）"
          @update:value="
            v => {
              markTouched('host');
              updateModel({ host: v });
            }
          "
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="port" label="端口号">
        <NInputNumber
          :value="modelValue.port"
          :min="0"
          :max="65535"
          placeholder="默认端口会自动填充"
          class="w-full"
          @update:value="
            v => {
              markTouched('port');
              updateModel({ port: v ?? undefined });
            }
          "
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="database" label="数据库名">
        <NInput
          :value="modelValue.database"
          placeholder="请输入数据库名称"
          @update:value="
            v => {
              markTouched('database');
              updateModel({ database: v });
            }
          "
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="username" label="用户名">
        <NInput
          :value="modelValue.username"
          placeholder="默认：root（MySQL/MariaDB）"
          @update:value="
            v => {
              markTouched('username');
              updateModel({ username: v });
            }
          "
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" path="password" label="密码">
        <NInput
          :value="modelValue.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="请输入数据库密码"
          @update:value="v => updateModel({ password: v })"
        >
          <template #suffix>
            <NButton text size="tiny" @click="showPassword = !showPassword">
              {{ showPassword ? '隐藏' : '显示' }}
            </NButton>
          </template>
        </NInput>
      </NFormItemGi>

      <NFormItemGi span="2 m:1" label="编码格式" path="charset">
        <NSelect
          :value="modelValue.charset"
          :options="[
            { label: 'UTF-8 (推荐) - utf8mb4', value: 'utf8mb4' },
            { label: 'UTF-8 - utf8', value: 'utf8' },
            { label: 'GBK', value: 'gbk' },
            { label: 'GB2312', value: 'gb2312' },
            { label: 'Latin1', value: 'latin1' },
            { label: 'UTF-16', value: 'utf16' }
          ]"
          placeholder="默认 utf8mb4（MySQL 推荐）"
          clearable
          @update:value="
            v => {
              markTouched('charset');
              updateModel({ charset: v });
            }
          "
        />
      </NFormItemGi>

      <NFormItemGi span="2 m:1" label="连接超时" path="connectTimeout">
        <NInputNumber
          :value="modelValue.connectTimeout || 30"
          :min="1"
          :max="300"
          placeholder="连接超时时间（秒）"
          class="w-full"
          @update:value="v => updateModel({ connectTimeout: v ?? undefined })"
        >
          <template #suffix>秒</template>
        </NInputNumber>
      </NFormItemGi>

      <NFormItemGi span="2 m:1" label="SSL连接" path="ssl">
        <NSwitch :value="modelValue.ssl" @update:value="v => updateModel({ ssl: v })" />
      </NFormItemGi>

      <NFormItemGi span="2" label="备注" path="remark">
        <NInput
          :value="modelValue.remark"
          type="textarea"
          :rows="2"
          placeholder="请输入备注信息（可选）"
          @update:value="v => updateModel({ remark: v })"
        />
      </NFormItemGi>
    </NGrid>

    <!-- 操作按钮区 -->
    <NDivider class="my-12px" />
    <div class="action-bar">
      <div class="left-actions">
        <NButton size="small" :disabled="!modelValue.type" @click="resetToDefault">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols-restart-alt" /></NIcon>
          </template>
          恢复默认配置
        </NButton>
      </div>
      <div class="right-actions">
        <NButton
          :loading="testing"
          :disabled="
            !modelValue.type || !modelValue.host || !modelValue.port || !modelValue.database || !modelValue.username
          "
          @click="handleTestConnection"
        >
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols-wifi-find" /></NIcon>
          </template>
          测试连接
        </NButton>
      </div>
    </div>

    <!-- 测试结果 -->
    <div v-if="testResult" class="mt-16px">
      <NAlert :type="testResult.success ? 'success' : 'error'">
        <template #header>
          {{ testResult.success ? '✓ 连接成功' : '✗ 连接失败' }}
        </template>
        <div>{{ testResult.message }}</div>
        <div v-if="testResult.version" class="mt-4px text-12px text-gray-500">数据库版本：{{ testResult.version }}</div>
        <div v-if="testResult.responseTime" class="text-12px text-gray-500">
          响应时间：{{ testResult.responseTime }}ms
        </div>
      </NAlert>
    </div>
  </NForm>
</template>

<style scoped>
.mt-16px {
  margin-top: 16px;
}

.mt-4px {
  margin-top: 4px;
}

.my-12px {
  margin: 12px 0;
}

.w-full {
  width: 100%;
}

.text-12px {
  font-size: 12px;
}

.text-gray-500 {
  color: var(--text-2);
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
