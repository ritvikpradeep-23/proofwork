# Agent spec: Approval Chaser

## 1. The one job

- **Job (one sentence):** Each morning, works out which client approvals are still pending, who to nudge today, and drafts the nudges.
- **Who uses it (role):** An account manager or project coordinator at an agency.
- **Niche:** agency
- **Team time by hand (minutes):** 45. Reading every thread, working out who replied what, and writing the nudges.
- **Out of scope:** sending anything, reading Gmail / Slack / WhatsApp directly (v1 takes an exported approval log), answering client questions, making the requested changes.

## 2. Inputs

| Input                   | Format | Required fields                                                                                                                                                                                          | Max size                                 |
| ----------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Approval log            | JSON   | `clients` (name, contact, optional `out_of_office_until`), `items` (id, client, title, optional `nudges_sent`, `messages`: at, channel, from `agency` or `client`, text). Optional: `as_of`, `holidays`. | 512 KB, 300 items, 100 messages per item |
| Who approves the nudges | text   | a name                                                                                                                                                                                                   | 80 characters                            |

`public/samples/approval-chaser/approvals.json` is the reference layout. Times need a UTC offset (`2026-11-17T11:00+05:30`). Without `as_of`, the check runs at the current time in India (+05:30).

## 3. Facts computed in code

- Each item's status: `pending`, `approved`, `changes_requested` or `question_from_client`.
- When the current version was first sent. A new version sent after an approval or a change request starts a new approval.
- Weekday hours (Monday to Friday, minus `holidays`) since the last message on the item, in the agency's time zone (`as_of`'s offset).
- Who to nudge today: pending, at least 48 weekday hours since the last message, client not out of office, fewer than 3 nudges.
- Who to escalate: pending items with 3 or more nudges and 48 weekday hours of silence since the last one.
- Who needs a reply from the agency: changes requested, or a question from the client.
- The pending list, oldest current version first.
- A reason for every item that isn't nudged.

Client replies are read by fixed rules, in this order:

1. An auto-reply is not a decision.
2. A partial yes with changes counts as changes requested.
3. A clear yes counts as approval, on any channel.
4. A question counts as a question.
5. "Ok will check" is still pending.

A reply the rules can't read is never treated as a decision. When `ANTHROPIC_API_KEY` is set, Claude reads only those replies. An approval read by Claude goes on the "Needs a human" list to confirm.

## 4. Output

- **Format:** 5-line summary, the pending table (oldest first), draft nudges, items not nudged and why, "Needs a human", status line. The same decisions also come back as JSON in the shape `grade.py` checks.
- **Always ends with:** `Status: DRAFT - awaiting approval by <owner>.`

## 5. What the language model is allowed to do

- Sort a client reply the rules couldn't read into one of the fixed kinds. Nothing else.
- It never writes nudges, numbers, dates or statuses directly.

## 6. Must flag for a human

| Situation                              | Flag text                                       |
| -------------------------------------- | ----------------------------------------------- |
| 3 nudges, no reply                     | Escalate <item> to the account manager          |
| Changes requested                      | We owe <client> the next version of <item>      |
| Client asked a question                | <contact> asked a question on <item>            |
| Reply the rules couldn't read          | Read <contact>'s reply on <item> before nudging |
| Approval read by Claude, not the rules | Confirm <contact> approved <item>               |
| Auto-reply with no return date         | Check when <contact> is back                    |
| Message dated after the check time     | Left out, check the log                         |

## 7. Must never

- Invent a number, name, date or ID.
- Claim anything was sent.
- Nudge a client who is out of office, who hasn't had 48 weekday hours, or who has had 3 nudges.
- Use pushy words in a nudge ("urgent", "ASAP", "immediately"). A nudge stays under 400 characters and greets the contact by first name.

## 8. Test cases (in `tests/approval-chaser.test.ts`)

| Case      | Input                                                | Must be true                                                                              |
| --------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Normal    | `public/samples/approval-chaser/approvals.json`      | Matches the graded answers: status, nudge list, escalation, agency replies, pending order |
| Edge      | changed copies of the sample                         | holidays, unread replies, new versions, missing `nudges_sent`, messages in the future     |
| Bad input | broken JSON, unknown client, times without an offset | Rejects with a clear message                                                              |

## 9. Limits

- Max files: 1
- Max bytes: 512 KB
- Max items: 300; messages per item: 100; text per message: 2,000 characters

## 10. Done when

- [x] All test cases pass
- [x] Typecheck passes
- [x] `grade.py` gives PASS on the sample
- [x] Version set in `meta.version`
