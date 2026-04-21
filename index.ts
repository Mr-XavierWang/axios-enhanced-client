/**
 * HTTP 工具库导出入口
 *
 * 导出内容：
 * - HttpClient: HTTP 客户端类
 * - httpEmitter: 全局事件发射器单例
 * - 类型定义
 */

export { HttpClient } from './HttpClient'
export { default as httpEmitter } from './emitter/eventEmitter'
export { DEFAULT_ERROR_MAP, getErrorMessage } from './error/errorMap'

// 导出类型
export type * from './types'
