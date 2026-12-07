/*
 * ============================================================================
 *  THE LANDLORD PORTFOLIO HEALTH CHECK - CONFIGURATION
 *  Fortify Stock Ltd
 * ============================================================================
 *  Everything you are likely to want to change lives in this one file:
 *    - brand         : name, colours, contact details, links
 *    - copy          : landing page, form and disclaimer text
 *    - profile       : unscored "about you" questions
 *    - categories    : the five scored categories and their advice by band
 *    - questions     : the 20 scored questions (5 options each, scored 4 -> 0)
 *    - bands         : overall score thresholds and interpretation
 *    - contextNotes  : personalised notes shown for certain profiles
 *    - services      : Fortify services and the rules that trigger them
 *    - submission    : backend endpoint and messages
 *
 *  This file is used by BOTH the browser and the Netlify function, so the
 *  server can recalculate scores itself rather than trusting the browser.
 *
 *  TEXT TOKENS you can use in any question or advice text:
 *    {your_property}   -> "your property" | "your properties"
 *    {portfolio}       -> "your property" | "your portfolio"
 *    {each_property}   -> "your property" | "each property"
 *
 *  RULES (used by variants, contextNotes and services) are plain objects:
 *    { profile: { management: ["self", "mixed"] } }   profile answer is one of
 *    { category: "compliance", below: 60 }            category score < 60
 *    { anyInCategory: "compliance", atMost: 1 }       any answer in category scores <= 1
 *    { question: "f4", atMost: 1 }                    that answer scores <= 1
 *    { all: [rule, rule] }   { any: [rule, rule] }   combine rules
 * ============================================================================
 */
