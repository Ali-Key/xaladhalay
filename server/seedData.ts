// Authoritative backend-only baseline content used strictly by the idempotent
// database migration/seeder (never imported directly by frontend components).
const NOW_ISO = '2026-03-18T09:00:00.000Z';

export const SEED_ASSETS = {
  emblem: '/src/assets/images/institute_emblem_1797945346491.jpg',
  heroDialogue: '/src/assets/images/hero_dialogue_1797945346673.jpg',
  researchArchive: '/src/assets/images/research_archive_1797945346542.jpg',
  peaceWorkshop: '/src/assets/images/peace_workshop_1797945348349.jpg',
} as const;

export const SEED_WORK_AREAS = [
  {
    slug: 'peacebuilding',
    title: 'Peacebuilding',
    tagline:
      'Strengthening institutional resilience and inclusive civic processes that sustain long-term peace.',
    overview:
      'Our peacebuilding mandate equips municipal actors, civic committees, and community coalitions with evidence-informed frameworks for preventing conflict relapse and reinforcing durable public trust.',
    mandatePoints: [
      'Civic resilience assessments across federal member states',
      'Analytical guidance for municipal peace committees',
      'Long-term monitoring of social cohesion and trust indicators',
    ],
    relatedResearchCategory: 'peacebuilding',
    iconName: 'Handshake',
    displayOrder: 1,
    status: 'published',
  },
  {
    slug: 'conflict-resolution',
    title: 'Conflict Resolution',
    tagline:
      'Analysing root drivers of disputes and supporting evidence-informed mediation mechanisms.',
    overview:
      'By documenting resource, land, and local governance disputes systematically, Xaladhalay Institute bridges customary mediation norms with structured conflict analysis.',
    mandatePoints: [
      'Documentation of customary mediation protocols and xeer mechanisms',
      'Comparative case studies on local resource-sharing compacts',
      'Impartial briefing notes for regional mediators and elders',
    ],
    relatedResearchCategory: 'conflict-resolution',
    iconName: 'Scale',
    displayOrder: 2,
    status: 'published',
  },
  {
    slug: 'reconciliation',
    title: 'Reconciliation',
    tagline:
      'Bridging historical grievances through truth-seeking, memory work, and restorative dialogue.',
    overview:
      'Grounded directly in the Xaladhalay heritage, this pillar examines collective memory, inter-generational narratives, and restorative practices that foster lasting mutual understanding.',
    mandatePoints: [
      'Oral history archival initiatives documenting regional compacts',
      'Restorative dialogue forums engaging elders, women, and youth',
      'Critical historical examination of disputed memory narratives',
    ],
    relatedResearchCategory: 'historical-research',
    iconName: 'Users',
    displayOrder: 3,
    status: 'published',
  },
  {
    slug: 'social-cohesion',
    title: 'Social Cohesion',
    tagline:
      'Fostering trust and shared civic belonging across diverse communities and generations.',
    overview:
      'We examine everyday civic institutions—schools, markets, neighborhood associations, and cultural forums—to understand how mutual trust is nurtured or eroded over time.',
    mandatePoints: [
      'Community trust baseline studies in urban and peri-urban districts',
      'Inter-generational civic belonging dialogues in Mogadishu',
      'Cross-community cultural heritage exchanges',
    ],
    relatedResearchCategory: 'peacebuilding',
    iconName: 'Users',
    displayOrder: 4,
    status: 'published',
  },
  {
    slug: 'community-dialogue',
    title: 'Community Dialogue',
    tagline:
      'Convening inclusive forums that elevate local voices in peace and governance decisions.',
    overview:
      'Structured facilitation enables communities to articulate concerns constructively, examine shared facts, and build actionable consensus before disputes escalate.',
    mandatePoints: [
      'Moderated policy and community roundtables in Benadir and Galmudug',
      'Facilitation protocols advancing women and youth participation',
      'Documentation connecting grassroots forums to civic institutions',
    ],
    relatedResearchCategory: 'conflict-resolution',
    iconName: 'MessageSquare',
    displayOrder: 5,
    status: 'published',
  },
  {
    slug: 'peace-education',
    title: 'Peace Education',
    tagline:
      'Developing curricula, workshops, and educational resources for youth, educators, and practitioners.',
    overview:
      'Our educational unit transforms scholarly research into accessible classroom modules, facilitator handbooks, and university seminars preparing future Somali peacebuilders.',
    mandatePoints: [
      'University seminar series on Somali peace traditions',
      'Facilitator handbooks for educators and civic clubs',
      'Annual Mogadishu peace education workshops',
    ],
    relatedResearchCategory: 'peace-education',
    iconName: 'GraduationCap',
    displayOrder: 6,
    status: 'published',
  },
] as const;

