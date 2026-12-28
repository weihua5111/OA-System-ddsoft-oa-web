/**
 * 通讯录模块 API 出口
 * 20261227-chenweihua：真实接口与字段映射统一收口在 src/service/api/im-address-book.ts，
 * 本文件只做 re-export，避免页面直连 request 或再出现 /api/* 死路由。
 */
export {
  fetchAddressBookUsers,
  fetchCompanyList,
  fetchCurrentUserInfo,
  fetchDeleteUser,
  fetchDeptTree,
  fetchExportUsers,
  fetchImportTemplate,
  fetchImportUser,
  fetchImportUsers,
  fetchLazyDeptChildren,
  fetchPositionList,
  fetchRoleList,
  fetchSaveUser,
  fetchSaveUserNew,
  fetchUpdateUser,
  fetchUploadFile,
  fetchUserDetail,
  fetchUserPage,
  fetchUserTemplate,
  fetchUserTypeList
} from '@/service/api/im-address-book';
