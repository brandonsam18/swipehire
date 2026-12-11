import { accountsAvailable, logOut, watchUser } from "./account.js";
import {
  activity,
  flushCloudSave,
  forgetAccountCopy,
  forgetDeletedAccount,
  keepUnsavedProgress,
  guestActivitySummary,
  saveActivity,
  setSyncHooks,
  useAccount,
  useGuest,
} from "./activity.js";
import { openAlerts, renderAlerts, setUpAlerts } from "./alerts-view.js";
import { EMPTY_SEARCH, MAX_ALERTS, SHOWS_PAY, afterLooking, alertName, findAlert, isEmptySearch, matchesSearch, newForAlert, newestAdded, showsPay } from "./alerts.js";
import { copyText, openAnswers, refreshAnswers, setUpAnswers } from "./answers-view.js";
import { fillIn, followUpAnswer } from "./answers.js";
import { eventType, formatEventTime, hasDetails, upcomingEvents } from "./application-details.js";
import { askAfterApplying, clearApplyChecks, renderApplyCheck, setUpApplyCheck } from "./apply-check-view.js";
import { APPLY_SOON_REASON, ageText, isApplySoon, postingAgeInDays, savedListOrder } from "./apply-soon.js";
import { renderBosses } from "./bosses-view.js";
import { BOSS_REWARDS, beatenBosses, bossFor, bossHealth, withBossBeaten } from "./bosses.js";
import { burstConfetti, showToast } from "./celebrate.js";
import { playCelebration } from "./celebrations.js";
import { challengeWins, resultMessage } from "./challenges.js";
import { setTextWithCoins } from "./coin-icon.js";
import { renderPlan, setUpPlan } from "./daily-plan-view.js";
import { planRows, updatedPlan, withDateChecked } from "./daily-plan.js";
import { renderDeck, swipeTopCard } from "./deck.js";
import { mainField } from "./duels.js";
import { openDuel, setUpDuels } from "./duels-view.js";
import { isSameCompany } from "./contacts.js";
import { createReferralButton, openContacts, setUpContacts } from "./contacts-view.js";
import { DEMO_USER, SAMPLE_SOURCE } from "./demo-data.js";
import { demo, isDemo } from "./demo-mode.js";
import { setUpHomeScreen, updateHomeScreenCard } from "./home-screen-view.js";
import { GOAL_REWARD, withGoal } from "./goal.js";
import { hiddenCompanyNames, hiddenKey, hiddenMessage, hideCompany, isHiddenCompany, unhideCompany, withoutHidden } from "./hidden-companies.js";
import { describeCounts, matchRows, withImportedStages } from "./import-list.js";
import { openImport, setUpImport } from "./import-view.js";
import { openDeleteAccount, setUpDeleteAccount } from "./delete-account-view.js";
import { passedAgo, passedRoles, postingFinder } from "./passed.js";
import { openGoalDialog, renderGoal, setUpGoal } from "./goal-view.js";
import { renderSessionStart, setUpApplySession } from "./apply-session-view.js";
import { sessionQueue } from "./apply-session.js";
import { setUpFeedback, showOwnerTools } from "./feedback-view.js";
import { createCalendarMenu, openDetails, setUpDetails, toggleBoss } from "./details-view.js";
import { saveFile } from "./download.js";
import { buildCsv, exportFileName, exportRows } from "./export.js";
import { FIELDS, fieldById, fieldIdOf } from "./fields.js";
import { answerInvite, checkFriendsDot, friendCount, lookUpInvite, publishScores, setFriendsUser, setUpFriends, showFriends } from "./friends-view.js";
import { playerScores } from "./friends.js";
import {
  ACHIEVEMENTS,
  FRESH_POSTING_DAYS,
  STAGES,
  XP_PER_SAVE,
  FOLLOW_UP_REWARD,
  PLAN_REWARD,
  applicationXp,
  computeProgress,
  currentStage,
  previousDayKey,
  stageById,
  withStage,
} from "./game.js";
import { askAboutInvite, openedInviteLink, setUpInvites } from "./invites-view.js";
import { itemById } from "./items.js";
import { createJobDetailsButton, openJobDetails, setUpJobDetails } from "./job-details-view.js";
import { METRO_AREAS, STATE_NAMES, isRemoteUs, metroIdOf, stateCodeOf } from "./locations.js";
import { guessCompanyDomain, logoUrl } from "./logos.js";
import { canGhost, followUpNudges, ghostable, withFollowUp, withRemindersOff, withSnooze } from "./nudges.js";
import { acceptedOffer, currentOffers, declineMessage, hasOfferDetails } from "./offers.js";
import { inSeason, pastCount, seasonApplications, seasonStart, withNewSeason, withoutLatestSeason } from "./seasons.js";
import { setUpOffers } from "./offers-view.js";
import { openOwnPosting, setUpOwnPostings } from "./own-postings-view.js";
import { OWN_SOURCE, ownPosting, similarPostings } from "./own-postings.js";
import { payText } from "./pay.js";
import { cachePostings, readCachedPostings } from "./postings-cache.js";
import { backToDeckOnPhone, setUpPhoneLayout } from "./phone-layout.js";
import { prepKind, prepProgress } from "./prep.js";
import { REMOTE, applicationsByPlace, placeName, placesIn } from "./quest-map.js";
import { clearFog, createQuestMap } from "./quest-map-view.js";
import { openRecap, setUpRecap } from "./recap-view.js";
import { buildRecap } from "./recap.js";
import { closeCards, createAlbumCard, revealCard, setUpRejectionCards } from "./rejection-cards-view.js";
import { openResume, openResumeVersions, refreshResume, setUpResume } from "./resume-view.js";
import { matchPosting, resumeSkills, stateCodeFrom } from "./resume.js";
import { currentVersion, versionStats } from "./resume-versions.js";
import { linkRepeats } from "./repeats.js";
import { groupByRole, handledRoles, oneCardPerRole, roleKeyOf, roleLocations } from "./role-cards.js";
import { ROLES, roleIdsOf } from "./roles.js";
import { SCHOOL_YEARS, excludedForYear, isUnderclassPick, yearInfo } from "./school-year.js";
import { openShop, renderShop, setUpShop } from "./shop-view.js";
import { COINS, STREAK_FREEZE, applicationCoins, daysToFreeze, titleName, walletState } from "./shop.js";
import { skillDays, skillGaps } from "./skill-gaps.js";
import { createSkillsCard, setUpSkillGaps } from "./skill-gaps-view.js";
import { STATS_SECTIONS, hasNews, sectionNews } from "./stats-sections.js";
import { renderCollection, renderImprove, renderProgress, renderSectionButtons } from "./stats-view.js";
import { computeStats } from "./stats.js";
import { applyPalette, setUpThemeToggle } from "./theme.js";
import { setUpTips, startQuietTime } from "./tips-view.js";
import { hasSeenTour, mergeRecords, readRecord, readyTips } from "./tips.js";
import { SHORT_TOUR, TOUR_STEPS, isTourOpen, startTour } from "./tour.js";
import { WEEKLY_REWARD, timeLeft } from "./weekly.js";
import {
  hideSplash,
  isSplashOpen,
  setLoadingStatus,
  setUpWelcomeScreen,
  showLoadingError,
  showLoadingScreen,
  showWelcomeScreen,
} from "./welcome.js";

// Computing internships, kept by the SimplifyJobs community.
const SIMPLIFY_LISTINGS_URL =
  "https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json";
// The trimmed files a GitHub Action builds every 3 hours from both sources (see scripts/build-postings.mjs):
// open postings with only the fields the app uses, and recently closed ones for Saved and Applied history.
const OPEN_POSTINGS_URL = "https://raw.githubusercontent.com/brandonsam18/swipehire/main/data/postings-open.json";
const CLOSED_POSTINGS_URL = "https://raw.githubusercontent.com/brandonsam18/swipehire/main/data/postings-closed.json";
// Internships in every other field too, fetched from Adzuna daily by a GitHub Action (see scripts/fetch-adzuna.mjs).
const JOB_SKILLS_URL = "https://raw.githubusercontent.com/brandonsam18/swipehire/main/data/job-skills.json";
const ADZUNA_LISTINGS_URL = "https://raw.githubusercontent.com/brandonsam18/swipehire/main/data/adzuna-internships.json";
const STORAGE_KEYS = {
  viewMode: "viewMode",
  playingAsGuest: "playingAsGuest",
  closedNoticesShown: "closedNoticesShown",
  // From before the short tour: the long tour's version, or just "tourSeen" for the first one.
  tourSeen: "tourSeen",
  tourVersion: "tourVersion",
  // The short tour and one-time tips shown in this browser (see tips.js).
  helpSeen: "helpSeen",
  sortMode: "sortMode",
  // The open Stats section, and what the player has seen in each (see stats-sections.js).
  statsSection: "statsSection",
  statsSeen: "statsSeen",
};
// Lets the welcome screen fade out before the tour begins.
const TOUR_START_DELAY_MS = 450;
// How many closed postings to name in the pop-up before saying "and N more".
const CLOSED_NOTICE_NAMES = 2;
// Rolling internships often fill after this many weeks, so older open postings get an "apply soon" hint.
const AGING_POSTING_WEEKS = 6;
// After this many swipes, phones drop the how-to line above the deck to save room.
const SWIPES_TO_LEARN = 5;
// A new season without an offer needs this many applications, so a new player can't clear their list by accident.
const MIN_SEASON_APPLICATIONS = 10;
const PAGE_SIZE = 50;
const SKELETON_CARD_COUNT = 6;
// Smaller icons are blurry when scaled up, so those companies keep their letter.
const MIN_LOGO_PIXELS = 32;
// Shades of the app's Teal Green, so letter badges stay in the two-color palette.
const AVATAR_COLORS = ["#3d8d7a", "#2f7363", "#2a6b5c", "#4f9c89", "#356f61", "#24594c"];

const searchInput = document.getElementById("search-input");
const filtersToggle = document.getElementById("filters-toggle");
const activeFilterCount = document.getElementById("active-filter-count");
const filterPanel = document.getElementById("filter-panel");
const locationSelect = document.getElementById("location-select");
const fieldSelect = document.getElementById("field-select");
const roleSelect = document.getElementById("role-select");
const roleFilter = document.getElementById("role-filter");
const degreeSelect = document.getElementById("degree-select");
const termSelect = document.getElementById("term-select");
const paySelect = document.getElementById("pay-select");
const yearSelect = document.getElementById("year-select");
const modeTabs = document.querySelectorAll(".mode-tab");
const discoverView = document.getElementById("discover-view");
const browseView = document.getElementById("browse-view");
const deck = document.getElementById("deck");
const deckCount = document.getElementById("deck-count");
const deckButtons = document.querySelectorAll(".deck-button[data-direction]");
const undoButton = document.getElementById("undo-button");
const statusTabs = document.querySelectorAll(".tab");
const summary = document.getElementById("summary");
const listMessage = document.getElementById("list-message");
const postingList = document.getElementById("posting-list");
const showMoreButton = document.getElementById("show-more-button");
const trophyDialog = document.getElementById("trophy-dialog");
const answersDialog = document.getElementById("answers-dialog");
const detailsDialog = document.getElementById("details-dialog");
const jobDialog = document.getElementById("job-dialog");
const planDialog = document.getElementById("plan-dialog");
const sortSelect = document.getElementById("sort-select");
const playerBanner = document.getElementById("player-banner");
const accountButton = document.getElementById("account-button");
const accountDialog = document.getElementById("account-dialog");
const syncStatus = document.getElementById("sync-status");

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Only conveniences (view mode, guest choice) are stored this way; they just won't be remembered.
  }
}

// Open postings, newest first: what Discover and the All tab show.
let allPostings = [];
// The same open postings grouped into roles (see role-cards.js).
let openRoles = new Map();
// Every posting in the data, open or closed, so saved and applied ones can still be shown after they close.
let postingsById = new Map();
let postingsLoaded = false;
// Closed postings load after the deck (see loadClosedPostings).
let closedPostings = [];
let closedPostingsLoaded = false;
// Whether the player has swiped or applied since the postings loaded, so a background
// refresh doesn't reshuffle the deck under them.
let playerActedSinceLoad = false;
// Each maps posting id -> what happened (see activity.js).
const appliedPostings = activity.applied;
const savedPostings = activity.saved;
const passedPostings = activity.passed;
let currentUser = null;
let userKnown = false;
let startupDone = false;
// Whether the last save to the account failed.
let syncFailing = false;
// True while drawing changes another device made.
let showingArrived = false;
const VIEW_MODES = ["discover", "browse", "stats", "friends"];
const savedViewMode = loadJson(STORAGE_KEYS.viewMode, "discover");
let viewMode = VIEW_MODES.includes(savedViewMode) ? savedViewMode : "discover";
const savedStatsSection = loadJson(STORAGE_KEYS.statsSection, null);
let statsSection = STATS_SECTIONS.some(({ id }) => id === savedStatsSection) ? savedStatsSection : "progress";
let statusFilter = "all";
// "newest" or "best" (Best matches, from the player's resume).
let sortMode = loadJson(STORAGE_KEYS.sortMode, "newest") === "best" ? "best" : "newest";
// In the Applied tab: "all", or one stage id to show only applications at that stage.
let stageFilter = "all";
let visibleCount = PAGE_SIZE;
// While looking through a job alert: its name and the ids of its new postings.
let alertDeck = null;
const undoStack = [];
let progress = null;

// ---------- Helpers ----------

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function postingAgeDays(posting) {
  return (Date.now() / 1000 - posting.date_posted) / 86400;
}

