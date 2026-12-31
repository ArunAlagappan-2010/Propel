"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rememberBrowserAction } from "./actions";

type Mode = "loading" | "enroll" | "verify";

export function AdminMfaForm() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<Mode>("loading");
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [remember, setRemember] = useState(true);
  // React runs this effect twice in development. Two concurrent enroll()
  // calls race, and the loser shows "factor already exists" even though the
  // winner worked. Only ever start one enrollment per mount.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) {
        setError(listError.message);
        return;
      }

      const verified = factors.totp.find((f) => f.status === "verified");
      if (verified) {
        setFactorId(verified.id);
        setMode("verify");
        return;
      }

      // An unverified factor from an abandoned enrollment (page reload,
      // closed tab) blocks a fresh enroll() with "factor already exists" —
      // and listFactors() never returns the QR/secret again, so reusing it
      // isn't an option. Clear it out and start clean instead.
      const unverified = factors.all.filter(
        (f) => f.factor_type === "totp" && f.status === "unverified",
      );
      for (const f of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }

      // The issuer is the name the authenticator app shows for this entry.
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        issuer: "Propel",
        friendlyName: "Propel admin",
      });
      if (enrollError) {
        setError(enrollError.message);
        return;
      }
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setMode("enroll");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");

    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error) {
      setError(challenge.error.message);
      setPending(false);
      return;
    }

    const verify = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code,
    });
    if (verify.error) {
      setError(verify.error.message);
      setPending(false);
      return;
    }

    if (remember) await rememberBrowserAction();
    router.push("/admin");
    router.refresh();
  }

  if (mode === "loading") {
    return <p className="text-pencil text-sm">Loading…</p>;
  }

  return (
    <form onSubmit={handleVerify} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-bold text-ink">
          {mode === "enroll" ? "Set up two-factor login" : "Enter your code"}
        </h1>
        <p className="text-pencil text-sm">
          {mode === "enroll"
            ? "Scan this with an authenticator app (Google Authenticator, Authy, 1Password), then enter the 6-digit code it shows."
            : "Open your authenticator app and enter the current 6-digit code."}
        </p>
      </div>

      {mode === "enroll" && qrCode && (
        <div className="flex flex-col items-center gap-2">
          {/* Scanners need a white margin around the code to find it, so it
              sits on a white tile rather than straight on the dark page. */}
          <div className="rounded-panel bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrCode}
              alt="Scan with your authenticator app"
              className="size-52 [image-rendering:pixelated]"
            />
          </div>
          <p className="text-pencil text-xs">Can&apos;t scan? Enter this code manually:</p>
          <code className="rounded-control bg-smudge px-2 py-1 font-mono text-xs text-graphite">
            {secret}
          </code>
        </div>
      )}

      {error && (
        <p className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="code">6-digit code</Label>
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={code}
          // Apps show the code as "123 456"; keep the digits only.
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
        />
      </div>

      <label className="flex items-start gap-2.5 text-sm text-graphite">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="mt-1 accent-[var(--highlighter)]"
        />
        Don&apos;t ask again in this browser for 30 days. Untick on a shared computer.
      </label>

      <Button type="submit" disabled={pending}>
        {pending ? "Verifying…" : "Verify and continue"}
      </Button>
    </form>
  );
}
