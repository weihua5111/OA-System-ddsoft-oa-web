<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  getFormContent,
  getVersionHistory,
  saveFormContentInfo,
  saveFormDesignInfo
} from '@/service/api/formDesign/formDesign';

const props = defineProps<{
  formId?: string;
  initialName?: string;
  initialContent?: string;
}>();

const emit = defineEmits<{
  (e: 'save', data: { formId: string; version: number }): void;
  (e: 'preview', data: { formId: string; version: number; content: any }): void;
  (e: 'back'): void;
}>();

// 表单名称
const formName = ref(props.initialName || '未命名表单');
// 是否已保存
const isSaved = ref(false);
// 当前版本
const currentVersion = ref(1);
// 版本列表
const versions = ref<{ version: number; createTime?: string }[]>([]);
// 保存中状态
const saving = ref(false);
// 当前表单内容
const currentContent = ref<any>(props.initialContent || {});

// 初始化
function isSuccessResponse(res: any) {
  const code = String(res?.code);
  return code === '200' || code === '0';
}

/**
 * 旧版设计器按 R 信封（code/msg/message/data/records）读取响应，
 * 而 request 扁平封装的静态类型是 { data, error, response }；
 * 在调用边界断言为旧信封类型，运行时取值逻辑保持不变。
 */
interface ToolbarEnvelope<T = any> {
  code?: string | number;
  msg?: string;
  message?: string;
  data?: T;
  records?: any[];
}

function getResponseVersion(data: any): number {
  return data?.formVersion ?? data?.version ?? 1;
}

function getResponseFormId(data: any): string {
  return String(data?.id ?? data?.formId ?? props.formId ?? '');
}

function getResponseFormName(data: any): string {
  return data?.formName ?? data?.name ?? formName.value ?? '未命名表单';
}

function getResponseContent(data: any): string {
  return data?.formContent ?? data?.content ?? '{}';
}

onMounted(async () => {
  if (props.formId) {
    await loadVersions();
  }
});

// 加载版本列表
async function loadVersions() {
  try {
    const res = (await getVersionHistory({
      formId: Number(props.formId),
      pageNo: 1,
      pageSize: 100
    })) as unknown as ToolbarEnvelope<any>;
    if (isSuccessResponse(res) && res.data) {
      const records = Array.isArray(res.data) ? res.data : res.data.records || [];
      versions.value = records.map((r: any) => ({
        version: r.formVersion ?? r.version ?? 1,
        createTime: r.createTime
      }));
      if (versions.value.length > 0) {
        currentVersion.value = versions.value[0].version;
      }
    }
  } catch (error) {
    console.error('加载版本列表失败', error);
  }
}

