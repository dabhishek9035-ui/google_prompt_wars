/**
 * Deterministic template planner.
 *
 * Builds a sensible, event-type-aware plan draft from curated content — the
 * same shape the AI layer returns — so the app is fully functional in demo
 * mode (no API key) and can fall back gracefully when the AI provider fails.
 * Output is always labeled as template/demo, never as live AI.
 */

import { formatMoney } from "../currencies";
import { formatDisplayDate } from "../dates";
import type { PlanDraft } from "../validation";
import type { EventBrief } from "../types";

interface CategoryTemplate {
  name: string;
  weight: number;
  rationale: string;
  isContingency?: boolean;
}

interface TaskTemplate {
  title: string;
  description: string;
  dueDaysBefore: number;
  priority: "high" | "medium" | "low";
  category: string;
  dependsOn?: string;
}

interface VendorTemplate {
  serviceType: string;
  screeningQuestions: string[];
}

const BUDGET_TEMPLATES: Record<string, CategoryTemplate[]> = {
  wedding: [
    { name: "Venue & rental", weight: 28, rationale: "Usually the largest fixed cost — banquet halls and lawns around metro cities commonly consume a quarter to a third of a wedding budget." },
    { name: "Catering & beverages", weight: 30, rationale: "Per-head catering scales directly with guest count; menu breadth and service style move this number the most." },
    { name: "Decoration & florals", weight: 12, rationale: "Stage, entrance and floral styling; can be tuned down with marigold/fabric themes without hurting the feel." },
    { name: "Photography & video", weight: 10, rationale: "Two-event coverage with a highlight film is the typical mid-market package." },
    { name: "Attire & grooming", weight: 8, rationale: "Outfits for the couple plus grooming; renting instead of buying can halve this." },
    { name: "Entertainment & music", weight: 4, rationale: "DJ or live band for the sangeet/reception evening." },
    { name: "Invitations & stationery", weight: 2, rationale: "Printed invites, digital cards and thank-you notes." },
    { name: "Transport & logistics", weight: 3, rationale: "Guest pickups and couple entry vehicle." },
    { name: "Contingency reserve", weight: 3, rationale: "Untouched reserve for overruns — treat it as spent-last, not free money.", isContingency: true },
  ],
  birthday: [
    { name: "Catering & cake", weight: 34, rationale: "Food and cake are the heart of a birthday and scale with headcount." },
    { name: "Venue & rental", weight: 16, rationale: "Party hall, café section or a clean home setup with rentals." },
    { name: "Decoration", weight: 14, rationale: "Balloons, backdrop and table styling around the chosen theme." },
    { name: "Entertainment & games", weight: 12, rationale: "Games host, magician or tattoo artist depending on age group." },
    { name: "Photography", weight: 6, rationale: "A few candid hours rather than full-day coverage." },
    { name: "Return gifts", weight: 8, rationale: "Small favours for guests; bulk-buying keeps per-unit cost low." },
    { name: "Invitations", weight: 2, rationale: "Digital invitations keep this near-zero." },
    { name: "Supplies & misc", weight: 5, rationale: "Crockery rentals, candles, serveware and odds and ends." },
    { name: "Contingency reserve", weight: 3, rationale: "Buffer for last-minute additions and overruns.", isContingency: true },
  ],
  anniversary: [
    { name: "Dinner & beverages", weight: 34, rationale: "A memorable meal is the centrepiece of an anniversary celebration." },
    { name: "Venue", weight: 20, rationale: "Restaurant private section, rooftop or resort day-pass." },
    { name: "Decoration & flowers", weight: 14, rationale: "Tablescape, fresh flowers and candlelight." },
    { name: "Photography", weight: 10, rationale: "A short couple shoot or event coverage." },
    { name: "Entertainment", weight: 9, rationale: "Live acoustic music or a curated playlist setup." },
    { name: "Gift & surprises", weight: 8, rationale: "Keepsake gift, custom cake or surprise element." },
    { name: "Transport", weight: 2, rationale: "A comfortable pickup and drop for the evening." },
    { name: "Contingency reserve", weight: 3, rationale: "Small buffer for the unplanned.", isContingency: true },
  ],
  college: [
    { name: "Venue, stage & AV", weight: 26, rationale: "Auditorium/ground, sound, lighting and screens dominate event-day costs." },
    { name: "Food & beverages", weight: 16, rationale: "Stalls or boxed meals sized to registrations." },
    { name: "Marketing & publicity", weight: 10, rationale: "Posters, social promos and campus outreach." },
    { name: "Prizes & goodies", weight: 10, rationale: "Certificates, trophies and participant kits." },
    { name: "Decor", weight: 8, rationale: "Entrance, stage backdrop and photo corner." },
    { name: "Logistics & volunteers", weight: 8, rationale: "Radios, badges, water, first-aid and volunteer supplies." },
    { name: "Contingency reserve", weight: 4, rationale: "Colleges rarely approve extras mid-event — keep a buffer.", isContingency: true },
    { name: "Guest & travel", weight: 18, rationale: "Honorarium, travel and stay for invited guests and judges." },
  ],
  community: [
    { name: "Venue & permissions", weight: 22, rationale: "Ground or community-hall booking plus police/municipal permissions where required." },
    { name: "Food & beverages", weight: 30, rationale: "Community catering or stalls; per-head pricing controls this closely." },
    { name: "Equipment & supplies", weight: 12, rationale: "Sound, chairs, tents, generators and crockery rentals." },
    { name: "Programs & activities", weight: 10, rationale: "Cultural programs, games or competitions for residents." },
    { name: "Publicity", weight: 8, rationale: "Banners, WhatsApp groups and society notices." },
    { name: "Decor", weight: 6, rationale: "Simple entrance and stage dressing." },
    { name: "Transport", weight: 6, rationale: "Moving equipment and supplies to the venue." },
    { name: "First-aid & safety", weight: 3, rationale: "First-aid station, fire safety basics and volunteer briefing." },
    { name: "Contingency reserve", weight: 3, rationale: "Buffer for weather moves or equipment failure.", isContingency: true },
  ],
  other: [
    { name: "Venue & setup", weight: 22, rationale: "Space rental plus basic setup." },
    { name: "Food & beverages", weight: 28, rationale: "The most reliable happiness-per-rupee at any gathering." },
    { name: "Decoration", weight: 14, rationale: "Keep it simple and photogenic." },
    { name: "Entertainment", weight: 14, rationale: "Music and activities that match the crowd." },
    { name: "Supplies & logistics", weight: 9, rationale: "Rentals, transport and sundries." },
    { name: "Invitations", weight: 3, rationale: "Digital-first invites." },
    { name: "Contingency reserve", weight: 10, rationale: "With a custom event, uncertainty is higher — hold a larger buffer.", isContingency: true },
  ],
};