export const SEED_FAQS = [
  {
    id: 'faq-what-is',
    question: 'What is Xaladhalay Institute of Peace Studies and Reconciliation?',
    answer:
      'Based in Mogadishu, Somalia, the institute is an educational research centre advancing peacebuilding, conflict resolution, inclusive dialogue, and reconciliation. Its name draws from the Somali xala-dhalay peace and reconciliation principle.',
    category: 'Institution',
    sortOrder: 1,
    status: 'published',
  },
  {
    id: 'faq-publications',
    question: 'How can I access published research papers and policy briefs?',
    answer:
      'All approved and published records are freely browsable in the Research Directory and Publications Library. When a full PDF file has been uploaded by the Editorial Desk, it can be downloaded directly from the publication record page.',
    category: 'Publications',
    sortOrder: 2,
    status: 'published',
  },
  {
    id: 'faq-partnerships',
    question: 'How do organizations propose a partnership or collaboration?',
    answer:
      'Universities, policy bodies, and civil society organizations can submit a formal inquiry through the Contact page by selecting the Partnership Inquiry tab. Submissions are routed directly to the institute administration queue.',
    category: 'Partnerships',
    sortOrder: 3,
    status: 'published',
  },
  {
    id: 'faq-editorial',
    question: 'How are staff profiles and institutional records reviewed before publishing?',
    answer:
      'Draft content created by contributors enters an editorial review workflow. Only Editors and Super Administrators can approve and publish research findings, announcements, events, and team profiles to the public website.',
    category: 'Governance',
    sortOrder: 4,
    status: 'published',
  },
  {
    id: 'faq-contact',
    question: 'Where can I find official contact details and updates?',
    answer:
      'You can reach the institute via email at info@xaladhalay.so, by telephone on 61 3454488, through the online contact form, or via the official Facebook page linked in the footer.',
    category: 'Contact',
    sortOrder: 5,
    status: 'published',
  },
] as const;

