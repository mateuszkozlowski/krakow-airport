# Runway illustration preview

The runway illustrates visibility; it never produces or changes a flight assessment.
The existing timeline, engine, source freshness rules and forecast qualification
remain the source of truth. There are no tracking, sharing or calendar actions.

## Time and data

- The page starts in **Now**. Its message and runway use `currentView`'s fresh
  observed conditions; its clock is current Warsaw time. The actual observation
  time remains separately labelled beneath the timeline.
- Selecting an hour changes the message, runway and immediately visible details
  to that forecast period, under the same **Forecast** date and time label.
- The runway uses the prevailing conditions. A lower visibility from the existing
  primary scenario is shown as a separately labelled possibility, with its supplied
  probability where applicable. It does not make an alternative the certain state.
- **Now** restores the observation and clears the selected forecast time.
- The large photographic backdrop always uses current airport conditions,
  independently of forecast selection. The runway is a separate illustration.

## Uncertainty and rendering

- Missing, invalid or stale observations cannot become a clear runway. Without
  usable horizontal visibility the illustration is omitted.
- RVR is not converted into horizontal visibility. If a runway report is worse
  than the horizontal visibility, or has a below-bound qualifier, the illustration
  is omitted and the existing actual RVR readings and risk remain visible.
- Weather codes only supply visual effects. They do not replace the visibility
  value or determine an assessment; nearby/recent phenomena do not become local
  precipitation. The drawing is not a camera or a pilot-view simulator.
- The canvas renderer is loaded after the content. A static SVG remains available
  without WebGL and during context loss. The renderer handles same-canvas React
  remounts and context restoration without losing the reused context on cleanup.
- Reduced motion disables motion and flashes. A static scene stops requesting
  frames, and moving weather pauses offscreen or in a hidden tab. Rendering is
  capped at 1.5 device pixels per CSS pixel.

The renderer and three sky textures are adapted from the prototype files supplied
by the site owner. Only its presentation layer is used, not `Pogoda.assess`, its
hard-coded demo weather, ensemble thresholds or nonfunctional buttons.

This change is a local review candidate. It must be shown to the owner before any
production publication. Browser screenshots with controlled weather are labelled
as preview scenarios, not live airport conditions. Physical-device GPU performance
has not been measured.
