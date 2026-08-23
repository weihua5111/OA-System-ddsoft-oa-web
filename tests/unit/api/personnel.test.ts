/**
 * 人员管理 API 测试
 * @description 测试 modules/personnel.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchEmployeeList,
  fetchEmployee,
  saveEmployee,
  updateEmployee,
  deleteEmployee,
  fetchEmployeeStats,
  fetchPersonnelStats,
  fetchEmployeeWork,
  fetchEmployeeFamily,
  fetchEmployeeDetail,
  fetchWageList,
  fetchWage,
  saveWage,
  updateWage,
  publishWage,
  deleteWage,
  exportWageTemplate,
  exportWage,
  fetchWageItems,
  fetchEmployeeWages,
  fetchWageItem,
  saveWageItem,
  updateWageItem,
  saveWageItems,
  batchUpdateWageItems,
  deleteWageItem,
  importWageItems,
  uploadWageFile,
  parseWageExcel,
  exportWages,
  fetchContractList,
  fetchContractStats,
  fetchContractDetail,
  createContract,
  updateContract,
  deleteContract,
  signContract,
  exportContractExcel,
  deleteContractFile,
  uploadContractFile,
  createArchive,
  batchExportEmployees,
  downloadEmployeeTemplate,
  batchImportEmployees,
  fetchOpenEditConfig,
  saveOpenEditConfig,
  cancelOpenEdit,
  fetchArchivesPermission,
  fetchDeptTree,
  fetchUserArchive,
  saveUserInfo,
  saveUserDegree,
  saveUserWork,
  saveHomePerson,
  saveOrderMessage,
  fetchUserQrCode,
  uploadUserAvatar,
  resetUserPassword,
  fetchContractWithCountdown,
  calculateContractCountdown,
  signContractApi,
  downloadContract,
} from '@/service/api/modules/personnel';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchEmployeeList - 获取员工列表', () => {
  it('should return employee list', async () => {
    const mockData = [
      { id: 'emp-1', name: '张三', deptName: '技术部' },
      { id: 'emp-2', name: '李四', deptName: '运营部' },
    ];
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, mockData);

    const result = await fetchEmployeeList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, []);

    await fetchEmployeeList({ name: '张', deptId: 'dept-1' });
    expect(mock.history.get[0].params).toBeDefined();
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, []);

    const result = await fetchEmployeeList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(500, 'Server error');

    await expect(fetchEmployeeList()).rejects.toThrow();
  });
});

describe('fetchEmployee - 获取员工详情', () => {
  it('should return employee detail', async () => {
    const mockData = { id: 'emp-1', name: '张三', phone: '13800138000' };
    mock.onGet(`${BASE_URL}/system/user/emp-1`).reply(200, mockData);

    const result = await fetchEmployee('emp-1');
    expect(result.data.name).toBe('张三');
  });
});

describe('saveEmployee - 保存员工', () => {
  it('should save employee successfully', async () => {
    mock.onPost(`${BASE_URL}/system/user`).reply(200);

    await expect(saveEmployee({ employee: { name: '新员工' } })).resolves.toBeDefined();
  });
});

describe('updateEmployee - 更新员工', () => {
  it('should update employee successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user`).reply(200);

    await expect(updateEmployee({ id: 'emp-1', name: '已更新' })).resolves.toBeDefined();
  });
});

describe('deleteEmployee - 删除员工', () => {
  it('should delete employee successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/user/emp-1`).reply(200);

    await expect(deleteEmployee('emp-1')).resolves.toBeDefined();
  });
});

describe('fetchEmployeeStats - 获取员工统计', () => {
  it('should return employee stats', async () => {
    const mockData = { total: 100, male: 60, female: 40, onJob: 95 };
    mock.onGet(`${BASE_URL}/system/user/stats`).reply(200, mockData);

    const result = await fetchEmployeeStats();
    expect(result.data.total).toBe(100);
  });
});

describe('fetchPersonnelStats - 获取人事统计', () => {
  it('should return personnel stats', async () => {
    const mockData = { totalEmployee: 100, newEmployee: 5, dimissionEmployee: 3 };
    mock.onGet(`${BASE_URL}/personnel/stats`).reply(200, mockData);

    const result = await fetchPersonnelStats();
    expect(result.data.totalEmployee).toBe(100);
  });
});

describe('fetchEmployeeWork - 获取员工工作经历', () => {
  it('should return employee work list', async () => {
    const mockData = [
      { id: 'w1', company: '公司A', position: '工程师', startDate: '2020-01' },
    ];
    mock.onGet(`${BASE_URL}/personnel/employee/emp-1/work`).reply(200, mockData);

    const result = await fetchEmployeeWork('emp-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchEmployeeFamily - 获取员工家庭成员', () => {
  it('should return employee family list', async () => {
    const mockData = [
      { id: 'f1', name: '父亲', relationship: '父亲', phone: '13900139000' },
    ];
    mock.onGet(`${BASE_URL}/personnel/employee/emp-1/family`).reply(200, mockData);

    const result = await fetchEmployeeFamily('emp-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchEmployeeDetail - 获取员工详情(综合)', () => {
  it('should return employee detail', async () => {
    const mockData = { id: 'emp-1', name: '张三', works: [], families: [] };
    mock.onGet(`${BASE_URL}/personnel/employee/detail/emp-1`).reply(200, mockData);

    const result = await fetchEmployeeDetail('emp-1');
    expect(result.data.id).toBe('emp-1');
  });
});

describe('fetchWageList - 获取工资单列表', () => {
  it('should return wage list', async () => {
    const mockData = [
      { id: 'wage-1', month: '2024-01', total: 10000 },
    ];
    mock.onGet(`${BASE_URL}/personnel/payroll/list`).reply(200, mockData);

    const result = await fetchWageList({ pageNo: 1 });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchWage - 获取工资单详情', () => {
  it('should return wage detail', async () => {
    const mockData = { id: 'wage-1', month: '2024-01', total: 10000, basicSalary: 8000 };
    mock.onGet(`${BASE_URL}/personnel/payroll/wage-1`).reply(200, mockData);

    const result = await fetchWage('wage-1');
    expect(result.data.total).toBe(10000);
  });
});

describe('saveWage - 保存工资单', () => {
  it('should save wage successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/payroll`).reply(200);

    await expect(saveWage({ wage: { month: '2024-02' } })).resolves.toBeDefined();
  });
});

describe('updateWage - 更新工资单', () => {
  it('should update wage successfully', async () => {
    mock.onPut(`${BASE_URL}/personnel/payroll/wage-1`).reply(200);

    await expect(updateWage('wage-1', { total: 12000 })).resolves.toBeDefined();
  });
});

describe('publishWage - 发布工资单', () => {
  it('should publish wage successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/payroll/wage-1/publish`).reply(200);

    await expect(publishWage('wage-1')).resolves.toBeDefined();
  });
});

describe('deleteWage - 删除工资单', () => {
  it('should delete wage successfully', async () => {
    mock.onDelete(`${BASE_URL}/personnel/payroll/wage-1`).reply(200);

    await expect(deleteWage('wage-1')).resolves.toBeDefined();
  });
});

describe('exportWageTemplate - 导出工资模板', () => {
  it('should export template successfully', async () => {
    const blobData = new Blob(['template']);
    mock.onGet(`${BASE_URL}/personnel/payroll/template/export`).reply(200, blobData);

    const result = await exportWageTemplate();
    expect(result).toBeDefined();
  });
});

describe('exportWage - 导出工资单', () => {
  it('should export wage successfully', async () => {
    const blobData = new Blob(['wage data']);
    mock.onGet(`${BASE_URL}/personnel/payroll/wage-1/export`).reply(200, blobData);

    const result = await exportWage('wage-1');
    expect(result).toBeDefined();
  });
});

describe('fetchWageItems - 获取工资明细列表', () => {
  it('should return wage items', async () => {
    const mockData = [
      { id: 'item-1', itemName: '基本工资', amount: 8000 },
      { id: 'item-2', itemName: '奖金', amount: 2000 },
    ];
    mock.onGet(`${BASE_URL}/personnel/payroll/wage-1/item/list`).reply(200, mockData);

    const result = await fetchWageItems('wage-1');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchEmployeeWages - 获取员工工资列表', () => {
  it('should return employee wages', async () => {
    const mockData = [{ id: 'wage-1', month: '2024-01', total: 10000 }];
    mock.onGet(`${BASE_URL}/personnel/employee/emp-1/wage/list`).reply(200, mockData);

    const result = await fetchEmployeeWages('emp-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchWageItem - 获取工资明细详情', () => {
  it('should return wage item detail', async () => {
    const mockData = { id: 'item-1', itemName: '基本工资', amount: 8000, tax: 500 };
    mock.onGet(`${BASE_URL}/personnel/payroll/item/item-1`).reply(200, mockData);

    const result = await fetchWageItem('item-1');
    expect(result.data.amount).toBe(8000);
  });
});

describe('saveWageItem - 保存工资明细', () => {
  it('should save wage item successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/payroll/item`).reply(200);

    await expect(saveWageItem({ itemName: '加班费', amount: 500 })).resolves.toBeDefined();
  });
});

describe('updateWageItem - 更新工资明细', () => {
  it('should update wage item successfully', async () => {
    mock.onPut(`${BASE_URL}/personnel/payroll/item/item-1`).reply(200);

    await expect(updateWageItem('item-1', { amount: 600 })).resolves.toBeDefined();
  });
});

describe('saveWageItems - 批量保存工资明细', () => {
  it('should batch save successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/payroll/item/batch`).reply(200);

    await expect(saveWageItems('wage-1', [{ itemName: '工资1' }, { itemName: '工资2' }])).resolves.toBeDefined();
  });
});

describe('batchUpdateWageItems - 批量更新工资明细', () => {
  it('should batch update successfully', async () => {
    mock.onPut(`${BASE_URL}/personnel/payroll/wage-1/item/batch`).reply(200);

    await expect(batchUpdateWageItems('wage-1', [{ id: 'item-1', amount: 1000 }])).resolves.toBeDefined();
  });
});

describe('deleteWageItem - 删除工资明细', () => {
  it('should delete wage item successfully', async () => {
    mock.onDelete(`${BASE_URL}/personnel/payroll/item/item-1`).reply(200);

    await expect(deleteWageItem('item-1')).resolves.toBeDefined();
  });
});

describe('importWageItems - 导入工资数据', () => {
  it('should import wage items successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/payroll/wage-1/import`).reply(200);

    const formData = new FormData();
    formData.append('file', new Blob(['excel']));
    await expect(importWageItems('wage-1', formData)).resolves.toBeDefined();
  });
});

describe('uploadWageFile - 上传工资Excel文件', () => {
  it('should upload file successfully', async () => {
    const mockData = { url: '/uploads/wage.xlsx', name: '工资.xlsx' };
    mock.onPost(`${BASE_URL}/personnel/payroll/upload`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['excel']));
    const result = await uploadWageFile(formData);
    expect(result.data.name).toBe('工资.xlsx');
  });
});

describe('parseWageExcel - 解析工资Excel文件', () => {
  it('should parse excel successfully', async () => {
    const mockData = {
      headers: ['姓名', '基本工资', '奖金', '实发工资'],
      rows: [{ 姓名: '张三', 基本工资: 8000, 奖金: 2000 }],
    };
    mock.onPost(`${BASE_URL}/personnel/payroll/parse`).reply(200, mockData);

    const result = await parseWageExcel({ fileUrl: '/uploads/wage.xlsx' });
    expect(result.data.headers).toHaveLength(4);
  });
});

describe('exportWages - 批量导出工资', () => {
  it('should export wages successfully', async () => {
    const blobData = new Blob(['wages']);
    mock.onPost(`${BASE_URL}/personnel/payroll/export`).reply(200, blobData);

    const result = await exportWages({ ids: ['wage-1', 'wage-2'] });
    expect(result).toBeDefined();
  });
});

describe('fetchContractList - 获取合同列表', () => {
  it('should return contract list', async () => {
    const mockData = {
      rows: [{ id: 'contract-1', contractNo: 'HT2024001', status: '执行中' }],
      total: 1,
    };
    mock.onGet(`${BASE_URL}/oa/contract/list`).reply(200, mockData);

    const result = await fetchContractList({ pageNo: 1 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('fetchContractStats - 获取合同统计', () => {
  it('should return contract stats', async () => {
    const mockData = { total: 50, executing: 40, expired: 5, pending: 5 };
    mock.onGet(`${BASE_URL}/oa/contract/statistics`).reply(200, mockData);

    const result = await fetchContractStats();
    expect(result.data.total).toBe(50);
  });
});

describe('fetchContractDetail - 获取合同详情', () => {
  it('should return contract detail', async () => {
    const mockData = {
      id: 'contract-1',
      contractNo: 'HT2024001',
      employeeName: '张三',
      startDate: '2024-01-01',
      endDate: '2025-01-01',
    };
    mock.onGet(`${BASE_URL}/oa/contract/contract-1`).reply(200, mockData);

    const result = await fetchContractDetail('contract-1');
    expect(result.data.contractNo).toBe('HT2024001');
  });
});

describe('createContract - 创建合同', () => {
  it('should create contract successfully', async () => {
    const mockData = 'contract-new';
    mock.onPost(`${BASE_URL}/oa/contract`).reply(200, mockData);

    const result = await createContract({ contractNo: 'HT2024002', employeeName: '李四' });
    expect(result.data).toBe('contract-new');
  });
});

describe('updateContract - 更新合同', () => {
  it('should update contract successfully', async () => {
    mock.onPut(`${BASE_URL}/oa/contract/contract-1`).reply(200);

    await expect(updateContract('contract-1', { remark: '已更新' })).resolves.toBeDefined();
  });
});

describe('deleteContract - 删除合同', () => {
  it('should delete contract successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/contract/contract-1`).reply(200);

    await expect(deleteContract('contract-1')).resolves.toBeDefined();
  });
});

describe('signContract - 合同签署', () => {
  it('should sign contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/sign`).reply(200);

    await expect(signContract('contract-1')).resolves.toBeDefined();
  });
});

describe('exportContractExcel - 导出合同Excel', () => {
  it('should export contract successfully', async () => {
    const blobData = new Blob(['contract data']);
    mock.onPost(`${BASE_URL}/oa/contract/export`).reply(200, blobData);

    const result = await exportContractExcel({ pageNo: 1 });
    expect(result).toBeDefined();
  });
});

describe('deleteContractFile - 删除合同附件', () => {
  it('should delete contract file successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/contract/file/file-1`).reply(200);

    await expect(deleteContractFile('file-1')).resolves.toBeDefined();
  });
});

describe('uploadContractFile - 上传合同附件', () => {
  it('should upload contract file successfully', async () => {
    const mockData = { id: 'file-new', fileName: '合同.pdf' };
    mock.onPost(`${BASE_URL}/admin/file_upload`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['pdf']));
    const result = await uploadContractFile(formData);
    expect(result.data.fileName).toBe('合同.pdf');
  });
});

describe('createArchive - 创建员工档案', () => {
  it('should create archive successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/archive`).reply(200);

    await expect(createArchive({ name: '新员工', gender: '男', phone: '13800138000' })).resolves.toBeDefined();
  });
});

describe('batchExportEmployees - 批量导出员工档案', () => {
  it('should export employees successfully', async () => {
    const blobData = new Blob(['employees']);
    mock.onGet(`${BASE_URL}/personnel/employee/export`).reply(200, blobData);

    const result = await batchExportEmployees({ keyword: '张' });
    expect(result).toBeDefined();
  });
});

describe('downloadEmployeeTemplate - 下载员工导入模板', () => {
  it('should download template successfully', async () => {
    const blobData = new Blob(['template']);
    mock.onGet(`${BASE_URL}/personnel/employee/template`).reply(200, blobData);

    const result = await downloadEmployeeTemplate();
    expect(result).toBeDefined();
  });
});

describe('batchImportEmployees - 批量导入员工档案', () => {
  it('should import employees successfully', async () => {
    const mockData = { successCount: 95, failCount: 5, totalCount: 100 };
    mock.onPost(`${BASE_URL}/personnel/employee/import`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['excel']));
    const result = await batchImportEmployees(formData);
    expect(result.data.successCount).toBe(95);
  });
});

describe('fetchOpenEditConfig - 获取开放编辑配置', () => {
  it('should return open edit config', async () => {
    const mockData = { id: 1, openUpTime: 30, expireTime: 60 };
    mock.onGet(`${BASE_URL}/personnel/openEdit/emp-1`).reply(200, mockData);

    const result = await fetchOpenEditConfig('emp-1');
    expect(result.data.openUpTime).toBe(30);
  });
});

describe('saveOpenEditConfig - 保存开放编辑配置', () => {
  it('should save config successfully', async () => {
    mock.onPost(`${BASE_URL}/personnel/openEdit`).reply(200);

    await expect(saveOpenEditConfig({ employeeId: 'emp-1', openUpTime: 30 })).resolves.toBeDefined();
  });
});

describe('cancelOpenEdit - 取消开放编辑', () => {
  it('should cancel open edit successfully', async () => {
    mock.onDelete(`${BASE_URL}/personnel/openEdit/emp-1`).reply(200);

    await expect(cancelOpenEdit('emp-1')).resolves.toBeDefined();
  });
});

describe('fetchArchivesPermission - 获取档案管理权限', () => {
  it('should return archives permission', async () => {
    const mockData = {
      maintainFlag: true,
      monitorFlag: false,
      maintainUsers: [{ userId: 1, userName: '张三' }],
    };
    mock.onGet(`${BASE_URL}/personnel/employee/permission`).reply(200, mockData);

    const result = await fetchArchivesPermission();
    expect(result.data.maintainFlag).toBe(true);
  });
});

describe('fetchDeptTree - 获取部门树', () => {
  it('should return dept tree', async () => {
    const mockData = [
      { id: 1, name: '总公司', parentId: 0, children: [{ id: 2, name: '分公司', parentId: 1 }] },
    ];
    mock.onGet(`${BASE_URL}/system/dept/treeselect`).reply(200, mockData);

    const result = await fetchDeptTree();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchUserArchive - 获取用户档案详情', () => {
  it('should return user archive', async () => {
    const mockData = { id: 123, name: '张三', deptName: '技术部' };
    mock.onGet(`${BASE_URL}/system/user/profile/123`).reply(200, mockData);

    const result = await fetchUserArchive('123');
    expect(result.data.name).toBe('张三');
  });
});

describe('saveUserInfo - 保存用户基本信息', () => {
  it('should save user info successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200);

    await expect(saveUserInfo({ name: '已更新' })).resolves.toBeDefined();
  });
});

describe('saveUserDegree - 保存用户学历信息', () => {
  it('should save degree successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/education`).reply(200);

    await expect(saveUserDegree({ userDegreeList: [{ school: '清华大学' }] })).resolves.toBeDefined();
  });
});

describe('saveUserWork - 保存用户工作经历', () => {
  it('should save work experience successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/job`).reply(200);

    await expect(saveUserWork({ userJobInfoList: [{ company: '公司A' }] })).resolves.toBeDefined();
  });
});

describe('saveHomePerson - 保存家庭联系人', () => {
  it('should save home person successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/contact`).reply(200);

    await expect(saveHomePerson({ userContactPersonList: [{ name: '父亲' }] })).resolves.toBeDefined();
  });
});

describe('saveOrderMessage - 保存其他信息', () => {
  it('should save other info successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/other`).reply(200);

    await expect(saveOrderMessage({ userOtherInfoList: [{ label: '备注' }] })).resolves.toBeDefined();
  });
});

describe('fetchUserQrCode - 获取用户二维码', () => {
  it('should return qr code blob', async () => {
    const blobData = new Blob(['qrcode']);
    mock.onGet(`${BASE_URL}/personnel/userArchive/qrcode/123`).reply(200, blobData);

    const result = await fetchUserQrCode('123');
    expect(result).toBeDefined();
  });
});

describe('uploadUserAvatar - 上传用户头像', () => {
  it('should upload avatar successfully', async () => {
    const mockData = { url: '/uploads/avatar/123.jpg' };
    mock.onPost(`${BASE_URL}/personnel/userArchive/avatar/123`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['avatar']));
    const result = await uploadUserAvatar('123', formData);
    expect(result.data.url).toBe('/uploads/avatar/123.jpg');
  });
});

describe('resetUserPassword - 重置用户密码', () => {
  it('should reset password successfully', async () => {
    mock.onPost(`${BASE_URL}/system/user/123/resetPwd`).reply(200);

    await expect(resetUserPassword('123')).resolves.toBeDefined();
  });
});

describe('fetchContractWithCountdown - 获取合同详情(含倒计时)', () => {
  it('should return contract with countdown', async () => {
    const mockData = { id: 'contract-1', endDate: '2025-01-01', daysRemaining: 30 };
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/detail`).reply(200, mockData);

    const result = await fetchContractWithCountdown('contract-1');
    expect(result.data.daysRemaining).toBe(30);
  });
});

describe('calculateContractCountdown - 计算合同到期倒计时', () => {
  it('should return countdown calculation', async () => {
    const mockData = {
      daysRemaining: 30,
      hoursRemaining: 720,
      isExpired: false,
      isWarning: true,
      warningDays: 7,
    };
    mock.onGet(`${BASE_URL}/oa/contract/countdown`).reply(200, mockData);

    const result = await calculateContractCountdown('2025-12-31');
    expect(result.data.isWarning).toBe(true);
  });
});

describe('signContractApi - 合同签署', () => {
  it('should sign contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/sign`).reply(200);

    await expect(signContractApi('contract-1', { signature: '/signatures/user1.png' })).resolves.toBeDefined();
  });
});

describe('downloadContract - 下载合同', () => {
  it('should download contract successfully', async () => {
    const blobData = new Blob(['contract pdf']);
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/download`).reply(200, blobData);

    const result = await downloadContract('contract-1');
    expect(result).toBeDefined();
  });
});