export const SEED_NAVIGATION_ITEMS = [
  // Header top-level groups
  { id: 'nav-hdr-home', menuLocation: 'header', parentId: null, label: 'Home', toPath: '/', sortOrder: 1 },
  { id: 'nav-hdr-about', menuLocation: 'header', parentId: null, label: 'About Us', toPath: '/about', sortOrder: 2 },
  { id: 'nav-hdr-about-overview', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'Overview', toPath: '/about', sortOrder: 1 },
  { id: 'nav-hdr-about-history', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'History & Origin', toPath: '/about/history', sortOrder: 2 },
  { id: 'nav-hdr-about-mission', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'Mission & Vision', toPath: '/about/mission-vision', sortOrder: 3 },
  { id: 'nav-hdr-about-work', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'Our Focus Areas', toPath: '/our-work', sortOrder: 4 },
  { id: 'nav-hdr-about-values', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'Institutional Values', toPath: '/about/values', sortOrder: 5 },
  { id: 'nav-hdr-about-team', menuLocation: 'header', parentId: 'nav-hdr-about', label: 'Leadership & Team', toPath: '/team', sortOrder: 6 },

  { id: 'nav-hdr-research', menuLocation: 'header', parentId: null, label: 'Research', toPath: '/research', sortOrder: 3 },
  { id: 'nav-hdr-research-all', menuLocation: 'header', parentId: 'nav-hdr-research', label: 'All Research', toPath: '/research', sortOrder: 1 },
  { id: 'nav-hdr-research-ongoing', menuLocation: 'header', parentId: 'nav-hdr-research', label: 'Ongoing Projects', toPath: '/research/ongoing', sortOrder: 2 },
  { id: 'nav-hdr-research-completed', menuLocation: 'header', parentId: 'nav-hdr-research', label: 'Completed Studies', toPath: '/research/completed', sortOrder: 3 },

  { id: 'nav-hdr-pubs', menuLocation: 'header', parentId: null, label: 'Publications', toPath: '/publications', sortOrder: 4 },
  { id: 'nav-hdr-pubs-all', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'All Publications', toPath: '/publications', sortOrder: 1 },
  { id: 'nav-hdr-pubs-papers', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'Research Papers', toPath: '/publications/research-papers', sortOrder: 2 },
  { id: 'nav-hdr-pubs-reports', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'Reports', toPath: '/publications/reports', sortOrder: 3 },
  { id: 'nav-hdr-pubs-briefs', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'Policy Briefs', toPath: '/publications/policy-briefs', sortOrder: 4 },
  { id: 'nav-hdr-pubs-articles', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'Academic Articles', toPath: '/publications/academic-articles', sortOrder: 5 },
  { id: 'nav-hdr-pubs-edu', menuLocation: 'header', parentId: 'nav-hdr-pubs', label: 'Educational Resources', toPath: '/publications/educational-resources', sortOrder: 6 },

  { id: 'nav-hdr-programs', menuLocation: 'header', parentId: null, label: 'Programs', toPath: '/programs', sortOrder: 5 },

  { id: 'nav-hdr-news', menuLocation: 'header', parentId: null, label: 'News & Insights', toPath: '/news', sortOrder: 6 },
  { id: 'nav-hdr-news-all', menuLocation: 'header', parentId: 'nav-hdr-news', label: 'All News & Insights', toPath: '/news', sortOrder: 1 },
  { id: 'nav-hdr-news-gallery', menuLocation: 'header', parentId: 'nav-hdr-news', label: 'Media Gallery', toPath: '/gallery', sortOrder: 2 },

  { id: 'nav-hdr-events', menuLocation: 'header', parentId: null, label: 'Events', toPath: '/events', sortOrder: 7 },
  { id: 'nav-hdr-contact', menuLocation: 'header', parentId: null, label: 'Contact', toPath: '/contact', sortOrder: 8 },

  // Footer: Institution column
  { id: 'nav-fi-about', menuLocation: 'footer_institution', parentId: null, label: 'About Us', toPath: '/about', sortOrder: 1 },
  { id: 'nav-fi-history', menuLocation: 'footer_institution', parentId: null, label: 'Origin & History', toPath: '/about/history', sortOrder: 2 },
  { id: 'nav-fi-work', menuLocation: 'footer_institution', parentId: null, label: 'Our Work', toPath: '/our-work', sortOrder: 3 },
  { id: 'nav-fi-programs', menuLocation: 'footer_institution', parentId: null, label: 'Programs', toPath: '/programs', sortOrder: 4 },
  { id: 'nav-fi-team', menuLocation: 'footer_institution', parentId: null, label: 'Our Team', toPath: '/team', sortOrder: 5 },
  { id: 'nav-fi-gallery', menuLocation: 'footer_institution', parentId: null, label: 'Gallery', toPath: '/gallery', sortOrder: 6 },

  // Footer: Research & Archive column
  { id: 'nav-fr-research', menuLocation: 'footer_research', parentId: null, label: 'Research Directory', toPath: '/research', sortOrder: 1 },
  { id: 'nav-fr-pubs', menuLocation: 'footer_research', parentId: null, label: 'Publications Library', toPath: '/publications', sortOrder: 2 },
  { id: 'nav-fr-news', menuLocation: 'footer_research', parentId: null, label: 'News & Insights', toPath: '/news', sortOrder: 3 },
  { id: 'nav-fr-events', menuLocation: 'footer_research', parentId: null, label: 'Events', toPath: '/events', sortOrder: 4 },
  { id: 'nav-fr-search', menuLocation: 'footer_research', parentId: null, label: 'Search Archive', toPath: '/search', sortOrder: 5 },
  { id: 'nav-fr-faq', menuLocation: 'footer_research', parentId: null, label: 'FAQ', toPath: '/faq', sortOrder: 6 },
] as const;

