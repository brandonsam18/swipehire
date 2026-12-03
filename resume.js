// Resume matching: finds skills in the player's resume and scores how well a
// posting fits them. Postings only have a title, field, roles, and places (no
// full description), so a score combines: skills the job title points to (up
// to 50), how much of the resume is in the posting's field (up to 40), and
// the location (10).
import { STATE_NAMES } from "./locations.js";

// Each skill: how it appears in a resume (`resume`), which job titles call for
// it (`title`), and the field it belongs to (see fields.js).
export const SKILLS = [
  // Computing & data
  { id: "python", name: "Python", field: "computing", resume: /\bpython\b/, title: /software|developer|data|machine learning|\bml\b|\bai\b|backend|automation|python/ },
  { id: "java", name: "Java", field: "computing", resume: /\bjava\b(?!script)/, title: /software|developer|backend|java\b|android/ },
  { id: "javascript", name: "JavaScript", field: "computing", resume: /javascript|typescript|\breact\b|node\.?js/, title: /front[- ]?end|web|full[- ]?stack|software|javascript|react/ },
  { id: "c-plus-plus", name: "C/C++", field: "computing", resume: /\bc\+\+|\bc\/c\+\+|\bc programming\b|\bc\b(?=,|\s+and\b)/, title: /software|embedded|firmware|systems|c\+\+|game/ },
  { id: "sql", name: "SQL", field: "computing", resume: /\bsql\b|mysql|postgres|database/, title: /data|analyst|analytics|database|business intelligence|sql/ },
  { id: "web", name: "Web development", field: "computing", resume: /html|css|web development|front[- ]?end/, title: /front[- ]?end|web|full[- ]?stack|ui\b/ },
  { id: "cloud", name: "Cloud", field: "computing", resume: /\baws\b|azure|google cloud|\bgcp\b|docker|kubernetes/, title: /cloud|devops|infrastructure|platform|site reliability/ },
  { id: "machine-learning", name: "Machine learning", field: "computing", resume: /machine learning|deep learning|pytorch|tensorflow|scikit|\bnlp\b|computer vision/, title: /machine learning|\bml\b|\bai\b|data scien|research/ },
  { id: "data-analysis", name: "Data analysis", field: "computing", resume: /data analy|data visuali|tableau|power bi|pandas|analytics/, title: /data|analyst|analytics|business intelligence|insights/ },
  { id: "statistics", name: "Statistics", field: "science", resume: /statistic|\bspss\b|\bstata\b|\br\b(?= programming|,)|regression/, title: /statistic|data|analyst|research|quant/ },
  { id: "cybersecurity", name: "Cybersecurity", field: "computing", resume: /cyber|security|penetration|network security/, title: /security|cyber/ },

  // Business & finance
  { id: "excel", name: "Excel", field: "business", resume: /\bexcel\b|spreadsheet|vlookup|pivot table/, title: /analyst|finance|accounting|operations|business|data/ },
  { id: "accounting", name: "Accounting", field: "business", resume: /accounting|bookkeeping|quickbooks|\bgaap\b|audit/, title: /account|audit|tax|finance/ },
  { id: "finance", name: "Finance", field: "business", resume: /finance|financial|valuation|investment|bloomberg/, title: /financ|investment|banking|wealth|treasury|quant/ },
  { id: "consulting", name: "Consulting", field: "business", resume: /consult|case competition|strategy/, title: /consult|strategy|advisory/ },
  { id: "operations", name: "Operations", field: "business", resume: /operations|supply chain|logistics|inventory/, title: /operation|supply chain|logistics|procurement/ },
  { id: "sales", name: "Sales", field: "business", resume: /\bsales\b|business development|customer relation|\bcrm\b|salesforce/, title: /sales|business development|account (manager|executive)|customer/ },
  { id: "human-resources", name: "Human resources", field: "business", resume: /human resources|\bhr\b|recruit|onboarding/, title: /human resources|\bhr\b|recruit|talent|people/ },
  { id: "project-management", name: "Project management", field: "business", resume: /project management|scrum|agile|jira/, title: /project|program|product manag|coordinator/ },

  // Marketing & communications
  { id: "marketing", name: "Marketing", field: "marketing", resume: /marketing|campaign|brand/, title: /marketing|brand|campaign|growth/ },
  { id: "social-media", name: "Social media", field: "marketing", resume: /social media|instagram|tiktok|content creation/, title: /social media|content|digital marketing|community/ },
  { id: "writing", name: "Writing", field: "marketing", resume: /writing|copywriting|journalism|editor|blog/, title: /writ|editor|content|communications|journalis|copy/ },
  { id: "public-relations", name: "Public relations", field: "marketing", resume: /public relations|\bpr\b|press release|media relations/, title: /public relations|\bpr\b|communications|media/ },

  // Arts & design
  { id: "graphic-design", name: "Graphic design", field: "arts", resume: /graphic design|photoshop|illustrator|indesign|adobe creative/, title: /design|graphic|creative|visual/ },
  { id: "ux-design", name: "UX design", field: "arts", resume: /\bux\b|user experience|figma|wireframe|prototyp/, title: /\bux\b|user experience|product design|ui\b|design/ },
  { id: "video", name: "Video & photo", field: "arts", resume: /video editing|premiere|final cut|photograph|after effects/, title: /video|photo|film|media|production/ },

  // Healthcare
  { id: "patient-care", name: "Patient care", field: "healthcare", resume: /patient|nursing|\bcna\b|clinical|hospital/, title: /patient|nurs|clinical|care|health|medical/ },
  { id: "cpr", name: "CPR / First aid", field: "healthcare", resume: /\bcpr\b|first aid|\bbls\b|\bemt\b/, title: /nurs|patient|care|clinical|emt|health/ },
  { id: "public-health", name: "Public health", field: "healthcare", resume: /public health|epidemiolog|health policy|community health/, title: /public health|health|epidemiolog|community/ },

  // Science & research
  { id: "lab-research", name: "Lab research", field: "science", resume: /laboratory|\blab\b|pcr|cell culture|assay|research assistant/, title: /research|lab|scien|r&d|chemist|biolog/ },
  { id: "chemistry", name: "Chemistry", field: "science", resume: /chemistry|chemical|organic|analytical chem/, title: /chemi|lab|material|process/ },
  { id: "biology", name: "Biology", field: "science", resume: /biology|biotech|genetic|molecular|microbio/, title: /biolog|biotech|life science|research|lab/ },
  { id: "environment", name: "Environmental science", field: "science", resume: /environment|sustainab|ecolog|climate|\bgis\b/, title: /environment|sustainab|ecolog|climate|energy|gis/ },

  // Engineering & manufacturing
  { id: "cad", name: "CAD", field: "engineering", resume: /\bcad\b|solidworks|autocad|catia|fusion 360|creo/, title: /mechanical|design engineer|manufactur|product|cad/ },
  { id: "mechanical", name: "Mechanical engineering", field: "engineering", resume: /mechanical|thermodynamic|fluid|manufacturing/, title: /mechanical|manufactur|aerospace|automotive|production/ },
  { id: "electrical", name: "Electrical engineering", field: "engineering", resume: /electrical|circuit|pcb|signal processing|power systems/, title: /electrical|hardware|circuit|power|electronics/ },
  { id: "embedded", name: "Embedded systems", field: "engineering", resume: /embedded|firmware|microcontroller|arduino|raspberry pi|fpga/, title: /embedded|firmware|hardware|fpga|robot/ },
  { id: "civil", name: "Civil engineering", field: "engineering", resume: /civil|structural|construction|surveying/, title: /civil|structural|construction|transportation/ },

  // Education
  { id: "teaching", name: "Teaching & tutoring", field: "education", resume: /teach|tutor|mentor|curriculum|instruct/, title: /teach|tutor|education|instruct|curriculum|school/ },

  // Law & government
  { id: "legal-research", name: "Legal research", field: "law", resume: /legal|\blaw\b|paralegal|westlaw|lexis/, title: /legal|law|paralegal|compliance/ },
  { id: "policy", name: "Policy", field: "law", resume: /policy|government|legislat|political science/, title: /policy|government|legislat|public affairs/ },

  // Nonprofit & social work
  { id: "community", name: "Community work", field: "social-impact", resume: /volunteer|nonprofit|non-profit|community service|outreach/, title: /nonprofit|community|outreach|volunteer|program/ },

  // Hospitality & travel
  { id: "hospitality", name: "Hospitality", field: "hospitality", resume: /hospitality|hotel|restaurant|event planning|customer service/, title: /hospitality|hotel|event|guest|travel/ },

  // Languages help in many fields.
  { id: "spanish", name: "Spanish", field: null, resume: /spanish|bilingual/, title: /spanish|bilingual/ },
];

