#!/usr/bin/env python3
"""Create side-by-side Today comparisons without changing the source images.

The supplied reference data is illustrative. Current screenshots come from the
offline synthetic browser fixture; neither is a real user's activity history.
Requires Pillow and the populated, detail and inline-timer fixture captures.
"""

import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DESIGN = ROOT / "docs/design/today"
OUTPUT = DESIGN / "current"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SECTIONS = {
    "reference-icons-overview": ("reference/Overview.png", None, "v1-reference-icons-overview-dark.png", "v1-reference-icons-overview-light.png"),
    "reference-icons-agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-reference-icons-agenda-dark.png", "v1-reference-icons-agenda-light.png"),
    "reference-icons-timeline": ("reference/Timeline.png", None, "v1-reference-icons-timeline-dark.png", "v1-reference-icons-timeline-light.png"),
    "reference-icons-review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-reference-icons-review-dark.png", "v1-reference-icons-review-light.png"),
    "timeline-lane-wide": ("reference/Timeline.png", None, "v1-timeline-lane-wide-compact-dark.png", "v1-timeline-lane-wide-compact-light.png"),
    "timeline-balanced": ("reference/Timeline.png", None, "v1-timeline-balanced-compact-dark.png", "v1-timeline-balanced-compact-light.png"),
    "timeline-zoom": ("reference/Timeline.png", None, "v1-timeline-zoom-dark.png", "v1-timeline-zoom-light.png"),
    "timeline-reference-state-360": ("reference/Timeline.png", None, "v1-timeline-reference-state-dark-360.png", "v1-timeline-reference-state-light-360.png"),
    "timeline-reference-state-393": ("reference/Timeline.png", None, "v1-timeline-reference-state-dark-393.png", "v1-timeline-reference-state-light-393.png"),
    "timeline-reference-state-412": ("reference/Timeline.png", None, "v1-timeline-reference-state-dark-412.png", "v1-timeline-reference-state-light-412.png"),
    "agenda-reference-first-360": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-reference-first-dark-360.png", "v1-agenda-reference-first-light-360.png"),
    "agenda-reference-first-393": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-reference-first-dark-393.png", "v1-agenda-reference-first-light-393.png"),
    "agenda-reference-first-412": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-reference-first-dark-412.png", "v1-agenda-reference-first-light-412.png"),
    "timeline-period-type": ("reference/Timeline.png", None, "v1-timeline-period-type-dark.png", "v1-timeline-period-type-light.png"),
    "overview-entry-density": ("reference/Overview.png", None, "v1-overview-entry-density-dark.png", "v1-overview-entry-density-light.png"),
    "overview-work-label": ("reference/Overview.png", None, "v1-overview-work-label-dark.png", "v1-overview-work-label-light.png"),
    "navigation-labels-320": ("reference/Overview.png", None, "v1-navigation-labels-dark-320.png", "v1-navigation-labels-light-320.png"),
    "navigation-labels-360": ("reference/Overview.png", None, "v1-navigation-labels-dark-360.png", "v1-navigation-labels-light-360.png"),
    "navigation-labels-393": ("reference/Overview.png", None, "v1-navigation-labels-dark-393.png", "v1-navigation-labels-light-393.png"),
    "current-20261201-overview": ("reference/Overview.png", None, "v1-current-20261201-overview-dark.png", "v1-current-20261201-overview-light.png"),
    "current-20261201-timeline": ("reference/Timeline.png", None, "v1-current-20261201-timeline-dark.png", "v1-current-20261201-timeline-light.png"),
    "current-20261201-agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-current-20261201-agenda-dark.png", "v1-current-20261201-agenda-light.png"),
    "current-20261201-review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-current-20261201-review-dark.png", "v1-current-20261201-review-light.png"),
    "overview-live-name-font-running": ("reference/Overview.png", None, "v1-overview-live-name-font-running-dark.png", "v1-overview-live-name-font-running-light.png"),
    "overview-live-name-font-paused": ("reference/Overview.png", None, "v1-overview-live-name-font-paused-dark.png", "v1-overview-live-name-font-paused-light.png"),
    "overview-live-name-running": ("reference/Overview.png", None, "v1-overview-live-name-running-dark.png", "v1-overview-live-name-running-light.png"),
    "overview-live-name-paused": ("reference/Overview.png", None, "v1-overview-live-name-paused-dark.png", "v1-overview-live-name-paused-light.png"),
    "overview-header-text-320": ("reference/Overview.png", None, "v1-header-text-overview-320-dark.png", "v1-header-text-overview-320-light.png"),
    "overview-header-text-360": ("reference/Overview.png", None, "v1-header-text-overview-360-dark.png", "v1-header-text-overview-360-light.png"),
    "timeline-header-text-320": ("reference/Timeline.png", None, "v1-header-text-timeline-320-dark.png", "v1-header-text-timeline-320-light.png"),
    "timeline-header-text-360": ("reference/Timeline.png", None, "v1-header-text-timeline-360-dark.png", "v1-header-text-timeline-360-light.png"),
    "agenda-header-text-320": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-header-text-agenda-320-dark.png", "v1-header-text-agenda-320-light.png"),
    "agenda-header-text-360": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-header-text-agenda-360-dark.png", "v1-header-text-agenda-360-light.png"),
    "review-header-text-320": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-header-text-review-320-dark.png", "v1-header-text-review-320-light.png"),
    "review-header-text-360": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-header-text-review-360-dark.png", "v1-header-text-review-360-light.png"),
    "overview-markers": ("reference/Overview.png", None, "v1-overview-marker-contrast-dark.png", "v1-overview-marker-contrast-light.png"),
    "timeline-markers": ("reference/Timeline.png", None, "v1-timeline-marker-contrast-dark.png", "v1-timeline-marker-contrast-light.png"),
    "review-bar-contrast": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-bar-contrast-dark.png", "v1-review-bar-contrast-light.png"),
    "review-bar-weight": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-bar-weight-dark.png", "v1-review-bar-weight-light.png"),
    "agenda-status-legibility": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-status-legibility-dark.png", "v1-agenda-status-legibility-light.png"),
    "acceptance-20261130-overview": ("reference/Overview.png", None, "v1-acceptance-20261130-overview-dark.png", "v1-acceptance-20261130-overview-light.png"),
    "acceptance-20261130-timeline": ("reference/Timeline.png", None, "v1-acceptance-20261130-timeline-dark.png", "v1-acceptance-20261130-timeline-light.png"),
    "acceptance-20261130-agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-acceptance-20261130-agenda-dark.png", "v1-acceptance-20261130-agenda-light.png"),
    "acceptance-20261130-review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-acceptance-20261130-review-dark.png", "v1-acceptance-20261130-review-light.png"),
    "review-saved-focus": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-saved-focus-dark.png", "v1-review-saved-focus-light.png"),
    "agenda-manage": ("reference/Full_section_board.png", (392, 509, 620, 968), "v1-agenda-manage-clean-dark.png", "v1-agenda-manage-clean-light.png"),
    "review-duration-pattern": ("reference/Supporting_screens.png", (1160, 0, 1536, 900), "v1-review-duration-pattern-dark.png", "v1-review-duration-pattern-light.png"),
    "review-improve-icons": ("reference/Supporting_screens.png", (1160, 0, 1536, 900), "v1-review-improve-icons-dark.png", "v1-review-improve-icons-light.png"),
    "overview": ("reference/Overview.png", None, "v1-rich-populated-overview-dark.png", "v1-rich-populated-overview-light.png"),
    "overview-day-metrics": ("reference/Overview.png", None, "v1-overview-day-metrics-dark.png", "v1-overview-day-metrics-light.png"),
    "overview-day-metrics-rich": ("reference/Overview.png", None, "v1-overview-day-metrics-rich-dark.png", "v1-overview-day-metrics-rich-light.png"),
    "overview-live-category": ("reference/Overview.png", None, "v1-overview-live-category-dark.png", "v1-overview-live-category-light.png"),
    "overview-live-plan": ("reference/Overview.png", None, "v1-overview-live-plan-dark.png", "v1-overview-live-plan-light.png"),
    "overview-active-panel-running": ("reference/Overview.png", None, "v1-overview-active-panel-running-dark.png", "v1-overview-active-panel-running-light.png"),
    "overview-active-panel-paused": ("reference/Overview.png", None, "v1-overview-active-panel-paused-dark.png", "v1-overview-active-panel-paused-light.png"),
    "overview-live-compact-running-320": ("reference/Overview.png", None, "v1-overview-live-compact-running-dark-320.png", "v1-overview-live-compact-running-light-320.png"),
    "overview-live-compact-running-393": ("reference/Overview.png", None, "v1-overview-live-compact-running-dark-393.png", "v1-overview-live-compact-running-light-393.png"),
    "overview-live-compact-paused-320": ("reference/Overview.png", None, "v1-overview-live-compact-paused-dark-320.png", "v1-overview-live-compact-paused-light-320.png"),
    "overview-live-compact-paused-393": ("reference/Overview.png", None, "v1-overview-live-compact-paused-dark-393.png", "v1-overview-live-compact-paused-light-393.png"),
    "overview-progress-bars": ("reference/Overview.png", None, "v1-overview-progress-bars-dark.png", "v1-overview-progress-bars-light.png"),
    "overview-progress-icons": ("reference/Overview.png", None, "v1-overview-progress-icons-dark.png", "v1-overview-progress-icons-light.png"),
    "narrow-header-overview": ("reference/Overview.png", None, "v1-narrow-header-overview-dark.png", "v1-narrow-header-overview-light.png"),
    "narrow-header-timeline": ("reference/Timeline.png", None, "v1-narrow-header-timeline-dark.png", "v1-narrow-header-timeline-light.png"),
    "narrow-header-agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-narrow-header-agenda-dark.png", "v1-narrow-header-agenda-light.png"),
    "narrow-header-review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-narrow-header-review-dark.png", "v1-narrow-header-review-light.png"),
    "ultra-narrow-overview": ("reference/Overview.png", None, "v1-ultra-narrow-header-overview-dark.png", "v1-ultra-narrow-header-overview-light.png"),
    "ultra-narrow-timeline": ("reference/Timeline.png", None, "v1-ultra-narrow-header-timeline-dark.png", "v1-ultra-narrow-header-timeline-light.png"),
    "ultra-narrow-agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-ultra-narrow-header-agenda-dark.png", "v1-ultra-narrow-header-agenda-light.png"),
    "ultra-narrow-review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-ultra-narrow-header-review-dark.png", "v1-ultra-narrow-header-review-light.png"),
    "overview-compact": ("reference/Overview.png", None, "v1-overview-live-plan-dark.png", "v1-overview-live-plan-light.png"),
    "overview-concurrent": ("reference/Overview.png", None, "v1-overview-concurrent-dark.png", "v1-overview-concurrent-light.png"),
    "overview-indicator": ("reference/Overview.png", None, "v1-compact-indicator-overview-dark.png", "v1-compact-indicator-overview-light.png"),
    "overview-actions": ("reference/Overview.png", None, "v1-overview-actions-full-dark.png", "v1-overview-actions-full-light.png"),
    "overview-life-area": ("reference/Overview.png", None, "v1-overview-life-area-dark.png", "v1-overview-life-area-light.png"),
    "overview-legibility": ("reference/Overview.png", None, "v1-overview-legibility-dark.png", "v1-overview-legibility-light.png"),
    "overview-ring": ("reference/Overview.png", None, "v1-overview-ring-dark.png", "v1-overview-ring-light.png"),
    "overview-density": ("reference/Overview.png", None, "v1-overview-density-dark.png", "v1-overview-density-light.png"),
    "overview-legend-density": ("reference/Overview.png", None, "v1-overview-legend-density-dark.png", "v1-overview-legend-density-light.png"),
    "overview-arc": ("reference/Overview.png", None, "v1-overview-arc-dark.png", "v1-overview-arc-light.png"),
    "overview-glance": ("reference/Overview.png", None, "v1-overview-glance-dark.png", "v1-overview-glance-light.png"),
    "overview-glance-live": ("reference/Overview.png", None, "v1-overview-glance-live-dark.png", "v1-overview-glance-live-light.png"),
    "overview-current": ("reference/Overview.png", None, "v1-current-overview-dark.png", "v1-current-overview-light.png"),
    "overview-shell": ("reference/Overview.png", None, "v1-shell-compact-overview-dark.png", "v1-shell-compact-overview-light.png"),
    "overview-section-header": ("reference/Overview.png", None, "v1-section-header-overview-dark.png", "v1-section-header-overview-light.png"),
    "overview-tabs": ("reference/Overview.png", None, "v1-tabs-overview-dark.png", "v1-tabs-overview-light.png"),
    "timeline-font": ("reference/Timeline.png", None, "v1-timeline-font-dark.png", "v1-timeline-font-light.png"),
    "overview-intelligence-actions": ("reference/Overview.png", None, "v1-overview-intelligence-actions-dark.png", "v1-overview-intelligence-actions-light.png"),
    "overview-quick-entry": ("reference/Overview.png", None, "v1-overview-quick-entry-dark.png", "v1-overview-quick-entry-light.png"),
    "overview-quick-entry-rich": ("reference/Overview.png", None, "v1-overview-quick-entry-rich-dark.png", "v1-overview-quick-entry-rich-light.png"),
    "overview-quick": ("reference/Overview.png", None, "v1-overview-quick-dark.png", "v1-overview-quick-light.png"),
    "timeline": ("reference/Timeline.png", None, "v1-rich-populated-timeline-dark.png", "v1-rich-populated-timeline-light.png"),
    "timeline-ordered-items": ("reference/Timeline.png", None, "v1-timeline-ordered-items-dark.png", "v1-timeline-ordered-items-light.png"),
    "timeline-current": ("reference/Timeline.png", None, "v1-current-timeline-dark.png", "v1-current-timeline-light.png"),
    "timeline-shell": ("reference/Timeline.png", None, "v1-shell-compact-timeline-dark.png", "v1-shell-compact-timeline-light.png"),
    "timeline-section-header": ("reference/Timeline.png", None, "v1-section-header-timeline-dark.png", "v1-section-header-timeline-light.png"),
    "timeline-tabs": ("reference/Timeline.png", None, "v1-tabs-timeline-dark.png", "v1-tabs-timeline-light.png"),
    "timeline-indicator": ("reference/Timeline.png", None, "v1-compact-indicator-timeline-dark.png", "v1-compact-indicator-timeline-light.png"),
    "timeline-period": ("reference/Timeline.png", None, "v1-timeline-period-full-dark.png", "v1-timeline-period-full-light.png"),
    "timeline-compact-map": ("reference/Timeline.png", None, "v1-timeline-compact-map-dark.png", "v1-timeline-compact-map-light.png"),
    "timeline-gap-style": ("reference/Timeline.png", None, "v1-timeline-gap-style-dark.png", "v1-timeline-gap-style-light.png"),
    "timeline-viewport-320": ("reference/Timeline.png", None, "v1-timeline-viewport-labels-dark-320.png", "v1-timeline-viewport-labels-light-320.png"),
    "timeline-viewport-360": ("reference/Timeline.png", None, "v1-timeline-viewport-labels-dark-360.png", "v1-timeline-viewport-labels-light-360.png"),
    "timeline-viewport-393": ("reference/Timeline.png", None, "v1-timeline-viewport-labels-dark-393.png", "v1-timeline-viewport-labels-light-393.png"),
    "timeline-time-heading-320": ("reference/Timeline.png", None, "v1-timeline-time-heading-dark-320.png", "v1-timeline-time-heading-light-320.png"),
    "timeline-time-heading-360": ("reference/Timeline.png", None, "v1-timeline-time-heading-dark-360.png", "v1-timeline-time-heading-light-360.png"),
    "timeline-time-heading-393": ("reference/Timeline.png", None, "v1-timeline-time-heading-dark-393.png", "v1-timeline-time-heading-light-393.png"),
    "timeline-live-running-320": ("reference/Timeline.png", None, "v1-timeline-compact-live-running-dark-320.png", "v1-timeline-compact-live-running-light-320.png"),
    "timeline-live-running-360": ("reference/Timeline.png", None, "v1-timeline-compact-live-running-dark-360.png", "v1-timeline-compact-live-running-light-360.png"),
    "timeline-live-paused-320": ("reference/Timeline.png", None, "v1-timeline-compact-live-paused-dark-320.png", "v1-timeline-compact-live-paused-light-320.png"),
    "timeline-live-paused-360": ("reference/Timeline.png", None, "v1-timeline-compact-live-paused-dark-360.png", "v1-timeline-compact-live-paused-light-360.png"),
    "timeline-wrapped": ("reference/Timeline.png", None, "v1-timeline-wrapped-dark.png", "v1-timeline-wrapped-light.png"),
    "timeline-selected": ("reference/Timeline.png", None, "v1-timeline-selected-dark.png", "v1-timeline-selected-light.png"),
    "category-jump": ("reference/Timeline.png", None, "v1-category-jump-dark.png", "v1-category-jump-light.png"),
    "timeline-accounting": ("reference/Timeline.png", None, "v1-timeline-accounting-dark.png", "v1-timeline-accounting-light.png"),
    "timeline-compact-legend": ("reference/Timeline.png", None, "v1-timeline-compact-legend-dark.png", "v1-timeline-compact-legend-light.png"),
    "timeline-filter-reset": ("reference/Timeline.png", None, "v1-timeline-filter-reset-dark.png", "v1-timeline-filter-reset-light.png"),
    "timeline-category-icons": ("reference/Timeline.png", None, "v1-timeline-category-icons-dark.png", "v1-timeline-category-icons-light.png"),
    "timeline-density": ("reference/Timeline.png", None, "v1-timeline-density-dark.png", "v1-timeline-density-light.png"),
    "timeline-clock-change": ("reference/Timeline.png", None, "v1-timeline-clock-change-dark.png", "v1-timeline-clock-change-light.png"),
    # Crop only the relevant phone from the user-supplied full section board.
    "agenda": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-rich-populated-agenda-dark.png", "v1-rich-populated-agenda-light.png"),
    "agenda-indicator": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-compact-indicator-agenda-dark.png", "v1-compact-indicator-agenda-light.png"),
    "agenda-separate-date": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-separate-date-dark.png", "v1-agenda-separate-date-light.png"),
    "agenda-checklist-legibility": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-checklist-legibility-dark.png", "v1-agenda-checklist-legibility-light.png"),
    "agenda-grouped": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-grouped-dark.png", "v1-agenda-grouped-light.png"),
    "agenda-current": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-current-dark.png", "v1-agenda-current-light.png"),
    "agenda-latest": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-current-agenda-dark.png", "v1-current-agenda-light.png"),
    "agenda-shell": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-shell-compact-agenda-dark.png", "v1-shell-compact-agenda-light.png"),
    "agenda-section-header": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-section-header-agenda-dark.png", "v1-section-header-agenda-light.png"),
    "agenda-tabs": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-tabs-agenda-dark.png", "v1-tabs-agenda-light.png"),
    "agenda-commitments": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-commitments-dark.png", "v1-agenda-commitments-light.png"),
    "agenda-small-day": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-small-day-dark.png", "v1-agenda-small-day-light.png"),
    "agenda-completion-indicators": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-completion-indicators-dark.png", "v1-agenda-completion-indicators-light.png"),
    "agenda-tasks": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-tasks-rich-dark.png", "v1-agenda-tasks-rich-light.png"),
    "agenda-routines": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-routines-heading-dark.png", "v1-agenda-routines-heading-light.png"),
    "agenda-icons": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-icons-dark.png", "v1-agenda-icons-light.png"),
    "agenda-short-time": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-short-time-dark.png", "v1-agenda-short-time-light.png"),
    "agenda-category-icons": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-category-icons-dark.png", "v1-agenda-category-icons-light.png"),
    "agenda-routine-icons": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-routine-icons-dark.png", "v1-agenda-routine-icons-light.png"),
    "agenda-routine-markers": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-routine-markers-dark.png", "v1-agenda-routine-markers-light.png"),
    "agenda-unverified-links": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-unverified-link-dark.png", "v1-agenda-unverified-link-light.png"),
    "agenda-empty-routines": ("reference/Full_section_board.png", (638, 0, 874, 490), "v1-agenda-empty-routines-dark.png", "v1-agenda-empty-routines-light.png"),
    "review": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-rich-populated-review-dark.png", "v1-rich-populated-review-light.png"),
    "review-current": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-current-review-dark.png", "v1-current-review-light.png"),
    "review-compact-current": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-compact-dark.png", "v1-review-compact-light.png"),
    "review-section-header": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-section-header-review-dark.png", "v1-section-header-review-light.png"),
    "review-tabs": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-tabs-review-dark.png", "v1-tabs-review-light.png"),
    "review-small-category": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-small-category-dark.png", "v1-review-small-category-light.png"),
    "review-inline-gap": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-inline-gap-dark.png", "v1-review-inline-gap-light.png"),
    "review-action-priority": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-action-priority-dark.png", "v1-review-action-priority-light.png"),
    "review-primary": ("reference/Supporting_screens.png", (1160, 0, 1536, 900), "v1-review-primary-dark.png", "v1-review-primary-light.png"),
    "review-tomorrow-tasks": ("reference/Supporting_screens.png", (1160, 0, 1536, 900), "v1-review-tomorrow-tasks-dark.png", "v1-review-tomorrow-tasks-light.png"),
    "review-indicator": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-compact-indicator-review-dark.png", "v1-compact-indicator-review-light.png"),
    "review-summary": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-summary-dark.png", "v1-review-summary-light.png"),
    "review-metric-legibility": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-metric-legibility-dark.png", "v1-review-metric-legibility-light.png"),
    "review-metric-legibility-320": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-metric-legibility-dark-320.png", "v1-review-metric-legibility-light-320.png"),
    "review-metric-legibility-360": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-metric-legibility-dark-360.png", "v1-review-metric-legibility-light-360.png"),
    "review-distribution": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-distribution-dark.png", "v1-review-distribution-light.png"),
    "review-heading": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-heading-dark.png", "v1-review-heading-light.png"),
    "review-takeaways": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-takeaways-dark.png", "v1-review-takeaways-light.png"),
    "review-inline-averages": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-inline-averages-dark.png", "v1-review-inline-averages-light.png"),
    "review-recorded-comparison": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-recorded-comparison-dark.png", "v1-review-recorded-comparison-light.png"),
    "review-unverified-links": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-unverified-link-dark.png", "v1-review-unverified-link-light.png"),
    "review-plan-link": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-plan-link-dark.png", "v1-review-plan-link-light.png"),
    "overview-life-area-precision": ("reference/Overview.png", None, "v1-overview-life-area-precision-dark.png", "v1-overview-life-area-precision-light.png"),
    "review-plan-duration": ("reference/Full_section_board.png", (874, 0, 1114, 490), "v1-review-plan-duration-dark.png", "v1-review-plan-duration-light.png"),
    "timeline-compact": ("reference/Timeline.png", None, "v1-timeline-inline-dark.png", "v1-timeline-inline-light.png"),
    "activity-details": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-date-dark.png", "v1-detail-date-light.png"),
    "activity-details-linked": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-linked-dark.png", "v1-detail-linked-light.png"),
    "activity-details-category": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-category-inline-dark.png", "v1-detail-category-inline-light.png"),
    "activity-details-status": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-status-dark.png", "v1-detail-status-light.png"),
    "activity-details-move": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-move-dark.png", "v1-detail-move-light.png"),
    "activity-details-compact-category": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-compact-category-dark.png", "v1-detail-compact-category-light.png"),
    "activity-details-actions": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-actions-dark.png", "v1-detail-actions-light.png"),
    "activity-details-title": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-title-dark.png", "v1-detail-title-light.png"),
    "activity-details-idle-category": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-idle-category-dark.png", "v1-detail-idle-category-light.png"),
    "activity-details-date-label": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-date-label-dark.png", "v1-detail-date-label-light.png"),
    "activity-details-header-actions": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-header-actions-dark.png", "v1-detail-header-actions-light.png"),
    "activity-details-audit": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-audit-dark-393x780.png", "v1-detail-audit-light-393x780.png"),
    "gap-entry": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-detail-evidence-gap-dark.png", "v1-detail-evidence-gap-light.png"),
    "gap-entry-heading": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-gap-heading-dark.png", "v1-gap-heading-light.png"),
    "gap-entry-fields": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-gap-fields-dark.png", "v1-gap-fields-light.png"),
    "gap-entry-audit": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-gap-audit-dark-393x780.png", "v1-gap-audit-light-393x780.png"),
    "daily-summary": ("reference/Full_section_board.png", (1298, 509, 1536, 968), "v1-daily-summary-dark.png", "v1-daily-summary-light.png"),
    "daily-summary-legibility": ("reference/Full_section_board.png", (1298, 509, 1536, 968), "v1-daily-summary-legibility-dark.png", "v1-daily-summary-legibility-light.png"),
    "daily-summary-compact": ("reference/Full_section_board.png", (1298, 509, 1536, 968), "v1-daily-summary-compact-dark.png", "v1-daily-summary-compact-light.png"),
    "daily-summary-metric-legibility": ("reference/Full_section_board.png", (1298, 509, 1536, 968), "v1-daily-summary-metric-legibility-dark.png", "v1-daily-summary-metric-legibility-light.png"),
    "missing-time": ("reference/Full_section_board.png", (1070, 509, 1290, 968), "v1-missing-time-dark.png", "v1-missing-time-light.png"),
    "missing-time-320": ("reference/Full_section_board.png", (1070, 509, 1290, 968), "v1-missing-time-dark-320.png", "v1-missing-time-light-320.png"),
    "missing-time-360": ("reference/Full_section_board.png", (1070, 509, 1290, 968), "v1-missing-time-dark-360.png", "v1-missing-time-light-360.png"),
    "day-analysis": ("reference/Full_section_board.png", (844, 509, 1070, 968), "v1-day-analysis-dark.png", "v1-day-analysis-light.png"),
    "day-analysis-six": ("reference/Full_section_board.png", (844, 509, 1070, 968), "v1-day-analysis-six-dark.png", "v1-day-analysis-six-light.png"),
    "day-analysis-320": ("reference/Full_section_board.png", (844, 509, 1070, 968), "v1-day-analysis-dark-320.png", "v1-day-analysis-light-320.png"),
    "day-analysis-360": ("reference/Full_section_board.png", (844, 509, 1070, 968), "v1-day-analysis-dark-360.png", "v1-day-analysis-light-360.png"),
    "quick-actions": ("reference/Full_section_board.png", (1324, 0, 1536, 490), "v1-quick-actions-dark.png", "v1-quick-actions-light.png"),
    "day-intelligence": ("reference/Full_section_board.png", (1115, 0, 1325, 490), "v1-day-intelligence-dark.png", "v1-day-intelligence-light.png"),
    "day-intelligence-320": ("reference/Full_section_board.png", (1115, 0, 1325, 490), "v1-day-intelligence-dark-320.png", "v1-day-intelligence-light-320.png"),
    "day-intelligence-360": ("reference/Full_section_board.png", (1115, 0, 1325, 490), "v1-day-intelligence-dark-360.png", "v1-day-intelligence-light-360.png"),
    "activity-details-legibility": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-legibility-dark.png", "v1-detail-legibility-light.png"),
    "gap-entry-legibility": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-gap-legibility-dark.png", "v1-gap-legibility-light.png"),
    "activity-details-reference": ("reference/Full_section_board.png", (159, 509, 391, 968), "v1-detail-reference-dark.png", "v1-detail-reference-light.png"),
    "gap-entry-reference": ("reference/Full_section_board.png", (620, 509, 844, 968), "v1-gap-reference-dark.png", "v1-gap-reference-light.png"),
}


