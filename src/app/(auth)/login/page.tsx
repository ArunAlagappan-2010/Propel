import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in — Propel" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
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
