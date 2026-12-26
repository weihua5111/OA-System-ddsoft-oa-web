<script setup lang="ts">
/**
 * 登录页面预览组件
 * 功能对齐旧tr LoginPreview.vue
 * - 7种登录页面样式模板（middle1-middle7）
 * - 背景颜色选择
 * - 标题文字和颜色编辑
 * - 图片上传（背景图、小图、logo）
 */
// 【对齐旧tr LoginPreview.vue: import】
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSpace,
  NUpload
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { $t } from '@/locales';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

// 【对齐旧tr LoginPreview.vue: withDefaults】
const props = withDefaults(defineProps<Props>(), {
  editPage: () => ({
    sort: 1,
    title1: '智能办公系统'
  }),
  delFileUrl: () => [],
  isEdit: false,
  config: () => ({
    accountFlag: 1,
    mobileFlag: 1,
    wxLogin: 1,
    qqLogin: 1
  })
});

// 【对齐旧tr LoginPreview.vue: emits】
const emit = defineEmits<{
  (e: 'update:editPage', data: typeof props.editPage): void;
  (e: 'ok'): void;
}>();

defineOptions({ name: 'LoginPreview' });

// 【对齐旧tr LoginPreview.vue: Props定义】
interface Props {
  editPage: {
    id?: string;
    sort?: number | string;
    title1?: string;
    title2?: string;
    title3?: string;
    bgColor?: string;
    bgColorRight?: string;
    color1?: string;
    color2?: string;
    color3?: string;
    backGroundPicture?: string;
    smallPicture?: string;
    logo?: string;
    status?: string;
    accountFlag?: number;
    mobileFlag?: number;
    wxLogin?: number;
    qqLogin?: number;
    isPreview?: boolean;
    position?: string;
    positionTwo?: string;
  };
  delFileUrl?: string[];
  isEdit?: boolean;
  config?: {
    accountFlag?: number;
    mobileFlag?: number;
    wxLogin?: number;
    qqLogin?: number;
  };
}

// 【对齐旧tr LoginPreview.vue: data()】
// 本地状态（编辑模式下使用）
const localEditPage = ref<typeof props.editPage>({ ...props.editPage });

// 【对齐旧tr LoginPreview.vue: mounted调试信息】
// 监听props变化
watch(
  () => props.editPage,
  newVal => {
    localEditPage.value = { ...newVal };
  },
  { deep: true }
);

// 【对齐旧tr LoginPreview.vue: predefineColors】
const predefineColors = [
  '#ffffff',
  '#000000',
  '#3a62d7',
  '#1890ff',
  '#52c41a',
  '#faad14',
  '#f5222d',
  '#722ed1',
  '#eb2f96',
  '#13c2c2',
  'rgba(255, 69, 0, 0.68)',
  'rgba(255, 215, 0, 0.68)',
  'rgba(0, 255, 0, 0.68)',
  'rgba(0, 0, 255, 0.68)'
];

// 【对齐旧tr LoginPreview.vue: headers, fileAction, imgUrl】
const headers = {}; // TODO: 需要从Vue.ls获取ACCESS_TOKEN
const fileAction = '/api/admin/FileUploadServer/uploadFile';
const imgUrl = '/api';

// 【对齐旧tr LoginPreview.vue: cardHeadStyle, cardBodyStyle】
const cardHeadStyle = { padding: '0 50px' };
const cardBodyStyle = { padding: 0, margin: 0, height: '100%' };

// 【对齐旧tr LoginPreview.vue: fileList】
const fileList = ref<UploadFileInfo[]>([]);

// 计算属性
// 【对齐旧tr LoginPreview.vue: currentSort】
const currentSort = computed(() => {
  const sort = localEditPage.value.sort;
  if (typeof sort === 'string') return sort;
  return String(sort);
});

// 获取背景样式
// 【对齐旧tr LoginPreview.vue: getBGStyle】
function getBGStyle(typeArr: string[]) {
  let bgStyle = '';
  if (typeArr.includes(currentSort.value) && localEditPage.value.backGroundPicture) {
    bgStyle = `url('${imgUrl}${localEditPage.value.backGroundPicture}')  center / 100% 100% `;
  } else if (typeArr.includes('smallPicture') && localEditPage.value.smallPicture) {
    bgStyle = `url('${imgUrl}${localEditPage.value.smallPicture}')  center / 100% 100% `;
  }
  return bgStyle;
}

