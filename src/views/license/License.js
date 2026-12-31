import React, { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
  CSpinner,
  CAlert,
  CBadge,
  CProgress,
  CContainer,
  CButton,
  CNav,
  CNavItem,
  CNavLink,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCreditCard, cilCalendar, cilCheckCircle, cilBolt } from '@coreui/icons'
import merchantService from '../../services/merchantService'
import PageTitle from '../../components/PageTitle'
import { formatRm } from '../../components/coupon/CouponLinkModal'

const parseApiDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return value
  const str = String(value).trim()
  if (str.includes('T')) {
    const d = new Date(str)
    return isNaN(d.getTime()) ? null : d
  }
  const d = new Date(`${str.replace(' ', 'T')}Z`)
  return isNaN(d.getTime()) ? null : d
}

const formatDate = (value) => {
  const d = parseApiDate(value)
  if (!d) return '—'
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatDateTime = (value) => {
  const d = parseApiDate(value)
  if (!d) return '—'
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

const License = () => {
  const location = useLocation()
  const [licenseData, setLicenseData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paymentBanner, setPaymentBanner] = useState(null)
  const [payingBusy, setPayingBusy] = useState(false)
  const [activeTab, setActiveTab] = useState('ledger')

  const loadAccount = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await merchantService.getLicense()
      setLicenseData(data)
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Could not load license details.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAccount()
  }, [loadAccount])

  // Check if returning from Billplz settlement (?invoice=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search || '')
    const invoiceId = params.get('invoice')
    if (!invoiceId) return

    let cancelled = false
    merchantService
      .getInvoiceStatus(invoiceId, { sync: true })
      .then((res) => {
        if (cancelled) return
        const inv = res?.invoice
        if (inv?.status === 'paid') {
          setPaymentBanner({
            color: 'success',
            text: `Payment confirmed for ${inv.invoice_number} (${formatRm(inv.paid_amount_sen || inv.amount_sen)}). Your Pay-As-You-Go balance has been updated!`,
          })
          loadAccount()
        } else if (inv?.status === 'review') {
          setPaymentBanner({
            color: 'warning',
            text: `Invoice ${inv.invoice_number} is under payment review. Please contact SayaKahwin support if needed.`,
          })
        } else {
          setPaymentBanner({
            color: 'info',
            text: `Invoice ${inv?.invoice_number || ''} is still awaiting FPX confirmation.`,
          })
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [location.search, loadAccount])

  const handlePayBalance = async () => {
    setPayingBusy(true)
    setError('')
    try {
      const res = await merchantService.startPaygSettlement({
        return_to: window.location.origin,
      })
      if (res?.bill_url) {
        window.location.assign(res.bill_url)
        return
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Could not initiate FPX settlement. Contact SayaKahwin Admin for bank transfer invoice.',
      )
    } finally {
      setPayingBusy(false)
    }
  }

  if (loading) {
    return (
      <>
        <PageTitle title="License & PAYG Billing" description="View your B2B license, wholesale rate, and PAYG ledger" />
        <div className="loading-container">
          <CSpinner />
          <p>Loading B2B License & PAYG Billing...</p>
        </div>
      </>
    )
  }

  if (!licenseData) {
    return (
      <>
        <PageTitle title="License & PAYG Billing" description="View your B2B license, wholesale rate, and PAYG ledger" />
        <CContainer fluid>
          <CAlert color="warning">
            {error || 'No B2B license assigned yet. Please contact SayaKahwin Admin to activate your 15-day Partner Trial.'}
          </CAlert>
        </CContainer>
      </>
    )
  }

  const payg = licenseData.payg || {}
  const ledger = licenseData.ledger || []
  const invoices = licenseData.invoices || []
  const licensePlans = licenseData.license_plans || []
  const endDate = parseApiDate(licenseData.end_date)
  const daysRemaining = endDate
    ? Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0
  const unbilledSen = Number(payg.unbilled_balance_sen || 0)

  return (
    <>
      <PageTitle title="License & PAYG Billing" description="View your B2B license, wholesale rate, and PAYG ledger" />
      <CContainer fluid>
        {paymentBanner && (
          <CAlert
            color={paymentBanner.color}
            dismissible
            onClose={() => setPaymentBanner(null)}
            className="mb-4"
          >
            <CIcon icon={cilCheckCircle} className="me-2" />
            {paymentBanner.text}
          </CAlert>
        )}

        {error && (
          <CAlert color="danger" dismissible onClose={() => setError('')} className="mb-4">
            {error}
          </CAlert>
        )}

        {/* Top KPI Cards */}
        <CRow className="g-3 mb-4">
          <CCol sm={6} lg={3}>
            <CCard className="h-100">
              <CCardBody className="stat-card">
                <div className="stat-icon">
                  <CIcon icon={cilCreditCard} />
                </div>
                <div className="stat-value">{formatRm(unbilledSen)}</div>
                <div className="stat-label">Unbilled PAYG Balance</div>
                <div className="small text-muted mt-1">
                  of {formatRm(payg.credit_limit_sen)} credit cap
                </div>
              </CCardBody>
            </CCard>
          </CCol>
          <CCol sm={6} lg={3}>
            <CCard className="h-100">
              <CCardBody className="stat-card">
                <div className="stat-icon">
                  <CIcon icon={cilBolt} />
                </div>
                <div className="stat-value">{licenseData.wholesale_discount_pct || 0}% OFF</div>
                <div className="stat-label">Partner Wholesale Margin</div>
                <div className="small text-muted mt-1">Applied to all plans & add-ons</div>
              </CCardBody>
            </CCard>
          </CCol>
          <CCol sm={6} lg={3}>
            <CCard className="h-100">
              <CCardBody className="stat-card">
                <div className="stat-icon">
                  <CIcon icon={cilCheckCircle} />
                </div>
                <div className="stat-value">{payg.total_claims_billed || 0}</div>
                <div className="stat-label">Claimed Client Cards</div>
                <div className="small text-muted mt-1">
                  {formatRm(payg.total_paid_sen)} settled to date
                </div>
              </CCardBody>
            </CCard>
          </CCol>
          <CCol sm={6} lg={3}>
            <CCard className="h-100">
              <CCardBody className="stat-card">
                <div className="stat-icon">
                  <CIcon icon={cilCalendar} />
                </div>
                <div className="stat-value">{daysRemaining}</div>
                <div className="stat-label">License Days Remaining</div>
                <div className="small text-muted mt-1">Until {formatDate(licenseData.end_date)}</div>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>

        {/* Active License + Pay Balance Row */}
        <CRow className="g-4 mb-4">
          <CCol lg={7}>
            <CCard className="h-100">
              <CCardHeader className="d-flex justify-content-between align-items-center">
                <div>
                  <strong>Active B2B Partner License</strong>
                  <div className="small text-muted">Portal validity & wholesale rate entitlement</div>
                </div>
                <CBadge color={licenseData.is_active ? 'success' : 'danger'} className="px-3 py-2">
                  {licenseData.is_active ? 'Active License' : 'Expired / Inactive'}
                </CBadge>
              </CCardHeader>
              <CCardBody>
                <div className="d-flex flex-column gap-3">
                  <div className="d-flex justify-content-between pb-2 border-bottom">
                    <span className="text-muted">License Plan</span>
                    <strong>{licenseData.package_name}</strong>
                  </div>
                  <div className="d-flex justify-content-between pb-2 border-bottom">
                    <span className="text-muted">Billing Model</span>
                    <strong>Pay-As-You-Go (Billed Only on Claim)</strong>
                  </div>
                  <div className="d-flex justify-content-between pb-2 border-bottom">
                    <span className="text-muted">Wholesale Partner Discount</span>
                    <strong className="text-success">
                      {licenseData.wholesale_discount_pct || 0}% OFF Retail Catalog
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">License Period</span>
                    <strong>
                      {formatDate(licenseData.start_date)} – {formatDate(licenseData.end_date)}
                    </strong>
                  </div>
                </div>
              </CCardBody>
            </CCard>
          </CCol>

          <CCol lg={5}>
            <CCard className="h-100">
              <CCardHeader>
                <strong>Pay-As-You-Go Settlement</strong>
                <div className="small text-muted">Settle claimed card charges anytime via FPX</div>
              </CCardHeader>
              <CCardBody className="d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-baseline mb-2">
                    <span className="text-muted small">Current Unbilled Balance</span>
                    <span className="fs-2 fw-bold">{formatRm(unbilledSen)}</span>
                  </div>
                  <CProgress
                    value={payg.credit_utilization_pct || 0}
                    color={payg.credit_utilization_pct >= 85 ? 'danger' : 'primary'}
                    className="mb-2"
                  />
                  <div className="d-flex justify-content-between small text-muted mb-3">
                    <span>Available Credit Line: {formatRm(payg.available_credit_sen)}</span>
                    <span>Cap: {formatRm(payg.credit_limit_sen)}</span>
                  </div>
                </div>

                <div>
                  <CButton
                    color="primary"
                    size="lg"
                    className="w-100"
                    disabled={unbilledSen < 100 || payingBusy}
                    onClick={handlePayBalance}
                  >
                    {payingBusy ? (
                      <>
                        <CSpinner size="sm" className="me-2" />
                        Opening Billplz FPX...
                      </>
                    ) : unbilledSen <= 0 ? (
                      'All Settled — RM0.00 Due'
                    ) : (
                      `Pay ${formatRm(unbilledSen)} via FPX / Billplz`
                    )}
                  </CButton>
                  <div className="small text-muted text-center mt-2">
                    Pending unclaimed coupons are RM0 and never included until claimed by couples.
                  </div>
                </div>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>

        {/* B2B License Tiers Overview */}
        {licensePlans.length > 0 && (
          <CCard className="mb-4">
            <CCardHeader>
              <strong>B2B Partner License Tiers</strong>
              <div className="small text-muted">
                Upgrade your partner tier with SayaKahwin Admin to unlock higher wholesale margins & credit caps
              </div>
            </CCardHeader>
            <CCardBody>
              <CRow className="g-3">
                {licensePlans.map((plan) => {
                  const isCurrent = plan.id === licenseData.package_id
                  return (
                    <CCol sm={6} lg={3} key={plan.id}>
                      <div className={`payg-license-tier-card ${isCurrent ? 'is-current' : ''}`}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <CBadge color={isCurrent ? 'success' : 'secondary'}>
                            {isCurrent ? 'Current Plan' : plan.badge || `${plan.duration_in_days}d`}
                          </CBadge>
                          <span className="small text-muted">{plan.duration_in_days} days</span>
                        </div>
                        <h6 className="mb-1">{plan.name}</h6>
                        <div className="fs-5 fw-bold mb-2">
                          {Number(plan.total_price) === 0 ? 'FREE' : `RM${Number(plan.total_price).toFixed(2)}`}
                        </div>
                        <div className="small text-success fw-semibold mb-1">
                          ✓ {plan.wholesale_discount_pct}% Wholesale Margin
                        </div>
                        <div className="small text-muted">
                          ✓ {formatRm(plan.credit_limit_sen)} PAYG Credit Line
                        </div>
                      </div>
                    </CCol>
                  )
                })}
              </CRow>
            </CCardBody>
          </CCard>
        )}

        {/* Ledger & Invoices Tabs */}
        <CCard>
          <CCardHeader>
            <CNav variant="tabs" className="card-header-tabs">
              <CNavItem>
                <CNavLink
                  active={activeTab === 'ledger'}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setActiveTab('ledger')}
                >
                  PAYG Charge & Payment Ledger ({ledger.length})
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink
                  active={activeTab === 'invoices'}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setActiveTab('invoices')}
                >
                  Settlement Invoices ({invoices.length})
                </CNavLink>
              </CNavItem>
            </CNav>
          </CCardHeader>
          <CCardBody>
            {activeTab === 'ledger' && (
              <div className="table-responsive">
                <CTable hover className="align-middle mb-0">
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Date & Time</CTableHeaderCell>
                      <CTableHeaderCell>Event</CTableHeaderCell>
                      <CTableHeaderCell>Description</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Retail Value</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Amount</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {ledger.length === 0 ? (
                      <CTableRow>
                        <CTableDataCell colSpan={5} className="text-center text-muted py-5">
                          No Pay-As-You-Go charges yet. Generate a voucher in Coupon Studio — you are
                          only billed when your client claims their card!
                        </CTableDataCell>
                      </CTableRow>
                    ) : (
                      ledger.map((entry) => (
                        <CTableRow key={entry.id}>
                          <CTableDataCell className="small text-muted">
                            {formatDateTime(entry.created_at)}
                          </CTableDataCell>
                          <CTableDataCell>
                            <CBadge color={entry.direction === 'debit' ? 'warning' : 'success'}>
                              {entry.direction === 'debit' ? 'Claim Charge' : 'Payment / Credit'}
                            </CBadge>
                          </CTableDataCell>
                          <CTableDataCell>
                            <div>{entry.description}</div>
                            {entry.event_name && (
                              <div className="small text-muted">Couple Card: {entry.event_name}</div>
                            )}
                          </CTableDataCell>
                          <CTableDataCell className="text-end text-muted">
                            {entry.retail_amount_sen != null ? formatRm(entry.retail_amount_sen) : '—'}
                          </CTableDataCell>
                          <CTableDataCell
                            className={`text-end fw-bold ${
                              entry.direction === 'debit' ? 'text-danger' : 'text-success'
                            }`}
                          >
                            {entry.direction === 'debit' ? '+' : '−'}
                            {formatRm(entry.amount_sen)}
                          </CTableDataCell>
                        </CTableRow>
                      ))
                    )}
                  </CTableBody>
                </CTable>
              </div>
            )}

            {activeTab === 'invoices' && (
              <div className="table-responsive">
                <CTable hover className="align-middle mb-0">
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Invoice #</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Status</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Amount</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Action</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {invoices.length === 0 ? (
                      <CTableRow>
                        <CTableDataCell colSpan={5} className="text-center text-muted py-5">
                          No settlement invoices yet.
                        </CTableDataCell>
                      </CTableRow>
                    ) : (
                      invoices.map((inv) => (
                        <CTableRow key={inv.id}>
                          <CTableDataCell className="fw-semibold">
                            {inv.invoice_number}
                          </CTableDataCell>
                          <CTableDataCell className="small text-muted">
                            {formatDateTime(inv.created_at)}
                          </CTableDataCell>
                          <CTableDataCell>
                            <CBadge
                              color={
                                inv.status === 'paid'
                                  ? 'success'
                                  : inv.status === 'void'
                                    ? 'secondary'
                                    : 'warning'
                              }
                            >
                              {inv.status}
                            </CBadge>
                          </CTableDataCell>
                          <CTableDataCell className="text-end fw-bold">
                            {formatRm(inv.amount_sen)}
                          </CTableDataCell>
                          <CTableDataCell className="text-end">
                            {inv.status === 'pending' && inv.bill_url ? (
                              <a
                                href={inv.bill_url}
                                className="btn btn-sm btn-primary"
                              >
                                Complete FPX Payment
                              </a>
                            ) : inv.paid_at ? (
                              <span className="small text-success">
                                Paid {formatDateTime(inv.paid_at)}
                              </span>
                            ) : (
                              <span className="text-muted small">—</span>
                            )}
                          </CTableDataCell>
                        </CTableRow>
                      ))
                    )}
                  </CTableBody>
                </CTable>
              </div>
            )}
          </CCardBody>
        </CCard>
      </CContainer>
    </>
  )
}

export default License
