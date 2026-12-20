if (typeof chrome !== 'undefined' && chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
} else if (typeof browser !== 'undefined' && browser.sidebarAction?.toggle) {
  browser.action?.onClicked?.addListener(() => {
    browser.sidebarAction.toggle();
  });
}