(function (root) {
  var CONFIG = {
    version: "1.0.0",

    brand: {
      company: "Fortify Stock Ltd",
      product: "The Landlord Portfolio Health Check",
      website: "https://www.fortifystock.com",
      email: "info@fortifystock.com",
      phone: "07561 805902",
      privacyPolicyUrl: "privacy-policy.html", // TODO: replace with your live privacy policy URL
      bookingUrl: "https://www.fortifystock.com", // TODO: replace with your booking / contact page
      colors: {
        primary: "#1d4f5e",      // main brand colour (light theme)
        primaryOnDark: "#86bccb",// same colour, adjusted for dark theme
        accent: "#a4472b",       // used sparingly for priority flags
        accentOnDark: "#f0997c",
        good: "#2f6b50",
        goodOnDark: "#86c9a6"
      },
      showPrices: false // set true to show "from" prices on service cards
    },

    copy: {
      headline: "Is your property portfolio working for you, or are you working for it?",
      intro:
        "A five-minute assessment for residential landlords in England. Answer 26 short questions and get an instant health score across compliance, time, finances, systems and long-term planning.",
      landingPoints: [
        "Instant score out of 100, broken down across five areas",
        "Your priority areas and practical next steps",
        "Suitable whether you let one property or fifty"
      ],
      startButton: "Start the health check",
      timeNote: "About 5 minutes · No sign-up needed to see your score",
      reportOfferTitle: "Get your detailed personalised report",
      reportOfferText:
        "See what is behind each score: your priority areas, specific actions based on your answers, and where outside help would genuinely make a difference.",
      reportConsentText:
        "We will use your name and email address to provide your report and to respond to you about your assessment.",
      marketingConsentLabel:
        "Yes, I would like to receive occasional landlord updates and information about Fortify Stock services by email. I can unsubscribe at any time.",
      disclaimer:
        "This health check is an indicative self-assessment based only on your own answers. It does not verify legal compliance, is not a compliance audit, and is not legal, tax or financial advice. Requirements depend on your property, tenancy and location; check current guidance on GOV.UK and take professional advice where needed.",
      noServicesNeeded:
        "Based on your answers, you do not appear to need outside support right now. Keep reviewing the actions above, and repeat this health check every six to twelve months or whenever your circumstances change."
    },

    // Five-point scale: every scored question has exactly five options,
    // listed best first, scored 4, 3, 2, 1, 0.
    scale: { points: 5, maxPerQuestion: 4 },

    // ---------------------------------------------------------------- PROFILE
    profile: [
      {
        id: "size",
        text: "How many rental properties do you own?",
        options: [
          { value: "1", label: "One" },
          { value: "2-4", label: "2 to 4" },
          { value: "5-10", label: "5 to 10" },
          { value: "11-24", label: "11 to 24" },
          { value: "25+", label: "25 or more" }
        ]
      },
      {
        id: "experience",
        text: "How long have you been a landlord?",
        options: [
          { value: "lt2", label: "Less than 2 years" },
          { value: "2-5", label: "2 to 5 years" },
          { value: "6-10", label: "6 to 10 years" },
          { value: "10+", label: "More than 10 years" }
        ]
      },
      {
        id: "management",
        text: "How are your properties managed at the moment?",
        options: [
          { value: "self", label: "I manage everything myself" },
          { value: "let_only", label: "An agent finds tenants; I manage day to day" },
          { value: "full_agent", label: "A letting agent fully manages them" },
          { value: "mixed", label: "A mix of the above" }
        ]
      },
      {
        id: "occupation",
        text: "Which best describes your situation?",
        options: [
          { value: "employed", label: "Employed, with lettings alongside my job" },
          { value: "business", label: "Self-employed or running another business" },
          { value: "fulltime", label: "Property is my main occupation" },
          { value: "retired", label: "Retired or approaching retirement" },
          { value: "other", label: "Other" }
        ]
      },
      {
        id: "ownership",
        text: "How do you own your rental property?",
        textMany: "How do you own your rental properties?",
        options: [
          { value: "personal", label: "In my own name (alone or jointly)" },
          { value: "company", label: "Through a limited company" },
          { value: "both", label: "Both" },
          { value: "unsure", label: "Not sure" }
        ]
      },
      {
        id: "intention",
        text: "What are your plans for the next five years?",
        options: [
          { value: "grow", label: "Grow - add more properties" },
          { value: "maintain", label: "Hold steady and optimise" },
          { value: "reduce", label: "Reduce or consolidate" },
          { value: "exit", label: "Sell up or step back entirely" },
          { value: "unsure", label: "Not sure yet" }
        ]
      }
    ],

    // ------------------------------------------------------------- CATEGORIES
    // Each category contributes equally (20%) to the overall score.
    // Advice is chosen by the category's own band: strong (75+), fair (50-74), priority (<50).
    categoryBands: [
      { id: "strong", min: 75, label: "Strong" },
      { id: "fair", min: 50, label: "Room to improve" },
      { id: "priority", min: 0, label: "Priority" }
    ],

    categories: [
      {
        id: "compliance",
        label: "Compliance and risk",
        short: "Compliance",
        about: "Certificates, tenancy set-up, legal changes and licensing.",
        advice: {
          strong: "Your compliance processes look well organised. Keep a dated record of every check, and review your tenancy documents whenever the law changes.",
          fair: "The basics appear to be in place, but there are gaps that could leave you exposed. Bring every certificate, renewal date and tenancy document into one checklist so nothing relies on memory.",
          priority: "Compliance is your most urgent area. Lapsed certificates, unprotected deposits or missing tenancy paperwork can lead to fines, rent repayment orders and difficulty regaining possession. Start with a full review of what is held for {each_property}."
        }
      },
      {
        id: "time",
        label: "Time and freedom",
        short: "Time",
        about: "How much of your time and headspace {your_property} takes.",
        advice: {
          strong: "{portfolio} is not taking over your life. Protect that by keeping processes written down, so others could step in if needed.",
          fair: "Property admin is taking more time than it should. Batch routine tasks, set up reminders and decide which admin could be handed to someone else.",
          priority: "{portfolio} is costing you significant time and peace of mind. Identify the tasks that only you can do (decisions, relationships) and look at delegating the rest."
        }
      },
      {
        id: "financial",
        label: "Financial efficiency",
        short: "Finances",
        about: "Record-keeping, performance reviews, tax readiness and cost control.",
        advice: {
          strong: "Your financial management looks disciplined. An annual review of yields, finance and rents against the market will keep it that way.",
          fair: "Your finances are tracked, but not closely enough to spot underperformance early. Move to monthly record-keeping and review {each_property} at least once a year.",
          priority: "You may be losing money without seeing it. Set up proper records, check whether Making Tax Digital applies to you, and review each property's real return after all costs."
        }
      },
      {
        id: "systems",
        label: "Systems and organisation",
        short: "Systems",
        about: "Documents, maintenance tracking, inspections and record retrieval.",
        advice: {
          strong: "Your records and processes are well organised and would stand up to scrutiny. Make sure they are backed up and that someone else knows how to access them.",
          fair: "Some systems exist, but records are inconsistent. One organised, backed-up digital file per property, and a simple log for repairs, would make a big difference.",
          priority: "Records are hard to find or incomplete, which makes it difficult to prove what was done and when. Under the current rules, good evidence matters more than ever."
        }
      },
      {
        id: "sustainability",
        label: "Long-term sustainability",
        short: "Long term",
        about: "Strategy, energy efficiency, succession and future plans.",
        advice: {
          strong: "You have a clear direction for {portfolio}. Revisit the plan once a year, and whenever regulations or your personal circumstances change.",
          fair: "You have a sense of direction, but it is not yet a plan. Writing down goals, energy-efficiency upgrades and succession arrangements will help you make decisions with confidence.",
          priority: "There is no clear long-term plan for {portfolio}. That leaves you reacting to events, such as rising energy standards, tax changes or personal circumstances, rather than choosing your path."
        }
      }
    ],

    // -------------------------------------------------------------- QUESTIONS
    // type: "objective" (existing process) or "subjective" (confidence, workload, satisfaction)
    // action: shown in the detailed report when the answer scores 0 or 1.
    // variants: alternative wording/options for certain profiles (first match wins).
    questions: [
      // ---- Compliance and risk
      {
        id: "c1", category: "compliance", type: "objective",
        text: "How do you keep track of safety certificates and their renewal dates: gas safety, electrical (EICR) and EPC?",
        options: [
          { label: "A central record with automatic reminders and copies of every certificate", score: 4 },
          { label: "A calendar or spreadsheet with reminders; most documents filed", score: 3 },
          { label: "I check periodically, but there is no formal reminder system", score: 2 },
          { label: "I rely on remembering, or on contractors contacting me", score: 1 },
          { label: "I am not sure what is due or when", score: 0 }
        ],
        variants: [
          {
            id: "agent",
            when: { profile: { management: ["full_agent"] } },
            text: "How do you check that your letting agent keeps safety certificates (gas, EICR, EPC) up to date?",
            options: [
              { label: "I receive copies and a renewals schedule, and I check them", score: 4 },
              { label: "I receive copies when certificates are renewed and file them", score: 3 },
              { label: "I ask for them occasionally", score: 2 },
              { label: "I assume the agent handles it", score: 1 },
              { label: "I do not know which certificates are currently held", score: 0 }
            ]
          }
        ],
        action: "Build a renewals register for {each_property}: certificate, issue date, expiry date and where the copy is stored, with reminders at least 60 days before expiry."
      },
      {
        id: "c2", category: "compliance", type: "objective",
        text: "When a tenancy starts, how consistently are the required steps completed and evidenced? For example: deposit protection and prescribed information, Right to Rent checks, and giving tenants the required documents and information.",
        options: [
          { label: "Every time, using a checklist, with evidence kept on file", score: 4 },
          { label: "Usually, and most of the evidence is kept", score: 3 },
          { label: "Mostly, but the evidence is patchy", score: 2 },
          { label: "Inconsistently, or I am unsure which steps apply", score: 1 },
          { label: "I do not have a process for this", score: 0 }
        ],
        variants: [
          {
            id: "agent",
            when: { profile: { management: ["full_agent"] } },
            text: "How confident are you that your agent completes and evidences every required step when a tenancy starts? For example: deposit protection, Right to Rent checks and the required tenant documents.",
            options: [
              { label: "Very confident: I have seen the evidence for each tenancy", score: 4 },
              { label: "Fairly confident: I have seen some of it", score: 3 },
              { label: "I trust them, but have never checked", score: 2 },
              { label: "Not confident", score: 1 },
              { label: "I do not know what should be done", score: 0 }
            ]
          }
        ],
        action: "Use a written tenancy start checklist and keep dated evidence of each step: deposit protection certificate, prescribed information, Right to Rent checks and proof that required documents were served."
      },
      {
        id: "c3", category: "compliance", type: "subjective",
        text: "How confident are you that your tenancies and processes reflect the Renters' Rights Act changes that took effect from 1 May 2026, such as periodic tenancies, the end of section 21, new possession grounds and rent increase rules?",
        options: [
          { label: "Very confident: I have reviewed and updated everything", score: 4 },
          { label: "Fairly confident: most things are updated", score: 3 },
          { label: "Somewhat: I know the headlines but have not reviewed my tenancies", score: 2 },
          { label: "Not very confident", score: 1 },
          { label: "Not at all, or I was not aware of the changes", score: 0 }
        ],
        action: "Review every tenancy against the Renters' Rights Act: tenancy terms, the information tenants must be given, how rent increases are handled and which possession grounds would apply. Watch for the PRS Database and Landlord Ombudsman, which are being introduced in a later phase."
      },
      {
        id: "c4", category: "compliance", type: "objective",
        text: "How do you keep up with new legal requirements and local licensing (selective, additional or HMO licensing) in the areas where you let?",
        options: [
          { label: "A reliable professional update service, and I have checked licensing for {each_property}", score: 4 },
          { label: "I follow trusted updates (for example a landlord association) and have checked licensing", score: 3 },
          { label: "I pick things up from the news and online forums", score: 2 },
          { label: "Only when something comes up", score: 1 },
          { label: "I do not actively keep up", score: 0 }
        ],
        action: "Check your local council's licensing schemes for {each_property}, and subscribe to one reliable source of regulatory updates."
      },

      // ---- Time and freedom
      {
        id: "t1", category: "time", type: "objective",
        text: "On average, how much time does {each_property} take you each month for admin? This includes rent, tenant contact, repairs coordination and paperwork.",
        options: [
          { label: "Under 1 hour", score: 4 },
          { label: "1 to 3 hours", score: 3 },
          { label: "3 to 6 hours", score: 2 },
          { label: "6 to 10 hours", score: 1 },
          { label: "More than 10 hours", score: 0 }
        ],
        variants: [
          {
            id: "agent",
            when: { profile: { management: ["full_agent"] } },
            text: "Even with an agent, how much time do you spend each month per property chasing updates, approving work or resolving issues?",
            options: [
              { label: "Under 30 minutes", score: 4 },
              { label: "30 minutes to 1 hour", score: 3 },
              { label: "1 to 3 hours", score: 2 },
              { label: "3 to 6 hours", score: 1 },
              { label: "More than 6 hours", score: 0 }
            ]
          }
        ],
        action: "Track your property time for one month, then list which tasks need you personally and which could be systemised or delegated."
      },
      {
        id: "t2", category: "time", type: "subjective",
        text: "How often does property admin intrude on your evenings, weekends, holidays or main work?",
        options: [
          { label: "Rarely or never", score: 4 },
          { label: "Occasionally", score: 3 },
          { label: "Sometimes", score: 2 },
          { label: "Often", score: 1 },
          { label: "Constantly", score: 0 }
        ],
        action: "Set fixed admin times each week and give tenants a clear route for urgent issues, so non-urgent matters wait for those times."
      },
      {
        id: "t3", category: "time", type: "objective",
        text: "If you were unavailable for a month (illness, travel or family), what would happen to {your_property}?",
        options: [
          { label: "Someone else could step in, with full access to records and processes", score: 4 },
          { label: "Someone could cover with a bit of briefing", score: 3 },
          { label: "Urgent matters would be dealt with; the rest would wait", score: 2 },
          { label: "Important things would probably be missed", score: 1 },
          { label: "Nobody would know what to do", score: 0 }
        ],
        action: "Write a one-page 'if I'm unavailable' guide covering where records are kept, key contacts, renewal dates and who to call in an emergency, and share it with someone you trust."
      },
      {
        id: "t4", category: "time", type: "subjective",
        text: "Overall, how does being a landlord feel for you right now?",
        options: [
          { label: "Under control and low stress", score: 4 },
          { label: "Mostly manageable", score: 3 },
          { label: "Manageable, but a constant background worry", score: 2 },
          { label: "Stressful", score: 1 },
          { label: "Overwhelming", score: 0 }
        ],
        action: "Identify the two or three things that cause the most worry, and deal with those first. Uncertainty is often more draining than the work itself."
      },

      // ---- Financial efficiency
      {
        id: "f1", category: "financial", type: "objective",
        text: "How do you record rental income and expenses?",
        options: [
          { label: "Software or a bookkeeper, reconciled at least monthly", score: 4 },
          { label: "A spreadsheet, updated monthly", score: 3 },
          { label: "Updated a few times a year", score: 2 },
          { label: "Pulled together at tax return time", score: 1 },
          { label: "No consistent record", score: 0 }
        ],
        action: "Keep a separate bank account for rental income and record income and expenses at least monthly, ideally in software that is compatible with Making Tax Digital."
      },
      {
        id: "f2", category: "financial", type: "objective",
        text: "When did you last review the performance of {each_property}: net return after all costs, mortgage terms, and rent compared with the local market?",
        options: [
          { label: "Within the last 12 months", score: 4 },
          { label: "1 to 2 years ago", score: 3 },
          { label: "2 to 3 years ago", score: 2 },
          { label: "More than 3 years ago", score: 1 },
          { label: "Never", score: 0 }
        ],
        action: "Calculate the net return for {each_property} after mortgage, fees, repairs, insurance and voids, and compare its rent with similar local lets. Remember that rent increases must now follow the statutory process."
      },
      {
        id: "f3", category: "financial", type: "subjective",
        text: "How prepared are you for your tax obligations, including Making Tax Digital for Income Tax? It applies to individual landlords with qualifying income over £50,000 from April 2026, over £30,000 from April 2027 and over £20,000 from April 2028.",
        options: [
          { label: "Fully prepared, with professional advice", score: 4 },
          { label: "Mostly prepared", score: 3 },
          { label: "Aware of it, but not yet prepared", score: 2 },
          { label: "Unsure whether it applies to me", score: 1 },
          { label: "I have not considered it", score: 0 }
        ],
        variants: [
          {
            id: "company",
            when: { profile: { ownership: ["company"] } },
            text: "How confident are you that your company's tax, accounts and filing arrangements are efficient and up to date?",
            options: [
              { label: "Very confident: reviewed with an accountant in the last year", score: 4 },
              { label: "Fairly confident", score: 3 },
              { label: "Somewhat: it gets done, but is not reviewed", score: 2 },
              { label: "Not very confident", score: 1 },
              { label: "Not at all", score: 0 }
            ]
          }
        ],
        action: "Check whether Making Tax Digital applies to you and when, and speak to a property tax specialist about the most efficient structure for your plans."
      },
      {
        id: "f4", category: "financial", type: "objective",
        text: "Over the last 12 months, how well have rent arrears, empty periods and unplanned repair costs been kept under control?",
        options: [
          { label: "Very well: no significant surprises", score: 4 },
          { label: "Well: minor issues, handled quickly", score: 3 },
          { label: "Moderately: some costly surprises", score: 2 },
          { label: "Poorly: several significant losses", score: 1 },
          { label: "I do not track this closely enough to say", score: 0 }
        ],
        variants: [
          {
            id: "agent",
            when: { profile: { management: ["full_agent"] } },
            text: "How satisfied are you with the value you get for your letting agent's fees?",
            options: [
              { label: "Very satisfied", score: 4 },
              { label: "Satisfied", score: 3 },
              { label: "Neutral", score: 2 },
              { label: "Dissatisfied", score: 1 },
              { label: "Very dissatisfied: I am considering alternatives", score: 0 }
            ]
          }
        ],
        action: "Set aside a maintenance reserve, act on late rent within days rather than weeks, and plan re-letting before a tenancy ends. If agent fees are the issue, compare the full cost against the service you actually receive."
      },

      // ---- Systems and organisation
      {
        id: "s1", category: "systems", type: "objective",
        text: "Where are your property documents kept: tenancy agreements, certificates, inventories and correspondence?",
        options: [
          { label: "One organised, backed-up digital system I can access anywhere", score: 4 },
          { label: "Organised digital folders", score: 3 },
          { label: "A mix of paper and digital", score: 2 },
          { label: "Mostly paper, loosely organised", score: 1 },
          { label: "Scattered: some would be hard to find", score: 0 }
        ],
        action: "Create one backed-up digital folder per property with the same sub-folders every time: tenancy, deposit, certificates, inventories, correspondence and finance."
      },
      {
        id: "s2", category: "systems", type: "objective",
        text: "How are tenants' repair and maintenance requests logged and followed through?",
        options: [
          { label: "Logged in one place with dates, actions and completion recorded", score: 4 },
          { label: "Mostly logged, with some records", score: 3 },
          { label: "Handled by phone or message, with little record kept", score: 2 },
          { label: "Handled as they come; some slip through", score: 1 },
          { label: "There is no process", score: 0 }
        ],
        variants: [
          {
            id: "agent",
            when: { profile: { management: ["full_agent"] } },
            text: "How clear is the reporting you get from your agent on repairs, inspections and rent?",
            options: [
              { label: "Regular, clear reports that I review", score: 4 },
              { label: "Reports most months", score: 3 },
              { label: "Occasional updates", score: 2 },
              { label: "Only when I chase", score: 1 },
              { label: "Very little visibility", score: 0 }
            ]
          }
        ],
        action: "Log every repair request with the date reported, action taken and date completed. That record is your evidence if conditions are ever disputed."
      },
      {
        id: "s3", category: "systems", type: "objective",
        text: "How often is {your_property} inspected, with written notes or photos kept?",
        options: [
          { label: "At least every six months, with a written record and photos", score: 4 },
          { label: "Roughly once a year, with records", score: 3 },
          { label: "Occasionally, without proper records", score: 2 },
          { label: "Only at check-in and check-out", score: 1 },
          { label: "Rarely or never", score: 0 }
        ],
        action: "Schedule routine inspections with proper notice to tenants, and keep a dated written record and photos each time."
      },
      {
        id: "s4", category: "systems", type: "objective",
        text: "If a council, tribunal, ombudsman or buyer asked for a complete record for one of your properties (tenancy, deposit, certificates and correspondence), how long would it take you to provide it?",
        options: [
          { label: "Under an hour", score: 4 },
          { label: "The same day", score: 3 },
          { label: "A few days", score: 2 },
          { label: "A week or more", score: 1 },
          { label: "I could not produce a complete record", score: 0 }
        ],
        action: "Test yourself: try to assemble the full record for one property. Whatever is missing or slow to find is your to-do list."
      },

      // ---- Long-term sustainability
      {
        id: "l1", category: "sustainability", type: "objective",
        text: "Do you have a written plan for {portfolio} over the next five years, covering goals, finance, and any purchases or sales?",
        options: [
          { label: "Yes, written down and reviewed in the last year", score: 4 },
          { label: "Yes, written down but not recently reviewed", score: 3 },
          { label: "A clear idea, but nothing written down", score: 2 },
          { label: "A vague idea", score: 1 },
          { label: "No plan", score: 0 }
        ],
        action: "Write a one-page plan: what you want {portfolio} to deliver in five years, key dates such as mortgage expiries, and what would make you buy, hold or sell."
      },
      {
        id: "l2", category: "sustainability", type: "objective",
        text: "Do you know the EPC rating of {each_property}, and do you have a plan in case minimum energy efficiency standards rise?",
        options: [
          { label: "I know every rating and have a costed improvement plan", score: 4 },
          { label: "I know the ratings and have a rough plan", score: 3 },
          { label: "I know the ratings, but have no plan", score: 2 },
          { label: "I am not sure of every rating", score: 1 },
          { label: "I have not considered this", score: 0 }
        ],
        action: "Check the current EPC rating and expiry date for {each_property} on the GOV.UK register, and get rough costs for the improvements needed to reach band C."
      },
      {
        id: "l3", category: "sustainability", type: "objective",
        text: "If you wanted to step back, or something unexpected happened to you, how well are the arrangements in place? For example: a will, lasting power of attorney, a succession or exit plan, and access to records.",
        options: [
          { label: "Fully in place and recently reviewed", score: 4 },
          { label: "Mostly in place", score: 3 },
          { label: "Partly in place", score: 2 },
          { label: "Discussed, but nothing formal", score: 1 },
          { label: "Not considered", score: 0 }
        ],
        action: "Make sure your will and lasting powers of attorney reflect your property, and that a trusted person knows where to find your records. Take legal advice on succession."
      },
      {
        id: "l4", category: "sustainability", type: "subjective",
        text: "How confident are you that {your_property} will keep meeting your financial and lifestyle goals over the next five years?",
        options: [
          { label: "Very confident", score: 4 },
          { label: "Fairly confident", score: 3 },
          { label: "Unsure", score: 2 },
          { label: "Not very confident", score: 1 },
          { label: "Not at all confident", score: 0 }
        ],
        variants: [
          {
            id: "grow",
            when: { profile: { intention: ["grow"] } },
            text: "Could your current set-up handle more properties without a big increase in your time and risk?",
            options: [
              { label: "Yes, easily: my systems would scale", score: 4 },
              { label: "Probably, with minor changes", score: 3 },
              { label: "Only with significant changes", score: 2 },
              { label: "Unlikely: I am already stretched", score: 1 },
              { label: "No", score: 0 }
            ]
          },
          {
            id: "exit",
            when: { profile: { intention: ["reduce", "exit"] } },
            text: "How clear are you on the most efficient way to reduce or exit: timing, tax, existing tenancies and the current possession rules?",
            options: [
              { label: "Very clear, with professional advice taken", score: 4 },
              { label: "Fairly clear", score: 3 },
              { label: "Partly clear", score: 2 },
              { label: "Unclear", score: 1 },
              { label: "I have not looked into it", score: 0 }
            ]
          }
        ],
        action: "Set a date to review your strategy properly, with tax and legal input where the decision is significant."
      }
    ],

    // ------------------------------------------------------- OVERALL BANDS
    bands: [
      {
        min: 80, id: "healthy", label: "Healthy",
        summary: "{portfolio} is in good shape. The fundamentals are in place; the focus now is on keeping them that way and acting early when rules change."
      },
      {
        min: 60, id: "sound", label: "Sound, with gaps",
        summary: "Much is working well, but there are gaps that could cost you time, money or peace of mind if left alone. A few targeted changes would make a noticeable difference."
      },
      {
        min: 40, id: "strained", label: "Under strain",
        summary: "{portfolio} is working, but you are carrying more risk and effort than you need to. Several areas need attention, so start with your priority areas below."
      },
      {
        min: 0, id: "attention", label: "Needs attention",
        summary: "Your answers point to significant gaps. This does not mean anything is necessarily wrong today, but the risk of something being missed is high. Start with your priority areas below."
      }
    ],

    // Personalised context notes: up to 2 are shown, in this order.
    contextNotes: [
      {
        when: { profile: { experience: ["lt2"] } },
        text: "As a newer landlord, you are not alone if some of this is unfamiliar. Getting systems right early is far easier than fixing them later."
      },
      {
        when: { all: [{ profile: { management: ["full_agent"] } }, { question: "f4", atMost: 1 }] },
        text: "You are not happy with the value from your agent. Full management is not the only alternative to doing everything yourself: you can keep control of your property and tenants and outsource just the admin and compliance."
      },
      {
        when: { profile: { occupation: ["employed", "business"] } },
        text: "With a career or business alongside your lettings, time is your scarcest resource. The aim is fewer interruptions and nothing slipping through the gaps."
      },
      {
        when: { profile: { occupation: ["retired"] } },
        text: "At this stage, simplicity and continuity matter most. Clear records and succession arrangements protect both you and your family."
      },
      {
        when: { profile: { intention: ["grow"] } },
        text: "Because you plan to grow, any weakness in your systems now will multiply with each new property. Fix the foundations before you scale."
      },
      {
        when: { profile: { intention: ["reduce", "exit"] } },
        text: "As you plan to reduce or step back, good records and a clear timetable will make any sale or handover smoother and help protect its value."
      }
    ],

    // ------------------------------------------------------------- SERVICES
    // Shown only when their rule is met. Listed in priority order; max 3 shown.
    maxServices: 3,
    services: [
      {
        id: "compliance_audit",
        name: "Compliance audit",
        price: "Fixed fee",
        summary: "A one-off, desk-based review of your records against current requirements for residential lettings in England, with a clear written list of gaps and next steps. It is a records review, not a legal opinion or physical inspection.",
        reason: "Your compliance answers suggest gaps worth checking.",
        when: { any: [{ category: "compliance", below: 60 }, { anyInCategory: "compliance", atMost: 1 }] }
      },
      {
        id: "compliance_admin",
        name: "Landlord Compliance & Administration",
        price: "From £59 a month",
        summary: "We monitor your compliance and take on the day-to-day paperwork: records, renewals, tenancy documents and follow-ups. You keep the decisions and the relationship with your tenants.",
        reason: "Your answers point to admin taking too much of your time or not being well organised.",
        excludes: ["compliance_management"],
        when: {
          any: [
            { all: [{ profile: { management: ["self", "let_only", "mixed"] } }, { any: [{ category: "time", below: 60 }, { category: "systems", below: 60 }] }] },
            { all: [{ profile: { management: ["full_agent"] } }, { question: "f4", atMost: 1 }] }
          ]
        }
      },
      {
        id: "compliance_management",
        name: "Landlord Compliance Management",
        price: "From £34 a month",
        summary: "Ongoing monitoring of certificate and licence renewal dates, with reminders and coordination of routine renewals, so nothing lapses while you manage your property your way.",
        reason: "You manage day to day, and your renewal tracking or compliance scores have room to improve.",
        when: { all: [{ profile: { management: ["self", "let_only", "mixed"] } }, { any: [{ category: "compliance", below: 75 }, { question: "c1", atMost: 2 }] }] }
      },
      {
        id: "portfolio_review",
        name: "Portfolio review",
        price: "Fixed fee",
        summary: "A structured review of each property's performance, costs, risks and paperwork, with practical options to improve returns or reduce exposure. Where specialist tax, legal or financial advice is needed, we will tell you.",
        reason: "Your financial answers suggest returns are not being reviewed closely.",
        when: { any: [{ category: "financial", below: 60 }, { all: [{ profile: { size: ["5-10", "11-24", "25+"] } }, { category: "financial", below: 75 }] }] }
      },
      {
        id: "strategy_consultation",
        name: "Property strategy consultation",
        price: "Fixed fee",
        summary: "A focused session to clarify what you want from your property, whether that is growing, holding, stepping back or selling, and to map out the practical steps and the specialists you may need.",
        reason: "Your long-term planning answers suggest a clearer strategy would help.",
        when: { any: [{ category: "sustainability", below: 60 }, { all: [{ profile: { intention: ["grow", "reduce", "exit", "unsure"] } }, { category: "sustainability", below: 75 }] }] }
      }
    ],

    // ----------------------------------------------------------- SUBMISSION
    submission: {
      // Relative path served by the Netlify function. Leave empty ("") to run
      // in prototype mode: nothing is sent or stored, and the page says so.
      endpoint: "/api/submit-assessment",
      timeoutMs: 15000,
      messages: {
        prototype: "Prototype mode: no backend is connected, so your details have not been sent or stored, and no email will be sent. Your report is shown below.",
        successEmailed: "Thank you. Your report is below, and a copy has been sent to {email}.",
        successStored: "Thank you. Your details have been received and your report is below.",
        error: "Sorry, we could not submit your details just now. Nothing has been sent. Please try again, or email us at {company_email}."
      }
    },

    ui: {
      autoAdvance: true,   // move to the next question shortly after an answer is chosen
      autoAdvanceDelayMs: 260
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else root.FORTIFY_CONFIG = CONFIG;
})(typeof window !== "undefined" ? window : globalThis);