const TASK_TEMPLATES: Record<string, TaskTemplate[]> = {
  wedding: [
    { title: "Book venue & finalize date", description: "Shortlist 3 venues, compare packages and inclusions, and lock the date with an advance.", dueDaysBefore: 180, priority: "high", category: "Venue" },
    { title: "Book caterer after menu tasting", description: "Taste 2-3 caterers, compare per-head rates and confirm service staff counts.", dueDaysBefore: 150, priority: "high", category: "Catering", dependsOn: "Book venue & finalize date" },
    { title: "Book photographer & videographer", description: "Check full galleries, hours covered and delivery timelines before booking.", dueDaysBefore: 120, priority: "high", category: "Photography" },
    { title: "Send save-the-dates", description: "Digital save-the-dates to close family and out-of-town guests.", dueDaysBefore: 120, priority: "medium", category: "Invitations", dependsOn: "Book venue & finalize date" },
    { title: "Order attire & book grooming", description: "Outfits need 2-3 fittings; book the tailor or store slot early.", dueDaysBefore: 90, priority: "medium", category: "Attire" },
    { title: "Plan decoration theme & book decorator", description: "Share your palette and venue photos with the decorator; confirm setup timings.", dueDaysBefore: 60, priority: "medium", category: "Decoration" },
    { title: "Send formal invitations", description: "Collect addresses, send printed/digital invites and start tracking RSVPs.", dueDaysBefore: 45, priority: "high", category: "Invitations" },
    { title: "Confirm menu & dietary needs", description: "Finalize the menu with Jain/vegan/allergy counters and per-head counts.", dueDaysBefore: 30, priority: "high", category: "Catering" },
    { title: "Book guest transport", description: "Arrange pickups, drops and the couple's entry vehicle.", dueDaysBefore: 30, priority: "medium", category: "Transport" },
    { title: "Make final vendor payments & share schedule", description: "Circulate a minute-by-minute event-day schedule to all booked vendors.", dueDaysBefore: 14, priority: "high", category: "Planning" },
    { title: "Reconfirm every vendor", description: "One confirmation call each: arrival times, contacts and balance dues.", dueDaysBefore: 7, priority: "high", category: "Planning" },
    { title: "Prep emergency kit & contingency cash", description: "Medicines, safety pins, extension boards, printed vendor list and cash reserve.", dueDaysBefore: 3, priority: "medium", category: "Planning" },
  ],
  birthday: [
    { title: "Book venue or confirm home setup", description: "Check capacity, food policy and timings before paying the advance.", dueDaysBefore: 45, priority: "high", category: "Venue" },
    { title: "Decide theme & order supplies", description: "Lock the theme so decoration, cake and return gifts can match.", dueDaysBefore: 30, priority: "medium", category: "Decoration" },
    { title: "Book caterer & cake", description: "Confirm per-head menu, cake flavour and delivery time.", dueDaysBefore: 30, priority: "high", category: "Catering", dependsOn: "Book venue or confirm home setup" },
    { title: "Send invitations", description: "Digital invites with RSVP tracking; include end time for parents.", dueDaysBefore: 21, priority: "high", category: "Invitations" },
    { title: "Plan games & entertainment", description: "Age-appropriate games, prizes and a simple run-of-show.", dueDaysBefore: 21, priority: "medium", category: "Entertainment" },
    { title: "Buy return gifts", description: "Order in bulk online to keep the per-unit cost low.", dueDaysBefore: 10, priority: "medium", category: "Supplies" },
    { title: "Confirm final guest count", description: "Chase pending RSVPs and update catering numbers.", dueDaysBefore: 5, priority: "high", category: "Planning" },
    { title: "Decorate & complete setup", description: "Backdrop, balloons, table setup and a sound check.", dueDaysBefore: 1, priority: "high", category: "Decoration" },
  ],
  anniversary: [
    { title: "Choose venue or restaurant", description: "Reserve a private section or rooftop; confirm deposit and cancellation terms.", dueDaysBefore: 45, priority: "high", category: "Venue" },
    { title: "Plan the menu or tasting", description: "Pick courses, dietary options and a celebration dessert.", dueDaysBefore: 30, priority: "high", category: "Catering", dependsOn: "Choose venue or restaurant" },
    { title: "Send invitations", description: "Keep it intimate — a warm digital note works.", dueDaysBefore: 21, priority: "medium", category: "Invitations" },
    { title: "Order flowers & cake", description: "Book the florist with delivery to venue and order the cake.", dueDaysBefore: 14, priority: "medium", category: "Decoration" },
    { title: "Prepare music & playlist", description: "Curate songs from your years together, or book an acoustic artist.", dueDaysBefore: 14, priority: "low", category: "Entertainment" },
    { title: "Plan a surprise or toast", description: "A short photo montage, letters, or a toast moment.", dueDaysBefore: 10, priority: "medium", category: "Planning" },
    { title: "Confirm bookings & headcount", description: "Reconfirm venue, cake delivery and final covers.", dueDaysBefore: 7, priority: "high", category: "Planning" },
  ],
  college: [
    { title: "Get approvals & permits", description: "Faculty/committee approval, campus permissions and any police intimation.", dueDaysBefore: 60, priority: "high", category: "Planning" },
    { title: "Book venue, stage & AV", description: "Confirm ground/auditorium, sound, lights, screens and backup power.", dueDaysBefore: 45, priority: "high", category: "Venue", dependsOn: "Get approvals & permits" },
    { title: "Invite chief guest & judges", description: "Send formal invites and confirm travel needs.", dueDaysBefore: 40, priority: "high", category: "Programs" },
    { title: "Sign off budget & sponsorships", description: "Get the budget approved; approach sponsors with a deck.", dueDaysBefore: 30, priority: "high", category: "Planning" },
    { title: "Run the publicity campaign", description: "Posters, class announcements and daily social countdowns.", dueDaysBefore: 30, priority: "medium", category: "Marketing" },
    { title: "Open registrations", description: "Registration desk plan, forms and payment collection.", dueDaysBefore: 21, priority: "medium", category: "Logistics" },
    { title: "Order prizes & certificates", description: "Printing takes longer than expected — order early.", dueDaysBefore: 14, priority: "medium", category: "Supplies" },
    { title: "Brief volunteers & assign zones", description: "Share the run-of-show, zone map and escalation contacts.", dueDaysBefore: 7, priority: "high", category: "Logistics" },
    { title: "Setup & technical rehearsal", description: "Stage setup, mic/sound test and a full walk-through.", dueDaysBefore: 2, priority: "high", category: "Logistics" },
  ],
  community: [
    { title: "Reserve ground or community hall", description: "Confirm capacity, power, water and washroom access.", dueDaysBefore: 60, priority: "high", category: "Venue" },
    { title: "File permissions & police intimation", description: "Municipal/society approvals and any loudspeaker permissions.", dueDaysBefore: 45, priority: "high", category: "Planning", dependsOn: "Reserve ground or community hall" },
    { title: "Plan food arrangements", description: "Decide caterer vs stalls; estimate per-head costs and service style.", dueDaysBefore: 35, priority: "high", category: "Catering" },
    { title: "Recruit & organize volunteers", description: "Roster by zone: registration, food, safety, cleanup.", dueDaysBefore: 30, priority: "medium", category: "Volunteers" },
    { title: "Arrange equipment & supplies", description: "Sound, chairs, tents, generator and crockery rentals.", dueDaysBefore: 21, priority: "high", category: "Logistics" },
    { title: "Publicity in the neighbourhood", description: "Banners, society WhatsApp groups and notice boards.", dueDaysBefore: 21, priority: "medium", category: "Publicity" },
    { title: "Prepare safety & first-aid plan", description: "First-aid station, emergency contacts and fire-safety basics.", dueDaysBefore: 14, priority: "high", category: "Planning" },
    { title: "Setup & seating", description: "Stage, seating, signposting and accessibility access.", dueDaysBefore: 2, priority: "high", category: "Logistics" },
    { title: "Cleanup roster & closing", description: "Assign cleanup shifts and waste segregation.", dueDaysBefore: 1, priority: "medium", category: "Logistics" },
  ],
  other: [
    { title: "Define event goal & scope", description: "Write down the purpose, vibe and must-haves in one paragraph.", dueDaysBefore: 60, priority: "high", category: "Planning" },
    { title: "Book venue", description: "Compare 2-3 options on capacity, food policy and cost.", dueDaysBefore: 45, priority: "high", category: "Venue", dependsOn: "Define event goal & scope" },
    { title: "Plan food & drinks", description: "Choose menu style: plated, buffet or stations.", dueDaysBefore: 30, priority: "high", category: "Catering" },
    { title: "Send invitations", description: "Digital invites with an RSVP deadline.", dueDaysBefore: 21, priority: "medium", category: "Invitations" },
    { title: "Arrange decor & music", description: "Simple decor and a playlist or small act.", dueDaysBefore: 14, priority: "medium", category: "Decoration" },
    { title: "Confirm headcount & vendors", description: "Final numbers to caterer and reconfirm every booking.", dueDaysBefore: 7, priority: "high", category: "Planning" },
  ],
};

