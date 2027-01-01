export const TANGO_CONTACT = {
  email: "mukherjeekallol42@gmail.com",
  emailHref: "mailto:mukherjeekallol42@gmail.com",
  whatsapp: "+91 93823 93181",
  whatsappHref: "https://wa.me/919382393181",
  resumeHref: "/Kallol_resume.pdf",
};

export const TANGO_INTRO_SLIDES = [
  {
    id: "intro-1",
    audio: "/audio/tango/intro-1.mp3",
    text: "Oh hi! I'm Tango — Kallol's pet dog. He's an ex-athlete, turned software engineer.",
  },
  {
    id: "intro-2",
    audio: "/audio/tango/intro-2.mp3",
    text: "Besides academics, he's also an under-17 pro footballer for Mohun Bagan Super Giant.",
  },
  {
    id: "intro-3",
    audio: "/audio/tango/intro-3.mp3",
    text: "Hiring? Pick a question beside me, and I'll answer it.",
  },
];

export const TANGO_PROMPTS = [
  {
    id: "resume",
    label: "Resume?",
    audio: "/audio/tango/resume.mp3",
    text: "Here's Kallol's resume. It's just one page, so it won't take long.",
    actions: [
      {
        label: "Open resume ↗",
        href: TANGO_CONTACT.resumeHref,
        external: true,
      },
    ],
  },
  {
    id: "best-project",
    label: "Best project?",
    audio: "/audio/tango/best-project.mp3",
    text: "PrepGate — a GATE exam preparation and performance-analytics platform, used by more than 2.8k users today.",
    actions: [
      {
        label: "See live ↗",
        href: "https://gate-analyzer-jade.vercel.app",
        external: true,
      },
    ],
  },
  {
    id: "available",
    label: "Available?",
    audio: "/audio/tango/available.mp3",
    text: "Yes, and he can join tomorrow! He's looking for a full-time role — remote or on-site.",
    actions: [
      {
        label: "Contact →",
        jumpToPromptId: "contact",
      },
    ],
  },
  {
    id: "contact",
    label: "Contact?",
    audio: "/audio/tango/contact.mp3",
    text: "Let's talk! Email him, or message him on WhatsApp.",
    actions: [
      {
        label: "Email ↗",
        href: TANGO_CONTACT.emailHref,
        external: false,
      },
      {
        label: "WhatsApp ↗",
        href: TANGO_CONTACT.whatsappHref,
        external: true,
      },
    ],
  },
];
