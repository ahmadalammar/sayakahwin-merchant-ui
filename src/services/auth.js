import axios from 'axios'
import config from 'src/config'

const MERCHANT_USER_KEY = 'sayakahwin_merchant_user'
const LEGACY_USER_KEY = 'user'

const isValidMerchantSession = (obj) =>
  Boolean(obj && typeof obj === 'object' && obj.token && obj.merchantId)

const login = async (username, password) => {
  const response = await axios.post(`${config.API_BASE_URL}/auth/merchant/login`, {
    username,
    password,
  })
  if (response.data && response.data.token) {
    const payload = JSON.stringify(response.data)
    localStorage.setItem(MERCHANT_USER_KEY, payload)
    localStorage.setItem(LEGACY_USER_KEY, payload)
  }
  return response.data
}

const loginWithGoogle = async (googleToken) => {
  const response = await axios.post(`${config.API_BASE_URL}/auth/merchant/google`, {
    token: googleToken,
  })
  if (response.data && response.data.token) {
    const payload = JSON.stringify(response.data)
    localStorage.setItem(MERCHANT_USER_KEY, payload)
    localStorage.setItem(LEGACY_USER_KEY, payload)
  }
  return response.data
}

const logout = () => {
  localStorage.removeItem(MERCHANT_USER_KEY)
  localStorage.removeItem(LEGACY_USER_KEY)
}

const safeParseSession = (key, { cleanupInvalid = false } = {}) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw === 'undefined' || raw === 'null') {
      if (cleanupInvalid && (raw === 'undefined' || raw === 'null')) {
        localStorage.removeItem(key)
      }
      return null
    }
    const parsed = JSON.parse(raw)
    if (!isValidMerchantSession(parsed)) return null
    return parsed
  } catch {
    if (cleanupInvalid) {
      localStorage.removeItem(key)
    }
    return null
  }
}

const getCurrentUser = () => {
  const dedicated = safeParseSession(MERCHANT_USER_KEY, { cleanupInvalid: true })
  if (dedicated) return dedicated

  const legacy = safeParseSession(LEGACY_USER_KEY, { cleanupInvalid: true })
  if (legacy) {
    localStorage.setItem(MERCHANT_USER_KEY, JSON.stringify(legacy))
    return legacy
  }

  return null
}

const authService = {
  login,
  loginWithGoogle,
  logout,
  getCurrentUser,
}

export default authService
