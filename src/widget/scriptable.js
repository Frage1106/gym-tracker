// Gym Tracker: Wochenplan-Widget für die App Scriptable.
// Eingerichtet über Gym Tracker > Zahnrad > iPhone-Widget. Das Skript muss „Gym Tracker“ heißen,
// sonst kann die App ihm geänderte Pläne nicht schicken.
const APP_URL = '__APP_URL__'
const PLAN = '__PLAN__'

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
const FLOOR = new Color('#12151a')
const CHALK = new Color('#f5f3ed')
const MUTED = new Color('#adb4bf')
const LINE = new Color('#3c4452')
const YELLOW = new Color('#ffcb2e')
const INK = new Color('#1b1600')

const files = FileManager.local()
const planFile = files.joinPath(files.documentsDirectory(), 'gym-tracker-plan.json')

function parsePlan(text) {
  try {
    const p = JSON.parse(text)
    const ok = typeof p.at === 'number' && Array.isArray(p.days) && p.days.length === 7
    return ok && p.days.every((d) => d === null || typeof d === 'string') ? p : null
  } catch (e) {
    return null
  }
}

// Der neueste Stand zählt: aus diesem Code, zuletzt gespeichert oder gerade aus der App geschickt.
function loadPlan() {
  const saved = files.fileExists(planFile) ? parsePlan(files.readString(planFile)) : null
  const query = args.queryParameters
  const sent = query && query.plan ? parsePlan(query.plan) : null
  if (sent) files.writeString(planFile, JSON.stringify(sent))
  return [PLAN, saved, sent].filter(Boolean).sort((a, b) => b.at - a.at)[0]
}

// Hantelscheibe wie in der App: Ring = Training, Punkt = Ruhetag
function plate(isTraining, color) {
  const c = new DrawContext()
  c.size = new Size(60, 60)
  c.opaque = false
  c.respectScreenScale = true
  if (isTraining) {
    c.setStrokeColor(color)
    c.setLineWidth(6)
    c.strokeEllipse(new Rect(5, 5, 50, 50))
  }
  c.setFillColor(color)
  c.fillEllipse(new Rect(23, 23, 14, 14))
  return c.getImage()
}

function text(parent, value, font, color, lines) {
  const t = parent.addText(value)
  t.font = font
  t.textColor = color
  t.lineLimit = lines || 1
  t.minimumScaleFactor = 0.7
  return t
}

function dayRow(parent, index, today, name, large) {
  const isToday = index === today
  const row = parent.addStack()
  row.layoutHorizontally()
  row.centerAlignContent()
  row.setPadding(large ? 5 : 1, 6, large ? 5 : 1, 6)
  row.cornerRadius = large ? 9 : 5
  if (isToday) row.backgroundColor = YELLOW
  if (large) {
    const icon = row.addImage(plate(name !== null, isToday ? INK : name === null ? LINE : YELLOW))
    icon.imageSize = new Size(24, 24)
    row.addSpacer(10)
  }
  const size = large ? 16 : 12
  const day = row.addStack()
  day.size = new Size(large ? 96 : 22, 0)
  text(day, large ? DAYS[index] : DAYS[index].slice(0, 2), Font.mediumSystemFont(size), isToday ? INK : MUTED)
  day.addSpacer()
  const label = name === null ? 'Ruhetag' : name
  const font = name === null ? Font.regularSystemFont(size) : Font.boldSystemFont(size)
  text(row, label, font, isToday ? INK : name === null ? MUTED : CHALK)
  row.addSpacer()
}

function weekList(parent, days, today, large) {
  days.forEach((name, i) => {
    if (i > 0) parent.addSpacer()
    dayRow(parent, i, today, name, large)
  })
}

function buildWidget(family) {
  const { days } = loadPlan()
  const now = new Date()
  const today = (now.getDay() + 6) % 7
  const name = days[today]
  const widget = new ListWidget()
  widget.backgroundColor = FLOOR
  widget.url = APP_URL
  // Nach Mitternacht rückt die Markierung weiter. Den genauen Zeitpunkt bestimmt iOS.
  widget.refreshAfterDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1)

  if (family.startsWith('accessory')) {
    text(widget, name === null ? 'Ruhetag' : name, Font.boldSystemFont(15), Color.white())
  } else if (family === 'small') {
    widget.setPadding(11, 8, 11, 8)
    weekList(widget, days, today, false)
  } else if (family === 'medium') {
    widget.setPadding(12, 16, 12, 10)
    const columns = widget.addStack()
    columns.layoutHorizontally()
    const left = columns.addStack()
    left.layoutVertically()
    left.size = new Size(128, 0)
    left.addSpacer(2)
    const icon = left.addImage(plate(name !== null, name === null ? MUTED : YELLOW))
    icon.imageSize = new Size(38, 38)
    left.addSpacer()
    text(left, 'Heute', Font.mediumSystemFont(14), MUTED)
    text(left, name === null ? 'Ruhetag' : name, Font.heavySystemFont(23), CHALK, 2)
    left.addSpacer(2)
    columns.addSpacer(12)
    const list = columns.addStack()
    list.layoutVertically()
    weekList(list, days, today, false)
  } else {
    widget.setPadding(16, 12, 14, 12)
    const head = widget.addStack()
    head.setPadding(0, 6, 0, 6)
    text(head, 'Wochenplan', Font.heavySystemFont(21), CHALK)
    head.addSpacer()
    widget.addSpacer(10)
    weekList(widget, days, today, true)
  }
  return widget
}

const widget = buildWidget(config.widgetFamily || 'medium')
if (config.runsInWidget) Script.setWidget(widget)
else await widget.presentMedium()
Script.complete()
