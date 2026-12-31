/**
 * A calendar day such as "2027-05-01" as "1 May 2027". Spelling the month out
 * means it can't be read as 5 January, and UTC keeps it on the same day
 * wherever the reader (or the server) is.
 */
export function formatDay(day: string): string {
  return new Date(day).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
