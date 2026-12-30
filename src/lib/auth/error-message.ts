/** Supabase Auth errors, in words a student can act on. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Check them and try again.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you, or get a new one below.",
  user_already_exists: "There's already an account for that email. Log in instead, or reset your password.",
  email_exists: "There's already an account for that email. Log in instead, or reset your password.",
  over_email_send_rate_limit: "Too many emails were sent just now. Wait a few minutes and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  email_address_invalid: "That email address can't be used. Try another one.",
  email_address_not_authorized: "We couldn't send the confirmation email, so your account wasn't created. Try again later.",
  signup_disabled: "New accounts are closed right now.",
};

export function authErrorMessage(error: { code?: string; message: string }): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  // Supabase reports a failed send as a generic server error.
  if (/sending .*email/i.test(error.message)) {
    return MESSAGES.email_address_not_authorized;
  }
  return error.message;
}
