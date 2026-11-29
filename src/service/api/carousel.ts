/** 轮播图管理 API，行为与旧轮播图模块保持一致。 */
import { request } from '@/service/request';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import { dedupeInFlight } from '@/utils/request-dedupe';
import type { CarouselSaveParams, HomeCarousel } from '@/types/api/carousel';

const BASE_URL = '/carousel';

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

/**
 * 解包项目统一的扁平请求结果。
 * 写接口在成功时可能返回无业务 data 的 R 对象，因此只把真正的请求错误和 null 视为失败。
 */
async function unwrap<T>(resultPromise: FlatResult<T>): Promise<T> {
  const { data, error } = await resultPromise;
  if (error) throw error;
  if (data === null) throw new Error('轮播图接口未返回数据');
  return data;
}

export interface CarouselImage {
  id?: string | number;
  carouselId?: string | number;
  imageUrl: string;
  description?: string;
  showDescription?: boolean;
  linkUrl?: string;
  openMode?: 'current' | 'new';
  sortOrder?: number;
  status?: number;
}

export interface CarouselDetail extends HomeCarousel {
  name?: string;
  styleId?: number;
  gridColumns?: number;
  autoPlay?: boolean;
  displayTime?: number;
  transitionSpeed?: number;
  imageCount?: number;
  images?: CarouselImage[];
}

export interface CarouselQuery {
  name?: string;
  title?: string;
  status?: number;
  pageNum?: number;
  pageSize?: number;
}

function normalizeCarousel(item: CarouselDetail): CarouselDetail {
  return {
    ...item,
    title: item.title || item.name || '',
    imageUrl: item.imageUrl || item.images?.[0]?.imageUrl || ''
  };
}

function toCarouselData(data: CarouselSaveParams & Partial<CarouselDetail>) {
  return {
    id: data.id,
    name: data.title || data.name,
    styleId: data.styleId,
    gridColumns: data.gridColumns,
    autoPlay: data.autoPlay,
    displayTime: data.displayTime,
    transitionSpeed: data.transitionSpeed,
    status: data.status,
    sortOrder: data.sortOrder,
    remark: data.remark
  };
}

export async function fetchAllCarousels(params: CarouselQuery = {}) {
  const result = await unwrap(
    request<CarouselDetail[]>({
      url: `${BASE_URL}/list`,
      method: 'get',
      params: { name: params.name || params.title, status: params.status }
    })
  );
  return (result || []).map(normalizeCarousel);
}

export function fetchActiveCarousels() {
  // 多个配置页可能同时读取启用中的轮播；仅合并进行中的请求，不缓存结果
  return dedupeInFlight('active-carousels', () => fetchAllCarousels({ status: 1 }));
}

export async function fetchCarouselList(params: CarouselQuery = {}) {
  const list = await fetchAllCarousels(params);
  const pageNum = params.pageNum || 1;
  const pageSize = params.pageSize || 10;
  const start = (pageNum - 1) * pageSize;
  return { list: list.slice(start, start + pageSize), total: list.length, pageNum, pageSize };
}

export async function fetchCarouselById(id: string | number) {
  const result = await unwrap(request<CarouselDetail>({ url: `${BASE_URL}/detail/${id}`, method: 'get' }));
  return normalizeCarousel(result);
}

export const fetchCarouselDetail = fetchCarouselById;

export function createCarousel(data: CarouselSaveParams & Partial<CarouselDetail>) {
  return unwrap(request<{ id: string }>({ url: `${BASE_URL}/add`, method: 'post', data: toCarouselData(data) }));
}

export const addCarousel = createCarousel;

export async function updateCarousel(id: string | number, data: CarouselSaveParams & Partial<CarouselDetail>) {
  await unwrap(
    request<void>({
      url: `${BASE_URL}/update`,
      method: 'put',
      data: { ...toCarouselData(data), id }
    })
  );
}

export function saveCarousel(data: CarouselSaveParams & Partial<CarouselDetail>) {
  return data.id ? updateCarousel(data.id, data) : createCarousel(data);
}

export async function deleteCarousel(id: string | number) {
  await unwrap(request<void>({ url: `${BASE_URL}/delete/${id}`, method: 'delete' }));
}

export async function updateCarouselStatus(id: string | number, status: number) {
  await unwrap(request<void>({ url: `${BASE_URL}/status`, method: 'put', params: { id, status } }));
}

export async function toggleCarouselStatus(id: string | number) {
  const detail = await fetchCarouselById(id);
  return updateCarouselStatus(id, detail.status === 1 ? 0 : 1);
}

/**
 * 轮播图只复用统一附件服务，并持久化其 fileHref；不要恢复已废弃的 /carousel/upload 私有目录。
 */
export async function uploadCarouselImage(file: File) {
  const uploaded = await uploadFile(file, 'carousel');
  const fileInfo: FileInfo | undefined = Array.isArray(uploaded)
    ? uploaded[0]
    : uploaded && typeof uploaded === 'object' && 'fileHref' in uploaded
      ? (uploaded as FileInfo)
      : undefined;
  if (!fileInfo?.fileHref) throw new Error('统一附件服务未返回文件地址');
  const url = fileInfo.fileHref.startsWith('/') ? fileInfo.fileHref : `/${fileInfo.fileHref}`;
  return {
    url,
    fileName: fileInfo.fileName || file.name,
    fileSize: fileInfo.fileSize || file.size
  };
}

export function addCarouselImage(data: CarouselImage) {
  return unwrap(request<{ id: string }>({ url: `${BASE_URL}/image/add`, method: 'post', data }));
}

export async function updateCarouselImage(data: CarouselImage) {
  await unwrap(request<void>({ url: `${BASE_URL}/image/update`, method: 'put', data }));
}

export async function deleteCarouselImage(id: string | number) {
  await unwrap(request<void>({ url: `${BASE_URL}/image/delete/${id}`, method: 'delete' }));
}

export async function sortCarouselImages(carouselId: string | number, imageIds: Array<string | number>) {
  await unwrap(
    request<void>({
      url: `${BASE_URL}/image/sort`,
      method: 'put',
      data: { carouselId, imageIds }
    })
  );
}

export function batchUpdateSortOrder() {
  return Promise.resolve();
}

export const sortCarousels = batchUpdateSortOrder;
export const fetchPublishedCarousels = fetchActiveCarousels;

export function getCarouselShareUrl(id: string | number) {
  return `${window.location.origin}/carousel/view/${id}`;
}
