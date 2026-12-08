// Invite links: a friend code and nickname after the # of SwipeHire's address,
// the part browsers never send to a server. Guests can't look up a nickname, so
// the link carries it. Anyone can edit a link, so both parts are checked here.
import { cleanNickname, normalizeFriendCode } from "./friends.js";

/** The link a player shares. The code goes last because messaging apps can drop a "." at the end of a link. */
export function inviteLink(siteUrl, { friendCode, nickname }) {
  return `${siteUrl}#${new URLSearchParams({ from: nickname, invite: friendCode })}`;
}

/** The invite in an address's # part as { code, name }, or null. A missing or overlong name becomes "A friend". */
export function readInvite(hash) {
  const parts = new URLSearchParams(hash.replace(/^#/, ""));
  const code = normalizeFriendCode(parts.get("invite") ?? "");
  return code && { code, name: cleanNickname(parts.get("from") ?? "") ?? "A friend" };
}
