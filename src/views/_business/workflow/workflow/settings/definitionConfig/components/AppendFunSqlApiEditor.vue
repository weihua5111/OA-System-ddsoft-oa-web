<script setup lang="ts">
/** 附加操作「执行SQL / 执行接口」的录入区，供六个触发时机共用。 */
import { defineOptions, onMounted, ref } from 'vue';
import { NInput, NSelect } from 'naive-ui';
import { fetchEnabledConnections } from '@/service/api/database';

interface AppendFunItem {
  event?: string;
  executeSql?: string;
  /** 只存数据源ID，密码留在 sys_database_connection，不进流程配置 */
  sqlConnectionId?: string;
  executeInterface?: string;
  apiMethod?: string;
  apiBody?: string;
}

type EditableField = 'executeSql' | 'sqlConnectionId' | 'executeInterface' | 'apiMethod' | 'apiBody';

const props = defineProps<{ item: AppendFunItem }>();
const emit = defineEmits<{ (e: 'change', field: EditableField, value: string): void }>();
defineOptions({ name: 'AppendFunSqlApiEditor' });

// 20261130-chenweihua：与后端 AppendFunExecutorService 允许的 HTTP 方法保持一致
const methodOptions = [
  { label: 'POST', value: 'POST' },
  { label: 'GET', value: 'GET' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' }
];

const connectionOptions = ref<{ label: string; value: string }[]>([]);
onMounted(async () => {
  try {
    const { data } = await fetchEnabledConnections();
    connectionOptions.value = (data || []).map(conn => ({
      label: conn.name || String(conn.id),
      value: String(conn.id)
    }));
  } catch {
    connectionOptions.value = [];
  }
});

function onInput(field: EditableField, value: string) {
  if (value !== props.item[field]) emit('change', field, value);
}

function onSqlInput(value: string) {
  onInput('executeSql', value);
}

function onConnectionInput(value: string) {
  onInput('sqlConnectionId', value || '');
}

function onMethodInput(value: string) {
  onInput('apiMethod', value);
}

function onUrlInput(value: string) {
  onInput('executeInterface', value);
}

function onBodyInput(value: string) {
  onInput('apiBody', value);
}
</script>

<template>
  <div class="append-fun-sql-api-editor">
    <template v-if="item.event === 'executeSql'">
      <NInput
        :value="item.executeSql"
        type="textarea"
        :rows="3"
        placeholder="输入一条 INSERT / UPDATE / DELETE 语句"
        class="sql-input"
        @update:value="onSqlInput"
      />
      <NSelect
        :value="item.sqlConnectionId || undefined"
        :options="connectionOptions"
        placeholder="执行数据源（不选则用主库）"
        class="datasource-select"
        clearable
        @update:value="onConnectionInput"
      />
      <span class="append-fun-hint">仅允许单条 DML，5 秒超时；密码保存在数据源管理中，不写入流程配置</span>
    </template>
    <template v-else-if="item.event === 'executeInterface'">
      <NSelect
        :value="item.apiMethod || 'POST'"
        :options="methodOptions"
        class="method-select"
        @update:value="onMethodInput"
      />
      <NInput
        :value="item.executeInterface"
        placeholder="接口地址 http(s)://"
        class="api-url-input"
        @update:value="onUrlInput"
      />
      <NInput
        :value="item.apiBody"
        type="textarea"
        :rows="2"
        placeholder="请求体 JSON（GET 忽略）"
        class="api-body-input"
        @update:value="onBodyInput"
      />
      <span class="append-fun-hint">10 秒超时；仅记录状态码与响应长度，不记录响应内容</span>
    </template>
  </div>
</template>

<style scoped>
.append-fun-sql-api-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 5px;
  margin-left: 70px;
  margin-top: 10px;
  width: 100%;
}

.sql-input {
  width: 620px;
}

.datasource-select {
  width: 220px;
}

.method-select {
  width: 110px;
}

.api-url-input {
  width: 320px;
}

.api-body-input {
  width: 420px;
}

.append-fun-hint {
  color: #999;
  font-size: 12px;
  line-height: 24px;
}
</style>