export const SEED_PAGES = [
  {
    id: 'page-home',
    title: 'Home',
    slug: 'home',
    shortDescription:
      'Institutional overview introducing Xaladhalay Institute of Peace Studies and Reconciliation.',
    content:
      'Xaladhalay Institute of Peace Studies and Reconciliation advances peacebuilding, research, dialogue and reconciliation through knowledge, education and community engagement in Somalia.',
    featuredImage: SEED_ASSETS.heroDialogue,
    seoTitle: 'Xaladhalay Institute of Peace Studies and Reconciliation | Somalia',
    metaDescription: 'Official digital platform of Xaladhalay Institute in Mogadishu, Somalia.',
    status: 'published',
    updatedAt: '2026-03-15T10:00:00.000Z',
    updatedBy: 'Editorial Desk',
  },
  {
    id: 'page-about-history',
    title: 'Origin & History of Xaladhalay',
    slug: 'about/history',
    shortDescription:
      'The historical peace and reconciliation concept that inspired the institute’s founding name.',
    content:
      'The institute takes its name from the Somali "xala-dhalay" peace and reconciliation concept—invoking the customary accord ("laga noqdo xaladhalay") of setting past grievances aside so communities can begin anew and rebuild social cohesion. Serving communities across Galmudug, Mogadishu, and wider Somalia, the institute works alongside elders, youth, women, civil society, researchers, and policymakers.',
    featuredImage: SEED_ASSETS.researchArchive,
    seoTitle: 'History & Origin | Xaladhalay Institute',
    metaDescription: 'Learn about the historical peace story behind the Xaladhalay Institute name.',
    status: 'published',
    updatedAt: '2026-03-10T10:00:00.000Z',
    updatedBy: 'Editorial Desk',
  },
  {
    id: 'page-mission-vision',
    title: 'Mission & Vision',
    slug: 'about/mission-vision',
    shortDescription:
      'Guiding academic mission and long-term vision for peaceful, cohesive Somali communities.',
    content:
      'Mission: To advance evidence-informed peacebuilding, historical understanding, inclusive dialogue, and peace education across Somalia. Vision: A resilient, cohesive society where historical memory informs reconciliation and civic disputes are resolved through constructive dialogue.',
    featuredImage: '',
    seoTitle: 'Mission & Vision | Xaladhalay Institute',
    metaDescription: 'Our mission, vision, and guiding mandate in peace studies.',
    status: 'published',
    updatedAt: '2026-03-11T10:00:00.000Z',
    updatedBy: 'Editorial Desk',
  },
  {
    id: 'page-values',
    title: 'Institutional Values',
    slug: 'about/values',
    shortDescription: 'Integrity, impartiality, community dignity, and scholarly rigor.',
    content:
      'Every inquiry, seminar, and publication produced by Xaladhalay Institute adheres to strict evidentiary integrity, neutrality in facilitation, respect for community dignity, and inclusive participation across generations.',
    featuredImage: '',
    seoTitle: 'Core Values | Xaladhalay Institute',
    metaDescription:
      'Core principles guiding research and community engagement at Xaladhalay Institute.',
    status: 'published',
    updatedAt: '2026-03-11T11:30:00.000Z',
    updatedBy: 'Editorial Desk',
  },
] as const;

export const SEED_RESEARCH_CATEGORIES = [
  { id: 'rc-1', name: 'Historical Research', slug: 'historical-research' },
  { id: 'rc-2', name: 'Peacebuilding', slug: 'peacebuilding' },
  { id: 'rc-3', name: 'Conflict Resolution', slug: 'conflict-resolution' },
  { id: 'rc-4', name: 'Peace Education', slug: 'peace-education' },
] as const;

