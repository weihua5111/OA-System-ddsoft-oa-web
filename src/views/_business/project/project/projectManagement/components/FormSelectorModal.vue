<script setup lang="ts">
/**
 * 表单选择器弹窗
 *
 * 用途：项目配置页「绑定表单」时弹出，从表单设计器（/formdesign）已保存的表单中挑选一个。
 *
 * 设计要点：
 * 1. 列表走表单设计器同一数据源 POST /admin/formDesign/findFormPage，
 *    保证「选择器里能选的」与「/formdesign 列表看到的」完全一致；
 *    早前用的 /flow/form/list 属于工作流侧另一套表，与本模块表单不是同一批数据。
 * 2. 可见范围由后端强制收敛（管理员全部 / 非管理员仅本人创建），前端通过 /isAdmin
 *    拿到身份只为给出准确提示文案，不做任何过滤决策 —— 否则改个请求参数就能越权。
 * 3. 关键字过滤走本地：表单总量是百级，服务端再跑一次分页反而会打断输入的即时反馈。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NEmpty, NIcon, NInput, NModal, NScrollbar, NSpin, NTag, useMessage } from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';
import { getFormDesignIsAdmin, getFormDesignPage } from '@/service/api/formDesign/formDesign';

/** 表单列表项：只保留绑定场景需要的字段，避免把后端整个 DTO 透传到视图层 */
interface FormOption {
  /** 表单 ID 保持字符串：后端表单设计接口返回的 id 是字符串（雪花/bigint），
   *  转 number 会丢精度并导致选中回显错绑，故全程用 string */
  id: string;
  name: string;
  code: string;
  version: number;
  remark?: string;
  updateTime?: string;
  /** 创建人名称，非管理员场景下用于确认「这是我建的」 */
  createUserName?: string;
}

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 已绑定的表单 ID，用于回显选中态；与 FormOption.id 一致用 string，避免父组件传字符串触发类型校验告警 */
  selectedId?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  selectedId: null
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'complete', form: FormOption): void;
}>();

const message = useMessage();

const loading = ref(false);
const keyword = ref('');
const formList = ref<FormOption[]>([]);
/** 弹窗内的临时选中项，点「确定」才向父组件提交，取消则丢弃；类型与 selectedId/FormOption.id 保持一致用 string */
const tempSelectedId = ref<string | null>(null);
/**
 * 当前用户是否管理员。null 表示尚未拿到结果（接口未返回时不提示，
 * 避免默认文案与实际可见范围不一致造成困惑）。
 */
const isAdmin = ref<boolean | null>(null);

/** 按名称/编码过滤，两个字段都能命中，便于按 code 精确找 */
const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return formList.value;
  return formList.value.filter(
    item => item.name.toLowerCase().includes(kw) || (item.code || '').toLowerCase().includes(kw)
  );
});

/**
 * 查询当前用户身份，用于提示文案。
 * 失败时保持 null：宁可不说，也不要错误地宣称「可绑定全部表单」。
 */
async function loadAdminFlag() {
  try {
    const res: any = await getFormDesignIsAdmin();
    // request 包装层通常已解出 data，这里两种结构都兼容
    const value = res?.data ?? res;
    isAdmin.value = value === true || value === 'true';
  } catch (error) {
    console.error('获取表单可见范围身份失败:', error);
    isAdmin.value = null;
  }
}

/**
 * 加载表单列表。
 *
 * 后端按登录身份自动收敛范围：管理员全量、其他用户仅本人创建，
 * 因此这里不需要也不能传「用户ID」之类的参数去指定范围。
 */
async function loadFormList() {
  loading.value = true;
  try {
    const res: any = await getFormDesignPage({ pageNo: 1, pageSize: 200 });
    // 兼容后端多种返回结构（findFormPage 返回 { data, totalCount, pageNo, pageSize }）
    const payload = res?.data ?? res;
    const list = payload?.data || payload?.records || payload?.list || payload?.rows || [];
    formList.value = (Array.isArray(list) ? list : []).map((item: any) => {
      // 统一转成字符串：后端 id 类型不稳定（雪花 ID 为字符串、个别环境可能是数字），
      // 收敛成 string 可保证 FormOption.id / selectedId / 选中比较（===）类型始终一致。
      const id = String(item.formId ?? item.id ?? '');
      return {
        id,
        name: item.formName || item.name || `表单-${id}`,
        code: item.formCode || item.code || '',
        version: item.formVersion ?? item.version ?? 1,
        remark: item.description || item.remark,
        updateTime: item.updateTime || item.createTime,
        createUserName: item.createUserName || item.createBy
      };
    });
  } catch (error) {
    console.error('加载表单列表失败:', error);
    message.error('加载表单列表失败');
    formList.value = [];
  } finally {
    loading.value = false;
  }
}

