import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CSpinner,
  CAlert,
  CContainer,
  CButton,
  CBadge,
  CFormInput,
  CFormLabel,
  CProgress,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilTags,
  cilPlus,
  cilCheckAlt,
  cilCreditCard,
  cilLockLocked,
  cilArrowRight,
  cilBolt,
} from '@coreui/icons'
import PageTitle from '../../components/PageTitle'
import useSubscription from '../../hooks/useSubscription'
import merchantService from '../../services/merchantService'
import CouponLinkModal, { formatRm } from '../../components/coupon/CouponLinkModal'
import CouponHistoryTable from '../../components/coupon/CouponHistoryTable'

const FALLBACK_TIERS = [
  {
    sku: 'invitation',
    name: 'Invitation',
    retail_sen: 3999,
    wholesale_sen: 3999,
    tagline: 'Up to 50 Basic RSVPs, Digital Angpow & Gift Wishlist.',
    highlights: ['50 Basic RSVPs', 'Digital Angpow (QR & Bank)', 'Gift Wishlist', 'All 150+ Templates'],
  },
  {
    sku: 'full_story',
    name: 'Full Story',
    popular: true,
    retail_sen: 6999,
    wholesale_sen: 6999,
    tagline: '300 RSVPs, VIP & Group Advance RSVP, Gallery, Music & Guestbook.',
    highlights: [
      '300 RSVPs + VIP/Group Links',
      'Per-Ceremony Custom Invites',
      'Photo Gallery & MP3 Music',
      'Guestbook Wishes + Angpow & Wishlist',
    ],
  },
  {
    sku: 'majlis_complete',
    name: 'Majlis Complete',
    badge: 'All-In Reception',
    retail_sen: 11999,
    wholesale_sen: 11999,
    tagline: '1,000 RSVPs + Full Story + QR Check-in + Seating + 150 WhatsApp.',
    highlights: [
      '1,000 RSVPs + Full Story Suite',
      'QR Door Check-in Included',
      'Banquet Seating Plan Included',
      '150 WhatsApp Reminders Included',
    ],
  },
]

const FALLBACK_ADDONS = [
  {
    sku: 'addon_qr',
    name: 'QR Guest Check-in',
    retail_sen: 4999,
    wholesale_sen: 4999,
    includedInMajlis: true,
    tagline: 'Browser-based door QR pass scanner & live attendance tracking.',
  },
  {
    sku: 'addon_seating',
    name: 'Seating Arrangement',
    retail_sen: 4999,
    wholesale_sen: 4999,
    includedInMajlis: true,
    tagline: 'Assign banquet tables per ceremony so guests see their table number.',
  },
  {
    sku: 'addon_whatsapp',
    name: 'WhatsApp Reminders (+100 msgs)',
    retail_sen: 4999,
    wholesale_sen: 4999,
    includedInMajlis: false,
    tagline: 'Adds 100 automated WhatsApp reminder messages to the card.',
  },
  {
    sku: 'addon_rsvp_100',
    name: 'Extra 100 RSVP Submissions',
    retail_sen: 1000,
    wholesale_sen: 1000,
    includedInMajlis: false,
    tagline: 'Increases card RSVP quota by +100 guest replies.',
  },
  {
    sku: 'addon_rsvp_500',
    name: 'Extra 500 RSVP Submissions',
    retail_sen: 3000,
    wholesale_sen: 3000,
    includedInMajlis: false,
    tagline: 'Increases card RSVP quota by +500 guest replies.',
  },
]