// 【对齐旧tr LoginPreview.vue: changePosition】
function changePosition(position: string, type: 'one' | 'two') {
  if (type === 'one') {
    localEditPage.value.position = position;
  } else {
    localEditPage.value.positionTwo = position;
  }
}

const titleSorts = ['1', '2', '3', '4', '5', '6'];
const title2Sorts = ['3', '4'];
const title3Sorts = ['4'];
const bgSorts = ['3', '4', '5', '6', '7'];

function hasTitle1() {
  return titleSorts.includes(currentSort.value);
}

function hasTitle2() {
  return title2Sorts.includes(currentSort.value);
}

function hasTitle3() {
  return title3Sorts.includes(currentSort.value);
}

function hasBgStyle() {
  return bgSorts.includes(currentSort.value);
}

function isSmallBgSort() {
  // currentSort 为字符串口径，统一归一化后比较，兼容后端可能回传数字的运行时情况
  const sort = String(currentSort.value);
  return sort === '3' || sort === '5';
}

// 处理背景颜色变化
// 【对齐旧tr LoginPreview.vue: handleBgColorChange】
function handleBgColorChange(color: string | null) {
  localEditPage.value.bgColor = color || '';
  emitUpdate();
}

// 处理右侧背景颜色变化
// 【对齐旧tr LoginPreview.vue: handleBgColorRightChange】
function handleBgColorRightChange(color: string | null) {
  localEditPage.value.bgColorRight = color || '';
  emitUpdate();
}

// 处理标题颜色变化
// 【对齐旧tr LoginPreview.vue: a-textarea的颜色绑定】
function handleColor1Change(color: string | null) {
  localEditPage.value.color1 = color || '';
  emitUpdate();
}

function handleColor2Change(color: string | null) {
  localEditPage.value.color2 = color || '';
  emitUpdate();
}

function handleColor3Change(color: string | null) {
  localEditPage.value.color3 = color || '';
  emitUpdate();
}

// 处理标题变化（naive NInput 的 input 事件直接回传字符串值，而非 DOM Event）
function handleTitle1Change(value: string) {
  localEditPage.value.title1 = value;
  emitUpdate();
}

function handleTitle2Change(value: string) {
  localEditPage.value.title2 = value;
  emitUpdate();
}

function handleTitle3Change(value: string) {
  localEditPage.value.title3 = value;
  emitUpdate();
}

// 处理图片变化
// 【对齐旧tr LoginPreview.vue: handlePictureChange】
// 图片字段均为可选字符串，限定键集合以避免联合键写入时属性类型交集退化为 undefined
type PictureKey = 'backGroundPicture' | 'smallPicture' | 'logo';

function handlePictureChange(info: { file: UploadFileInfo; fileList: UploadFileInfo[] }, picture: PictureKey) {
  const status = info.file.status;
  if (['', null, undefined].includes(status as any)) return;
  const response = (
    info.file as UploadFileInfo & { response?: { data?: { relativeUrl?: string } } }
  ).response;
  if (response) {
    const oldUrl = localEditPage.value[picture];
    if (oldUrl) {
      props.delFileUrl?.push(oldUrl);
    }
    localEditPage.value[picture] = response.data?.relativeUrl || '';
    fileList.value = [];
    emitUpdate();
  } else {
    fileList.value = info.fileList;
  }
}

// 触发更新事件
// 【对齐旧tr LoginPreview.vue: $forceUpdate】
function emitUpdate() {
  emit('update:editPage', { ...localEditPage.value });
}

// 保存
// 【对齐旧tr LoginPreview.vue: saveLoginPage】
function handleSave() {
  emit('ok');
}

// 预览
// 【对齐旧tr LoginPreview.vue: previewLoginPage】
function handlePreview() {
  emit('ok');
  const routeData = window.open(`/loginpreview?id=${localEditPage.value.id}`, '_blank');
}
</script>

