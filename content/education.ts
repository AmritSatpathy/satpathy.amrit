import type { EducationEntry } from "./types";

/**
 * Education. Coursework is configurable per entry. No GPA, grades, or
 * graduation dates are invented — only values present in the existing
 * site/resume are included.
 */

export const education: EducationEntry[] = [
  {
    school: "National University of Singapore",
    location: "Singapore",
    degree: "M.Sc. in Data Science & Machine Learning",
    period: "Aug 2026 - Present",
    coursework: [
      "Principles of Machine Learning",
      "Introduction to Big Data for Industry",
      "Scalable Distributed Computing for Data Science"
    ],
    current: true
  },
  {
    school: "Vellore Institute of Technology",
    location: "Chennai, India",
    degree: "B.Tech, Computer Science Engineering",
    period: "Jul 2018 - Jul 2022",
    detail: "CGPA 8.78 / 10."
  }
];
