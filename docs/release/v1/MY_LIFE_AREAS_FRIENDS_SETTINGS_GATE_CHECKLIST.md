# My Life — Life Areas, Friends and Settings: acceptance checklist

**Status: discovery only; all three development gates remain Partial.** Native Android verification and user acceptance are separate. The [Life Areas board](../../design/release-v1/06_My_Life/Overview_routines_life_areas.png), [release hub board](../../design/release-v1/06_My_Life/Release_hub_board.png) and [functional specification](Prior_remaining_sections_spec.md) are the references; values in their images are illustrative.

- [ ] **Visual:** implement compact area overview, detail, activities, targets and management / creation views, with usable empty and high-volume states, both themes and mobile heights; compare directly with the supplied boards. The [current synthetic comparison](../../design/my-life/current/v1-life-areas-baseline-20261204/README.md) shows only recorded categories and an Insights handoff.
- [ ] **Area functionality:** create and manage explicit user-defined areas, names, colours / icons, activity associations and optional targets; show actual supported progress and navigate to underlying records. Preserve ambiguous, unclassified, missing and unsupported data as reviewable / unknown; never infer a target or a score. Historical targets and activities require safe treatment.
- [ ] **Social:** preserve existing challenge functionality in an honestly labelled local-only mode unless authenticated, consent-based sharing, authorization and revocation are actually available; never fabricate friends, rankings or shared data.
- [ ] **Settings:** retain the working account, theme, reminders, privacy and data / backup / recovery / import-export routes; avoid disabling existing protections or exposing personal data by default.
- [ ] **Integration and verification:** protect existing records with stable IDs and guarded saves; test stale / duplicate / malformed data, backup and recovery compatibility, synthetic server sync, reload, Today / Track / Goals / Insights consistency, navigation, both themes and reduced heights. Pass all relevant exact-commit GitHub workflows and hosted synthetic checks.
- [ ] Native Samsung navigation / keyboard and [ ] user acceptance remain open; browser screenshots do not establish them.

Prior subsection remains the active delivery priority: return to Habits / Routines workflow results and its hosted verification before starting implementation here.