function formatPostedAge(posting) {
  const days = Math.floor(postingAgeDays(posting));
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days}d ago`;
  return formatDate(new Date(posting.date_posted * 1000));
}

/** Whether the player added this internship themselves (see own-postings.js). */
function isOwn(posting) {
  return posting.source === OWN_SOURCE;
}

/** Whether this is one of the demo's made-up postings (see demo-data.js). */
function isSample(posting) {
  return posting.source === SAMPLE_SOURCE;
}

function avatarColor(companyName) {
  let hash = 0;
  for (const character of companyName) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// ---------- Filters ----------

// The search box and filters, in the form job alerts save them (see alerts.js).
function currentSearch() {
  return {
    query: searchInput.value.trim(),
    field: fieldSelect.value,
    role: roleSelect.value,
    location: locationSelect.value,
    degree: degreeSelect.value,
    term: termSelect.value,
    pay: paySelect.value,
  };
}

// The player's year comes from their profile, so it isn't part of a saved search.
function fitsYear(posting) {
  return !excludedForYear(posting.yearInfo, yearSelect.value);
}

function matchesFilters(posting, search = currentSearch()) {
  return matchesSearch(posting, search) && fitsYear(posting);
}

function matchesStatus(posting) {
  if (statusFilter === "applied") {
    const application = appliedPostings[posting.id];
    if (!application) return false;
    if (stageFilter === "past") return !inSeason(application, activity.seasons);
    return inSeason(application, activity.seasons) && (stageFilter === "all" || currentStage(application) === stageFilter);
  }
  if (statusFilter === "saved") return posting.id in savedPostings && !(posting.id in appliedPostings);
  return true;
}

// A check for postings whose role you haven't applied to, saved, or passed on yet,
// at a company you haven't hidden.
function unseenCheck() {
  const handled = handledRoles(activity, postingsById);
  return (posting) => !handled.has(posting.roleKey) && !isHiddenCompany(activity.hidden, posting.company_name);
}

const openingsOf = (posting) => openRoles.get(posting.roleKey) ?? [posting];
const isTracked = (posting) => posting.id in appliedPostings || posting.id in savedPostings;

/** Open postings, without companies you've hidden (but with any of theirs you saved or applied to). */
const shownPostings = () => withoutHidden(allPostings, activity.hidden, isTracked);

/** The posting you applied to for this role, if it's still open. */
function appliedOpening(posting) {
  return openingsOf(posting).find((opening) => opening.id in appliedPostings);
}

function updateFilterCount() {
  const activeCount = [fieldSelect, roleSelect, locationSelect, degreeSelect, termSelect, paySelect, yearSelect].filter((select) => select.value !== "all").length;
  activeFilterCount.textContent = String(activeCount);
  activeFilterCount.hidden = activeCount === 0;
}

// ---------- Posting pieces shared by cards and list ----------

// Colored first letter, replaced by the company's logo once it loads.
function createAvatar(posting) {
  const avatar = createElement("div", "avatar");
  avatar.style.backgroundColor = avatarColor(posting.company_name);
  avatar.setAttribute("aria-hidden", "true");
  avatar.append(createElement("span", "avatar-letter", posting.company_name.trim().charAt(0).toUpperCase()));

  // A made-up company has no logo, and guessing could show a real company's.
  if (isSample(posting)) return avatar;
  const domain = guessCompanyDomain(posting.company_name, posting.url);
  if (!domain) return avatar;
  // The logo stays invisible in the badge until it loads, so a missing logo never shows as a broken image.
  const logo = createElement("img", "avatar-logo");
  logo.alt = "";
  logo.loading = "lazy";
  logo.addEventListener("load", () => {
    if (logo.naturalWidth < MIN_LOGO_PIXELS) return;
    avatar.classList.add("has-logo");
    avatar.style.backgroundColor = "";
  });
  logo.src = logoUrl(domain);
  avatar.append(logo);
  return avatar;
}

function createTag(text, variant = "") {
  return createElement("span", `tag ${variant}`.trim(), text);
}

// Short tag text for the degrees a posting accepts, or null if it doesn't list any.
function degreeTagText(degrees) {
  if (degrees.length === 0) return null;
  if (degrees.length === 1 && degrees[0] !== "Bachelor's") return `${degrees[0]} only`;
  return degrees.join(" · ");
}

const SPONSORSHIP_TAGS = {
  "Does Not Offer Sponsorship": "No visa sponsorship",
  "U.S. Citizenship is Required": "U.S. citizens only",
  "Offers Sponsorship": "Sponsors visas",
};

function createTags(posting) {
  const tags = createElement("div", "tags");
  const matchTag = createMatchTag(posting);
  if (matchTag) tags.append(matchTag);
  if (posting.pay) tags.append(createTag(showsPay(posting) ? `💵 ${payText(posting.pay)}` : payText(posting.pay), showsPay(posting) ? "tag-pay" : "tag-requirement"));
  const field = fieldById(posting.fieldId);
  tags.append(createTag(`${field.emoji} ${field.name}`, "tag-field"));
  // A saved or applied posting shows its own city; a card for a whole role shows them all.
  const locations = isTracked(posting) ? posting.locations : roleLocations(posting, openingsOf(posting));
  const locationText = locations.length > 2 ? `${locations.slice(0, 2).join(" · ")} +${locations.length - 2} more` : locations.join(" · ");
  if (locationText) tags.append(createTag(locationText));
  for (const term of posting.terms.filter((term) => term !== "N/A")) {
    tags.append(createTag(term));
  }
  const degreeText = degreeTagText(posting.degrees);
  if (degreeText) {
    const acceptsBachelors = posting.degrees.includes("Bachelor's") || posting.degrees.includes("Associate's");
    tags.append(createTag(`🎓 ${degreeText}`, acceptsBachelors ? "tag-requirement" : "tag-warning"));
  }
  const sponsorshipText = SPONSORSHIP_TAGS[posting.sponsorship];
  if (sponsorshipText) tags.append(createTag(sponsorshipText, "tag-warning"));
  if (isUnderclassPick(posting.yearInfo, yearSelect.value)) tags.append(createTag("🌱 For underclassmen", "tag-underclass"));
  // Nobody knows how old an internship the player added is, so it gets no age tags.
  if (isOwn(posting)) {
    tags.append(createTag(posting.foundOn ? `Added by you · ${posting.foundOn}` : "Added by you", "tag-requirement"));
    return tags;
  }
  if (posting.active && postingAgeDays(posting) < FRESH_POSTING_DAYS) tags.append(createTag("✨ Fresh · +25 XP", "tag-new"));
  if (applySoon(posting)) {
    tags.append(createTag(`⏳ Apply soon · ${ageText(postingAgeInDays(posting))}`, "tag-warning"));
  }
  // Age alone doesn't predict closing (see apply-soon.js), so old postings just say how old they are.
  const ageWeeks = Math.floor(postingAgeDays(posting) / 7);
  if (posting.active && ageWeeks >= AGING_POSTING_WEEKS) tags.append(createTag(`📅 ${ageWeeks} weeks old`, "tag-requirement"));
  return tags;
}

function createApplyLink(posting, className) {
  const applyLink = createElement("a", className, "Apply ↗");
  applyLink.href = posting.url;
  applyLink.target = "_blank";
  applyLink.rel = "noopener";
  applyLink.setAttribute(
    "aria-label",
    `Apply to ${posting.title} at ${posting.company_name} (opens in a new tab and tracks it as applied)`,
  );
  // Opening the application tracks it automatically, so nobody has to come back and press "Mark applied".
  applyLink.addEventListener("click", (event) => {
    if (isSample(posting)) event.preventDefault();
    if (!(posting.id in appliedPostings)) {
      markApplied(posting);
      if (!isSample(posting)) askAfterApplying(posting.id, appliedPostings[posting.id].at);
      afterActivityChange();
    }
    // Shown last, so other messages don't push it off the screen.
    if (isSample(posting)) showToast(`👀 ${posting.company_name} is made up for the demo, so there's no job site to open.`, "info");
  });
  return applyLink;
}

// ---------- Actions ----------

// What an application remembers about its posting.
function postingFacts(posting) {
  const match = matchFor(posting);
  return {
    // Fields without specific roles count as one kind of role, so the Explorer trophy works in every field.
    roleIds: posting.roleIds.size > 0 ? [...posting.roleIds] : [`field:${posting.fieldId}`],
    metroIds: [...posting.metroIds],
    // Kept for the quest map and region trophies.
    places: placesIn(posting.locations),
    // Kept so reminders and dates still name the company if the posting later leaves the data.
    company: posting.company_name,
    title: posting.title,
    // Kept for weekly challenges ("3 different fields", "70%+ matches").
    fieldId: posting.fieldId,
    // Keeps the role's other cities out of the deck after this posting closes.
    roleKey: posting.roleKey,
    // Kept to fill in an offer's pay, even after the posting is gone.
    ...(posting.pay ? { pay: { per: posting.pay.per, low: posting.pay.low, high: posting.pay.high } } : {}),
    ...(match ? { match: match.score } : {}),
  };
}

/** `session` is when the apply session it was made in started, if any (see apply-session.js). */
function markApplied(posting, at = new Date().toISOString(), session = null) {
  const version = currentVersion(activity.resume);
  const application = {
    at,
    ...(session ? { session } : {}),
    fresh: !isOwn(posting) && new Date(at).getTime() / 1000 - posting.date_posted < FRESH_POSTING_DAYS * 86400,
    ...postingFacts(posting),
    ...(version ? { resumeVersion: version.id } : {}),
  };
  const explored = applicationsByPlace(Object.values(appliedPostings));
  const newPlaces = application.places.filter((place) => !explored.has(place));
  appliedPostings[posting.id] = application;
  if (newPlaces.length > 0) {
    newPlaces.forEach(clearFog);
    showToast(`🗺️ Fog cleared: ${newPlaces.map(placeName).join(", ")}`, "quest");
  }
  showToast(`✓ Applied to ${posting.company_name}  +${applicationXp(application)} XP · +${applicationCoins(application)} 🪙${version ? ` · 📄 ${version.name}` : ""}`, "xp");
  playCelebration(activity.wallet.celebration);
}

function markSaved(posting) {
  savedPostings[posting.id] = new Date().toISOString();
  showToast(`★ Saved ${posting.company_name}  +${XP_PER_SAVE} XP · +${COINS.perSave} 🪙`, "xp");
}

function afterActivityChange() {
  playerActedSinceLoad = true;
  render();
  updateGame({ celebrate: true });
  saveActivity();
}

function toggleApplied(posting) {
  if (posting.id in appliedPostings) {
    const application = appliedPostings[posting.id];
    const message = `Un-mark ${posting.company_name} as applied? This also deletes its notes, dates, and offer details, and can't be undone.`;
    if (hasDetails(application) && !window.confirm(message)) return;
    delete appliedPostings[posting.id];
    if (isOwn(posting)) {
      // Back to Saved, since nothing else lists it.
      savedPostings[posting.id] ??= new Date().toISOString();
      showToast(`Moved ${posting.company_name} back to Saved`, "info");
    }
  } else {
    markApplied(posting);
  }
  afterActivityChange();
}

// Takes back an application the player opened but didn't finish, keeping it in Saved.
function moveBackToSaved(id) {
  const { company } = appliedPostings[id];
  delete appliedPostings[id];
  savedPostings[id] ??= new Date().toISOString();
  showToast(`★ Moved ${company} to Saved, so you can finish it later`, "info");
  afterActivityChange();
}

function toggleSaved(posting) {
  if (posting.id in savedPostings) {
    delete savedPostings[posting.id];
  } else {
    markSaved(posting);
  }
  afterActivityChange();
}

// ---------- Internships the player added (see own-postings.js) ----------

// Puts the player's own internships in with the rest, after either changes.
function refreshOwnPostings() {
  for (const [id, posting] of postingsById) if (isOwn(posting)) postingsById.delete(id);
  for (const [id, own] of Object.entries(activity.own)) {
    matchCache.delete(id);
    postingsById.set(id, enrichPosting(ownPosting(id, own)));
  }
}

function ownPostings() {
  return Object.keys(activity.own).map((id) => postingsById.get(id)).filter(Boolean);
}

function clearSearchAndFilters() {
  searchInput.value = "";
  for (const select of [fieldSelect, locationSelect, degreeSelect, termSelect, paySelect]) select.value = "all";
  updateRoleSelect();
}

// Opens the right tab at a posting, clearing the search and filters if they'd hide it.
function showInBrowse(posting) {
  if (!matchesFilters(posting)) {
    clearSearchAndFilters();
    showToast("Cleared your search and filters so you can see it", "info");
  }
  const status = posting.id in appliedPostings ? "applied" : "saved";
  selectStatusTab([...statusTabs].find((tab) => tab.dataset.status === status));
  postingList.querySelector(`[data-posting-id="${CSS.escape(posting.id)}"]`)?.scrollIntoView({ block: "center" });
}

// Tracks a posting as applied (`at`) or, with no date, saved.
function trackFromForm(posting, at) {
  if (posting.id in appliedPostings) {
    showToast(`You already applied to this one at ${posting.company_name}`, "info");
  } else if (at) {
    markApplied(posting, at);
    afterActivityChange();
  } else if (posting.id in savedPostings) {
    showToast(`You already saved this one at ${posting.company_name}`, "info");
  } else {
    markSaved(posting);
    afterActivityChange();
  }
  showInBrowse(posting);
}

function addOwnPosting(details, at) {
  const id = `own-${crypto.randomUUID()}`;
  activity.own[id] = { ...details, addedAt: new Date().toISOString() };
  refreshOwnPostings();
  trackFromForm(postingsById.get(id), at);
}

function updateOwnPosting(id, details, at) {
  activity.own[id] = { ...activity.own[id], ...details };
  refreshOwnPostings();
  const posting = postingsById.get(id);
  const application = appliedPostings[id];
  if (application) appliedPostings[id] = { ...application, ...postingFacts(posting), at: at ?? application.at };
  showToast(`✓ Saved your changes to ${posting.company_name}`, "info");
  afterActivityChange();
  showInBrowse(posting);
}

function removeOwnPosting(id) {
  const { company } = activity.own[id];
  const extra = id in appliedPostings ? " Its stage, notes, dates, and XP go too." : "";
  if (!window.confirm(`Delete ${company}?${extra} This can't be undone.`)) return false;
  for (const store of [activity.own, appliedPostings, savedPostings]) delete store[id];
  refreshOwnPostings();
  showToast(`Deleted ${company}`, "info");
  afterActivityChange();
  return true;
}

function createEditButton(posting, beforeOpening = () => {}) {
  const button = createElement("button", "button button-secondary", "✏️ Edit");
  button.type = "button";
  button.setAttribute("aria-label", `Edit or delete ${posting.title} at ${posting.company_name}`);
  button.addEventListener("click", () => {
    beforeOpening();
    openOwnPosting({ id: posting.id, own: activity.own[posting.id], application: appliedPostings[posting.id] });
  });
  return button;
}

function trackingStatus(posting) {
  if (posting.id in appliedPostings) return "✓ Applied";
  if (posting.id in savedPostings) return "★ Saved";
  return posting.active ? "" : "🔒 Closed";
}

const SWIPE_ACTIONS = {
  // Passing is remembered by role, so every city goes at once.
  left: { store: passedPostings, keyOf: (posting) => posting.roleKey, act: (posting) => (passedPostings[posting.roleKey] = new Date().toISOString()) },
  right: { store: savedPostings, keyOf: (posting) => posting.id, act: markSaved },
  up: { store: appliedPostings, keyOf: (posting) => posting.id, act: (posting) => markApplied(posting) },
};

function handleSwipe(posting, direction) {
  SWIPE_ACTIONS[direction].act(posting);
  undoStack.push({ posting, direction });
  afterActivityChange();
}

function undoLastSwipe() {
  const last = undoStack.pop();
  if (!last) return;
  const { store, keyOf } = SWIPE_ACTIONS[last.direction];
  delete store[keyOf(last.posting)];
  showToast(`↩ Brought back ${last.posting.company_name}`, "info");
  afterActivityChange();
}

// ---------- Game HUD ----------

// One quest or challenge row: icon, name, reward, progress bar, and count.
function createQuestItem(quest, rewardText, hint = null) {
  const item = createElement("li", `quest${quest.done ? " done" : ""}`);
  const label = createElement("div", "quest-label");
  const reward = createElement("span", "quest-reward");
  setTextWithCoins(reward, rewardText);
  label.append(createElement("span", "quest-icon", quest.done ? "✅" : quest.icon), createElement("span", "quest-name", quest.name), reward);
  const bar = createElement("div", "quest-bar");
  const fill = createElement("div", "quest-fill");
  fill.style.width = `${(quest.progress / quest.target) * 100}%`;
  bar.append(fill);
  item.append(label, bar, createElement("span", "quest-count", `${quest.progress} / ${quest.target}`));
  if (hint) item.append(createElement("p", "quest-hint", hint));
  return item;
}

