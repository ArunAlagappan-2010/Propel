import { z } from "zod";

/** True only for calendar dates that exist — `Date.parse` alone accepts
 * "2009-02-31" in V8 and silently rolls it over to 3 March. */
function isRealDate(iso: string): boolean {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function todayIso(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** The signup form asks for day, month and year as separate fields (easier
 * than a calendar picker for a birth date); this joins them into YYYY-MM-DD.
 * Any missing part gives "" so validation reports it as incomplete. */
export function composeDateOfBirth(
  day: FormDataEntryValue | null,
  month: FormDataEntryValue | null,
  year: FormDataEntryValue | null,
): string {
  const parts = [day, month, year].map((p) => (typeof p === "string" ? p.trim() : ""));
  if (parts.some((p) => p === "")) return "";
  const [d, m, y] = parts;
  return `${y.padStart(4, "0")}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Shared across signup forms — keeps the minimum age question itself out of
 * validation (ARCHITECTURE.md §5: "Age is asked, not restricted"). */
export const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your full date of birth")
  .refine(isRealDate, "That date doesn't exist — check the day and month")
  .refine((v) => Number(v.slice(0, 4)) >= 1900, "Check the year")
  .refine((v) => v <= todayIso(), "Date of birth can't be in the future");

export const signupSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
  dateOfBirth: dateOfBirthSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const parentConsentRequestSchema = z.object({
  parentEmail: z.email("Enter a valid email"),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const mentorLevelSchema = z.enum([
  "high_school",
  "college",
  "graduate",
  "professional",
]);

export const mentorApplySchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
  level: mentorLevelSchema,
  subjects: z.array(z.string()).min(1, "Pick at least one subject"),
  bio: z.string().trim().min(20, "A few sentences helps admins place you well").max(1000),
});
export type MentorApplyInput = z.infer<typeof mentorApplySchema>;

/** ARCHITECTURE.md §5: age is computed, never asked as a yes/no. */
export function isUnder18(dateOfBirth: string): boolean {
  const dob = new Date(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age < 18;
}