const SKILLS_BY_ID = new Map(SKILLS.map((skill) => [skill.id, skill]));
const POINTS = { title: 50, field: 40, location: 10 };
// Matching three skills in the title earns the full title points.
const FULL_TITLE_MATCHES = 3;
const STATE_CODES_BY_NAME = Object.fromEntries(Object.entries(STATE_NAMES).map(([code, name]) => [name.toLowerCase(), code]));

export function emptyResume() {
  return { text: "", fileName: "", added: [], removed: [] };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Ids of the skills found in resume text. */
export function detectSkills(text) {
  const lower = text.toLowerCase();
  return SKILLS.filter((skill) => skill.resume.test(lower)).map((skill) => skill.id);
}

/**
 * The skills matching uses: detected ones the player didn't remove, plus ones
 * they added. Added skills can be from the list or any word or phrase.
 */
export function resumeSkills(resume) {
  const removed = new Set(resume.removed);
  const skills = detectSkills(resume.text)
    .filter((id) => !removed.has(id))
    .map((id) => SKILLS_BY_ID.get(id));
  for (const added of resume.added) {
    if (removed.has(added)) continue;
    const known = SKILLS_BY_ID.get(added);
    if (known && !skills.includes(known)) {
      skills.push(known);
    } else if (!known) {
      skills.push({ id: added, name: added, field: null, title: new RegExp(`\\b${escapeRegExp(added.toLowerCase())}`) });
    }
  }
  return skills;
}

/** The player's two-letter state from a location like "Urbana, IL" or "Illinois", or null. */
export function stateCodeFrom(location = "") {
  const code = location.match(/\b([A-Z]{2})\b/)?.[1];
  if (code && code in STATE_NAMES) return code;
  return STATE_CODES_BY_NAME[location.trim().toLowerCase()] ?? null;
}

/**
 * How well a posting fits the player's skills, from 0 to 100, with the reasons.
 * @param skills from resumeSkills()
 * @param posting needs title, fieldId, stateCodes, and isRemoteUs
 */
export function matchPosting(posting, skills, homeState = null) {
  if (skills.length === 0) return { score: 0, reasons: [] };
  const title = posting.title.toLowerCase();
  const matched = skills.filter((skill) => skill.title.test(title));
  const titlePoints = (POINTS.title * Math.min(matched.length, FULL_TITLE_MATCHES)) / FULL_TITLE_MATCHES;

  // The field share is compared to the resume's strongest field, so a resume focused on one field gets full points there.
  const fieldCounts = new Map();
  for (const skill of skills) if (skill.field) fieldCounts.set(skill.field, (fieldCounts.get(skill.field) ?? 0) + 1);
  const strongest = Math.max(0, ...fieldCounts.values());
  const fieldPoints = strongest ? (POINTS.field * (fieldCounts.get(posting.fieldId) ?? 0)) / strongest : 0;

  const nearby = (homeState && posting.stateCodes?.has(homeState)) || posting.isRemoteUs;
  const locationPoints = nearby ? POINTS.location : 0;

  const reasons = matched.slice(0, 3).map((skill) => skill.name);
  if (locationPoints && homeState && posting.stateCodes?.has(homeState)) reasons.push(`in ${homeState}`);
  else if (locationPoints) reasons.push("remote");
  return { score: Math.round(titlePoints + fieldPoints + locationPoints), reasons };
}
