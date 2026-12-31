export const getCouponStatus = (coupon) => {
  if (!coupon) return 'pending'
  if (coupon.coupon_status === 'revoked') return 'revoked'
  if (coupon.redeemed === true || coupon.related_event_id || coupon.coupon_status === 'redeemed') {
    return 'redeemed'
  }
  return 'pending'
}

export const isCouponRedeemed = (coupon) => getCouponStatus(coupon) === 'redeemed'

export const pendingCoupons = (history) => {
  if (!Array.isArray(history)) return []
  return history.filter((t) => t.transaction_type === 'coupon' && getCouponStatus(t) === 'pending')
}

export const reservedCredits = (history) => {
  return pendingCoupons(history).reduce((sum, t) => sum + Number(t.amount || 0), 0)
}

export const effectiveAvailableCredits = (sub) => {
  if (!sub) return 0
  const remaining = Number(sub.event_credits_remaining ?? 0)
  return remaining - reservedCredits(sub.history)
}

export const couponHistory = (history) => {
  if (!Array.isArray(history)) return []
  return history.filter((t) => t.transaction_type === 'coupon')
}
