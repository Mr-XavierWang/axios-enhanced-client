import type { AxiosError, AxiosResponse } from 'axios'
import type { ApiResponse, CustomAxiosRequestConfig, ResponseInterceptorConfig } from '../types'
import { getErrorMessage } from '../error/errorMap'

/**
 * 响应拦截器
 *
 * 功能：
 * 1. 统一处理业务层面的成功/失败响应
 * 2. 统一处理 HTTP 层面的错误
 * 3. 支持 Token 过期自动刷新并重试请求
 * 4. 通过事件系统分发错误通知
 */

/**
 * 创建响应拦截器
 *
 * @param config - 拦截器配置对象
 * @returns [成功处理器, 失败处理器]
 */
export function createResponseInterceptor(config: ResponseInterceptorConfig) {
  const { errorMap, emitter, onTokenExpired } = config

  /**
   * 统一分发错误事件
   */
  function handleErrorCode(params: { code: number; message?: string }): void {
    const { code, message } = params
    const errorMsg = message || getErrorMessage(code, errorMap)

    if (code === 401) {
      emitter.emit('API:UN_LOGIN', errorMsg)
    } else if (code === 403) {
      emitter.emit('API:FORBIDDEN', errorMsg)
    } else {
      emitter.emit('API:ERROR', {
        code,
        message: errorMsg,
      })
    }
  }

  /**
   * 处理响应成功
   */
  const responseHandler = (response: AxiosResponse<ApiResponse>): any => {
    const { data } = response
    const { code, message } = data

    // 业务成功
    if (code === 200) return data

    // 业务失败
    handleErrorCode({ code, message })
    return Promise.reject(new Error(message || '业务异常'))
  }

  /**
   * 处理响应失败
   */
  const errorHandler = async (error: AxiosError<ApiResponse>): Promise<never> => {
    const { response, message, config: requestConfig } = error

    // Token 刷新逻辑
    if (
      response?.status === 401 &&
      onTokenExpired &&
      requestConfig &&
      !(requestConfig as CustomAxiosRequestConfig)._retry
    ) {
      ;(requestConfig as CustomAxiosRequestConfig)._retry = true

      const refreshSuccess = await onTokenExpired()

      if (refreshSuccess && (requestConfig as CustomAxiosRequestConfig).__axios_instance__) {
        return (requestConfig as CustomAxiosRequestConfig).__axios_instance__!(requestConfig)
      }
    }

    // HTTP 错误处理
    if (response) {
      const { status, data } = response
      handleErrorCode({ code: status, message: data?.message })
    }
    // 网络错误处理
    else {
      const errorMsg = message.includes('timeout') ? '请求超时，请重试' : '网络异常，请检查连接'
      emitter.emit('API:ERROR', {
        code: 'NETWORK_ERROR',
        message: errorMsg,
      })
    }

    return Promise.reject(error)
  }

  return [responseHandler, errorHandler] as const
}