const VENDOR_TEMPLATES: Record<string, VendorTemplate[]> = {
  wedding: [
    { serviceType: "Venue", screeningQuestions: ["What is included in the rental — chairs, tables, power, backup generator, cleanup?", "What are the cancellation and refund terms?", "Are there overtime, noise-restriction or corkage charges?"] },
    { serviceType: "Catering", screeningQuestions: ["What are the per-head rate and minimum billing?", "Can you cover Jain, vegan and allergy requirements with separate counters?", "Are setup, service staff and cleanup included?"] },
    { serviceType: "Photography", screeningQuestions: ["How many hours are covered and what does overtime cost?", "When will edited photos and the film be delivered?", "May I see a complete recent event gallery, not just highlights?"] },
    { serviceType: "Decoration", screeningQuestions: ["Is setup and teardown included in the quote?", "What is the substitute plan if specific flowers are unavailable?", "Can you hold scope within a fixed cap?"] },
    { serviceType: "Entertainment", screeningQuestions: ["What is the set duration and break structure?", "Which equipment do you bring and what must the venue provide?", "What advance and cancellation terms apply?"] },
    { serviceType: "Transport", screeningQuestions: ["How many vehicles and seats are included?", "Is waiting time billed separately?", "Are drivers briefed on the venue route and timings?"] },
  ],
  birthday: [
    { serviceType: "Venue", screeningQuestions: ["What is the capacity and seating layout?", "Can outside food/cake be brought in?", "What are setup and cleanup timings?"] },
    { serviceType: "Catering & cake", screeningQuestions: ["What are the per-head and minimum-billing rates?", "Is the cake included or billed separately?", "How are headcount changes close to the date handled?"] },
    { serviceType: "Decoration", screeningQuestions: ["Is the theme backdrop custom or standard?", "Is teardown included?", "What is the total with balloons, backdrop and table styling?"] },
    { serviceType: "Entertainment", screeningQuestions: ["What is the duration and age suitability?", "What space and power do you need?", "What happens if the event runs late?"] },
    { serviceType: "Photography", screeningQuestions: ["How many hours are covered?", "When will photos be delivered?", "Is a same-day teaser included?"] },
  ],
  anniversary: [
    { serviceType: "Venue / dining", screeningQuestions: ["Is the private section exclusive during our slot?", "What is the deposit and cancellation policy?", "Can dietary needs be accommodated?"] },
    { serviceType: "Photography", screeningQuestions: ["Is a short couple shoot included?", "What is the delivery timeline?", "May I see full recent galleries?"] },
    { serviceType: "Decoration", screeningQuestions: ["What is included in the tablescape quote?", "Are fresh flowers guaranteed or seasonal?", "Is setup before guest arrival included?"] },
    { serviceType: "Entertainment", screeningQuestions: ["What is the set length?", "What equipment is provided?", "What are the booking terms?"] },
  ],
  college: [
    { serviceType: "Venue & AV", screeningQuestions: ["What AV equipment is included and what needs rental?", "Is technician support available on event day?", "What are the overtime charges?"] },
    { serviceType: "Catering", screeningQuestions: ["What is the per-head rate for the expected registration count?", "Is drinking water and service staff included?", "How is leftover food handled?"] },
    { serviceType: "Printing & publicity", screeningQuestions: ["What are rates and turnaround times for posters and banners?", "Is design support included?", "What file formats do you need?"] },
    { serviceType: "Supplies", screeningQuestions: ["What are rates for badges, radios and volunteer kits?", "Is same-day replacement available?", "Is there a security deposit?"] },
  ],
  community: [
    { serviceType: "Venue & permissions", screeningQuestions: ["What permissions are needed and who files them?", "Is parking and accessibility available?", "What are the noise and time restrictions?"] },
    { serviceType: "Catering", screeningQuestions: ["What per-head rates apply at community scale?", "Can you serve in multiple shifts?", "How is food safety and leftover handling managed?"] },
    { serviceType: "Equipment rental", screeningQuestions: ["What are rates for sound, chairs, tents and generator?", "Is setup, operation and teardown included?", "What is the replacement policy for damage?"] },
    { serviceType: "Transport", screeningQuestions: ["Can you move equipment the evening before?", "What vehicle sizes are available?", "What are loading/unloading charges?"] },
  ],
  other: [
    { serviceType: "Venue", screeningQuestions: ["What is included and what are the restrictions?", "What are deposit and cancellation terms?", "Is parking and accessibility available?"] },
    { serviceType: "Catering", screeningQuestions: ["What are the per-head and minimum rates?", "Can dietary needs be covered?", "Is service staff included?"] },
    { serviceType: "Decoration", screeningQuestions: ["What is included in the quote?", "Is teardown included?", "Can you work to a fixed cap?"] },
    { serviceType: "Entertainment", screeningQuestions: ["What is the set duration?", "What equipment do you bring?", "What are booking terms?"] },
  ],
};