export const SEED_RESEARCH_PROJECTS = [
  {
    id: 'res-galmudug',
    title: 'Historical Roots of Inter-Clan Rivalries in Galmudug: Myths, Memory and Reality',
    slug: 'historical-roots-inter-clan-rivalries-galmudug',
    categoryId: 'rc-1',
    categoryName: 'Historical Research',
    projectStatus: 'ongoing',
    publishStatus: 'published',
    region: 'Galmudug',
    phaseLabel: 'Fieldwork & Archival Review',
    summary:
      'Investigating historical narratives, collective memory, and documented social realities in Galmudug. Preliminary fieldwork is underway; findings will be published upon completion.',
    description:
      'An ongoing institutional inquiry examining historical narratives, collective memory, and documented social dynamics in Galmudug to support evidence-informed reconciliation. By cross-referencing oral testimonies with archival records, the study carefully distinguishes documented historical grievances from contemporary myth-making. Findings remain pending peer review and editorial release.',
    objectives: [
      'Catalog primary archival records and oral accounts from Galmudug communities.',
      'Differentiate verifiable historical events from unverified narrative distortions.',
      'Inform practical, community-led reconciliation frameworks upon peer review.',
    ],
    methodology:
      'Multi-sited archival review paired with semi-structured oral history consultations across Dhusamareb, Adado, Galkayo, and Hobyo. All outputs undergo institutional peer review.',
    leadUnit: 'Historical Research Unit',
    startYear: '2025',
    imageUrl: SEED_ASSETS.researchArchive,
    imageAlt: 'Researchers examining historical archival manuscripts and regional maps',
    featured: true,
    createdAt: '2025-11-10T08:00:00.000Z',
    updatedAt: '2026-03-14T12:00:00.000Z',
  },
  {
    id: 'res-customary-mediation',
    title: 'Customary Mediation & Local Peace Committees',
    slug: 'customary-mediation-local-peace-committees',
    categoryId: 'rc-3',
    categoryName: 'Conflict Resolution',
    projectStatus: 'ongoing',
    publishStatus: 'published',
    region: 'Benadir & Hirshabelle',
    phaseLabel: 'Preliminary Case Mapping',
    summary:
      'Editorial research record examining how traditional reconciliation practices interface with contemporary municipal dispute resolution.',
    description:
      'This inquiry documents how customary mediation norms (xeer) interact with municipal governance and local peace committees. Final analysis will be released following completion of stakeholder verification.',
    objectives: [
      'Document non-confidential procedural norms across local peace committees.',
      'Assess representation pathways for women and young adults.',
      'Propose practical coordination principles for municipal and customary actors.',
    ],
    methodology:
      'Comparative qualitative case studies incorporating stakeholder consultations and institutional document review.',
    leadUnit: 'Policy & Mediation Desk',
    startYear: '2026',
    imageUrl: '',
    imageAlt: '',
    featured: false,
    createdAt: '2026-01-18T09:00:00.000Z',
    updatedAt: '2026-03-12T15:00:00.000Z',
  },
  {
    id: 'res-xaladhalay-heritage',
    title: 'The Xaladhalay Tradition in Somali Peace Heritage',
    slug: 'xaladhalay-tradition-somali-peace-heritage',
    categoryId: 'rc-4',
    categoryName: 'Peace Education',
    projectStatus: 'completed',
    publishStatus: 'published',
    region: 'Mogadishu',
    phaseLabel: 'Archived Reference Study',
    summary:
      'Foundational historical documentation of the Xaladhalay reconciliation story and its educational relevance for civic cohesion.',
    description:
      'A foundational reference study documenting the historical peace story behind the institute’s name and synthesizing its educational significance for contemporary peace studies curricula and civic seminars.',
    objectives: [
      'Preserve authoritative accounts of the Xaladhalay peace concept.',
      'Translate historical lessons into adaptable university discussion modules.',
    ],
    methodology:
      'Oral and literary historiography conducted through consultations in Mogadishu.',
    leadUnit: 'Peace Education Desk',
    startYear: '2024',
    imageUrl: '',
    imageAlt: '',
    featured: false,
    createdAt: '2024-09-05T09:00:00.000Z',
    updatedAt: '2025-12-20T10:00:00.000Z',
  },
  {
    id: 'res-youth-civic-draft',
    title: 'Youth & Civic Education Pathways (Editorial Draft)',
    slug: 'youth-civic-education-pathways',
    categoryId: 'rc-2',
    categoryName: 'Peacebuilding',
    projectStatus: 'ongoing',
    publishStatus: 'draft',
    region: 'Somalia (National)',
    phaseLabel: 'Scoping & Ethics Review',
    summary:
      'Internal draft record scoping peace education needs across Somali educational institutions.',
    description:
      'Draft research design evaluating civic dialogue modules and conflict-prevention learning resources across universities and secondary schools. Remains unpublished until institutional approval.',
    objectives: ['Map existing peace education initiatives.', 'Identify educator training needs.'],
    methodology: 'Pending final review.',
    leadUnit: 'Education & Outreach Unit',
    startYear: '2026',
    imageUrl: '',
    imageAlt: '',
    featured: false,
    createdAt: '2026-02-22T09:00:00.000Z',
    updatedAt: '2026-03-16T09:00:00.000Z',
  },
] as const;

export const SEED_PUBLICATION_CATEGORIES = [
  { id: 'pc-1', name: 'Research Papers', slug: 'research-papers' },
  { id: 'pc-2', name: 'Reports', slug: 'reports' },
  { id: 'pc-3', name: 'Policy Briefs', slug: 'policy-briefs' },
  { id: 'pc-4', name: 'Academic Articles', slug: 'academic-articles' },
  { id: 'pc-5', name: 'Educational Resources', slug: 'educational-resources' },
] as const;