function renderQuests(quests) {
  document.getElementById("quest-list").replaceChildren(...quests.map((quest) => createQuestItem(quest, `+${quest.xp} XP`)));
}

// This week's three challenges, the reset countdown, and the limited item they lead to.
function renderWeekly(weekly) {
  document.getElementById("weekly-reset").textContent = `resets in ${timeLeft(weekly.endsAt)}`;
  const noResume = currentSkills().length === 0;
  document.getElementById("weekly-list").replaceChildren(
    ...weekly.challenges.map((challenge) =>
      createQuestItem(
        challenge,
        `+${WEEKLY_REWARD.xp} XP · +${WEEKLY_REWARD.coins} 🪙`,
        challenge.hint && noResume && !challenge.done ? challenge.hint : null,
      ),
    ),
  );
  const item = itemById(weekly.itemId);
  document.getElementById("weekly-reward").textContent = weekly.allDone
    ? `✓ All done! ${item.name} is yours this week.`
    : `Finish all 3 to get this week's limited item free: ⏳ ${item.name}`;
}

function renderTrophies(achievements) {
  const grid = document.getElementById("trophy-grid");
  grid.replaceChildren(
    ...achievements.map((achievement) => {
      const item = createElement("li", `trophy${achievement.unlocked ? " unlocked" : ""}`);
      item.append(
        createElement("span", "trophy-icon", achievement.unlocked ? achievement.icon : "🔒"),
        createElement("span", "trophy-name", achievement.name),
        createElement("span", "trophy-description", achievement.description),
        createElement("span", "trophy-reward", `+${achievement.xp} XP`),
      );
      return item;
    }),
  );
}

function renderHud() {
  renderGoal(progress.goal);
  document.getElementById("level-number").textContent = String(progress.level);
  document.getElementById("topbar-level").textContent = String(progress.level);
  document.getElementById("level-title").textContent = progress.title;
  document.getElementById("streak-value").textContent = String(progress.currentStreak);
  document.getElementById("topbar-streak").textContent = String(progress.currentStreak);
  document.getElementById("applied-total").textContent = String(progress.applicationCount);
  const unlockedCount = progress.achievements.filter((achievement) => achievement.unlocked).length;
  document.getElementById("trophy-count").textContent = `${unlockedCount}/${ACHIEVEMENTS.length}`;

  const xpBar = document.getElementById("xp-bar");
  const xpFill = document.getElementById("xp-fill");
  const xpText = document.getElementById("xp-text");
  if (progress.xpForLevel) {
    xpFill.style.width = `${(progress.xpIntoLevel / progress.xpForLevel) * 100}%`;
    xpBar.setAttribute("aria-valuemax", String(progress.xpForLevel));
    xpBar.setAttribute("aria-valuenow", String(progress.xpIntoLevel));
    xpText.textContent = `${progress.xpIntoLevel} / ${progress.xpForLevel} XP to ${progress.nextTitle} · ${progress.xp} XP total`;
  } else {
    xpFill.style.width = "100%";
    xpText.textContent = `Max level! ${progress.xp} XP total`;
  }

  const wallet = walletState(progress, activity.wallet);
  document.getElementById("coin-count").textContent = String(Math.max(0, wallet.coins));
  const chestBadge = document.getElementById("chest-badge");
  chestBadge.hidden = wallet.chestsAvailable === 0;
  chestBadge.textContent = `🎁 ${wallet.chestsAvailable}`;
  const equippedTitle = document.getElementById("equipped-title");
  equippedTitle.textContent = activity.wallet.title ? `“${titleName(activity.wallet.title)}”` : "";
  equippedTitle.hidden = !activity.wallet.title;
  applyPalette(activity.wallet.theme);
  playerBanner.className = `player-banner banner-${activity.wallet.banner}`;
  playerBanner.hidden = activity.wallet.banner === "no-banner";
  document.getElementById("player-card").classList.toggle("has-banner", !playerBanner.hidden);
  deck.className = `deck skin-${activity.wallet.skin}`;

  renderQuests(progress.quests);
  renderWeekly(progress.weekly);
  if (viewMode === "stats") renderCurrentStats();
  renderBosses(appliedPostings, {
    open: openApplication,
    companyOf: (postingId) => postingFor(postingId, appliedPostings[postingId]).company_name,
  });
  renderNudges();
  renderUpcoming();
  renderTrophies(progress.achievements);
  renderShop();
}

// Celebrates anything new since the last update: finished quests, trophies, and level-ups.
function celebrateChanges(previous, current, seenAchievementIds, previousLevel) {
  let isBigMoment = false;
  // Only within the same week, so a new week's challenges don't look newly finished.
  if (current.weekly.weekKey === previous.weekly.weekKey) {
    current.weekly.challenges.forEach((challenge, index) => {
      if (challenge.done && !previous.weekly.challenges[index].done) {
        showToast(`🗓️ Weekly challenge complete: ${challenge.name}  +${WEEKLY_REWARD.xp} XP · +${WEEKLY_REWARD.coins} 🪙`, "quest");
      }
    });
    if (current.weekly.allDone && !previous.weekly.allDone) {
      showToast(`⏳ All weekly challenges done! You earned ${itemById(current.weekly.itemId).name}.`, "trophy");
      isBigMoment = true;
    }
  }
  current.quests.forEach((quest, index) => {
    if (quest.done && !previous.quests[index].done) {
      showToast(`${quest.icon} Quest complete: ${quest.name}  +${quest.xp} XP · +${COINS.perQuest} 🪙`, "quest");
    }
  });
  for (const achievement of current.achievements) {
    if (achievement.unlocked && !seenAchievementIds.has(achievement.id)) {
      showToast(`${achievement.icon} Trophy unlocked: ${achievement.name}  +${achievement.xp} XP · +${COINS.perTrophy} 🪙`, "trophy");
      isBigMoment = true;
    }
  }
  // Once a week, even if an undo and a redo cross the line again.
  const { goal } = current;
  if (goal.hit && !previous.goal.hit && goal.week === previous.goal.week && activity.seen.goalCelebrated !== goal.week) {
    showToast(`🎯 Weekly goal reached: ${goal.count} of ${goal.target}!  +${GOAL_REWARD.xp} XP · +${GOAL_REWARD.coins} 🪙`, "trophy");
    activity.seen = { ...activity.seen, goalCelebrated: goal.week };
    playCelebration(activity.wallet.celebration);
    isBigMoment = true;
  }
  if (current.level > previousLevel) {
    showToast(`⬆️ Level ${current.level} reached: ${current.title}!  +${COINS.perLevelUp} 🪙`, "level");
    isBigMoment = true;
  }
  if (isBigMoment) burstConfetti();
}

function afterWalletChange() {
  saveActivity();
  updateGame({ celebrate: false });
}

// Saves a finished friend challenge (once), which pays its coins and can unlock a trophy.
function recordChallenge(record) {
  if (activity.wallet.challenges.some((saved) => saved.id === record.id)) return;
  activity.wallet.challenges.push(record);
  saveActivity();
  updateGame({ celebrate: true });
  showToast(resultMessage(record), record.outcome === "lost" ? "info" : "trophy");
  if (record.outcome === "won") burstConfetti();
}

function computeCurrentProgress() {
  // Applications from before fields were saved get theirs from the posting data.
  const applications = Object.entries(appliedPostings).map(([postingId, application]) =>
    application.fieldId ? application : { ...application, fieldId: postingsById.get(postingId)?.fieldId },
  );
  return computeProgress(applications, Object.values(savedPostings), {
    frozenDays: activity.wallet.freezesUsed,
    challengeWins: challengeWins(activity.wallet.challenges),
    plansDone: activity.plan.doneDays.length,
    duelDays: activity.duels.days.length,
    skillDays: skillDays(activity.learning),
    goals: activity.goals,
  });
}

// Spends streak freezes on missed days, if that keeps the player's streak going.
function useStreakFreezesIfNeeded() {
  const { freezes } = walletState(progress, activity.wallet);
  const missedDays = daysToFreeze(progress.streakDays, progress.todayKey, freezes, previousDayKey);
  if (missedDays.length === 0) return;
  activity.wallet.freezesUsed.push(...missedDays);
  progress = computeCurrentProgress();
  const dayWord = missedDays.length === 1 ? "a missed day" : `${missedDays.length} missed days`;
  showToast(`${STREAK_FREEZE.icon} A streak freeze covered ${dayWord}. Your ${progress.currentStreak}-day streak is safe!`, "info");
  saveActivity();
}

function updateGame({ celebrate }) {
  rememberPlaces();
  const previous = progress;
  const previousChests = previous ? walletState(previous, activity.wallet).chestsAvailable : null;
  progress = computeCurrentProgress();
  useStreakFreezesIfNeeded();
  const seenAchievementIds = new Set(activity.seen.seenAchievementIds);
  if (celebrate && previous) {
    celebrateChanges(previous, progress, seenAchievementIds, activity.seen.level);
    if (walletState(progress, activity.wallet).chestsAvailable > previousChests) {
      showToast("🎁 Loot chest earned! Open it in the shop.", "trophy");
      burstConfetti();
    }
  }
  for (const achievement of progress.achievements) {
    if (achievement.unlocked) seenAchievementIds.add(achievement.id);
  }
  activity.seen = { ...activity.seen, level: progress.level, seenAchievementIds: [...seenAchievementIds] };
  renderHud();
  publishScores();
}

// ---------- Discover (card deck) ----------

function buildDeckCardContent(posting) {
  const content = createElement("div", "deck-card-content");
  const header = createElement("div", "deck-card-header");
  const company = createElement("div", "deck-card-company");
  // Beside the date, so it doesn't push Apply off the bottom of a full card.
  const dateRow = createElement("div", "deck-card-date");
  dateRow.append(createElement("p", "posted", formatPostedAge(posting)), ...[createReferralButton(posting)].filter(Boolean));
  company.append(createElement("p", "company", posting.company_name), dateRow);
  header.append(createAvatar(posting), company);

  const footer = createElement("div", "deck-card-footer");
  footer.append(createApplyLink(posting, "button button-secondary"), createJobDetailsButton(posting), createAnswersButton(posting));

  content.append(header, createJobTitle("h2", "deck-card-title", posting), createTags(posting), footer);
  return content;
}

// ---------- Import a list (see import-list.js) ----------

const IMPORTED_SAVE_DAYS_AGO = 30;

function matchImported(entries) {
  const tracked = [...new Set([...Object.keys(appliedPostings), ...Object.keys(savedPostings)])].map((id) => {
    const [posting, application] = [postingsById.get(id), appliedPostings[id]];
    return { id, company: posting?.company_name ?? application?.company ?? "", title: posting?.title ?? application?.title ?? "", url: posting?.url, at: application?.at };
  });
  return matchRows(entries, tracked, [...postingsById.values()].filter((posting) => !isOwn(posting) && !isSample(posting)));
}

function importRows(entries) {
  const now = Date.now();
  const record = { id: crypto.randomUUID(), at: new Date(now).toISOString(), applied: [], saved: [], own: [] };
  const explored = applicationsByPlace(Object.values(appliedPostings));
  const newestFirst = [...entries].sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const added = newestFirst.map((entry, index) => {
    const id = entry.postingId ?? `own-${crypto.randomUUID()}`;
    // A moment apart, so lists sorted by when they were added show the newest application first.
    if (!entry.postingId) {
      activity.own[id] = { ...entry.details, addedAt: new Date(now - index).toISOString() };
      record.own.push(id);
    }
    return { id, entry };
  });
  refreshOwnPostings();
  for (const { id, entry } of added) {
    if (entry.saved) {
      // Saved some day in the past, one a day, so they don't finish today's quests or plan.
      savedPostings[id] = new Date(now - (IMPORTED_SAVE_DAYS_AGO + record.saved.length) * 86400000).toISOString();
      record.saved.push(id);
      continue;
    }
    const application = { at: entry.at, fresh: false, ...postingFacts(postingsById.get(id)), ...(entry.notes ? { notes: entry.notes } : {}) };
    appliedPostings[id] = withImportedStages(application, entry.stages);
    application.places.filter((place) => !explored.has(place)).forEach(clearFog);
    record.applied.push(id);
  }
  activity.imports = [record];
  showImported(record);
}

// One celebration for the whole list, instead of one for every application, trophy, and level.
function showImported(record) {
  const before = progress;
  clearSearchAndFilters();
  playerActedSinceLoad = true;
  updateGame({ celebrate: false });
  const status = record.applied.length > 0 ? "applied" : "saved";
  selectStatusTab([...statusTabs].find((tab) => tab.dataset.status === status));
  if (status === "applied" && !record.applied.some((id) => inSeason(appliedPostings[id], activity.seasons))) {
    stageFilter = "past";
    resetAndRender();
  }
  saveActivity();
  document.getElementById("pipeline").parentElement.scrollIntoView({ block: "start" });
  const trophies = progress.achievements.filter((achievement, index) => achievement.unlocked && !before.achievements[index].unlocked).length;
  const rewards = [`+${(progress.xp - before.xp).toLocaleString()} XP`];
  if (progress.level > before.level) rewards.push(`level ${progress.level}`);
  if (trophies > 0) rewards.push(`${trophies} ${trophies === 1 ? "trophy" : "trophies"}`);
  burstConfetti();
  playCelebration(activity.wallet.celebration);
  showToast(`📥 Added ${describeCounts(record.applied.length, record.saved.length)}! ${rewards.join(" · ")}`, "info", { label: "Undo", run: () => undoImport(record) });
}

const lastImport = () => [...activity.imports].sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;

function undoImport(record) {
  // Already taken back, maybe on another device.
  if (!activity.imports.some(({ id }) => id === record.id)) return;
  for (const id of [...record.applied, ...record.saved]) delete appliedPostings[id];
  // One that was saved before the import goes back to being saved.
  for (const id of [...record.own, ...record.saved]) delete savedPostings[id];
  for (const id of record.own) delete activity.own[id];
  activity.imports = activity.imports.filter(({ id }) => id !== record.id);
  refreshOwnPostings();
  afterActivityChange();
  showToast(`↩️ Took back ${describeCounts(record.applied.length, record.saved.length)}`, "info");
}

function undoLastImport() {
  const record = lastImport();
  const what = describeCounts(record.applied.length, record.saved.length);
  if (!window.confirm(`Take back ${what}? Anything you've added to them since, like notes and stages, goes too.`)) return false;
  undoImport(record);
  return true;
}

// ---------- Download spreadsheet ----------

function downloadSpreadsheet() {
  const rows = exportRows(
    { applied: appliedPostings, saved: savedPostings },
    {
      postingFor: (id) => postingsById.get(id) ?? null,
      fieldName: (fieldId) => (fieldId ? fieldById(fieldId).name : ""),
      matchFor,
    },
  );
  if (rows.length === 0) {
    showToast("Nothing to download yet. Apply to or save a few internships first.", "info");
    return;
  }
  const fileName = exportFileName();
  saveFile(buildCsv(rows), "text/csv;charset=utf-8", fileName);
  showToast(`⬇️ Downloaded ${fileName} (${rows.length} row${rows.length === 1 ? "" : "s"})`, "info");
}