<template>
  <!-- 【对齐旧tr LoginPreview.vue: a-card】 -->
  <NCard :bordered="false" :head-style="cardHeadStyle" :body-style="cardBodyStyle" :class="{ 'card-preview': !isEdit }">
    <!-- 标题栏（仅编辑模式） -->
    <template v-if="isEdit" #header>
      <NSpace>
        <NUpload
          :action="fileAction"
          :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
          :data="{ direName: 'login' }"
          :file-list="fileList"
          :show-file-list="false"
          accept=".jpg, .png"
          @change="(info: any) => handlePictureChange(info, 'backGroundPicture')"
        >
          <NButton size="small">{{ $t('page.personalSetting.login.text1') }}</NButton>
        </NUpload>
      </NSpace>
    </template>

    <template v-if="isEdit" #header-extra>
      <NSpace>
        <NButton type="primary" ghost @click="handleSave">保存</NButton>
        <NButton type="primary" ghost @click="handlePreview">预览</NButton>
      </NSpace>
    </template>

    <!-- 预览容器 -->
    <!-- 【对齐旧tr LoginPreview.vue: .container和.middle+sort】 -->
    <div class="container" :style="{ background: getBGStyle(['1', '2', '3', '5', '7']) }">
      <div :class="'middle' + currentSort">
        <!-- 左侧区块 -->
        <!-- 【对齐旧tr LoginPreview.vue: .middle-left】 -->
        <div
          class="middle-left bg-color-box"
          :style="{
            background: localEditPage.bgColor || (currentSort === '3' ? '#3a62d7' : getBGStyle(['4'])),
            color: localEditPage.color1
          }"
        >
          <!-- 背景颜色选择器（仅编辑模式，样式3/5） -->
          <!-- 【对齐旧tr LoginPreview.vue: el-color-picker】 -->
          <div v-if="isEdit && isSmallBgSort()" class="bg-color-picker">
            <NColorPicker
              v-model:value="localEditPage.bgColor"
              :swatches="predefineColors"
              :show-alpha="true"
              size="small"
              @update:value="handleBgColorChange"
            />
          </div>

          <!-- 标题1（样式1-6） -->
          <!-- 【对齐旧tr LoginPreview.vue: 标题1显示】 -->
          <div v-if="hasTitle1()" class="title-box">
            <NInput
              v-model:value="localEditPage.title1"
              :bordered="false"
              autosize
              class="title1"
              :style="{ color: localEditPage.color1 }"
              @input="handleTitle1Change"
            />
            <div class="title-color-picker">
              <NColorPicker
                v-model:value="localEditPage.color1"
                :swatches="predefineColors"
                :show-alpha="true"
                size="small"
                @update:value="handleColor1Change"
              />
            </div>
          </div>

          <!-- 标题2（样式3/4） -->
          <!-- 【对齐旧tr LoginPreview.vue: 标题2显示】 -->
          <div v-if="hasTitle2()" class="title-box">
            <NInput
              v-model:value="localEditPage.title2"
              :bordered="false"
              autosize
              class="title2"
              :style="{ color: localEditPage.color2, textAlign: (localEditPage.position || 'left') as any }"
              @input="handleTitle2Change"
            />
            <div class="title-color-picker">
              <NColorPicker
                v-model:value="localEditPage.color2"
                :swatches="predefineColors"
                :show-alpha="true"
                size="small"
                @update:value="handleColor2Change"
              />
            </div>
            <div class="title-position">
              <NButton text @click="changePosition('left', 'one')">左</NButton>
              <NButton text @click="changePosition('center', 'one')">中</NButton>
              <NButton text @click="changePosition('right', 'one')">右</NButton>
            </div>
          </div>

          <!-- 标题3（样式4） -->
          <!-- 【对齐旧tr LoginPreview.vue: 标题3显示】 -->
          <div v-if="hasTitle3()" class="title-box">
            <NInput
              v-model:value="localEditPage.title3"
              :bordered="false"
              autosize
              class="title3"
              :style="{ color: localEditPage.color3, textAlign: (localEditPage.positionTwo || 'left') as any }"
              @input="handleTitle3Change"
            />
            <div class="title-color-picker">
              <NColorPicker
                v-model:value="localEditPage.color3"
                :swatches="predefineColors"
                :show-alpha="true"
                size="small"
                @update:value="handleColor3Change"
              />
            </div>
            <div class="title-position">
              <NButton text @click="changePosition('left', 'two')">左</NButton>
              <NButton text @click="changePosition('center', 'two')">中</NButton>
              <NButton text @click="changePosition('right', 'two')">右</NButton>
            </div>
          </div>

          <!-- 小图（样式3） -->
          <!-- 【对齐旧tr LoginPreview.vue: .small-picture for sort 3】 -->
          <div v-if="currentSort === '3'" class="small-picture" :style="{ background: getBGStyle(['smallPicture']) }">
            <NUpload
              v-if="isEdit"
              :action="fileAction"
              :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
              :data="{ direName: 'login' }"
              :file-list="fileList"
              :show-file-list="false"
              accept=".jpg, .png"
              @change="(info: any) => handlePictureChange(info, 'smallPicture')"
            >
              <NButton size="small">更换小图片（尺寸大小：400*280）</NButton>
            </NUpload>
          </div>

          <!-- 小图（样式7） -->
          <!-- 【对齐旧tr LoginPreview.vue: .small-picture for sort 7】 -->
          <div v-if="currentSort === '7'" class="small-picture" :style="{ background: getBGStyle(['smallPicture']) }">
            <NUpload
              v-if="isEdit"
              :action="fileAction"
              :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
              :data="{ direName: 'login' }"
              :file-list="fileList"
              :show-file-list="false"
              accept=".jpg, .png"
              @change="(info: any) => handlePictureChange(info, 'smallPicture')"
            >
              <NButton size="small">更换小图片（尺寸大小：500*435）</NButton>
            </NUpload>
          </div>
        </div>

        <!-- 右侧区块（样式3/4/5/6/7） -->
        <!-- 【对齐旧tr LoginPreview.vue: .middle-right】 -->
        <div
          v-if="hasBgStyle()"
          class="middle-right bg-color-box"
          :style="{ background: localEditPage.bgColorRight || (currentSort === '5' ? '#3a62d7' : '') }"
        >
          <!-- 背景颜色选择器（仅编辑模式，样式5） -->
          <!-- 【对齐旧tr LoginPreview.vue: bgColorRight picker】 -->
          <div v-if="isEdit && currentSort === '5'" class="bg-color-picker-right">
            <NColorPicker
              v-model:value="localEditPage.bgColorRight"
              :swatches="predefineColors"
              :show-alpha="true"
              size="small"
              @update:value="handleBgColorRightChange"
            />
          </div>

          <!-- 右侧图片（样式5） -->
          <!-- 【对齐旧tr LoginPreview.vue: .back-ground for sort 5】 -->
          <div v-if="currentSort === '5'" class="back-ground" :style="{ background: getBGStyle(['smallPicture']) }">
            <NUpload
              v-if="isEdit"
              :action="fileAction"
              :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
              :data="{ direName: 'login' }"
              :file-list="fileList"
              :show-file-list="false"
              accept=".jpg, .png"
              @change="(info: any) => handlePictureChange(info, 'smallPicture')"
            >
              <NButton size="small">更换小图片（尺寸大小：660*575）</NButton>
            </NUpload>
          </div>

          <!-- Logo（样式4/6） -->
          <!-- 【对齐旧tr LoginPreview.vue: .logo for sort 4/6】 -->
          <div v-if="currentSort === '4' || currentSort === '6'" class="logo">
            <img v-if="localEditPage.logo" :src="imgUrl + localEditPage.logo" alt="logo" />
            <NUpload
              v-if="isEdit"
              :action="fileAction"
              :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
              :data="{ direName: 'login' }"
              :file-list="fileList"
              :show-file-list="false"
              accept=".jpg, .png"
              @change="(info: any) => handlePictureChange(info, 'logo')"
            >
              <NButton size="small">更换logo</NButton>
            </NUpload>
          </div>

          <!-- 标题2（样式5） -->
          <!-- 【对齐旧tr LoginPreview.vue: 右侧标题2 for sort 5】 -->
          <div v-if="currentSort === '5'" class="title-box">
            <NInput
              v-model:value="localEditPage.title2"
              :bordered="false"
              autosize
              class="title2"
              :style="{ color: localEditPage.color2, textAlign: (localEditPage.position || 'left') as any }"
              @input="handleTitle2Change"
            />
            <div class="title-color-picker">
              <NColorPicker
                v-model:value="localEditPage.color2"
                :swatches="predefineColors"
                :show-alpha="true"
                size="small"
                @update:value="handleColor2Change"
              />
            </div>
            <div class="title-position">
              <NButton text @click="changePosition('left', 'one')">左</NButton>
              <NButton text @click="changePosition('center', 'one')">中</NButton>
              <NButton text @click="changePosition('right', 'one')">右</NButton>
            </div>
          </div>

          <!-- 标题3（样式5） -->
          <!-- 【对齐旧tr LoginPreview.vue: 右侧标题3 for sort 5】 -->
          <div v-if="currentSort === '5'" class="title-box">
            <NInput
              v-model:value="localEditPage.title3"
              :bordered="false"
              autosize
              class="title3"
              :style="{ color: localEditPage.color3, textAlign: (localEditPage.positionTwo || 'left') as any }"
              @input="handleTitle3Change"
            />
            <div class="title-color-picker">
              <NColorPicker
                v-model:value="localEditPage.color3"
                :swatches="predefineColors"
                :show-alpha="true"
                size="small"
                @update:value="handleColor3Change"
              />
            </div>
            <div class="title-position">
              <NButton text @click="changePosition('left', 'two')">左</NButton>
              <NButton text @click="changePosition('center', 'two')">中</NButton>
              <NButton text @click="changePosition('right', 'two')">右</NButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
