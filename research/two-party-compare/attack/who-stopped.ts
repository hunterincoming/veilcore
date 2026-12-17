// TEST ONLY. Says, from what each engine process reported, which side noticed a change.
// SPDX-License-Identifier: Apache-2.0

export type Side = { ok: boolean; output?: string; error?: string };

/** An error that only says the other process went away, not that a check failed. */
const CONNECTION = /peer closed|read error|net_recv_data|net_send_data|connection|broken pipe|reset by peer|unexpectedeof|early eof|failed to fill whole buffer|channelerr|recverror|senderror|^receive: |^send: |without a result|timed out|killed/i;

/** The changed bit broke the message's encoding, so it could not be read at all. */
const UNREADABLE = /serdeerror|from_bin|not an uncompressed point|invalid peer id|invalidlength/i;

export type Verdict =
  | "true answer" // carried on and got the right answer
  | "WRONG ANSWER" // carried on and got a wrong answer: the thing that must never happen
  | "own check" // one of its own cryptographic checks refused
  | "unreadable message" // it refused a message it could not parse: says nothing about the checks
  | "connection ended"; // it stopped only because the other process did

export const verdict = (s: Side, truth: string): Verdict =>
  s.ok
    ? s.output === truth
      ? "true answer"
      : "WRONG ANSWER"
    : UNREADABLE.test(s.error ?? "")
      ? "unreadable message"
      : CONNECTION.test(s.error ?? "")
        ? "connection ended"
        : "own check";

/**
 * Who noticed, when `receiver` got changed bytes that `sender`'s unchanged program sent.
 * "sender only" means the receiver noticed nothing itself: the run ended because the
 * sender's own, unchanged checks failed on what came back. A sender that had changed its
 * program on purpose would not have stopped there.
 */
export const whoNoticed = (receiver: Verdict, sender: Verdict): string =>
  receiver === "WRONG ANSWER"
    ? "NOBODY, AND THE RECEIVER ACCEPTED A WRONG ANSWER"
    : receiver === "own check"
      ? "receiver, by a check"
      : receiver === "unreadable message"
        ? "receiver, because the message no longer parsed"
        : sender === "own check" || sender === "unreadable message"
        ? "sender only"
        : receiver === "true answer"
          ? "nobody (receiver got the true answer)"
          : "unclear (both report a lost connection)";
