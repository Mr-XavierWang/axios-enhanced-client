# HTTP 工具库

基于 Axios 封装的 HTTP 客户端，提供统一的请求/响应处理、Token 认证、错误处理和事件通知。

## 目录结构

```
http/
├── HttpClient.js              # 核心 HTTP 客户端类
├── index.js                   # 导出入口
├── interceptors/              # 拦截器
│   ├── authInterceptor.js     # 认证拦截器（请求）
│   └── responseInterceptor.js # 响应拦截器（响应）
├── error/                     # 错误处理
│   └── errorMap.js            # 错误码映射表
└── emitter/                   # 事件系统
    └── eventEmitter.js        # 事件发射器（单例）
```

## 核心概念

### 1. HttpClient（核心类）

封装 Axios 实例，自动注入拦截器。

**配置项：**

```javascript
{
  baseURL: string,              // 必填：API 基础路径
  timeout: number,              // 超时时间，默认 5000ms
  headers: object,              // 自定义请求头
  needToken: boolean,           // 是否需要 Token，默认 true
  whiteList: string[],          // 白名单路径（跳过 Token）
  getToken: () => string,       // 获取 Token 的回调函数
  refreshToken: () => Promise<string>, // Token 刷新函数（返回新 Token）
  errorMap: object,             // 自定义错误码映射
  enableLog: boolean,           // 是否启用请求日志，默认 false
}
```

**工作流程：**

1. 构造函数合并配置（默认值 + 用户配置）
2. 创建 Axios 实例
3. 注入请求拦截器（authInterceptor）
4. 注入响应拦截器（responseInterceptor）

---

### 2. authInterceptor（请求拦截器）

在请求发送前自动添加 Token。

**逻辑流程：**

```
请求发起
  ↓
检查是否需要 Token（needToken）
  ↓ 否 → 直接放行
检查是否在白名单（whiteList）
  ↓ 是 → 直接放行
调用 getToken() 获取 Token
  ↓ 有 Token → 添加到 Authorization 头
  ↓ 无 Token → 警告日志
发送请求
```

**关键代码：**

```javascript
// 判断是否需要 Token
const requestNeedToken = axiosConfig.needToken ?? needToken

// 白名单检查
const isInWhiteList = whiteList.some((path) => url.includes(path))

// 添加 Token
axiosConfig.headers.set('Authorization', `Bearer ${token}`)
```

---

### 3. responseInterceptor（响应拦截器）

统一处理响应和错误，触发事件通知。

**返回值：** `[responseHandler, errorHandler]`（Axios 拦截器格式）

#### 3.1 responseHandler（成功响应）

处理业务层面的成功/失败。

**逻辑：**

```
收到响应
  ↓
提取 data.code 和 data.message
  ↓
code === 200 → 返回 data（业务成功）
  ↓
code !== 200 → 触发错误事件 + Promise.reject
```

#### 3.2 errorHandler（HTTP 错误）

处理网络层面的错误。

**逻辑：**

```
请求失败
  ↓
有 response → 提取 status 和 message → 触发错误事件
  ↓
无 response（网络错误）→ 判断超时/断网 → 触发 API:ERROR
```

#### 3.3 handleErrorCode（错误分发）

根据错误码触发不同事件。

**优先级：**

```
401 → API:UN_LOGIN（未登录）
403 → API:FORBIDDEN（无权限）
其他 → API:ERROR（通用错误）
```

---

### 4. errorMap（错误码映射）

将 HTTP 状态码映射为用户友好的提示文案。

**默认映射：**

```javascript
{
  400: '请求参数错误',
  401: '未授权，请重新登录',
  403: '拒绝访问',
  404: '请求地址不存在',
  500: '服务器内部错误',
  // ...
}
```

**使用：**

```javascript
getErrorMessage(404, errorMap) // → '请求地址不存在'
getErrorMessage(999, errorMap) // → '异常-状态码为999'
```

---

### 5. eventEmitter（事件系统）

全局单例，用于解耦 HTTP 错误和 UI 提示。

**内部结构：**

```javascript
_listeners = {
  'API:UN_LOGIN': Set([fn1, fn2]), // 401 事件
  'API:FORBIDDEN': Set([fn3]), // 403 事件
  'API:ERROR': Set([fn4, fn5]), // 通用错误事件
}
```

**方法：**

- `on(eventName, listener)` - 注册监听器
- `emit(eventName, ...args)` - 触发事件

**为什么用 Set？**

- 自动去重，避免重复注册同一个监听器

---

## 使用方式

### 1. 创建 HTTP 客户端

```javascript
import { HttpClient, httpEmitter } from '@/utils/http'

const httpClient = new HttpClient({
  baseURL: 'https://api.example.com',
  timeout: 10000,
  enableLog: import.meta.env.DEV, // 开发环境启用日志
  getToken: () => localStorage.getItem('token'),
  refreshToken: async () => {
    // 无感刷新 Token
    const res = await fetch('/api/refresh-token', {
      method: 'POST',
      headers: { 'Refresh-Token': localStorage.getItem('refreshToken') },
    })
    const { token } = await res.json()
    localStorage.setItem('token', token)
    return token
  },
  whiteList: ['/login', '/register'],
  errorMap: {
    10001: '自定义业务错误',
  },
})
```

### 2. 监听错误事件

```javascript
// 未登录处理
httpEmitter.on('API:UN_LOGIN', (message) => {
  alert(message)
  router.push('/login')
})

// 无权限处理
httpEmitter.on('API:FORBIDDEN', (message) => {
  alert(message)
})

// 通用错误处理
httpEmitter.on('API:ERROR', ({ code, errorMsg }) => {
  console.error(`错误码: ${code}, 消息: ${errorMsg}`)
})
```

