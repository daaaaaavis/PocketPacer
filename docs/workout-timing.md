# Time-of-day workout requirements

Status: agreed product requirements; not yet implemented.

## Daily options

Show Morning, Midday and Evening alternatives for today's session. Highlight the
current local slot, allow reviewing another slot, and label past options. These
are alternatives for one daily workout, not three prescribed workouts.

Initial clock boundaries are product defaults:

| Slot | Local start time | Intensity policy |
| --- | --- | --- |
| Morning | 05:00–11:59 | A planned hard session may retain zone 4–5 work if recovery and other constraints permit. An easy day stays easy. |
| Midday | 12:00–16:59 | Easy or moderate alternative, capped at target zone 3 and never harder than the original plan. |
| Evening | 17:00–23:59 | Easy alternative targeting zones 1–2, walking, or rest; no zone 4–5 work. |

From 00:00–04:59, highlight nighttime recovery/rest rather than a hard workout.
Use the browser's local timezone for the initial implementation. The selected
start time, not just the time the page opened, determines the workout policy.
Zone numbers refer to personal configured zones; do not invent universal bpm
thresholds. Without valid zones, use an easy-effort description and omit bpm.

## Constraints and AI behavior

- Compute historical statistics with fixed formulas before calling AI. Time of
  day changes the workout option, not the historical facts.
- Apply recovery, check-in, existing distance/load limits and the timing policy
  together. Morning never automatically authorizes high intensity.
- Retain rest as an option. Do not compensate for a missed morning workout by
  moving hard intervals into the evening or adding a second full session.
- Account for completed activity today before suggesting further exercise;
  choosing another slot must not reset the day's activity allowance.
- Use the forecast for the selected workout hour. Label cached/unavailable weather
  instead of claiming the forecast is current.
- Consider planned finish time relative to the next intended bedtime. As an
  initial conservative product heuristic, exclude hard sessions ending within
  four hours of bedtime, including an unusual morning bedtime. Use a stated
  demo bedtime until a user supplies one; do not infer it from work hours.
- Firebase AI Logic receives the slot, intended start/finish, bedtime assumption,
  computed history, check-in, weather snapshot and allowed workout constraints.
  Its structured result must identify the slot and target effort/zone, with a
  short explanation grounded in those inputs.
- Enforce limits in application code after generation. Reject or downgrade any
  incompatible intensity. On failure, use a deterministic slot-appropriate
  fallback; the unmodified original plan might be too hard for evening.
- Save accepted results by input snapshot, selected slot/start time and policy/
  prompt version. Reuse unchanged results on refresh. Regenerate affected options
  when inputs change; do not regenerate solely because the component rerenders.
- Preserve cloud opt-in and the on-device/cloud source badge.

## Evidence and wording

The morning-only hard-workout rule is the project owner's preferred app policy,
not a universal physiological restriction. A large observational study associated
later, higher-strain exercise near sleep with worse sleep outcomes; it does not
establish that everyone must do zone 4–5 work in the morning. Duration and distance
from bedtime also matter. Describe the evening option as supporting the user's
preferred easier schedule, without guaranteeing improved sleep.

Source reviewed 2026-11-21:
[Leota et al., 2025, Dose-response relationship between evening exercise and sleep](https://pmc.ncbi.nlm.nih.gov/articles/PMC12000559/).

## Acceptance criteria for implementation

- Boundary cases select the correct slot: 04:59/05:00, 11:59/12:00,
  16:59/17:00, and 23:59/00:00 in the chosen timezone.
- A planned hard session has an eligible morning option and an easier evening
  alternative; an originally easy session never becomes hard because it is morning.
- Evening output targeting zones 4–5 is rejected even if the model requests it.
- A near-bedtime hard session is excluded; missing bedtime/zone/weather data is
  explicitly identified rather than fabricated.
- Completed activity and daily limits persist across slot changes.
- Identical input snapshots reuse the same accepted result; slot changes retain
  identical historical totals and use the appropriate weather hour.
- AI failure still produces a compliant easy/rest option, including without cloud
  consent. Timing policy applies equally to local and cloud results.
