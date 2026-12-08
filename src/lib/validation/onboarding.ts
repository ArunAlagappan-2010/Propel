import { z } from "zod";

export const schoolLevelSchema = z.enum(["middle", "high", "college"]);
export const teamRoleSchema = z.enum([
  "lead_researcher",
  "writer",
  "builder",
  "presenter",
]);

export const aboutYouSchema = z.object({
  schoolLevel: schoolLevelSchema,
  schoolName: z.string().trim().max(120).optional().or(z.literal("")),
  timezone: z.string().min(1, "Pick a time zone"),
});
export type AboutYouInput = z.infer<typeof aboutYouSchema>;

export const interestsSchema = z.object({
  subjects: z.array(z.string()).min(1, "Pick at least one subject"),
  curiosity: z.string().trim().min(1, "Tell us one thing you're curious about").max(280),
});
export type InterestsInput = z.infer<typeof interestsSchema>;

export const howYouWorkSchema = z.object({
  hoursPerWeek: z.coerce.number().int().min(1).max(40),
  freeSlots: z.array(z.string()).min(1, "Pick at least one time you're usually free"),
  preferredRole: teamRoleSchema,
});
export type HowYouWorkInput = z.infer<typeof howYouWorkSchema>;

export const goalSchema = z.object({
  goal: z.string().min(1, "Pick what you want to leave with"),
});
export type GoalInput = z.infer<typeof goalSchema>;

export const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India — IST (UTC+5:30)" },
  { value: "Asia/Dhaka", label: "Bangladesh — BST (UTC+6)" },
  { value: "Asia/Karachi", label: "Pakistan — PKT (UTC+5)" },
  { value: "Asia/Dubai", label: "UAE — GST (UTC+4)" },
  { value: "Europe/London", label: "UK — GMT/BST" },
  { value: "America/New_York", label: "US Eastern" },
  { value: "America/Los_Angeles", label: "US Pacific" },
] as const;

export const SUBJECTS = [
  "Biology",
  "Chemistry",
  "Physics",
  "Environmental science",
  "Computer science",
  "Mathematics",
  "Economics",
  "Psychology",
  "History",
  "Writing",
];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const TIMES_OF_DAY = ["Morning", "Afternoon", "Evening"];

export const TEAM_ROLES = [
  { value: "lead_researcher", label: "Lead researcher — drives the question and plan" },
  { value: "writer", label: "Writer — shapes the write-up and sources" },
  { value: "builder", label: "Data / Builder — builds or analyses" },
  { value: "presenter", label: "Presenter — leads Showcase Day" },
] as const;

export const GOALS = [
  { value: "paper", label: "A research paper" },
  { value: "app", label: "An app or tool" },
  { value: "portfolio", label: "A strong portfolio piece" },
  { value: "exploring", label: "Just exploring — not sure yet" },
] as const;