export const SEED_PUBLICATIONS = [
  {
    id: 'pub-dialogue-brief',
    title: 'Community Dialogue Frameworks for Local Social Cohesion',
    slug: 'community-dialogue-frameworks-local-social-cohesion',
    author: 'Xaladhalay Research Desk',
    abstract:
      'Editorial publication slot prepared for verified policy brief PDF upload examining inclusive community dialogue mechanisms. Document file awaits upload from the Editorial Desk.',
    publicationDate: '2026-02-15',
    year: '2026',
    categorySlug: 'policy-briefs',
    categoryName: 'Policy Briefs',
    pdfFileName: '',
    pages: 18,
    status: 'published',
    featured: true,
    createdAt: '2026-02-15T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
  },
  {
    id: 'pub-xaladhalay-paper',
    title: 'The Xaladhalay Concept: Historical Foundations for Contemporary Reconciliation',
    slug: 'xaladhalay-concept-historical-foundations',
    author: 'Xaladhalay Historical Research Unit',
    abstract:
      'Foundational monograph record documenting the historical peace story behind the institute’s name. Formatted archival PDF awaits editorial upload.',
    publicationDate: '2026-01-20',
    year: '2026',
    categorySlug: 'research-papers',
    categoryName: 'Research Papers',
    pdfFileName: '',
    pages: 42,
    status: 'published',
    featured: true,
    createdAt: '2026-01-20T10:00:00.000Z',
    updatedAt: '2026-02-20T10:00:00.000Z',
  },
  {
    id: 'pub-workshop-guide',
    title: 'Peace Education Workshop Facilitator Guide',
    slug: 'peace-education-workshop-facilitator-guide',
    author: 'Xaladhalay Education Desk',
    abstract:
      'Structured curriculum outline for community dialogue ethics, evidence-based reflection, and civic peacebuilding seminars. Draft summary brief available for institutional preview.',
    publicationDate: '2025-11-05',
    year: '2025',
    categorySlug: 'educational-resources',
    categoryName: 'Educational Resources',
    pdfFileName: 'xaladhalay-peace-education-facilitator-guide-2025.txt',
    pages: 56,
    status: 'published',
    featured: false,
    createdAt: '2025-11-05T10:00:00.000Z',
    updatedAt: '2025-12-01T10:00:00.000Z',
  },
  {
    id: 'pub-annual-report-draft',
    title: '2026 Institutional Research Progress Report (Draft)',
    slug: '2026-institutional-research-progress-report',
    author: 'Xaladhalay Editorial Desk',
    abstract:
      'Draft annual overview awaiting final compilation of verified 2026 program records.',
    publicationDate: '2026-03-10',
    year: '2026',
    categorySlug: 'reports',
    categoryName: 'Reports',
    pdfFileName: '',
    pages: null,
    status: 'draft',
    featured: false,
    createdAt: '2026-03-10T10:00:00.000Z',
    updatedAt: '2026-03-10T10:00:00.000Z',
  },
] as const;

export const SEED_PROGRAMS = [
  {
    id: 'prog-peace-education',
    title: 'Peace Education & Community Dialogue Workshops',
    slug: 'peace-education-community-dialogue-workshops',
    summary:
      'Educational workshops, research seminars, and community consultations convened in Mogadishu and partner regions.',
    description:
      'An ongoing educational program translating peace research into accessible seminars and facilitated community dialogues for university students, educators, and civic practitioners.',
    objectives: [
      'Strengthen facilitation and active-listening competencies among local educators.',
      'Provide inclusive spaces for constructive inter-generational dialogue.',
    ],
    activities: [
      'Two-day peace education workshops',
      'Research dissemination seminars',
      'Structured community listening sessions',
    ],
    imageUrl: SEED_ASSETS.peaceWorkshop,
    imageAlt: 'Peace education workshop and civic seminar in Mogadishu',
    startDate: '2025-06-01',
    endDate: null,
    programStatus: 'active',
    publishStatus: 'published',
    featured: true,
    createdAt: '2025-06-01T09:00:00.000Z',
    updatedAt: '2026-03-08T10:00:00.000Z',
  },
  {
    id: 'prog-archival-series',
    title: 'Somali Peace Heritage Documentation Initiative',
    slug: 'somali-peace-heritage-documentation',
    summary:
      'Long-term initiative cataloging customary reconciliation narratives and historical peace compacts.',
    description:
      'Working alongside historians and community custodians, the initiative preserves oral accounts and archival records to support accurate, verifiable peace scholarship.',
    objectives: [
      'Preserve verified historical reconciliation narratives for future scholars.',
      'Support evidence-informed curricula on Somali peace traditions.',
    ],
    activities: [
      'Regional oral history consultations',
      'Archival source cataloging',
      'Peer-reviewed monograph preparation',
    ],
    imageUrl: SEED_ASSETS.researchArchive,
    imageAlt: 'Archival manuscripts and regional maps being studied',
    startDate: '2025-01-15',
    endDate: null,
    programStatus: 'active',
    publishStatus: 'published',
    featured: false,
    createdAt: '2025-01-15T09:00:00.000Z',
    updatedAt: '2026-03-02T10:00:00.000Z',
  },
] as const;

