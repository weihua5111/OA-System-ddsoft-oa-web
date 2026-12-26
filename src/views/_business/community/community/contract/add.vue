<script setup lang="ts">
/**
 * 新建/编辑合同
 * @author chenweihua
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { FormItemRule, FormRules, UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { AddOutline, ArrowBackOutline, CloudUploadOutline } from '@vicons/ionicons5';
import {
  type CommunityContractCreateDTO,
  fetchContractCreate,
  fetchContractDetail,
  fetchContractUpdate
} from '@/service/api/community';
import type { Contract } from '@/service/api/oa';
import { uploadToHref } from '@/service/api/unified-upload';

defineOptions({ name: 'CommunityContractAdd' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const isEdit = computed(() => Boolean(route.params.id));
const loading = ref(false);
const submitting = ref(false);

type PersonKey = 'responsiblePersons' | 'members' | 'copyPersons';

/**
 * 视图表单：社区合同页在 OA ContractCreateDTO 之外还维护附件 URL、三类人员与备注，
 * 这些扩展字段后端 DTO 暂未声明，故在视图侧建模；提交时整体透传并在边界做精确断言。
 */
interface CommunityContractForm {
  name: string;
  type: string;
  paymentType: string;
  partyA: string;
  partyB: string;
  amount: number | null;
  signDate: string;
  startDate: string;
  endDate: string;
  remark: string;
  attachmentUrls: string[];
  responsiblePersons: string[];
  members: string[];
  copyPersons: string[];
}

/** 详情接口可能回传的 OA Contract 之外的社区扩展字段 */
type ContractDetailExt = Contract & {
  startDate?: string;
  endDate?: string;
  remark?: string;
  attachmentUrls?: string[];
  responsiblePersons?: string[];
  members?: string[];
  copyPersons?: string[];
};

// 合同表单
const formData = reactive<CommunityContractForm>({
  name: '',
  type: '1',
  paymentType: '1',
  partyA: '',
  partyB: '',
  amount: 0,
  signDate: '',
  startDate: '',
  endDate: '',
  remark: '',
  attachmentUrls: [],
  responsiblePersons: [],
  members: [],
  copyPersons: []
});

// 人员输入
const responsiblePersonInput = ref('');
const memberInput = ref('');
const copyPersonInput = ref('');

// 合同类型选项
const contractTypeOptions = [
  { label: '正式合同', value: '1' },
  { label: '临时合同', value: '2' },
  { label: '编外合同', value: '3' }
];

const paymentTypeOptions = [
  { label: '收款', value: '1' },
  { label: '付款', value: '2' }
];

// 日期快捷选项
const dateShortcuts = {
  today: () => Date.now(),
  tomorrow: () => Date.now() + 86400000,
  nextWeek: () => Date.now() + 7 * 86400000,
  nextMonth: () => Date.now() + 30 * 86400000
};

// 表单验证规则
const rules: FormRules = {
  name: [{ required: true, message: '请输入合同名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
  paymentType: [{ required: true, message: '请选择付款类型', trigger: 'change' }]
};

// 附件上传处理（20261123-chenweihua）
// 原 action="/api/upload" 是前端臆造地址（后端无此路由，一直 404），改走统一上传入口。
// file-list 由 formData.attachmentUrls 派生，成功时只往数组里塞 fileHref。
async function handleUploadCustomRequest(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'community');
    formData.attachmentUrls!.push(uploaded.fileHref);
    message.success('上传成功');
    options.onFinish();
  } catch (error) {
    console.error('[community/contract/add] 附件上传失败:', error);
    message.error((error as Error)?.message || '上传失败');
    options.onError();
  }
}

function handleUploadRemove({ file }: { file: UploadFileInfo }) {
  const index = formData.attachmentUrls!.indexOf(file.url || (file as any).response?.url);
  if (index > -1) {
    formData.attachmentUrls!.splice(index, 1);
  }
}

// 添加人员（模板中 ref 会自动解包，故直接接收输入字符串，返回清空后的输入值）
function addPerson(type: PersonKey, value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return value;
  const list = formData[type];
  if (!list.includes(trimmed)) {
    list.push(trimmed);
  }
  return '';
}

// 移除人员
function removePerson(type: PersonKey, name: string) {
  const arr = formData[type];
  const index = arr.indexOf(name);
  if (index > -1) arr.splice(index, 1);
}

// 提交表单
async function handleSubmit() {
  if (!formData.name?.trim()) {
    message.warning('请输入合同名称');
    return;
  }
  submitting.value = true;
  try {
    // 视图扩展字段随表单整体透传，边界处断言为 OA DTO（运行时载荷保持不变）
    const payload = { ...formData } as unknown as CommunityContractCreateDTO;
    if (isEdit.value) {
      await fetchContractUpdate({
        ...payload,
        id: route.params.id as string
      });
      message.success('更新成功');
    } else {
      await fetchContractCreate(payload);
      message.success('创建成功');
    }
    router.push({ path: '/community/contract/list' });
  } catch (e: any) {
    message.error(e.message || '操作失败');
  } finally {
    submitting.value = false;
  }
}

// 返回
function goBack() {
  router.back();
}

