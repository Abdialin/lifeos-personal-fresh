# Historical V4 diagnostic triage — 5 December 2026

The preserved [run 47439507300](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47439507300) reported **6 failures and 24 errors** inside a non-gating workflow; the successful enclosing job is not a pass. The original `test_personal_v4_browser.py` and failed evidence remain unchanged. The table records the first observed failure; later assertions did not run. Hidden legacy selectors alone cannot prove underlying features obsolete or working.

The approved interface now uses Today Concept A+, Track Concept A, the five-part Plan and redesigned Goals, Insights and My Life. References below are candidate or partial current-interface coverage in [full browser CI](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47449866509) and [runtime CI](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47449866647) on 0567b26; review assertions before closing gaps. `track-secondary-tools-safe-equivalent.cjs` also passed locally in both themes at 393×780 and 320×480 using system Chromium; this is not native Android evidence.

| Historical test | First observed failure | Candidate coverage and remaining work |
| --- | --- | --- |
| `test_navigation_and_visual_sections` | `#v4Today` hidden | `six-section-responsive.cjs`; map old Plan tabs and day representation to approved Calendar/Compare. |
| `test_ideal_review_opens_controls` | `#v7-plan-tab-ideal` hidden | Plan Compare/Improve tests; verify equivalent ideal review controls. |
| `test_theme_switch_preserves_charts_and_navigation` | Legacy theme toggle hidden | `today-theme-sync.cjs`, `six-section-responsive.cjs`; check current Insights chart parity. |
| `test_all_sections_and_advanced_controls` | `#lifeosViewIntro` hidden | Current navigation and Settings recovery tests; verify forgotten-activity review is reachable. |
| `test_goals_and_personal_life_visual_dashboards` | `#loGoalsVisual` hidden | Goals and My Life current tests; old fixed three-KPI layout is superseded; verify populated content. |
| `test_populated_goals_and_life_charts` | Legacy goal bar hidden | Goals evidence and My Life tests; compare old 1/2 progress and Reading/Sleep assertions. |
| `test_plan_mobile_tabs_and_compact_schedule_editor` | `#v4Plan` hidden | `plan-concept-a.cjs`, `plan-calendar-add-edit.cjs`; verify editor focus and dismissal. |
| `test_calendar_today_shortcut_and_selected_date` | `#v4Plan` hidden | Current approved Calendar replaces the retired V4 selector. `plan-calendar-today.cjs` verifies Today navigation, focus, unchanged records and DST geometry; `plan-calendar-selected-date-focus.cjs` verifies selected-day focus in week and month views, both themes and reduced viewports. [Runtime CI 47490615929](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47490615929) passed both on `33ba9a2`. |
| `test_interactive_insights_day_drilldown` | `#v4Insights` hidden | `insights-history-navigation.cjs`; verify day selection, duration details and focus. |
| `test_plan_weekday_comparison_interaction` | `#v4Plan` hidden | Compare chart/duration tests; verify accessible selected-day detail and caveats. |
| `test_today_is_compact_without_tracking_form_duplicates` | `#v4Today` hidden | Current Today/Track have separate views; inspect duplicate-control assertions. |
| `test_track_secondary_tools_collapsed_but_accessible` | Old Track panels hidden | Current Settings disclosures and recovery pass local and runtime CI; old fixed button count is superseded. |
| `test_track_workflow_order_and_manual_entry` | Legacy panels not simultaneously visible | Runtime CI checks current manual save, confirmation and reload; old simultaneous ordering was replaced by tabs. Check cancel/edit. |
| `test_goals_editors_are_compact_but_accessible` | `#loGoalsVisual` hidden | Goals editor layout/action tests; compare compactness, opening and closing. |
| `test_life_sections_and_log_editors_are_accessible` | `#loLifeVisual` hidden | `my-life-subsections.cjs` and nutrition/fitness tests; check each editor open/close. |
| `test_all_six_views_at_mobile_tablet_and_desktop_widths` | `#todayOverview` hidden | `six-section-responsive.cjs` covers current six views at 320, 390, 768 and 1280 widths in both themes. |
| `test_summary_shortcuts_open_existing_forms_without_changing_data` | `#loGoalsVisual` hidden | Current Goals/My Life shortcut tests; verify unchanged data for each. |
| `test_my_life_routine_rhythm_day_selection` | `#loLifeVisual` hidden | Routine/habit tests; verify current day selection and accessible detail. |
| `test_insights_history_shortcut_opens_track_without_mutating_records` | `#v4Insights` hidden | `insights-history-navigation.cjs` verifies the current shortcut, retained activity and unchanged workspace/checkpoint in populated and empty states. |
| `test_local_activity_survives_refresh_with_atomic_recovery_record` | `#loStorageHealth` hidden | Genuine Settings visibility/refresh defect corrected on `dc72249`; [runtime CI 47489301540](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47489301540) passed current-interface tests for status, compact/unreadable copies, atomic identity, journal and reload. Native and user verification remain pending. |
| `test_sync_timeout_reconciliation_is_atomic_after_refresh` | `#customName` hidden | `sync-uncertain-ack.cjs` checks failed/confirmed acknowledgement, retained queue and reload. |
| `test_read_only_server_backend_probe_does_not_modify_local_storage` | Track cloud disclosure hidden | `sync-uncertain-ack.cjs` checks current Settings probe and unchanged atomic state. |
| `test_two_browser_sync_through_isolated_real_sqlite_server` | Legacy control timed out | The current-interface `two-browser-ui-conflict.cjs` passed locally against disposable SQLite: second-device adoption, clean revision and journal survive reload; offline edits remain local, conflicting writes cannot overwrite server history, and a direct stale HTTP write receives 409. `sync-tab-token.cjs` covers tab-only opt-in, failed authentication, reload and clearing with intercepted synthetic HTTP. [Runtime CI 47490615929](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47490615929) passed the strengthened assertions on `33ba9a2`. |
| `test_background_timer_wall_clock_resume_and_reload` | `#customName` hidden | `track-background-clock.cjs` checks suspension, reload, paused time, resume, finish and history. |
| `test_recovery_export_contains_atomic_checkpoint_but_no_private_token` | `#loContinuityReminder` hidden | Current recovery tests cover checkpoint and token exclusion; old dated reminder is not proof of durable backup. |
| `test_import_json_backup_atomically_and_remain_unsynced_after_reload` | `#customName` hidden | `recovery-reviewed-merge.cjs`; compare atomic dirty/unsynced metadata and reload. |
| `test_predicted_week_separates_confirmed_plans_and_historical_patterns` | Legacy prediction evidence empty | Plan prediction UI/coverage tests; compare sparse history, confirmed plans and no-write behavior. |
| `test_development_starter_persists_populates_charts_and_is_removable` | `#customName` hidden | `starter-data-safety.cjs` checks add/remove, reload and existing-record protection; check linked counts and charts. |
| `test_existing_seed_repair_adds_today_and_ideal_without_touching_real` | `#customName` hidden | `starter-data-safety.cjs` checks repair, preserved records and ideal routines; inspect Today/overlap/chart parity. |
| `test_visual_snapshots_for_review` | `#v4Today` hidden | Current screenshot artifacts cover redesigned screens; verify required widths, states and both themes. |

The 31st historical test, `test_no_runtime_errors_and_mobile_overflow`, did not appear among the 30 failed cases; check the archived log before describing its result. Do not mark the diagnostic resolved until remaining gaps are verified or documented with approved-interface rationale and equivalent tests where needed.
