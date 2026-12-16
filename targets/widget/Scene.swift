import SwiftUI
import UIKit

// The pieces every widget is drawn from, the same as in the app: the
// bookcase's back and shelf, the fairy lights, the reading candle, a book
// standing on the shelf, the framed diamond painting. All drawn on a
// fixed-size board (155 points wide for a small widget) that is then
// scaled to the widget's real size.

extension Color {
  init(hex: String) {
    var value: UInt64 = 0
    Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&value)
    self.init(
      red: Double((value >> 16) & 0xFF) / 255,
      green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255)
  }
}

enum Ink {
  static let back = Color(hex: "#0A2045")
  static let deep = Color(hex: "#031536")
  static let shelf = Color(hex: "#5E4F40")
  static let board = Color(hex: "#6B5A48")
  static let bulb = Color(hex: "#FFE3A8")
  static let cream = Color(hex: "#F3E3C8")
  static let wire = Color(hex: "#01060E")
  static let wall = Color(hex: "#F3F1EC")
  static let wallStripe = Color(hex: "#E8E4DB")
  static let text = Color(hex: "#1C1F26")
  static let textSecondary = Color(hex: "#2F456E")
  static let flame = Color(hex: "#F4B544")
  static let flameCore = Color(hex: "#FFF1C9")
  static let wax = Color(hex: "#F1E6D2")
  static let waxDrip = Color(hex: "#E2D4BC")
  static let brass = Color(hex: "#B08A4E")
  static let smoke = Color(hex: "#BDB6AC")
  static let wick = Color(hex: "#3A2A20")
}

enum Face: String {
  case title = "Fraunces-Italic"
  case number = "Fraunces-SemiBold"
  case body = "DMSans-Regular"
  case bold = "DMSans-SemiBold"
  case hand = "Caveat-SemiBold"
}

// The board a widget is drawn on, scaled to fill the widget.
struct Board<Content: View>: View {
  let width: CGFloat
  let height: CGFloat
  @ViewBuilder let content: () -> Content

  var body: some View {
    GeometryReader { proxy in
      content()
        .frame(width: width, height: height, alignment: .topLeading)
        .scaleEffect(
          x: proxy.size.width / width, y: proxy.size.height / height, anchor: .topLeading)
    }
  }
}

extension GraphicsContext {
  func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ color: Color, radius: CGFloat = 0, opacity: Double = 1) {
    var copy = self
    copy.opacity = opacity
    copy.fill(Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: radius), with: .color(color))
  }

  func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ color: Color, opacity: Double = 1) {
    var copy = self
    copy.opacity = opacity
    copy.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(color))
  }

  // Text set on its baseline, the way the designs were drawn. Too long
  // for its room, it gets a little smaller, then is cut short.
  func text(
    _ string: String, _ face: Face, size: CGFloat, _ color: Color, x: CGFloat, baseline: CGFloat,
    anchor: HorizontalAlignment = .leading, maxWidth: CGFloat = .infinity, opacity: Double = 1
  ) {
    let room = CGSize(width: 2000, height: 200)
    func resolved(_ shown: String, _ points: CGFloat) -> GraphicsContext.ResolvedText {
      resolve(Text(shown).font(.custom(face.rawValue, size: points)).foregroundColor(color))
    }
    var points = size
    var shown = string
    var result = resolved(shown, points)
    while result.measure(in: room).width > maxWidth, points > size * 0.75 {
      points -= size * 0.04
      result = resolved(shown, points)
    }
    while result.measure(in: room).width > maxWidth, shown.count > 2 {
      shown = String(shown.dropLast(2)) + "…"
      result = resolved(shown, points)
    }
    var copy = self
    copy.opacity = opacity
    let unit: UnitPoint = anchor == .trailing ? .bottomTrailing : anchor == .center ? .bottom : .bottomLeading
    // The bottom of a line sits about a quarter of its size below the
    // baseline.
    copy.draw(result, at: CGPoint(x: x, y: baseline + points * 0.26), anchor: unit)
  }
}

