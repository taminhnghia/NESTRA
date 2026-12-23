import type { FaqItem, GuideTopic } from '../data/guideContent';

export const GUIDE_TOPICS_EN: GuideTopic[] = [
  {
    id: 'tim-kiem-thong-minh',
    audience: 'tenant',
    shortLabel: 'Search & filter homes',
    title: 'How to search and filter rental homes smartly',
    summary:
      'Narrow down rooms, mini apartments, whole houses, and shared living by neighborhood and budget in seconds.',
    readTime: '3 min read',
    steps: [
      {
        title: 'Step 1: Choose your property type',
        detail:
          'On the home search bar, pick the category that fits your needs — Rooms, Houses, Apartments, or Shared / Dorms.',
      },
      {
        title: 'Step 2: Filter by location and price range',
        detail:
          'Enter a street, ward, or nearby university. Then choose the city, district, and target monthly rent.',
      },
      {
        title: 'Step 3: Combine advanced filters & save favorites',
        detail:
          'Open Filters to set minimum area, required amenities (mezzanine, AC, flexible hours, private entrance), or Verified listings only. Click the heart icon to save homes for comparison.',
      },
    ],
    tips: [
      'Filter for at least 20–25 m² if two occupants share the room.',
      'Sort by lowest rent or newest posts to catch freshly confirmed units.',
      'Use Saved homes to compare utility rates and deposits side by side.',
    ],
    actionLabel: 'Go to search filters',
    actionType: 'home-search',
  },
  {
    id: 'tim-tro-tu-dong',
    audience: 'tenant',
    shortLabel: 'Auto Finder alerts',
    title: 'How to use Auto Finder rental alerts',
    summary:
      'Stop scrolling dozens of chat groups every day. Save your criteria once and let NESTRA surface matching rooms automatically.',
    readTime: '2 min read',
    steps: [
      {
        title: 'Step 1: Open Auto Finder',
        detail:
          'Navigate to Auto Finder from the homepage section or top menu to open your personal alert form.',
      },
      {
        title: 'Step 2: Enter your real rental requirements',
        detail:
          'Select city, district, property type, maximum monthly budget, minimum floor area, and target move-in date.',
      },
      {
        title: 'Step 3: Activate and track matching units',
        detail:
          'Provide a contact phone or email and activate the alert. Matching units are calculated instantly so you can review them right away.',
      },
    ],
    tips: [
      'Create separate alerts for different districts (for example, one in Binh Thanh and one in District 10).',
      'Click View matches on any alert to apply its filters immediately.',
      'Pause or delete an alert anytime after moving in.',
    ],
    actionLabel: 'Set up Auto Finder',
    actionType: 'auto-finder',
  },
  {
    id: 'video-review-dat-lich',
    audience: 'tenant',
    shortLabel: 'Video tours & bookings',
    title: 'Watch real video walkthroughs and schedule a viewing',
    summary:
      'Save travel time by checking street access, daylight, and furnishings on video before booking an in-person tour.',
    readTime: '3 min read',
    steps: [
      {
        title: 'Step 1: Open listings with video walkthroughs',
        detail:
          'Listings with recorded tours display a duration label on the cover photo or inside the Video Walkthroughs section.',
      },
      {
        title: 'Step 2: Jump between video chapters',
        detail:
          'Switch to the Video tab on the listing page to jump across entrance/parking, kitchen, sleeping loft, and balcony.',
      },
      {
        title: 'Step 3: Contact the host or book a visit',
        detail:
          'Reveal the phone number to call directly, or pick a preferred date and time slot to send a viewing request.',
      },
    ],
    tips: [
      'Schedule tours during daylight to evaluate ventilation and street noise.',
      'Review electricity, water, internet, and parking charges before visiting.',
      'Share the listing link with a friend or roommate before heading to the address.',
    ],
    actionLabel: 'Browse video walkthroughs',
    actionType: 'video-review',
  },
  {
    id: 'an-toan-dat-coc',
    audience: 'tenant',
    shortLabel: 'Avoid deposit scams',
    title: 'Safe room viewing tips and deposit scam prevention',
    summary:
      'Core safety rules that help students and young professionals avoid bait listings, hidden fees, and lost deposits.',
    readTime: '4 min read',
    steps: [
      {
        title: 'Step 1: Question unusually low rent',
        detail:
          'Compare prices against nearby units in the same district. Listings far below market average that pressure you for an immediate deposit carry high risk.',
      },
      {
        title: 'Step 2: Inspect the unit before paying',
        detail:
          'Never wire a holding deposit over messaging apps before viewing the actual unit and confirming the host’s ownership or authorization.',
      },
      {
        title: 'Step 3: Document condition & read the lease',
        detail:
          'Photograph utility meters, walls, floors, and appliances at move-in. Confirm notice periods and deposit refund terms in writing.',
      },
    ],
    tips: [
      'Visit with a friend during daytime hours when possible.',
      'Check emergency exits, fire extinguishers, gate locks, and corridor cameras.',
      'Keep bank transfer receipts clearly labeled as rental deposit.',
    ],
  },
  {
    id: 'huong-dan-dang-tin',
    audience: 'landlord',
    shortLabel: 'Create quality listings',
    title: 'How hosts publish listings that attract serious renters',
    summary:
      'Clear titles, honest photos, and transparent utility rates help vacant units fill faster with fewer repeat questions.',
    readTime: '3 min read',
    steps: [
      {
        title: 'Step 1: Open the listing form',
        detail: 'Click Post Listing in the top navigation bar or inside the host section.',
      },
      {
        title: 'Step 2: Provide complete details & transparent fees',
        detail:
          'Write a clear title (unit type + highlight + area), choose the city and district, and enter rent, deposit, floor area, electricity, and water tariffs.',
      },
      {
        title: 'Step 3: Select amenities and publish',
        detail:
          'Check accurate amenities (AC, mezzanine, elevator, balcony, flexible hours), enter contact details, and publish immediately.',
      },
    ],
    tips: [
      'Strong titles highlight location benefits such as “near HCMUT” or “balcony near My Khe Beach”.',
      'Listing electricity, water, Wi-Fi, and parking rates upfront cuts repetitive calls.',
      'Mention maximum occupants and curfew rules directly in the description.',
    ],
    actionLabel: 'Post a free listing now',
    actionType: 'post-listing',
  },
  {
    id: 'quan-ly-tin-dang',
    audience: 'landlord',
    shortLabel: 'Manage published posts',
    title: 'How to update or remove listings once a unit is rented',
    summary:
      'Keeping availability accurate protects your reputation and avoids unnecessary inquiries after a lease is signed.',
    readTime: '2 min read',
    steps: [
      {
        title: 'Step 1: Open your posted listings',
        detail: 'Filter for your published listings directly from the homepage host shortcuts or Host Portal.',
      },
      {
        title: 'Step 2: Verify displayed details',
        detail: 'Open a listing card to confirm rent, deposit, phone number, and included amenities.',
      },
      {
        title: 'Step 3: Remove filled listings promptly',
        detail: 'Use the Delete / Pause control inside the listing detail view to take filled rooms offline immediately.',
      },
    ],
    tips: [
      'Pause or update listings as soon as a contract is signed.',
      'Fast replies to viewing requests dramatically improve booking conversion within 24 hours.',
    ],
    actionLabel: 'View my listings',
    actionType: 'my-listings',
  },
  {
    id: 'xac-thuc-verify',
    audience: 'landlord',
    shortLabel: 'NESTRA verification',
    title: 'How the NESTRA listing verification process works',
    summary:
      'Verified listings earn stronger renter trust, show up under verification filters, and shorten leasing cycles.',
    readTime: '3 min read',
    steps: [
      {
        title: 'Step 1: Submit property ownership details',
        detail:
          'Share the exact address, vacant unit count, fee schedule, and landlord or authorized manager contact details.',
      },
      {
        title: 'Step 2: On-site check & walkthrough capture',
        detail:
          'Our review workflow verifies actual room condition, fire safety, shared access, and records a walkthrough timeline.',
      },
      {
        title: 'Step 3: Receive the Verified badge',
        detail:
          'Approved listings display the Verified badge and appear whenever renters filter for verified properties.',
      },
    ],
    tips: [
      'Tidy the space and turn on all lighting before filming a walkthrough.',
      'Make sure published utility rates match your actual lease agreement 100%.',
    ],
  },
  {
    id: 'hop-dong-chi-phi',
    audience: 'landlord',
    shortLabel: 'Standardize leases & fees',
    title: 'Standardizing transparent fee schedules and leases',
    summary:
      'Clear expectations on deposits, utilities, and house rules prevent disputes and help retain great tenants longer.',
    readTime: '3 min read',
    steps: [
      {
        title: 'Step 1: Itemize fixed and metered fees separately',
        detail:
          'List base rent, electricity per kWh, water per person or per m³, internet, and parking separately rather than saying “negotiable”.',
      },
      {
        title: 'Step 2: Define deposit and notice terms clearly',
        detail:
          'Specify the advance notice period (usually 30 days) before move-out and the conditions for a full deposit refund.',
      },
      {
        title: 'Step 3: Sign a handover inventory',
        detail:
          'Document AC, water heater, locks, fridge, and opening meter readings with both parties signing.',
      },
    ],
    tips: [
      'Send payment reminders 2–3 days before the due date along with meter photos.',
      'Include an emergency contact number for electrical, plumbing, or lock issues.',
    ],
  },
];

