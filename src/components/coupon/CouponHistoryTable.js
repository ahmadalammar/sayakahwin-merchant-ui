import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
  CButton,
  CBadge,
  CAlert,
  CFormInput,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCheckAlt, cilTags, cilLink, cilBan } from '@coreui/icons'
import authService from '../../services/auth'
import { getCouponStatus } from '../../utils/subscriptionCredits'
import { buildStudioShareUrl, BundlePills, formatRm } from './CouponLinkModal'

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

const getCouponCode = (c) =>
  c?.coupon_value || c?.couponValue || c?.code || c?.coupon_code || ''

const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const textArea = document.createElement('textarea')
    textArea.value = text
    document.body.appendChild(textArea)
    textArea.select()
    try {
      document.execCommand('copy')
      return true
    } finally {
      document.body.removeChild(textArea)
    }
  }
}

const CouponHistoryTable = ({ coupons, onRevoke }) => {
  const [copiedCode, setCopiedCode] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [revokingId, setRevokingId] = useState(null)

  const user = authService.getCurrentUser()
  const merchantId = user?.merchantId

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...(coupons || [])]
      .filter((c) => {
        const st = getCouponStatus(c)
        if (statusFilter !== 'all' && st !== statusFilter) return false
        if (!q) return true
        const code = getCouponCode(c).toLowerCase()
        const label = String(c.customer_label || '').toLowerCase()
        const evName = String(c.event_name || '').toLowerCase()
        const bundle = String(c.bundle_label || '').toLowerCase()
        return code.includes(q) || label.includes(q) || evName.includes(q) || bundle.includes(q)
      })
      .sort((a, b) => {
        const da = parseApiDate(a.createdAt || a.created_at)?.getTime() ?? 0
        const db = parseApiDate(b.createdAt || b.created_at)?.getTime() ?? 0
        return db - da
      })
  }, [coupons, statusFilter, search])

  const handleCopyLink = async (code) => {
    const url = buildStudioShareUrl(code)
    if (!url) return
    if (await copyToClipboard(url)) {
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(null), 1800)
    }
  }

  const handleRevokeClick = async (coupon) => {
    if (!onRevoke || !coupon?.id) return
    if (!window.confirm(`Cancel pending voucher ${getCouponCode(coupon)}? Nothing will be billed.`)) {
      return
    }
    setRevokingId(coupon.id)
    try {
      await onRevoke(coupon.id)
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div>
      {/* Filter & Search Toolbar */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div className="d-flex gap-1 flex-wrap">
          {[
            ['all', 'All Vouchers'],
            ['pending', 'Pending (RM0 Unbilled)'],
            ['redeemed', 'Claimed (Billed)'],
            ['revoked', 'Revoked'],
          ].map(([key, label]) => (
            <CButton
              key={key}
              size="sm"
              color={statusFilter === key ? 'primary' : 'light'}
              onClick={() => setStatusFilter(key)}
            >
              {label}
            </CButton>
          ))}
        </div>
        <div style={{ minWidth: '240px' }}>
          <CFormInput
            size="sm"
            placeholder="Search code, couple or package..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <CAlert color="light" className="text-center py-5 mb-0 border">
          <CIcon icon={cilTags} size="3xl" className="mb-2 text-muted" />
          <h6 className="mb-1">No matching vouchers</h6>
          <p className="text-muted small mb-0">
            Configure a Plan + Add-ons bundle above to generate a Pay-As-You-Go Studio voucher.
          </p>
        </CAlert>
      ) : (
        <div className="table-responsive">
          <CTable hover className="align-middle mb-0">
            <CTableHead>
              <CTableRow>
                <CTableHeaderCell>Voucher & Client</CTableHeaderCell>
                <CTableHeaderCell>Bundled Plan & Add-ons</CTableHeaderCell>
                <CTableHeaderCell className="text-end">PAYG Rate (on Claim)</CTableHeaderCell>
                <CTableHeaderCell>Status</CTableHeaderCell>
                <CTableHeaderCell>Issued / Claimed</CTableHeaderCell>
                <CTableHeaderCell>Couple Card</CTableHeaderCell>
                <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>
              </CTableRow>
            </CTableHead>
            <CTableBody>
              {filtered.map((coupon, index) => {
                const code = getCouponCode(coupon)
                const status = getCouponStatus(coupon)
                const eventId = coupon.related_event_id ?? coupon.relatedEventId

                return (
                  <CTableRow key={coupon.id || code || index}>
                    <CTableDataCell>
                      <code className="fw-bold" style={{ fontSize: '0.92rem' }}>
                        {code || 'N/A'}
                      </code>
                      {coupon.customer_label && (
                        <div className="small text-muted">{coupon.customer_label}</div>
                      )}
                    </CTableDataCell>
                    <CTableDataCell>
                      <BundlePills coupon={coupon} />
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      {coupon.merchant_charge_sen != null ? (
                        <div>
                          <strong>{formatRm(coupon.merchant_charge_sen)}</strong>
                          {coupon.retail_amount_sen > coupon.merchant_charge_sen && (
                            <div className="payg-strike">
                              {formatRm(coupon.retail_amount_sen)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted small">Legacy credit</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell>
                      {status === 'redeemed' ? (
                        <CBadge color="success">Claimed · Billed</CBadge>
                      ) : status === 'revoked' ? (
                        <CBadge color="secondary">Revoked · RM0</CBadge>
                      ) : (
                        <CBadge color="warning">Pending · RM0</CBadge>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="small text-muted">
                      <div>Issued: {formatDateTime(coupon.createdAt || coupon.created_at)}</div>
                      {coupon.redeemed_at && (
                        <div className="text-success">
                          Claimed: {formatDateTime(coupon.redeemed_at)}
                        </div>
                      )}
                    </CTableDataCell>
                    <CTableDataCell>
                      {eventId && merchantId ? (
                        <Link
                          to={`/merchant/${merchantId}/events/${eventId}`}
                          className="fw-semibold"
                        >
                          {coupon.event_name || 'View Card'}
                        </Link>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      {status === 'pending' && code ? (
                        <div className="d-inline-flex gap-1">
                          <CButton
                            color={copiedCode === code ? 'success' : 'primary'}
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyLink(code)}
                          >
                            <CIcon
                              icon={copiedCode === code ? cilCheckAlt : cilLink}
                              size="sm"
                              className="me-1"
                            />
                            {copiedCode === code ? 'Copied' : 'Copy Link'}
                          </CButton>
                          {onRevoke && coupon.id && (
                            <CButton
                              color="danger"
                              variant="ghost"
                              size="sm"
                              disabled={revokingId === coupon.id}
                              onClick={() => handleRevokeClick(coupon)}
                              title="Cancel unredeemed coupon"
                            >
                              <CIcon icon={cilBan} size="sm" />
                            </CButton>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted small">—</span>
                      )}
                    </CTableDataCell>
                  </CTableRow>
                )
              })}
            </CTableBody>
          </CTable>
        </div>
      )}
    </div>
  )
}

export default CouponHistoryTable