// ---------- Stats ----------

function currentStats() {
  const applications = Object.entries(appliedPostings).map(([postingId, application]) =>
    application.fieldId ? application : { ...application, fieldId: postingsById.get(postingId)?.fieldId },
  );
  return computeStats(applications);
}

function renderCurrentStats() {
  if (!progress) return;
  const stats = currentStats();
  const applications = Object.values(appliedPostings);
  const resumes = versionStats(applications, activity.resume);
  const news = sectionNews({
    places: [...applicationsByPlace(applications).keys()],
    ghostableIds: ghostable(appliedPostings).map(({ postingId }) => postingId),
    versions: resumes.versions,
  });
  const seen = { ...loadJson(STORAGE_KEYS.statsSeen, {}), [statsSection]: news[statsSection] };
  saveJson(STORAGE_KEYS.statsSeen, seen);
  const withNews = STATS_SECTIONS.map(({ id }) => id).filter((id) => hasNews(news, seen, id));
  renderSectionButtons(statsSection, withNews, chooseStatsSection);
  document.getElementById("stats-toolbar").hidden = statsSection !== "progress";
  document.getElementById("recap-button").hidden = stats.total === 0;

  // Only the open section is made, so a state's fog clears when the map is really on screen.
  if (statsSection === "collection") {
    renderCollection(createQuestMap(applications, { openIn: openInPlace, explore: explorePlace, isLoaded: () => postingsLoaded }), createAlbumCard());
  } else if (statsSection === "improve") {
    renderImprove(stats, { skillsCard: createSkillsCard(), resumes, openVersions: openResumeVersions });
  } else {
    const canStartSeason = Object.keys(seasonApplied()).length >= MIN_SEASON_APPLICATIONS;
    renderProgress(stats, progress, beatenBosses(appliedPostings).length, { startSeason: canStartSeason ? startNewSeason : null, openGoal: openGoalDialog });
  }
}

function chooseStatsSection(sectionId) {
  statsSection = sectionId;
  saveJson(STORAGE_KEYS.statsSection, sectionId);
  renderCurrentStats();
  // Redrawing replaced the button that was pressed.
  document.querySelector("#stats-sections [aria-pressed='true']").focus({ preventScroll: true });
}

const locationFilterFor = (place) => (place === REMOTE ? "remote" : `state:${place}`);

// Internships left to swipe with these filters, with and without the player's other ones.
function countOpen(filters) {
  const isUnseen = unseenCheck();
  const count = (search) => oneCardPerRole(allPostings.filter((posting) => matchesFilters(posting, search) && isUnseen(posting))).length;
  return { fitting: count({ ...currentSearch(), ...filters }), all: count({ ...EMPTY_SEARCH, ...filters }) };
}

const openInPlace = (place) => countOpen({ location: locationFilterFor(place) });

function openDiscover() {
  alertDeck = null;
  setViewMode("discover");
  window.scrollTo({ top: 0 });
}

// Shows a place's internships in Discover.
function explorePlace(place, { clearFilters }) {
  if (clearFilters) clearSearchAndFilters();
  locationSelect.value = locationFilterFor(place);
  openDiscover();
  showToast(`🗺️ Exploring ${placeName(place)}. Set Location to Anywhere to leave.`, "info");
}

/** Open internships like one that didn't work out: the same role if any are left, or else the same field. */
function similarTo(application) {
  const field = application.fieldId;
  if (!field) return null;
  const role = ROLES.find(({ id }) => application.roleIds?.includes(id))?.id;
  for (const filters of [...(role ? [{ field, role }] : []), { field, role: "all" }]) {
    const { fitting, all } = countOpen(filters);
    if (all === 0) continue;
    const open = () => {
      if (fitting === 0) clearSearchAndFilters();
      fieldSelect.value = field;
      updateRoleSelect();
      roleSelect.value = filters.role;
      closeCards();
      planDialog.close();
      openDiscover();
      showToast(`Showing similar internships${fitting === 0 ? ", with your other filters cleared" : ""}. Change them in Filters.`, "info");
    };
    return { count: fitting || all, open };
  }
  return null;
}

/** Saves where older applications were, while their postings are still listed. Returns whether any changed. */
function rememberPlaces() {
  let changed = false;
  for (const [id, application] of Object.entries(appliedPostings)) {
    const posting = postingsById.get(id);
    if (application.places || !posting) continue;
    application.places = placesIn(posting.locations);
    changed = true;
  }
  return changed;
}

// Counts places from newly loaded postings, without a pop-up for every old one.
function updatePlaces() {
  if (!progress || !rememberPlaces()) return;
  updateGame({ celebrate: false });
  if (viewMode === "stats") renderCurrentStats();
}

// ---------- Skill gaps (see skill-gaps.js) ----------

const jobFor = (posting) => ({ id: posting.id, roleKey: posting.roleKey, kinds: postingFacts(posting).roleIds });

// Applications whose posting has left the data still say what kinds of job the player wants.
function ownJobs() {
  const ids = [...new Set([...Object.keys(appliedPostings), ...Object.keys(savedPostings)])];
  return ids.flatMap((id) => {
    const posting = postingsById.get(id);
    if (posting) return [jobFor(posting)];
    return appliedPostings[id]?.roleIds ? [{ id, roleKey: id, kinds: appliedPostings[id].roleIds }] : [];
  });
}

function kindName(kind) {
  return kind.startsWith("field:") ? fieldById(kind.slice("field:".length)).name : ROLES.find((role) => role.id === kind).name;
}

function findSkillGaps(skillsByJob) {
  const found = skillGaps({ ownJobs: ownJobs(), openJobs: shownPostings().filter((posting) => skillsByJob[posting.id]).map(jobFor), skillsByJob, resume: activity.resume, learning: activity.learning });
  return { ...found, kindNames: found.kinds.map(kindName) };
}

function playRecap() {
  const recap = buildRecap(currentStats(), progress, beatenBosses(appliedPostings).length);
  if (recap) openRecap(recap);
}

// ---------- Best matches ----------

// Scores are worked out once per posting and reused until the resume changes.
const matchCache = new Map();
let matchSkills = null;

function clearMatches() {
  matchCache.clear();
  matchSkills = null;
}

function currentSkills() {
  matchSkills ??= resumeSkills(activity.resume);
  return matchSkills;
}

/** How well a posting fits the player's resume ({ score, reasons }), or null with no resume. */
function matchFor(posting) {
  if (currentSkills().length === 0) return null;
  if (!matchCache.has(posting.id)) {
    matchCache.set(posting.id, matchPosting(posting, currentSkills(), stateCodeFrom(activity.answers.profile.location)));
  }
  return matchCache.get(posting.id);
}

// Best matches first (ties go to the newest), or the list as it is when sorting by newest.
// Best matches first (ties go to the newest), or newest first. Either way, freshmen and
// sophomores see programs made for underclassmen ahead of the rest.
function sortPostings(postings) {
  const underclassFirst = (a, b) => isUnderclassPick(b.yearInfo, yearSelect.value) - isUnderclassPick(a.yearInfo, yearSelect.value);
  if (sortMode !== "best" || currentSkills().length === 0) {
    return yearSelect.value === "freshman" || yearSelect.value === "sophomore" ? [...postings].sort(underclassFirst) : postings;
  }
  return [...postings].sort((a, b) => underclassFirst(a, b) || matchFor(b).score - matchFor(a).score || b.date_posted - a.date_posted);
}

function createMatchTag(posting) {
  const match = matchFor(posting);
  if (!match || match.score === 0) return null;
  const reasons = match.reasons.length ? ` · ${match.reasons.join(", ")}` : "";
  return createTag(`⭐ ${match.score}% match${reasons}`, "tag-match");
}

function renderSortControls() {
  sortSelect.value = sortMode;
  document.getElementById("sort-hint").hidden = !(sortMode === "best" && currentSkills().length === 0);
}

// ---------- Job alerts (see alerts.js) ----------

// What's new for an alert, one per role, leaving out roles already swiped in the normal
// deck and ones that were already open somewhere that fits the alert.
function newPostingsFor(alert) {
  const added = newForAlert(alert, allPostings);
  if (added.length === 0) return added;
  const isUnseen = unseenCheck();
  const wasOpen = (posting) =>
    openingsOf(posting).some((opening) => (opening.added ?? 0) <= alert.seenUpTo && matchesSearch(opening, alert.search));
  return oneCardPerRole(added.filter((posting) => isUnseen(posting) && fitsYear(posting) && !wasOpen(posting)));
}

function addAlert() {
  const search = currentSearch();
  if (isEmptySearch(search)) {
    showToast("Search or pick a filter first, like a field or location, then tap 🔔 Alert me.", "info");
  } else if (findAlert(activity.alerts, search)) {
    showToast(`You already have an alert for ${alertName(search)}`, "info");
  } else if (activity.alerts.length >= MAX_ALERTS) {
    showToast(`You can keep ${MAX_ALERTS} alerts. Delete one to add another.`, "info");
    openAlerts();
  } else {
    activity.alerts.push({ search, seenUpTo: newestAdded(allPostings) });
    saveActivity();
    renderAlerts();
    showToast(`🔔 Alert on: ${alertName(search)}. When more are added, you'll see them when you open SwipeHire.`, "info");
  }
}

function removeAlert(alert) {
  activity.alerts = activity.alerts.filter((saved) => saved !== alert);
  saveActivity();
  renderAlerts();
}

// Deals just an alert's new postings, and marks them looked at.
function openAlertDeck(alert) {
  alertDeck = { name: alertName(alert.search), ids: new Set(newPostingsFor(alert).map((posting) => posting.id)) };
  // A background refresh would change the deck under the player.
  playerActedSinceLoad = true;
  activity.alerts = activity.alerts.map((saved) => (saved === alert ? afterLooking(alert, allPostings) : saved));
  saveActivity();
  setViewMode("discover");
  document.getElementById("alert-deck-bar").scrollIntoView({ block: "center" });
}

function closeAlertDeck() {
  if (!alertDeck) return;
  alertDeck = null;
  render();
}

function renderDiscover() {
  const swipes = [appliedPostings, savedPostings, passedPostings].reduce((total, store) => total + Object.keys(store).length, 0);
  discoverView.classList.toggle("knows-swiping", swipes >= SWIPES_TO_LEARN);
  undoButton.disabled = undoStack.length === 0;
  if (!postingsLoaded) return;
  document.getElementById("alert-deck-bar").hidden = !alertDeck;
  if (alertDeck) document.getElementById("alert-deck-name").textContent = `🔔 New for ${alertDeck.name}`;
  const search = currentSearch();
  const inDeck = (posting) => (alertDeck ? alertDeck.ids.has(posting.id) : matchesFilters(posting, search));
  const isUnseen = unseenCheck();
  const deckPostings = sortPostings(oneCardPerRole(allPostings.filter((posting) => inDeck(posting) && isUnseen(posting))));
  renderDeck(deck, deckPostings, buildDeckCardContent, handleSwipe);
  for (const button of deckButtons) button.disabled = deckPostings.length === 0;

  if (deckPostings.length === 0) {
    const emptyState = createElement("div", "deck-empty");
    emptyState.append(
      createElement("span", "deck-empty-icon", "🎉"),
      createElement("p", "deck-empty-title", alertDeck ? "You're all caught up!" : "You've cleared this deck!"),
      createElement(
        "p",
        "deck-empty-text",
        alertDeck
          ? "That's everything new for this alert. Tap Back to full deck to keep going."
          : "Change the filters for a new deck, or check back tomorrow for fresh postings.",
      ),
    );
    deck.replaceChildren(emptyState);
    deckCount.textContent = "";
  } else {
    const noun = deckPostings.length === 1 ? "card" : "cards";
    deckCount.textContent = `${deckPostings.length.toLocaleString()} ${noun} left in this deck`;
  }
}

// ---------- Browse (list) ----------

function createPostingItem(posting) {
  const application = appliedPostings[posting.id];
  const isSaved = posting.id in savedPostings;
  const isClosed = !posting.active;
  const item = createElement("li", "posting");
  item.dataset.postingId = posting.id;
  item.classList.toggle("applied", Boolean(application));
  item.classList.toggle("closed", isClosed);

  const tags = createTags(posting);
  if (isClosed) tags.prepend(createTag("🔒 Closed", "tag-closed"));
  const info = createElement("div", "posting-info");
  info.append(createElement("p", "company", posting.company_name), createJobTitle("h2", "title", posting), tags);

  const saveButton = createElement("button", "button button-secondary save-button", isSaved ? "★" : "☆");
  saveButton.type = "button";
  saveButton.setAttribute("aria-pressed", String(isSaved));
  saveButton.setAttribute("aria-label", isSaved ? "Remove from saved" : "Save for later");
  saveButton.addEventListener("click", () => toggleSaved(posting));

  const appliedButton = createElement(
    "button",
    "button applied-button",
    application ? `✓ Applied ${formatDate(new Date(application.at))}` : "Mark applied",
  );
  appliedButton.type = "button";
  appliedButton.setAttribute("aria-pressed", String(Boolean(application)));
  appliedButton.addEventListener("click", () => toggleApplied(posting));

  const referralButton = createReferralButton(posting);
  if (referralButton) info.append(referralButton);

  if (application) {
    const tracking = createElement("div", "application-tracking");
    tracking.append(createStageSelect(posting, application), createDetailsButton(posting, application), ...createBossButtons(posting, application));
    info.append(tracking);
  }

  const buttons = createElement("div", "posting-buttons");
  const applyControl = isClosed
    ? createElement("span", "button button-secondary closed-label", "Posting closed")
    : createApplyLink(posting, "button button-secondary");
  if (isClosed || posting.url) buttons.append(applyControl);
  buttons.append(createJobDetailsButton(posting), createAnswersButton(posting), isOwn(posting) ? createEditButton(posting) : saveButton, appliedButton);
  const actions = createElement("div", "posting-actions");
  actions.append(createElement("span", "posted", isOwn(posting) ? `Added ${formatDate(new Date(posting.date_posted * 1000))}` : formatPostedAge(posting)), buttons);

  item.append(createAvatar(posting), info, actions);
  return item;
}

// A job title that opens the posting's details when tapped or when Enter or Space is
// pressed on it. It's text acting as a button (role="button"), so long titles still
// get the card's three-line limit, and the deck doesn't start a drag from it.
function createJobTitle(tag, className, posting) {
  const heading = createElement(tag, className);
  const title = createElement("span", "title-button", posting.title);
  title.setAttribute("role", "button");
  title.tabIndex = 0;
  title.title = "Job details";
  title.addEventListener("click", () => openJobDetails(posting));
  title.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openJobDetails(posting);
  });
  heading.append(title);
  return heading;
}