/** 每次打开重新拉取并同步回显选中态 */
watch(
  () => props.visible,
  val => {
    if (val) {
      keyword.value = '';
      tempSelectedId.value = props.selectedId ?? null;
      loadAdminFlag();
      loadFormList();
    }
  }
);

/** 单击行即选中；再次点击同一行取消选中，避免误选后无法撤销 */
function handleSelect(item: FormOption) {
  tempSelectedId.value = tempSelectedId.value === item.id ? null : item.id;
}

function handleClose() {
  emit('update:visible', false);
}

function handleConfirm() {
  const target = formList.value.find(item => item.id === tempSelectedId.value);
  if (!target) {
    message.warning('请先选择一个表单');
    return;
  }
  emit('complete', target);
  emit('update:visible', false);
}

/** 时间字符串直接截到日期，绑定场景不需要精确到秒 */
function formatDate(value?: string) {
  if (!value) return '-';
  return value.length >= 10 ? value.slice(0, 10) : value;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择表单"
    style="width: 760px; max-height: 80vh"
    :mask-closable="false"
    @update:show="emit('update:visible', $event)"
  >
    <div class="form-selector">
      <!-- 可见范围提示：管理员可绑全部；普通用户仅能绑自己创建的表单（由后端强制过滤） -->
      <NAlert v-if="isAdmin === true" type="info" :bordered="false" class="scope-alert">
        当前为管理员，可绑定全部表单
      </NAlert>
      <NAlert v-else-if="isAdmin === false" type="warning" :bordered="false" class="scope-alert">
        仅可绑定本人创建的表单
      </NAlert>

      <NInput v-model="keyword" clearable placeholder="搜索表单名称或编码">
        <template #prefix>
          <NIcon :component="SearchOutline" aria-hidden="true" />
        </template>
      </NInput>

      <NSpin :show="loading">
        <NScrollbar class="form-selector-list">
          <NEmpty v-if="!loading && filteredList.length === 0" description="暂无可用表单" class="form-selector-empty" />

          <div
            v-for="item in filteredList"
            :key="item.id"
            class="form-item"
            :class="{ 'form-item-active': tempSelectedId === item.id }"
            role="button"
            tabindex="0"
            @click="handleSelect(item)"
            @keydown.enter.prevent="handleSelect(item)"
            @keydown.space.prevent="handleSelect(item)"
          >
            <div class="form-item-main">
              <div class="form-item-name">
                {{ item.name }}
                <NTag size="small" type="info" :bordered="false">v{{ item.version }}</NTag>
              </div>
              <div class="form-item-meta">
                <span v-if="item.code">编码：{{ item.code }}</span>
                <span v-if="item.createUserName">创建人：{{ item.createUserName }}</span>
                <span>更新：{{ formatDate(item.updateTime) }}</span>
              </div>
            </div>
            <div class="form-item-radio">
              <span class="radio-dot" :class="{ 'radio-dot-checked': tempSelectedId === item.id }"></span>
            </div>
          </div>
        </NScrollbar>
      </NSpin>
    </div>

    <template #footer>
      <div class="form-selector-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :disabled="tempSelectedId === null" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.form-selector {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scope-alert {
  border-radius: 6px;
}

.form-selector-list {
  max-height: 46vh;
  min-height: 160px;
}

.form-selector-empty {
  padding: 48px 0;
}

.form-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border: 1px solid #ebedf0;
  border-radius: 6px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.2s;
  background: var(--surface-bg-color);
}

.form-item:hover {
  border-color: rgb(var(--primary-color));
  background: #f5faff;
}

.form-item-active {
  border-color: rgb(var(--primary-color));
  background: #eef7ff;
}

.form-item-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.form-item-meta {
  margin-top: 6px;
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.radio-dot {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 1px solid var(--line-color);
  border-radius: 50%;
  position: relative;
}

.radio-dot-checked {
  border-color: rgb(var(--primary-color));
}

.radio-dot-checked::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
}

.form-selector-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
