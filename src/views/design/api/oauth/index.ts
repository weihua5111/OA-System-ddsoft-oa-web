import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type {
  CodeParams,
  EmailCaptchaResult,
  EmailData,
  ImageCaptchaResult,
  OauthGithubResult,
  OauthRegisterResult,
  OauthUserResult,
  OauthVerifyData,
  OauthWechatResult
} from './types';
import { OauthCheckData } from './types';

export function imageCaptcha(): AxiosPromise<ImageCaptchaResult> {
  return request({
    url: '/api/oauth/captcha/image',
    method: 'get'
  });
}

export function emailCaptcha(data: EmailData): AxiosPromise<EmailCaptchaResult> {
  return request({
    url: '/api/oauth/captcha/email',
    method: 'post',
    data
  });
}

export function oauthRegister(data: OauthVerifyData): AxiosPromise<OauthRegisterResult> {
  return request({
    url: '/api/oauth/register',
    method: 'post',
    data
  });
}

export function oauthLogin(data: OauthVerifyData): AxiosPromise<OauthUserResult> {
  return request({
    url: '/api/login', // 20260310-陈伟华-与trunk项目保持一致
    method: 'post',
    data
  });
}

export function oauthWechat(): AxiosPromise<OauthWechatResult> {
  return request({
    url: '/api/oauth/token/wechat',
    method: 'post'
  });
}

export function oauthTokenGithub(): AxiosPromise<OauthGithubResult> {
  return request({
    url: '/api/oauth/github/token',
    method: 'get'
  });
}

export function oauthCallbackGithub(params: CodeParams): AxiosPromise<OauthUserResult> {
  return request({
    url: '/api/oauth/github/callback',
    method: 'get',
    params
  });
}
