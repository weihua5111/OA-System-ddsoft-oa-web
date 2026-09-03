<script setup lang="ts">
/**
 * 会议室新建/编辑组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 归属公司选择（树形下拉）
 * 2. 会议室名称输入
 * 3. 会议室地点输入
 * 4. 会议室类型选择
 * 5. 会议室容量设置
 * 6. 会议室设备输入
 * 7. 资料图上传（支持多张，建议尺寸640X640）
 * 8. 开放日选择（周一至周日多选）
 * 9. 可用时间段设置
 * 10. 会议室说明
 * 
 * @author chenweihua (对齐j前端 meetingRoomAdd.vue)
 */
import { ref, reactive, computed } from 'vue';
import {
  NModal, NForm, NFormItem, NInput, NButton, NSpace, NIcon,
  NTreeSelect, NSelect, NInputNumber, NTimePicker, NUpload,
  NImage, NImageGroup, NCheckboxGroup, NCheckbox, NGrid, NGi,
  useMessage
} from 'naive-ui';
import type { NTreeSelectOption, UploadFile } from 'naive-ui';
;
import dayjs from 'dayjs';
import {
  fetchMeetingRoomCreate, fetchMeetingRoomUpdate,
  fetchMeetingRoomTypeDict,
  type MeetingRoom
} from '@/service/api/oa';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 公司列表（树形） */
  companyList?: NTreeSelectOption[];
  /** 类型列表 */
  typeList?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<Props>(), {
  companyList: () => [],
  typeList: () => []
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

// ==================== 状态定义 ====================

/** 弹窗显示状态 */
const modalShow = ref(false);

/** 确认加载状态 */
const confirmLoading = ref(false);

/** 是否为编辑模式 */
const isEdit = computed(() => !!currentRoom.value);

/** 当前编辑的会议室 */
const currentRoom = ref<MeetingRoom | null>(null);

/** 会议室ID */
const roomId = ref<string | null>(null);

/** 会议室类型列表 */
const typeOptions = computed(() => {
  if (props.typeList.length > 0) return props.typeList;
  return [
    { label: '小型会议室', value: '1' },
    { label: '中型会议室', value: '2' },
    { label: '大型会议室', value: '3' },
    { label: '多功能厅', value: '4' }
  ];
});

/** 表单数据 */
const formData = reactive({
  companyId: null as string | null,
  name: '',
  address: '',
  type: null as string | null,
  capacity: null as number | null,
  device: '',
  memo: '',
  beginOpenTime: null as number | null,
  endOpenTime: null as number | null
});

/** 开放日选项 */
const openDays = ref([
  { key: 1, label: '星期一', checked: false },
  { key: 2, label: '星期二', checked: false },
  { key: 3, label: '星期三', checked: false },
  { key: 4, label: '星期四', checked: false },
  { key: 5, label: '星期五', checked: false },
  { key: 6, label: '星期六', checked: false },
  { key: 7, label: '星期日', checked: false }
]);

/** 会议室图片列表 */
const picList = ref<any[]>([]);

/** 已删除的图片URL */
const deletedFileUrls = ref<string[]>([]);

// ==================== 方法定义 ====================

/**
 * 新增模式
 */
function handleAdd() {
  currentRoom.value = null;
  roomId.value = null;
  resetForm();
  modalShow.value = true;
}

/**
 * 编辑模式
 */
function handleEdit(room: MeetingRoom) {
  currentRoom.value = room;
  roomId.value = room.id || null;
  
  // 填充表单数据
  formData.companyId = room.companyId || room.company?.id || null;
  formData.name = room.name || '';
  formData.address = room.address || '';
  formData.type = room.type || null;
  formData.capacity = room.capacity || null;
  formData.device = room.device || '';
  formData.memo = room.memo || '';
  
  // 处理时间
  if (room.beginOpenTime) {
    const [hours, minutes, seconds] = (room.beginOpenTime as string).split(':');
    formData.beginOpenTime = new Date().setHours(+hours, +minutes, 0);
  }
  if (room.endOpenTime) {
    const [hours, minutes, seconds] = (room.endOpenTime as string).split(':');
    formData.endOpenTime = new Date().setHours(+hours, +minutes, 0);
  }
  
  // 处理开放日
  openDays.value.forEach(day => {
    if (room.openDays) {
      const days = ',' + room.openDays + ',';
      day.checked = days.indexOf(',' + day.key + ',') >= 0;
    } else {
      day.checked = false;
    }
  });
  
  // 处理图片
  picList.value = (room.picList || []).map((pic: any) => ({
    id: pic.id,
    uid: pic.id,
    name: pic.fileName || pic.name,
    status: 'done' as const,
    url: '/api' + (pic.filePath || pic.url),
    relativeUrl: pic.filePath || pic.url
  }));
  
  modalShow.value = true;
}

/**
 * 重置表单
 */
function resetForm() {
  formData.companyId = null;
  formData.name = '';
  formData.address = '';
  formData.type = null;
  formData.capacity = null;
  formData.device = '';
  formData.memo = '';
  formData.beginOpenTime = null;
  formData.endOpenTime = null;
  
  openDays.value.forEach(day => {
    day.checked = false;
  });
  
  picList.value = [];
  deletedFileUrls.value = [];
}

/**
 * 提交表单（对应j前端 handleSubmit）
 */
async function handleSubmit() {
  // 验证必填项
  if (!formData.companyId) {
    message.error('请选择归属公司');
    return;
  }
  if (!formData.name || !formData.name.trim()) {
    message.error('请输入会议室名称');
    return;
  }
  if (!formData.device || !formData.device.trim()) {
    message.error('请输入会议室设备');
    return;
  }
  if (!formData.memo || !formData.memo.trim()) {
    message.error('请输入会议室说明');
    return;
  }
  if (!formData.beginOpenTime || !formData.endOpenTime) {
    message.error('请选择可用时间段');
    return;
  }
  
  // 验证时间
  if (formData.beginOpenTime >= formData.endOpenTime) {
    message.error('结束时间必须大于开始时间');
    return;
  }
  
  // 验证开放日
  const selectedDays = openDays.value.filter(d => d.checked);
  if (selectedDays.length === 0) {
    message.error('请至少选择一个开放日');
    return;
  }
  
  confirmLoading.value = true;
  
  try {
    // 构建提交数据
    const data: any = {
      companyId: formData.companyId,
      name: formData.name,
      address: formData.address,
      type: formData.type,
      capacity: formData.capacity,
      device: formData.device,
      memo: formData.memo,
      beginOpenTime: dayjs(formData.beginOpenTime).format('HH:mm:ss'),
      endOpenTime: dayjs(formData.endOpenTime).format('HH:mm:ss'),
      openDays: selectedDays.map(d => d.key).join(','),
      picList: picList.value
        .filter(p => p.status === 'done')
        .map(p => ({
          fileName: p.name,
          filePath: p.relativeUrl || p.url
        }))
    };
    
    if (isEdit.value && roomId.value) {
      data.id = roomId.value;
      await fetchMeetingRoomUpdate(roomId.value, data);
      message.success('修改成功');
    } else {
      await fetchMeetingRoomCreate(data);
      message.success('创建成功');
    }
    
    modalShow.value = false;
    emit('success');
  } catch (error) {
    console.error('Submit error:', error);
    message.error(isEdit.value ? '修改失败' : '创建失败');
  } finally {
    confirmLoading.value = false;
  }
}

/**
 * 取消
 */
function handleCancel() {
  if (!isEdit.value) {
    // 新增模式下删除已上传的文件
    deletedFileUrls.value.forEach(url => {
      // TODO: 调用文件删除API
      console.log('Delete file:', url);
    });
  }
  modalShow.value = false;
}

/**
 * 开始时间变化
 */
function handleBeginTimeChange(time: number) {
  if (formData.endOpenTime && time >= formData.endOpenTime) {
    message.error('开始时间必须小于结束时间');
  }
}

/**
 * 结束时间变化
 */
function handleEndTimeChange(time: number) {
  if (formData.beginOpenTime && formData.beginOpenTime >= time) {
    message.error('结束时间必须大于开始时间');
  }
}

/**
 * 图片上传前校验
 */
function handleBeforeUpload(file: File): boolean {
  const isImage = ['image/jpeg', 'image/png'].includes(file.type);
  const isLt500K = file.size / 1024 < 500;
  
  if (!isImage) {
    message.error('只能上传JPG/PNG格式的图片');
    return false;
  }
  if (!isLt500K) {
    message.error('图片大小不能超过500KB');
    return false;
  }
  return true;
}

/**
 * 图片变化处理
 */
function handlePicChange({ file, fileList: newFileList }: { file: UploadFile; fileList: any[] }) {
  if (file.status === 'error') {
    message.error('图片上传失败');
  }
  
  // 更新相对路径
  const mappedList = newFileList.map(f => {
    if (f.response?.data) {
      f.relativeUrl = f.response.data.relativeUrl;
      f.url = f.response.data.url;
    }
    return f;
  });
  
  // 处理删除
  if (file.status === 'removed') {
    if (file.relativeUrl || file.response?.data?.relativeUrl) {
      deletedFileUrls.value.push(file.relativeUrl || file.response.data.relativeUrl);
    }
  }
  
  picList.value = mappedList;
}

/**
 * 移除图片
 */
function handleRemovePic(index: number) {
  const pic = picList.value[index];
  if (pic?.relativeUrl) {
    deletedFileUrls.value.push(pic.relativeUrl);
  }
  picList.value.splice(index, 1);
}

/**
 * 切换开放日
 */
function toggleOpenDay(key: number) {
  const day = openDays.value.find(d => d.key === key);
  if (day) {
    day.checked = !day.checked;
  }
}

// 暴露方法给父组件
defineExpose({
  add: handleAdd,
  edit: handleEdit
});
</script>

<template>
  <n-modal
    v-model:show="modalShow"
    preset="dialog"
    :title="isEdit ? '修改会议室' : '新建会议室'"
    :loading="confirmLoading"
    positive-text="确定"
    negative-text="取消"
    style="width: 900px"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <n-form label-placement="left" label-width="100">
      <!-- 归属公司 -->
      <n-form-item label="归属公司" required>
        <n-tree-select
          v-model:value="formData.companyId"
          :options="companyList"
          placeholder="选择归属公司"
          clearable
          style="width: 100%"
        />
      </n-form-item>
      
      <!-- 会议室名称 -->
      <n-form-item label="会议室名称" required>
        <n-input
          v-model:value="formData.name"
          placeholder="请输入会议室名称"
          maxlength="50"
        />
      </n-form-item>
      
      <!-- 会议室地点 -->
      <n-form-item label="会议室地点">
        <n-input
          v-model:value="formData.address"
          placeholder="请输入会议室地点"
          maxlength="100"
        />
      </n-form-item>
      
      <n-grid :cols="2" :x-gap="12">
        <!-- 会议室类型 -->
        <n-gi>
          <n-form-item label="会议室类型">
            <n-select
              v-model:value="formData.type"
              :options="typeOptions"
              placeholder="请选择类型"
            />
          </n-form-item>
        </n-gi>
        
        <!-- 会议室容量 -->
        <n-gi>
          <n-form-item label="会议室容量">
            <n-space>
              <n-input-number
                v-model:value="formData.capacity"
                :min="0"
                style="width: 120px"
              />
              <span>人</span>
            </n-space>
          </n-form-item>
        </n-gi>
      </n-grid>
      
      <!-- 会议室设备 -->
      <n-form-item label="会议室设备" required>
        <n-input
          v-model:value="formData.device"
          type="textarea"
          placeholder="请输入会议室设备"
          :autosize="{ minRows: 2, maxRows: 4 }"
        />
      </n-form-item>
      
      <!-- 资料图 -->
      <n-form-item label="资料图">
        <n-space vertical>
          <n-upload
            :file-list="picList"
            :max="5"
            action="/api/admin/FileUploadServer/uploadFile"
            :data="{ direName: 'meetingroom' }"
            :before-upload="handleBeforeUpload"
            @change="handlePicChange"
            @remove="() => handleRemovePic(picList.indexOf($event))"
            list-type="picture-card"
          >
            <n-button size="small">
              <template #icon>
                <n-icon :component="UploadOutline" aria-hidden="true" />
              </template>
              上传
            </n-button>
          </n-upload>
          <n-text depth="3" style="font-size: 12px">
            建议尺寸：640X640像素，大小不超过500KB，支持JPG、PNG
          </n-text>
        </n-space>
      </n-form-item>
      
      <!-- 开放日 -->
      <n-form-item label="开放日" required>
        <n-space>
          <n-button
            v-for="day in openDays"
            :key="day.key"
            :type="day.checked ? 'primary' : 'default'"
            @click="toggleOpenDay(day.key)"
          >
            {{ day.label }}
          </n-button>
        </n-space>
      </n-form-item>
      
      <!-- 可用时间段 -->
      <n-form-item label="可用时间段" required>
        <n-space align="center">
          <n-time-picker
            v-model:value="formData.beginOpenTime"
            format="HH:mm"
            placeholder="开始时间"
            style="width: 160px"
            @update:value="handleBeginTimeChange"
          />
          <span>-</span>
          <n-time-picker
            v-model:value="formData.endOpenTime"
            format="HH:mm"
            placeholder="结束时间"
            style="width: 160px"
            @update:value="handleEndTimeChange"
          />
        </n-space>
      </n-form-item>
      
      <!-- 会议室说明 -->
      <n-form-item label="会议室说明" required>
        <n-input
          v-model:value="formData.memo"
          type="textarea"
          placeholder="请输入会议室说明"
          :autosize="{ minRows: 3, maxRows: 6 }"
        />
      </n-form-item>
    </n-form>
  </n-modal>
</template>

<style scoped>
</style>
