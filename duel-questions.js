// The questions bosses ask in practice duels, each with a tip for judging your
// own answer. Ids are saved with the player's ratings, so they never change.

const GENERAL = [
  { id: "about-you", text: "Tell me about yourself.", tip: "About a minute: who you are, one thing you've done, and why you're here." },
  { id: "why-company", text: "Why do you want to work at {company}?", anyCompany: "Why do you want to work here? (Pick a company you'd love.)", tip: "Name something specific about them, then connect it to you." },
  { id: "challenge", text: "Tell me about a challenge you overcame.", tip: "Spend most of it on what you did, and end with the result." },
  { id: "teamwork", text: "Tell me about a time you worked on a team.", tip: "Say “I” for your part, not only “we”." },
  { id: "disagreement", text: "Tell me about a time you disagreed with a teammate.", tip: "Show that you listened, and say how it was settled." },
  { id: "mistake", text: "Tell me about a mistake you made.", tip: "Pick a real one, own it, and say what you do differently now." },
  { id: "strength", text: "What's your greatest strength?", tip: "One strength that fits the job, with a quick example to prove it." },
  { id: "weakness", text: "What's a weakness you're working on?", tip: "A real one, and the steps you're taking to improve it." },
  { id: "proud", text: "What are you most proud of?", tip: "Say why it was hard and why it matters to you." },
  { id: "learned-fast", text: "Tell me about a time you had to learn something quickly.", tip: "Explain how you learned it, not only that you did." },
  { id: "deadlines", text: "How do you handle several deadlines at once?", tip: "Describe a real busy week and how you decided what came first." },
  { id: "led", text: "Tell me about a time you took the lead.", tip: "Leading doesn't need a title. Say what changed because of you." },
  { id: "feedback", text: "Tell me about a time you got tough feedback.", tip: "Show what you changed afterward." },
  { id: "hire-you", text: "Why should we pick you for this internship?", tip: "Two or three reasons that match what the job asks for." },
];

