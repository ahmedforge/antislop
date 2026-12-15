import { prefix } from "./rules";

const buttons = new WeakMap<Element, { button: HTMLButtonElement; key: string | null }>();
let toast: HTMLElement | undefined;
function notice(text: string, key?: string) {
  toast?.remove();
  const container = document.createElement("div");
  toast = container;
  container.className = "antislop-notice";
  container.setAttribute("role", "status");
  container.textContent = text;
  if (key) {
    const undo = document.createElement("button");
    undo.type = "button";
    undo.textContent = "Undo";
    undo.addEventListener("click", async event => {
      if (!event.isTrusted) return;
      try {
        const name = prefix + key;
        if ((await chrome.storage.local.get(name))[name] === "block") await chrome.storage.local.remove(name);
        container.remove();
      } catch { notice("Could not undo. Open AntiSlop to remove the rule."); }
    });
    container.append(undo);
  }
  document.body.append(container);
  setTimeout(() => container.remove(), 8000);
}

export function updateBlockButton(card: Element, key: string | null) {
  let control = buttons.get(card);
  if (!control && key) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "antislop-block";
    button.textContent = "Block channel";
    const saved = { button, key: key as string | null };
    control = saved;
    buttons.set(card, saved);
    button.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      const target = saved.key;
      if (!event.isTrusted || !target || button.hidden || button.inert) return;
      try {
        await chrome.storage.local.set({ [prefix + target]: "block" });
        notice("Blocked " + target, target);
      } catch { notice("Could not save the block. Reload YouTube and try again."); }
    });
  }
  if (!control) return;
  control.key = key;
  control.button.hidden = !key;
  if (key) control.button.setAttribute("aria-label", "Block channel " + key);
  if (control.button.parentElement !== card) card.append(control.button);
}