// 处理保存命令
async function handleSaveCommand(command: 'current' | 'newVersion') {
  saving.value = true;
  try {
    const saveAsNewVersion = command === 'newVersion';
    const contentJson = JSON.stringify(currentContent.value);
    const formIdNum = props.formId ? Number.parseInt(props.formId, 10) : null;
    let currentFormIdNum = formIdNum;

    if (!formIdNum) {
      const saveRes = (await saveFormDesignInfo({
        formName: formName.value,
        formGroup: '',
        description: ''
      })) as unknown as ToolbarEnvelope<any>;
      const ok = saveRes.code === 200 || saveRes.code === '200' || saveRes.code === 0 || saveRes.code === '0';
      if (!ok) {
        throw new Error(saveRes.msg || saveRes.message || '创建表单失败');
      }
      if (!saveRes.data) {
        throw new Error('创建表单返回的 formId 为空');
      }
      currentFormIdNum = Number(saveRes.data);
    } else {
      try {
        await saveFormDesignInfo({
          formId: formIdNum,
          formName: formName.value
        });
      } catch {
        /* 更新表单基本信息失败时继续保存内容 */
      }
    }

    const version = saveAsNewVersion ? (currentVersion.value || 0) + 1 : 1;
    const contentRes = (await saveFormContentInfo({
      formId: currentFormIdNum,
      formVersion: version,
      formContent: contentJson
    })) as unknown as ToolbarEnvelope<any>;

    const contentSuccess =
      contentRes.code === 200 || contentRes.code === '200' || contentRes.code === 0 || contentRes.code === '0';
    if (contentSuccess) {
      isSaved.value = true;
      currentVersion.value = version;
      ElMessage.success(saveAsNewVersion ? `已保存为新版本 V${version}` : '保存成功');
      emit('save', {
        formId: String(currentFormIdNum),
        version
      });
      await loadVersions();
    } else {
      throw new Error(contentRes.msg || contentRes.message || '保存内容失败');
    }
  } catch (error: any) {
    console.error('保存失败', error);
    ElMessage.error(error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

// 处理预览
async function handlePreview() {
  if (!props.formId) {
    ElMessage.warning('请先保存表单');
    return;
  }
  try {
    const res = await getFormContent({
      formId: Number(props.formId),
      version: currentVersion.value
    });
    if (isSuccessResponse(res) && res.data) {
      const contentStr = typeof res.data === 'string' ? res.data : getResponseContent(res.data);
      const content = JSON.parse(contentStr);
      currentContent.value = content;
      emit('preview', {
        formId: props.formId,
        version: currentVersion.value,
        content
      });
    }
  } catch (error) {
    console.error('加载预览失败', error);
    ElMessage.error('加载预览失败');
  }
}

// 处理版本切换
async function handleVersionChange(version: number) {
  if (!props.formId) return;
  try {
    const res = await getFormContent({
      formId: Number(props.formId),
      version
    });
    if (isSuccessResponse(res) && res.data) {
      const contentStr = typeof res.data === 'string' ? res.data : getResponseContent(res.data);
      currentContent.value = JSON.parse(contentStr);
      formName.value = getResponseFormName(res.data);
    }
  } catch (error) {
    console.error('加载版本内容失败', error);
  }
}

// 处理名称变更
function handleNameChange() {
  isSaved.value = false;
}

// 返回
function handleBack() {
  emit('back');
}

// 生成表单编码
function generateFormCode(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9\u4E00-\u9FA5]/g, '')
    .substring(0, 50)
    .toLowerCase();
}

// 格式化日期
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
}

// 更新表单内容（供外部调用）
function updateContent(content: any) {
  currentContent.value = content;
  isSaved.value = false;
}

// 暴露方法给父组件
defineExpose({
  updateContent
});
</script>

<template>
  <div class="form-designer-toolbar">
    <!-- 返回按钮 -->
    <ElButton @click="handleBack">
      <ElIcon><Back /></ElIcon>
      返回
    </ElButton>

    <!-- 表单名称 -->
    <ElInput v-model="formName" placeholder="表单名称" class="form-name-input" @blur="handleNameChange" />

    <!-- 状态标签 -->
    <ElTag v-if="isSaved" type="success" size="small">已保存</ElTag>
    <ElTag v-else type="warning" size="small">未保存</ElTag>

    <!-- 版本下拉框（版本数>1时显示） -->
    <ElSelect
      v-if="versions.length > 1"
      v-model="currentVersion"
      placeholder="选择版本"
      size="small"
      class="version-select"
      @change="handleVersionChange"
    >
      <ElOption v-for="v in versions" :key="v.version" :label="`V${v.version}`" :value="v.version">
        <span>V{{ v.version }}</span>
        <span class="version-date">{{ formatDate(v.createTime) }}</span>
      </ElOption>
    </ElSelect>

    <!-- 保存按钮下拉 -->
    <ElDropdown trigger="click" @command="handleSaveCommand">
      <ElButton type="primary">
        保存
        <ElIcon class="el-icon--right"><ArrowDown /></ElIcon>
      </ElButton>
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem command="current">保存到当前版本</ElDropdownItem>
          <ElDropdownItem command="newVersion">保存并发布新版本</ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>

    <!-- 预览按钮 -->
    <ElButton @click="handlePreview">预览</ElButton>
  </div>
</template>

<style lang="scss" scoped>
.form-designer-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;

  .form-name-input {
    width: 200px;
  }

  .version-select {
    width: 120px;
  }

  .version-date {
    float: right;
    color: #999;
    font-size: 12px;
  }
}
</style>