// Opens the Answers panel with {company} and {role} filled in for this posting.
function createAnswersButton(posting) {
  const button = createElement("button", "button button-secondary answers-button", "📋");
  button.type = "button";
  button.title = "Your saved answers for this application";
  button.setAttribute("aria-label", `Your saved answers, filled in for ${posting.company_name}`);
  button.addEventListener("click", () => openAnswers(posting));
  return button;
}

// Opens the notes and dates for an application; a dot shows when it already has some.
function createDetailsButton(posting, application) {
  // At the OA or Interview stage, the button shows how much prep is done.
  const kind = prepKind(currentStage(application));
  let text = hasDetails(application) ? "📝 Details •" : "📝 Details";
  if (kind) {
    const prep = prepProgress(application, kind);
    text = `📝 Details · 🎯 ${prep.complete ? "✓" : `${prep.done}/${prep.total}`}`;
  }
  if (currentStage(application) === "offer" && !hasOfferDetails(application)) text = "📝 Details · 🎉 Add offer";
  const button = createElement("button", "button button-secondary details-button", text);
  button.type = "button";
  button.setAttribute("aria-label", `${kind ? "Prep, notes," : "Notes"} and dates for your application to ${posting.company_name}`);
  button.addEventListener("click", () => openDetails(posting));
  return button;
}

// A way into the battle, while there's a boss to beat.
function createBossButtons(posting, application) {
  const kind = prepKind(currentStage(application));
  if (!kind || application.battles?.[kind]) return [];
  const boss = bossFor(posting.id, kind, posting.company_name);
  const button = createElement("button", "button button-secondary details-button fight-boss-button", `${boss.icon} Fight boss · ❤️ ${bossHealth(application, kind)}`);
  button.type = "button";
  button.setAttribute("aria-label", `Fight ${boss.name}`);
  button.addEventListener("click", () => openDetails(posting));
  return [button];
}

const COPIED_FEEDBACK_MS = 1500;

// A posting for filling in {company} and {role}, even if it has left the internship data.
function postingFor(postingId, application) {
  return postingsById.get(postingId) ?? { company_name: application.company ?? "the company", title: application.title ?? "role" };
}

// An application's notes, dates, and boss still open after its posting has left the data.
function openApplication(postingId) {
  openDetails({ id: postingId, ...postingFor(postingId, appliedPostings[postingId]) });
}

function createNudgeButton(text, label, onClick) {
  const button = createElement("button", "button button-secondary nudge-button", text);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

// Ways to follow up, snooze, or stop reminders, for the Follow up card and Today's plan.
function createFollowUpButtons({ postingId, application }) {
  const posting = postingFor(postingId, application);
  const company = posting.company_name;
  const copyButton = createNudgeButton("📋 Copy message", `Copy a follow-up message for ${company}`, async () => {
    const entry = followUpAnswer(activity.answers);
    saveActivity();
    const copied = await copyText(fillIn(entry.answer, posting));
    copyButton.textContent = copied ? "✓ Copied" : "Couldn't copy";
    setTimeout(() => {
      copyButton.textContent = "📋 Copy message";
    }, COPIED_FEEDBACK_MS);
  });
  const doneButton = createNudgeButton("✓ Followed up", `Mark ${company} as followed up`, () => {
    appliedPostings[postingId] = withFollowUp(application);
    showToast(`📨 Followed up with ${company}  +${FOLLOW_UP_REWARD.xp} XP · +${FOLLOW_UP_REWARD.coins} 🪙`, "xp");
    afterActivityChange();
  });
  doneButton.classList.replace("button-secondary", "applied-button");
  const snoozeButton = createNudgeButton("Snooze 7 days", `Remind me about ${company} in a week`, () => {
    appliedPostings[postingId] = withSnooze(application);
    showToast(`😴 Snoozed ${company} for a week`, "info");
    afterActivityChange();
  });
  const offButton = createNudgeButton("✕", `Don't remind me about ${company}`, () => {
    appliedPostings[postingId] = withRemindersOff(application);
    showToast(`No more follow-up reminders for ${company}`, "info");
    afterActivityChange();
  });
  offButton.title = "Don't remind me";

  const buttons = createElement("div", "nudge-buttons");
  // After 60 days, calling it ghosted is how to stop the reminders.
  const ghostButton = createNudgeButton("👻 Ghosted", `Mark ${company} as ghosted`, () => markGhosted(postingId));
  buttons.append(copyButton, doneButton, snoozeButton, canGhost(application) ? ghostButton : offButton);
  return buttons;
}

// Applications that have been quiet for two weeks.
// This season's applications (see seasons.js). Browse, Today's plan, follow-ups,
// Upcoming, and offers use these; the game counts every season.
function seasonApplied() {
  return seasonApplications(appliedPostings, activity.seasons);
}

function renderNudges() {
  // Following up doesn't matter once an offer is accepted.
  const nudges = acceptedOffer(seasonApplied()) ? [] : followUpNudges(seasonApplied());
  document.getElementById("nudges").hidden = nudges.length === 0;
  document.getElementById("nudge-list").replaceChildren(
    ...nudges.map((nudge) => {
      const company = postingFor(nudge.postingId, nudge.application).company_name;
      const item = createElement("li", "nudge");
      item.append(createElement("p", "nudge-text", `${company} · ${nudge.daysQuiet} days with no reply yet`), createFollowUpButtons(nudge));
      return item;
    }),
  );
}

// ---------- Today's plan (see daily-plan.js) ----------

// Saved postings still open and not applied to, one per role, newest first.
function savedToApply() {
  const savedOpen = Object.keys(savedPostings)
    .map((id) => postingsById.get(id))
    .filter((posting) => posting?.active && !appliedPostings[posting.id] && !appliedOpening(posting))
    .sort((a, b) => b.date_posted - a.date_posted);
  return oneCardPerRole(savedOpen);
}

function planState() {
  return {
    applied: seasonApplied(),
    appliedFor: (postingId) => {
      const posting = postingsById.get(postingId);
      return appliedPostings[postingId] ?? appliedPostings[posting && appliedOpening(posting)?.id];
    },
    toApply: savedToApply(),
    isSoon: applySoon,
    savedDates: Object.values(savedPostings),
    seasonDone: Boolean(acceptedOffer(seasonApplied())),
  };
}

// The accepted offer's company, for the line that replaces Today's plan.
function planOptions() {
  const accepted = acceptedOffer(seasonApplied());
  return { acceptedCompany: accepted && postingFor(accepted.postingId, accepted.application).company_name };
}

/**
 * Brings the plan up to date and redraws it. A new day's plan isn't saved until
 * the player does something: a tab left open overnight may hold old progress,
 * and saving by itself would overwrite what they've done on another device.
 */
function refreshPlan() {
  if (!startupDone) return;
  const state = planState();
  if (showingArrived) {
    // The other device already worked out whether today is done. Saving this device's
    // answer too could have the two correcting each other forever.
    renderPlan(planRows(updatedPlan(activity.plan, state), state), planOptions());
    return;
  }
  const daysBefore = activity.plan.doneDays.length;
  activity.plan = updatedPlan(activity.plan, state);
  renderPlan(planRows(activity.plan, state), planOptions());
  const daysDone = activity.plan.doneDays.length;
  if (daysDone === daysBefore) return;
  saveActivity();
  updateGame({ celebrate: true });
  if (daysDone > daysBefore) {
    showToast(`☀️ Today's plan is done!  +${PLAN_REWARD.xp} XP · +${PLAN_REWARD.coins} 🪙`, "trophy");
    burstConfetti();
  }
}

function openPlanRow(row) {
  if (row.kind === "save") {
    planDialog.close();
    setViewMode("discover");
    deck.scrollIntoView({ block: "center" });
    return;
  }
  const posting = postingsById.get(row.postingId);
  if (row.kind === "apply") openJobDetails(posting);
  else openApplication(row.postingId);
}

function checkPlanDate(row, checked) {
  activity.plan = withDateChecked(activity.plan, row.eventId, checked);
  saveActivity();
  refreshPlan();
}

// ---------- Apply soon (saved postings likely to close; see apply-soon.js) ----------

function applySoon(posting) {
  // It goes by how long a posting has been up, which nobody knows for the player's own.
  return !isOwn(posting) && isApplySoon(posting, { saved: posting.id in savedPostings, applied: posting.id in appliedPostings });
}

function applySoonCount() {
  return Object.keys(savedPostings).filter((id) => {
    const posting = postingsById.get(id);
    return posting && applySoon(posting);
  }).length;
}

function showApplySoon() {
  selectStatusTab([...statusTabs].find((tab) => tab.dataset.status === "saved"));
  setViewMode("browse");
  window.scrollTo({ top: document.getElementById("browse-view").offsetTop, behavior: "smooth" });
}

function createApplySoonRow(count) {
  const item = createElement("li", "upcoming-row");
  const button = createElement("button", "upcoming-item soon");
  button.type = "button";
  const noun = count === 1 ? "saved posting may close" : "saved postings may close";
  button.append(
    createElement("span", "upcoming-icon", "⏳"),
    createElement("span", "upcoming-what", `${count} ${noun} soon`),
    createElement("span", "upcoming-when", "See them"),
  );
  button.addEventListener("click", showApplySoon);
  item.append(button);
  return item;
}

function renderSavedTab() {
  const count = postingsLoaded ? applySoonCount() : 0;
  const tab = [...statusTabs].find((candidate) => candidate.dataset.status === "saved");
  tab.textContent = count > 0 ? `Saved · ⏳${count}` : "Saved";
  tab.setAttribute("aria-label", count > 0 ? `Saved, ${count} to apply to soon` : "Saved");
}

function listHeading(title, subtitle) {
  const item = createElement("li", "list-heading");
  item.append(createElement("h3", "list-heading-title", title));
  if (subtitle) item.append(createElement("p", "list-heading-subtitle", subtitle));
  return item;
}

// The next interviews, assessments, and follow-ups across all applications,
// after a line about saved postings that may close soon.
function renderUpcoming() {
  const upcoming = upcomingEvents(seasonApplied());
  const soonCount = postingsLoaded && !acceptedOffer(seasonApplied()) ? applySoonCount() : 0;
  renderSavedTab();
  document.getElementById("upcoming").hidden = upcoming.length === 0 && soonCount === 0;
  document.getElementById("upcoming-list").replaceChildren(
    ...(soonCount > 0 ? [createApplySoonRow(soonCount)] : []),
    ...upcoming.map(({ postingId, application, event, time }) => {
      const type = eventType(event.type);
      const posting = postingsById.get(postingId);
      const company = posting?.company_name ?? application.company ?? "An application";
      const when = formatEventTime(time, new Date(), { dayOnly: event.type === "answer-by" });
      const item = createElement("li", "upcoming-row");
      const button = createElement("button", `upcoming-item${/^(Today|Tomorrow)/.test(when) ? " soon" : ""}`);
      button.type = "button";
      button.disabled = !posting;
      button.append(
        createElement("span", "upcoming-icon", type.icon),
        createElement("span", "upcoming-what", `${event.label || type.name} · ${company}`),
        createElement("span", "upcoming-when", when),
      );
      if (posting) button.addEventListener("click", () => openDetails(posting));
      item.append(button, createCalendarMenu(event, application, { url: posting?.url ?? "", label: "📅" }));
      return item;
    }),
  );
}

// The picker for where an application stands (Applied, OA, Interview, Offer, Rejected).
function createStageSelect(posting, application) {
  const label = createElement("label", "stage-picker");
  label.append(createElement("span", "visually-hidden", `Stage of your application to ${posting.company_name}`));
  const select = createElement("select", "stage-select");
  const stages = STAGES.filter((stage) => stage.id !== "ghosted" || currentStage(application) === "ghosted" || canGhost(application));
  for (const stage of stages) select.append(new Option(`${stage.icon} ${stage.name}`, stage.id));
  select.value = currentStage(application);
  select.dataset.stage = select.value;
  select.addEventListener("change", () => changeStage(posting, select.value));
  label.append(select);
  return label;
}

// Hearing back with good news means the interview or assessment before it is done, so its boss falls.
function withEarlierBossBeaten(application, nextStage) {
  const stage = currentStage(application);
  const movingUp = (stage === "assessment" && ["interview", "offer"].includes(nextStage)) || (stage === "interview" && nextStage === "offer");
  if (!movingUp || application.battles?.[stage]) return application;
  const { xp, coins } = BOSS_REWARDS[stage];
  showToast(`💥 ${stage === "interview" ? "Boss" : "Mini-boss"} defeated!  +${xp} XP · +${coins} 🪙`, "trophy");
  return withBossBeaten(application, stage);
}

function changeStage(posting, stageId) {
  const before = appliedPostings[posting.id];
  const after = withStage(withEarlierBossBeaten(before, stageId), stageId);
  // Leaving the Offer stage takes back accepting it.
  if (stageId !== "offer") delete after.accepted;
  appliedPostings[posting.id] = after;
  const stage = stageById(stageId);
  const newlyReached = !before.reached?.[stageId] && after.reached[stageId];
  const isOver = ["rejected", "ghosted"].includes(stageId) && newlyReached;
  if (newlyReached && !isOver) {
    showToast(`${stage.icon} ${stage.name} with ${posting.company_name}!  +${stage.xp} XP · +${stage.coins} 🪙`, "trophy");
    if (stageId === "offer") {
      burstConfetti();
      playCelebration(activity.wallet.celebration);
    }
  } else if (!isOver) {
    showToast(`Moved ${posting.company_name} to ${stage.name}`, "info");
  }
  afterActivityChange();
  if (isOver) {
    revealCard(posting.id, stageId === "rejected" ? `Every no gets you closer to a yes. +${stage.xp} XP` : "Their loss. If they ever reply, just change the stage.");
  }
  // Last, so trophies and quests finished by the move don't push it off the screen.
  if (newlyReached && prepKind(stageId)) {
    const boss = bossFor(posting.id, stageId, posting.company_name);
    showToast(`${boss.icon} ${boss.name} appears! Prep to weaken it.`, "trophy");
  }
}

// Accepting an offer ends the season: the biggest celebration, and no more asking to apply.
function acceptOffer(postingId, accepted) {
  const company = postingFor(postingId, appliedPostings[postingId]).company_name;
  for (const application of Object.values(seasonApplied())) delete application.accepted;
  if (accepted) appliedPostings[postingId].accepted = new Date().toISOString();
  afterActivityChange();
  refreshPlan();
  renderNudges();
  renderUpcoming();
  if (!accepted) {
    showToast(`Took back accepting ${company}. Good luck with the rest of your hunt!`, "info");
    return;
  }
  burstConfetti(400);
  playCelebration(activity.wallet.celebration);
  showToast(`🎓 You accepted ${company}! Season complete. Congratulations!`, "trophy");
}

// Everything that shows this season's applications.
function afterSeasonChange() {
  stageFilter = "all";
  afterActivityChange();
  refreshPlan();
  renderNudges();
  renderUpcoming();
}

// A clean slate for next year's hunt, after an offer or not; last season's applications move to Past seasons.
function startNewSeason() {
  const ending = acceptedOffer(seasonApplied()) ? "" : " Every application taught you something, and this one will go better.";
  if (!window.confirm(`Start a new season?${ending} Your applications move to 📦 Past seasons in Browse, and Today's plan starts asking you to apply again. Your level, coins, and trophies stay.`)) return;
  activity.seasons = withNewSeason(activity.seasons);
  planDialog.close();
  detailsDialog.close();
  afterSeasonChange();
  showToast("🌱 A new season begins! Changed your mind? Go back from 📦 Past seasons in Browse.", "trophy");
}

function undoNewSeason() {
  activity.seasons = withoutLatestSeason(activity.seasons);
  afterSeasonChange();
  showToast("Back to your last season.", "info");
}

// Also works after the posting has left the data.
function markGhosted(postingId) {
  changeStage({ id: postingId, ...postingFor(postingId, appliedPostings[postingId]) }, "ghosted");
}

// The Applied tab's strip of stages with counts; tapping one shows only those applications.
function renderPipeline() {
  const pipeline = document.getElementById("pipeline");
  pipeline.hidden = statusFilter !== "applied";
  document.getElementById("export-browse-row").hidden = statusFilter !== "applied";
  document.getElementById("compare-button").hidden = currentOffers(seasonApplied()).length < 2;
  if (pipeline.hidden) return;
  // Counted here, not taken from the game progress, which updates after the list redraws.
  const applications = Object.values(seasonApplied());
  const past = pastCount(appliedPostings, activity.seasons);
  const countAt = (stageId) => applications.filter((application) => currentStage(application) === stageId).length;
  const chips = [
    { id: "all", label: `All ${applications.length}` },
    ...STAGES.filter((stage) => stage.id !== "ghosted" || stageFilter === "ghosted" || countAt("ghosted") > 0).map((stage) => ({ id: stage.id, label: `${stage.icon} ${stage.shortName} ${countAt(stage.id)}` })),
    ...(past > 0 ? [{ id: "past", label: `📦 Past seasons ${past}` }] : []),
  ];
  pipeline.replaceChildren(
    ...chips.map((chip) => {
      const button = createElement("button", `pipeline-chip stage-${chip.id}`, chip.label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(stageFilter === chip.id));
      button.addEventListener("click", () => {
        stageFilter = chip.id;
        resetAndRender();
      });
      return button;
    }),
  );
}

function createSkeletonItem() {
  const item = createElement("li", "posting skeleton");
  item.setAttribute("aria-hidden", "true");
  const info = createElement("div", "posting-info");
  info.append(createElement("div", "skeleton-line short"), createElement("div", "skeleton-line"));
  item.append(createElement("div", "avatar"), info);
  return item;
}

const EMPTY_LIST_TEXT = {
  applied: "No applications yet. Swipe up in Discover or press \"Mark applied\" after you apply. Applied somewhere else? Use + Add an internship, or 📥 Import a list to bring in a whole spreadsheet.",
  saved: "Nothing saved yet. Swipe right in Discover or press ☆ to save postings for later.",
  passed: "Internships you swipe left on show up here, in case you change your mind.",
  hidden: "The only matches are from companies you've hidden. Show them again from the top of Passed.",
  all: "No internships match these filters. Try clearing the search or picking \"Anywhere\".",
};

// Saved or applied postings (open ones first), including any that have closed since.
function trackedPostings() {
  const ids = Object.keys(statusFilter === "applied" ? appliedPostings : savedPostings);
  return ids
    .map((id) => postingsById.get(id))
    .filter(Boolean)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.date_posted - a.date_posted);
}

