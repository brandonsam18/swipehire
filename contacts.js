// Contacts: people the player knows at companies, so a posting can point out
// someone to ask for a referral. Each is { name, company, how, addedAt }.
import { companyKey } from "./own-postings.js";

export const MAX_CONTACTS = 200;
export const MAX_LENGTHS = { name: 60, company: 80, how: 100 };
const MAX_SUGGESTIONS = 8;
const PERSON_TITLE = /^(dr|prof|professor|mr|mrs|ms|mx)\b/i;

const clean = (text, limit) => text.trim().replace(/\s+/g, " ").slice(0, limit).trim();
// Names with nothing left to compare, like "The Company" or "任天堂", are compared as typed.
const keyOf = (company) => companyKey(company) || company.trim().toLowerCase();

/** Whether two names are the same company. Only whole names match, so knowing someone at "General" isn't knowing them at General Motors. */
export function isSameCompany(a, b) {
  return keyOf(a) === keyOf(b);
}

/**
 * Checks the contact form: { details } to save, or the { error } to show under `input`.
 * @param ownId the contact being edited, if any
 */
export function checkContact(form, contacts, ownId = null) {
  const details = Object.fromEntries(Object.entries(MAX_LENGTHS).map(([field, limit]) => [field, clean(form[field], limit)]));
  if (!details.name) return { error: "Enter their name.", input: "name" };
  if (!details.company) return { error: "Enter the company they work at.", input: "company" };
  const repeated = Object.entries(contacts).some(
    ([id, contact]) => id !== ownId && contact.name.toLowerCase() === details.name.toLowerCase() && isSameCompany(contact.company, details.company),
  );
  if (repeated) return { error: `${details.name} at ${details.company} is already in your contacts.`, input: "name" };
  if (!ownId && Object.keys(contacts).length >= MAX_CONTACTS) return { error: `You can keep up to ${MAX_CONTACTS} contacts. Delete one to add another.`, input: "name" };
  return { details };
}

/** Every contact as { id, ...contact }, by name. */
export function sortedContacts(contacts) {
  return Object.entries(contacts)
    .map(([id, contact]) => ({ id, ...contact }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The contacts at a company, by name. */
export function contactsAt(contacts, company) {
  return sortedContacts(contacts).filter((contact) => isSameCompany(contact.company, company));
}

/** "Maya" for "Maya Chen", but "Dr. Chen" stays whole. */
export function greetingName(name) {
  return PERSON_TITLE.test(name) ? name : name.split(" ")[0];
}

/** "You know Maya", "You know Maya and Sam", or "You know Maya and 2 others". */
export function knowText(people) {
  const [first, second] = people.map((person) => greetingName(person.name));
  if (people.length === 1) return `You know ${first}`;
  return `You know ${first} and ${people.length === 2 ? second : `${people.length - 1} others`}`;
}

/** A short message asking a contact for a referral, for the player to edit and send. */
export function referralMessage(contact, posting, { applied = false, playerName = "" } = {}) {
  const lines = [
    `Hi ${greetingName(contact.name)}, I hope you're doing well!`,
    `${applied ? "I recently applied" : "I'm applying"} for the ${posting.title} position at ${posting.company_name}. Would you be open to referring me, or sharing any advice? I'm happy to send my resume.`,
    posting.url ? `Here's the posting: ${posting.url}` : "",
    playerName ? `Thank you!\n${playerName}` : "Thank you!",
  ];
  return lines.filter(Boolean).join("\n\n");
}

/** Company names containing what's been typed, with ones that start with it first. */
export function suggestCompanies(names, typed) {
  const wanted = typed.trim().toLowerCase();
  if (!wanted) return [];
  const matches = [...new Set(names)].filter((name) => name.toLowerCase().includes(wanted));
  const startsWith = (name) => name.toLowerCase().startsWith(wanted);
  return matches.sort((a, b) => startsWith(b) - startsWith(a) || a.length - b.length || a.localeCompare(b)).slice(0, MAX_SUGGESTIONS);
}
