<script setup lang="ts">
/**
 * 学历信息管理组件
 * FlowEngine - 个人档案模块
 * 功能：教育经历 CRUD、证书上传
 */
import { ref, reactive, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NFormItem,
  NGrid,
  NGi,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  NTable,
  NTag,
  NUpload,
  NModal,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  CreateOutline,
  AddOutline,
  CloseOutline,
  CheckmarkOutline,
  CloudUploadOutline
} from '@vicons/ionicons5';;;
import { saveUserDegree } from '@/service/api/modules/personnel';
import type { UserDegree, FileInfo } from '@/types/api/personnel';

defineOptions({ name: 'EducationManager' });

const props = defineProps<{
  userId: string;
  data: UserDegree[];
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:data', value: UserDegree[]): void;
  (e: 'save'): void;
}>();

const message = useMessage();

// 学历选项
const degreeOptions = [
  { label: '博士', value: '10' },
  { label: '硕士', value: '11' },
  { label: '本科', value: '12' },
  { label: '专科', value: '13' },
  { label: '高中', value: '14' },
  { label: '中专', value: '15' },
  { label: '初中', value: '16' },
  { label: '小学', value: '17' }
];

// 本地数据
const localData = ref<UserDegree[]>([]);

// 复制外部数据到本地
watch(() => props.data, (val) => {
  localData.value = val ? [...val] : [];
}, { immediate: true, deep: true });

// 编辑状态
const editIndex = ref<number | null>(null);