function renderBrowse() {
  if (!postingsLoaded) return;
  renderPipeline();
  renderPassedCount();
  renderHiddenCompanies();
  const own = ownPostings();
  const everything = own.length > 0 ? [...own, ...shownPostings()].sort((a, b) => b.date_posted - a.date_posted) : shownPostings();
  if (statusFilter === "passed") {
    renderPassedList();
    return;
  }
  const source = statusFilter === "all" ? everything : trackedPostings();
  const search = currentSearch();
  let matching = source.filter((posting) => matchesFilters(posting, search) && matchesStatus(posting));
  // Saved and Applied list each posting; All shows one per role, as the one you're tracking if there is one.
  if (statusFilter === "all") matching = oneCardPerRole(matching, isTracked).map((posting) => appliedOpening(posting) ?? posting);
  matching = sortPostings(matching);
  const noun = matching.length === 1 ? "internship" : "internships";
  summary.textContent = `${matching.length.toLocaleString()} ${noun}`;
  if (statusFilter === "saved") {
    renderSavedList(matching);
  } else {
    postingList.replaceChildren(...matching.slice(0, visibleCount).map(createPostingItem));
  }
  showMoreButton.hidden = matching.length <= visibleCount;
  listMessage.hidden = matching.length > 0;
  listMessage.textContent = EMPTY_LIST_TEXT[statusFilter === "all" && hasHiddenMatch(search) ? "hidden" : statusFilter];
  renderSeasonNote();
  renderSessionStart(statusFilter === "saved");
}

// ---------- Passed (see passed.js) ----------

// Roles passed on that aren't being tracked since, newest pass first. A hidden company's
// are left out, because bringing one back wouldn't put it in Discover.
function currentPassedRoles() {
  const find = postingFinder([...allPostings, ...closedPostings]);
  return passedRoles(passedPostings, find).filter(
    ({ posting }) => !openingsOf(posting).some(isTracked) && !isHiddenCompany(activity.hidden, posting.company_name),
  );
}

function renderPassedList() {
  const search = currentSearch();
  // A role fits if any of its cities does, like its card in Discover.
  const matching = currentPassedRoles().filter(({ posting }) => openingsOf(posting).some((opening) => matchesFilters(opening, search)));
  summary.textContent = `${matching.length.toLocaleString()} passed`;
  postingList.replaceChildren(...matching.slice(0, visibleCount).map(createPassedItem));
  showMoreButton.hidden = matching.length <= visibleCount;
  listMessage.hidden = matching.length > 0;
  listMessage.textContent = Object.keys(passedPostings).length > 0 && !isEmptySearch(search) ? EMPTY_LIST_TEXT.all : EMPTY_LIST_TEXT.passed;
  renderSeasonNote();
  renderSessionStart(false);
}

function forgetPass(keys) {
  for (const key of keys) delete passedPostings[key];
}

function createPassedItem({ posting, passedAt, keys }) {
  const isClosed = !posting.active;
  const item = createElement("li", "posting passed");
  item.dataset.postingId = posting.id;
  item.classList.toggle("closed", isClosed);

  const tags = createTags(posting);
  if (isClosed) tags.prepend(createTag("🔒 Closed", "tag-closed"));
  const info = createElement("div", "posting-info");
  info.append(createElement("p", "company", posting.company_name), createJobTitle("h2", "title", posting), tags);

  const buttons = createElement("div", "posting-buttons");
  if (isClosed) {
    buttons.append(createElement("span", "button button-secondary closed-label", "Posting closed"));
  } else {
    const bringBack = createElement("button", "button button-secondary", "↩️ Bring back");
    bringBack.type = "button";
    bringBack.setAttribute("aria-label", `Bring back ${posting.title} at ${posting.company_name} to Discover`);
    bringBack.addEventListener("click", () => {
      forgetPass(keys);
      showToast(`↩️ ${posting.company_name} is back in Discover`, "info");
      afterActivityChange();
    });
    const save = createElement("button", "button applied-button", "⭐ Save");
    save.type = "button";
    save.setAttribute("aria-label", `Save ${posting.title} at ${posting.company_name}`);
    save.addEventListener("click", () => {
      forgetPass(keys);
      markSaved(posting);
      afterActivityChange();
    });
    buttons.append(createJobDetailsButton(posting), bringBack, save);
  }
  const actions = createElement("div", "posting-actions");
  actions.append(createElement("span", "posted", `Passed ${passedAgo(passedAt)}`), buttons);
  item.append(createAvatar(posting), info, actions);
  return item;
}

// The Passed tab's count, so it's clear there's something to look back at.
function renderPassedCount() {
  const tab = [...statusTabs].find((candidate) => candidate.dataset.status === "passed");
  const count = postingsLoaded ? currentPassedRoles().length : 0;
  tab.textContent = count > 0 ? `Passed ${count}` : "Passed";
}

// ---------- Hidden companies (see hidden-companies.js) ----------

/** The company's open internships that hiding it keeps out of sight, one per role. */
function hiddenRolesAt(company) {
  const key = hiddenKey(company);
  return oneCardPerRole(allPostings.filter((posting) => hiddenKey(posting.company_name) === key && !openingsOf(posting).some(isTracked)));
}

function hasHiddenMatch(search) {
  return allPostings.some((posting) => isHiddenCompany(activity.hidden, posting.company_name) && matchesFilters(posting, search));
}

function hideCompanyAndTell(company) {
  const key = hiddenKey(company);
  hideCompany(activity.hidden, company);
  // Undoing a swipe can't bring back a card from a hidden company.
  for (let index = undoStack.length - 1; index >= 0; index--) {
    if (hiddenKey(undoStack[index].posting.company_name) === key) undoStack.splice(index, 1);
  }
  const keepsTracked = [...Object.keys(appliedPostings), ...Object.keys(savedPostings)].some(
    (id) => hiddenKey(postingsById.get(id)?.company_name ?? appliedPostings[id]?.company ?? "") === key,
  );
  const message = hiddenMessage(company, hiddenRolesAt(company).length, keepsTracked);
  afterActivityChange();
  showToast(message, "info", { label: "Undo", run: () => showCompanyAgain(company) });
}

function showCompanyAgain(company) {
  unhideCompany(activity.hidden, company);
  afterActivityChange();
  showToast(`👁️ Showing ${company} again`, "info");
}

// At the top of Passed, each hidden company with a way to show it again.
function renderHiddenCompanies() {
  const section = document.getElementById("hidden-companies");
  const names = hiddenCompanyNames(activity.hidden);
  section.hidden = statusFilter !== "passed" || names.length === 0;
  if (section.hidden) return;
  document.getElementById("hidden-list").replaceChildren(
    ...names.map((name) => {
      const count = hiddenRolesAt(name).length;
      const item = createElement("li", "hidden-company");
      const label = createElement("div", "hidden-label");
      label.append(createElement("span", "hidden-name", name), createElement("span", "hidden-count", count === 0 ? "None open now" : `${count.toLocaleString()} open`));
      const button = createElement("button", "button button-secondary", "Show again");
      button.type = "button";
      button.setAttribute("aria-label", `Show ${name} again`);
      button.addEventListener("click", () => showCompanyAgain(name));
      item.append(label, button);
      return item;
    }),
  );
}

// Under Past seasons, when this one started, and a way back to the last one.
function renderSeasonNote() {
  const note = document.getElementById("season-note");
  const start = seasonStart(activity.seasons);
  note.hidden = statusFilter !== "applied" || stageFilter !== "past" || !start;
  if (note.hidden) return;
  const day = new Date(start).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  document.getElementById("season-note-text").textContent = `These are from before your new season began on ${day}. They still count toward your level and trophies.`;
}

// Saved: postings to apply to soon at the top, then the rest, then closed ones.
function renderSavedList(matching) {
  const { soon, rest } = savedListOrder(matching, applySoon);
  const shown = [...soon, ...rest].slice(0, visibleCount);
  const items = shown.map(createPostingItem);
  if (soon.length > 0) {
    const noun = soon.length === 1 ? "posting" : "postings";
    items.splice(0, 0, listHeading(`⏳ Apply soon · ${soon.length}`, `Saved ${noun} under 3 weeks old. ${APPLY_SOON_REASON}`));
    if (rest.length > 0 && shown.length > soon.length) items.splice(soon.length + 1, 0, listHeading("Everything else"));
  }
  postingList.replaceChildren(...items);
}

// ---------- Page ----------

function render() {
  // Also catches companies hidden on another device.
  if (postingsLoaded && hiddenInFilters !== hiddenNow()) refillFilterOptions();
  updateFilterCount();
  updateHomeScreenCard({ applicationCount: Object.keys(appliedPostings).length, isGuest: !currentUser, isDemo });
  renderSortControls();
  renderAlerts();
  renderApplyCheck();
  refreshPlan();
  discoverView.hidden = viewMode !== "discover";
  browseView.hidden = viewMode !== "browse";
  document.getElementById("stats-view").hidden = viewMode !== "stats";
  document.getElementById("friends-view").hidden = viewMode !== "friends";
  // Search, filters, and sorting pick postings; they don't apply to stats or friends.
  const browsingPostings = viewMode === "discover" || viewMode === "browse";
  for (const id of ["toolbar", "sort-row"]) document.getElementById(id).hidden = !browsingPostings;
  if (!browsingPostings) document.getElementById("sort-hint").hidden = true;
  for (const tab of modeTabs) tab.setAttribute("aria-selected", String(tab.dataset.mode === viewMode));
  if (viewMode === "discover") {
    renderDiscover();
  } else if (viewMode === "browse") {
    renderBrowse();
  } else if (viewMode === "stats") {
    renderCurrentStats();
  }
}

function resetAndRender() {
  visibleCount = PAGE_SIZE;
  render();
}

function fillSelect(select, values) {
  for (const value of values) {
    select.append(new Option(value, value));
  }
}

