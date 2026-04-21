import type { AxiosInstance, AxiosRequestConfig } from 'axios'

/**
 * HTTP 客户端配置
 */
export interface HttpClientConfig {
  /** API 基础路径（必填） */
  baseURL: string
  /** 请求超时时间（毫秒），默认 5000 */
  timeout?: number
  /** 自定义请求头 */
  headers?: Record<string, string>
  /** 是否需要 Token 认证，默认 true */
  needToken?: boolean
  /** 白名单路径（跳过 Token 检查） */
  whiteList?: string[]
  /** 获取 Token 的回调函数 */
  getToken?: () => string | null
  /** Token 刷新函数（返回新 Token） */
  refreshToken?: () => Promise<string>
  /** 自定义错误码映射表 */
  errorMap?: Record<number, string>
  /** 是否启用请求日志，默认 false */
  enableLog?: boolean
}

/**
 * HTTP 错误事件
 */
export interface HttpErrorEvent {
  code: number | string
  message: string
}

/**
 * 事件监听器类型
 */
export type EventListener = (...args: any[]) => void

/**
 * 事件名称类型
 */
export type EventName = 'API:UN_LOGIN' | 'API:FORBIDDEN' | 'API:ERROR'

/**
 * 认证拦截器配置
 */
export interface AuthInterceptorConfig {
  getToken?: () => string | null
  whiteList?: string[]
  needToken?: boolean
  emitter?: EventEmitter
}

/**
 * 响应拦截器配置
 */
export interface ResponseInterceptorConfig {
  errorMap: Record<number, string>
  emitter: EventEmitter
  onTokenExpired?: () => Promise<boolean>
}

/**
 * 事件发射器接口
 */
export interface EventEmitter {
  on(eventName: EventName, listener: EventListener): void
  emit(eventName: EventName, ...args: any[]): void
}

/**
 * Axios 请求配置扩展
 */
export interface CustomAxiosRequestConfig extends AxiosRequestConfig {
  needToken?: boolean
  _retry?: boolean
  __axios_instance__?: AxiosInstance
}

/**
 * API 响应数据结构
 */
export interface ApiResponse<T = any> {
  code: number
  message: string
  data: T
}
