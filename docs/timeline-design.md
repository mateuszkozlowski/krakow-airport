# Focused discovery: make worsening readable

25 December 2026. This is a desk review and simulated task walkthrough, not research with recruited passengers. No native-app use or employer affiliation is claimed.

## Evidence inspected

Public HTML was fetched successfully with normal TLS from [Flighty](https://flighty.com/), [Airly Mobile Apps](https://airly.org/pl/rozwiazania/airly-mobile-apps/) and [jestmgla.pl EN](https://jestmgla.pl/en/). Existing Chrome observations are recorded in the repository's `design-benchmarks.md` and `competitive-review.md`; this pass did not claim a fresh visual browser review of those sites.

Flighty's public page foregrounds individual flight context, event times, causes of delays and what may affect a particular flight. It also separates preflight, airport and after-landing tasks. This supports keeping the chosen time attached to the answer; it does not justify inventing a flight-specific operational status from weather alone.

Airly's page explicitly describes current local measurements, understandable recommendations and clear visual markings. Applying those principles here suggests one local answer first and recognisable change over time second. A map would not help a product covering one airport.

The competitor's returned page includes an immediate current-airport statement, a live flight board and an eight-item fog forecast in three-hour steps with a highest-risk interval. Its strength is answering current status plus schedule lookup. KRK's practical distinction can be exact selected-time weather and short changes, without needing a paid schedule API. The competitor's claims about accuracy or ILS dates were not independently validated and must not be copied into our model.

## Alternatives and decision

| Candidate | Helps | Main cost |
| --- | --- | --- |
| Exact-time stepped band | Compare hours; see onset, duration and recovery; choose arbitrary time | Weak area fill makes the severity shape easy to miss |
| Equal hourly blocks | Quick category scanning | Rounds away short changes and implies equal durations |
| Event strip with sentences | Scan a few overnight transitions | Needs more copy and another view for exact-time selection |

Keep the exact-time stepped band as the primary interaction. Increase the area fill and top ridge, keeping each plateau horizontal and its width exact. Strengthen the rising boundary only where contiguous, known prevailing levels actually rise. Do not smooth ordinal categories into a fake probability curve. Keep possible worsening as a hollow dashed contour and missing data visibly separate. More cards, another chart and a persistent legend add reading without improving the core task.

## Three simulated passenger jobs and acceptance criteria

1. **First-time flyer, departure in one hour:** choose an exact time and read the answer. In Chrome at 390×844 and 1440×900, submitting the time must leave the selected time and qualitative verdict visible. The three existing weather readings remain immediately below the chart with no additional disclosure.
2. **Early-morning traveller, checking overnight deterioration:** compare 01:00, 03:00 and 05:00. An isolated 1→2→4 fixture must produce increasing plateau heights, corresponding established colours and exact transition positions; a flat severe period must not gain an upward indicator. Gaps must not bridge into a continuous signal. Selection and hover must cause zero layout shift.
3. **Person collecting an arriving passenger during fog:** find the first sustained recovery after the selected arrival time. Earlier recoveries must not mask a later one; any severe/unknown temporary scenario or a gap must disqualify the two-hour recovery window. Choosing that recovery must update time, answer and readings together.

For all three, changing the selected forecast hour must leave the current-weather background unchanged; fresh METAR updates may change it. Missing, stale or future-dated observations must produce the neutral background. Check both languages and keyboard navigation. These are functional acceptance criteria, not measured user-success rates. A later five-second comprehension test with real passengers remains useful.
