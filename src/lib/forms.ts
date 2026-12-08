/**
 * Helpers for sending what a user typed back to their form.
 *
 * React 19 resets a form after every action, so without echoing the values
 * back (and rendering them as `defaultValue` / `defaultChecked`), any
 * validation or server error wipes everything the user entered.
 *
 * Never echo passwords.
 */

export type EchoedValues = {
  /** Single-value fields: text inputs, selects, textareas, radio groups. */
  values?: Record<string, string>;
  /** Checkbox groups — several values under one name. */
  listValues?: Record<string, string[]>;
};

export function textValue(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : "";
}

export function listValue(formData: FormData, name: string): string[] {
  return formData.getAll(name).map(textValue).filter(Boolean);
}
