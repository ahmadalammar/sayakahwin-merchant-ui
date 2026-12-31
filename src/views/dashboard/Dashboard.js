import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CProgress,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
  CSpinner,
  CAlert,
  CContainer,
  CBadge,
  CButton,
} from '@coreui/react'
import { CChartLine } from '@coreui/react-chartjs'
import CIcon from '@coreui/icons-react'
import {
  cilCalendar,
  cilCreditCard,
  cilStar,
  cilTags,
  cilArrowRight,
  cilBolt,
} from '@coreui/icons'
import merchantService from '../../services/merchantService'
import authService from '../../services/auth'
import PageTitle from '../../components/PageTitle'
import { formatRm } from '../../components/coupon/CouponLinkModal'

const parseApiDate = (value) => {
  if (!value) return null
  const str = String(value).trim()
  if (str.includes('T')) return new Date(str)
  const d = new Date(`${str.replace(' ', 'T')}Z`)
  return isNaN(d.getTime()) ? new Date(value) : d
}

const formatDate = (value) => {
  const d = parseApiDate(value)
  if (!d || isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const Dashboard = () => {
  const navigate = useNavigate()
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const user = authService.getCurrentUser()

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user || !user.merchantId) {
        setLoading(false)
        return
      }
      try {
        const data = await merchantService.getDashboardData()
        if (data) setDashboardData(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    fetchDashboardData()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <>
        <PageTitle title="Partner Overview" description="Pay-As-You-Go partner dashboard" />
        <div className="loading-container">
          <CSpinner />
          <p>Loading partner overview...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageTitle title="Partner Overview" description="Pay-As-You-Go partner dashboard" />
        <CContainer fluid>
          <CAlert color="danger">
            <strong>Error:</strong> {error}
          </CAlert>
        </CContainer>
      </>
    )
  }

  if (!dashboardData) {
    return (
      <>
        <PageTitle title="Partner Overview" description="Pay-As-You-Go partner dashboard" />
        <CContainer fluid>
          <CAlert color="info">No partner data available.</CAlert>
        </CContainer>
      </>
    )
  }

  const { license = {}, payg = {}, coupon_stats = {}, upcomingEvents = [], daily_chart_data = [] } =
    dashboardData

  const endDate = parseApiDate(license.end_date)
  const daysRemaining = endDate
    ? Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0

  const statCards = [
    {
      label: 'Unbilled PAYG Balance',
      value: formatRm(payg.unbilled_balance_sen),
      sub: `of ${formatRm(payg.credit_limit_sen)} credit cap`,
      icon: cilCreditCard,
      to: '/license',
      accent: 'purple',
    },
    {
      label: 'Wholesale Margin',
      value: `${license.wholesale_discount_pct || 0}% OFF`,
      sub: license.package_name || 'No active license',
      icon: cilBolt,
      to: '/license',
      accent: 'gold',
    },
    {
      label: 'Vouchers Claimed',
      value: coupon_stats.redeemed_count || 0,
      sub: `${coupon_stats.pending_count || 0} pending (RM0 unbilled)`,
      icon: cilTags,
      to: '/coupons',
      accent: 'navy',
    },
    {
      label: 'License Validity',
      value: license.isValid ? `${daysRemaining}d` : 'Expired',
      sub: license.end_date ? `until ${formatDate(license.end_date)}` : 'Contact Admin',
      icon: cilStar,
      to: '/license',
      accent: 'pink',
    },
  ]

  return (
    <>
      <PageTitle title="Partner Overview" description="Pay-As-You-Go partner dashboard" />
      <CContainer fluid>
        {/* Hero */}
        <div className="payg-banner mb-4">
          <CRow className="align-items-center g-4">
            <CCol lg={7}>
              <div className="payg-banner-eyebrow mb-2">
                SayaKahwin B2B Partner Portal · Pay-As-You-Go
              </div>
              <h2 className="text-white mb-2">
                Welcome back{user?.name ? `, ${user.name}` : ''}
              </h2>
              <p className="mb-0" style={{ color: 'rgba(248, 245, 239, 0.85)' }}>
                Bundle any wedding card plan & reception add-ons into one Studio link for your
                couples. Issue unlimited vouchers at RM0 — only pay your partner rate when claimed.
              </p>
            </CCol>
            <CCol lg={5}>
              <div className="d-flex flex-column gap-2">
                <CButton
                  color="light"
                  size="lg"
                  className="d-flex justify-content-between align-items-center fw-semibold"
                  onClick={() => navigate('/coupons')}
                >
                  <span>
                    <CIcon icon={cilTags} className="me-2" />
                    Create Combined Plan + Add-on Voucher
                  </span>
                  <CIcon icon={cilArrowRight} size="sm" />
                </CButton>
                <CButton
                  color="outline-light"
                  className="d-flex justify-content-between align-items-center"
                  onClick={() => navigate('/license')}
                >
                  <span>
                    <CIcon icon={cilCreditCard} className="me-2" />
                    View License & PAYG Ledger ({formatRm(payg.unbilled_balance_sen)} due)
                  </span>
                  <CIcon icon={cilArrowRight} size="sm" />
                </CButton>
              </div>
            </CCol>
          </CRow>
        </div>

        {/* KPI Cards */}
        <CRow className="mb-4 g-3">
          {statCards.map((stat) => (
            <CCol sm={6} lg={3} key={stat.label}>
              <Link to={stat.to} className="dashboard-stat-link">
                <CCard className={`h-100 dashboard-stat-card dashboard-stat-card--${stat.accent}`}>
                  <CCardBody className="stat-card dashboard-stat-card-body">
                    <div className="stat-icon">
                      <CIcon icon={stat.icon} />
                    </div>
                    <div className="stat-value">{stat.value}</div>
                    <div className="stat-label">{stat.label}</div>
                    <div className="dashboard-stat-sub">{stat.sub}</div>
                  </CCardBody>
                </CCard>
              </Link>
            </CCol>
          ))}
        </CRow>

        {/* License & PAYG Credit Meter + Quick Bundle Card */}
        <CRow className="mb-4 g-3">
          <CCol lg={8}>
            <CCard className="h-100">
              <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <strong>B2B License & Pay-As-You-Go Credit Line</strong>
                  <p className="text-muted small mb-0">
                    Your wholesale discount & postpaid credit line status
                  </p>
                </div>
                <CBadge color={license.isValid ? 'success' : 'danger'} className="px-3 py-2">
                  {license.package_name || 'No License'}
                </CBadge>
              </CCardHeader>
              <CCardBody>
                <CRow className="align-items-center g-3">
                  <CCol md={5}>
                    <div className="d-flex flex-column gap-2 small">
                      <div className="d-flex justify-content-between pb-2 border-bottom">
                        <span className="text-muted">Wholesale Discount</span>
                        <strong className="text-success">
                          {license.wholesale_discount_pct || 0}% OFF Retail
                        </strong>
                      </div>
                      <div className="d-flex justify-content-between pb-2 border-bottom">
                        <span className="text-muted">Valid Until</span>
                        <strong>{formatDate(license.end_date)}</strong>
                      </div>
                      <div className="d-flex justify-content-between">
                        <span className="text-muted">Pending Unclaimed Links</span>
                        <strong>{coupon_stats.pending_count || 0} (RM0)</strong>
                      </div>
                    </div>
                  </CCol>
                  <CCol md={7}>
                    <div className="p-3 rounded bg-light border">
                      <div className="d-flex justify-content-between align-items-baseline mb-2">
                        <div>
                          <div className="small text-muted">Unbilled PAYG Balance</div>
                          <div className="fs-3 fw-bold">{formatRm(payg.unbilled_balance_sen)}</div>
                        </div>
                        <div className="text-end small text-muted">
                          Credit Cap: <strong>{formatRm(payg.credit_limit_sen)}</strong>
                        </div>
                      </div>
                      <CProgress
                        value={payg.credit_utilization_pct || 0}
                        color={payg.credit_utilization_pct >= 85 ? 'danger' : 'primary'}
                        className="mb-3"
                      />
                      <div className="d-flex gap-2 flex-wrap">
                        <Link to="/license" className="btn btn-sm btn-outline-secondary">
                          Ledger & Invoices
                        </Link>
                        <Link to="/coupons" className="btn btn-sm btn-primary">
                          <CIcon icon={cilTags} className="me-1" size="sm" />
                          Open Coupon Studio
                        </Link>
                      </div>
                    </div>
                  </CCol>
                </CRow>
              </CCardBody>
            </CCard>
          </CCol>

          <CCol lg={4}>
            <CCard className="h-100">
              <CCardBody className="d-flex flex-column">
                <CBadge color="warning" className="align-self-start mb-2">
                  How PAYG Works
                </CBadge>
                <h5 className="mb-2">Zero upfront risk for your business</h5>
                <ol className="small text-muted ps-3 mb-3 flex-grow-1">
                  <li className="mb-2">
                    Pick any Plan (Invitation, Full Story, Majlis Complete) + Add-ons (QR, Seating,
                    WhatsApp, Extra RSVPs).
                  </li>
                  <li className="mb-2">
                    Share the Studio link with your couple — <strong>RM0 charged on creation</strong>.
                  </li>
                  <li>
                    Only when your couple claims & publishes their card is your wholesale rate added
                    to your PAYG ledger.
                  </li>
                </ol>
                <CButton color="primary" className="w-100" onClick={() => navigate('/coupons')}>
                  Build Client Voucher
                  <CIcon icon={cilArrowRight} className="ms-2" size="sm" />
                </CButton>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>

        {/* Activity Chart */}
        {daily_chart_data && daily_chart_data.length > 0 && (
          <CRow className="mb-4 g-3">
            <CCol lg={12}>
              <CCard>
                <CCardHeader>
                  <strong>30-Day Client Card & Guest RSVP Activity</strong>
                </CCardHeader>
                <CCardBody>
                  <CChartLine
                    data={{
                      labels: daily_chart_data.map((d) =>
                        new Date(d.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        }),
                      ),
                      datasets: [
                        {
                          label: 'Cards Created',
                          backgroundColor: 'rgba(58, 74, 51, 0.1)',
                          borderColor: '#3A4A33',
                          pointBackgroundColor: '#3A4A33',
                          data: daily_chart_data.map((d) => d.events),
                          tension: 0.35,
                          fill: true,
                        },
                        {
                          label: 'Guest RSVPs',
                          backgroundColor: 'rgba(198, 168, 106, 0.18)',
                          borderColor: '#C6A86A',
                          pointBackgroundColor: '#C6A86A',
                          data: daily_chart_data.map((d) => d.wishes),
                          tension: 0.35,
                          fill: true,
                        },
                      ],
                    }}
                    options={{
                      plugins: { legend: { position: 'top' } },
                      scales: { y: { beginAtZero: true } },
                      maintainAspectRatio: false,
                    }}
                    style={{ height: '260px' }}
                  />
                </CCardBody>
              </CCard>
            </CCol>
          </CRow>
        )}

        {/* Recent Client Cards */}
        <CCard>
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <div>
              <strong>Recent Client Wedding Cards</strong>
              <div className="small text-muted">Cards created under your partner account</div>
            </div>
            <Link to="/events" className="btn btn-sm btn-outline-secondary">
              View All Cards →
            </Link>
          </CCardHeader>
          <CCardBody>
            {upcomingEvents.length > 0 ? (
              <div className="table-responsive">
                <CTable hover className="align-middle mb-0">
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Couple / Event</CTableHeaderCell>
                      <CTableHeaderCell>Main Ceremony</CTableHeaderCell>
                      <CTableHeaderCell>Event Date</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Manage</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {upcomingEvents.map((ev) => (
                      <CTableRow key={ev.id}>
                        <CTableDataCell className="fw-semibold">{ev.name}</CTableDataCell>
                        <CTableDataCell>{ev.latest_schedule_title || '—'}</CTableDataCell>
                        <CTableDataCell>{formatDate(ev.latest_schedule_date)}</CTableDataCell>
                        <CTableDataCell className="text-end">
                          <Link
                            to={`/merchant/${user?.merchantId}/events/${ev.id}`}
                            className="btn btn-sm btn-light"
                          >
                            Open Card
                          </Link>
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              </div>
            ) : (
              <div className="text-center py-4 text-muted">
                No client cards created yet. Share your first Studio voucher link to get started!
              </div>
            )}
          </CCardBody>
        </CCard>
      </CContainer>
    </>
  )
}

export default Dashboard