// 加载编辑数据
async function loadEditData() {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const { data: flatData, error } = await fetchContractDetail(route.params.id as string);
    if (error || !flatData) throw error ?? new Error('合同详情加载失败');
    const data = flatData as ContractDetailExt;
    Object.assign(formData, {
      name: data.name ?? data.title ?? '',
      type: data.type ? String(data.type) : '1',
      paymentType: data.paymentType ? String(data.paymentType) : '1',
      partyA: data.partyA ?? '',
      partyB: data.partyB ?? '',
      amount: data.amount ?? null,
      signDate: data.signDate?.substring(0, 10) ?? '',
      startDate: data.startDate?.substring(0, 10) ?? data.startTime?.substring(0, 10) ?? '',
      endDate: data.endDate?.substring(0, 10) ?? data.endTime?.substring(0, 10) ?? '',
      remark: data.remark ?? data.remarks ?? '',
      attachmentUrls: data.attachmentUrls ?? [],
      responsiblePersons: data.responsiblePersons ?? [],
      members: data.members ?? [],
      copyPersons: data.copyPersons ?? []
    });
  } catch (e) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadEditData();
});
</script>

<template>
  <div class="community-contract-add p-16px">
    <!-- 操作栏 -->
    <NCard class="mb-16px">
      <div class="flex items-center justify-between">
        <NButton @click="goBack">
          <template #icon>
            <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
          </template>
          返回
        </NButton>
        <NSpace>
          <NButton @click="goBack">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">
            {{ isEdit ? '保存' : '创建' }}
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NCard title="基本信息">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="合同名称" required>
            <NInput v-model:value="formData.name" placeholder="请输入合同名称" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="合同编号">
            <NInput :model-value="isEdit ? undefined : ''" placeholder="系统自动生成" disabled />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="付款类型" required>
            <NSelect v-model:value="formData.paymentType" :options="paymentTypeOptions" placeholder="请选择" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="合同类型" required>
            <NSelect v-model:value="formData.type" :options="contractTypeOptions" placeholder="请选择" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="合同金额">
            <NInputNumber
              v-model:value="formData.amount"
              :min="0"
              :precision="2"
              placeholder="请输入金额"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard title="甲乙方信息" class="mt-16px">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="甲方">
            <NInput v-model:value="formData.partyA" placeholder="请输入甲方名称" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="乙方">
            <NInput v-model:value="formData.partyB" placeholder="请输入乙方名称" />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard title="日期信息" class="mt-16px">
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="签订日期">
            <NDatePicker
              v-model:formatted-value="formData.signDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
              :is-date-disabled="(ts: number) => ts > Date.now()"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="开始日期">
            <NDatePicker
              v-model:formatted-value="formData.startDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="到期日期">
            <NDatePicker
              v-model:formatted-value="formData.endDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
              :shortcuts="dateShortcuts"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard title="人员信息" class="mt-16px">
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="负责人">
            <div class="mb-8px flex flex-wrap gap-8px">
              <NTag
                v-for="person in formData.responsiblePersons"
                :key="person"
                closable
                @close="removePerson('responsiblePersons', person)"
              >
                {{ person }}
              </NTag>
            </div>
            <div class="flex gap-8px">
              <NInput
                v-model:value="responsiblePersonInput"
                placeholder="输入后回车添加"
                @keyup.enter="responsiblePersonInput = addPerson('responsiblePersons', responsiblePersonInput)"
              />
              <NButton @click="responsiblePersonInput = addPerson('responsiblePersons', responsiblePersonInput)">
                <template #icon>
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="参与人">
            <div class="mb-8px flex flex-wrap gap-8px">
              <NTag
                v-for="person in formData.members"
                :key="person"
                type="info"
                closable
                @close="removePerson('members', person)"
              >
                {{ person }}
              </NTag>
            </div>
            <div class="flex gap-8px">
              <NInput
                v-model:value="memberInput"
                placeholder="输入后回车添加"
                @keyup.enter="memberInput = addPerson('members', memberInput)"
              />
              <NButton @click="memberInput = addPerson('members', memberInput)">
                <template #icon>
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="抄送人">
            <div class="mb-8px flex flex-wrap gap-8px">
              <NTag
                v-for="person in formData.copyPersons"
                :key="person"
                type="default"
                closable
                @close="removePerson('copyPersons', person)"
              >
                {{ person }}
              </NTag>
            </div>
            <div class="flex gap-8px">
              <NInput
                v-model:value="copyPersonInput"
                placeholder="输入后回车添加"
                @keyup.enter="copyPersonInput = addPerson('copyPersons', copyPersonInput)"
              />
              <NButton @click="copyPersonInput = addPerson('copyPersons', copyPersonInput)">
                <template #icon>
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard title="备注与附件" class="mt-16px">
      <NFormItem label="备注">
        <NInput v-model:value="formData.remark" type="textarea" :rows="4" placeholder="请输入备注信息" />
      </NFormItem>
      <NFormItem label="附件上传">
        <NUpload
          :custom-request="handleUploadCustomRequest"
          :file-list="
            (formData.attachmentUrls || []).map((url, i) => ({
              id: String(i),
              url,
              name: url.split('/').pop() || '附件',
              status: 'finished' as const
            }))
          "
          :on-remove="handleUploadRemove"
          multiple
          drag-accept="*"
        >
          <NUploadDragger>
            <div class="p-16px text-center">
              <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
              <p class="text-14px text-gray-500">点击或拖拽文件到此处上传</p>
              <p class="text-12px text-gray-400">支持任意格式文件</p>
            </div>
          </NUploadDragger>
        </NUpload>
      </NFormItem>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.community-contract-add {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
