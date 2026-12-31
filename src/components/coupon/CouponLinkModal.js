import React, { useEffect, useRef, useState } from 'react'
import {
  CModal,
  CModalBody,
  CModalFooter,
  CButton,
  CAlert,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCheckCircle, cilCopy, cilCheckAlt, cilLink } from '@coreui/icons'
import config from 'src/config'

export const SKU_LABELS = {
  invitation: 'Invitation',
  full_story: 'Full Story',
  majlis_complete: 'Majlis Complete',
  addon_qr: 'QR Check-in',
  addon_seating: 'Seating Arrangement',
  addon_whatsapp: '+100 WhatsApp Reminders',
  addon_rsvp_100: '+100 RSVPs',
  addon_rsvp_500: '+500 RSVPs',
}

export const buildStudioShareUrl = (code) => {
  if (!code) return ''
  const base = String(config.CARD_BASE_URL || 'http://localhost:5173').replace(/\/$/, '')
  return `${base}/studio?coupon=${encodeURIComponent(code)}`
}

export const formatRm = (sen) => `RM${(Number(sen || 0) / 100).toFixed(2)}`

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

export const BundlePills = ({ coupon }) => {
  const skus =
    Array.isArray(coupon?.coupon_skus) && coupon.coupon_skus.length > 0
      ? coupon.coupon_skus
      : Array.isArray(coupon?.effective_skus) && coupon.effective_skus.length > 0
        ? coupon.effective_skus
        : coupon?.coupon_enable_bundle_standard
          ? ['full_story']
          : ['invitation']

  return (
    <div className="d-flex flex-wrap align-items-center">
      {skus.map((sku) => (
        <span key={sku} className="payg-sku-pill">
          {SKU_LABELS[sku] || sku}
        </span>
      ))}
    </div>
  )
}

const CouponLinkModal = ({ visible, coupon, onClose }) => {
  const linkInputRef = useRef(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false)

  const code = coupon?.coupon_value || coupon?.couponValue || coupon?.code || ''
  const studioUrl = buildStudioShareUrl(code)
  const bundleLabel =
    coupon?.bundle_label ||
    (Array.isArray(coupon?.coupon_skus) && coupon.coupon_skus.length
      ? coupon.coupon_skus.map((s) => SKU_LABELS[s] || s).join(' + ')
      : 'Full Story')

  const whatsappNote = `Assalamualaikum / Hi${coupon?.customer_label ? ` ${coupon.customer_label}` : ''}! ✨\n\nHere is your complimentary SayaKahwin digital wedding card Studio link (${bundleLabel}):\n${studioUrl}\n\nVoucher Code: ${code}\nSimply pick your favourite design, fill in your majlis details, and publish at RM0!`

  useEffect(() => {
    if (!visible || !studioUrl) return
    copyToClipboard(studioUrl).then((ok) => {
      if (ok) {
        setCopiedLink(true)
        setTimeout(() => setCopiedLink(false), 3000)
      }
    })
    const timer = setTimeout(() => {
      linkInputRef.current?.focus()
      linkInputRef.current?.select()
    }, 150)
    return () => clearTimeout(timer)
  }, [visible, studioUrl])

  const handleClose = () => {
    setCopiedLink(false)
    setCopiedWhatsapp(false)
    onClose()
  }

  const handleCopyLink = async () => {
    if (await copyToClipboard(studioUrl)) {
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  const handleCopyWhatsapp = async () => {
    if (await copyToClipboard(whatsappNote)) {
      setCopiedWhatsapp(true)
      setTimeout(() => setCopiedWhatsapp(false), 2500)
    }
  }

  if (!visible || !studioUrl) return null

  return (
    <CModal
      visible={visible}
      onClose={handleClose}
      alignment="center"
      size="lg"
      className="coupon-success-modal"
    >
      <CModalBody className="coupon-success-body p-0">
        <div className="coupon-success-header">
          <div className="coupon-success-icon">
            <CIcon icon={cilCheckCircle} size="xl" />
          </div>
          <h4 className="mb-1">Combined Studio Voucher Ready</h4>
          <p className="text-muted mb-0">
            Charged today: <strong>RM0.00</strong> ·{' '}
            <CBadge color="warning">Pay-As-You-Go — billed {formatRm(coupon?.merchant_charge_sen)} only when claimed</CBadge>
          </p>
        </div>

        <div className="coupon-success-content">
          {copiedLink && (
            <CAlert color="success" className="coupon-copied-banner mb-3">
              <CIcon icon={cilCheckAlt} className="me-2" />
              Studio link copied to clipboard!
            </CAlert>
          )}

          <div className="mb-3">
            <div className="small text-muted fw-semibold mb-1">Included in this voucher:</div>
            <BundlePills coupon={coupon} />
            {coupon?.customer_label && (
              <div className="small text-muted mt-1">
                Client reference: <strong>{coupon.customer_label}</strong>
              </div>
            )}
          </div>

          <label className="coupon-link-label">
            <CIcon icon={cilLink} className="me-1" />
            Direct Studio Claim Link
          </label>
          <div className="coupon-link-box mb-3">
            <textarea
              ref={linkInputRef}
              className="coupon-link-input"
              readOnly
              rows={2}
              value={studioUrl}
              onClick={(e) => e.target.select()}
            />
            <CButton
              color={copiedLink ? 'success' : 'primary'}
              className="coupon-link-copy-btn"
              onClick={handleCopyLink}
            >
              <CIcon icon={copiedLink ? cilCheckAlt : cilCopy} className="me-2" />
              {copiedLink ? 'Copied!' : 'Copy Studio Link'}
            </CButton>
          </div>

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 p-3 rounded bg-light border">
            <div>
              <span className="small text-muted d-block">Voucher Code</span>
              <code className="fs-6 fw-bold">{code}</code>
            </div>
            <CButton
              color={copiedWhatsapp ? 'success' : 'dark'}
              variant="outline"
              size="sm"
              onClick={handleCopyWhatsapp}
            >
              <CIcon icon={copiedWhatsapp ? cilCheckAlt : cilCopy} className="me-1" size="sm" />
              {copiedWhatsapp ? 'WhatsApp Note Copied!' : 'Copy Ready WhatsApp Message'}
            </CButton>
          </div>
        </div>
      </CModalBody>
      <CModalFooter className="coupon-success-footer">
        <CButton color="primary" onClick={handleClose} className="px-4">
          Done
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default CouponLinkModal
