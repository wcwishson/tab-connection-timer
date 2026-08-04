# Tab Connection Timer

Tab Connection Timer is a Chrome extension that controls when selected web tabs
may stay connected. Each tab can either connect during its time window or be
disconnected during that window. It is useful for pages that remain connected
and consume resources when left open for long periods.

## Features

- Control multiple `http://` and `https://` tabs.
- Give each selected tab its own active start and end time.
- Choose whether each tab connects or disconnects during its time window.
- Choose which days each tab's time window applies.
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
2. Choose **Connect during this window** to keep the current behavior, or
   **Disconnect during this window** to invert it.
3. Enter that tab's start and end time.
4. Under **Apply window on**, check each day when the chosen window behavior
   should apply.
5. Select **Save schedule** inside the same tab panel.

Repeat these steps for any other tab that needs a different schedule. Newly
selected tabs start in **Connect during this window** mode at 08:00-20:00 with
Monday through Friday checked.

On an unchecked day, the tab stays in the opposite state for the whole day.
For example, an unchecked day is disconnected in **Connect during this
window** mode, but connected in **Disconnect during this window** mode. Check
all seven days to apply the window every day, or clear all seven to keep the
opposite state every day.

Clear **Control this tab** when a selected page should temporarily be free from
its schedule. Its card and settings remain saved. Select **Control this tab**
again to resume the same schedule immediately.

Whenever a tab's schedule says it should be disconnected, it switches to a
local offline page. When its next connected period begins, it reloads its saved
web address.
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
