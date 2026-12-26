<script setup lang="ts">
import { reactive, ref } from 'vue';
import type { FormInstance } from 'element-plus';
import { ElMessage, ElMessageBox } from 'element-plus';
import formFieldVersionApi from '@/service/api/formFieldVersion';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = defineProps<{
  formId: string;
  fieldProp: string;
  content: string;
}>();

const emit = defineEmits<{
  (e: 'version-saved', version: any): void;
  (e: 'restore-version', version: any): void;
}>();

const saveFormRef = ref<FormInstance>();
const drawerVisible = ref(false);
const saveDialogVisible = ref(false);
const previewDialogVisible = ref(false);
const versionList = ref<any[]>([]);
const saving = ref(false);
const saveForm = reactive({
  versionName: '',
  versionDesc: ''
});
const saveRules = reactive({
  versionName: [{ max: 200, message: '版本名称长度不能超过200个字符', trigger: 'blur' }],
  versionDesc: [{ max: 500, message: '版本说明长度不能超过500个字符', trigger: 'blur' }]
});
const previewVersion = ref<any>({});

/**
 * 裸 axios shim 的响应拦截器运行时返回后端 R 信封（{ code, message, data }），
 * 但静态类型仍是 AxiosResponse；在调用边界按旧契约断言为信封类型，运行时不变。
 */
interface VersionApiEnvelope<T = any> {
  code?: string | number;
  message?: string;
  msg?: string;
  data?: T;
}

function showVersionHistory() {
  drawerVisible.value = true;
  loadVersionList();
}

function showSaveDialog() {
  saveDialogVisible.value = true;
  saveForm.versionName = '';
  saveForm.versionDesc = '';
}

async function loadVersionList() {
  try {
    const response = (await formFieldVersionApi.getVersionList({
      formId: props.formId,
      fieldProp: props.fieldProp
    })) as unknown as VersionApiEnvelope<any[]>;
    if (
      response.code === '0' ||
      response.code === 0 ||
      response.code === 200 ||
      response.code === '200' ||
      response.code == null
    ) {
      versionList.value = response.data || [];
    } else {
      ElMessage.error(response.message || '获取版本列表失败');
    }
  } catch (error) {
    console.error('加载版本列表失败:', error);
    ElMessage.error('加载版本列表失败');
  }
}

function handleSaveConfirm() {
  saveFormRef.value?.validate(async valid => {
    if (valid) {
      saving.value = true;
      try {
        const response = (await formFieldVersionApi.saveVersion({
          formId: props.formId,
          fieldProp: props.fieldProp,
          content: props.content,
          versionName: saveForm.versionName,
          versionDesc: saveForm.versionDesc
        })) as unknown as VersionApiEnvelope;
        if (
          response.code === '0' ||
          response.code === 0 ||
          response.code === 200 ||
          response.code === '200' ||
          response.code == null
        ) {
          ElMessage.success('版本保存成功');
          saveDialogVisible.value = false;
          if (drawerVisible.value) {
            loadVersionList();
          }
          emit('version-saved', response.data);
        } else {
          ElMessage.error(response.message || '保存版本失败');
        }
      } catch (error) {
        console.error('保存版本失败:', error);
        ElMessage.error('保存版本失败');
      } finally {
        saving.value = false;
      }
    }
  });
}

function handlePreview(version: any) {
  previewVersion.value = version;
  previewDialogVisible.value = true;
}