/* 【对齐旧tr LoginPreview.vue: .mini-login-page样式】 */
.mini-login-page {
  position: relative;
  padding-bottom: 70%;
  overflow: hidden;
  z-index: 1;
}

.mini-login-page::before {
  content: '';
  position: absolute;
  width: 100%;
  height: 100%;
  z-index: 9999;
}

/* 标题框样式 */
/* 【对齐旧tr LoginPreview.vue: .title-box样式】 */
.title-box {
  width: 100%;
  position: relative;
  border: 1px dotted #dddddd;
  margin: 10px 0;
}

.title1 {
  border: none;
  background: transparent;
  text-align: center;
  font-size: 30px;
  height: auto;
  padding: 15px;
  letter-spacing: 3px;
}

.title2 {
  border: none;
  background: transparent;
  height: auto;
}

.title3 {
  border: none;
  background: transparent;
  font-size: 14px;
  height: auto;
}

.title-color-picker {
  background-color: rgb(var(--container-bg-color));
  position: absolute;
  top: -10px;
  right: -10px;
  display: none;
}

.title-position {
  position: absolute;
  top: -20px;
  right: 40px;
  display: none;
}

.title-box:hover .title-color-picker {
  display: block;
}

.title-box:hover .title-position {
  display: block;
}

/* 背景颜色选择器样式 */
/* 【对齐旧tr LoginPreview.vue: .bg-color-box样式】 */
.bg-color-box {
  position: relative;
}