const BY_FIELD = {
  computing: [
    { id: "computing-project", text: "Walk me through a project you built.", tip: "Cover the problem, your part, one hard choice, and the result." },
    { id: "computing-bug", text: "Tell me about the hardest bug you've fixed.", tip: "Explain how you narrowed it down, step by step." },
    { id: "computing-explain", text: "Explain a technical idea to someone who doesn't code.", tip: "Use a comparison from everyday life, and skip the jargon." },
    { id: "computing-slow", text: "An app suddenly gets very slow. What do you check first?", tip: "Measure before guessing, and ask what changed recently." },
  ],
  engineering: [
    { id: "engineering-design", text: "Walk me through something you designed.", tip: "Cover the goal, the limits you had, and why you chose that design." },
    { id: "engineering-failed", text: "Tell me about a design or test that failed.", tip: "Say how you found the cause and what you changed." },
    { id: "engineering-safety", text: "How do you make sure your work is safe and correct?", tip: "Mention checks, standards, or someone reviewing your work." },
    { id: "engineering-tradeoff", text: "Tell me about a time you balanced cost against quality.", tip: "Name both options and how you decided." },
  ],
  business: [
    { id: "business-market", text: "How many cups of coffee are sold on your campus each day?", tip: "Break it into steps out loud. The method matters more than the number." },
    { id: "business-numbers", text: "Tell me about a time you used numbers to make a decision.", tip: "Say what the numbers showed and what you did about it." },
    { id: "business-news", text: "Tell me about a business story you've been following.", tip: "Give a short summary, then your own opinion." },
    { id: "business-profit", text: "A store's sales are up, but its profit is down. Why might that be?", tip: "Split it up: costs, discounts, and which products are selling." },
  ],
  marketing: [
    { id: "marketing-campaign", text: "Tell me about an ad or campaign you like.", tip: "Say who it's for and why it works on them." },
    { id: "marketing-launch", text: "How would you get students to try a new app?", tip: "Pick one group, one place to reach them, and how you'd measure it." },
    { id: "marketing-results", text: "How would you know if a campaign worked?", tip: "Name a goal first, then the number that shows it." },
    { id: "marketing-brand", text: "Which brand would you change, and how?", tip: "Start from what its customers want, not only your taste." },
  ],
  arts: [
    { id: "arts-piece", text: "Walk me through one piece of your work.", tip: "Cover the goal, your process, and what you'd change now." },
    { id: "arts-critique", text: "Tell me about a critique that changed your work.", tip: "Describe the before and after." },
    { id: "arts-brief", text: "What do you do when a client's request is vague?", tip: "Mention the questions you'd ask and showing rough drafts early." },
    { id: "arts-inspiration", text: "Whose work inspires you, and why?", tip: "Point to something specific you've learned from it." },
  ],
  healthcare: [
    { id: "healthcare-why", text: "Why do you want to work in healthcare?", tip: "Share a real moment, not only “I want to help people”." },
    { id: "healthcare-upset", text: "A patient is upset and won't talk to you. What do you do?", tip: "Stay calm, listen, and know when to get help." },
    { id: "healthcare-private", text: "A friend asks about a patient you both know. What do you say?", tip: "Protect the patient's privacy, kindly and firmly." },
    { id: "healthcare-pressure", text: "Tell me about a time you stayed calm under pressure.", tip: "Say what you did first and why." },
  ],
  science: [
    { id: "science-research", text: "Explain a lab or research project to someone outside your field.", tip: "Start with why it matters, and define any term you need." },
    { id: "science-wrong", text: "Tell me about an experiment that didn't work.", tip: "Say what you checked and what it taught you." },
    { id: "science-question", text: "What question would you most like to research?", tip: "Say how you'd start looking for the answer." },
    { id: "science-careful", text: "How do you keep your records and results reliable?", tip: "Mention notes, repeats, and controls, with an example." },
  ],
  education: [
    { id: "education-explain", text: "Teach me something in one minute.", tip: "One idea, one example, and a quick check that I got it." },
    { id: "education-quiet", text: "A student never takes part. What do you do?", tip: "Start by finding out why, one on one." },
    { id: "education-disrupt", text: "A student keeps disrupting the class. What do you do?", tip: "Stay calm, act early, and talk privately." },
    { id: "education-why", text: "Why do you want to work in education?", tip: "Use a real moment with a student or teacher." },
  ],
  law: [
    { id: "law-why", text: "Why law?", tip: "Connect it to something you've done or seen." },
    { id: "law-issue", text: "Explain a legal or policy issue you care about.", tip: "Give the other side fairly before your own view." },
    { id: "law-detail", text: "Tell me about a time a small detail mattered.", tip: "Say how you caught it and what it changed." },
    { id: "law-secret", text: "How would you handle confidential information?", tip: "Who can know, where it's kept, and asking when unsure." },
  ],
  "social-impact": [
    { id: "impact-mission", text: "Which cause matters most to you, and why?", tip: "Share what you've done about it, even something small." },
    { id: "impact-limited", text: "How would you help people with a very small budget?", tip: "Start by asking them what they need." },
    { id: "impact-different", text: "Tell me about working with people very different from you.", tip: "Say what you learned, not only what you gave." },
    { id: "impact-measure", text: "How do you know a program is really helping?", tip: "Pick something you can count and something people would tell you." },
  ],
  hospitality: [
    { id: "hospitality-angry", text: "A customer is angry about something that isn't your fault. What do you do?", tip: "Listen, apologize for the trouble, then offer a fix." },
    { id: "hospitality-above", text: "Tell me about a time you went out of your way for someone.", tip: "Say what you noticed that others might have missed." },
    { id: "hospitality-rush", text: "It's packed and a coworker didn't show up. What do you do?", tip: "Say what comes first, who you'd tell, and how you'd keep guests informed." },
    { id: "hospitality-great", text: "What makes service great, not just good?", tip: "Use a time you were the customer." },
  ],
};

/** The questions for a field, general ones first; `isRole` marks the field's own. */
export function questionsFor(fieldId) {
  return [...GENERAL, ...(BY_FIELD[fieldId] ?? []).map((question) => ({ ...question, isRole: true }))];
}

export const ALL_QUESTIONS = [...GENERAL, ...Object.values(BY_FIELD).flat()];
