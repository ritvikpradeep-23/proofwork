# Agent spec: Meeting Recapper

## 1. The one job

- **Job (one sentence):** Turns the notes or transcript of a client call into a recap email and a to-do list, with every action item tied to the words it came from.
- **Who uses it (role):** An account manager, right after a client call.
- **Niche:** saas in the catalogue; works for agencies too.
- **Team time by hand (minutes):** 30. An estimate.
- **Out of scope:** recording or transcribing calls, sending the email, updating a CRM.

## 2. Inputs

| Input               | Format                      | Required | Max size |
| ------------------- | --------------------------- | -------- | -------- |
| Transcript or notes | .txt, .md, .zip, or pasted  | yes      | 300 KB   |
| Date of the call    | YYYY-MM-DD                  | yes      |          |

"Name: words" lines and an "Attendees:" line tell the agent who was there.

## 3. Facts computed in code

- Whether each quote is in the notes, and the whole sentence around it.
- Who owns an item: named in that sentence, or the speaker who said "I will". Otherwise `Owner: [ASK]`.
- Due dates: only a date whose day and month are in the sentence (`checkDate`, shared with Brief Builder). "By Friday" is repeated as said, never turned into a date.
- What counts as undecided: a decision whose sentence says maybe, might, "let's see", "not sure", "not decided", or is a question, moves to open questions.

## 4. Output

- **Format:** recap email (decisions, action items, open questions), internal to-do list, where each line came from, "Needs a human", status line.
- **Always ends with:** `Status: DRAFT - awaiting approval by <sign-off name>.`

## 5. What the language model is allowed to do

- Pick out decisions, action items and open questions, each with an exact quote, and word them briefly.
- Without AI, fixed rules pull lines with "will", "needs to", "has to", "should", "by <date>", "action:", "decided" and "agreed", word for word.

## 6. Must flag for a human

| Situation                         | Flag text                                  |
| --------------------------------- | ------------------------------------------ |
| Action item with no owner         | Ask who owns: "<item>"                     |
| Due date said without a date      | "<by Friday>" needs a date: "<item>"       |
| Email cut to the length limit     | Left out of the email to keep it short     |
| Nothing found                     | No decisions or action items were found    |

## 7. Must never

- Invent a decision, owner, date or number.
- Drop a "not" from what was said.
- Say the email was sent.

## 8. Test cases

`tests/meeting-recapper.test.ts`: both samples with and without AI, invented quotes, owners and dates, hedged decisions, settings, bad input.

## 9. Limits

- 3 files, 200 KB each, 300 KB in all. At most 40 action items, 30 decisions and 30 questions.