export const SEED_NEWS_ARTICLES = [
  {
    id: 'news-platform-launch',
    title: 'Digital Research Platform & Publication Archive',
    slug: 'digital-research-platform-publication-archive',
    summary:
      'Xaladhalay Institute introduces its integrated institutional website, research directory, and editorial publications portal.',
    content:
      'The Xaladhalay Institute of Peace Studies and Reconciliation has introduced a unified digital platform connecting our public research directory, publications library, and editorial administration portal. As peer-reviewed outputs and verified documents are finalized, they will be published directly to the archive for researchers, educators, policymakers, and community partners.',
    featuredImage: SEED_ASSETS.heroDialogue,
    featuredImageAlt: 'Community dialogue roundtable at Xaladhalay Institute',
    author: 'Editorial Desk',
    category: 'Institutional Update',
    tags: ['Platform', 'Archive', 'Mogadishu'],
    publicationDate: '2026-03-15',
    status: 'published',
    seoTitle: 'Digital Research Platform Launch | Xaladhalay Institute',
    metaDescription: 'Unified research directory and publications portal now live.',
    createdAt: '2026-03-15T09:00:00.000Z',
    updatedAt: '2026-03-15T09:00:00.000Z',
  },
  {
    id: 'news-galmudug-update',
    title: 'Archival Review Advances for Galmudug Reconciliation Inquiry',
    slug: 'archival-review-advances-galmudug-inquiry',
    summary:
      'Researchers continue cataloging historical sources ahead of peer-reviewed community consultations.',
    content:
      'The Historical Research Unit is progressing through initial source cataloging and ethics review for the ongoing study examining historical roots of inter-clan rivalries in Galmudug. No findings are published prior to completion of verification and peer review.',
    featuredImage: SEED_ASSETS.researchArchive,
    featuredImageAlt: 'Archival review session',
    author: 'Historical Research Unit',
    category: 'Fieldwork Note',
    tags: ['Galmudug', 'Historical Research'],
    publicationDate: '2026-02-24',
    status: 'published',
    seoTitle: 'Galmudug Inquiry Update | Xaladhalay Institute',
    metaDescription: 'Progress note on ongoing archival review in Galmudug.',
    createdAt: '2026-02-24T09:00:00.000Z',
    updatedAt: '2026-02-24T09:00:00.000Z',
  },
  {
    id: 'news-draft-briefing',
    title: 'Draft Note: Upcoming Peace Education Module Release',
    slug: 'upcoming-peace-education-module-release',
    summary: 'Internal editorial draft awaiting review before public posting.',
    content:
      'This draft announcement will be updated once final workshop dates and approved curriculum modules are confirmed by the Education Desk.',
    featuredImage: '',
    featuredImageAlt: '',
    author: 'Education Desk',
    category: 'Education',
    tags: ['Draft', 'Curriculum'],
    publicationDate: '2026-03-18',
    status: 'draft',
    seoTitle: 'Peace Education Module Release',
    metaDescription: 'Draft announcement pending editorial sign-off.',
    createdAt: '2026-03-18T08:00:00.000Z',
    updatedAt: '2026-03-18T08:00:00.000Z',
  },
] as const;

export const SEED_EVENTS = [
  {
    id: 'evt-policy-forum',
    title: 'Community Reconciliation & Policy Forum',
    slug: 'community-reconciliation-policy-forum',
    description:
      'Public convening bringing together elders, educators, policy researchers, and youth representatives to discuss evidence-informed dialogue mechanisms. Final agenda and date will be confirmed by institute staff.',
    venue: 'Mogadishu, Somalia (Venue TBC)',
    date: '2026-05-20',
    time: '09:30 – 13:30 EAT',
    featuredImage: SEED_ASSETS.heroDialogue,
    registrationInfo: 'Contact info@xaladhalay.so to request participation details.',
    eventStatus: 'upcoming',
    publishStatus: 'published',
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
  },
  {
    id: 'evt-educator-workshop',
    title: 'Peace Education & Dialogue Facilitator Workshop',
    slug: 'peace-education-facilitator-workshop',
    description:
      'Two-day practical seminar introducing structured dialogue ethics and classroom peacebuilding materials for university lecturers and civic facilitators.',
    venue: 'Mogadishu, Somalia (Venue TBC)',
    date: '2026-07-14',
    time: '09:00 – 15:00 EAT',
    featuredImage: SEED_ASSETS.peaceWorkshop,
    registrationInfo: 'Open to invited academic institutions and community partners.',
    eventStatus: 'upcoming',
    publishStatus: 'published',
    createdAt: '2026-03-05T10:00:00.000Z',
    updatedAt: '2026-03-05T10:00:00.000Z',
  },
] as const;

