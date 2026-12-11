// The sample player for demo mode: made-up companies, applications, and friends,
// all dated from today so the demo always looks like the middle of a season.
import { scoreCard } from "./friends.js";
import { computeProgress, dayKey, withStage } from "./game.js";
import { nextMoments } from "./moments.js";
import { placesIn } from "./quest-map.js";
import { chestsEarned, emptyWallet } from "./shop.js";
import { TOUR_STEPS } from "./tour.js";
import { weekKey } from "./weekly.js";

export const SAMPLE_SOURCE = "demo";
export const DEMO_USER = { uid: "you", displayName: "Alex" };

// How many applications on each day, by days ago: a 12-day streak up to today,
// then busier and quieter weeks before it.
const APPLICATIONS_BY_DAY = [
  [0, 1], [1, 2], [2, 1], [3, 3], [4, 1], [5, 1], [6, 2], [7, 1], [8, 4], [9, 1], [10, 1], [11, 2],
  [14, 1], [15, 3], [18, 2], [22, 1], [23, 5], [29, 2], [34, 1], [35, 2], [41, 3], [64, 2],
];
const UNOPENED_CHESTS = 2;
// A goal of 10 a week, set 5 weeks ago, so Stats shows some weeks hit and some missed.
const DEMO_GOAL = 10;
const DEMO_GOAL_WEEKS_AGO = 5;
// Resume versions, newest first, by the first application (counting from the newest) sent with each.
const VERSION_STARTS = [["data", 0], ["software", 4], ["general", 20]];

// [company, role, field, location, pay if the listing says], newest application first, then saved ones.
const SAMPLE_JOBS = [
  ["Moonpenguin Labs", "Software Engineering Intern", "computing", "Chicago, IL"],
  ["Waffle Dynamics", "Data Analyst Intern", "computing", "Austin, TX"],
  ["Teacup Aerospace", "Mechanical Engineering Intern", "engineering", "Denver, CO"],
  ["Sleepy Fox Games", "Game Developer Intern", "computing", "Seattle, WA"],
  ["Turnip & Daughters", "Finance Intern", "business", "New York, NY"],
  ["Gigglebyte Systems", "Backend Engineering Intern", "computing", "Remote in USA"],
  ["Pickle Harbor Media", "Marketing Intern", "marketing", "Boston, MA"],
  ["Cloudwhale Computing", "Cloud Infrastructure Intern", "computing", "San Jose, CA"],
  ["Otterly Robotics", "Robotics Software Intern", "computing", "Pittsburgh, PA"],
  ["Marmalade Mobile", "iOS Developer Intern", "computing", "Chicago, IL"],
  ["Thimbleworks Analytics", "Data Science Intern", "computing", "Atlanta, GA"],
  ["Biscuit Street Bank", "Business Analyst Intern", "business", "Charlotte, NC"],
  ["Snowglobe Security", "Security Engineering Intern", "computing", "Arlington, VA"],
  ["Llama Lantern AI", "Machine Learning Intern", "computing", "San Francisco, CA"],
  ["Puddlejump Transit", "Civil Engineering Intern", "engineering", "Portland, OR"],
  ["Noodle Orbit", "Frontend Engineering Intern", "computing", "Remote in USA"],
  ["Kazoo Health Tech", "Full Stack Engineering Intern", "computing", "Nashville, TN"],
  ["Bumblebolt Energy", "Electrical Engineering Intern", "engineering", "Houston, TX"],
  ["Pancake Protocol", "Software Engineer Intern", "computing", "New York, NY"],
  ["Gumdrop Logistics", "Operations Intern", "business", "Memphis, TN"],
];
const MORE_COMPANIES = [
  "Wobbly Giraffe Studios", "Cactus Parade Software", "Velvet Walrus Tech", "Dandelion Debuggers", "Tugboat Tacos Tech", "Raccoon Research Co",
  "Pixel Porcupine", "Butterscotch Cloudworks", "Hiccup Hardware", "Jellybean Junction Data", "Quokka Quality Labs", "Saucepan Software",
  "Trampoline Telecom", "Umbrella Otter Apps", "Yodel Yonder Systems", "Zigzag Zeppelin", "Crouton Compute", "Doodlebug Drones",
  "Fiddlefern Finance Tech", "Gherkin Grid", "Hopscotch Hosting", "Igloo Ink Software",
];
const MORE_ROLES = ["Software Engineering Intern", "Data Engineering Intern", "Product Management Intern", "QA Engineering Intern"];
const SAVED_JOBS = [
  ["Comet Cupcake Tech", "Software Engineering Intern", "computing", "Chicago, IL", { per: "hour", low: 36, high: 36, quote: "Interns are paid $36 an hour." }],
  ["Dapper Duck Devices", "Embedded Software Intern", "computing", "San Diego, CA"],
  ["Lemon Lighthouse", "Business Analyst Intern", "business", "Miami, FL"],
  ["Plaid Platypus Labs", "Machine Learning Intern", "computing", "Remote in USA"],
];