def main(selected=None):
    title_font = ImageFont.truetype(BOLD, 22)
    label_font = ImageFont.truetype(FONT, 15)
    for section, (reference, crop, dark, light) in SECTIONS.items():
        if selected is not None and section != selected:
            continue
        paths = [DESIGN / reference, OUTPUT / dark, OUTPUT / light]
        canvas = Image.new("RGB", (1280, 890), "#0b1828")
        draw = ImageDraw.Draw(canvas)
        draw.text((20, 13), f"Today {section.replace('-', ' ').title()} — visual comparison", fill="#f1f6fb", font=title_font)
        theme_suffix = " · scrolled" if section in {"timeline-zoom", "overview-quick", "overview-intelligence-actions", "overview-life-area-precision", "review-takeaways", "review-inline-averages", "review-recorded-comparison", "review-unverified-links", "review-plan-duration", "review-duration-pattern", "review-improve-icons", "review-tomorrow-tasks", "review-primary", "timeline-accounting", "timeline-compact-legend", "timeline-filter-reset", "timeline-ordered-items", "agenda-routine-icons", "agenda-routine-markers", "agenda-unverified-links", "agenda-empty-routines"} else ""
        for x, label, source in zip((20, 440, 860), ("Supplied reference · illustrative", "Actual · synthetic dark" + theme_suffix, "Actual · synthetic light" + theme_suffix), paths):
            draw.text((x, 52), label, fill="#b7cbdc", font=label_font)
            with Image.open(source) as opened:
                img = opened.convert("RGB")
            if source == paths[0] and crop:
                img = img.crop(crop)
            scale = min(400 / img.width, 780 / img.height)
            img = img.resize((round(img.width * scale), round(img.height * scale)), Image.Resampling.LANCZOS)
            canvas.paste(img, (x + (400 - img.width) // 2, 78))
        draw.text((20, 862), "Images retain their aspect ratios. Browser evidence; not native-device or visual approval.", fill="#b7cbdc", font=label_font)
        canvas.save(OUTPUT / f"v1-comparison-{section}.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--section", choices=sorted(SECTIONS), help="Render only one comparison; default renders all.")
    main(parser.parse_args().section)
