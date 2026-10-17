<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTreeSelect,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import { saveFormDesignInfo } from '@/service/api/formDesign/formDesign';
import { fetchGetAppClassifyTreeByBusinessType } from '@/service/api/app-classify';
import { getAuthorization } from '@/service/request/shared';

interface FormData {
  formId?: number | null;
  formName: string;
  formGroup: number | null;
  marketGroup?: number | null;
  pricingTime: string;
  pricing?: number | null;
  industry?: number | null;
  cover?: string;
  preview?: string;
  type?: number | null;
  canTry?: number | null;
  introduce?: string;
  shelvesMarket: boolean;
  recommend: boolean;
  boutique: boolean;
  selected: boolean;
  useMost: boolean;
  justIn: boolean;
  formVersion?: number;
  description: string;
  onlinFromDisplayArea?: string;
  onlinFromUpdateArea?: string;
  onlinFromFixedColumnWidth?: string;
}

const props = defineProps<{
  visible: boolean;
  formData?: Partial<FormData>;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const loading = ref(false);
const formRef = ref<any>(null);
const treeData = ref<any[]>([]);
const isEdit = computed(() => Boolean(formData.formId));

// 上传相关
const fileAction = '/admin/FileUploadServer/uploadFile';
const uploadHeaders = ref({
  Authorization: getAuthorization() || ''
});
const coverImg = ref('');
const previewImg1 = ref('');
const previewImg2 = ref('');
const previewImg3 = ref('');

// 下拉选项
const pricingTimeOptions = [
  { label: '永久', value: '0' },
  { label: '每年', value: '1' }
];

const marketClassOptions = ref<any[]>([]);
const industryOptions = ref<any[]>([]);
const typesOptions = ref<any[]>([]);

const showModal = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const formData = reactive<FormData>({
  formId: null,
  formName: '',
  formGroup: null,
  marketGroup: null,
  pricingTime: '0',
  pricing: null,
  industry: null,
  cover: '',
  preview: '',
  type: null,
  canTry: null,
  introduce: '',
  shelvesMarket: false,
  recommend: false,
  boutique: false,
  selected: false,
  useMost: false,
  justIn: false,
  formVersion: 1,
  description: '',
  onlinFromDisplayArea: '',
  onlinFromUpdateArea: '',
  onlinFromFixedColumnWidth: ''
});

const rules = {
  formName: { required: true, message: '请输入表单名称', trigger: 'blur' }
};

/**
 * 当前待回显的表单分类值（等待分类树加载完后回填）。
 *
 * 为什么需要这个中间状态：
 *   父组件点"编辑"时会同时做两件事：
 *     1. 把 row 拷贝成 editingForm，传给本组件的 props.formData
 *     2. 把 visible 设为 true，触发 loadTreeData() 异步加载分类树
 *   这两件事在同一帧里发生，但 watch 触发顺序保证：
 *     props.formData watch 先触发，props.visible watch 后触发。
 *   所以"收到回显值"先于"树加载完"，需要在树加载完后再写一次。
 */
const pendingFormGroup = ref<string | null>(null);

watch(
  () => props.formData,
  val => {
    if (val) {
      // 把父组件传过来的全部字段覆盖到本地 formData
      Object.assign(formData, val);

      // 复选框值转 boolean：兼容 '1'、true、1 等多种后端返回格式
      formData.shelvesMarket = toBool(val.shelvesMarket);
      formData.recommend = toBool(val.recommend);
      formData.boutique = toBool(val.boutique);
      formData.selected = toBool(val.selected);
      formData.useMost = toBool(val.useMost);
      formData.justIn = toBool(val.justIn);

      // 修复类型不匹配：
      //   - pricing: 列表有时返回 "2" 字符串，有时返回数字，空时可能是 ""
      //   - canTry: 列表返回 0 (number)，但组件期望 number（直接赋值即可）
      formData.pricing = val.pricing != null && val.pricing !== '' ? Number(val.pricing) : null;

      // 表单分类回显：兼容多种字段名（formGroup / formGroupId / groupId / classifyId）
      // 树数据可能尚未加载完成，先记录到 pendingFormGroup，等树加载完再回填
      const groupId =
        (val as any).formGroup ?? (val as any).formGroupId ?? (val as any).groupId ?? (val as any).classifyId ?? null;
      // 统一转为字符串，避免和 tree-select 的 string key 类型不匹配
      pendingFormGroup.value = groupId != null && groupId !== '' ? String(groupId) : null;
      // 立即写一次：树如果已经加载好就立即回显；树还没好也只是占位，等树加载完会再写一次
      applyPendingFormGroup();

      // 处理封面图（val.cover 存的是相对路径，需要展示时用 coverFullUrl 绝对路径）
      if (val.cover) {
        coverImg.value = (val as any).coverFullUrl || val.cover;
      } else {
        coverImg.value = '';
      }

      // 处理预览图：后端把多张预览图拼成逗号分隔字符串，这里拆出来
      if (val.preview) {
        const previews = val.preview.split(',');
        previewImg1.value = previews[0] || '';
        previewImg2.value = previews[1] || '';
        previewImg3.value = previews[2] || '';
      }
    } else {
      // 父组件传 null：通常是关闭对话框或新建场景，重置表单
      resetForm();
    }
  },
  { immediate: true, deep: true }
);

// 弹窗打开时加载分类树和字典选项
watch(
  () => props.visible,
  val => {
    if (val) {
      loadTreeData();
      loadOptions();
    }
  }
);

/**
 * 把待回显的 formGroup 写到 formData。
 *
 * 之所以需要"待回显"而不是直接赋值：
 *   1. 父组件传 props.formData 时，分类树可能还没加载完（异步）
 *   2. 此时如果直接 formData.formGroup = val.formGroup，n-tree-select 会因为找不到对应 key 而显示空白
 *   3. 所以先用 pendingFormGroup 暂存，等到树加载完再统一写一次
 *
 * 触发时机（两个）：
 *   A. props.formData 变化时（用户点编辑/新建）
 *   B. 分类树加载完成时（loadTreeData 末尾）
 */
function applyPendingFormGroup() {
  formData.formGroup = pendingFormGroup.value as any;
}

// 将各种可能的后端返回格式转换为布尔值
function toBool(val: any): boolean {
  if (val === true || val === false) return val;
  if (val === 1 || val === 0) return val === 1;
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    return v === '1' || v === 'true' || v === 'yes' || v === 'on';
  }
  return false;
}

