<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import moment from 'dayjs';
import { userApi } from '@/service/api/system/user';
import { useAuthStore } from '@/store/modules/auth';

const props = defineProps<{
  column: any;
  value: any[];
}>();

const emit = defineEmits<{
  (e: 'update:value', val: any[]): void;
}>();

const authStore = useAuthStore();
const url = ref('/api');
const opinionIndex = ref(-1);
const opinionData = ref<any[]>([]);
const opinionText = ref('');
const selectOpinion = ref('');
const opinionList = ref<any[]>([]);
const dialogVisible = ref(false);
const optionValue = ref('');

function userInfo(): any {
  // 旧版用户信息同时存在顶层 id/name/autographPhoto 与 user 嵌套两种形态，按 any 保留运行时访问
  return authStore.userInfo as any;
}

function hasNoSignature(signature: any) {
  return [undefined, null, ''].includes(signature);
}

function addOption() {
  optionValue.value = '';
  dialogVisible.value = true;
}

function handleClose() {
  dialogVisible.value = false;
}

function saveOption() {
  if (optionValue.value != '') {
    userApi
      .saveUserCommonWords({ userId: userInfo()?.user?.id || userInfo()?.id, str: optionValue.value })
      .then(res => {
        if (res.code == 0) {
          getOpinionList();
        }
      });
  }
  dialogVisible.value = false;
}

