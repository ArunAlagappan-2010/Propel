/** The five stops every Propel project moves through (DESIGN.md §5). */
export const STAGES = [
  {
    name: "Question",
    blurb: "Your team picks one real question worth answering — small enough to finish in ten weeks.",
  },
  {
    name: "Sources",
    blurb: "You find what's already known: papers, data and experts, each one cited properly.",
  },
  {
    name: "Method",
    blurb: "You plan how to answer it — an experiment, a survey, a build — and your mentor checks it.",
  },
  {
    name: "Results",
    blurb: "You run it, collect what happens and work out what it really means.",
  },
  {
    name: "Showcase",
    blurb: "You present on Showcase Day and publish a project page you can point to for years.",
  },
] as const;
