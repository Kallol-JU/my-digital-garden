<div align="center">

<img src="./client/public/readme-banner.png" alt="Kallol's Garden Banner" width="100%" />

<br />

### Build in public. Write with clarity.

A minimalist, full-stack digital garden and portfolio built to document ongoing projects, essays, timeline milestones, and life goals—plus an interactive 3D mechanical pup named Tango.

![React](https://img.shields.io/badge/React-18-1c1917?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-6-1c1917?style=flat-square&logo=vite&logoColor=646CFF)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-1c1917?style=flat-square&logo=tailwindcss&logoColor=38B2AC)
![Node.js](https://img.shields.io/badge/Node.js-20+-1c1917?style=flat-square&logo=node.js&logoColor=339933)
![Express](https://img.shields.io/badge/Express-4-1c1917?style=flat-square&logo=express&logoColor=ffffff)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-1c1917?style=flat-square&logo=mongodb&logoColor=47A248)
![Three.js](https://img.shields.io/badge/Three.js-3D-1c1917?style=flat-square&logo=threedotjs&logoColor=ffffff)

[Features](#what-you-can-do) · [Getting Started](#getting-started) · [Environment Variables](#environment-variables) · [Project Structure](#project-structure) · [Deployment](#deployment)

</div>

---

## About Kallol's Garden

**Kallol's Garden** is a personal digital garden and full-stack portfolio built around a calm, editorial reading experience. Instead of a static resume page, it serves as a living space for project build logs, long-form Markdown essays, chronological milestones, and personal goals.

The goal is simple: make it easy to build, write, and share progress in one cohesive place.

> Live site: [kall0l.me](https://kall0l.me) · Built with the MERN stack, Three.js, and real-time voice/AI integrations.

## What you can do

| Feature                    | What it includes                                                                                                                        | Availability |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :----------- |
| **Projects**               | Build logs and notes from ongoing and finished projects, filterable dynamically by tech stack                                           | Available    |
| **Writings**               | Long-form essays and notes rendered from Markdown with editorial typography, likes, and related posts                                   | Available    |
| **Audio Narration**        | Adaptive desktop/mobile voice player that narrates essays aloud with natural pauses and witty image callouts                            | Available    |
| **Timeline**               | Running chronological log of milestones, hackathons, and proofs of progress                                                             | Available    |
| **List 100**               | Static, curated bucket list of 100 goals created during university, tracking lifetime completion                                        | Available    |
| **Tango (3D Pup)**         | Interactive Three.js companion modeled after my late dog—drag, pet, toss treats, or hold his ear to talk in a pitch-shifted puppy voice | Available    |
| **Tango Voice Memory**     | Cloud-synced archive of visitor voice clips recorded via Cloudinary for Tango's ongoing offline hardware build                          | Admin only   |
| **Command Center**         | Custom Admin CMS dashboard to publish Markdown content, append timeline events, and toggle List 100 goals directly from the live site   | Admin only   |
| **AI Portfolio Assistant** | Gemini-powered chat widget scoped strictly to answering questions about projects, skills, and background                                | Available    |

## Getting Started

### Prerequisites

- **Node.js** v18+ (v20 recommended)
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Cloudinary** account (for Tango's voice memory storage)

### 1. Clone the repository

```bash
git clone [https://github.com/Kallol-JU/my-digital-garden.git](https://github.com/Kallol-JU/my-digital-garden.git)
cd portfolio
```
