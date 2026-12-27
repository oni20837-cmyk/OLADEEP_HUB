import type { SupabaseClient } from '@supabase/supabase-js'

export type VerificationFailureState = 'expired' | 'already-verified' | 'invalid' | 'error'
export type VerificationResultState = 'success' | VerificationFailureState

export type EmailVerificationCallback = {
  isCallback: boolean
  error: string | null
  errorCode: string | null
  tokenHash: string | null
  tokenType: string | null
  hasAuthCode: boolean
  accessToken: string | null
}

export function parseEmailVerificationCallback(search: string, hash: string): EmailVerificationCallback {
  const query = new URLSearchParams(search)
  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const error = query.get('error_description') || query.get('error')
    || fragment.get('error_description') || fragment.get('error')
  const errorCode = query.get('error_code') || fragment.get('error_code')
  const tokenHash = query.get('token_hash')

  return {
    isCallback: query.get('flow') === 'email-verification' || Boolean(error || errorCode || tokenHash),
    error,
    errorCode,
    tokenHash,
    tokenType: query.get('type'),
    hasAuthCode: Boolean(query.get('code')),
    accessToken: fragment.get('access_token'),
  }
}

export function classifyVerificationFailure(message: string, code?: string | null): VerificationFailureState {
  const normalized = `${code || ''} ${message}`.toLowerCase().replace(/[_-]+/g, ' ')
  if (/\balready\b.*\b(verified|confirmed|used)\b/.test(normalized)) return 'already-verified'
  if (/\bexpired\b/.test(normalized)) return 'expired'
  if (/\binvalid\b|\bmalformed\b|\bnot found\b|\bmissing\b.*\btoken\b/.test(normalized)) return 'invalid'
  return 'error'
}

type VerificationAuthClient = Pick<SupabaseClient['auth'], 'verifyOtp' | 'getSession' | 'signOut'>

export async function completeEmailVerification(
  auth: VerificationAuthClient,
  callback: EmailVerificationCallback,
): Promise<VerificationResultState> {
  if (callback.error || callback.errorCode) {
    return classifyVerificationFailure(callback.error || callback.errorCode || '', callback.errorCode)
  }

  if (callback.tokenHash) {
    const tokenType = callback.tokenType === 'signup' || callback.tokenType === 'email'
      ? callback.tokenType
      : null
    if (!tokenType) return 'invalid'

    const { data, error } = await auth.verifyOtp({ token_hash: callback.tokenHash, type: tokenType })
    if (error) return classifyVerificationFailure(error.message, error.code)
    if (!data.user?.email_confirmed_at && !data.session?.user.email_confirmed_at) return 'error'
    if (data.session) {
      const { error: signOutError } = await auth.signOut()
      if (signOutError) return 'error'
    }
    return 'success'
  }

  if (!callback.hasAuthCode && !callback.accessToken) return 'invalid'
  const { data, error } = await auth.getSession()
  if (error) return classifyVerificationFailure(error.message, error.code)
  const session = data.session
  if (callback.accessToken && session?.access_token !== callback.accessToken) return 'invalid'
  if (!session?.user.email_confirmed_at) return 'error'

  const { error: signOutError } = await auth.signOut()
  if (signOutError) return 'error'
  return 'success'
}