enum Scene {
  // The bookcase's painted back, in boards.
  static func back(_ c: GraphicsContext, _ w: CGFloat, _ h: CGFloat, y: CGFloat = 0) {
    c.rect(0, y, w, h, Ink.back)
    var x: CGFloat = 24
    while x < w {
      c.rect(x, y, 1, h, Ink.deep, opacity: 0.8)
      x += 26
    }
  }

  // Striped wallpaper, for a painting to hang on.
  static func wall(_ c: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
    c.rect(0, 0, w, h, Ink.wall)
    var x: CGFloat = 6
    while x < w {
      c.rect(x, 0, 5, h, Ink.wallStripe, opacity: 0.7)
      x += 16
    }
  }

  // A string of warm bulbs hung in swags along the top; out, just the
  // dark glass of each bulb.
  static func lights(_ c: GraphicsContext, _ w: CGFloat, y: CGFloat = 0, lit: Bool = true) {
    let swags = max(2, Int((w / 110).rounded()))
    let span = w / CGFloat(swags)
    var wire = Path()
    for i in 0..<swags {
      let from = CGFloat(i) * span
      wire.move(to: CGPoint(x: from, y: y))
      wire.addQuadCurve(to: CGPoint(x: from + span, y: y), control: CGPoint(x: from + span / 2, y: y + 18))
    }
    c.stroke(wire, with: .color(Ink.wire), lineWidth: 0.8)
    let each = max(3, Int((span / 30).rounded()))
    for i in 0..<swags {
      for j in 0..<each {
        let t = (CGFloat(j) + 0.5) / CGFloat(each)
        let x = CGFloat(i) * span + span * t
        guard x > 5, x < w - 5 else { continue }
        let by = y + 36 * t * (1 - t) + 3
        guard lit else {
          c.circle(x, by, 1.9, Ink.smoke, opacity: 0.45)
          continue
        }
        c.circle(x, by, 7, Ink.bulb, opacity: 0.14)
        c.circle(x, by, 3.6, Ink.bulb, opacity: 0.32)
        c.circle(x, by, 1.9, Ink.bulb)
      }
    }
  }

  // The plank books and candles stand on, and the dark below it.
  static func shelf(_ c: GraphicsContext, _ w: CGFloat, y: CGFloat, height: CGFloat = 10) {
    c.rect(0, y, w, height, Ink.shelf)
    c.rect(0, y, w, 1.2, .white, opacity: 0.14)
    c.rect(0, y + height, w, 60, Ink.deep)
  }

