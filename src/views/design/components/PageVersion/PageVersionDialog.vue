<!--
  20260321-阙文涛-页面版本快捷窗口：列表、保存、预览、恢复、删除、同步后端、自动保存间隔-->
<template>
  <el-dialog
    v-model="visibleInner"
    title="页面版本"
    width="640px"
    destroy-on-close
    class="page-version-dialog"
    @open="onOpen"
  >
    <!-- 20260321-阙文涛-一行显示：备注。勾选、保存按钮、自动保存间隔标签与数字输入 -->
    <div class="pv-toolbar">
      <el-input
        v-model="remark"
        size="small"
        clearable
        placeholder="备注（可选）"
        class="pv-remark"
      />
      <el-checkbox v-model="alsoServer" size="small" class="pv-checkbox">同时保存到后端</el-checkbox>
      <el-button type="primary" size="small" :loading="saving" @click="onSaveManual">保存当前版本</el-button>
      <span class="pv-auto-label">自动保存间隔（分钟）</span>
      <el-input-number
        v-model="autoMin"
        :min="1"
        :max="120"
        size="small"
        controls-position="right"
        class="pv-automin"
        @change="onAutoMinChange"
      />
    </div>
    <el-table :data="rows" v-loading="loading" size="small" max-height="360" stripe>
      <el-table-column label="时间" width="160">
        <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="来源" width="72">
        <template #default="{ row }">{{ row.source === 'auto' ? '自动' : '手动' }}</template>
      </el-table-column>
      <el-table-column prop="pageName" label="页面" min-width="90" show-overflow-tooltip />
      <el-table-column label="后端" width="64">
        <template #default="{ row }">{{ row.serverSynced ? '已同步' : '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="pv.previewVersion(row)">预览</el-button>
          <el-button link type="success" size="small" @click="onRestore(row)">使用</el-button>
          <el-button
            link
            type="warning"
            size="small"
            :disabled="!!row.serverSynced"
            :loading="syncingId === row.id"
            @click="onSync(row)"
          >同步</el-button>
          <el-button link type="danger" size="small" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <p class="pv-tip">说明：自动版本仅保存到本地；同步后可将对应本地版本推送到后端（需接口）。恢复后请需要点击“保存”以持久化到后端。</p>
  </el-dialog>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue'
import { usePageVersionStore } from '@/views/design/store/modules/pageVersion'
import type { PageVersionRecord } from '@/views/design/types/pageVersion'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const pv = usePageVersionStore()
const visibleInner = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const rows = ref<PageVersionRecord[]>([])
const loading = ref(false)
const saving = ref(false)
/** 20260327-阙文涛-同步中：仅本地行有id，用于按钮 loading */
const syncingId = ref<number | null>(null)
const remark = ref('')
const alsoServer = ref(false)
const autoMin = ref(5)

const loadList = async () => {
  loading.value = true
  try {
    // 20260321-阙文涛-优先从服务端获取并合并，失败时降到仅本地
    rows.value = await pv.listVersionsWithServer()
  } catch {
    rows.value = await pv.listVersions()
  } finally {
    loading.value = false
  }
}

const onOpen = () => {
  remark.value = ''
  alsoServer.value = false
  autoMin.value = pv.getAutoIntervalMinutes()
  void loadList()
}

watch(
  () => props.modelValue,
  (v) => {
    if (v) onOpen()
  }
)

const formatTime = (t: number) => {
  try {
    return new Date(t).toLocaleString()
  } catch {
    return String(t)
  }
}

const onSaveManual = async () => {
  saving.value = true
  try {
    await pv.saveVersion({
      source: 'manual',
      alsoServer: alsoServer.value,
      label: remark.value?.trim() || undefined,
    })
    await loadList()
  } finally {
    saving.value = false
  }
}

const onRestore = async (row: PageVersionRecord) => {
  await pv.restoreVersion(row)
  visibleInner.value = false
}

const onDelete = async (row: PageVersionRecord) => {
  await pv.deleteVersion(row)
  await loadList()
}

const onSync = async (row: PageVersionRecord) => {
  if (row.serverSynced || row.id == null) return
  syncingId.value = row.id
  try {
    await pv.syncVersionToServer(row)
    await loadList()
  } finally {
    syncingId.value = null
  }
}

const onAutoMinChange = () => {
  const v = autoMin.value
  if (v != null && v >= 1) {
    pv.setAutoIntervalMinutes(v)
  }
}
</script>

<style scoped>
/* 20260321-阙文涛-一行显示：禁止换行，控件单行排满*/
.pv-toolbar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.pv-remark {
  width: 140px;
  flex-shrink: 0;
}
.pv-checkbox {
  flex-shrink: 0;
}
.pv-automin {
  width: 90px;
  flex-shrink: 0;
}
.pv-auto-label {
  font-size: 12px;
  color: #606266;
  margin-left: 4px;
  flex-shrink: 0;
  white-space: nowrap;
}
.pv-tip {
  margin: 12px 0 0;
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}
</style>