// How many roles have a posting with each key, to match the number of cards a filter shows.
function countBy(postings, getKeys) {
  const counts = new Map();
  for (const openings of groupByRole(postings).values()) {
    for (const key of new Set(openings.flatMap((posting) => [...getKeys(posting)]))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

function createOptionGroup(label, options) {
  const group = document.createElement("optgroup");
  group.label = label;
  for (const [text, value, count] of options) {
    group.append(new Option(`${text} (${count.toLocaleString()})`, value));
  }
  return group;
}

// Adds every field that has at least one posting, with posting counts.
function fillFieldSelect(postings) {
  const fieldCounts = countBy(postings, (posting) => [posting.fieldId]);
  for (const field of FIELDS.filter((field) => fieldCounts.has(field.id))) {
    fieldSelect.append(new Option(`${field.emoji} ${field.name} (${fieldCounts.get(field.id).toLocaleString()})`, field.id));
  }
}

// Specific roles only exist for some fields, so the Role filter appears once
// such a field is picked and lists the roles in it.
function updateRoleSelect() {
  const postingsInField = shownPostings().filter((posting) => posting.fieldId === fieldSelect.value);
  const roleCounts = countBy(postingsInField, (posting) => posting.roleIds);
  const options = ROLES.filter((role) => roleCounts.has(role.id)).map(
    (role) => new Option(`${role.name} (${roleCounts.get(role.id).toLocaleString()})`, role.id),
  );
  roleSelect.replaceChildren(new Option("All roles", "all"), ...options);
  roleFilter.hidden = options.length === 0;
}

// Adds metro areas and states that have at least one posting, with posting counts.
function fillLocationSelect(postings) {
  const remoteCount = oneCardPerRole(postings.filter((posting) => posting.isRemoteUs)).length;
  locationSelect.querySelector('option[value="remote"]').textContent = `Remote in the US (${remoteCount})`;

  const metroCounts = countBy(postings, (posting) => posting.metroIds);
  const metroOptions = METRO_AREAS.filter((metro) => metroCounts.has(metro.id)).map((metro) => [
    metro.name,
    `metro:${metro.id}`,
    metroCounts.get(metro.id),
  ]);

  const stateCounts = countBy(postings, (posting) => posting.stateCodes);
  const stateOptions = Object.entries(STATE_NAMES)
    .filter(([code]) => stateCounts.has(code))
    .sort(([, nameA], [, nameB]) => nameA.localeCompare(nameB))
    .map(([code, name]) => [name, `state:${code}`, stateCounts.get(code)]);

  locationSelect.append(createOptionGroup("Metro areas", metroOptions), createOptionGroup("States", stateOptions));
}

function showLoading() {
  postingList.replaceChildren(...Array.from({ length: SKELETON_CARD_COUNT }, createSkeletonItem));
  summary.textContent = "Loading the latest internships…";
  const loadingCard = createElement("div", "deck-card deck-loading");
  loadingCard.append(createElement("span", "deck-empty-icon", "🃏"), createElement("p", "deck-empty-title", "Shuffling the deck…"));
  deck.replaceChildren(loadingCard);
  deckCount.textContent = "";
}

async function fetchListings(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// Both lists together. If one can't load, the other is enough to play with.
async function fetchAllListings() {
  const [simplify, adzuna] = await Promise.allSettled([
    fetchListings(SIMPLIFY_LISTINGS_URL),
    fetchListings(ADZUNA_LISTINGS_URL),
  ]);
  if (simplify.status === "rejected" && adzuna.status === "rejected") throw simplify.reason;
  return [simplify, adzuna].flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}

// Adds what filters and matching need (states, metro areas, field, roles, school
// years) to a posting, once.
function enrichPosting(posting) {
  posting.locations ??= [];
  posting.terms ??= [];
  posting.degrees ??= [];
  posting.stateCodes = new Set(posting.locations.map(stateCodeOf).filter(Boolean));
  posting.metroIds = new Set(posting.locations.map(metroIdOf).filter(Boolean));
  posting.isRemoteUs = posting.locations.some(isRemoteUs);
  if (!isOwn(posting) && !isSample(posting)) posting.fieldId = fieldIdOf(posting);
  // The role list describes computing jobs, so only SimplifyJobs postings and the player's own computing ones get roles.
  const hasRoles = isOwn(posting) ? posting.fieldId === "computing" : posting.source !== "adzuna";
  posting.roleIds = new Set(hasRoles ? roleIdsOf(posting) : []);
  posting.yearInfo = yearInfo(posting);
  // The player's own internships are never combined with others.
  posting.roleKey = isOwn(posting) ? posting.id : roleKeyOf(posting);
  return posting;
}

// The hidden companies that the filter menus' counts leave out.
let hiddenInFilters = "";
const hiddenNow = () => Object.keys(activity.hidden).sort().join();

// The filter menus list what's in the postings, so they're rebuilt when new postings
// arrive or companies are hidden, keeping whatever the player has selected.
function refillFilterOptions() {
  const selected = { term: termSelect.value, field: fieldSelect.value, role: roleSelect.value, location: locationSelect.value };
  const postings = shownPostings();
  hiddenInFilters = hiddenNow();
  termSelect.replaceChildren(termSelect.options[0]);
  fieldSelect.replaceChildren(fieldSelect.options[0]);
  for (const group of locationSelect.querySelectorAll("optgroup")) group.remove();
  const terms = new Set(postings.flatMap((posting) => posting.terms));
  fillSelect(termSelect, [...terms].filter((term) => term !== "N/A").sort());
  fillFieldSelect(postings);
  fillLocationSelect(postings);
  const payCount = oneCardPerRole(postings.filter(showsPay)).length;
  paySelect.querySelector(`option[value="${SHOWS_PAY}"]`).textContent = `Listed (${payCount.toLocaleString()})`;
  termSelect.value = selected.term;
  fieldSelect.value = selected.field;
  locationSelect.value = selected.location;
  // A choice that no longer exists falls back to "all".
  for (const select of [termSelect, fieldSelect, locationSelect]) if (!select.value) select.value = "all";
  updateRoleSelect();
  if ([...roleSelect.options].some((option) => option.value === selected.role)) roleSelect.value = selected.role;
}

// Puts a set of open postings in the deck and lists.
function useOpenPostings(openPostings) {
  allPostings = [...openPostings, ...(demo?.postings ?? [])].map(enrichPosting).filter((posting) => posting.active).sort((a, b) => b.date_posted - a.date_posted);
  linkRepeats([...closedPostings, ...allPostings]);
  openRoles = groupByRole(allPostings);
  postingsById = new Map([...closedPostings, ...allPostings].map((posting) => [posting.id, posting]));
  clearMatches();
  refreshOwnPostings();
  refillFilterOptions();
  updatePlaces();
}

/**
 * The open postings: the trimmed file the GitHub Action builds, or (if that
 * can't be loaded) the original two sources, from which closed postings are
 * kept too.
 */
async function fetchOpenPostings() {
  try {
    const postings = await fetchListings(OPEN_POSTINGS_URL);
    if (Array.isArray(postings) && postings.length > 0) return postings;
  } catch {
    // Falls back to the original sources below.
  }
  const listings = (await fetchAllListings()).filter((posting) => posting.is_visible !== false);
  closedPostings = listings.filter((posting) => !posting.active).map(enrichPosting);
  closedPostingsLoaded = true;
  return listings.filter((posting) => posting.active);
}

// Closed postings are only needed for Saved and Applied history and "posting
// closed" alerts, so they load after the deck appears.
async function loadClosedPostings() {
  if (closedPostingsLoaded) return;
  try {
    closedPostings = (await fetchListings(CLOSED_POSTINGS_URL)).map(enrichPosting);
  } catch {
    return; // Saved and applied postings still show while open; closed ones just won't be listed this time.
  }
  closedPostingsLoaded = true;
  linkRepeats([...closedPostings, ...allPostings]);
  for (const posting of closedPostings) if (!postingsById.has(posting.id)) postingsById.set(posting.id, posting);
  updatePlaces();
  announceClosedSavedPostings();
  if (viewMode === "browse") renderBrowse();
}

// After showing the saved copy, downloads fresh postings: used right away if the
// player hasn't swiped yet, and saved for next time either way.
async function refreshInBackground() {
  try {
    const fresh = await fetchOpenPostings();
    cachePostings(fresh);
    if (!playerActedSinceLoad) {
      useOpenPostings(fresh);
      render();
    }
  } catch {
    // The saved copy stays in use; the next visit tries again.
  }
}

async function loadPostings() {
  showLoading();
  const cached = await readCachedPostings();
  if (cached) {
    useOpenPostings(cached);
  } else {
    try {
      const fresh = await fetchOpenPostings();
      cachePostings(fresh);
      useOpenPostings(fresh);
    } catch (error) {
      showLoadingError(`Couldn't load internships (${error.message}). Check your connection and try again.`, () => {
        showLoadingScreen();
        loadPostings();
      });
      return;
    }
  }

  postingsLoaded = true;
  performance.mark("swipehire-postings-ready");
  setLoadingStatus(`Dealt ${openRoles.size.toLocaleString()} internships!`);
  finishStartup();
  loadClosedPostings();
  if (cached) refreshInBackground();
}

// ---------- Accounts ----------

// Tells the player, once per posting, about saved postings that closed before they applied.
function announceClosedSavedPostings() {
  const shown = new Set(loadJson(STORAGE_KEYS.closedNoticesShown, []));
  const newlyClosed = Object.keys(savedPostings)
    .filter((id) => !(id in appliedPostings) && !shown.has(id))
    .map((id) => postingsById.get(id))
    .filter((posting) => posting && !posting.active);
  if (newlyClosed.length === 0) return;

  const names = newlyClosed.slice(0, CLOSED_NOTICE_NAMES).map((posting) => posting.company_name);
  const extra = newlyClosed.length - names.length;
  const nameList = extra > 0 ? `${names.join(", ")} and ${extra} more` : names.join(" and ");
  const noun = newlyClosed.length === 1 ? "A saved posting has" : `${newlyClosed.length} saved postings have`;
  showToast(`🔒 ${noun} closed: ${nameList}. See Browse → Saved.`, "info");
  for (const posting of newlyClosed) shown.add(posting.id);
  saveJson(STORAGE_KEYS.closedNoticesShown, [...shown]);
}

// Opens the game once both the internships and the player's account have loaded.
function finishStartup() {
  if (startupDone || !postingsLoaded || !userKnown) return;
  startupDone = true;
  render();
  if (viewMode === "friends") showFriends();
  announceClosedSavedPostings();
  const isGuest = !currentUser && loadJson(STORAGE_KEYS.playingAsGuest, false);
  if (currentUser || (isGuest && !openedInviteLink)) {
    hideSplash();
    greetPlayer();
  } else {
    showWelcomeScreen({ closable: isGuest });
  }
}

function renderAccountButton() {
  accountButton.hidden = !accountsAvailable;
  if (currentUser) {
    const name = currentUser.displayName || currentUser.email || "?";
    accountButton.textContent = name.trim().charAt(0).toUpperCase();
    accountButton.classList.add("signed-in");
    accountButton.setAttribute("aria-label", "Your account");
    document.getElementById("account-email").textContent = currentUser.email ?? name;
  } else {
    accountButton.textContent = "Log in";
    accountButton.classList.remove("signed-in");
    accountButton.removeAttribute("aria-label");
  }
}

// Offers to move this browser's guest progress into the account that just logged in.
function shouldMoveGuestProgress() {
  const guest = guestActivitySummary();
  if (guest.isEmpty) return false;
  const contacts = guest.contacts ? `, ${guest.contacts} contact${guest.contacts === 1 ? "" : "s"}` : "";
  return window.confirm(
    `This browser has guest progress (${guest.applied} applied, ${guest.saved} saved${contacts}). Add it to your account?`,
  );
}

async function handleUserChanged(user) {
  if (userKnown && (user?.uid ?? null) === (currentUser?.uid ?? null)) return;
  if (user) {
    try {
      await useAccount(user.uid, { includeGuestProgress: shouldMoveGuestProgress() });
    } catch {
      showToast("Couldn't load your saved progress. Check your connection and log in again.", "error");
      await logOut();
      return;
    }
    currentUser = user;
    syncStatus.textContent = "✓ Your progress saves to your account automatically.";
  } else {
    useGuest();
    currentUser = null;
  }

  undoStack.length = 0;
  alertDeck = null;
  // At startup the same player is coming back, so their questions stay.
  if (userKnown) clearApplyChecks();
  refreshOwnPostings();
  progress = null;
  setFriendsUser(isDemo ? DEMO_USER : currentUser);
  updateGame({ celebrate: false });
  refreshAnswers();
  showSavedSchoolYear();
  clearMatches();
  refreshResume();
  renderAccountButton();
  if (startupDone) {
    resetAndRender();
    if (viewMode === "friends") showFriends();
    announceClosedSavedPostings();
    if (user && isSplashOpen()) {
      hideSplash();
      showToast(`👋 Welcome, ${user.displayName || user.email}!`, "info");
      greetPlayer();
    }
  }
  userKnown = true;
  finishStartup();
}

const SYNC_STATUS_TEXT = {
  saving: "Saving…",
  saved: "✓ Progress saved to your account.",
  error: "⚠️ Can't reach your account. Your changes are kept on this device and will save when you're back online.",
  outdated: "⚠️ Refresh SwipeHire to keep saving to your account.",
};

function handleSyncStatus(status) {
  if (status === "local-error") {
    showToast("Couldn't save your progress in this browser (private mode?)", "error");
    return;
  }
  syncStatus.textContent = SYNC_STATUS_TEXT[status];
  if (status === "outdated") document.getElementById("refresh-bar").hidden = false;
  // It keeps trying, so only the first failure in a row gets a pop-up.
  if (status === "error" && !syncFailing) showToast("You're offline. Your changes are kept on this device and will save when you're back.", "error");
  if (status !== "saving") syncFailing = status === "error";
}

// Open panels and a card being dragged are still using the progress they started with.
function canShowArrivedProgress() {
  return !document.querySelector("dialog[open], .deck-card.dragging, .deck-card.flying");
}

// Redraws everything that shows saved progress, after another device changed it.
function showArrivedProgress() {
  showingArrived = true;
  refreshOwnPostings();
  showSavedSchoolYear();
  clearMatches();
  updateGame({ celebrate: false });
  if (startupDone) render();
  showingArrived = false;
}

async function handleLogOut() {
  await flushCloudSave();
  if (currentUser) forgetAccountCopy(currentUser.uid);
  await logOut();
  accountDialog.close();
  saveJson(STORAGE_KEYS.playingAsGuest, false);
  showWelcomeScreen({ closable: true });
}

// ---------- Deleting the account (see delete-account-view.js) ----------

let deletingAccount = false;

// Shown on the welcome screen, which covers everything else.
async function leaveDeletedAccount(uid, message) {
  forgetDeletedAccount(uid);
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
  saveJson(STORAGE_KEYS.playingAsGuest, false);
  await logOut();
  document.getElementById("auth-form").reset();
  showWelcomeScreen({ closable: false, message });
}

// Deleted on another device while this one was still logged in.
function handleAccountGone() {
  if (deletingAccount || !currentUser) return;
  deletingAccount = true;
  leaveDeletedAccount(currentUser.uid, "This account was deleted, so you've been logged out.").finally(() => (deletingAccount = false));
}

let uidToDelete = null;

// This device is about to see the account disappear, and mustn't save anything back to it.
async function prepareToDelete() {
  deletingAccount = true;
  uidToDelete = currentUser.uid;
  await flushCloudSave();
  setFriendsUser(null);
}

async function handleDeleteClosed({ dataDeleted, finished }) {
  if (!deletingAccount) return;
  if (dataDeleted) {
    const message = finished
      ? "Your account and everything in it are deleted. Good luck out there!"
      : "Your information is deleted, but your login isn't. To finish, log in again and choose Delete my account.";
    await leaveDeletedAccount(uidToDelete, message);
  } else {
    setFriendsUser(currentUser);
  }
  deletingAccount = false;
}

function playAsGuest() {
  saveJson(STORAGE_KEYS.playingAsGuest, true);
  hideSplash();
  startTourIfNew();
}

// ---------- First-time tour and tips (see tour.js and tips.js) ----------

function browserHelpRecord() {
  return readRecord({
    ...loadJson(STORAGE_KEYS.helpSeen, {}),
    tourVersion: loadJson(STORAGE_KEYS.tourVersion, 0),
    tourDone: loadJson(STORAGE_KEYS.tourSeen, false),
  });
}

// What the player has been shown. Guests are remembered by this browser too, so
// moving their progress into an account doesn't start the tips over.
function helpRecord() {
  const record = readRecord(activity.seen);
  return currentUser ? record : mergeRecords(record, browserHelpRecord());
}

function rememberHelp(added) {
  const { shortTourDone, seenTipIds } = mergeRecords(browserHelpRecord(), readRecord(added));
  saveJson(STORAGE_KEYS.helpSeen, { shortTourDone, seenTipIds });
  activity.seen = { ...activity.seen, ...mergeRecords(readRecord(activity.seen), readRecord(added)) };
  saveActivity();
}

function swipeCount() {
  return [appliedPostings, savedPostings, activity.passed].reduce((total, store) => total + Object.keys(store).length, 0);
}

// An account with no record of a tour belongs to someone who already took it in
// this browser, if they were just playing here as a guest or the account has
// progress. Otherwise it's someone new, maybe on a friend's laptop.
function adoptBrowserHelpRecord() {
  if (!currentUser || hasSeenTour(helpRecord()) || !hasSeenTour(browserHelpRecord())) return;
  if (loadJson(STORAGE_KEYS.playingAsGuest, false) || swipeCount() > 0) rememberHelp(browserHelpRecord());
}

function runTour(steps) {
  if (isTourOpen() || isSplashOpen()) return;
  // The tour starts at the swipe deck, which only shows in Discover.
  if (viewMode !== "discover") setViewMode("discover");
  startTour(steps, (shownIds) => {
    rememberHelp({ shortTourDone: true, seenTipIds: shownIds });
    startQuietTime();
    backToDeckOnPhone();
  });
}

function startTourIfNew() {
  adoptBrowserHelpRecord();
  if (!hasSeenTour(helpRecord())) setTimeout(() => runTour(SHORT_TOUR), TOUR_START_DELAY_MS);
}

// Someone who came from an invite link answers it before the tour starts.
async function greetPlayer() {
  if (currentUser) await askAboutInvite();
  startTourIfNew();
}

function tipsReadyNow() {
  const record = helpRecord();
  if (!startupDone || isTourOpen() || isSplashOpen() || !hasSeenTour(record)) return [];
  return readyTips(record, {
    view: viewMode,
    swipes: swipeCount(),
    applied: Object.keys(appliedPostings).length,
    hasResume: Boolean(activity.resume.text),
    hasAlerts: activity.alerts.length > 0,
    isSearching: !isEmptySearch(currentSearch()),
  });
}

function selectStatusTab(selectedTab) {
  for (const tab of statusTabs) {
    tab.setAttribute("aria-selected", String(tab === selectedTab));
  }
  statusFilter = selectedTab.dataset.status;
  stageFilter = "all";
  resetAndRender();
}

function setViewMode(mode) {
  viewMode = mode;
  saveJson(STORAGE_KEYS.viewMode, mode);
  resetAndRender();
  // The Friends tab loads fresh scores and requests each time it's opened.
  if (mode === "friends") showFriends();
}

const ARROW_DIRECTIONS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up" };

function handleKeyDown(event) {
  const direction = ARROW_DIRECTIONS[event.key];
  const dialogOpen = document.querySelector("dialog[open]") || isTourOpen();
  if (!direction || viewMode !== "discover" || dialogOpen || isSplashOpen()) return;
  if (event.target.closest("input, select, textarea")) return;
  event.preventDefault();
  swipeTopCard(direction);
}

for (const control of [roleSelect, locationSelect, degreeSelect, termSelect, paySelect]) {
  control.addEventListener("change", resetAndRender);
}
fieldSelect.addEventListener("change", () => {
  updateRoleSelect();
  resetAndRender();
});
for (const tab of statusTabs) {
  tab.addEventListener("click", () => selectStatusTab(tab));
}
for (const tab of modeTabs) {
  tab.addEventListener("click", () => setViewMode(tab.dataset.mode));
}
for (const button of deckButtons) {
  button.addEventListener("click", () => swipeTopCard(button.dataset.direction));
}
undoButton.addEventListener("click", undoLastSwipe);
searchInput.addEventListener("input", resetAndRender);
filtersToggle.addEventListener("click", () => {
  const isOpen = filterPanel.classList.toggle("open");
  filtersToggle.setAttribute("aria-expanded", String(isOpen));
});
showMoreButton.addEventListener("click", () => {
  visibleCount += PAGE_SIZE;
  render();
});
document.getElementById("trophies-button").addEventListener("click", () => trophyDialog.showModal());
document.getElementById("shop-button").addEventListener("click", () => openShop());
document.getElementById("tour-button").addEventListener("click", () =>
  // Feedback needs the real database, so the demo leaves it out.
  runTour(isDemo ? TOUR_STEPS.filter((step) => step.id !== "feedback") : TOUR_STEPS),
);
setUpTips({ readySteps: tipsReadyNow, shown: (id) => rememberHelp({ seenTipIds: [id] }) });
document.getElementById("answers-button").addEventListener("click", () => openAnswers());
setUpAnswers();
setUpSkillGaps({
  loadSkills: async () => (await fetchListings(JOB_SKILLS_URL)).skills,
  isReady: () => postingsLoaded,
  hasJobs: () => ownJobs().length > 0,
  findGaps: findSkillGaps,
  postingFor: (postingId) => postingsById.get(postingId),
  openResume,
  redraw: () => {
    if (viewMode === "stats") renderCurrentStats();
  },
  changed: () => {
    refreshResume();
    clearMatches();
    afterActivityChange();
  },
  showToast,
});
setUpRejectionCards({
  applied: () => appliedPostings,
  companyFor: (postingId, application) => postingFor(postingId, application).company_name,
  similarTo,
  markGhosted,
});
setUpDuels({
  finished: () => {
    updateGame({ celebrate: true });
    saveActivity();
  },
});
document.getElementById("duel-button").addEventListener("click", () => openDuel({ fieldId: mainField(Object.values(appliedPostings)) }));
setUpOffers({
  applied: seasonApplied,
  startNewSeason,
  postingFor,
  openApplication,
  closeDetails: () => detailsDialog.close(),
  accept: acceptOffer,
  declineMessageFor: (postingId) => {
    const { company_name: company, title: role } = postingFor(postingId, appliedPostings[postingId]);
    return declineMessage({ company, role, name: activity.answers.profile.name });
  },
});
setUpDetails({
  changed: () => {
    renderUpcoming();
    refreshPlan();
  },
  prepChanged: () => {
    updateGame({ celebrate: true });
    render();
  },
});
setUpApplyCheck({
  applied: () => appliedPostings,
  notFinished: moveBackToSaved,
  // Job details, and the plan that can open it, would cover the question.
  beforeAsking: () => {
    jobDialog.close();
    planDialog.close();
  },
});
setUpPhoneLayout();
setUpApplySession({
  queue: () => sessionQueue(savedToApply(), applySoon),
  createJobCard: (posting) => {
    const card = createElement("div", "session-job-inner");
    const info = createElement("div", "posting-info");
    // Only what matters while applying, so the buttons fit on a small phone.
    const tags = createElement("div", "tags");
    const locations = roleLocations(posting, openingsOf(posting));
    if (locations.length > 0) tags.append(createTag(locations.length > 2 ? `${locations[0]} +${locations.length - 1} more` : locations.join(" · ")));
    if (applySoon(posting)) tags.append(createTag(`⏳ Apply soon · ${ageText(postingAgeInDays(posting))}`, "tag-warning"));
    info.append(createElement("p", "company", posting.company_name), createJobTitle("h3", "title", posting), tags);
    card.append(createAvatar(posting), info);
    return card;
  },
  apply: (posting, session, event) => {
    if (isSample(posting)) event.preventDefault();
    if (!(posting.id in appliedPostings)) {
      markApplied(posting, new Date().toISOString(), session);
      afterActivityChange();
    }
    if (isSample(posting)) showToast(`👀 ${posting.company_name} is made up for the demo, so there's no job site to open.`, "info");
  },
  takeBack: (id) => {
    if (id in appliedPostings) moveBackToSaved(id);
  },
  openAnswers,
  applied: () => appliedPostings,
  earned: (application) => ({ xp: applicationXp(application), coins: applicationCoins(application) }),
  celebrate: burstConfetti,
});
setUpPlan({
  postingFor: ({ postingId, application }) => postingFor(postingId, application ?? {}),
  canOpen: (row) => row.kind !== "apply" || postingsById.has(row.postingId),
  maySoonClose: ({ postingId, done }) => !done && applySoon(postingsById.get(postingId)),
  open: openPlanRow,
  checkDate: checkPlanDate,
  beatBoss: ({ postingId }) => {
    openApplication(postingId);
    toggleBoss();
  },
  createFollowUpButtons,
});
setUpAlerts({
  alerts: () => activity.alerts.map((alert) => ({ alert, count: newPostingsFor(alert).length })),
  open: openAlertDeck,
  remove: removeAlert,
});
document.getElementById("alert-button").addEventListener("click", addAlert);
document.getElementById("alert-deck-close").addEventListener("click", closeAlertDeck);
// Searching or filtering means the player is done with the alert's own deck.
for (const type of ["input", "change"]) document.getElementById("toolbar").addEventListener(type, closeAlertDeck);
setUpOwnPostings({
  findSimilar: (details) => similarPostings(postingsById.values(), details).map((posting) => appliedOpening(posting) ?? posting),
  statusOf: trackingStatus,
  add: addOwnPosting,
  update: updateOwnPosting,
  useListed: trackFromForm,
  remove: removeOwnPosting,
});
document.getElementById("own-add-button").addEventListener("click", () => openOwnPosting());
setUpImport({ match: matchImported, add: importRows, lastImport, undo: undoLastImport });
document.getElementById("import-button").addEventListener("click", openImport);
setUpJobDetails({
  createTags,
  createEditButton,
  openingsOf,
  createApplyLink,
  formatPostedAge,
  isSaved: (posting) => posting.id in savedPostings,
  toggleSaved,
  openAnswers,
  openContacts,
  createReferralButton,
  isCompanyHidden: (posting) => isHiddenCompany(activity.hidden, posting.company_name),
  hideCompany: hideCompanyAndTell,
  showCompany: showCompanyAgain,
});
setUpContacts({
  openRolesAt: (company) => oneCardPerRole(allPostings.filter((posting) => isSameCompany(posting.company_name, company))).length,
  companyNames: () => allPostings.map((posting) => posting.company_name),
  closed: render,
});
// Applying or saving from the panel changes the cards behind it.
jobDialog.addEventListener("close", render);
// Your year is saved with the player's details, so it follows them to every device.
for (const year of SCHOOL_YEARS) yearSelect.append(new Option(year.name, year.id));
function showSavedSchoolYear() {
  const saved = activity.answers.profile.schoolYear;
  yearSelect.value = SCHOOL_YEARS.some((year) => year.id === saved) ? saved : "all";
}
yearSelect.addEventListener("change", () => {
  activity.answers.profile.schoolYear = yearSelect.value;
  saveActivity();
  resetAndRender();
});
setUpRecap();
setUpFeedback({ context: () => ({ view: viewMode, level: progress?.level ?? 1 }), currentUid: () => currentUser?.uid });
document.getElementById("feedback-row").hidden = !accountsAvailable;
document.getElementById("demo-bar").hidden = !isDemo;
document.getElementById("recap-button").addEventListener("click", playRecap);
for (const id of ["export-stats-button", "export-browse-button"]) {
  document.getElementById(id).addEventListener("click", downloadSpreadsheet);
}
setUpFriends({
  // The player's latest scores, in the form friends see them.
  currentScores: () =>
    playerScores({ progress, applications: Object.values(appliedPostings), title: titleName(activity.wallet.title) }),
  applications: () => Object.values(appliedPostings),
  streakDays: () => progress.streakDays,
  recordChallenge,
  challengeResults: () => activity.wallet.challenges,
  showLogin: () => showWelcomeScreen({ closable: true }),
});
setUpInvites({ lookUp: lookUpInvite, send: answerInvite });
setUpResume({
  changed: () => {
    clearMatches();
    resetAndRender();
  },
});
document.getElementById("resume-button").addEventListener("click", openResume);
document.getElementById("sort-hint-button").addEventListener("click", openResume);
sortSelect.addEventListener("change", () => {
  sortMode = sortSelect.value === "best" ? "best" : "newest";
  saveJson(STORAGE_KEYS.sortMode, sortMode);
  resetAndRender();
});
// A new location in Answers changes the location part of match scores.
answersDialog.addEventListener("close", () => {
  clearMatches();
  render();
});
document.getElementById("edit-follow-up").addEventListener("click", () => {
  followUpAnswer(activity.answers);
  saveActivity();
  openAnswers();
});
// The list's "📝 Details •" dots catch up once the panel closes.
detailsDialog.addEventListener("close", render);
setUpShop({ progressSource: () => progress, walletChanged: afterWalletChange });
document.getElementById("trophy-close").addEventListener("click", () => trophyDialog.close());
trophyDialog.addEventListener("click", (event) => {
  if (event.target === trophyDialog) trophyDialog.close();
});
document.addEventListener("keydown", handleKeyDown);
setUpHomeScreen({ closeAccount: () => accountDialog.close() });
setUpGoal((target) => {
  activity.goals = withGoal(activity.goals, target);
  saveActivity();
  updateGame({ celebrate: true });
  if (viewMode === "stats") renderCurrentStats();
  if (target === null) showToast("🎯 Weekly goal turned off.", "info");
  else if (!progress.goal.hit) showToast(`🎯 Goal set: ${target} applications a week. ${progress.goal.count} so far this week.`, "info");
});
// Keeps a copy of SwipeHire's files so it opens with no signal (see sw.js).
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
accountButton.addEventListener("click", () => {
  if (currentUser) {
    showOwnerTools(currentUser.uid);
    accountDialog.showModal();
  } else {
    showWelcomeScreen({ closable: true });
  }
});
document.getElementById("account-close").addEventListener("click", () => accountDialog.close());
accountDialog.addEventListener("click", (event) => {
  if (event.target === accountDialog) accountDialog.close();
});
document.getElementById("log-out-button").addEventListener("click", handleLogOut);
setUpDeleteAccount({
  uid: () => uidToDelete,
  activity: () => activity,
  friendCount,
  canDownload: () => Object.keys(appliedPostings).length + Object.keys(savedPostings).length > 0,
  download: downloadSpreadsheet,
  beforeDelete: prepareToDelete,
  closed: handleDeleteClosed,
});
document.getElementById("delete-account-button").addEventListener("click", () => {
  accountDialog.close();
  openDeleteAccount();
});
// Sends any waiting save before the tab is hidden or closed.
document.addEventListener("visibilitychange", () => {
  // Kept here too, since phones can stop a page before the save goes through.
  if (document.visibilityState === "hidden") keepUnsavedProgress();
  // Coming back on a new day brings a new plan.
  else {
    refreshPlan();
    checkFriendsDot();
  }
  flushCloudSave();
});
window.addEventListener("pagehide", keepUnsavedProgress);
window.addEventListener("online", flushCloudSave);
document.getElementById("refresh-button").addEventListener("click", () => location.reload());
document.getElementById("season-undo").addEventListener("click", undoNewSeason);
document.getElementById("plan-new-season").addEventListener("click", startNewSeason);

showLoadingScreen();
setUpThemeToggle(document.getElementById("theme-toggle"));
setUpWelcomeScreen({ onGuest: playAsGuest });
setSyncHooks({ status: handleSyncStatus, progressArrived: showArrivedProgress, canReplace: canShowArrivedProgress, accountGone: handleAccountGone });
renderAccountButton();
watchUser(handleUserChanged);
loadPostings();