  // The reading candle: lit on a day with reading, a wisp of smoke before.
  static func candle(_ c: GraphicsContext, cx: CGFloat, base: CGFloat, scale s: CGFloat, lit: Bool) {
    if lit {
      var pool = c
      pool.opacity = 0.13
      pool.fill(Path(ellipseIn: CGRect(x: cx - 46 * s, y: base - 9 * s, width: 92 * s, height: 18 * s)), with: .color(Ink.bulb))
      c.circle(cx, base - 50 * s, 40 * s, Ink.bulb, opacity: 0.07)
    }
    var g = c
    g.translateBy(x: cx - 15 * s, y: base - 62 * s)
    g.scaleBy(x: s, y: s)
    if lit {
      g.circle(15, 12, 13, Ink.bulb, opacity: 0.2)
      g.circle(15, 12, 7, Ink.bulb, opacity: 0.32)
      g.fill(flame(top: 2, bottom: 17, width: 4.5), with: .color(Ink.flame))
      g.fill(flame(top: 8.5, bottom: 16, width: 1.8), with: .color(Ink.flameCore))
    } else {
      var smoke = Path()
      smoke.move(to: CGPoint(x: 15, y: 20))
      smoke.addCurve(to: CGPoint(x: 15, y: 9), control1: CGPoint(x: 12, y: 16), control2: CGPoint(x: 18, y: 13))
      smoke.addCurve(to: CGPoint(x: 15, y: 0), control1: CGPoint(x: 12, y: 5), control2: CGPoint(x: 17, y: 3))
      var wisp = g
      wisp.opacity = 0.7
      wisp.stroke(smoke, with: .color(Ink.smoke), style: StrokeStyle(lineWidth: 1.4, lineCap: .round))
    }
    var wick = Path()
    wick.move(to: CGPoint(x: 15, y: 21))
    wick.addLine(to: CGPoint(x: 15, y: 25))
    g.stroke(wick, with: .color(lit ? Ink.wick : Color(hex: "#1A1410")), lineWidth: 1.4)
    g.rect(7, 25, 16, 31, Ink.wax, radius: 2)
    var drip = Path()
    drip.move(to: CGPoint(x: 18, y: 25))
    drip.addCurve(to: CGPoint(x: 20, y: 34), control1: CGPoint(x: 18, y: 30), control2: CGPoint(x: 20, y: 31))
    g.stroke(drip, with: .color(Ink.waxDrip), lineWidth: 2)
    var drip2 = Path()
    drip2.move(to: CGPoint(x: 10, y: 25))
    drip2.addCurve(to: CGPoint(x: 9, y: 31), control1: CGPoint(x: 10, y: 28), control2: CGPoint(x: 9, y: 29))
    g.stroke(drip2, with: .color(Ink.waxDrip), lineWidth: 1.6)
    g.rect(4, 55, 22, 7, Ink.brass, radius: 3)
  }

  // One of the week's small candles.
  static func miniCandle(_ c: GraphicsContext, cx: CGFloat, base: CGFloat, state: WeekDay.State) {
    var g = c
    g.translateBy(x: cx - 12, y: base - 42)
    switch state {
    case .lit:
      g.circle(12, 9, 11, Ink.bulb, opacity: 0.18)
      g.circle(12, 9, 6, Ink.bulb, opacity: 0.3)
      g.fill(flame(top: 2, bottom: 12, width: 3, center: 12), with: .color(Ink.flame))
      g.fill(flame(top: 6.5, bottom: 11, width: 1.2, center: 12), with: .color(Ink.flameCore))
    case .out:
      var smoke = Path()
      smoke.move(to: CGPoint(x: 12, y: 11))
      smoke.addCurve(to: CGPoint(x: 12, y: 3), control1: CGPoint(x: 10, y: 8), control2: CGPoint(x: 14, y: 6))
      var wisp = g
      wisp.opacity = 0.5
      wisp.stroke(smoke, with: .color(Ink.smoke), style: StrokeStyle(lineWidth: 1, lineCap: .round))
    case .future:
      break
    }
    let future = state == .future
    var wick = Path()
    wick.move(to: CGPoint(x: 12, y: 12))
    wick.addLine(to: CGPoint(x: 12, y: 15))
    g.stroke(wick, with: .color(future ? Ink.cream.opacity(0.3) : Ink.wick), lineWidth: 1.2)
    if future {
      g.stroke(Path(roundedRect: CGRect(x: 6, y: 15, width: 12, height: 22), cornerRadius: 1.5),
               with: .color(Ink.cream.opacity(0.35)), style: StrokeStyle(lineWidth: 1, dash: [2, 2]))
      g.stroke(Path(roundedRect: CGRect(x: 3, y: 37, width: 18, height: 5), cornerRadius: 2),
               with: .color(Ink.cream.opacity(0.35)), lineWidth: 1)
    } else {
      g.rect(6, 15, 12, 22, Ink.wax, radius: 1.5, opacity: state == .out ? 0.7 : 1)
      g.rect(3, 37, 18, 5, Ink.brass, radius: 2)
    }
  }