.bg-color-picker {
  background-color: rgb(var(--container-bg-color));
  position: absolute;
  top: -10px;
  right: -10px;
  display: none;
}

.bg-color-picker-right {
  background-color: rgb(var(--container-bg-color));
  position: absolute;
  top: -10px;
  right: -10px;
  display: none;
}

.bg-color-box:hover .bg-color-picker {
  display: block;
}

.bg-color-box:hover .bg-color-picker-right {
  display: block;
}

/* 容器样式 */
/* 【对齐旧tr LoginPreview.vue: .container样式】 */
.container {
  width: 1920px;
  height: 1080px;
  background: rgb(var(--container-bg-color));
  display: flex;
  justify-content: center;
  align-items: center;
}

/* 样式1/2 */
/* 【对齐旧tr LoginPreview.vue: .middle1, .middle2样式】 */
.middle1,
.middle2 {
  width: 800px;
}

.middle1 .middle-left,
.middle2 .middle-left {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.middle1 .middle-right,
.middle2 .middle-right {
  display: none;
}

/* 样式3/4 */
/* 【对齐旧tr LoginPreview.vue: .middle3, .middle4样式】 */
.middle3,
.middle4 {
  display: flex;
  box-shadow: 0px 1px 46px 0px rgb(224, 232, 240);
}

.middle3 .middle-right,
.middle4 .middle-right {
  flex: 1;
  background: rgb(var(--container-bg-color));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.middle3 {
  width: 1024px;
  height: 520px;
}

.middle3 .middle-left {
  padding: 15px;
  width: 450px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.middle3 .small-picture {
  position: relative;
  width: 100%;
  height: 280px;
  border: 1px solid #f9f7f75c;
  display: flex;
  justify-content: center;
  align-items: center;
}

.middle4 {
  width: 1240px;
  height: 693px;
}

.middle4 .middle-left {
  width: 710px;
  padding: 100px 60px 0px;
}

.middle4 .middle-right .logo {
  position: relative;
  width: 250px;
  height: 100px;
  border: 1px dotted #dddddd;
  overflow: hidden;
  display: flex;
  justify-content: center;
  align-items: center;
}

.middle4 .title-box {
  margin: 10px 0 40px;
}

.middle4 .title1 {
  text-align: center;
}

/* 样式5 */
/* 【对齐旧tr LoginPreview.vue: .middle5样式】 */
.middle5 {
  display: flex;
  width: 1322px;
  height: 840px;
  box-shadow: 0px 1px 46px 0px rgb(224, 232, 240);
}

.middle5 .middle-left {
  flex: 1;
  background: rgb(var(--container-bg-color));
  padding: 80px 80px 80px 50px;
}

.middle5 .middle-right {
  width: 660px;
  text-align: center;
}

.middle5 .middle-right .back-ground {
  border: 1px solid #f9f7f75c;
  width: 100%;
  height: 575px;
}

.middle5 .title-box {
  width: 80%;
  margin: 30px auto;
}

.middle5 .title1 {
  text-align: center;
}

.middle5 .title2,
.middle5 .title3 {
  text-align: center;
}

/* 样式6 */
/* 【对齐旧tr LoginPreview.vue: .middle6样式】 */
.middle6 {
  width: 800px;
  height: 693px;
}

.middle6 .middle-left {
  width: 100%;
  padding: 100px 60px 0px;
}

.middle6 .middle-right {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.middle6 .middle-right .logo {
  position: relative;
  width: 250px;
  height: 100px;
  margin: 0 auto;
  border: 1px dotted #dddddd;
  overflow: hidden;
  display: flex;
  justify-content: center;
  align-items: center;
}

.middle6 .title-box {
  margin: 10px 0 40px;
}

.middle6 .title1 {
  text-align: center;
}

/* 样式7 */
/* 【对齐旧tr LoginPreview.vue: .middle7样式】 */
.middle7 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-gap: 4rem;
  padding: 0 2rem;
}

.middle7 .middle-left {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.middle7 .small-picture {
  position: relative;
  width: 500px;
  height: 435px;
  border: 1px solid #f9f7f7;
  display: flex;
  justify-content: center;
  align-items: center;
}

.middle7 .middle-right {
  width: 686px;
  text-align: center;
}

/* 卡片预览模式 */
/* 【对齐旧tr LoginPreview.vue: .card-preview样式】 */
.card-preview {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
}

.card-preview .container {
  width: 100%;
  height: 100%;
}

.card-preview .title1 {
  font-size: 12px;
  padding: 5px;
}

.card-preview .title2 {
  font-size: 8px;
}

.card-preview .title3 {
  font-size: 6px;
}

.card-preview .middle1,
.card-preview .middle2 {
  width: 60%;
}

.card-preview .middle3 {
  width: 80%;
  height: 80%;
}

.card-preview .middle3 .middle-left {
  width: 45%;
}

.card-preview .middle3 .middle-right {
  width: 55%;
}

.card-preview .middle4 {
  width: 90%;
  height: 90%;
}

.card-preview .middle4 .middle-left {
  width: 60%;
}

.card-preview .middle4 .middle-right {
  width: 40%;
}

.card-preview .middle4 .logo {
  width: 60%;
  height: 40px;
}

.card-preview .middle5 {
  width: 100%;
  height: 100%;
}

.card-preview .middle5 .middle-left {
  width: 50%;
  padding: 15px 15px 15px 8px;
}

.card-preview .middle5 .middle-right {
  width: 50%;
}

.card-preview .middle5 .middle-right .back-ground {
  height: 65%;
}

.card-preview .middle5 .title-box {
  margin: 15px auto;
}

.card-preview .middle7 {
  width: 100%;
  height: 100%;
}

.card-preview .middle7 .middle-left {
  width: 50%;
  padding: 15px 15px 15px 8px;
}

.card-preview .middle7 .middle-right {
  width: 50%;
}
</style>