function resetForm() {
  formData.formId = null;
  formData.formName = '';
  formData.formGroup = null;
  formData.marketGroup = null;
  formData.pricingTime = '0';
  formData.pricing = null;
  formData.industry = null;
  formData.cover = '';
  formData.preview = '';
  formData.type = null;
  formData.canTry = null;
  formData.introduce = '';
  formData.shelvesMarket = false;
  formData.recommend = false;
  formData.boutique = false;
  formData.selected = false;
  formData.useMost = false;
  formData.justIn = false;
  formData.formVersion = 1;
  formData.description = '';
  formData.onlinFromDisplayArea = '';
  formData.onlinFromUpdateArea = '';
  formData.onlinFromFixedColumnWidth = '';
  coverImg.value = '';
  previewImg1.value = '';
  previewImg2.value = '';
  previewImg3.value = '';
  pendingFormGroup.value = null;
}

async function loadTreeData() {
  try {
    // 从"应用分类"中取业务类型为 'form' 的分类树作为表单分类。
    // 注意：这个分类系统和 List.vue 必须使用同一个接口，
    //   否则 List 里的 formGroup 在这里查不到对应节点，回显会失败。
    const res = await fetchGetAppClassifyTreeByBusinessType('form');
    // request 包装层已做 transform（提取 data 字段），正常情况下 res 就是数组。
    // 下面这段 if/else 是兼容某些接口未走 transform 的情况。
    if (Array.isArray(res)) {
      treeData.value = convertTreeData(res);
    } else if (res && typeof res === 'object') {
      const data = res.data || res.rows || [];
      treeData.value = convertTreeData(Array.isArray(data) ? data : []);
    }
    // 关键：树加载完后必须再次调用 applyPendingFormGroup，
    //   否则在"用户先点编辑、树还没回来"这个时间窗里，
    //   formData.formGroup 已经被设了正确的值，
    //   但 <n-tree-select> 因为树为空而显示空白，
    //   后续树加载完组件也不会自动重新匹配选中节点。
    applyPendingFormGroup();
  } catch {
    console.error('加载分类树失败');
  }
}

async function loadOptions() {
  // 这里需要调用字典接口获取选项
  // TODO: 根据后端 API 实现
  // marketClassOptions - 市场分类
  // industryOptions - 行业
  // typesOptions - 标签
}

/**
 * 将后端返回的原始树节点转换为 naive-ui tree-select 需要的格式
 * 关键点：
 *   1. key 统一转为字符串，避免 number vs string 类型不匹配导致回显失败
 *   2. 兼容多种后端字段命名（id / classifyId / value）
 */
