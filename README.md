# Tab Connection Timer

Tab Connection Timer is a Chrome extension that pauses selected web tabs on a
daily schedule and restores them during the active period. It is useful for
pages that remain connected and consume resources when left open for long
periods.

## Features

- Control multiple `http://` and `https://` tabs.
- Give each selected tab its own active start and end time.
- Choose weekend behavior separately for each selected tab.
- Pause control for one tab without losing its saved schedule or watchlist card.
- Keep closed tabs and their schedules in place until the same page is reopened.
- Remove any selected tab directly from the extension popup.
- Open the controls in a resizable window when more space is needed.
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

Closing a selected Chrome tab leaves a gray card with a red **Closed** status in the list. Opening
the same page again reconnects that card without changing its schedule or
position. Select the arrow in the popup header to manage the list in a
resizable window.

## Set the Schedule

1. Find the selected tab under **Tab schedules**.
2. Enter that tab's start and end time.
3. Select **Pause over weekends** when that tab should remain paused on
   Saturday and Sunday.
4. Select **Save schedule** inside the same tab panel.

Repeat these steps for any other tab that needs a different schedule. Newly
selected tabs start at 08:00-20:00 with weekends paused.

Clear **Control this tab** when a selected page should temporarily be free from
its schedule. Its card and settings remain saved. Select **Control this tab**
again to resume the same schedule immediately.

At the end of its active period, each tab switches to a local offline page. At
the start of that tab's next active period, it reloads its saved web address.
Chrome must be running for a transition to happen immediately; otherwise the
correct state is applied when Chrome resumes.

The paused page also provides **Pause control and open page** to keep the saved
card while restoring access, and **Remove from watchlist** to restore the page
and delete its saved entry.

## Global Control

Select **Disable timer for all tabs** to restore all sleeping tabs while
retaining the selected list. The button changes to **Enable timer for all
tabs** so each tab's schedule can be applied again.

## Permissions and Privacy

The extension uses Chrome's tab metadata permission to remember selected tab
names and addresses. It also uses local storage for settings and alarms for
schedule checks. It does not read page contents, cookies, passwords, or account
credentials, and it does not send data to an external service.

Only normal `http://` and `https://` pages are supported. Chrome settings,
local files, and other browser-internal pages cannot be selected.
