<script setup lang="ts">
// 20261115-mavis：对外统一注册中心（选身份 → 填资料 → 上传资质 → 提交）。
// 依赖：demo/identity.ts（submitRegister / ROLE_LABEL）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/register。
// 约束：提交后进入既有准入审核队列（/partner/admission），本页只负责提交与查状态，不自建审核流；
//       演示态不做真实文件上传，附件以文件名占位。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LABEL, submitRegister } from '../../demo/identity';
import type { PortalRole } from '../../demo/identity';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteRegister' });

const router = useRouter();

const REGISTER_ROLES: PortalRole[] = ['supplier', 'dealer', 'partner', 'expert'];
const ROLE_DESC: Record<string, string> = {
  supplier: '投标供应商：可报名参标、缴纳保证金、递交投标文件',
  dealer: '渠道商：可申请授权、提报库存与终端动销',
  partner: '生态伙伴：可参与商机报备、联合营销与分润',
  expert: '评标专家：可接收抽取通知、回避声明与评审打分'
};

const role = ref<PortalRole>('supplier');
const partyName = ref('');
const unifiedCode = ref('');
const contact = ref('');
const files = ref<string[]>([]);
const submitted = ref(false);
const error = ref('');

const roleOptions = computed(() => REGISTER_ROLES.map(r => ({ label: ROLE_LABEL[r], value: r })));

function addFile(): void {
  // 演示态：用编号生成一个附件占位，不做真实上传
  files.value = [...files.value, `资质材料-${files.value.length + 1}.pdf`];
}

function removeFile(index: number): void {
  files.value = files.value.filter((_, i) => i !== index);
}

function onSubmit(): void {
  error.value = '';
  try {
    submitRegister({
      role: role.value,
      partyName: partyName.value.trim(),
      unifiedCode: unifiedCode.value.trim() || undefined,
      contact: contact.value.trim() || undefined,
      attachments: files.value
    });
    submitted.value = true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '提交失败，请稍后重试';
  }
}
</script>

<template>
  <PqSiteShell :show-footer="false">
    <div class="wrap">
      <section v-if="!submitted" class="panel">
        <h1>统一注册中心</h1>
        <p class="desc">一次提交，覆盖供应商、渠道商、生态伙伴与评标专家四类身份</p>

        <NForm label-placement="left" label-width="90" size="small">
          <NFormItem label="注册身份">
            <NSelect :value="role" :options="roleOptions" @update:value="(v: unknown) => (role = v as PortalRole)" />
          </NFormItem>
          <div class="role-desc">{{ ROLE_DESC[role] }}</div>

          <NFormItem label="主体名称" required>
            <NInput
              :value="partyName"
              placeholder="企业或机构全称"
              @update:value="(v: unknown) => (partyName = v as string)"
            />
          </NFormItem>
          <NFormItem label="统一信用代码">
            <NInput
              :value="unifiedCode"
              placeholder="选填，18 位"
              @update:value="(v: unknown) => (unifiedCode = v as string)"
            />
          </NFormItem>
          <NFormItem label="联系人">
            <NInput
              :value="contact"
              placeholder="选填，姓名与电话"
              @update:value="(v: unknown) => (contact = v as string)"
            />
          </NFormItem>

          <NFormItem label="资质材料">
            <div class="files">
              <div v-for="(f, i) in files" :key="f" class="file">
                <span>{{ f }}</span>
                <NButton quaternary size="tiny" @click="removeFile(i)">移除</NButton>
              </div>
              <NButton dashed block @click="addFile">添加资质材料</NButton>
            </div>
          </NFormItem>
        </NForm>

        <NAlert v-if="error" type="error" :bordered="false" class="err">{{ error }}</NAlert>

        <div class="actions">
          <NButton @click="router.push('/procurement/login')">取消</NButton>
          <NButton type="primary" @click="onSubmit">提交注册申请</NButton>
        </div>
      </section>

      <section v-else class="panel">
        <NResult status="success" title="注册申请已提交" description="资料已进入准入审核队列，可在注册进度页查询结论">
          <template #footer>
            <NButton type="primary" @click="router.push('/procurement/register/status')">查询注册进度</NButton>
            <NButton @click="router.push('/procurement')">返回首页</NButton>
          </template>
        </NResult>
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.wrap {
  display: flex;
  justify-content: center;
  padding: 24px 0;
}
.panel {
  width: 100%;
  max-width: 560px;
  padding: 24px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.desc {
  margin: 4px 0 20px;
  font-size: 13px;
  color: var(--pv-muted);
}
.role-desc {
  margin: -8px 0 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.files {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.file {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  font-size: 12px;
  color: var(--pv-text-2);
}
.err {
  margin-bottom: 12px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
</style>
