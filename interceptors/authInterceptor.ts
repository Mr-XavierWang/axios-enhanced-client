import type { AuthInterceptorConfig, CustomAxiosRequestConfig } from '../types'

/**
 * 认证拦截器（请求拦截器）
 *
 * 功能：
 * 1. 在请求发送前自动添加 Token 到 Authorization 请求头
 * 2. 支持白名单机制（白名单内的路径跳过 Token 检查）
 * 3. 支持单个请求级别的 Token 控制（needToken 配置）
 */

/**
 * 创建认证拦截器
 *
 * @param config - 拦截器配置对象
 * @returns 拦截器函数
 */
export function createAuthInterceptor(config: AuthInterceptorConfig) {
  const { getToken, whiteList = [], needToken = true } = config

  return (axiosConfig: CustomAxiosRequestConfig): CustomAxiosRequestConfig => {
    // 1. 判断当前请求是否需要 Token
    const requestNeedToken = axiosConfig.needToken ?? needToken

    // 2. 如果不需要 Token，直接放行
    if (!requestNeedToken) return axiosConfig

    // 3. 检查当前请求路径是否在白名单中
    const url = axiosConfig.url || ''
    const isInWhiteList = whiteList.some((path) => url.includes(path))

    // 4. 如果在白名单中，直接放行
    if (isInWhiteList) return axiosConfig

    // 5. 通过回调函数获取 Token
    const token = getToken?.()

    if (token) {
      // 6. Token 存在，添加到 Authorization 请求头
      if (!axiosConfig.headers) {
        axiosConfig.headers = {}
      }
      axiosConfig.headers.Authorization = `Bearer ${token}`
    } else {
      // 7. Token 不存在，打印警告日志
      console.warn('⚠️ Token 丢失：请检查登录状态或 getToken 函数')
    }

    return axiosConfig
  }
}