export const FAQ_ITEMS_EN: Array<Omit<FaqItem, 'category'> & { category: string }> = [
  {
    id: 'faq-1',
    category: 'Renters',
    question: 'Does it cost anything to search or book a viewing on NESTRA?',
    answer:
      'No, it is completely free. You can search, filter, watch walkthroughs, save favorites, activate Auto Finder alerts, and book viewings directly with hosts at zero cost.',
  },
  {
    id: 'faq-2',
    category: 'Renters',
    question: 'Where can I review the rooms I saved?',
    answer:
      'Open the Saved page from the top bar or click the Saved filter above the listing feed. All bookmarked rooms appear together for quick comparison.',
  },
  {
    id: 'faq-3',
    category: 'Renters',
    question: 'How does Auto Finder work?',
    answer:
      'Choose your area, property type, max budget, and minimum size. NESTRA stores your filter, shows how many active units match immediately, and lets you pause or remove alerts anytime.',
  },
  {
    id: 'faq-4',
    category: 'Hosts',
    question: 'How quickly does a newly posted listing appear?',
    answer:
      'New listings appear immediately in search results so renters can reach out right away. You can edit or remove them anytime once the room is filled.',
  },
  {
    id: 'faq-5',
    category: 'Hosts',
    question: 'What details should I prepare before posting?',
    answer:
      'Prepare a clear title, exact address, monthly rent, deposit, floor area, max occupants, electricity/water/Wi-Fi fees, amenities, and a valid contact phone number.',
  },
  {
    id: 'faq-6',
    category: 'Safety',
    question: 'Should I transfer a holding deposit before viewing in person?',
    answer:
      'No. For your safety, never send a deposit solely over chat before inspecting the room in person and verifying the landlord or authorized property manager.',
  },
];
