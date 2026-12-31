import { useState, useEffect, useCallback, useMemo } from 'react'
import merchantService from '../services/merchantService'
import authService from '../services/auth'
import {
  reservedCredits,
  effectiveAvailableCredits,
  pendingCoupons,
  couponHistory,
  getCouponStatus,
} from '../utils/subscriptionCredits'

const useSubscription = () => {
  const [subscription, setSubscription] = useState(null)
  const [paygCatalog, setPaygCatalog] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refetch = useCallback(async ({ silent = false } = {}) => {
    const user = authService.getCurrentUser()
    if (!user || !user.merchantId) {
      if (!silent) setLoading(false)
      return null
    }

    if (!silent) {
      setLoading(true)
      setError(null)
    }

    try {
      const [sub, catData] = await Promise.all([
        merchantService.getSubscription().catch(() => null),
        merchantService.getPaygCatalog().catch(() => null),
      ])
      setSubscription(sub)
      setPaygCatalog(catData)
      if (!sub && !silent) {
        setError('No active B2B license assigned yet. Contact SayaKahwin Admin to activate your 15-day trial or partner license.')
      }
      return sub
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.error || err.message || 'Failed to load partner account.')
      }
      return null
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    refetch()
  }, [refetch])

  const history = subscription?.history ?? []
  const coupons = useMemo(
    () => (Array.isArray(subscription?.coupons) ? subscription.coupons : couponHistory(history)),
    [subscription, history],
  )

  const couponCounts = useMemo(() => {
    let pending = 0
    let redeemed = 0
    let revoked = 0
    coupons.forEach((c) => {
      const st = getCouponStatus(c)
      if (st === 'redeemed') redeemed += 1
      else if (st === 'revoked') revoked += 1
      else pending += 1
    })
    return { pending, redeemed, revoked, total: coupons.length }
  }, [coupons])

  const credits = useMemo(
    () => ({
      available: Number(subscription?.event_credits_remaining ?? 0),
      reserved: reservedCredits(history),
      effectiveAvailable: effectiveAvailableCredits(subscription),
      pendingCount: pendingCoupons(history).length,
    }),
    [subscription, history],
  )

  return {
    subscription,
    payg: subscription?.payg || paygCatalog?.payg || null,
    catalog: paygCatalog?.catalog || null,
    licensePlans: subscription?.license_plans || paygCatalog?.license_plans || [],
    loading,
    error,
    refetch,
    credits,
    coupons,
    couponCounts,
  }
}

export default useSubscription
