import { publicPage } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { SignupForm } from "./signup-form";
import { skipLoginIfSignedIn } from "@/lib/auth/skip-login";

export const metadata = publicPage({
  title: "Join Propel — free student research program",
  description: "Sign up for Propel, free. Get matched with a small team and a mentor, and do a real research project.",
  path: "/signup",
});

export default async function SignupPage() {
  await skipLoginIfSignedIn();
  return (
    <FormFrame>
      <SignupForm />
    </FormFrame>
  );
}