const Coupons = () => {
  const {
    subscription,
    payg,
    catalog,
    loading,
    error,
    refetch,
    coupons,
    couponCounts,
  } = useSubscription()

  const [selectedTier, setSelectedTier] = useState('full_story')
  const [selectedAddons, setSelectedAddons] = useState({
    addon_qr: false,
    addon_seating: false,
    addon_whatsapp: false,
    addon_rsvp_100: false,
    addon_rsvp_500: false,
  })
  const [customerLabel, setCustomerLabel] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState(null)
  const [generatedCoupon, setGeneratedCoupon] = useState(null)
  const [showLinkModal, setShowLinkModal] = useState(false)

  const tiers = catalog?.tiers?.length ? catalog.tiers : FALLBACK_TIERS
  const addons = catalog?.addons?.length ? catalog.addons : FALLBACK_ADDONS
  const discountPct = Number(catalog?.discount_pct ?? subscription?.wholesale_discount_pct ?? 0)

  const toggleAddon = (sku) => {
    if (selectedTier === 'majlis_complete' && (sku === 'addon_qr' || sku === 'addon_seating')) {
      return
    }
    setSelectedAddons((prev) => ({ ...prev, [sku]: !prev[sku] }))
  }

  const applyQuickPreset = (tier, addonList) => {
    setSelectedTier(tier)
    setSelectedAddons({
      addon_qr: addonList.includes('addon_qr'),
      addon_seating: addonList.includes('addon_seating'),
      addon_whatsapp: addonList.includes('addon_whatsapp'),
      addon_rsvp_100: addonList.includes('addon_rsvp_100'),
      addon_rsvp_500: addonList.includes('addon_rsvp_500'),
    })
  }

  // Live bundle math
  const summary = useMemo(() => {
    const activeTierObj = tiers.find((t) => t.sku === selectedTier) || tiers[1] || tiers[0]
    const activeAddonObjs = addons.filter((a) => {
      if (selectedTier === 'majlis_complete' && a.includedInMajlis) return false
      return !!selectedAddons[a.sku]
    })
    const items = [activeTierObj, ...activeAddonObjs].filter(Boolean)
    const retailSen = items.reduce((sum, i) => sum + Number(i.retail_sen || 0), 0)
    const partnerSen = Math.round((retailSen * (100 - discountPct)) / 100)
    const saveSen = Math.max(0, retailSen - partnerSen)

    // Smart Majlis Complete bundle comparison
    let majlisTip = null
    if (selectedTier !== 'majlis_complete' && activeAddonObjs.length > 0) {
      const majlisTier = tiers.find((t) => t.sku === 'majlis_complete')
      if (majlisTier) {
        const extraQuotaAddons = activeAddonObjs.filter(
          (a) => a.sku !== 'addon_qr' && a.sku !== 'addon_seating' && a.sku !== 'addon_whatsapp',
        )
        const majlisRetail =
          Number(majlisTier.retail_sen) +
          extraQuotaAddons.reduce((s, a) => s + Number(a.retail_sen), 0)
        const majlisPartner = Math.round((majlisRetail * (100 - discountPct)) / 100)
        if (majlisPartner <= partnerSen) {
          majlisTip = {
            majlisPartner,
            extraSaveSen: Math.max(0, partnerSen - majlisPartner),
          }
        }
      }
    }

    return {
      skus: items.map((i) => i.sku),
      items,
      retailSen,
      partnerSen,
      saveSen,
      majlisTip,
    }
  }, [tiers, addons, selectedTier, selectedAddons, discountPct])

  const licenseActive = subscription?.is_active !== false && !!subscription
  const isLimitReached = !!payg?.is_limit_reached
  const canGenerate = licenseActive && !isLimitReached && summary.skus.length > 0

  const handleGenerate = async () => {
    if (!canGenerate || generating) return
    setGenerating(true)
    setGenerateError(null)
    try {
      const created = await merchantService.issueCoupon({
        skus: summary.skus,
        customer_label: customerLabel.trim(),
      })
      setGeneratedCoupon(created)
      setShowLinkModal(true)
      setCustomerLabel('')
      await refetch({ silent: true })
    } catch (err) {
      setGenerateError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Could not generate voucher.',
      )
    } finally {
      setGenerating(false)
    }
  }

  const handleRevoke = async (couponId) => {
    try {
      await merchantService.revokeCoupon(couponId)
      await refetch({ silent: true })
    } catch (err) {
      setGenerateError(err.response?.data?.error || 'Could not revoke voucher.')
    }
  }

  if (loading) {
    return (
      <>
        <PageTitle title="Coupon Studio" description="Create combined Plan + Add-on Studio vouchers" />
        <div className="loading-container">
          <CSpinner />
          <p>Loading Partner Coupon Studio...</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageTitle title="Coupon Studio" description="Create combined Plan + Add-on Studio vouchers" />
      <CContainer fluid>
        {error && (
          <CAlert color="warning" className="mb-4">
            {error}
          </CAlert>
        )}

        {generateError && (
          <CAlert
            color="danger"
            className="mb-4"
            dismissible
            onClose={() => setGenerateError(null)}
          >
            {generateError}
          </CAlert>
        )}

        {/* Executive Pay-As-You-Go Banner */}
        <div className="payg-banner mb-4">
          <CRow className="align-items-center g-3">
            <CCol lg={8}>
              <div className="payg-banner-eyebrow mb-2">
                <CIcon icon={cilBolt} size="sm" />
                Pay-As-You-Go Partner Studio · {discountPct}% Wholesale Margin
              </div>
              <h2 className="text-white mb-2">
                Combine any Plan + Add-ons into one voucher. Pay RM0 until claimed.
              </h2>
              <p className="mb-0" style={{ color: 'rgba(248, 245, 239, 0.85)' }}>
                Build custom client bundles — like <strong>Full Story + QR Check-in + Seating</strong>{' '}
                — in seconds. Generating links is completely free; your account is billed only when
                your couple claims the card.
              </p>
            </CCol>
            <CCol lg={4}>
              <div
                className="p-3 rounded-3"
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                }}
              >
                <div className="d-flex justify-content-between small mb-1">
                  <span style={{ color: 'rgba(248,245,239,0.75)' }}>Unbilled PAYG Balance</span>
                  <strong className="text-white">{formatRm(payg?.unbilled_balance_sen)}</strong>
                </div>
                <CProgress
                  thin
                  color={payg?.credit_utilization_pct >= 85 ? 'warning' : 'light'}
                  value={payg?.credit_utilization_pct || 0}
                  className="mb-2"
                />
                <div className="d-flex justify-content-between align-items-center small">
                  <span style={{ color: 'rgba(248,245,239,0.75)' }}>
                    Credit Cap: {formatRm(payg?.credit_limit_sen)}
                  </span>
                  <Link to="/license" className="text-warning fw-semibold text-decoration-none">
                    Billing & License →
                  </Link>
                </div>
              </div>
            </CCol>
          </CRow>
        </div>

        {/* Interactive Combined Plan + Add-ons Builder */}
        <CRow className="g-4 mb-4">
          <CCol lg={8}>
            <CCard className="mb-4">
              <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <strong>1. Choose Base Card Plan</strong>
                  <div className="small text-muted">
                    Every plan includes all 150+ designs, multi-ceremonies & unlimited link sharing
                  </div>
                </div>
                <div className="d-flex gap-1 flex-wrap">
                  <CButton
                    size="sm"
                    color="light"
                    onClick={() => applyQuickPreset('full_story', ['addon_qr', 'addon_seating'])}
                  >
                    Preset: Full Story + QR + Seating
                  </CButton>
                  <CButton
                    size="sm"
                    color="light"
                    onClick={() => applyQuickPreset('majlis_complete', [])}
                  >
                    Preset: Majlis Complete
                  </CButton>
                </div>
              </CCardHeader>
              <CCardBody>
                <CRow className="g-3">
                  {tiers.map((tier) => {
                    const selected = selectedTier === tier.sku
                    return (
                      <CCol md={4} key={tier.sku}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedTier(tier.sku)}
                          onKeyDown={(e) => e.key === 'Enter' && setSelectedTier(tier.sku)}
                          className={`payg-tier-card ${selected ? 'is-selected' : ''}`}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <span className="fw-bold" style={{ fontSize: '1.02rem' }}>
                              {tier.name}
                            </span>
                            {tier.popular && <CBadge color="primary">Popular</CBadge>}
                            {tier.badge && !tier.popular && (
                              <CBadge color="warning">{tier.badge}</CBadge>
                            )}
                          </div>

                          <div className="mb-2">
                            <span className="fs-4 fw-bold">{formatRm(tier.wholesale_sen)}</span>
                            {tier.retail_sen > tier.wholesale_sen && (
                              <span className="payg-strike ms-2">{formatRm(tier.retail_sen)}</span>
                            )}
                            <div className="small text-muted">partner rate on claim</div>
                          </div>

                          <p className="small text-muted mb-3">{tier.tagline}</p>

                          <ul className="list-unstyled small mb-0 mt-auto">
                            {(tier.highlights || []).map((pt) => (
                              <li key={pt} className="d-flex align-items-start gap-2 mb-1">
                                <CIcon
                                  icon={cilCheckAlt}
                                  size="sm"
                                  className="text-success mt-1 flex-shrink-0"
                                />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </CCol>
                    )
                  })}
                </CRow>
              </CCardBody>
            </CCard>

            <CCard>
              <CCardHeader>
                <strong>2. Bundle Optional Add-ons (Combine Any)</strong>
                <div className="small text-muted">
                  Select any extra reception or RSVP add-ons to unlock inside the same voucher
                </div>
              </CCardHeader>
              <CCardBody>
                <CRow className="g-3">
                  {addons.map((addon) => {
                    const autoIncluded =
                      selectedTier === 'majlis_complete' && addon.includedInMajlis
                    const checked = autoIncluded || !!selectedAddons[addon.sku]
                    return (
                      <CCol md={6} key={addon.sku}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleAddon(addon.sku)}
                          onKeyDown={(e) => e.key === 'Enter' && toggleAddon(addon.sku)}
                          className={`payg-addon-tile ${
                            autoIncluded ? 'is-included' : checked ? 'is-selected' : ''
                          }`}
                        >
                          <div>
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={autoIncluded}
                                readOnly
                                className="form-check-input mt-0"
                              />
                              <strong style={{ fontSize: '0.92rem' }}>{addon.name}</strong>
                            </div>
                            <div className="small text-muted">{addon.tagline}</div>
                          </div>
                          <div className="text-end flex-shrink-0">
                            {autoIncluded ? (
                              <CBadge color="success">Included</CBadge>
                            ) : (
                              <>
                                <div className="fw-bold">+{formatRm(addon.wholesale_sen)}</div>
                                {addon.retail_sen > addon.wholesale_sen && (
                                  <div className="payg-strike">{formatRm(addon.retail_sen)}</div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </CCol>
                    )
                  })}
                </CRow>

                {/* Smart Majlis Complete Bundle Saver Tip */}
                {summary.majlisTip && (
                  <CAlert
                    color="info"
                    className="mt-3 mb-0 d-flex justify-content-between align-items-center flex-wrap gap-2"
                  >
                    <div className="small">
                      <strong>💡 Smart Partner Tip:</strong> Switching to{' '}
                      <strong>Majlis Complete</strong> gives your client Full Story + QR Check-in +
                      Seating + 1,000 RSVPs + 150 WhatsApp for{' '}
                      <strong>{formatRm(summary.majlisTip.majlisPartner)}</strong>
                      {summary.majlisTip.extraSaveSen > 0
                        ? ` (saves you ${formatRm(summary.majlisTip.extraSaveSen)}!)`
                        : '!'}
                    </div>
                    <CButton
                      size="sm"
                      color="primary"
                      onClick={() => setSelectedTier('majlis_complete')}
                    >
                      Switch to Majlis Complete
                    </CButton>
                  </CAlert>
                )}
              </CCardBody>
            </CCard>
          </CCol>

          {/* Sticky Live PAYG Summary & Generate Column */}
          <CCol lg={4}>
            <div className="payg-summary-card">
              <div className="payg-summary-header">
                <div className="small text-uppercase fw-bold text-muted">Voucher Bundle Summary</div>
                <h5 className="mb-0 mt-1">
                  {summary.items.map((i) => i.name).join(' + ')}
                </h5>
              </div>
              <div className="p-3 p-md-4">
                <div className="mb-3">
                  <CFormLabel className="small fw-semibold">
                    3. Couple / Booking Reference (Optional)
                  </CFormLabel>
                  <CFormInput
                    placeholder="e.g. Aiman & Siti — Ballroom Oct 2027"
                    value={customerLabel}
                    onChange={(e) => setCustomerLabel(e.target.value)}
                  />
                </div>

                <div className="border-top border-bottom py-3 mb-3 small">
                  {summary.items.map((item) => (
                    <div key={item.sku} className="d-flex justify-content-between mb-2">
                      <span>{item.name}</span>
                      <span>
                        {item.retail_sen > item.wholesale_sen && (
                          <span className="payg-strike me-1">{formatRm(item.retail_sen)}</span>
                        )}
                        <strong>{formatRm(item.wholesale_sen)}</strong>
                      </span>
                    </div>
                  ))}
                  <div className="d-flex justify-content-between pt-2 border-top text-muted">
                    <span>Public Retail Value</span>
                    <span>{formatRm(summary.retailSen)}</span>
                  </div>
                  {summary.saveSen > 0 && (
                    <div className="d-flex justify-content-between text-success fw-semibold mt-1">
                      <span>Partner Margin ({discountPct}% off)</span>
                      <span>−{formatRm(summary.saveSen)}</span>
                    </div>
                  )}
                </div>

                <div className="payg-zero-box mb-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-semibold text-success">Charged Today</span>
                    <span className="fs-4 fw-bold text-success">RM0.00</span>
                  </div>
                  <div className="small text-muted mt-1">
                    Pay-As-You-Go: <strong>{formatRm(summary.partnerSen)}</strong> is added to your
                    partner ledger <em>only when your client claims this voucher</em>.
                  </div>
                </div>

                <CButton
                  color="primary"
                  size="lg"
                  className="w-100"
                  disabled={!canGenerate || generating}
                  onClick={handleGenerate}
                >
                  {generating ? (
                    <>
                      <CSpinner size="sm" className="me-2" />
                      Creating Voucher...
                    </>
                  ) : (
                    <>
                      <CIcon icon={cilPlus} className="me-2" />
                      Generate Voucher & Studio Link
                    </>
                  )}
                </CButton>

                {!licenseActive && (
                  <p className="small text-danger text-center mb-0 mt-2">
                    <CIcon icon={cilLockLocked} size="sm" className="me-1" />
                    Your B2B license is inactive or expired. Visit{' '}
                    <Link to="/license">License & Billing</Link>.
                  </p>
                )}
                {licenseActive && isLimitReached && (
                  <p className="small text-danger text-center mb-0 mt-2">
                    <CIcon icon={cilCreditCard} size="sm" className="me-1" />
                    PAYG credit cap reached.{' '}
                    <Link to="/license">Settle your balance</Link> to issue new vouchers.
                  </p>
                )}
              </div>
            </div>
          </CCol>
        </CRow>

        {/* Voucher Management Ledger */}
        <CCard>
          <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <strong>Issued Vouchers</strong>
              <p className="text-muted small mb-0">
                {couponCounts.pending} pending (RM0 unbilled) · {couponCounts.redeemed} claimed ·{' '}
                {couponCounts.revoked} revoked
              </p>
            </div>
            <Link to="/license" className="small fw-semibold">
              View PAYG Billing Ledger
              <CIcon icon={cilArrowRight} size="sm" className="ms-1" />
            </Link>
          </CCardHeader>
          <CCardBody>
            <CouponHistoryTable coupons={coupons} onRevoke={handleRevoke} />
          </CCardBody>
        </CCard>

        <CouponLinkModal
          visible={showLinkModal}
          coupon={generatedCoupon}
          onClose={() => {
            setShowLinkModal(false)
            setGeneratedCoupon(null)
          }}
        />
      </CContainer>
    </>
  )
}

export default Coupons
