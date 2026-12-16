/* FINOVA password visibility + user-confirmed exit flow */
(() => {
  document.querySelectorAll("[data-password-target]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordTarget);
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.textContent = reveal ? "Hide" : "Show";
      button.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    });
  });

  const exitButton = document.getElementById("appExitButton");
  const dialog = document.getElementById("exitDialog");
  const skip = document.getElementById("skipExit");
  const confirm = document.getElementById("confirmExit");
  const note = document.getElementById("exitNote");
  if (!dialog || !skip || !confirm) return;

  if (exitButton) exitButton.addEventListener("click", () => {
    note.textContent = "";
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  });
  skip.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  confirm.addEventListener("click", () => {
    dialog.close();
    window.close();
    window.setTimeout(() => {
      if (!window.closed) {
        note.textContent = "Your browser does not allow a webpage to close this tab automatically. You can close this browser tab safely.";
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
      }
    }, 150);
  });
})();