export const SEED_GALLERY_ITEMS = [
  {
    id: 'gal-1',
    title: 'Community Dialogue Roundtable',
    mediaType: 'image',
    url: SEED_ASSETS.heroDialogue,
    caption: 'Illustrative institutional photography: Community dialogue and consensus-building roundtable.',
    altText: 'Participants gathered around a wooden conference table for a community dialogue session in Mogadishu',
    category: 'Dialogue',
    sortOrder: 1,
    status: 'published',
    createdAt: '2026-02-10T10:00:00.000Z',
    updatedAt: '2026-02-10T10:00:00.000Z',
  },
  {
    id: 'gal-2',
    title: 'Historical Archival Review',
    mediaType: 'image',
    url: SEED_ASSETS.researchArchive,
    caption: 'Illustrative institutional photography: Researchers studying archival manuscripts and regional maps.',
    altText: 'Researchers examining bound historical manuscripts and maps on a library desk',
    category: 'Research',
    sortOrder: 2,
    status: 'published',
    createdAt: '2026-02-12T10:00:00.000Z',
    updatedAt: '2026-02-12T10:00:00.000Z',
  },
  {
    id: 'gal-3',
    title: 'Peace Education Workshop',
    mediaType: 'image',
    url: SEED_ASSETS.peaceWorkshop,
    caption: 'Illustrative institutional photography: Peace education workshop and civic seminar.',
    altText: 'Educator presenting during a peace education seminar with students taking notes',
    category: 'Education',
    sortOrder: 3,
    status: 'published',
    createdAt: '2026-02-18T10:00:00.000Z',
    updatedAt: '2026-02-18T10:00:00.000Z',
  },
] as const;

export const SEED_TEAM_MEMBERS = [
  {
    id: 'team-editorial-desk',
    name: 'Research & Editorial Desk',
    slug: 'research-editorial-desk',
    position: 'Institutional Unit (Profile Pending Publication)',
    unit: 'Research & Publications',
    biography:
      'Individual staff and fellowship biographies are published through the Administration CMS only after formal institutional verification and approval.',
    photoUrl: '',
    profileNotes: 'Placeholder institutional desk entry — replace via /admin/team once approved biographies are provided.',
    displayOrder: 1,
    status: 'published',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'team-education-unit',
    name: 'Peace Education & Outreach Unit',
    slug: 'peace-education-outreach-unit',
    position: 'Institutional Unit (Profile Pending Publication)',
    unit: 'Programs & Education',
    biography:
      'Coordinates curricula, workshops, and community dialogue engagements across partner institutions in Somalia.',
    photoUrl: '',
    profileNotes: 'Placeholder institutional desk entry — replace via /admin/team once approved biographies are provided.',
    displayOrder: 2,
    status: 'published',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
] as const;

export const SEED_MEDIA_ASSETS = [
  {
    id: 'med-emblem',
    title: 'Xaladhalay Institute Emblem',
    fileName: 'institute_emblem.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 516000,
    url: SEED_ASSETS.emblem,
    category: 'Branding',
    altText: 'Xaladhalay Institute of Peace Studies and Reconciliation emblem',
    caption: 'Official institutional emblem crest.',
    uploadedAt: '2026-01-10T09:00:00.000Z',
    uploadedBy: 'System Seed',
  },
  {
    id: 'med-hero',
    title: 'Community Dialogue Roundtable',
    fileName: 'hero_dialogue.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 823000,
    url: SEED_ASSETS.heroDialogue,
    category: 'Photography',
    altText: 'Community dialogue and reconciliation roundtable session',
    caption: 'Used on homepage hero and dialogue showcase.',
    uploadedAt: '2026-01-15T09:00:00.000Z',
    uploadedBy: 'System Seed',
  },
  {
    id: 'med-archive',
    title: 'Archival Research Desk',
    fileName: 'research_archive.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 911000,
    url: SEED_ASSETS.researchArchive,
    category: 'Photography',
    altText: 'Researchers examining historical archival manuscripts and regional maps',
    caption: 'Used on featured research records.',
    uploadedAt: '2026-01-18T09:00:00.000Z',
    uploadedBy: 'System Seed',
  },
  {
    id: 'med-workshop',
    title: 'Peace Education Workshop',
    fileName: 'peace_workshop.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 845000,
    url: SEED_ASSETS.peaceWorkshop,
    category: 'Photography',
    altText: 'Peace education workshop and seminar in Mogadishu',
    caption: 'Used on programs and events showcase.',
    uploadedAt: '2026-01-22T09:00:00.000Z',
    uploadedBy: 'System Seed',
  },
] as const;
