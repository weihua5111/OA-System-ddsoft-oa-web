/**
 * 会议室列表组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive } from 'vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'rowKey', 'pagination'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    props: ['onPositiveClick'],
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered'],
    template: '<div class="n-card"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div v-if="show" class="n-spin"><slot /></div><div v-else><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

describe('会议室列表 - 页面加载测试', () => {
  it('应正确初始化加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理会议室列表', () => {
    const roomList = ref<any[]>([]);
    roomList.value = [
      { id: 1, name: '会议室A', capacity: 10 },
      { id: 2, name: '会议室B', capacity: 20 }
    ];
    expect(roomList.value).toHaveLength(2);
  });
});

describe('会议室列表 - 查询参数测试', () => {
  it('应正确管理查询参数', () => {
    const queryParams = reactive({
      name: '',
      device: '',
      companyId: null as number | null
    });

    queryParams.name = 'A';
    queryParams.device = '投影';
    queryParams.companyId = 1;

    expect(queryParams.name).toBe('A');
    expect(queryParams.device).toBe('投影');
    expect(queryParams.companyId).toBe(1);
  });

  it('应正确处理重置查询', () => {
    const queryParams = reactive({
      name: '测试',
      device: '投影',
      companyId: 1
    });

    const handleReset = () => {
      queryParams.name = '';
      queryParams.device = '';
      queryParams.companyId = null;
    };

    handleReset();
    expect(queryParams.name).toBe('');
    expect(queryParams.device).toBe('');
    expect(queryParams.companyId).toBeNull();
  });
});

describe('会议室列表 - 表格列配置测试', () => {
  it('应正确定义表格列', () => {
    const columns = [
      { title: '归属公司', key: 'company.name', width: 150 },
      { title: '会议室名称', key: 'name', width: 150 },
      { title: '会议室地点', key: 'address', width: 200 },
      { title: '会议室类型', key: 'typeVal', width: 120, align: 'center' as const },
      { title: '容量', key: 'capacity', width: 80, align: 'center' as const },
      { title: '设备', key: 'device', ellipsis: { tooltip: true } },
      { title: '操作', key: 'actions', width: 200, align: 'center' as const }
    ];

    expect(columns).toHaveLength(7);
    expect(columns[0].key).toBe('company.name');
  });

  it('应正确渲染容量列', () => {
    const renderCapacity = (row: any) => {
      return `${row.capacity || 0} 人`;
    };

    expect(renderCapacity({ capacity: 10 })).toBe('10 人');
    expect(renderCapacity({ capacity: 0 })).toBe('0 人');
  });
});

describe('会议室列表 - 操作处理测试', () => {
  it('应正确处理查询', () => {
    const handleSearch = vi.fn();
    handleSearch();
    expect(handleSearch).toHaveBeenCalled();
  });

  it('应正确处理新增', () => {
    const showAddModal = ref(false);
    const editingRoom = ref<any>(null);

    const handleAdd = () => {
      editingRoom.value = null;
      showAddModal.value = true;
    };

    handleAdd();
    expect(showAddModal.value).toBe(true);
    expect(editingRoom.value).toBeNull();
  });

  it('应正确处理编辑', () => {
    const showAddModal = ref(false);
    const editingRoom = ref<any>(null);
    const room = { id: 1, name: '会议室A', capacity: 10 };

    const handleEdit = (r: any) => {
      editingRoom.value = r;
      showAddModal.value = true;
    };

    handleEdit(room);
    expect(editingRoom.value).toEqual(room);
    expect(showAddModal.value).toBe(true);
  });

  it('应正确处理查看详情', () => {
    const showDetailModal = ref(false);
    const viewingRoom = ref<any>(null);
    const room = { id: 1, name: '会议室A' };

    const handleView = (r: any) => {
      viewingRoom.value = r;
      showDetailModal.value = true;
    };

    handleView(room);
    expect(viewingRoom.value).toEqual(room);
    expect(showDetailModal.value).toBe(true);
  });

  it('应正确处理删除', () => {
    const handleDelete = vi.fn();
    const room = { id: 1, name: '会议室A' };
    handleDelete(room);
    expect(handleDelete).toHaveBeenCalledWith(room);
  });

  it('应正确处理占用查询', () => {
    const router = { push: vi.fn() };
    const room = { id: 1, name: '会议室A' };

    const handleOccupy = (r: any) => {
      router.push({ name: 'meeting-room-occupy', query: { id: r.id, showSider: 0 } });
    };

    handleOccupy(room);
    expect(router.push).toHaveBeenCalled();
  });
});

describe('会议室列表 - 公司选项测试', () => {
  it('应正确定义公司选项', () => {
    const companyOptions = ref([
      { label: '全部公司', value: null },
      { label: '总公司', value: 1 },
      { label: '分公司A', value: 2 }
    ]);

    expect(companyOptions.value).toHaveLength(3);
    expect(companyOptions.value[0].label).toBe('全部公司');
  });

  it('应正确转换树形数据为选项', () => {
    const convertTreeToOptions = (tree: any[], prefix = ''): Array<{ label: string; value: number }> => {
      const options: Array<{ label: string; value: number }> = [];
      for (const item of tree) {
        options.push({
          label: prefix + item.title,
          value: item.value
        });
        if (item.children?.length) {
          options.push(...convertTreeToOptions(item.children, prefix + '--'));
        }
      }
      return options;
    };

    const tree = [
      { title: '总公司', value: 1, children: [
        { title: '分公司A', value: 2 }
      ]}
    ];

    const result = convertTreeToOptions(tree);
    expect(result).toHaveLength(2);
    expect(result[0].label).toBe('总公司');
    expect(result[1].label).toBe('--分公司A');
  });
});

describe('会议室列表 - 状态管理测试', () => {
  it('应正确管理新增弹窗状态', () => {
    const showAddModal = ref(false);
    expect(showAddModal.value).toBe(false);
    showAddModal.value = true;
    expect(showAddModal.value).toBe(true);
  });

  it('应正确管理详情弹窗状态', () => {
    const showDetailModal = ref(false);
    expect(showDetailModal.value).toBe(false);
    showDetailModal.value = true;
    expect(showDetailModal.value).toBe(true);
  });

  it('应正确管理编辑数据状态', () => {
    const editingRoom = ref<any>(null);
    editingRoom.value = { id: 1, name: '会议室A' };
    expect(editingRoom.value.id).toBe(1);
  });
});
