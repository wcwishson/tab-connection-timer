# Tab Connection Timer

Tab Connection Timer is a Chrome extension that pauses selected web tabs on a
daily schedule and restores them during the active period. It is useful for
pages that remain connected and consume resources when left open for long
periods.

## Features

- Control multiple `http://` and `https://` tabs.
- Choose an active start and end time.
- Optionally pause all selected tabs throughout the weekend.
- Remove any selected tab directly from the extension popup.
- Temporarily disable the timer for all tabs without losing the selected list.
- Restore each tab to its own saved address when the active period begins.
- Display all schedule times in Asia/Shanghai.

## Install in Chrome

1. Download this repository with **Code > Download ZIP**.
2. Extract the ZIP into a permanent folder.
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode**.
5. Select **Load unpacked**.
6. Select the extracted folder containing `manifest.json`.
7. Approve the requested permission and pin **Tab Connection Timer**.

Do not delete or move the extracted folder while the extension is installed.

## Select Tabs

1. Open each page in its own Chrome tab.
2. Switch to a page that the timer should control.
3. Open **Tab Connection Timer** and select **Enable for this tab**.
4. Repeat for each additional tab.

The selected list shows each Chrome tab name. Use the `x` beside a name to
remove that tab, or use **Disable for this tab** while viewing it.

## Set the Schedule

1. Enter the start and end of the active period.
2. Select **Pause over weekends** when Saturday and Sunday should remain
   paused.
3. Select **Save schedule**.

At the end of the active period, selected tabs switch to a local offline page.
At the next active period, each tab reloads its saved web address. Chrome must
be running for a transition to happen immediately; otherwise the correct state
is applied when Chrome resumes.

## Global Control

Select **Disable timer** to restore all sleeping tabs while retaining the
selected list. The button changes to **Enable timer** so the schedule can be
applied to the same tabs again.

## Permissions and Privacy

The extension uses Chrome's tab metadata permission to remember selected tab
names and addresses. It also uses local storage for settings and alarms for
schedule checks. It does not read page contents, cookies, passwords, or account
credentials, and it does not send data to an external service.

Only normal `http://` and `https://` pages are supported. Chrome settings,
local files, and other browser-internal pages cannot be selected.
