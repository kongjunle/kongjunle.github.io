// ─────────────────────────────────────────────────────────────
//  All the words on the site live here. Edit freely.
//  Sourced from Tyler's CV (2026) and LinkedIn profile.
// ─────────────────────────────────────────────────────────────

export const content = {
  name: { first: "Kong", last: "Jun Le" },
  greeting: "Hi there, I'm Tyler —",
  initials: "JL",
  role: "Finance × AI × Markets",
  tagline:
    "Finance graduate bridging finance and AI to drive better decisions. I build tools that take the manual work out of reporting, and I trade the markets risk-first.",
  location: "Kuala Lumpur, Malaysia",
  status: "Open to finance, FinTech & AI roles",
  email: "kongjunle@gmail.com",

  // Shown during the hologram "scan" (About section)
  scan: {
    bio:
      "First Class Honours finance graduate connecting AI with real-world financial decisions. I speak English, Mandarin, Malay & Cantonese.",
    skills: [
      "AI workflow automation",
      "Claude · Copilot · EvoBuilder",
      "Financial analysis & valuation",
      "Trading & risk analysis",
      "Excel · Power Query · R · EViews",
    ],
  },

  // Three chapters in the Interests section (3D props change per chapter)
  interests: [
    {
      key: "ai",
      kicker: "01 · AI × Process",
      title: "Using AI to fix how work gets done",
      body:
        "During my internship, I saw stakeholders waiting on manually consolidated reports — so I built an AI-enabled CFO KPI dashboard with Claude & Copilot that does the aggregation, visuals and reporting automatically.",
      points: [
        "Turn stakeholder needs into working tools",
        "Automate data aggregation & reporting",
        "Spot efficiency gaps, then close them",
      ],
      stat: { value: "~8 hrs", label: "of manual consolidation saved every week" },
    },
    {
      key: "trading",
      kicker: "02 · Markets",
      title: "Trading, risk & the markets",
      body:
        "I've been into the markets since 2021: stocks, options, FX and crypto. I combine technical and fundamental analysis with a risk-first mindset, and review every trade to see what actually worked.",
      points: [
        "Led my team to #1 in a simulated options challenge",
        "Bursa Inter-Varsity Stock Challenge 2024: Top 15, team leader",
        "Co-built MarketLens, an AI investing education platform",
      ],
      stat: { value: "+45.5%", label: "$500k → $727,610 in a 2-month simulated options challenge (group)" },
    },
    {
      key: "people",
      kicker: "03 · People",
      title: "Connecting with people",
      body:
        "From phone interviews at Ipsos to cold-calling C-suite executives across Asia, I've learned that good work starts with a good conversation — in whichever language it needs.",
      points: [
        "~60 C-level outreaches a day at Triumph Eminent Hub",
        "UNICEF Malaysia donor-behaviour study at Ipsos",
        "Cross-functional work with UK-based teams",
      ],
      stat: { value: "4", label: "languages: English, Mandarin, Malay, Cantonese" },
    },
  ],

  // Journey section: two columns, newest first
  experience: [
    {
      when: "Jan – Apr 2026",
      title: "Finance Intern",
      place: "Global shared services",
      body: "Procure-to-Pay operations, plus an AI KPI dashboard that saved ~8 hours a week.",
    },
    {
      when: "Jan – May 2025",
      title: "Delegate Acquisition",
      place: "Triumph Eminent Hub",
      body: "Full sales cycle with C-suite executives across Asia — ~15 confirmed delegates per project.",
    },
    {
      when: "2021 – 2023",
      title: "Market Researcher",
      place: "Ipsos Malaysia",
      body: "Ran interviews and online moderation; worked on a donor-behaviour study for UNICEF Malaysia.",
    },
  ],

  education: [
    {
      when: "2024 – 2026",
      title: "BSc (Hons) Finance",
      place: "Sunway University × Lancaster University, UK",
      grade: "First Class Honours · CGPA 3.57 / 4.00",
      body: "Jeffrey Cheah Entrance Scholarship, Dean's List Award.",
    },
    {
      when: "2021 – 2023",
      title: "Diploma in Finance & Investment",
      place: "TAR UMT",
      grade: "Distinction · CGPA 3.95 / 4.00",
      body: "Book Prize Award.",
    },
    {
      when: "2024",
      title: "Bursa Inter-Varsity Stock Challenge",
      place: "Competition",
      grade: "Top 15 finalist",
      body: "Team leader, coordinating equity research and investment strategy.",
    },
  ],

  projects: [
    {
      title: "CFO KPI Automation Dashboard",
      desc: "AI-enabled finance reporting with Claude & Copilot — ~8 hrs/week saved",
      tag: "AI · Automation",
      theme: "teal",
      details: {
        context: "Internship project · Jan – Apr 2026",
        challenge: "Stakeholders relied on KPI reports that had to be consolidated by hand.",
        role: [
          "Worked with finance and operations stakeholders to turn their reporting needs into a dashboard",
          "Built it with Claude and Microsoft Copilot",
          "Automated data aggregation, visualisation and reporting of key metrics",
        ],
        result: "About 8 hours of manual consolidation saved every week, with clearer and more consistent tracking.",
        images: [
          { src: "assets/work/kpi-dashboard.svg", caption: "Illustrative recreation with made-up data. The real dashboard is confidential." },
        ],
      },
    },
    {
      title: "Options Trading Strategy",
      desc: "Led my team to #1 in cohort (group coursework) — simulated $500k grown to $727,610 (+45.5%) in 2 months",
      tag: "Derivatives · Risk",
      theme: "green",
      details: {
        context: "Derivatives & Risk Management · group coursework",
        challenge: "Trade a simulated $500,000 options portfolio over two months.",
        role: [
          "Team leader",
          "Chose a strategy to fit the short window: high volatility, a high win rate and an acceptable reward-to-risk ratio",
          "Backtested strategies across stocks and timeframes to find the highest win rate",
          "Structured the trade execution table: entry and exit dates, asset types, profit and loss, returns",
        ],
        approach: [
          "Stocks: large caps by market value (MSFT, NVDA, AAPL, AMZN, GOOGL)",
          "Entry signal: RSI above 70 (overbought), with price stretched far above the 12 and 24-period EMAs",
          "Entry filter: only trade with a risk-to-reward of at least 1:1.5",
          "Take profit: RSI combined with the 24-period EMA",
          "Timeframes: 12-hour and daily charts only",
          "Risk limit: the most we could lose on any trade was 10% of capital",
        ],
        result: "Our group ranked #1 in the cohort: $727,610, a simulated gain of $227,610 (+45.5%).",
      },
    },
    {
      title: "MarketLens",
      desc: "AI investing education platform for beginners (group coursework)",
      tag: "FinTech · AI",
      theme: "plum",
      details: {
        context: "Financial Technology · group coursework",
        challenge: "Help young and beginner investors learn, and make sense of the market.",
        role: ["Presented the live feature demonstration", "Covered the regulation side"],
        result: "A platform our team built, with personalised trading-behaviour insights and recommendations, an AI chatbot, market news filtering, risk profiling and buy / hold / sell signals. Pitched to a panel of examiners with a freemium model and go-to-market strategy.",
        images: [
          { src: "assets/work/marketlens.jpg", caption: "MarketLens: price, dividend yield and valuation view. Educational use only." },
          { src: "assets/work/fintech-team.jpg", caption: "Our team at the FinTech Innovation Challenge." },
        ],
      },
    },
    {
      title: "BISC 2024 Equity Research",
      desc: "Top 15 finalist — led the team and its technical analysis",
      tag: "Equities · Team lead",
      theme: "orange",
      details: {
        context: "Bursa Inter-Varsity Stock Challenge 2024",
        challenge: "Compete against university teams by researching and picking Malaysian stocks.",
        role: [
          "Team leader: led most discussions and decisions",
          "Specialised in technical analysis",
        ],
        approach: ["Combined fundamental and technical analysis to shortlist stocks worth investing in"],
        result: "Top 15 finalist.",
      },
    },
  ],

  socials: [
    { label: "Email", href: "mailto:kongjunle@gmail.com", icon: "mail" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/kongjunle", icon: "linkedin" },
  ],
};
