import type { EventEmitter as IEventEmitter, EventListener, EventName } from '../types'

/**
 * 事件发射器（Event Emitter）
 *
 * 功能：
 * 1. 实现发布-订阅模式，用于解耦 HTTP 错误处理和 UI 提示
 * 2. 支持多个监听器订阅同一个事件
 * 3. 使用 Set 数据结构自动去重，避免重复注册
 */
class EventEmitter implements IEventEmitter {
  /**
   * 事件监听器存储
   * 结构：{ 事件名: Set([监听器1, 监听器2, ...]) }
   */
  private _listeners: Record<string, Set<EventListener>> = {
    'API:UN_LOGIN': new Set(),
    'API:FORBIDDEN': new Set(),
    'API:ERROR': new Set(),
  }

  /**
   * 注册事件监听器
   *
   * @param eventName - 事件名称
   * @param listener - 监听器函数
   *
   * @example
   * eventEmitter.on('API:ERROR', ({ code, message }) => {
   *   console.error(`错误码: ${code}, 消息: ${message}`)
   * })
   */
  on(eventName: EventName, listener: EventListener): void {
    if (!this._listeners[eventName]) {
      this._listeners[eventName] = new Set()
    }
    this._listeners[eventName].add(listener)
  }

  /**
   * 触发事件，执行所有监听器
   *
   * @param eventName - 事件名称
   * @param args - 传递给监听器的参数
   *
   * @example
   * eventEmitter.emit('API:ERROR', { code: 500, message: '服务器错误' })
   */
  emit(eventName: EventName, ...args: any[]): void {
    if (this._listeners[eventName]) {
      this._listeners[eventName].forEach((listener) => listener(...args))
    }
  }
}

// 导出单例实例（全局共享同一个事件总线）
export default new EventEmitter()