// 上传URL
const uploadUrl = '/api/fe/FileUploadServer/uploadFile';
const uploadHeaders = {
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`
};

// 添加新学历
function handleAdd() {
  const newItem: UserDegree = {
    id: '',
    userId: props.userId,
    stratDate: '',
    endDate: '',
    school: '',
    profession: '',
    educationalLevel: '',
    certificat: '',
    remarks: '',
    dataFileList: []
  };
  localData.value.push(newItem);
  editIndex.value = localData.value.length - 1;
}

// 编辑学历
function handleEdit(index: number) {
  editIndex.value = index;
}

// 保存学历
function handleSave() {
  emit('update:data', localData.value);
  emit('save');
  editIndex.value = null;
  message.success('保存成功');
}

// 删除学历
function handleDelete(index: number) {
  localData.value.splice(index, 1);
  emit('update:data', localData.value);
  message.success('删除成功');
}

// 处理日期变化
function handleStartDateChange(timestamp: number | null, index: number) {
  if (timestamp) {
    localData.value[index].stratDate = formatDate(timestamp);
  } else {
    localData.value[index].stratDate = '';
  }
}

function handleEndDateChange(timestamp: number | null, index: number) {
  if (timestamp) {
    localData.value[index].endDate = formatDate(timestamp);
  } else {
    localData.value[index].endDate = '';
  }
}

// 格式化日期
function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 解析日期为时间戳
function parseDate(dateStr: string): number | null {
  if (!dateStr) return null;
  return new Date(dateStr).getTime();
}

// 处理证书上传
function handleCertUpload(options: { file: UploadFileInfo; event?: Event }, index: number) {
  const response = (options.file.response as any);
  if (response?.code === '0' || response?.code === 0) {
    const fileData = response.data;
    if (!localData.value[index].dataFileList) {
      localData.value[index].dataFileList = [];
    }
    localData.value[index].dataFileList!.push({
      fileName: fileData.name,
      filePath: fileData.relativeUrl,
      fileUrl: '/api' + fileData.relativeUrl
    });
    emit('update:data', localData.value);
    message.success('上传成功');
  } else {
    message.error('上传失败');
  }
}

// 删除证书
function handleRemoveCert(index: number, fileIndex: number) {
  localData.value[index].dataFileList?.splice(fileIndex, 1);
  emit('update:data', localData.value);
}

// 预览证书
function handlePreviewCert(file: FileInfo) {
  const fileName = file.fileName || '';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
    window.open(`/api${file.filePath}`, '_blank');
    return;
  }

  const previewUrl = `/onlineFilePreview/onlinePreview?url=${encodeURIComponent(
    btoa(`/api${file.filePath}`)
  )}`;
  window.open(previewUrl, '_blank');
}

// 取消编辑
function handleCancel() {
  editIndex.value = null;
}
</script>

<template>
  <div class="education-manager">
    <div class="section-header">
      <span class="section-title">学历信息</span>
      <div class="section-actions">
        <NButton
          v-if="editable && editIndex === null"
          size="small"
          type="primary"
          @click="handleAdd"
        >
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新建
        </NButton>
        <NButton
          v-if="editable && editIndex !== null"
          size="small"
          type="success"
          @click="handleSave"
        >
          <template #icon>
            <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
          </template>
          保存
        </NButton>
        <NButton
          v-if="editable && editIndex !== null"
          size="small"
          @click="handleCancel"
        >
          取消
        </NButton>
      </div>
    </div>

    <NTable :bordered="false" :single-line="false" size="small" class="data-table">
      <thead>
        <tr>
          <th style="width: 120px">开始时间</th>
          <th style="width: 120px">结束时间</th>
          <th>学校</th>
          <th>专业</th>
          <th style="width: 100px">教育程度</th>
          <th style="width: 180px">学历证书</th>
          <th>备注</th>
          <th v-if="editable" style="width: 100px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in localData" :key="index">
          <!-- 开始时间 -->
          <td>
            <NDatePicker
              v-if="editIndex === index"
              :value="parseDate(item.stratDate || '')"
              type="date"
              format="yyyy-MM-dd"
              clearable
              style="width: 100%"
              @update:value="(ts) => handleStartDateChange(ts, index)"
            />
            <span v-else>{{ item.stratDate || '-' }}</span>
          </td>
          <!-- 结束时间 -->
          <td>
            <NDatePicker
              v-if="editIndex === index"
              :value="parseDate(item.endDate || '')"
              type="date"
              format="yyyy-MM-dd"
              clearable
              style="width: 100%"
              @update:value="(ts) => handleEndDateChange(ts, index)"
            />
            <span v-else>{{ item.endDate || '-' }}</span>
          </td>
          <!-- 学校 -->
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.school"
              placeholder="学校名称"
              size="small"
            />
            <span v-else>{{ item.school || '-' }}</span>
          </td>
          <!-- 专业 -->
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.profession"
              placeholder="专业"
              size="small"
            />
            <span v-else>{{ item.profession || '-' }}</span>
          </td>
          <!-- 教育程度 -->
          <td>
            <NSelect
              v-if="editIndex === index"
              v-model:value="item.educationalLevel"
              :options="degreeOptions"
              placeholder="选择学历"
              size="small"
              clearable
            />
            <span v-else>{{ item.educationalLevel || '-' }}</span>
          </td>
          <!-- 学历证书 -->
          <td>
            <template v-if="editIndex === index">
              <NUpload
                :action="uploadUrl"
                :headers="uploadHeaders"
                :data="{ direName: 'degree' }"
                :show-file-list="false"
                @finish="(opt) => handleCertUpload(opt, index)"
              >
                <NButton size="tiny">
                  <template #icon>
                    <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                  </template>
                  上传
                </NButton>
              </NUpload>
            </template>
            <template v-if="item.dataFileList?.length">
              <div class="file-list">
                <a
                  v-for="(file, fIdx) in item.dataFileList"
                  :key="fIdx"
                  :href="file.fileUrl || `/api${file.filePath}`"
                  target="_blank"
                  class="file-link"
                >
                  {{ file.fileName || '证书文件' }}
                </a>
                <NButton
                  v-if="editIndex === index"
                  text
                  type="error"
                  size="tiny"
                  @click="handleRemoveCert(index, fIdx)"
                >
                  <NIcon aria-hidden="true"><CloseOutline /></NIcon>
                </NButton>
              </div>
            </template>
            <span v-else-if="editIndex !== index">-</span>
          </td>
          <!-- 备注 -->
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.remarks"
              placeholder="备注"
              size="small"
            />
            <span v-else>{{ item.remarks || '-' }}</span>
          </td>
          <!-- 操作 -->
          <td v-if="editable">
            <NSpace v-if="editIndex === index">
              <NButton text type="primary" size="tiny" @click="handleSave">
                <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
              </NButton>
            </NSpace>
            <NSpace v-else>
              <NButton text type="primary" size="tiny" @click="handleEdit(index)">
                <NIcon aria-hidden="true"><CreateOutline /></NIcon>
              </NButton>
              <NButton text type="error" size="tiny" @click="handleDelete(index)">
                <NIcon aria-hidden="true"><CloseOutline /></NIcon>
              </NButton>
            </NSpace>
          </td>
        </tr>
        <tr v-if="localData.length === 0">
          <td :colspan="editable ? 8 : 7" class="empty-cell">
            暂无学历信息
          </td>
        </tr>
      </tbody>
    </NTable>
  </div>
</template>

<style scoped>
.education-manager {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.section-actions {
  display: flex;
  gap: 8px;
}

.data-table {
  margin-top: 8px;
}

.data-table td {
  vertical-align: middle;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-link {
  color: #18a058;
  text-decoration: none;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.file-link:hover {
  text-decoration: underline;
}

.empty-cell {
  text-align: center;
  color: #999;
  padding: 24px 0 !important;
}
</style>
