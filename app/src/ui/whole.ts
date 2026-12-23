// "11:40 pm" stays in one line. A time that has lost its "pm" is another time.
import { options } from 'preact'

export const whole = (child: unknown): unknown =>
  typeof child === 'string' ? child.replace(/(\d) (?=[ap]m\b)/g, '$1\u00a0') : Array.isArray(child) ? child.map(whole) : child

export function keepTimesWhole() {
  const before = options.vnode
  options.vnode = (node) => {
    const props = node.props as { children?: unknown }
    if (typeof node.type === 'string' && props.children) props.children = whole(props.children)
    before?.(node)
  }
}
