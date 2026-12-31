import "server-only";
import { redirect } from "next/navigation";
import { getViewer } from "./session";
import { resolvePostLoginDestination } from "./post-login";

/** On log-in and sign-up pages: anyone still logged in goes straight to their own home. */
export async function skipLoginIfSignedIn(): Promise<void> {
  if (!(await getViewer())) return;
  const home = await resolvePostLoginDestination();
  // Suspended accounts have no home; they stay and see why.
  if (!home.startsWith("/login")) redirect(home);
}
