<script setup lang="ts">
// 20261115-chenweihua：档案页「联系人」页签（表格 + 新建/编辑弹窗，从 detail.vue 抽出）。
// 为什么要抽：detail.vue 一度 766 行，超出「新增 .vue ≤500 行」硬规则；
// 联系人是独立业务对象，其表单与写操作整块搬到这里，档案页只留页签编排。
import { computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import { type Contact, db, pushToast, removeContact, saveContact } from '../demo/store';

const props = defineProps<{ partnerId: string }>();

defineOptions({ name: 'PvPartnerContactsTab' });

const contacts = computed(() => db.contacts.filter(c => c.partnerId === props.partnerId));

const contactModal = ref(false);
const contactForm = reactive({ id: '', name: '', title: '', decisionRole: '', phone: '', email: '', isPrimary: false });

/** 打开联系人弹窗：不传 row 为新建，传 row 为编辑并回填 */
function openContact(row?: Contact): void {
  Object.assign(contactForm, {
    id: row?.id ?? '',
    name: row?.name ?? '',
    title: row?.title ?? '',
    decisionRole: row?.decisionRole ?? '',
    phone: row?.phone ?? '',
    email: row?.email ?? '',
    isPrimary: row?.isPrimary ?? false
  });
  contactModal.value = true;
}

function submitContact(): void {
  if (!contactForm.name.trim()) {
    pushToast('warning', '请填写联系人姓名');
    return;
  }
  const { id: cid, ...rest } = contactForm;
  // 「默认联系人」全伙伴只应有一个：勾了就顺手把同伙伴其它联系人的标记清掉，
  // 否则表格里会出现两颗★，看不出谁是默认对接人。
  if (rest.isPrimary) {
    contacts.value.forEach(c => {
      c.isPrimary = false;
    });
  }
  saveContact({ ...rest, id: cid, partnerId: props.partnerId });
  contactModal.value = false;
}

const contactColumns = computed<DataTableColumns<Contact>>(() => [
  { title: '姓名', key: 'name' },
  { title: '职务', key: 'title' },
  { title: '决策链', key: 'decisionRole' },
  { title: '电话', key: 'phone' },
  { title: '邮箱', key: 'email' },
  { title: '默认', key: 'isPrimary', width: 56, render: r => (r.isPrimary ? '★' : '') },
  {
    title: '操作',
    key: 'actions',
    width: 108,
    render: r =>
      h(NSpace, { size: 4, wrap: false }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openContact(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeContact(r.id) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该联系人？'
          }
        )
      ])
  }
]);

/** 20261115-chenweihua：弹框尺寸用脚本常量绑定（弹框 teleport 到 body，scoped 类够不到） */
const contactModalStyle = { width: '480px' };
</script>

<template>
  <div class="ctab">
    <!--
      20261115-chenweihua：新建按钮从档案页的页签 suffix 插槽搬到这里，
      与表格、弹窗同属一个组件，父级只管页签编排。
    -->
    <div class="ctab-bar">
      <NButton size="tiny" type="primary" @click="openContact()">＋ 新建联系人</NButton>
    </div>
    <NDataTable size="small" :bordered="false" :data="contacts" :columns="contactColumns" />

    <!--
    20261113-chenweihua：新建 / 编辑联系人共用一个弹窗，标题按 contactForm.id 有无切换；
    字段与 Contact 类型一一对应（partnerId 由当前档案隐式带上，不在表单里暴露）。
  -->
    <NModal
      :show="contactModal"
      preset="card"
      :title="contactForm.id ? '编辑联系人' : '新建联系人'"
      :style="contactModalStyle"
      @update:show="(v: boolean) => (contactModal = v)"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="姓名">
          <NInput
            :value="contactForm.name"
            placeholder="必填"
            @update:value="(v: unknown) => (contactForm.name = v as string)"
          />
        </NFormItem>
        <NFormItem label="职务">
          <NInput
            :value="contactForm.title"
            placeholder="如 采购总监"
            @update:value="(v: unknown) => (contactForm.title = v as string)"
          />
        </NFormItem>
        <NFormItem label="决策链角色">
          <NInput
            :value="contactForm.decisionRole"
            placeholder="如 决策人 / 技术评估 / 使用部门"
            @update:value="(v: unknown) => (contactForm.decisionRole = v as string)"
          />
        </NFormItem>
        <NFormItem label="电话">
          <NInput :value="contactForm.phone" @update:value="(v: unknown) => (contactForm.phone = v as string)" />
        </NFormItem>
        <NFormItem label="邮箱">
          <NInput :value="contactForm.email" @update:value="(v: unknown) => (contactForm.email = v as string)" />
        </NFormItem>
        <NFormItem label="默认联系人">
          <NSwitch
            :value="contactForm.isPrimary"
            @update:value="(v: unknown) => (contactForm.isPrimary = v as boolean)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="contactModal = false">取消</NButton>
          <NButton type="primary" @click="submitContact">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261115-chenweihua：操作条靠右，与档案页原页签 suffix 插槽的视觉位置一致。 */
.ctab-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
</style>
