import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signIn, signUp, signInWithGoogle } from '../hooks/useAuth.jsx'
import Logo from '../components/Logo.jsx'

export default function LoginPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleGoogle() {
    setError('')
    setGoogleLoading(true)
    try {
      await signInWithGoogle()
      // Browser will redirect to Google — no further action needed
    } catch (err) {
      setError(err.message)
      setGoogleLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      if (tab === 'login') {
        await signIn(email, password)
        navigate('/', { replace: true })
      } else {
        await signUp(email, password)
        setSuccess('Check your email to confirm your account.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '0 24px', background: 'var(--bg)',
      position: 'relative', overflow: 'hidden',
    }}>
      {/* Logo */}
      <div style={{ marginBottom: 44, textAlign: 'center', position: 'relative', zIndex: 1, animation: 'fadeUp .5s ease both' }}>
        <div style={{ marginBottom: 14 }}><Logo size={56} /></div>
        <div style={{ fontSize: 17, color: 'var(--text-3)' }}>
          Track every rep. Beat every session.
        </div>
      </div>

      <div style={{ width: '100%', maxWidth: 400 }}>
        <div className="segmented" role="tablist" aria-label="Log in or sign up" style={{ marginBottom: 24 }}>
          {['login', 'signup'].map(t => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setError(''); setSuccess('') }}>
              {t === 'login' ? 'Log In' : 'Sign Up'}
            </button>
          ))}
        </div>

        {/* Google button */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleLoading || loading}
          className="btn"
          style={{ width: '100%', background: '#fff', color: '#1f1f1f', marginBottom: 16 }}
        >
          {googleLoading ? (
            <div style={{ width: 18, height: 18, border: '2px solid var(--text)', borderTopColor: 'var(--text-3)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
          ) : (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
              <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
            </svg>
          )}
          {googleLoading ? 'Redirecting…' : 'Continue with Google'}
        </button>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border-d)' }} />
          <span style={{ fontSize: 15, color: 'var(--text-3)' }}>or</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border-d)' }} />
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Email */}
            <input
              type="email" autoComplete="email" aria-label="Email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="field"
            />

          {/* Password */}
            <input
              type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} aria-label="Password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="field"
            />

          {error && (
            <div style={{
              fontSize: 15, color: '#ff6b6b', padding: '10px 14px',
              background: 'rgba(255,68,68,.08)', borderRadius: 14,
              border: '1px solid rgba(255,68,68,.15)',
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              fontSize: 15, color: 'var(--green)', padding: '10px 14px',
              background: 'rgba(34,197,94,.08)', borderRadius: 14,
              border: '1px solid rgba(34,197,94,.2)',
            }}>{success}</div>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary" style={{ marginTop: 4 }}>
            {loading ? '…' : tab === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>
      </div>

      {/* Legal links */}
      <div style={{
        marginTop: 28, fontSize: 15, color: 'var(--text-3)',
        position: 'relative', zIndex: 1,
        display: 'flex', gap: 24, justifyContent: 'center',
      }}>
        <a href="/privacy.html" target="_blank" rel="noopener" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>Privacy</a>
        <a href="/terms.html" target="_blank" rel="noopener" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>Terms</a>
      </div>
    </div>
  )
}