function convertTreeData(data: any[]): any[] {
  return data.map(item => {
    const rawKey = item.id ?? item.classifyId ?? item.value;
    return {
      key: rawKey != null ? String(rawKey) : rawKey,
      label: item.classifyName || item.groupName || item.name || item.label || '',
      children: item.children && item.children.length > 0 ? convertTreeData(item.children) : undefined
    };
  });
}

// 上传处理
function handleCoverSuccess(options: any) {
  if (options.file.response?.code === 200) {
    coverImg.value = options.file.response.data.url;
    formData.cover = options.file.response.data.relativeUrl;
    message.success('封面上传成功');
  }
}

function handlePreviewSuccess(options: any) {
  if (options.file.response?.code === 200) {
    previewImg1.value = options.file.response.data.url;
    message.success('预览图1上传成功');
  }
}

function handlePreview2Success(options: any) {
  if (options.file.response?.code === 200) {
    previewImg2.value = options.file.response.data.url;
    message.success('预览图2上传成功');
  }
}

function handlePreview3Success(options: any) {
  if (options.file.response?.code === 200) {
    previewImg3.value = options.file.response.data.url;
    message.success('预览图3上传成功');
  }
}

function handleUploadError() {
  message.error('上传失败');
}

function deleteCoverImg() {
  coverImg.value = '';
  formData.cover = '';
}

