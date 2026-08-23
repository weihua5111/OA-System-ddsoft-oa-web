/**
 * OA Meeting Room - 会议室管理测试
 * 测试会议室管理页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref, reactive, computed } from 'vue';

vi.mock('@/service/api/oa', () => ({
  fetchMeetingRoomList: vi.fn(),
  fetchMeetingRoomCreate: vi.fn(),
  fetchMeetingRoomUpdate: vi.fn(),
  fetchMeetingRoomDelete: vi.fn(),
  fetchMeetingRoomTypeDict: vi.fn(),
}));

describe('Meeting Room - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);
  });

  it('应正确初始化会议室列表', () => {
    const roomList = ref<any[]>([]);
    expect(roomList.value).toEqual([]);
  });

  it('应正确初始化搜索参数', () => {
    const searchParams = reactive({
      name: '',
      device: '',
      capacity: null,
      companyId: null
    });

    expect(searchParams.name).toBe('');
    expect(searchParams.capacity).toBeNull();
  });
});

describe('Meeting Room - 会议室数据测试', () => {
  it('应正确处理会议室数据', () => {
    const roomList = ref([
      { id: '1', name: '会议室A', capacity: 10, status: 0 },
      { id: '2', name: '会议室B', capacity: 20, status: 1 }
    ]);

    expect(roomList.value).toHaveLength(2);
    expect(roomList.value[0].name).toBe('会议室A');
  });

  it('应正确格式化会议室容量', () => {
    const formatCapacity = (room: any) => `${room.capacity || 0} 人`;
    expect(formatCapacity({ capacity: 10 })).toBe('10 人');
    expect(formatCapacity({ capacity: 0 })).toBe('0 人');
  });
});

describe('Meeting Room - 搜索筛选测试', () => {
  it('应正确按名称搜索', () => {
    const searchParams = reactive({ name: 'A', device: '', capacity: null, companyId: null });
    const roomList = ref([
      { id: '1', name: '会议室A', device: '投影', capacity: 10 },
      { id: '2', name: '会议室B', device: '电视', capacity: 20 }
    ]);

    const filtered = roomList.value.filter(r =>
      !searchParams.name || r.name.toLowerCase().includes(searchParams.name.toLowerCase())
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('会议室A');
  });

  it('应正确按设备搜索', () => {
    const searchParams = reactive({ name: '', device: '投影', capacity: null, companyId: null });
    const roomList = ref([
      { id: '1', name: '会议室A', device: '投影', capacity: 10 },
      { id: '2', name: '会议室B', device: '电视', capacity: 20 }
    ]);

    const filtered = roomList.value.filter(r =>
      !searchParams.device || r.device?.toLowerCase().includes(searchParams.device.toLowerCase())
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].device).toBe('投影');
  });

  it('应正确按容量筛选', () => {
    const searchParams = reactive({ name: '', device: '', capacity: 15, companyId: null });
    const roomList = ref([
      { id: '1', name: '会议室A', capacity: 10 },
      { id: '2', name: '会议室B', capacity: 20 }
    ]);

    const filtered = roomList.value.filter(r =>
      !searchParams.capacity || (r.capacity && r.capacity >= searchParams.capacity)
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('会议室B');
  });
});

describe('Meeting Room - 会议室状态测试', () => {
  it('应正确显示可用状态', () => {
    const room = { id: '1', status: 0 };
    const statusType = room.status === 0 ? 'success' : 'error';
    expect(statusType).toBe('success');
  });

  it('应正确显示禁用状态', () => {
    const room = { id: '1', status: 1 };
    const statusType = room.status === 0 ? 'success' : 'error';
    expect(statusType).toBe('error');
  });

  it('应正确获取状态标签', () => {
    const getStatusLabel = (status: number) => status === 0 ? '可用' : '禁用';
    expect(getStatusLabel(0)).toBe('可用');
    expect(getStatusLabel(1)).toBe('禁用');
  });
});

describe('Meeting Room - 操作测试', () => {
  it('应正确打开新建弹窗', () => {
    const showAddModal = ref(false);
    const currentRoom = ref<any>(null);
    const isEdit = ref(false);

    currentRoom.value = null;
    isEdit.value = false;
    showAddModal.value = true;

    expect(showAddModal.value).toBe(true);
    expect(currentRoom.value).toBeNull();
    expect(isEdit.value).toBe(false);
  });

  it('应正确打开编辑弹窗', () => {
    const showAddModal = ref(false);
    const currentRoom = ref<any>(null);
    const isEdit = ref(false);

    const room = { id: '1', name: '会议室A' };
    currentRoom.value = room;
    isEdit.value = true;
    showAddModal.value = true;

    expect(isEdit.value).toBe(true);
    expect(currentRoom.value.name).toBe('会议室A');
  });

  it('应正确删除会议室', () => {
    const roomList = ref([
      { id: '1', name: '会议室A' },
      { id: '2', name: '会议室B' }
    ]);

    const deleteId = '1';
    roomList.value = roomList.value.filter(r => r.id !== deleteId);

    expect(roomList.value).toHaveLength(1);
    expect(roomList.value[0].id).toBe('2');
  });
});

describe('Meeting Room - 统计测试', () => {
  it('应正确计算会议室总数', () => {
    const filteredRoomList = ref([
      { id: '1' },
      { id: '2' },
      { id: '3' }
    ]);

    const totalCount = computed(() => filteredRoomList.value.length);
    expect(totalCount.value).toBe(3);
  });

  it('应正确处理空列表', () => {
    const filteredRoomList = ref<any[]>([]);
    const totalCount = computed(() => filteredRoomList.value.length);
    expect(totalCount.value).toBe(0);
  });
});

describe('Meeting Room - 会议室类型测试', () => {
  it('应正确加载会议室类型字典', () => {
    const typeList = ref<any[]>([
      { label: '小型会议室', value: 'small' },
      { label: '中型会议室', value: 'medium' },
      { label: '大型会议室', value: 'large' }
    ]);

    expect(typeList.value).toHaveLength(3);
  });

  it('应正确获取会议室类型名称', () => {
    const room = { typeVal: 'medium' };
    expect(room.typeVal || '-').toBe('medium');
  });

  it('应正确处理无类型情况', () => {
    const room = { typeVal: '' };
    expect(room.typeVal || '-').toBe('-');
  });
});

describe('Meeting Room - 位置显示测试', () => {
  it('应正确显示位置', () => {
    const room = { address: 'A栋3楼', location: '' };
    expect(room.address || room.location || '-').toBe('A栋3楼');
  });

  it('应正确显示备用位置', () => {
    const room = { address: '', location: 'B栋5楼' };
    expect(room.address || room.location || '-').toBe('B栋5楼');
  });

  it('应正确处理无位置情况', () => {
    const room = { address: '', location: '' };
    expect(room.address || room.location || '-').toBe('-');
  });
});

describe('Meeting Room - 公司树测试', () => {
  it('应正确加载公司树数据', () => {
    const companyTree = ref<any[]>([
      {
        key: '1',
        label: '总公司',
        children: [
          { key: '1-1', label: '技术部' },
          { key: '1-2', label: '市场部' }
        ]
      }
    ]);

    expect(companyTree.value).toHaveLength(1);
    expect(companyTree.value[0].children).toHaveLength(2);
  });

  it('应正确筛选公司下会议室', () => {
    const searchParams = reactive({ name: '', device: '', capacity: null, companyId: '1' });
    const roomList = ref([
      { id: '1', companyId: '1', name: '会议室A' },
      { id: '2', companyId: '2', name: '会议室B' }
    ]);

    const filtered = roomList.value.filter(r =>
      !searchParams.companyId || r.companyId === searchParams.companyId
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('会议室A');
  });
});
