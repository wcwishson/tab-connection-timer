# Tab Connection Timer

This extension controls one or more selected web tabs. Each tab has its own
active interval and weekend setting. New tabs default to 08:00-20:00 with
weekends paused. All times use Asia/Shanghai.

## Update the installed extension

1. In Chrome, enter `chrome://extensions` in the address bar.
2. Find the extension previously named **Robinhood Tab Timer**.
3. Select its circular **Reload** button. It will now be named
   **Tab Connection Timer**.
4. If Chrome asks you to approve the new permission, approve it or re-enable
   the extension. The permission lets the timer remember tab names and web
   addresses; it does not let it read page contents.

Tabs selected before this update keep the schedule that was previously shared
by all tabs.

For a first installation, turn on **Developer mode**, select **Load unpacked**,
and select this entire `robinhood-tab-timer` folder.

## Select pages

1. Open each page in its own Chrome tab. One physical tab can represent only
   one selected page at a time.
2. Switch to the first tab, open **Tab Connection Timer**, and select
   **Enable for this tab**.
3. Repeat step 2 for every additional tab.

Normal `http://` and `https://` pages are supported. Chrome settings pages,
local files, and other browser-internal pages are not supported.

## Remove pages

- Select the `x` beside any listed tab to remove it immediately. You do not
  need to switch to that tab first.
- **Disable for this tab** removes the currently open tab from the list.
- If a removed tab is sleeping, the extension restores its saved page before
  forgetting it.

## Other controls

- Clear **Control this tab** inside one tab panel to restore that page and pause
  only its schedule control. The saved interval and weekend setting remain in
  place. Select it again to resume the same schedule.
- **Disable timer for all tabs** restores every sleeping tab but keeps all
  selected tabs in the list. The button then becomes **Enable timer for all
  tabs**. Selecting it applies each tab's own schedule again.
- **Save schedule** inside a tab panel changes only that tab's start time, end
  time, and weekend setting.
- Select the arrow in the top-right corner to open the controls in a resizable
  window.

The extension badge shows `ON` when at least one controlled tab is active, `Zz`
when all controlled tabs are sleeping, and `OFF` when the timer is disabled for
all selected tabs. It shows `--` when no saved open tab currently has its
individual control enabled.

## Schedule behavior

- At the end of its active interval, each selected tab becomes a local offline
  page. This ends that tab's connections and prevents reconnection.
- On that offline page, **Pause control and open page** keeps the saved card and
  settings, while **Remove from watchlist** restores the page and deletes the
  saved entry.
- At the start of its active interval, each tab reloads its own saved address.
- With **Pause over weekends** selected, that tab remains paused throughout
  Saturday and Sunday. With it cleared, that tab follows the same active
  interval as weekdays.
- An interval may cross midnight, such as 20:00-08:00.
- If Chrome or Windows is asleep at a transition, the extension applies the
  correct state when Chrome resumes.
- Closing a selected tab leaves its card gray and keeps its schedule. Reopening
  the same page reconnects that card in its original list position.
- Navigation within the same website updates that tab's saved address. If the
  tab is reused for a different website, the timer leaves it alone until you
  remove or select it again.

The extension can read selected tabs' names and addresses, but it does not read
page contents, cookies, passwords, or credentials. Keep this folder in place
while the extension is installed.
