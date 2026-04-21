/**
 * 错误码映射表
 *
 * 功能：
 * 1. 将 HTTP 状态码映射为用户友好的中文提示文案
 * 2. 支持自定义错误码映射（通过 HttpClient 配置覆盖）
 * 3. 提供默认的错误消息获取函数
 */

/**
 * 默认错误码映射表
 */
export const DEFAULT_ERROR_MAP: Record<number, string> = {
  400: '请求参数错误',
  401: '未授权，请重新登录',
  403: '拒绝访问',
  404: '请求地址不存在',
  408: '请求超时',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务不可用',
  504: '网关超时',
}

/**
 * 获取错误消息
 *
 * @param status - HTTP 状态码或业务错误码
 * @param errorMap - 错误码映射表
 * @returns 错误提示文案
 *
 * @example
 * getErrorMessage(404) // → '请求地址不存在'
 * getErrorMessage(999) // → '异常-状态码为999'
 */
export function getErrorMessage(
  status: number,
  errorMap: Record<number, string> = DEFAULT_ERROR_MAP,
): string {
  return errorMap[status] || `异常-状态码为${status}`
}
