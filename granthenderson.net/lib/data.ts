/* ---------------------------------------------------------------------------
   Single source of truth for all site content.
   Anything marked TODO is a placeholder — replace before launch, never ship.
--------------------------------------------------------------------------- */

export const links = {
  email: "grantscotthenderson@gmail.com",
  linkedin: "https://www.linkedin.com/in/granthendo/",
  github: "https://github.com/GrantHen",
  fitTracker: "https://fit.granthenderson.net",
  millTracker: "https://milltracker.tech", // TODO: confirm live URL
  resume: "/Grant-Henderson-Resume.pdf", // drop your real PDF in /public with this name
};

export type ProjectStatus = "live" | "internal" | "research" | "prototype";

export const statusLabels: Record<ProjectStatus, string> = {
  live: "LIVE",
  internal: "INTERNAL TOOL",
  research: "RESEARCH",
  prototype: "PROTOTYPE",
};

export interface Project {
  slug: string;
  index: string; // build-log style index, e.g. "001"
  name: string;
  tagline: string;
  status: ProjectStatus;
  link?: string;
  stack: string[];
  problem: string;
  built: string;
  role: string;
  details: string[];
}

export const projects: Project[] = [
  {
    slug: "fittracker",
    index: "001",
    name: "FitTracker",
    tagline: "Mobile-first fitness & nutrition tracking PWA",
    status: "live",
    link: links.fitTracker,
    stack: ["TypeScript", "React", "PWA", "SQL"],
    problem:
      "Most fitness apps split nutrition, lifting, and goals across three subscriptions. I wanted one fast dashboard I'd actually open every day.",
    built:
      "A mobile-first web app for logging calories, protein, daily goals, and lifting sessions — with a clean relational schema designed for long-term history and future analytics.",
    role: "Solo: product, design, data model, frontend, deployment.",
    details: [
      "Mobile-first UI built for one-thumb logging at the gym or kitchen counter",
      "Daily calorie/protein targets with goal tracking over time",
      "Workout and lifting history backed by a normalized database schema",
      "Designed as a PWA so it installs and feels native on iPhone",
      "Charting and long-term trend analytics on the roadmap",
    ],
  },
  {
    slug: "milltracker",
    index: "002",
    name: "MillTracker.tech",
    tagline: "Operational tracking for mill & trading workflows",
    status: "prototype",
    link: links.millTracker,
    stack: ["Web app", "SQL", "Workflow design"],
    problem:
      "Mill and trading operations often live in scattered spreadsheets — hard to search, easy to break, invisible to the rest of the team.",
    built:
      "A web-based tool that centralizes operational data so workflows are visible, organized, and consistent instead of trapped in someone's inbox.",
    role: "Solo: scoped the workflow, designed the data model, built the app.",
    details: [
      "Replaces spreadsheet sprawl with structured, queryable records",
      "Gives the team shared visibility into operational state",
      "Built around real business processes, not hypothetical ones",
    ],
  },
  {
    slug: "rare-lab",
    index: "003",
    name: "Robot Learning Research — RARE Lab",
    tagline: "Manipulation datasets & task pipelines @ USF",
    status: "research",
    stack: ["Python", "PyTorch", "LeRobot", "Linux"],
    problem:
      "Teaching robots multi-step manipulation tasks — like medicine-packing — requires high-quality episode data, careful labeling, and tight task pipelines.",
    built:
      "As an undergraduate researcher, I build datasets from robot episodes, work on action classification and sequence modeling, and integrate voice/TTS feedback into robot task flows using the LeRobot / Hugging Face ecosystem.",
    role: "Undergraduate researcher: data pipelines, robot control scripts, labeling workflows, experimentation, and paper-related work.",
    details: [
      "Built manipulation datasets from recorded robot episodes",
      "Worked on action classification and sequence modeling over robot trajectories",
      "Wrote and maintained robot control scripts on Linux",
      "Integrated text-to-speech feedback into robot task flows",
      "Contributed to research planning, experiments, and paper preparation",
    ],
  },
  {
    slug: "tifp-logistics",
    index: "004",
    name: "Logistics Tracking App",
    tagline: "Route & carrier coordination for TIFP trucking",
    status: "internal",
    stack: ["Web app", "Workflow automation"],
    problem:
      "Coordinating multi-leg truck routes and carrier bookings by phone and email means slow follow-ups and limited visibility into what's moving where.",
    built:
      "An internal logistics app for the trucking department that supports 2+ legged routes, speeds up carrier booking, and gives the team a live view of route coordination.",
    role: "Built as an intern: requirements from dispatchers, design, implementation.",
    details: [
      "Supports multi-leg (2+) route planning in one place",
      "Streamlines carrier booking workflows",
      "Improves day-to-day operational visibility for the trucking team",
    ],
  },
  {
    slug: "tifp-tickets",
    index: "005",
    name: "Ticket System for Traders & Ops",
    tagline: "Cross-team task tracking on Power Automate + Planner",
    status: "internal",
    stack: ["Power Automate", "Microsoft Planner"],
    problem:
      "Requests between traders and operations were tracked informally — things slipped, and nobody owned follow-up.",
    built:
      "A ticket tracking system on Power Automate and Microsoft Planner that gives both teams shared visibility, consistent process, and faster follow-up on open items.",
    role: "Built as an intern: process mapping, automation design, rollout.",
    details: [
      "Every request becomes a visible, assignable ticket",
      "Automated routing and status updates between teams",
      "Brought consistency to a previously ad-hoc process",
    ],
  },
  {
    slug: "tifp-credit-parser",
    index: "006",
    name: "Credit Document Parsing Tool",
    tagline: "Automation for the TIFP credit department",
    status: "internal",
    stack: ["Python", "Automation", "Data parsing"],
    problem:
      "The credit department spent real hours manually extracting and organizing information from credit-related documents.",
    built:
      "A parsing tool that automatically processes credit documents and extracts the useful information — cutting manual work and tightening the internal workflow.",
    role: "Built as an intern: scoped with the credit team, built and iterated the parser.",
    details: [
      "Automated extraction from credit-related documents",
      "Structured output the team can actually work with",
      "Reduced repetitive manual processing",
    ],
  },
];

