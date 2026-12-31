import api from './api'
import authService from './auth'

const getMerchantId = () => {
  const user = authService.getCurrentUser()
  return user?.merchantId || null
}

const getSubscription = async () => {
  const merchantId = getMerchantId()
  if (!merchantId) return null
  const response = await api.get(`/merchant/${merchantId}/subscription`)
  return response.data
}

const getLicense = async () => getSubscription()

const getPaygCatalog = async () => {
  const merchantId = getMerchantId()
  if (!merchantId) return null
  const response = await api.get(`/merchant/${merchantId}/payg-catalog`)
  return response.data
}

const getDashboardData = async () => {
  const merchantId = getMerchantId()
  if (!merchantId) return null
  const response = await api.get(`/merchant/${merchantId}/dashboard`)
  return response.data
}

const extractCouponsFromSubscription = (sub) => {
  if (!sub) return []
  if (Array.isArray(sub.coupons)) return sub.coupons
  if (Array.isArray(sub.history)) {
    return sub.history.filter(
      (h) => h && (h.transaction_type === 'coupon' || h.coupon_value),
    )
  }
  return []
}

const getCoupons = async () => {
  const sub = await getSubscription()
  return extractCouponsFromSubscription(sub)
}

const issueCoupon = async ({
  skus = ['full_story'],
  customer_label = '',
  amount = 1,
  enable_rsvp = true,
  enable_bundle_standard = true,
} = {}) => {
  const merchantId = getMerchantId()
  if (!merchantId) throw new Error('Not authenticated')
  const response = await api.post(`/merchant/${merchantId}/subscription/coupon`, {
    skus,
    customer_label,
    amount,
    enable_rsvp,
    enable_bundle_standard,
  })
  return response.data
}

const revokeCoupon = async (couponId) => {
  const merchantId = getMerchantId()
  if (!merchantId) throw new Error('Not authenticated')
  const response = await api.post(`/merchant/${merchantId}/coupons/${couponId}/revoke`)
  return response.data
}

const startPaygSettlement = async ({ return_to, email } = {}) => {
  const merchantId = getMerchantId()
  if (!merchantId) throw new Error('Not authenticated')
  const response = await api.post(`/merchant/${merchantId}/billing/pay`, {
    return_to: return_to || window.location.origin,
    email,
  })
  return response.data
}

const getInvoiceStatus = async (invoiceId, { sync = true } = {}) => {
  const merchantId = getMerchantId()
  if (!merchantId) throw new Error('Not authenticated')
  const response = await api.get(`/merchant/${merchantId}/billing/invoices/${invoiceId}`, {
    params: sync ? { sync: '1' } : {},
  })
  return response.data
}

const createCoupon = async (amount = 1) => issueCoupon({ amount })

const merchantService = {
  getSubscription,
  getLicense,
  getPaygCatalog,
  getDashboardData,
  getCoupons,
  issueCoupon,
  revokeCoupon,
  startPaygSettlement,
  getInvoiceStatus,
  createCoupon,
  extractCouponsFromSubscription,
}

export default merchantService
