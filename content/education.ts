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
    degree: "Master's in Data Science & Machine Learning",
    period: "In progress",
    detail:
      "Focused on statistics, machine learning, and data-driven research.",
    coursework: [], // add courses as confirmed (see CONTENT_GAPS.md)
    current: true
  },
  {
    school: "Vellore Institute of Technology",
    location: "Chennai, India",
    degree: "B.Tech, Computer Science Engineering",
    period: "2018 - 2022",
    detail: "CGPA 8.78.",
    coursework: [
      "Artificial Intelligence",
      "Database Management Systems",
      "Computer Vision",
      "Linear Algebra"
    ]
  },
  {
    school: "DAV Chandrasekharpur",
    location: "Bhubaneswar, India",
    degree: "Grade 12, Science (Computer Science)",
    period: "2016 - 2018",
    detail: "Score 93.4%."
  }
];