  static func flame(top: CGFloat, bottom: CGFloat, width: CGFloat, center: CGFloat = 15) -> Path {
    var path = Path()
    let height = bottom - top
    path.move(to: CGPoint(x: center, y: top))
    path.addCurve(to: CGPoint(x: center, y: bottom),
                  control1: CGPoint(x: center + width, y: top + height * 0.37),
                  control2: CGPoint(x: center + width, y: top + height * 0.8))
    path.addCurve(to: CGPoint(x: center, y: top),
                  control1: CGPoint(x: center - width, y: top + height * 0.8),
                  control2: CGPoint(x: center - width, y: top + height * 0.37))
    return path
  }

  // A book standing on the shelf, leaning a little: its own cover, or one
  // drawn from its colours, with a ribbon marking the page.
  static func book(_ c: GraphicsContext, x: CGFloat, base: CGFloat, width w: CGFloat, tilt: Double,
                   book: Snapshot.Book, cover: UIImage?) {
    let h = w * 1.5
    let y = base - h
    var g = c
    g.translateBy(x: x, y: base)
    g.rotate(by: .degrees(tilt))
    g.translateBy(x: -x, y: -base)
    let ink = Color(hex: book.ink)
    g.rect(x + 2, y + 2, w, h, .black, radius: 2, opacity: 0.35)
    if let cover {
      var clipped = g
      clipped.clip(to: Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: 2))
      clipped.draw(Image(uiImage: cover), in: CGRect(x: x, y: y, width: w, height: h))
    } else {
      g.rect(x, y, w, h, Color(hex: book.spine), radius: 2)
      g.rect(x + w * 0.16, y + h * 0.09, w * 0.72, 1, ink)
      g.rect(x + w * 0.16, y + h * 0.12, w * 0.72, 0.6, ink)
      g.rect(x + w * 0.16, y + h * 0.88, w * 0.72, 0.6, ink)
      g.rect(x + w * 0.16, y + h * 0.91, w * 0.72, 1, ink)
      var diamond = Path()
      let dx = x + w * 0.52, dy = y + h * 0.38, d = w * 0.1
      diamond.move(to: CGPoint(x: dx, y: dy))
      diamond.addLine(to: CGPoint(x: dx + d, y: dy + d))
      diamond.addLine(to: CGPoint(x: dx, y: dy + d * 2))
      diamond.addLine(to: CGPoint(x: dx - d, y: dy + d))
      diamond.closeSubpath()
      g.stroke(diamond, with: .color(ink), lineWidth: 1)
    }
    // The fold of the binding.
    g.rect(x, y, w * 0.08, h, .black, opacity: 0.25)
    // The ribbon, out of the top of the pages.
    var ribbon = Path()
    let rx = x + w * 0.72
    ribbon.move(to: CGPoint(x: rx, y: y + 1))
    ribbon.addLine(to: CGPoint(x: rx, y: y - h * 0.13))
    ribbon.addLine(to: CGPoint(x: rx + 5, y: y - h * 0.13))
    ribbon.addLine(to: CGPoint(x: rx + 5, y: y + 1))
    g.fill(ribbon, with: .color(cover == nil ? ink : Ink.bulb))
  }

  // How far into the book, as a bar.
  static func progress(_ c: GraphicsContext, x: CGFloat, y: CGFloat, width: CGFloat, fraction: Double) {
    c.rect(x, y, width, 5, Ink.cream, radius: 2.5, opacity: 0.18)
    let filled = width * CGFloat(max(0, min(1, fraction)))
    if filled > 0 { c.rect(x, y, max(5, filled), 5, Ink.bulb, radius: 2.5) }
  }

  // The month's diamond painting in its frame, hung from a nail. Returns
  // the bottom of the frame.
  @discardableResult
  static func painting(_ c: GraphicsContext, canvas: Snapshot.Canvas, centerX: CGFloat, top: CGFloat,
                       maxWidth: CGFloat, maxHeight: CGFloat, nail: CGFloat) -> CGFloat {
    let big = maxWidth > 110
    let frame: CGFloat = big ? 8 : 5
    let mat: CGFloat = big ? 5 : 3
    let border = (frame + mat) * 2
    let columns = CGFloat(canvas.columns), rows = CGFloat(canvas.rows)
    let square = min((maxWidth - border) / columns, (maxHeight - border) / rows)
    let cw = square * columns, ch = square * rows
    let w = cw + border, h = ch + border
    let x = centerX - w / 2

    // The string over the nail.
    var string = Path()
    string.move(to: CGPoint(x: centerX - w * 0.32, y: top + 4))
    string.addLine(to: CGPoint(x: centerX, y: nail))
    string.addLine(to: CGPoint(x: centerX + w * 0.32, y: top + 4))
    c.stroke(string, with: .color(Color(hex: "#5A4A36")), lineWidth: 0.9)
    c.circle(centerX, nail, 2.2, Color(hex: "#B8893B"))

    c.rect(x + 2, top + 3, w, h, .black, opacity: 0.2)
    c.rect(x, top, w, h, Color(hex: "#8A6A3E"))
    c.stroke(Path(CGRect(x: x + 1, y: top + 1, width: w - 2, height: h - 2)),
             with: .color(Color(hex: "#C9A160").opacity(0.6)), lineWidth: 1)
    c.rect(x + frame, top + frame, w - frame * 2, h - frame * 2, Color(hex: "#FBF9F1"))
    let ox = x + frame + mat, oy = top + frame + mat
    c.rect(ox, oy, cw, ch, Color(hex: "#F3EEE1"))

    var grid = Path()
    for i in 1..<canvas.columns {
      grid.move(to: CGPoint(x: ox + CGFloat(i) * square, y: oy))
      grid.addLine(to: CGPoint(x: ox + CGFloat(i) * square, y: oy + ch))
    }
    for j in 1..<canvas.rows {
      grid.move(to: CGPoint(x: ox, y: oy + CGFloat(j) * square))
      grid.addLine(to: CGPoint(x: ox + cw, y: oy + CGFloat(j) * square))
    }
    c.stroke(grid, with: .color(Color(hex: "#DAD2C0")), lineWidth: 0.4)

    // Stones, one path per colour, then a glint and a shade on each.
    let digits = Array("0123456789abcdefghijklmnopqrstuvwxyz")
    var stones = Array(repeating: Path(), count: canvas.palette.count)
    var glint = Path(), shade = Path()
    let inset = square * 0.04, stone = square * 0.92
    for (index, char) in canvas.cells.enumerated() where char != "." {
      guard let colour = digits.firstIndex(of: char), colour < stones.count else { continue }
      let sx = ox + CGFloat(index % canvas.columns) * square
      let sy = oy + CGFloat(index / canvas.columns) * square
      stones[colour].addRect(CGRect(x: sx + inset, y: sy + inset, width: stone, height: stone))
      glint.move(to: CGPoint(x: sx + square * 0.14, y: sy + square * 0.14))
      glint.addLine(to: CGPoint(x: sx + square * 0.54, y: sy + square * 0.14))
      glint.addLine(to: CGPoint(x: sx + square * 0.14, y: sy + square * 0.54))
      shade.move(to: CGPoint(x: sx + square * 0.86, y: sy + square * 0.86))
      shade.addLine(to: CGPoint(x: sx + square * 0.46, y: sy + square * 0.86))
      shade.addLine(to: CGPoint(x: sx + square * 0.86, y: sy + square * 0.46))
    }
    for (colour, path) in stones.enumerated() {
      c.fill(path, with: .color(Color(hex: canvas.palette[colour])))
    }
    var light = c
    light.opacity = 0.26
    light.fill(glint, with: .color(.white))
    var dark = c
    dark.opacity = 0.13
    dark.fill(shade, with: .color(.black))
    return top + h
  }
}
