export interface KeyPress {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  typing: boolean; // the focus is in a text box, which has an undo of its own
}

export function historyShortcut({ key, metaKey, ctrlKey, shiftKey, altKey, typing }: KeyPress): "undo" | "redo" | null {
  if (typing || altKey || !(metaKey || ctrlKey)) return null;
  const letter = key.toLowerCase();
  if (letter === "z") return shiftKey ? "redo" : "undo";
  return letter === "y" && ctrlKey ? "redo" : null;
}
