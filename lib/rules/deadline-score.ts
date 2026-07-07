import * as chrono from "chrono-node";
import type { DeadlineResult, RuleMessage } from "./types";
import { getMessageText, includesAny } from "./utils";

const deadlineTerms = ["today", "tomorrow", "tonight", "friday", "monday", "tuesday", "wednesday", "thursday", "saturday", "sunday", "before 5", "by 5", "5 pm", "eod", "end of day", "due", "deadline", "submit", "by "];

export function detectDeadline(message: RuleMessage, referenceDate = new Date()): DeadlineResult {
  const text = getMessageText(message);
  const hasDeadlineWords = includesAny(text, deadlineTerms);

  if (!hasDeadlineWords) {
    return { hasDeadline: false, dueDate: null, phrase: null, urgency: "none", scoreBoost: 0, confidence: 20 };
  }

  const parsed = chrono.parse(text, referenceDate, { forwardDate: true });
  const dueDate = parsed[0]?.start?.date() ?? null;
  const phrase = parsed[0]?.text ?? null;
  const now = referenceDate;

  let urgency: DeadlineResult["urgency"] = "dated";
  let scoreBoost = 15;

  if (text.includes("eod") || text.includes("end of day") || text.includes("today") || text.includes("tonight")) {
    urgency = "today";
    scoreBoost = 35;
  } else if (text.includes("tomorrow")) {
    urgency = "tomorrow";
    scoreBoost = 28;
  } else if (dueDate) {
    const hoursAway = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursAway <= 24) {
      urgency = "today";
      scoreBoost = 35;
    } else if (hoursAway <= 48) {
      urgency = "tomorrow";
      scoreBoost = 28;
    } else if (hoursAway <= 7 * 24) {
      urgency = "soon";
      scoreBoost = 20;
    }
  }

  return {
    hasDeadline: true,
    dueDate,
    phrase,
    urgency,
    scoreBoost,
    confidence: dueDate || phrase ? 85 : 65,
  };
}