// A new one for the top of the deck, at a company where the sample player knows someone.
const NEW_JOB = ["Snickerdoodle Software", "Software Engineering Intern", "computing", "Chicago, IL", { per: "hour", low: 34, high: 38, quote: "Pay range: $34–$38 per hour, depending on your year." }];
const OFFER_STARTS = ["2027-05-24", "2027-06-07"];
const CONTACTS = [
  ["Maya Chen", "Snickerdoodle Software", "Teaching assistant in my programming class"],
  ["Jordan Lee", "Comet Cupcake Tech", "Met at the career fair"],
];

function daysBefore(now, days) {
  if (days === 0) return now;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12);
}

function samplePosting(id, [company, title, fieldId, location, pay], postedAt) {
  return {
    id,
    source: SAMPLE_SOURCE,
    company_name: company,
    title,
    url: "https://example.com/",
    locations: [location],
    terms: ["Summer 2027"],
    fieldId,
    active: true,
    date_posted: postedAt.getTime() / 1000,
    ...(pay ? { pay } : {}),
  };
}

// Gives some applications a story. Numbers count from the newest application.
function addStories(applications, now) {
  const later = (index, days) => new Date(new Date(applications[index].at).getTime() + days * 86400000);
  const move = (index, ...stages) => {
    stages.forEach((stage, step) => {
      applications[index] = withStage(applications[index], stage, later(index, 3 * (step + 1)));
    });
  };
  const beat = (index, kind, flawless) => {
    applications[index] = { ...applications[index], battles: { ...applications[index].battles, [kind]: { at: applications[index].reached[kind], flawless } } };
  };

  // The boss to fight: an interview tomorrow, with 3 of its 5 prep steps done.
  move(8, "interview");
  const tomorrow = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  Object.assign(applications[8], {
    events: [{ id: "demo-interview", type: "interview", at: `${tomorrow}T14:00`, label: "Video call with the robotics team" }],
    prep: { interview: ["research", "intro", "practice"] },
    notes: "The recruiter said they'll ask about a past project.",
  });
  move(13, "assessment");
  // An offer, with both bosses beaten on the way.
  move(36, "assessment", "interview", "offer");
  beat(36, "assessment", false);
  beat(36, "interview", true);
  applications[36].offer = { pay: "31", weeks: "12", housing: "2500", start: OFFER_STARTS[0], answerBy: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 9)) };
  // A second one, so there's something to compare.
  move(39, "offer");
  applications[39].offer = { paid: "month", monthly: "6000", weeks: "10", housing: "0", start: OFFER_STARTS[1], answerBy: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 12)) };
  move(30, "interview", "rejected");
  beat(30, "interview", false);
  move(25, "assessment", "rejected");
  for (const index of [21, 24, 33, 38, 41]) move(index, "rejected");
}

function sampleFriends(myCard, now) {
  const today = dayKey(now);
  const card = (nickname, friendCode, scores) => ({
    nickname,
    friendCode,
    friends: [DEMO_USER.uid],
    weekKey: weekKey(now),
    weeklyDone: 1,
    title: null,
    trophies: ["first-steps", "high-five", "hat-trick", "on-fire"],
    moments: [],
    ...scores,
  });
  const levelUp = { id: `level-6-${today}`, type: "level", value: 6, day: today, at: now.toISOString() };
  const thisWeek = weekKey(now);
  const myMoment = myCard.moments[0];
  return {
    profiles: {
      [DEMO_USER.uid]: myCard,
      priya: card("Priya (sample)", "SWIPE-DEM2", { level: 6, xp: 8600, currentStreak: 5, bestStreak: 14, weekApplications: 6, moments: [levelUp] }),
      marcus: card("Marcus (sample)", "SWIPE-DEM3", { level: 4, xp: 3900, currentStreak: 2, bestStreak: 8, weekApplications: 1 }),
      sofia: card("Sofia (sample)", "SWIPE-DEM4", { level: 3, xp: 2100, currentStreak: 1, bestStreak: 4, weekApplications: 2 }),
    },
    requests: [{ id: "sofia_you", from: "sofia", to: DEMO_USER.uid, fromName: "Sofia (sample)", status: "pending" }],
    challenges: [
      {
        id: "priya_you",
        from: "priya",
        to: DEMO_USER.uid,
        fromName: "Priya (sample)",
        toName: myCard.nickname,
        goal: 15,
        status: "active",
        weekKey: thisWeek,
        acceptedAt: new Date(`${thisWeek}T00:00:00`).toISOString(),
        fromCount: 6,
      },
    ],
    cheers: myMoment ? [{ id: "demo-cheer", from: "priya", to: DEMO_USER.uid, fromName: "Priya (sample)", momentId: myMoment.id }] : [],
  };
}