function delOption(id: string) {
  ElMessageBox.confirm('是否删除?', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
    .then(() => {
      userApi.delUserCommonWords({ id }).then(res => {
        if (res.code == 0) {
          getOpinionList();
        }
      });
    })
    .catch(() => {});
}

function setOpinionData(multi: boolean, val?: any) {
  url.value = '/api';
  if (val === undefined) {
    url.value = '';
    const date = new Date();
    const dateValue = moment(date).format(props.column.dateFormat ? props.column.dateFormat : 'YYYY-MM-DD HH:mm:ss');
    if (multi) {
      opinionData.value = [
        {
          value: '逐个保存意见样式--1',
          userData: { id: '1', name: '用户1', signature: '/png/other/autograph-photo.png' },
          date,
          dateValue
        },
        {
          value: '逐个保存意见样式--2',
          userData: { id: '2', name: '用户2', signature: '/png/other/autograph-photo.png' },
          date,
          dateValue
        }
      ];
    } else {
      opinionData.value = [
        {
          value: '意见显示样式',
          userData: { id: '1', name: '用户', signature: '/png/other/autograph-photo.png' },
          date,
          dateValue
        }
      ];
    }
  } else {
    opinionData.value = val;
  }
}

function getOpinionList() {
  userApi.getUserCommonWords({ userId: userInfo().id }).then(res => {
    if (res.code == 0) {
      opinionList.value = res.data;
    }
  });
}

function handleOpinionSelect(val: string) {
  if (props.column.selectReplace) {
    opinionText.value = val;
  } else {
    opinionText.value += val;
  }
}

function setOpinion() {
  if (opinionText.value) {
    const date = new Date();
    const dateValue = moment(date).format(props.column.dateFormat ? props.column.dateFormat : 'YYYY-MM-DD HH:mm:ss');
    let autographPhoto;
    if (userInfo().autographPhoto == null) {
      userInfo().autographPhoto = '';
    }
    if (userInfo().autographPhoto != '') {
      userInfo().autographPhoto = userInfo().autographPhoto.replace('/oa', '');
      autographPhoto = `/api${userInfo().autographPhoto}`;
    }
    const data = {
      value: opinionText.value,
      userData: { id: userInfo().id, name: userInfo().name, signature: autographPhoto },
      date,
      dateValue
    };
    if (props.column.multipleValue) {
      if (opinionIndex.value == -1) {
        opinionIndex.value = opinionData.value.length;
      }
      opinionData.value[opinionIndex.value] = data;
    } else {
      opinionData.value[0] = data;
    }
  } else {
    ElMessage.error('意见不能为空！');
  }

  handleOpinionChange(-1, '');
}

function handleOpinionChange(index: number, text: string) {
  opinionIndex.value = index;
  opinionText.value = text;
  selectOpinion.value = '';
}

function handleOpinionDelete(index: number) {
  opinionData.value.splice(index, 1);
}

function setOpinionImg(str: string) {
  if (str.includes('/api')) {
    return str;
  }
  const text = `/api${str}`;
  return text;
}

watch(
  () => props.column.multipleValue,
  function (val) {
    if (props.value === undefined) {
      setOpinionData(val);
    }
  }
);

watch(
  () => opinionData.value,
  val => {
    emit('update:value', val);
  },
  { deep: true }
);

watch(
  () => props.value,
  val => {
    setOpinionData(props.column.multipleValue, val);
  },
  { deep: true }
);

onMounted(() => {
  setOpinionData(props.column.multipleValue, props.value);
  getOpinionList();
});
</script>

<template>
  <div>
    <div v-if="column.secret">
      <div v-for="(d, index) in opinionData" :key="index" class="opinion-box">
        <span>......</span>
        <ElDivider v-if="column.pictureSignature" class="opinion-divider"></ElDivider>
      </div>
    </div>
    <div v-else>
      <div v-for="(d, index) in opinionData" :key="index" class="opinion-box">
        <div v-if="!column.pictureSignature" class="text-signature">
          <span>{{ d.userData.name }}({{ d.dateValue }})：</span>
        </div>
        <ElInput
          v-model="d.value"
          type="textarea"
          autosize
          style="resize: none"
          :readonly="true"
          class="hidden-textarea"
          :class="{ 'change-textarea': opinionIndex == index }"
        ></ElInput>
        <ElButton
          v-if="!column.readonly && opinionIndex == index"
          class="opinion-action-change"
          type="info"
          :size="'mini' as any"
          @click="handleOpinionChange(-1, '')"
        >
          <i class="el-icon-loading"></i>
          &nbsp;&nbsp;&nbsp;&nbsp;意见修改中，点击取消
        </ElButton>
        <ElButton
          v-if="!column.readonly && opinionIndex != index && column.currentUserModify && d.userData.id == userInfo().id"
          class="opinion-action-change"
          type="success"
          icon="el-icon-edit"
          :size="'mini' as any"
          title="修改"
          circle
          @click="handleOpinionChange(index, d.value)"
        ></ElButton>
        <ElButton
          v-if="!column.readonly && column.currentUserModify && d.userData.id == userInfo().id"
          class="opinion-action-delete"
          type="danger"
          icon="el-icon-delete"
          :size="'mini' as any"
          title="删除"
          circle
          @click="handleOpinionDelete(index)"
        ></ElButton>
        <div v-if="column.pictureSignature" class="text-signature-picture">
          <div
            v-if="hasNoSignature(d.userData.signature)"
            :style="{ width: '100px', height: '40px', lineHeight: '40px', display: 'contents' }"
          >
            {{ d.userData.name }}
          </div>
          <img v-else :style="{ width: '100px', height: '40px' }" :src="setOpinionImg(d.userData.signature)" />
          <div>{{ d.dateValue }}</div>
          <ElDivider class="opinion-divider"></ElDivider>
        </div>
      </div>
    </div>

    <template v-if="!column.readonly">
      <ElInput
        v-model="opinionText"
        type="textarea"
        :autosize="{ minRows: column.minRows || 2, maxRows: column.maxRows || 4 }"
        :placeholder="column.placeholder ? column.placeholder : '请填写意见'"
        :max-length="column.maxlength"
        :show-word-limit="column.showWordLimit"
      ></ElInput>

      <div class="opinion-editor">
        <span>我的意见</span>
        <ElSelect
          v-model="selectOpinion"
          :style="{ width: '50% !important', margin: '0 10px' }"
          placeholder="请选择意见"
          size="small"
          @change="handleOpinionSelect"
        >
          <ElOption key="-1" value="增加常用意见">
            <span
              style="display: block; width: 100%; color: #87d068"
              role="button"
              tabindex="0"
              @click.stop="addOption()"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              增加常用意见
            </span>
          </ElOption>
          <ElOption v-for="(opinion, index) in opinionList" :key="index" :value="opinion.content">
            <span>{{ opinion.content }}</span>
            <i
              class="el-icon-delete"
              style="color: #f56c6c; position: absolute; right: 10px"
              @click.stop="delOption(opinion.id)"
            ></i>
          </ElOption>
        </ElSelect>
        <ElButton type="primary" size="small" @click="setOpinion">保存意见</ElButton>
      </div>
      <!-- 20261120-Vue3 修正：Vue2 的 :visible.sync 在 Vue3 已被移除（编译后不产生 onUpdate:visible， -->
      <ElDialog
        v-model="dialogVisible"
        title="新增意见"
        width="300px"
        :modal-append-to-body="false"
        :append-to-body="false"
        :before-close="handleClose"
      >
        <ElInput v-model="optionValue"></ElInput>
        <template #footer>
          <ElButton type="primary" @click="saveOption">确 定</ElButton>
        </template>
      </ElDialog>
    </template>
  </div>
</template>

<style lang="less" scoped>
.opinion-box {
  position: relative;
  line-height: initial;
  margin: 10px 0;
}

.opinion-editor {
  margin: 10px 0;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-flow: row wrap;
}

.hidden-input :deep(.el-textarea__inner) {
  padding: 0;
  margin: 0;
  border-style: none;
  background: none;
}
.change-textarea {
  background-color: #409eff23;
  border-left: 3px solid #409eff;
  padding: 5px 12px;
}
.text-signature {
  color: blue;
}
.text-signature-picture {
  text-align: right;
}
.opinion-divider {
  margin: 5px 0;
}
.opinion-action-change {
  position: absolute;
  right: 50px;
}
.opinion-action-delete {
  position: absolute;
  right: 5px;
}
</style>
