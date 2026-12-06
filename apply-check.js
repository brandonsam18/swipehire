// "Did you finish applying?": tapping Apply marks a posting applied right away,
// so when the player comes back, SwipeHire asks about each one. These are the
// applications still worth asking about; apply-check-view.js shows the question.
import { hasDetails } from "./application-details.js";
import { currentStage } from "./game.js";

/**
 * The waiting checks ({ id, at }) that still make sense: the same application is
 * there, and the player hasn't moved its stage or added notes or dates, which
 * would mean they did apply.
 */
export function openChecks(checks, applied) {
  return checks.filter(({ id, at }) => {
    const application = applied[id];
    return application?.at === at && currentStage(application) === "applied" && !hasDetails(application);
  });
}
