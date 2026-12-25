# Agent spec: Caption Batcher

## 1. The one job

- **Job (one sentence):** Drafts one caption and two alternates for every row of a content calendar, inside the brand's rules and each platform's limits.
- **Who uses it (role):** A social media executive or copywriter at an agency.
- **Niche:** agency
- **Team time by hand (minutes):** 300 for a month. An estimate.
- **Out of scope:** planning the calendar, images, scheduling, posting.

## 2. Inputs

| Input            | Format                                            | Required                | Max size       |
| ---------------- | ------------------------------------------------- | ----------------------- | -------------- |
| Content calendar | CSV: `date, platform, post_type, topic, notes`    | date, platform, topic   | 200 KB, 40 rows |
| Brand rules      | Text: `Tone:`, `Banned words:`, `Required hashtags:`, `Emoji: yes/no` | no | 20 KB |

## 3. Facts computed in code

- Platform limits: Instagram 2,200 characters and 30 hashtags; LinkedIn 3,000; X 280 (emoji count as 2).
- Banned words, required hashtags, emoji, word and hashtag counts.
- Prices, discounts, offers and claims in a caption that aren't in its row.

## 4. Output

- **Format:** three texts per row, a CSV of the same, "Needs a human", status line.
- **Always ends with:** `Status: DRAFT - awaiting approval by <approver>.`

## 5. What the language model is allowed to do

- Write the caption, the alternates and extra hashtags. Required hashtags are added by code.
- Every text is checked after it's written. One that fails is asked for once more, then marked [REWRITE].
- Without AI: a fill-in template per post type, each starting with [TEMPLATE].

## 6. Must flag for a human

| Situation                                | Flag text                                        |
| ---------------------------------------- | ------------------------------------------------ |
| A text that failed twice                 | Rewrite <row>: <why>                             |
| A platform the agent has no limits for   | Row left out: use Instagram, LinkedIn or X       |
| A required hashtag with a banned word    | The rules disagree                               |

## 7. Must never

- State a price, discount, offer or claim the row doesn't give.
- Print a text that broke a rule.
- Say anything was posted.

## 8. Test cases

`tests/caption-batcher.test.ts`: the sample with and without AI, each limit, banned words, invented prices, the retry, settings, bad input.

## 9. Limits

- 40 rows, 200 KB calendar, 20 KB rules. Five AI calls at once, 8 rows each.
