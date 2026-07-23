const pauseControl = document.querySelector("#pause-control");
const removeTarget = document.querySelector("#remove-target");
const actionStatus = document.querySelector("#action-status");
const targetId = new URLSearchParams(new URL(globalThis.location.href).hash.slice(1)).get(
  "target"
);
const actionButtons = [pauseControl, removeTarget];

function setActionsDisabled(disabled) {
  for (const button of actionButtons) button.disabled = disabled;
}

async function runAction(message, progressText) {
  setActionsDisabled(true);
  actionStatus.textContent = progressText;
  try {
    const result = await chrome.runtime.sendMessage(message);
    if (!result?.ok) throw new Error(result?.error ?? "The extension could not update this tab.");
    actionStatus.textContent = "Opening page...";
  } catch (error) {
    actionStatus.textContent = error.message;
    setActionsDisabled(false);
  }
}

if (!targetId) {
  setActionsDisabled(true);
  actionStatus.textContent = "This paused tab is no longer linked to a saved setting.";
} else {
  pauseControl.addEventListener("click", () =>
    runAction(
      { type: "SET_TAB_CONTROL", targetId, enabled: false },
      "Pausing control..."
    )
  );
  removeTarget.addEventListener("click", () =>
    runAction({ type: "REMOVE_TAB", targetId }, "Removing tab..." )
  );
}
