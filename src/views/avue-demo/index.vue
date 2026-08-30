<script setup lang="ts">
import { getCurrentInstance, onMounted, ref } from 'vue';
import { Crud as AvueCrud } from '@smallwei/avue';
import '@smallwei/avue/lib/index.css';
import '@/assets/styles/avue-isolated.scss';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';

defineOptions({ name: 'AvueDemo' });

const ready = ref(false);

onMounted(async () => {
  const { appContext } = getCurrentInstance()!;
  await ensureElementPlusReady();
  // 轮询确认 Avue 插件已安装（app.use(Avue) 在链末端，$AVUE 全局属性出现即代表全部就位）
  const check = () => {
    if (appContext.config.globalProperties.$AVUE) {
      ready.value = true;
    } else {
      setTimeout(check, 200);
    }
  };
  check();
});

const data = ref([
  { id: 1, name: '管理员', account: 'admin', role: 'admin', status: '0', createTime: '2026-01-01 10:00:00' },
  { id: 2, name: '张三', account: 'zhangsan', role: 'user', status: '0', createTime: '2026-02-15 14:30:00' },
  { id: 3, name: '李四', account: 'lisi', role: 'user', status: '1', createTime: '2026-03-20 09:15:00' }
]);

const loading = ref(false);
const page = ref({ currentPage: 1, pageSize: 10, total: 3 });

const option = ref({
  index: true,
  align: 'center',
  headerAlign: 'center',
  border: true,
  stripe: true,
  column: [
    {
      label: '用户名',
      prop: 'name',
      search: true,
      span: 12,
      rules: [{ required: true, message: '请输入用户名', trigger: 'blur' }]
    },
    {
      label: '账号',
      prop: 'account',
      search: true,
      span: 12,
      rules: [{ required: true, message: '请输入账号', trigger: 'blur' }]
    },
    {
      label: '角色',
      prop: 'role',
      type: 'select',
      search: true,
      span: 12,
      dicData: [
        { label: '管理员', value: 'admin' },
        { label: '普通用户', value: 'user' }
      ],
      rules: [{ required: true, message: '请选择角色', trigger: 'change' }]
    },
    {
      label: '状态',
      prop: 'status',
      type: 'select',
      search: true,
      span: 12,
      dicData: [
        { label: '启用', value: '0' },
        { label: '禁用', value: '1' }
      ]
    },
    {
      label: '创建时间',
      prop: 'createTime',
      type: 'datetime',
      width: 180,
      addDisplay: false,
      editDisplay: false
    }
  ]
});

function onLoad(pg: any) {
  page.value.currentPage = pg.currentPage;
  page.value.pageSize = pg.pageSize;
  page.value.total = data.value.length;
}

function rowSave(row: any, done: () => void) {
  const newId = Math.max(...data.value.map(d => d.id), 0) + 1;
  data.value.unshift({
    ...row,
    id: newId,
    createTime: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-')
  });
  done();
  page.value.total = data.value.length;
}

function rowUpdate(row: any, _index: number, done: () => void) {
  const idx = data.value.findIndex(d => d.id === row.id);
  if (idx !== -1) data.value[idx] = { ...row };
  done();
}

function rowDel(row: any) {
  const idx = data.value.findIndex(d => d.id === row.id);
  if (idx !== -1) {
    data.value.splice(idx, 1);
    page.value.total = data.value.length;
  }
}
</script>

<template>
  <div v-if="ready" class="avue-crud-container">
    <component
      :is="AvueCrud"
      :page="page"
      :data="data"
      :option="option"
      :table-loading="loading"
      @update:page="page = $event"
      @on-load="onLoad"
      @row-save="rowSave"
      @row-update="rowUpdate"
      @row-del="rowDel"
    />
  </div>
  <div v-else class="h-200px flex items-center justify-center">
    <span class="text-gray-400">正在加载 Avue CRUD 组件...</span>
  </div>
</template>

<style scoped>
.avue-crud-container {
  padding: 16px;
}
</style>
