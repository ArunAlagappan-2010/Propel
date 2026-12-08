/**
 * What log-in does once the password has been accepted. Normally it hands
 * off to wherever resolvePostLoginDestination() says. That function answers
 * "/login" only when it can't read the account's profile, and redirecting
 * there from the log-in form looks like the button did nothing. So that
 * answer becomes a message on the form instead.
 */
export const PROFILE_MISSING_MESSAGE =
  "Your email and password are correct, but your Propel profile couldn't be loaded. Try again in a minute. If it keeps happening, contact the Propel team.";

export function loginOutcome(destination: string): { redirectTo: string } | { error: string } {
  return destination === "/login" ? { error: PROFILE_MISSING_MESSAGE } : { redirectTo: destination };
}
