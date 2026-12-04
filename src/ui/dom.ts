export type Child = Node | string | null | undefined | false;

/** Event listeners, attached with addEventListener. */
export type Listeners = { [E in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[E]) => void };

export interface Props {
  on?: Listeners;
  [attr: string]: string | boolean | number | Listeners | undefined;
}

/** Inline style and event-handler attributes are blocked by the CSP, and are a common injection route. */
const FORBIDDEN_ATTR = /^(style|on.*|srcdoc)$/i;

/** Build an element with createElement and textContent only. There is no HTML-string path in this app. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (name === 'on') {
      for (const [type, listener] of Object.entries(value as object)) el.addEventListener(type, listener as EventListener);
      continue;
    }
    if (FORBIDDEN_ATTR.test(name)) throw new Error(`Attribute not allowed: ${name}`);
    el.setAttribute(name, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function append(parent: Element, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
}

export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Replace all children. */
export function replace(el: Element, children: Child[]): void {
  el.replaceChildren();
  append(el, children);
}

export function must<T extends Element>(el: T | null | undefined, what: string): T {
  if (!el) throw new Error(`Missing element: ${what}`);
  return el;
}