function buildCategories(brief: EventBrief): CategoryTemplate[] {
  const cats = (BUDGET_TEMPLATES[brief.type] ?? BUDGET_TEMPLATES.other).map((c) => ({ ...c }));
  const isOutdoor = brief.venueType === "outdoor" || brief.venueType === "mixed";
  if (isOutdoor) {
    const contingency = cats.find((c) => c.isContingency);
    const donor = cats.find((c) => c.name.toLowerCase().includes("decor"));
    if (contingency && donor && donor.weight > 4) {
      donor.weight -= 2;
      contingency.weight += 2;
      contingency.rationale +=
        " Increased because an outdoor setting needs a weather contingency (tenting, shifting indoors).";
    }
  }
  if (brief.guestCount >= 200) {
    const catering = cats.find((c) => c.name.toLowerCase().includes("catering") || c.name.toLowerCase().includes("food"));
    const venue = cats.find((c) => c.name.toLowerCase().includes("venue"));
    if (catering && venue && venue.weight > 4) {
      venue.weight -= 2;
      catering.weight += 2;
      catering.rationale += ` Weight increased because ${brief.guestCount} guests push food costs up faster than fixed venue costs.`;
    }
  }
  return cats;
}

function scaleTasksForShortRunway(tasks: TaskTemplate[], daysUntil: number): TaskTemplate[] {
  if (daysUntil >= 21 || daysUntil <= 0) return tasks;
  const maxDue = Math.max(1, daysUntil - 1);
  const longest = Math.max(...tasks.map((t) => t.dueDaysBefore));
  return tasks.map((t) => ({
    ...t,
    dueDaysBefore: Math.max(0, Math.round((t.dueDaysBefore / longest) * maxDue)),
  }));
}

