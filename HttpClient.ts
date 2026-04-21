import type { AxiosInstance, AxiosRequestConfig } from 'axios'
import axios from 'axios'
import type { HttpClientConfig } from './types'
import { createAuthInterceptor } from './interceptors/authInterceptor'
import { createResponseInterceptor } from './interceptors/responseInterceptor'
import { DEFAULT_ERROR_MAP } from './error/errorMap'
import EventEmitter from './emitter/eventEmitter'

/**
 * HTTP 客户端类
 *
 * 功能：
 * 1. 封装 Axios 实例，提供统一的 HTTP 请求接口
 * 2. 自动注入请求拦截器（Token 认证）和响应拦截器（错误处理）
 * 3. 支持无感 Token 刷新（401 自动重试）
 * 4. 提供便捷的请求方法（get/post/put/delete）
 */
export class HttpClient {
  /** Axios 实例 */
  public readonly instance: AxiosInstance

  /** 配置对象 */
  private config: Required<Omit<HttpClientConfig, 'getToken' | 'refreshToken'>> & {
    getToken?: () => string | null
    refreshToken?: () => Promise<string>
  }

  /** Token 刷新状态 */
  private isRefreshing = false

  /** 等待 Token 刷新的请求队列 */
  private refreshSubscribers: Array<(token: string) => void> = []

  constructor(config: HttpClientConfig) {
    // 合并默认配置
    this.config = {
      baseURL: config.baseURL,
      timeout: config.timeout ?? 5000,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
      needToken: config.needToken ?? true,
      whiteList: config.whiteList ?? [],
      getToken: config.getToken,
      refreshToken: config.refreshToken,
      errorMap: { ...DEFAULT_ERROR_MAP, ...config.errorMap },
      enableLog: config.enableLog ?? false,
    }

    this.instance = this._createInstance()
  }

  /**
   * 创建 Axios 实例并注入拦截器
   */
  private _createInstance(): AxiosInstance {
    const instance = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: this.config.headers,
    })

    // 请求日志拦截器
    if (this.config.enableLog) {
      instance.interceptors.request.use((config) => {
        console.log(
          `%c[HTTP] ${config.method?.toUpperCase()} ${config.url}`,
          'color: #1890ff; font-weight: bold',
          config.params || config.data || '',
        )
        return config
      })
    }

    // 认证拦截器
    instance.interceptors.request.use(
      createAuthInterceptor({
        getToken: this.config.getToken,
        whiteList: this.config.whiteList,
        needToken: this.config.needToken,
        emitter: EventEmitter,
      }),
    )

    // 响应拦截器
    const [successHandler, errorHandler] = createResponseInterceptor({
      emitter: EventEmitter,
      errorMap: this.config.errorMap,
      onTokenExpired: this.config.refreshToken ? () => this._handleTokenRefresh() : undefined,
    })

    instance.interceptors.response.use(successHandler, (error) => {
      error.config.__axios_instance__ = instance
      return errorHandler(error)
    })

    return instance
  }

  /**
   * Token 刷新逻辑（无感刷新）
   */
  private async _handleTokenRefresh(): Promise<boolean> {
    if (!this.config.refreshToken) return false

    if (this.isRefreshing) {
      return new Promise((resolve) => {
        this.refreshSubscribers.push(() => resolve(true))
      })
    }

    this.isRefreshing = true

    try {
      const newToken = await this.config.refreshToken()
      this.refreshSubscribers.forEach((callback) => callback(newToken))
      this.refreshSubscribers = []
      return true
    } catch (error) {
      console.error('Token 刷新失败:', error)
      return false
    } finally {
      this.isRefreshing = false
    }
  }

  /**
   * GET 请求
   */
  get<T = any>(url: string, params?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.instance.get(url, { params, ...config })
  }

  /**
   * POST 请求
   */
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.instance.post(url, data, config)
  }

  /**
   * PUT 请求
   */
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.instance.put(url, data, config)
  }

  /**
   * DELETE 请求
   */
  delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.instance.delete(url, config)
  }
}
