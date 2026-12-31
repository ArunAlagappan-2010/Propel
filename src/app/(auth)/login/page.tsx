import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "./login-form";
import { skipLoginIfSignedIn } from "@/lib/auth/skip-login";

export const metadata: Metadata = { title: "Log in — Propel", robots: NOT_IN_SEARCH };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await skipLoginIfSignedIn();
  const { confirmed, link, suspended } = await searchParams;
  const notice = confirmed
    ? "Your email is confirmed. Log in to continue."
    : link === "expired"
      ? "That link has expired or was already used. If you've confirmed your email, log in. If not, log in anyway and we'll offer you a new link."
      : suspended
        ? "This account is suspended. Contact Propel if you think that's a mistake."
        : undefined;
  return (
    <FormFrame>
      <LoginForm notice={notice} />
    </FormFrame>
  );
}