function buildIdeas(brief: EventBrief, perGuestDisplay: string): PlanDraft["ideas"] {
  const outdoor = brief.venueType === "outdoor" || brief.venueType === "mixed";
  const ideas: PlanDraft["ideas"] = [];
  const push = (
    category: string,
    title: string,
    explanation: string,
    costImpact: "low" | "medium" | "high",
    lowerCostAlternative?: string,
  ) => ideas.push({ category, title, explanation, costImpact, lowerCostAlternative });

  if (brief.type === "wedding") {
    push("Theme", "Golden-hour garden palette", "Warm marigold and ivory tones photograph beautifully in evening light and work indoors too.", "medium", "Fabric drapes and marigold strings instead of imported florals.");
    push("Decor", "Entrance arch with local flowers", "Local seasonal blooms cost a fraction of exotic imports and look fresher.", "low", "A single statement arch plus simple aisle markers.");
    push("Food", "Live counter + shared platters", "One or two live counters (chaat, kebabs) create a memorable moment while shared platters control per-head cost across your " + brief.guestCount + " guests.", "medium", "Reduce to one live counter and a simplified dessert table.");
    push("Activity", "Couple-story photo wall", "Prints of your journey double as decor and conversation starters.", "low", "Print at a local lab instead of a professional service.");
    push("Cost saver", "Weekday or off-season date", "Venue rates drop 20-40% on weekdays and non-peak months — the single biggest saving lever.", "low");
  } else if (brief.type === "birthday") {
    push("Theme", "Pick-one-colour palette", "A single bold colour plus neutrals looks intentional and simplifies every purchase.", "low", "Use paper goods and balloons in the palette rather than a custom backdrop.");
    push("Decor", "Photo-worthy dessert table", "The cake table styled with 3-4 props becomes the room's centrepiece.", "medium", "Rent props instead of buying; reuse home items.");
    push("Food", "Finger food + one showstopper cake", "Bite-sized food suits mingling and controls waste at " + brief.guestCount + " guests.", "medium", "Order a half-sheet cake plus homemade cupcakes.");
    push("Activity", "Game station circuit", "3-4 self-run stations (ring toss, photo booth, quiz) keep all ages engaged without a host.", "low", "Print game boards yourself; use household items.");
    push("Cost saver", "Home or community-hall setup", `At roughly ${perGuestDisplay} per guest of venue spend, a well-styled home setup can redirect that budget to food and fun.`, "low");
  } else if (brief.type === "anniversary") {
    push("Theme", "'Through the years' tablescape", "Numbered table markers or photo cards from each year spark conversation.", "low", "Print photos at home and use simple frames.");
    push("Decor", "Candlelight and greenery", "Candles plus eucalyptus or ferns feel romantic at a low cost.", "low", "Use LED candles where venue rules prohibit flames.");
    push("Food", "Recreate your first meal", "Re-serving the first meal you shared (or its restaurant) makes the evening personal.", "medium", "Cook the signature dish at home with a caterer for sides.");
    push("Activity", "Renewal of vows or letter reading", "A two-minute ritual gives the evening its emotional peak.", "low");
    push("Cost saver", "Off-peak evening slot", "Weeknight private-dining minimums are usually lower.", "low");
  } else if (brief.type === "college") {
    push("Theme", "Festival-of-rooms format", "Multiple themed zones let more clubs participate and spread footfall.", "medium", "Reuse last year's banners with fresh paint.");
    push("Programs", "Inter-department competition ladder", "Structured brackets keep audiences engaged all day.", "low", "Limit to 3 marquee events instead of many small ones.");
    push("Food", "Food-stall row", "Vendor stalls shift food cost risk away from the budget via revenue share.", "low", "Invite campus-adjacent vendors with their own setup.");
    push("Publicity", "Countdown reel series", "Short daily reels outperform static posters for student reach.", "low");
    push("Cost saver", "Sponsor-covered prizes", "Local businesses often fund prizes in exchange for logo placement.", "low");
  } else if (brief.type === "community") {
    push("Theme", "Neighbourhood talent evening", "Residents perform — zero artist cost and high belonging.", "low", "Open the mic to registrations instead of curating.");
    push("Food", "Potluck + one catered dish", "Households bring signature dishes; the committee caters one crowd-pleaser.", "low", "Fully potluck with committee-supplied beverages.");
    push("Programs", "Kids' games corner", "Simple races and crafts keep families at the event longer.", "low", "Volunteer-run stations with donated supplies.");
    push("Logistics", "Buddy system for safety", "Pair volunteers per zone with a shared radio or group chat.", "low");
    push("Cost saver", "Society amenities first", "Use the community's own tables, chairs and sound before renting.", "low");
  } else {
    push("Theme", "Signature colour moment", "One strong colour repeated across invites, decor and cake reads as designed.", "low");
    push("Food", "Grazing table", "A spread-style table encourages mingling and simplifies service.", "medium", "Cheese-and-fruit board made at home.");
    push("Activity", "Memory jar station", "Guests drop written memories or wishes — a keepsake after the event.", "low");
    push("Cost saver", "Borrow before renting", "Sourcing speakers, games and serveware from friends first cuts rental lines.", "low");
  }

  if (outdoor) {
    push("Logistics", "Weather-ready layout", "Plan tented cover or an indoor fallback for " + (brief.city || "your venue") + " weather; confirm the vendor's rain policy in writing.", "medium", "Rent umbrellas and tarpaulins locally as a stopgap.");
  }
  if (brief.accessibilityNeeds.length > 0) {
    push("Logistics", "Accessibility-first layout", `Plan for: ${brief.accessibilityNeeds.join(", ")}. Confirm ramp access, seating and washroom access with the venue in advance.`, "medium");
  }
  if (brief.style) {
    push("Theme", `Style note: ${brief.style}`, `Your stated style — "${brief.style}" — is used as the north star for decor, menu and music choices.`, "low");
  }
  return ideas.slice(0, 10);
}