function handleCancel() {
  showModal.value = false;
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();

    loading.value = true;

    // 只提交表单编辑需要的字段，避免把列表接口的只读字段（createTime、status 等）也传上去
    const submitData = {
      formId: formData.formId,
      formName: formData.formName,
      formGroup: formData.formGroup,
      marketGroup: formData.marketGroup,
      pricingTime: formData.pricingTime,
      pricing: formData.pricing,
      industry: formData.industry,
      cover: formData.cover,
      type: formData.type,
      canTry: formData.canTry,
      introduce: formData.introduce,
      shelvesMarket: formData.shelvesMarket ? '1' : '0',
      recommend: formData.recommend ? '1' : '0',
      boutique: formData.boutique ? '1' : '0',
      selected: formData.selected ? '1' : '0',
      useMost: formData.useMost ? '1' : '0',
      justIn: formData.justIn ? '1' : '0',
      formVersion: formData.formVersion,
      description: formData.description,
      onlinFromDisplayArea: formData.onlinFromDisplayArea,
      onlinFromUpdateArea: formData.onlinFromUpdateArea,
      onlinFromFixedColumnWidth: formData.onlinFromFixedColumnWidth
    };

    // 处理预览图：把三张预览图拼成逗号分隔字符串
    const previewArr: string[] = [];
    if (previewImg1.value) previewArr.push(previewImg1.value);
    if (previewImg2.value) previewArr.push(previewImg2.value);
    if (previewImg3.value) previewArr.push(previewImg3.value);
    submitData.preview = previewArr.join(',');

    const res: any = await saveFormDesignInfo(submitData);
    const responseData = res?.response?.data ?? res;
    const responseCode = responseData?.code;
    if (responseCode == 200) {
      message.success('保存成功');
      emit('success');
      showModal.value = false;
      resetForm();
    } else {
      message.error(responseData?.msg || responseData?.message || '保存失败');
    }
  } catch {
    console.error('保存失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <NModal
    v-model:show="showModal"
    preset="card"
    :title="isEdit ? '编辑表单' : '新建表单'"
    style="width: 900px; max-width: 95vw"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
      <!-- 第一行：表单名称 + 表单分类 -->
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="表单名称" path="formName">
            <NInput v-model:value="formData.formName" placeholder="请输入表单名称" clearable style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="表单分类" path="formGroup">
            <NTreeSelect
              v-model:value="formData.formGroup"
              :options="treeData"
              placeholder="选择表单分类"
              clearable
              tree-default-expand-all
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第二行：表单简介 -->
      <NFormItem label="表单简介" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入表单简介"
          :rows="2"
          clearable
          style="width: 100%"
        />
      </NFormItem>

      <!-- 第三行：市场属性复选框 -->
      <NFormItem label="市场属性">
        <NSpace vertical>
          <!-- 上架市场：主开关，始终显示 -->
          <NCheckbox v-model:checked="formData.shelvesMarket">上架市场</NCheckbox>
          <!-- 子属性：仅当"上架市场"勾选后才显示 -->
          <!-- 20260825-需求：勾了"上架市场"后面5个子选项才显示 -->
          <NSpace v-if="formData.shelvesMarket" style="padding-left: 28px">
            <NCheckbox v-model:checked="formData.recommend">小编推荐</NCheckbox>
            <NCheckbox v-model:checked="formData.boutique">精品表单</NCheckbox>
            <NCheckbox v-model:checked="formData.selected">行业精选</NCheckbox>
            <NCheckbox v-model:checked="formData.useMost">使用最多</NCheckbox>
            <NCheckbox v-model:checked="formData.justIn">最新上架</NCheckbox>
          </NSpace>
        </NSpace>
      </NFormItem>

      <!-- 第四行：定价 + 试用 -->
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="定价">
            <NInputNumber
              v-model:value="formData.pricing"
              placeholder="为空时免费"
              :min="0"
              :precision="2"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="定价时间">
            <NSelect v-model:value="formData.pricingTime" :options="pricingTimeOptions" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="试用天数">
            <NInputNumber
              v-model:value="formData.canTry"
              placeholder="为空时无限天数"
              :min="0"
              :max="10000"
              style="width: 100%"
            >
              <template #suffix>天</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第五行：市场分类 + 行业 + 标签 -->
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="市场分类">
            <NSelect
              v-model:value="formData.marketGroup"
              :options="marketClassOptions"
              placeholder="请选择"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="行业">
            <NSelect
              v-model:value="formData.industry"
              :options="industryOptions"
              placeholder="选择行业"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="标签">
            <NSelect
              v-model:value="formData.type"
              :options="typesOptions"
              placeholder="选择标签"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第六行：详情显示区域配置 -->
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="详情显示区域">
            <NInput v-model:value="formData.onlinFromDisplayArea" placeholder="请输入" clearable style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="固定宽的列">
            <NInput
              v-model:value="formData.onlinFromFixedColumnWidth"
              placeholder="请输入"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="详情编辑区域">
            <NInput v-model:value="formData.onlinFromUpdateArea" placeholder="请输入" clearable style="width: 100%" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第七行：封面图 + 预览图 -->
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="封面图">
            <NUpload
              :action="fileAction"
              :headers="uploadHeaders"
              :data="{ direName: 'form' }"
              :show-file-list="false"
              :on-success="handleCoverSuccess"
              :on-error="handleUploadError"
              accept="image/jpeg,image/png,image/bmp"
            >
              <NButton v-if="!coverImg" size="small">上传封面图</NButton>
              <div v-else class="cover-preview">
                <img :src="coverImg" alt="封面图" />
                <div class="cover-mask">
                  <NButton size="tiny" @click.stop="deleteCoverImg">删除</NButton>
                </div>
              </div>
            </NUpload>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="预览图">
            <NSpace>
              <NUpload
                :action="fileAction"
                :headers="uploadHeaders"
                :data="{ direName: 'form' }"
                :show-file-list="false"
                :on-success="handlePreviewSuccess"
                :on-error="handleUploadError"
                accept="image/jpeg,image/png,image/bmp"
              >
                <NButton v-if="!previewImg1" size="small">上传预览图1</NButton>
                <div v-else class="preview-img">
                  <img :src="previewImg1" alt="预览图1" />
                </div>
              </NUpload>
              <NUpload
                :action="fileAction"
                :headers="uploadHeaders"
                :data="{ direName: 'form' }"
                :show-file-list="false"
                :on-success="handlePreview2Success"
                :on-error="handleUploadError"
                accept="image/jpeg,image/png,image/bmp"
              >
                <NButton v-if="!previewImg2" size="small">上传预览图2</NButton>
                <div v-else class="preview-img">
                  <img :src="previewImg2" alt="预览图2" />
                </div>
              </NUpload>
              <NUpload
                :action="fileAction"
                :headers="uploadHeaders"
                :data="{ direName: 'form' }"
                :show-file-list="false"
                :on-success="handlePreview3Success"
                :on-error="handleUploadError"
                accept="image/jpeg,image/png,image/bmp"
              >
                <NButton v-if="!previewImg3" size="small">上传预览图3</NButton>
                <div v-else class="preview-img">
                  <img :src="previewImg3" alt="预览图3" />
                </div>
              </NUpload>
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 第八行：表单介绍（富文本） -->
      <NFormItem label="表单介绍">
        <NInput
          v-model:value="formData.introduce"
          type="textarea"
          placeholder="请输入表单介绍"
          :rows="4"
          clearable
          style="width: 100%"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.cover-preview {
  position: relative;
  width: 80px;
  height: 80px;
}

.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 4px;
}

.cover-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
  border-radius: 4px;
}

.cover-preview:hover .cover-mask {
  opacity: 1;
}

.preview-img {
  width: 60px;
  height: 60px;
  margin-right: 8px;
}

.preview-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 4px;
}
</style>
