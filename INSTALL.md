# Tab Connection Timer

This extension controls one or more selected web tabs. Its default active
interval is 08:00-20:00, with the tabs paused over the weekend. The start time,
end time, and weekend behavior are editable. All times use Asia/Shanghai.

## Update the installed extension

1. In Chrome, enter `chrome://extensions` in the address bar.
2. Find the extension previously named **Robinhood Tab Timer**.
3. Select its circular **Reload** button. It will now be named
   **Tab Connection Timer**.
4. If Chrome asks you to approve the new permission, approve it or re-enable
   the extension. The permission lets the timer remember tab names and web
   addresses; it does not let it read page contents.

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

- **Disable timer** restores every sleeping tab but keeps all selected tabs in
  the list. The button then becomes **Enable timer**. Selecting it applies the
  schedule to all those tabs again.
- **Save schedule** immediately applies the start time, end time, and weekend
  setting to every selected tab.

The extension badge shows `ON` when at least one selected tab is active, `Zz`
when all selected tabs are sleeping, and `OFF` when the timer is disabled for
all selected tabs.

## Schedule behavior

- At the end of the active interval, each selected tab becomes a local offline
  page. This ends that tab's connections and prevents reconnection.
- At the start of the active interval, each tab reloads its own saved address.
- With **Pause over weekends** selected, all selected tabs remain paused
  throughout Saturday and Sunday. With it cleared, both days follow the same
  active interval as weekdays.
- An interval may cross midnight, such as 20:00-08:00.
- If Chrome or Windows is asleep at a transition, the extension applies the
  correct state when Chrome resumes.
- Closing a selected tab removes it from the list automatically.
- Navigation within the same website updates that tab's saved address. If the
  tab is reused for a different website, the timer leaves it alone until you
  remove or select it again.

The extension can read selected tabs' names and addresses, but it does not read
page contents, cookies, passwords, or credentials. Keep this folder in place
while the extension is installed.