function buildRisks(brief: EventBrief): PlanDraft["risks"] {
  const risks: PlanDraft["risks"] = [];
  const push = (risk: string, mitigation: string, category: string) =>
    risks.push({ risk, mitigation, category });

  if (brief.venueType === "outdoor" || brief.venueType === "mixed") {
    push(
      "Rain or extreme weather on the day",
      "Book a tented cover or indoor fallback now; confirm the vendor's weather policy in writing and decide a go/no-go time (e.g. 48 hours before).",
      "Weather",
    );
  }
  push(
    "Guest count swings after catering is confirmed",
    "Agree a final-count deadline with the caterer (typically 5-7 days out) and a +/-10% tolerance band in the contract.",
    "Guests",
  );
  push(
    "A key vendor cancels or no-shows",
    "Take written confirmations with cancellation clauses, keep a backup contact per critical category, and avoid full advance payments.",
    "Vendors",
  );
  push(
    "Budget overrun in the final week",
    "Track actuals in this plan weekly; protect the contingency reserve and pre-agree what gets cut first if quotes come in high.",
    "Budget",
  );
  if (brief.dietaryNeeds.length > 0) {
    push(
      `Dietary needs missed at service (${brief.dietaryNeeds.join(", ")})`,
      "Share the dietary matrix with the caterer in writing, label counters at the event, and assign one person to check the buffet before service.",
      "Food",
    );
  }
  if (brief.accessibilityNeeds.length > 0) {
    push(
      `Access needs not met at the venue (${brief.accessibilityNeeds.join(", ")})`,
      "Confirm ramp/route/seating specifics with the venue in writing and walk the layout yourself before the day.",
      "Accessibility",
    );
  }
  return risks.slice(0, 8);
}

