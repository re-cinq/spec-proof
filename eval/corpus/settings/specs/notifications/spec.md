# Notifications tab

The settings page gets a Notifications tab with a switch and a way to mute it. Builds on [tabs](../tabs/spec.md).

- The Notifications tab sits third in the tab bar, and Billing moves to the fourth slot.
- While Notifications is selected, the content slot shows the notifications switch.
- While Notifications is selected, the switch has a link, Account details, that leads to the Account tab.
- Someone turns the notifications switch on or off while the Notifications tab is selected.
- Turning the switch off ends any mute.
- Someone mutes notifications until tomorrow while the switch is on, and the switch stays on.
- Example: with the switch on and the Notifications tab selected, muting until tomorrow leaves the switch on.
- When tomorrow comes, a mute ends.
- Notifications are never muted while the switch is off.
- While notifications are muted, every tab shows the banner Muted until tomorrow in the banner slot.
- Asking for the tab list answers 200 whether or not notifications are muted.
- The person gets an email when a mute ends.