/**
 * The sample player: `storage` (saved progress, in the same form as a guest's),
 * `postings` for their applications and saves, and `friends` for demo-friends.js.
 */
export function buildDemo(now = new Date()) {
  const jobs = [...SAMPLE_JOBS, ...MORE_COMPANIES.map((company, index) => [company, MORE_ROLES[index % MORE_ROLES.length], "computing", "Chicago, IL"])];
  const days = APPLICATIONS_BY_DAY.flatMap(([daysAgo, count]) => Array(count).fill(daysAgo));
  const applications = days.map((daysAgo, index) => {
    const [company, title, fieldId, location] = jobs[index];
    const [resumeVersion] = VERSION_STARTS.findLast(([, start]) => index >= start);
    return { resumeVersion, at: daysBefore(now, daysAgo).toISOString(), fresh: index % 3 === 0, roleIds: [`field:${fieldId}`], metroIds: [], places: placesIn([location]), company, title, fieldId };
  });
  addStories(applications, now);

  const applied = Object.fromEntries(applications.map((application, index) => [`demo-applied-${index}`, application]));
  const saved = Object.fromEntries(SAVED_JOBS.map((_, index) => [`demo-saved-${index}`, daysBefore(now, index + 1).toISOString()]));
  const postings = [
    samplePosting("demo-new", NEW_JOB, now),
    ...applications.map((application, index) => samplePosting(`demo-applied-${index}`, jobs[index], new Date(new Date(application.at).getTime() - 2 * 86400000))),
    ...SAVED_JOBS.map((job, index) => samplePosting(`demo-saved-${index}`, job, daysBefore(now, index + 4))),
  ];
  const doneDays = [1, 2, 4].map((daysAgo) => dayKey(daysBefore(now, daysAgo)));
  const goals = [{ id: weekKey(daysBefore(now, DEMO_GOAL_WEEKS_AGO * 7)), target: DEMO_GOAL }];
  const progress = computeProgress(applications, Object.values(saved), { now, plansDone: doneDays.length, goals });
  const openedChests = Math.max(0, chestsEarned(progress) - UNOPENED_CHESTS);
  const wallet = {
    ...emptyWallet(),
    chests: Array.from({ length: openedChests }, (_, index) => ({ at: daysBefore(now, index + 1).toISOString(), prize: { coins: 25 } })),
  };
  const myCard = {
    ...scoreCard({ nickname: DEMO_USER.displayName, friendCode: "SWIPE-DEMO", friends: ["priya", "marcus"], progress, applications, title: null, now }),
    moments: nextMoments({ level: progress.level, streakDays: progress.streakDays, now }),
  };

  return {
    postings,
    friends: sampleFriends(myCard, now),
    storage: {
      playingAsGuest: true,
      appliedPostings: applied,
      savedPostings: saved,
      wallet,
      contacts: Object.fromEntries(CONTACTS.map(([name, company, how], index) => [`demo-contact-${index}`, { name, company, how, addedAt: now.toISOString() }])),
      learning: { docker: { startedAt: daysBefore(now, 3).toISOString() } },
      dailyPlan: { day: "", items: [], checked: [], doneDays },
      weeklyGoals: goals,
      resume: {
        text: "Python, Java, JavaScript, SQL, machine learning, data analysis, Git",
        fileName: "",
        added: [],
        removed: [],
        versions: [{ id: "general", name: "General" }, { id: "software", name: "Software" }, { id: "data", name: "Data" }],
        currentVersion: "data",
      },
      // Trophies already celebrated, and no tour or tips popping up over the demo.
      gameProgress: {
        level: progress.level,
        seenAchievementIds: progress.achievements.filter((achievement) => achievement.unlocked).map((achievement) => achievement.id),
        shortTourDone: true,
        seenTipIds: TOUR_STEPS.map((step) => step.id),
      },
    },
  };
}
