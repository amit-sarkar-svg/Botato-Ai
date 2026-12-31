import { useEffect, useState } from 'react'
import { FiCheck, FiZap } from 'react-icons/fi'
import api from '../../utils/axios'
import { createOrder } from '../feature/createOrder'
import { verifyPayment as verifyPaymentRequest } from '../feature/verifypayment'

let razorpayLoader

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve()
  if (razorpayLoader) return razorpayLoader

  razorpayLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      razorpayLoader = null
      reject(new Error('Could not load Razorpay Checkout. Check your connection and retry.'))
    }
    document.head.appendChild(script)
  })

  return razorpayLoader
}

function errorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback
}

export default function CreditsDialog({ user, onPurchased, onCheckoutStart, onCheckoutReturn }) {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [checkoutPlan, setCheckoutPlan] = useState('')
  const [error, setError] = useState('')
  const [pendingVerification, setPendingVerification] = useState(null)

  useEffect(() => {
    let active = true
    api.get('/api/billing/plans')
      .then(({ data }) => {
        if (active) setPlans(Array.isArray(data?.plans) ? data.plans : [])
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError, 'Could not load credit plans.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function startCheckout(plan) {
    setCheckoutPlan(plan.id)
    setError('')
    try {
      await loadRazorpay()
      const data = await createOrder({ planId: plan.id })
      if (!data?.keyId || !data?.order?.id) {
        throw new Error('The billing service returned an incomplete payment order.')
      }

      let paymentFailureMessage = ''
      const checkout = new window.Razorpay({
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        order_id: data.order.id,
        name: 'Botato AI',
        description: `${plan.credits.toLocaleString()} credits · ${plan.name} plan`,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        notes: { planId: plan.id },
        theme: { color: '#9676e8' },
        modal: {
          ondismiss: () => {
            setCheckoutPlan('')
            onCheckoutReturn()
            if (paymentFailureMessage) setError(paymentFailureMessage)
          },
        },
        handler: async (result) => {
          checkout.close()
          onCheckoutReturn()
          await verifyPayment({
            razorpayOrderId: result.razorpay_order_id,
            razorpayPaymentId: result.razorpay_payment_id,
            razorpaySignature: result.razorpay_signature,
          }, plan)
        },
      })

      checkout.on('payment.failed', (event) => {
        // Razorpay keeps Checkout open after a failed attempt so the customer
        // can retry or choose another method. Closing here made every failure
        // look like a cancelled purchase and prevented that retry.
        paymentFailureMessage = event.error?.description || 'Payment was not completed. You can retry or choose another payment method.'
      })
      onCheckoutStart()
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      checkout.open()
    } catch (requestError) {
      setError(errorMessage(requestError, 'Could not start checkout.'))
      setCheckoutPlan('')
    }
  }

  async function verifyPayment(payment, plan) {
    setCheckoutPlan('verify')
    setPendingVerification({ payment, plan })
    setError('')
    try {
      const result = await verifyPaymentRequest(payment)
      setPendingVerification(null)
      onPurchased(plan, result?.user)
    } catch (verifyError) {
      const timedOut = verifyError.code === 'ECONNABORTED' || /timeout/i.test(verifyError.message || '')
      setError(timedOut
        ? 'Payment verification is taking longer than usual. Your payment may already be captured; retry verification safely before starting another purchase.'
        : errorMessage(verifyError, 'Payment verification failed. Retry verification before starting another purchase.'))
    } finally {
      setCheckoutPlan('')
    }
  }

  const paidPlans = plans.filter((plan) => plan.price > 0)
  const balance = Number.isFinite(Number(user?.credits)) && user?.credits !== undefined
    ? Number(user.credits)
    : null

  return (
    <div className="credits-dialog">
      <div className="credits-summary">
        <span className="credits-icon"><FiZap /></span>
        <span>
          <small>Available credits</small>
          <strong>{balance === null ? 'Your balance' : balance.toLocaleString()}</strong>
        </span>
      </div>
      <p>Choose a top-up. Credits are added after Razorpay confirms the payment.</p>
      <p className="credit-usage">Chat and search use 1 credit per request. Coding, PDF, presentation, and image tasks use 5. Auto mode charges for the task it selects.</p>
      {loading && <div className="credits-state" role="status">Loading plans…</div>}
      {!loading && paidPlans.length > 0 && (
        <div className="credit-plans">
          {paidPlans.map((plan) => (
            <article className="credit-plan" key={plan.id}>
              <div className="credit-plan-heading">
                <div>
                  <strong>{plan.name}</strong>
                  <small>{plan.validityDays} days validity</small>
                </div>
                <span className="credit-price">
                  {new Intl.NumberFormat('en-IN', {
                    style: 'currency',
                    currency: plan.currency,
                    maximumFractionDigits: 0,
                  }).format(plan.price)}
                </span>
              </div>
              <div className="credit-amount"><FiZap /> {plan.credits.toLocaleString()} credits</div>
              <button
                className="primary credit-buy"
                disabled={Boolean(checkoutPlan) || Boolean(pendingVerification)}
                onClick={() => startCheckout(plan)}
              >
                {checkoutPlan === plan.id ? 'Opening checkout…' : 'Buy credits'}
              </button>
            </article>
          ))}
        </div>
      )}
      {!loading && !paidPlans.length && !error && (
        <div className="credits-state">No paid plans are available right now.</div>
      )}
      {error && <div className="credits-error" role="alert">{error}</div>}
      {pendingVerification && (
        <button
          className="primary credit-retry"
          disabled={Boolean(checkoutPlan)}
          onClick={() => verifyPayment(pendingVerification.payment, pendingVerification.plan)}
        >
          {checkoutPlan === 'verify' ? 'Verifying payment…' : 'Retry payment verification'}
        </button>
      )}
      <div className="credits-secure"><FiCheck /> Payment is verified securely before credits are applied.</div>
    </div>
  )
}
