// Sends morning reminders. Run every hour by a GitHub Action
// (.github/workflows/send-reminders.yml); for each player who turned reminders
// on, it sends a notification to their devices once their chosen hour comes,
// unless they've already applied that day (see reminders.js).
//
// Needs two secrets in the environment:
//   FIREBASE_SERVICE_ACCOUNT - the Firebase service account key (JSON), to read reminder settings
//   PUSH_PRIVATE_KEY         - the private half of the push key (reminders.js has the public half)
//
// Usage: node scripts/send-reminders.mjs          (normal hourly run)
//        node scripts/send-reminders.mjs --test   (a test notification to every device, right now)
import { pathToFileURL } from "node:url";
import { PUSH_PUBLIC_KEY, TEST_MESSAGE, isReminderTime, localTime, reminderMessage } from "../reminders.js";

const SITE_URL = "https://swipehire-app.web.app";
// A reminder that can't be delivered within this many seconds (phone off, say) is dropped.
const TIME_TO_LIVE_SECONDS = 4 * 60 * 60;
// Push services answer these when a device has unsubscribed or the app was removed.
const GONE_STATUS_CODES = [404, 410];

/**
 * Sends today's reminders and returns how many went out.
 * @param reminders list of { id, data } from the reminders collection
 * @param send (device, message) => Promise, throws an error with statusCode on failure
 * @param update (id, fields) => Promise, saves changes to one player's settings
 */
export async function sendReminders({ reminders, send, update, now = new Date(), test = false }) {
  let sent = 0;
  for (const { id, data } of reminders) {
    const devices = data.subscriptions ?? [];
    if (devices.length === 0) continue;
    const { day } = localTime(now, data.timeZone);
    let message = TEST_MESSAGE;
    if (!test) {
      if (!isReminderTime(data, now)) continue;
      message = reminderMessage(data, day);
      // Already applied today: nothing to send, and nothing to mark (they may apply again).
      if (!message) continue;
    }
    const gone = [];
    for (const device of devices) {
      try {
        await send(device, message);
        sent += 1;
      } catch (error) {
        if (GONE_STATUS_CODES.includes(error.statusCode)) gone.push(device.endpoint);
        else console.error(`A reminder couldn't be delivered (status ${error.statusCode ?? "unknown"}).`);
      }
    }
    const fields = test ? {} : { lastSentDay: day };
    if (gone.length > 0) fields.subscriptions = devices.filter((device) => !gone.includes(device.endpoint));
    if (Object.keys(fields).length > 0) await update(id, fields);
  }
  return sent;
}

async function main() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.PUSH_PRIVATE_KEY) {
    console.log("Reminder secrets aren't set up yet, so no reminders were sent.");
    return;
  }
  const [{ cert, initializeApp }, { getFirestore }, { default: webPush }] = await Promise.all([
    import("firebase-admin/app"),
    import("firebase-admin/firestore"),
    import("web-push"),
  ]);
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = getFirestore();
  const snapshot = await db.collection("reminders").get();
  const reminders = snapshot.docs.map((document) => ({ id: document.id, data: document.data() }));
  const vapidDetails = { subject: SITE_URL, publicKey: PUSH_PUBLIC_KEY, privateKey: process.env.PUSH_PRIVATE_KEY };
  const sent = await sendReminders({
    reminders,
    test: process.argv.includes("--test"),
    send: (device, message) =>
      webPush.sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(message), {
        vapidDetails,
        TTL: TIME_TO_LIVE_SECONDS,
      }),
    update: (id, fields) => db.collection("reminders").doc(id).update(fields),
  });
  // Counts only: no player ids or device addresses in the public log.
  console.log(`Checked ${reminders.length} reminder setting(s); sent ${sent} notification(s).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