### 3. 发起请求

**方式一：使用便捷方法（推荐）**

```javascript
// GET 请求
const users = await httpClient.get('/users', { page: 1, size: 10 })

// POST 请求
const newUser = await httpClient.post('/users', { name: 'John', age: 25 })

// PUT 请求
await httpClient.put('/users/1', { name: 'Jane' })

// DELETE 请求
await httpClient.delete('/users/1')

// 单个请求跳过 Token
await httpClient.get('/public', {}, { needToken: false })
```

**方式二：使用 Axios 实例**

```javascript
const response = await httpClient.instance.get('/users')
const data = await httpClient.instance.post('/users', { name: 'John' })
```

**方式三：封装 API 函数（最佳实践）**

```javascript
// api/user.js
export const getUserList = (params) => {
  return httpClient.get('/users', params)
}

export const createUser = (data) => {
  return httpClient.post('/users', data)
}

// 使用
import { getUserList } from '@/api/user'
const users = await getUserList({ page: 1 })
```

---

## 工作流程图

```
用户发起请求
    ↓
authInterceptor（请求拦截）
    ├─ 检查 needToken
    ├─ 检查 whiteList
    └─ 添加 Authorization 头
    ↓
发送到服务器
    ↓
收到响应
    ↓
responseInterceptor（响应拦截）
    ├─ 成功：检查 data.code
    │   ├─ 200 → 返回数据
    │   └─ 非 200 → handleErrorCode
    └─ 失败：检查 response.status
        └─ handleErrorCode
    ↓
handleErrorCode（错误分发）
    ├─ 401 → emit('API:UN_LOGIN')
    ├─ 403 → emit('API:FORBIDDEN')
    └─ 其他 → emit('API:ERROR')
    ↓
eventEmitter 触发监听器
    ↓
UI 层处理（弹窗/跳转/日志）
```

---

## 扩展

### 1. 无感 Token 刷新（已实现）✅

当收到 401 响应时，自动调用 `refreshToken` 刷新 Token，然后重试原请求。

**工作流程：**

```
请求 A 返回 401
    ↓
标记 isRefreshing = true
    ↓
调用 refreshToken() 获取新 Token
    ↓
新 Token 保存到 localStorage
    ↓
用新 Token 重试请求 A
    ↓
返回请求 A 的结果
```

**并发请求处理：**
如果多个请求同时返回 401，只会刷新一次 Token，其他请求会等待刷新完成后使用新 Token 重试。

```javascript
// 配置示例
refreshToken: async () => {
  const refreshToken = localStorage.getItem('refreshToken')
  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Refresh-Token': refreshToken },
  })

  if (!res.ok) {
    // 刷新失败，跳转登录
    localStorage.clear()
    window.location.href = '/login'
    throw new Error('Token 刷新失败')
  }

  const { token } = await res.json()
  localStorage.setItem('token', token)
  return token
}
```

---

### 2. 请求日志

开发环境下自动打印请求信息，方便调试。

**启用方式：**

```javascript
{
  enableLog: import.meta.env.DEV, // 或 process.env.NODE_ENV === 'development'
}
```

**输出示例：**

```
[HTTP] GET /users { page: 1, size: 10 }
[HTTP] POST /users { name: 'John', age: 25 }
```

---

### 3. 请求取消

用于取消正在进行的请求（如页面切换时）。

```javascript
// 在 HttpClient 中添加
import axios from 'axios'

export class HttpClient {
  cancelTokenSource = null

  cancelPendingRequests() {
    if (this.cancelTokenSource) {
      this.cancelTokenSource.cancel('请求已取消')
      this.cancelTokenSource = null
    }
  }

  get(url, params, config) {
    this.cancelTokenSource = axios.CancelToken.source()
    return this.instance.get(url, {
      params,
      cancelToken: this.cancelTokenSource.token,
      ...config,
    })
  }
}

// 使用
// 在路由切换时取消所有请求
router.beforeEach(() => {
  httpClient.cancelPendingRequests()
})
```

---

## 常见问题

### Q1: 为什么 401 会自动重试，但还是跳转到登录页？

A: 检查 `refreshToken` 函数是否正确返回了新 Token。如果刷新失败（如 refreshToken 过期），应该抛出错误或返回 `false`。

### Q2: 如何在某个请求中禁用 Token 刷新？

A: 在请求配置中添加 `skipTokenRefresh: true`：

```javascript
httpClient.get('/public', {}, { skipTokenRefresh: true })
```

### Q3: 请求日志太多，如何只打印错误请求？

A: 修改 `enableLog` 配置，或在拦截器中添加条件判断：

```javascript
if (this.config.enableLog && response.status >= 400) {
  console.error('[HTTP ERROR]', response)
}
```

### Q4: 如何在 monorepo 中共享 HTTP 配置？

A: 在 `packages/utils` 中导出配置工厂函数，各应用按需覆盖：

```javascript
// packages/utils/src/http/defaultConfig.js
export function createDefaultConfig(overrides = {}) {
  return {
    timeout: 5000,
    enableLog: import.meta.env.DEV,
    ...overrides,
  }
}

// apps/dbp/src/utils/httpConfig.js
import { createDefaultConfig } from '@seeker/utils/http'

export function createHttpConfig() {
  return createDefaultConfig({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    needToken: false,
  })
}
```
