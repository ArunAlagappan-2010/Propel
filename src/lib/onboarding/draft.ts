import { aboutYouSchema, goalSchema, howYouWorkSchema, interestsSchema } from "../validation/onboarding.ts";

/**
 * The onboarding answers of a student whose age isn't settled yet.
 *
 * Students answer the profile questions first and give their date of birth
 * afterwards, on their dashboard. Nothing about an under-18 may be stored
 * before a parent approves, so until then the answers live only in a cookie
 * in the student's own browser. They are saved once the account is active.
 */
export const DRAFT_COOKIE = "propel_profile_draft";

const completeSchema = aboutYouSchema
  .extend(interestsSchema.shape)
  .extend(howYouWorkSchema.shape)
  .extend(goalSchema.shape);

export type CompleteDraft = ReturnType<typeof completeSchema.parse>;
export type Draft = Partial<CompleteDraft>;

/** The owner's id goes in too, so a shared computer never mixes two students up. */
export function encodeDraft(userId: string, draft: Draft): string {
  return Buffer.from(JSON.stringify({ userId, draft })).toString("base64url");
}

export function decodeDraft(value: string | undefined, userId: string): Draft {
  if (!value) return {};
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    const usable = parsed?.userId === userId && parsed.draft && typeof parsed.draft === "object";
    return usable ? parsed.draft : {};
  } catch {
    return {};
  }
}

/** Every answer, checked again (a cookie can be edited), or null if any is missing. */
export function completeDraft(draft: Draft): CompleteDraft | null {
  const parsed = completeSchema.safeParse(draft);
  return parsed.success ? parsed.data : null;
}