function handleRestore(version: any) {
  ElMessageBox.confirm(`确定要恢复到版本 ${version.versionNo} 吗？`, '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
    .then(() => {
      emit('restore-version', version);
      ElMessage.success('版本已恢复');
      drawerVisible.value = false;
    })
    .catch(() => {});
}

async function handleDelete(version: any) {
  try {
    await ElMessageBox.confirm(`确定要删除版本 ${version.versionNo} 吗？此操作不可恢复！`, '警告', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
    try {
      const response = (await formFieldVersionApi.deleteVersion(version.id)) as unknown as VersionApiEnvelope;
      if (
        response.code === '0' ||
        response.code === 0 ||
        response.code === 200 ||
        response.code === '200' ||
        response.code == null
      ) {
        ElMessage.success('版本已删除');
        loadVersionList();
      } else {
        ElMessage.error(response.message || '删除版本失败');
      }
    } catch (error) {
      console.error('删除版本失败:', error);
      ElMessage.error('删除版本失败');
    }
  } catch {
    // 取消删除
  }
}

function handleClose() {
  drawerVisible.value = false;
}

function handleSaveDialogClose() {
  saveFormRef.value?.resetFields();
}

defineExpose({
  showVersionHistory,
  showSaveDialog
});
</script>

<template>
  <!-- 20260105-陈伟华-版本管理组件 -->
  <div class="version-manager">
    <!-- 20260105-陈伟华-版本历史抽屉 -->
    <!-- 20261120-Vue3 修正：Vue2 的 :visible.sync 在 Vue3 已被移除（编译后不产生 onUpdate:visible）， -->
    <ElDrawer
      v-model="drawerVisible"
      :with-header="true"
      size="600"
      direction="rtl"
      title="版本历史"
      @close="handleClose"
    >
      <div class="version-drawer-content">
        <!-- 20260105-陈伟华-版本列表 -->
        <div class="version-list">
          <ElTimeline v-if="versionList.length > 0">
            <ElTimelineItem
              v-for="version in versionList"
              :key="version.id"
              :timestamp="version.createDate"
              placement="top"
            >
              <ElCard shadow="hover" class="version-card">
                <div class="version-header">
                  <div class="version-info">
                    <span class="version-no">版本 {{ version.versionNo }}</span>
                    <span v-if="version.versionName" class="version-name">
                      {{ version.versionName }}
                    </span>
                  </div>
                  <div class="version-actions">
                    <ElButton link icon="el-icon-view" @click="handlePreview(version)">预览</ElButton>
                    <ElButton link icon="el-icon-refresh-left" @click="handleRestore(version)">恢复</ElButton>
                    <ElButton link icon="el-icon-delete" style="color: #f56c6c" @click="handleDelete(version)">
                      删除
                    </ElButton>
                  </div>
                </div>
                <div v-if="version.versionDesc" class="version-desc">
                  {{ version.versionDesc }}
                </div>
                <div class="version-meta">
                  <span>创建人: {{ version.createByName || '未知' }}</span>
                  <span>内容长度: {{ version.contentLength || 0 }} 字符</span>
                </div>
              </ElCard>
            </ElTimelineItem>
          </ElTimeline>
          <!-- 20260307-陈伟华-Element UI 2.13.2 没有 el-empty 组件，使用简单的空状态提示 -->
          <div v-else style="text-align: center; padding: 20px; color: #909399">
            <p>暂无版本历史</p>
          </div>
        </div>
      </div>
    </ElDrawer>

    <!-- 20260105-陈伟华-保存版本对话框 -->
    <ElDialog v-model="saveDialogVisible" title="保存版本" width="500px" @close="handleSaveDialogClose">
      <ElForm ref="saveFormRef" :model="saveForm" :rules="saveRules" label-width="100px">
        <ElFormItem label="版本名称" prop="versionName">
          <ElInput
            v-model="saveForm.versionName"
            placeholder="请输入版本名称，如：初稿、修订版等"
            maxlength="200"
            show-word-limit
          ></ElInput>
        </ElFormItem>
        <ElFormItem label="版本说明" prop="versionDesc">
          <ElInput
            v-model="saveForm.versionDesc"
            type="textarea"
            placeholder="请输入版本说明"
            :rows="4"
            maxlength="500"
            show-word-limit
          ></ElInput>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="saveDialogVisible = false">取 消</ElButton>
          <ElButton type="primary" :loading="saving" @click="handleSaveConfirm">确 定</ElButton>
        </div>
      </template>
    </ElDialog>

    <!-- 20260105-陈伟华-版本预览对话框 -->
    <ElDialog v-model="previewDialogVisible" title="版本预览" width="800px" top="5vh">
      <div class="version-preview">
        <div class="preview-header">
          <span class="preview-version">版本 {{ previewVersion.versionNo }}</span>
          <span v-if="previewVersion.versionName" class="preview-name">
            {{ previewVersion.versionName }}
          </span>
          <span class="preview-date">{{ previewVersion.createDate }}</span>
        </div>
        <div class="preview-content" v-html="sanitizeRichTextHtml(previewVersion.fieldContent)"></div>
      </div>
    </ElDialog>
  </div>
</template>

<style scoped>
/* 20260105-陈伟华-版本管理组件样式 */
.version-manager {
  display: inline-block;
}

.version-drawer-content {
  padding: 0 20px 20px;
  height: calc(100vh - 60px);
  overflow-y: auto;
}

.version-list {
  margin-top: 20px;
}

.version-card {
  margin-bottom: 10px;
}

.version-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.version-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.version-no {
  font-weight: bold;
  color: #409eff;
  font-size: 14px;
}

.version-name {
  color: #606266;
  font-size: 14px;
}

.version-actions {
  display: flex;
  gap: 5px;
}

.version-desc {
  color: #909399;
  font-size: 13px;
  margin-bottom: 10px;
  line-height: 1.5;
}

.version-meta {
  display: flex;
  gap: 20px;
  color: #c0c4cc;
  font-size: 12px;
}

.version-preview {
  max-height: 70vh;
  overflow-y: auto;
}

.preview-header {
  display: flex;
  align-items: center;
  gap: 15px;
  padding-bottom: 15px;
  border-bottom: 1px solid #ebeef5;
  margin-bottom: 15px;
}

.preview-version {
  font-weight: bold;
  color: #409eff;
}

.preview-name {
  color: #606266;
}

.preview-date {
  color: #909399;
  font-size: 12px;
  margin-left: auto;
}

.preview-content {
  padding: 15px;
  background-color: #f5f7fa;
  border-radius: 4px;
  min-height: 200px;
}

/* 20260105-陈伟华-预览内容样式 */
.preview-content :deep(p) {
  margin: 10px 0;
  line-height: 1.8;
}

.preview-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.preview-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 10px 0;
}

.preview-content :deep(table td),
.preview-content :deep(table th) {
  border: 1px solid #ddd;
  padding: 8px;
}
</style>
