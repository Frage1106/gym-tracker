/** Nachbildung der benutzten Teile von Scriptable (https://scriptable.app/docs/), nur für Tests. */
export interface Node {
  kind: string
  children: Node[]
  // Eigenschaften, die das Skript setzt
  [key: string]: any
}

class Value {
  args: unknown[]
  constructor(...args: unknown[]) {
    this.args = args
  }
}

/** Unbekannte Methoden und Eigenschaften sollen im Test auffallen statt still durchzugehen. */
function strict<T extends object>(target: T, name: string, writable: string[] = []): T {
  return new Proxy(target, {
    get(t, key) {
      if (typeof key === 'string' && !(key in t) && !writable.includes(key) && key !== 'then' && key !== 'toJSON') throw new Error(`${name}.${key} gibt es nicht`)
      return Reflect.get(t, key)
    },
    set(t, key, value) {
      if (!writable.includes(String(key))) throw new Error(`${name}.${String(key)} lässt sich nicht setzen`)
      return Reflect.set(t, key, value)
    },
  })
}

function container(kind: string, extra: object, writable: string[]): Node {
  const children: Node[] = []
  const add = (n: Node) => (children.push(n), n)
  return strict({
    kind, children, padding: null, ...extra,
    addStack: () => add(container('stack', { direction: 'h' }, ['backgroundColor', 'cornerRadius', 'size', 'spacing', 'url'])),
    addText: (value: string) => {
      if (typeof value !== 'string') throw new Error('addText braucht einen Text')
      return add(strict({ kind: 'text', children: [], value }, 'WidgetText', ['font', 'textColor', 'lineLimit', 'minimumScaleFactor']))
    },
    addImage: (image: unknown) => add(strict({ kind: 'image', children: [], image }, 'WidgetImage', ['imageSize'])),
    addSpacer: (length?: number) => add({ kind: 'spacer', children: [], length: length ?? null }),
    setPadding(this: Node, ...p: number[]) { Reflect.set(children, 'padding', p) },
    layoutHorizontally() { Reflect.set(children, 'direction', 'h') },
    layoutVertically() { Reflect.set(children, 'direction', 'v') },
    centerAlignContent() { Reflect.set(children, 'align', 'center') },
  } as Node, kind, writable)
}

export interface RunOptions {
  /** null = Start in der App statt im Widget */
  family: string | null
  now: Date
  query?: Record<string, string>
  files?: Map<string, string>
}

/** Führt das Skript aus und gibt das fertige Widget zurück. */
export async function runScript(code: string, { family, now, query = {}, files = new Map() }: RunOptions) {
  const out: { widget: Node | null; presented: Node | null; completed: boolean } = { widget: null, presented: null, completed: false }
  class FixedDate extends Date {
    constructor(...a: []) {
      if (a.length === 0) super(now.getTime())
      else super(...a)
    }
  }
  const font = new Proxy({}, { get: (_, name) => {
    if (!/^(regular|medium|semibold|bold|heavy)SystemFont$/.test(String(name))) throw new Error(`Font.${String(name)} gibt es nicht`)
    return (size: number) => ({ name, size })
  } })
  const globals: Record<string, unknown> = {
    Date: FixedDate,
    Color: class extends Value { static white() { return new this('#ffffff') } },
    Size: Value,
    Rect: Value,
    Font: font,
    FileManager: { local: () => strict({
      documentsDirectory: () => '/documents',
      joinPath: (a: string, b: string) => `${a}/${b}`,
      fileExists: (p: string) => files.has(p),
      readString: (p: string) => files.get(p),
      writeString: (p: string, s: string) => void files.set(p, s),
    }, 'FileManager') },
    DrawContext: class {
      constructor() {
        const calls: unknown[][] = []
        const record = (name: string) => (...a: unknown[]) => void calls.push([name, ...a])
        return strict({
          setStrokeColor: record('stroke'), setFillColor: record('fill'), setLineWidth: record('width'),
          strokeEllipse: record('strokeEllipse'), fillEllipse: record('fillEllipse'), getImage: () => calls,
        }, 'DrawContext', ['size', 'opaque', 'respectScreenScale'])
      }
    },
    ListWidget: class {
      constructor() {
        const node: Node = container('widget', {
          presentMedium: async () => void (out.presented = node),
        }, ['backgroundColor', 'url', 'refreshAfterDate', 'spacing'])
        return node
      }
    },
    Script: { setWidget: (w: Node) => void (out.widget = w), complete: () => void (out.completed = true) },
    args: { queryParameters: query },
    config: { widgetFamily: family, runsInWidget: family !== null },
  }
  const AsyncFunction = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<void>
  await new AsyncFunction(...Object.keys(globals), code)(...Object.values(globals))
  return out
}

/** Alle Texte des Widgets in Lesereihenfolge. */
export function textsOf(node: Node): string[] {
  return node.kind === 'text' ? [node.value as string] : node.children.flatMap(textsOf)
}