export interface TimelineEntry {
  period: string;
  title: string;
  org: string;
  summary: string;
  tags: string[];
}

// Most recent first. TODO: confirm exact dates against resume/LinkedIn.
export const timeline: TimelineEntry[] = [
  {
    period: "TODO: dates",
    title: "Undergraduate Researcher",
    org: "RARE Lab, University of South Florida",
    summary:
      "Robot manipulation research: building episode datasets, action classification, sequence modeling, and TTS-integrated task flows with LeRobot and PyTorch.",
    tags: ["Robotics", "PyTorch", "LeRobot", "Research"],
  },
  {
    period: "TODO: dates",
    title: "Intern — Internal Tools & Automation",
    org: "TIFP",
    summary:
      "Shipped internal software across four departments: logistics tracking for trucking, ticket system for traders & ops, credit document parsing, and workflow automation.",
    tags: ["Automation", "Power Automate", "Internal tools"],
  },
  {
    period: "TODO: dates",
    title: "B.S. Computer Science",
    org: "University of South Florida",
    summary:
      "Coursework spanning algorithms, data structures, and systems — including Dijkstra-based campus pathfinding and Huffman coding projects.",
    tags: ["CS", "Algorithms", "C++"],
  },
];

export interface SkillGroup {
  label: string;
  command: string; // mono flavor text
  skills: string[];
}

export const skillGroups: SkillGroup[] = [
  {
    label: "Languages",
    command: "$ which",
    skills: ["Python", "JavaScript / TypeScript", "C++", "SQL"],
  },
  {
    label: "Web",
    command: "$ npm ls",
    skills: ["React", "Next.js", "Node.js", "Tailwind CSS", "REST APIs"],
  },
  {
    label: "Data / AI",
    command: "$ python -m",
    skills: ["PyTorch", "Sequence modeling", "Data labeling", "Automation pipelines"],
  },
  {
    label: "Robotics",
    command: "$ ros... no — lerobot",
    skills: ["LeRobot / Hugging Face", "Robot control scripts", "Manipulation datasets"],
  },
  {
    label: "Tools",
    command: "$ apt list",
    skills: ["Git", "Linux", "PostgreSQL / SQLite", "Power Automate", "Microsoft Planner"],
  },
  {
    label: "Business Systems",
    command: "$ make ops",
    skills: ["Workflow automation", "Logistics tracking", "Internal dashboards"],
  },
];

export const targetRoles = [
  "Software Engineering Intern",
  "AI / ML Intern",
  "Robotics Software Intern",
  "Full-Stack Developer Intern",
  "Automation / Business Systems Intern",
];

export const heroRoles = [
  "full-stack web apps",
  "robot learning pipelines",
  "business automation",
  "data-driven tools",
];
