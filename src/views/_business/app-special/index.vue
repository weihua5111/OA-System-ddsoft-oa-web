<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NGrid,
  NGi,
  NButton,
  NEmpty,
  NSpin,
  NInput,
  NModal,
  NForm,
  NFormItem,
  NSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { getToken } from '@/store/modules/auth/shared';
import { getServiceBaseURL } from '@/utils/service';
import {
  fetchAppSpecialList,
  saveAppSpecial,
  deleteAppSpecial,
  type SpecialDTO
} from '@/service/api/modules/businessSpecial';
import { fetchGetColumnList, fetchGetClassList } from '@/service/api/module';

defineOptions({
  name: 'SpecialList'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();

const { baseURL } = getServiceBaseURL(import.meta.env);
const uploadAction = `${baseURL}/fe/FileUploadServer/uploadFile`;
const document = { direName: 'flow' };

const headers = computed(() => ({
  Authorization: `Bearer ${getToken()}`
}));

const loading = ref(false);
const modalVisible = ref(false);
const editingId = ref<string | null>(null);

// 栏目列表
const columnList = ref<{ id: string; name: string }[]>([]);

// 分类列表
const classifyList = ref<{ id: string; name: string }[]>([]);

// 专题列表
const specialList = ref<any[]>([]);

// 专题表单
const formData = reactive<any>({
  name: '',
  title: '',
  content: '',
  columnId: '',
  type: '',
  coverImage: '',
  image: '',
  backgroundType: '0',
  gradient: {
    type: 'linear',
    degree: 0,
    points: [
      { left: 0, red: 0, green: 0, blue: 0, alpha: 1 },
      { left: 100, red: 255, green: 0, blue: 0, alpha: 1 }
    ]
  },
  serviceId: { name: '', id: '' },
  tJdesp: '',
  classificationName: [{ className: '', appName: '', id: '', idList: [] }],
  applicationId: []
});

// 上传文件列表
const coverFileList = ref<UploadFileInfo[]>([]);
const imageFileList = ref<UploadFileInfo[]>([]);

// 专题列表
async function fetchSpecialList() {
  loading.value = true;
  try {
    const res = await fetchAppSpecialList();
    if (res.data) {
      specialList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载专题列表失败:', error);
  } finally {
    loading.value = false;
  }
}

// 加载栏目列表
async function fetchColumnList() {
  try {
    const res = await fetchGetColumnList({ moduleId: 13 });
    if (res.data) {
      columnList.value = res.data || [];
      if (columnList.value.length > 0) {
        formData.columnId = columnList.value[0].id;
        await fetchClassifyList(columnList.value[0].id);
      }
    }
  } catch (error) {
    console.error('加载栏目列表失败:', error);
  }
}

// 加载分类列表
async function fetchClassifyList(columnId: string) {
  try {
    const res = await fetchGetClassList({ columnId });
    if (res.data) {
      classifyList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载分类列表失败:', error);
  }
}

// 栏目变化
async function handleColumnChange(columnId: string) {
  formData.columnId = columnId;
  await fetchClassifyList(columnId);
}

// 分类变化
function handleClassifyChange(classifyId: string) {
  formData.type = classifyId;
}

// 推荐应用选择
function handleSelectRecommendApp() {
  // TODO: 打开应用选择器
  message.info('请在组件中使用AppSelector组件');
}

// 专题应用选择
function handleSelectClassifyApp(index: number) {
  // TODO: 打开应用选择器
  message.info('请在组件中使用AppSelector组件');
}

// 添加分类
function addClassification() {
  formData.classificationName.push({ className: '', appName: '', id: '', idList: [] });
}

// 删除分类
function removeClassification(index: number) {
  if (formData.classificationName.length > 1) {
    formData.classificationName.splice(index, 1);
  }
}

// 推荐专题选择
function handleRecommendChange(selectedIds: string[]) {
  formData.applicationId = selectedIds;
}

// 封面图片变化
function handleCoverChange(options: { fileList: UploadFileInfo[] }) {
  const urls = options.fileList
    .filter(f => f.status === 'done')
    .map(f => f.response?.data?.relativeUrl || f.url)
    .join(',');
  formData.coverImage = urls;
}

// 背景图片变化
function handleImageChange(options: { fileList: UploadFileInfo[] }) {
  const urls = options.fileList
    .filter(f => f.status === 'done')
    .map(f => f.response?.data?.relativeUrl || f.url)
    .join(',');
  formData.image = urls;
}

// 颜色设置
function setColor() {
  // TODO: 打开颜色选择器
}

// 保存专题
async function handleSubmit() {
  if (!formData.name) {
    message.warning('请输入专题名称');
    return;
  }
  if (!formData.title) {
    message.warning('请输入专题标题');
    return;
  }

  loading.value = true;
  try {
    const submitData: SpecialDTO = {
      name: formData.name,
      title: formData.title,
      content: formData.content,
      coverImage: formData.coverImage,
      description: formData.tJdesp,
      id: editingId.value || undefined
    };

    const res = await saveAppSpecial(submitData);

    if (res.msg === '操作成功' || res.code === 0) {
      message.success(editingId.value ? '编辑成功' : '新增成功');
      modalVisible.value = false;
      await fetchSpecialList();
    } else {
      message.error(res.msg || '操作失败');
    }
  } catch (error) {
    console.error('保存专题失败:', error);
    message.error('保存专题失败');
  } finally {
    loading.value = false;
  }
}

// 打开编辑
function handleEdit(row: any) {
  editingId.value = row.id;
  Object.assign(formData, {
    ...row,
    serviceId: row.serviceId ? JSON.parse(row.serviceId) : { name: '', id: '' },
    classificationName: row.classificationName ? JSON.parse(row.classificationName) : [{ className: '', appName: '', id: '', idList: [] }],
    applicationId: row.applicationId ? JSON.parse(row.applicationId) : []
  });
  modalVisible.value = true;
}

// 打开新增
function handleAdd() {
  editingId.value = null;
  Object.assign(formData, {
    name: '',
    title: '',
    content: '',
    columnId: columnList.value[0]?.id || '',
    type: '',
    coverImage: '',
    image: '',
    backgroundType: '0',
    gradient: {
      type: 'linear',
      degree: 0,
      points: [
        { left: 0, red: 0, green: 0, blue: 0, alpha: 1 },
        { left: 100, red: 255, green: 0, blue: 0, alpha: 1 }
      ]
    },
    serviceId: { name: '', id: '' },
    tJdesp: '',
    classificationName: [{ className: '', appName: '', id: '', idList: [] }],
    applicationId: []
  });
  coverFileList.value = [];
  imageFileList.value = [];
  modalVisible.value = true;
}

// 删除专题
async function handleDelete(row: any) {
  try {
    const res = await deleteAppSpecial(row.id);

    if (res.msg === '操作成功' || res.code === 0) {
      message.success('删除成功');
      await fetchSpecialList();
    } else {
      message.error(res.msg || '删除失败');
    }
  } catch (error) {
    console.error('删除专题失败:', error);
    message.error('删除专题失败');
  }
}

// 查看详情
function handleView(row: any) {
  router.push({ name: 'specialDetail', query: { id: row.id } });
}

onMounted(async () => {
  await fetchColumnList();
  await fetchSpecialList();
});
</script>

<template>
  <div class="special-list">
    <NCard :bordered="false">
      <template #header>
        <div class="flex justify-between items-center">
          <span class="text-18px font-semibold">应用专题管理</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <span class="i-ant-design-plus-outlined" />
            </template>
            新增专题
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <div v-if="specialList.length === 0" class="py-80px">
          <NEmpty description="暂无专题数据" />
        </div>
        <NGrid v-else :cols="4" :x-gap="16" :y-gap="16">
          <NGi v-for="item in specialList" :key="item.id">
            <NCard hoverable @click="handleView(item)">
              <template #header>
                <div class="text-16px font-medium truncate">{{ item.title }}</div>
              </template>
              <div class="flex flex-col gap-8px">
                <img
                  v-if="item.coverImage"
                  :src="item.coverImage"
                  class="w-full h-120px object-cover rounded"
                />
                <div v-else class="w-full h-120px bg-gray-100 rounded flex items-center justify-center">
                  <span class="text-gray-400">暂无封面</span>
                </div>
                <div class="text-14px text-gray-500 truncate">
                  名称：{{ item.name }}
                </div>
                <div class="text-14px text-gray-500 truncate">
                  栏目：{{ item.columnName }}
                </div>
              </div>
              <template #footer>
                <div class="flex justify-end gap-8px">
                  <NButton size="small" @click.stop="handleEdit(item)">编辑</NButton>
                  <NButton size="small" type="error" @click.stop="handleDelete(item)">删除</NButton>
                </div>
              </template>
            </NCard>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :mask-closable="false"
      :title="editingId ? '编辑专题' : '新建专题'"
      :style="{ width: '800px' }"
    >
      <NForm label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="专题名称" required>
              <NInput v-model:value="formData.name" placeholder="请输入专题名称" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="栏目">
              <NSelect
                v-model:value="formData.columnId"
                :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                placeholder="请选择栏目"
                @update:value="handleColumnChange"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="分类">
              <NSelect
                v-model:value="formData.type"
                :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
                placeholder="请选择分类"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="标题">
          <NInput v-model:value="formData.title" placeholder="请输入标题" />
        </NFormItem>

        <NFormItem label="内容">
          <NInput
            v-model:value="formData.content"
            type="textarea"
            placeholder="请输入内容"
            :rows="3"
          />
        </NFormItem>

        <NFormItem label="推荐应用">
          <NInput
            v-model:value="formData.serviceId.name"
            placeholder="点击选择推荐应用"
            readonly
            @click="handleSelectRecommendApp"
          />
        </NFormItem>

        <NFormItem label="推荐理由">
          <NInput v-model:value="formData.tJdesp" placeholder="请输入推荐理由" />
        </NFormItem>

        <!-- 分类应用列表 -->
        <NFormItem label="分类应用">
          <div class="w-full">
            <div
              v-for="(item, index) in formData.classificationName"
              :key="index"
              class="mb-8px flex gap-8px items-center"
            >
              <NInput
                v-model:value="item.className"
                placeholder="分类名称"
                style="width: 120px"
              />
              <NInput
                v-model:value="item.appName"
                placeholder="选择应用"
                readonly
                @click="handleSelectClassifyApp(index)"
                style="flex: 1"
              />
              <NButton
                v-if="index === 0"
                size="small"
                type="primary"
                @click="addClassification"
              >
                <span class="i-ant-design-plus-outlined" />
              </NButton>
              <NButton
                v-if="formData.classificationName.length > 1"
                size="small"
                type="error"
                @click="removeClassification(index)"
              >
                <span class="i-ant-design-minus-outlined" />
              </NButton>
            </div>
          </div>
        </NFormItem>

        <NFormItem label="推荐专题">
          <NSelect
            v-model:value="formData.applicationId"
            :options="specialList.map(s => ({ label: s.name, value: s.id }))"
            placeholder="选择推荐专题"
            multiple
            @update:value="handleRecommendChange"
          />
        </NFormItem>

        <NFormItem label="背景类型">
          <NSelect
            v-model:value="formData.backgroundType"
            :options="[
              { label: '颜色', value: '0' },
              { label: '图片', value: '1' }
            ]"
            style="width: 120px"
          />
        </NFormItem>

        <NFormItem v-if="formData.backgroundType === '0'" label="背景颜色">
          <NButton @click="setColor">颜色设置</NButton>
        </NFormItem>

        <NFormItem v-if="formData.backgroundType === '1'" label="背景图片">
          <NUpload
            :action="uploadAction"
            :headers="headers"
            :data="document"
            :file-list="imageFileList"
            :max="1"
            accept=".jpg,.png"
            @update:file-list="handleImageChange"
          >
            <NButton>选择图片</NButton>
          </NUpload>
        </NFormItem>

        <NFormItem label="封面图片">
          <NUpload
            :action="uploadAction"
            :headers="headers"
            :data="document"
            :file-list="coverFileList"
            :max="1"
            accept=".jpg,.png"
            @update:file-list="handleCoverChange"
          >
            <NButton>选择封面</NButton>
          </NUpload>
        </NFormItem>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.special-list {
  padding: 16px;
}
</style>
