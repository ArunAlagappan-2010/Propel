/**
 * The About page's three cards, top to bottom. To fill one in, set the name
 * and bio; to add a photo, put it in public/team/ and set `photo` to
 * "/team/<file>".
 */
export type Person = { name: string; age?: number; bio: string; photo?: string };

export const PEOPLE: (Person | null)[] = [
  null,
  {
    name: "Arun Alagappan",
    age: 15,
    bio: "Between coding, robotics, and CAD, I've always been drawn to figuring out how things work and then building something better. Basketball keeps me sharp off the screen too. At Propel, I look after our online platform, keeping it fast, modern, and reliable.",
  },
  null,
];