export function buildTemplateDraft(brief: EventBrief, today: string): PlanDraft {
  const templates = BUDGET_TEMPLATES[brief.type] ? brief.type : "other";
  let tasks = TASK_TEMPLATES[templates] ?? TASK_TEMPLATES.other;
  const daysUntil = Math.max(
    0,
    Math.round((Date.parse(brief.eventDate + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86_400_000),
  );
  tasks = scaleTasksForShortRunway(tasks, daysUntil);
  const budgetPerGuestMinor = Math.round(brief.totalBudgetMinor / Math.max(1, brief.guestCount));
  const perGuestMajor = formatMoney(budgetPerGuestMinor, brief.currency);
  const budgetDisplay = formatMoney(brief.totalBudgetMinor, brief.currency);

  const assumptions: string[] = [
    `All amounts are planning estimates based on typical allocations — not vendor quotes. Confirm every price with real suppliers.`,
  ];
  if (brief.city) assumptions.push(`Assumes supplier availability around ${brief.city}; adjust for your exact location.`);
  else assumptions.push("City was not specified — the plan assumes a metro-area market; adjust for your location.");
  if (daysUntil < 21 && daysUntil >= 0)
    assumptions.push("Compressed schedule: the event is under three weeks away, so tasks are re-sequenced for the short runway.");
  if (brief.venueType === "outdoor" || brief.venueType === "mixed")
    assumptions.push("Outdoor setting: budget and tasks include weather contingency.");
  if (!brief.style) assumptions.push("Style was left open — content assumes a warm, family-friendly vibe.");

  const contingency = buildCategories(brief).find((c) => c.isContingency);
  const summary = `${brief.name || "Your event"} — ${brief.type} for ${brief.guestCount} guests${
    brief.city ? ` in ${brief.city}` : ""
  } on ${formatDisplayDate(brief.eventDate)}. The ${budgetDisplay} budget is structured with the largest shares going to ${
    BUDGET_TEMPLATES[templates]
      .slice()
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 2)
      .map((c) => c.name.toLowerCase())
      .join(" and ")
  }${contingency ? `, with a ${contingency.weight}% contingency reserve` : ""}. ${tasks.length} dated tasks sequence the work from today to event day.`;

  return {
    summary,
    assumptions,
    budgetCategories: buildCategories(brief).map((c) => ({
      name: c.name,
      weight: c.weight,
      rationale: c.rationale,
      isContingency: Boolean(c.isContingency),
    })),
    tasks: tasks.map((t) => ({
      title: t.title,
      description: t.description,
      dueDaysBefore: t.dueDaysBefore,
      priority: t.priority,
      category: t.category,
      dependencies: t.dependsOn ? [t.dependsOn] : [],
    })),
    vendorCategories: VENDOR_TEMPLATES[templates] ?? VENDOR_TEMPLATES.other,
    ideas: buildIdeas(brief, perGuestMajor),
    risks: buildRisks(brief),
    nextActions: [
      "Confirm the date, rough guest count and total budget with everyone who co-decides.",
      tasks[0] ? `Start with: ${tasks[0].title}.` : "Shortlist venues this week.",
      "Record real quotes in the Vendors tab as you collect them — replace estimates with facts.",
    ],
  };
}
