'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  signInWithEmailAndPassword,
  signInWithCustomToken,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { authErrorMessage } from '@/lib/authErrorMessage';
import { firstAdminLanding } from '@/lib/pageTags';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Email one-time-code mode
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  const completeLogin = async (idToken: string) => {
    const postLogin = (token: string) =>
      fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      });
    let res = await postLogin(idToken);
    let data = await res.json();

    // A user may have opened an invite link (which saved the token) and then
    // landed on the normal login page. Claim the pending invite before retrying.
    let pendingInviteToken = '';
    try {
      pendingInviteToken = localStorage.getItem('pendingInviteToken') || '';
    } catch {}
    if (!res.ok && res.status === 403 && pendingInviteToken) {
      const claim = await fetch('/api/invite/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: pendingInviteToken, idToken }),
      });
      if (claim.ok) {
        try {
          localStorage.removeItem('pendingInviteToken');
        } catch {}
        const freshToken = (await auth.currentUser?.getIdToken(true)) || '';
        if (freshToken) {
          res = await postLogin(freshToken);
          data = await res.json();
        }
      }
    }

    if (!res.ok) {
      const message = data.message || 'Unauthorized';
      if (res.status === 403 && message.includes('Unauthorized')) {
        throw new Error(
          'This account is not active on the Story Desk yet. Please open your invite link and continue with Google to activate it, or ask an admin to update your role.'
        );
      }
      throw new Error(message);
    }
    window.location.href =
      data.role === 'reporter'
        ? '/pitches'
        : data.role === 'editor'
          ? '/news'
          : data.role === 'accounts'
            ? '/payouts'
            : data.role === 'admin'
              ? firstAdminLanding(Array.isArray(data.tags) ? data.tags.map(String) : undefined)
              : '/home';
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await userCredential.user.getIdToken();
      await completeLogin(idToken);
    } catch (err) {
      setError(authErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      await completeLogin(idToken);
    } catch (err) {
      setError(authErrorMessage(err, 'Google sign-in failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    setError(null);
    setOtpInfo(null);
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not send a sign-in code');
      }
      setOtpSent(true);
      setOtpCode('');
      setOtpInfo(
        data.message || 'If an account exists for that email, a sign-in code has been sent.'
      );
    } catch (err) {
      setError(authErrorMessage(err, 'Could not send a sign-in code'));
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setOtpVerifying(true);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.customToken) {
        throw new Error(data.message || 'Invalid or expired code');
      }

      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithCustomToken(auth, data.customToken);
      const idToken = await cred.user.getIdToken();
      await completeLogin(idToken);
    } catch (err) {
      setError(authErrorMessage(err, 'Invalid or expired code'));
    } finally {
      setOtpVerifying(false);
    }
  };

  const switchMode = (next: 'password' | 'otp') => {
    setMode(next);
    setError(null);
    setOtpInfo(null);
    setOtpSent(false);
    setOtpCode('');
  };

  const busy = loading || otpSending || otpVerifying;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 overflow-hidden"
      style={{
        backgroundImage: "url('/Dolmites.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="fixed inset-0 bg-black/20 pointer-events-none" />

      <div
        className="relative w-full max-w-md rounded-2xl border border-white/30 bg-white/10 p-8 shadow-2xl"
        style={{
          backdropFilter: 'blur(10px)',
        }}
      >
        <div className="flex flex-col items-center">
          {/* Logo */}
          <img
            src="/SALT-MEDIA-Logo.png"
            alt="Salt Media"
            className="mb-6 h-12 w-auto"
          />

          {/* Title */}
          <h1 className="mb-6 text-center text-2xl font-bold text-white">
            Login Form
          </h1>

          {/* Form */}
          <form
            onSubmit={mode === 'password' ? handleLogin : handleVerifyOtp}
            className="w-full space-y-4"
          >
            {/* Sign-in method tabs */}
            <div className="flex rounded-lg border border-white/20 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => switchMode('password')}
                disabled={busy}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition ${
                  mode === 'password'
                    ? 'bg-blue-600 text-white'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => switchMode('otp')}
                disabled={busy}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition ${
                  mode === 'otp'
                    ? 'bg-blue-600 text-white'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                Email code
              </button>
            </div>

            {/* Email Field */}
            <div>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-white placeholder-gray-300 outline-none transition focus:border-white/40 focus:bg-white/20"
              />
            </div>

            {/* Password mode */}
            {mode === 'password' && (
              <div>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-white placeholder-gray-300 outline-none transition focus:border-white/40 focus:bg-white/20"
                />
              </div>
            )}

            {/* OTP code field */}
            {mode === 'otp' && otpSent && (
              <div>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter the 6-digit code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                  required
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-center text-lg tracking-[0.4em] text-white placeholder-gray-300 outline-none transition focus:border-white/40 focus:bg-white/20"
                />
              </div>
            )}

            {mode === 'otp' && otpInfo && (
              <div className="rounded-lg border border-blue-400/40 bg-blue-400/10 p-3 text-sm text-blue-100">
                {otpInfo}
              </div>
            )}

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-white">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-white/30 bg-white/10 text-blue-600 accent-blue-600"
                />
                <span className="text-sm">Remember me</span>
              </label>
              {mode === 'password' && (
                <button
                  type="button"
                  onClick={() => switchMode('otp')}
                  className="text-sm text-white/80 hover:text-white transition"
                >
                  Forgot password?
                </button>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="rounded-lg border border-red-400/50 bg-red-400/10 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {/* Primary action */}
            {mode === 'password' ? (
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg border border-blue-400 bg-blue-600 px-4 py-2.5 font-medium text-white transition enabled:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {loading ? (
                  <>
                    <svg className="mr-2 h-4 w-4 animate-spin" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Logging in...
                  </>
                ) : (
                  'Login'
                )}
              </button>
            ) : !otpSent ? (
              <button
                type="button"
                onClick={handleRequestOtp}
                disabled={busy}
                className="w-full rounded-lg border border-blue-400 bg-blue-600 px-4 py-2.5 font-medium text-white transition enabled:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {otpSending ? 'Sending code...' : 'Email me a sign-in code'}
              </button>
            ) : (
              <>
                <button
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className="w-full rounded-lg border border-blue-400 bg-blue-600 px-4 py-2.5 font-medium text-white transition enabled:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {otpVerifying ? 'Verifying...' : 'Verify & sign in'}
                </button>
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={busy}
                  className="w-full text-sm text-white/80 hover:text-white transition disabled:opacity-50"
                >
                  {otpSending ? 'Resending...' : 'Resend code'}
                </button>
              </>
            )}

            {/* Google Sign In Button (only for password mode) */}
            {mode === 'password' && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full rounded-lg border border-blue-400/30 bg-blue-500 px-4 py-2.5 font-medium text-white transition enabled:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                <img
                  src="/google.svg"
                  alt="Google"
                  className="mr-2 h-5 w-5 invert"
                />
                Sign in with Google
              </button>
            )}
          </form>

          {/* Register Link */}
          <div className="mt-6 flex items-center justify-center space-x-1 text-sm text-white">
            <span>Don&apos;t have an account?</span>
            <Link href="/register" className="text-white underline hover:text-white/80 transition">
              Create account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
