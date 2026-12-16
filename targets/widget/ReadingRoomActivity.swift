import ActivityKit
import SwiftUI
import WidgetKit

// The reading room on the lock screen and in the Dynamic Island while the
// reader sits in a club's room. A bit of the bookcase: fairy lights along
// the top, the reader's book lying on a short stack with the time read
// written on its spine, three candles burning for the room, and how many
// are reading in it. On a break the lights and candles go out and the
// spine says the minutes read so far. Tapping it opens the room.
//
// The time is set in New York, the system's serif: the app's own faces
// have no figures of one width, so a ticking clock in them shifts with
// every second.

@available(iOS 16.2, *)
private enum Room {
  // The lock screen card's height, and the top of the shelf in it.
  static let height: CGFloat = 156
  static let shelf: CGFloat = 134
  // From the left, the stack; on the right, the candles and the count.
  static let stackX: CGFloat = 16
  static let right: CGFloat = 118

  static let spine = Color(hex: "#8C3B2E")
  static let lettering = Ink.cream
  static let time = Ink.bulb
  static let band = Color(hex: "#E8C98C")
  static let muted = Color(hex: "#C9C2B4")
  static let resting = Color(hex: "#C8BCA8")
  static let grey = Color(hex: "#9A9CA2")
  static let lamp = Color(hex: "#D9C39A")
}

@available(iOS 16.2, *)
private func roomLink(_ clubId: String) -> URL? {
  URL(string: "\(appScheme)://club/\(clubId)/room")
}

@available(iOS 16.2, *)
private extension ReadingRoomAttributes {
  // The book's own colours, or the red book of the design without one.
  var spineColor: Color { spine.isEmpty ? Room.spine : Color(hex: spine) }
  var inkColor: Color { ink.isEmpty ? Room.lettering : Color(hex: ink) }
  var timeColor: Color { ink.isEmpty ? Room.time : Color(hex: ink) }

  // Lettered in capitals, as on a spine, by the app's language's rules:
  // a Turkish i takes its dot.
  var spineTitle: String {
    bookTitle.uppercased(with: Locale(identifier: currentLanguage() == .tr ? "tr_TR" : "en_US"))
  }
}

@available(iOS 16.2, *)
private extension ReadingRoomAttributes.ContentState {
  // The moment the clock would show 0:00 had there been no breaks.
  var clockStart: Date { startedAt.addingTimeInterval(TimeInterval(pausedSeconds)) }

  var paused: Bool { pausedAt != nil }

  var pausedMinutes: Int {
    guard let pausedAt else { return 0 }
    return max(0, Int(pausedAt.timeIntervalSince(clockStart)) / 60)
  }

  // Everyone in the room, the reader too.
  var readers: Int { company + 1 }
}

// The time read, ticking on its own; on a break, the minutes read so far.
// A fixed width, so the time stays put as its figures change.
@available(iOS 16.2, *)
private struct SpineClock: View {
  let state: ReadingRoomAttributes.ContentState
  let color: Color
  let size: CGFloat
  var width: CGFloat? = nil

  var body: some View {
    Group {
      if state.paused {
        Text(words().breakMinutes(state.pausedMinutes))
          .font(.system(size: size * 0.83, weight: .semibold, design: .serif))
          .foregroundStyle(color.opacity(0.85))
      } else {
        Text(timerInterval: state.clockStart...Date.distantFuture, countsDown: false)
          .font(.system(size: size, weight: .semibold, design: .serif).monospacedDigit())
          .foregroundStyle(color)
      }
    }
    .multilineTextAlignment(.trailing)
    .lineLimit(1)
    .frame(width: width ?? size * 3.7, alignment: .trailing)
  }
}

// The reader's book, lying, with its title and author lettered on the
// spine between two gilt bands, and the time at its end.
@available(iOS 16.2, *)
private struct Spine: View {
  let attributes: ReadingRoomAttributes
  let state: ReadingRoomAttributes.ContentState
  let height: CGFloat
  let timeSize: CGFloat
  var author = true

  var body: some View {
    HStack(spacing: 10) {
      VStack(alignment: .leading, spacing: 1) {
        if !attributes.bookTitle.isEmpty {
          Text(attributes.spineTitle)
            .font(.custom(Face.bold.rawValue, size: 10))
            .tracking(0.8)
            .foregroundStyle(attributes.inkColor.opacity(0.75))
            .lineLimit(1)
        }
        if author, !attributes.bookAuthor.isEmpty {
          Text(attributes.bookAuthor)
            .font(.custom(Face.body.rawValue, size: 10))
            .foregroundStyle(attributes.inkColor.opacity(0.5))
            .lineLimit(1)
        }
      }
      Spacer(minLength: 6)
      SpineClock(state: state, color: attributes.timeColor, size: timeSize)
    }
    .padding(.leading, 18)
    .padding(.trailing, 14)
    .frame(height: height)
    .background(RoundedRectangle(cornerRadius: 3).fill(attributes.spineColor))
    .overlay(alignment: .leading) { band.padding(.leading, 8) }
    .overlay(alignment: .trailing) { band.padding(.trailing, 8) }
  }

  private var band: some View {
    Rectangle()
      .fill(Room.band.opacity(0.6))
      .frame(width: 1.5)
      .padding(.vertical, 5)
  }
}

// A candle like the reading candle, burning or just put out.
@available(iOS 16.2, *)
private func candle(_ c: GraphicsContext, x: CGFloat, base: CGFloat, height h: CGFloat, scale s: CGFloat = 1, lit: Bool) {
  let w = 17 * s
  let top = base - h
  let cx = x + w / 2
  if lit {
    c.circle(cx, top - 9 * s, 13 * s, Ink.bulb, opacity: 0.13)
    c.fill(Scene.flame(top: top - 17 * s, bottom: top - 5 * s, width: 4.5 * s, center: cx), with: .color(Ink.flame))
    c.fill(Scene.flame(top: top - 12.5 * s, bottom: top - 6 * s, width: 1.8 * s, center: cx), with: .color(Ink.flameCore))
  } else {
    var smoke = Path()
    smoke.move(to: CGPoint(x: cx, y: top - 4 * s))
    smoke.addCurve(to: CGPoint(x: cx, y: top - 13 * s),
                   control1: CGPoint(x: cx - 3 * s, y: top - 7 * s), control2: CGPoint(x: cx + 3 * s, y: top - 10 * s))
    smoke.addCurve(to: CGPoint(x: cx + 1 * s, y: top - 22 * s),
                   control1: CGPoint(x: cx - 3 * s, y: top - 16 * s), control2: CGPoint(x: cx + 2 * s, y: top - 19 * s))
    var wisp = c
    wisp.opacity = 0.5
    wisp.stroke(smoke, with: .color(Ink.smoke), style: StrokeStyle(lineWidth: 1, lineCap: .round))
  }
  c.rect(cx - 0.6 * s, top - 4 * s, 1.2 * s, 4 * s, Ink.wick)
  c.rect(x, top, w, h, lit ? Ink.wax : Color(hex: "#CFC6B6"), radius: 2.5 * s)
  c.rect(x + 3 * s, top, 3.2 * s, 8 * s, lit ? Ink.waxDrip : Color(hex: "#BDB4A4"), radius: 1.6 * s)
}

// The candle on its own, for the Dynamic Island.
@available(iOS 16.2, *)
private struct CandleMark: View {
  let lit: Bool
  let height: CGFloat
  let scale: CGFloat

  var body: some View {
    Canvas { c, size in
      candle(c, x: (size.width - 17 * scale) / 2, base: size.height, height: height, scale: scale, lit: lit)
    }
  }
}

// The lock screen: the bookcase, the book stack, the candles, the count.
@available(iOS 16.2, *)
private struct ShelfScene: View {
  let attributes: ReadingRoomAttributes
  let state: ReadingRoomAttributes.ContentState

  var body: some View {
    GeometryReader { proxy in
      let w = proxy.size.width
      let spineWidth = w - Room.stackX - Room.right
      let paused = state.paused
      ZStack(alignment: .topLeading) {
        Canvas { c, size in draw(c, size.width, paused: paused) }

        header(paused: paused)
          .padding(.leading, 20)
          .padding(.trailing, 20)
          .padding(.top, 25)

        Spine(attributes: attributes, state: state, height: 42, timeSize: 23)
          .frame(width: spineWidth)
          .opacity(paused ? 0.75 : 1)
          .offset(x: Room.stackX, y: Room.shelf - 71)

        VStack(spacing: 0) {
          Text("\(state.readers)")
            .font(.custom(Face.number.rawValue, size: state.readers > 9 ? 15 : 16))
            .foregroundStyle(paused ? Room.resting : Ink.cream)
          Text(words().readers(state.readers))
            .font(.custom(Face.body.rawValue, size: 10))
            .foregroundStyle(Room.muted)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .frame(width: 40)
        .position(x: w - 22, y: Room.shelf - 20)
      }
    }
    .frame(height: Room.height)
  }

  private func header(paused: Bool) -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 8) {
      Text(attributes.clubName)
        .font(.custom(Face.number.rawValue, size: 16))
        .foregroundStyle(paused ? Room.resting : Ink.cream)
        .lineLimit(1)
      HStack(spacing: 4) {
        if !paused {
          Circle().fill(Ink.flame).frame(width: 5, height: 5)
        }
        Text(paused ? words().onBreak : words().readingNow)
          .font(.custom(Face.body.rawValue, size: 11))
          .foregroundStyle(paused ? Room.grey : Room.lamp)
          .lineLimit(1)
          .fixedSize()
      }
    }
  }

  private func draw(_ c: GraphicsContext, _ w: CGFloat, paused: Bool) {
    let h = Room.height
    let base = Room.shelf
    let x = Room.stackX
    let spineWidth = w - x - Room.right
    Scene.back(c, w, h)
    if paused { c.rect(0, 0, w, h, .black, opacity: 0.22) }
    Scene.lights(c, w, y: 0, lit: !paused)

    // The two books under the reader's.
    var stack = c
    stack.opacity = paused ? 0.75 : 1
    stack.rect(x + 10, base - 16, spineWidth - 30, 16, Color(hex: "#2F5D50"), radius: 2)
    stack.rect(x + 10, base - 16, 4, 16, Color(hex: "#26493F"))
    stack.rect(x + 2, base - 29, spineWidth - 14, 13, Color(hex: "#C9A160"), radius: 2)
    stack.rect(x + 2, base - 29, 4, 13, Color(hex: "#A9844A"))

    // Three candles for the room, however many are in it.
    var plate = c
    plate.opacity = 0.7
    plate.fill(Path(ellipseIn: CGRect(x: w - 112, y: base - 3.6, width: 64, height: 5.2)), with: .color(Ink.brass))
    candle(c, x: w - 108, base: base, height: 44, lit: !paused)
    candle(c, x: w - 88, base: base, height: 28, lit: !paused)
    candle(c, x: w - 68, base: base, height: 36, lit: !paused)

    // The shelf: its board, and the dark wood below.
    c.rect(0, base, w, 8, Ink.board)
    c.rect(0, base, w, 1.5, .white, opacity: 0.12)
    c.rect(0, base + 8, w, h - base - 8, Ink.shelf)
    if paused { c.rect(0, base, w, h - base, .black, opacity: 0.18) }
  }
}

// The Dynamic Island, opened: the candle on the left; the club and the
// count over the book, its spine carrying the time.
@available(iOS 16.2, *)
private struct IslandShelf: View {
  let attributes: ReadingRoomAttributes
  let state: ReadingRoomAttributes.ContentState

  var body: some View {
    HStack(alignment: .bottom, spacing: 12) {
      CandleMark(lit: !state.paused, height: 30, scale: 0.85)
        .frame(width: 22, height: 50)
      VStack(alignment: .leading, spacing: 8) {
        HStack(alignment: .firstTextBaseline) {
          Text(attributes.clubName)
            .font(.custom(Face.number.rawValue, size: 14))
            .foregroundStyle(state.paused ? Room.resting : Ink.cream)
            .lineLimit(1)
          Spacer(minLength: 8)
          Text("\(state.readers) \(words().readers(state.readers))")
            .font(.custom(Face.body.rawValue, size: 11))
            .foregroundStyle(Room.muted)
            .lineLimit(1)
            .fixedSize()
        }
        VStack(spacing: 0) {
          Spine(attributes: attributes, state: state, height: 34, timeSize: 20, author: false)
          Rectangle()
            .fill(Color(hex: "#C9A160"))
            .frame(height: 10)
            .padding(.horizontal, 6)
        }
        .opacity(state.paused ? 0.75 : 1)
      }
    }
    .padding(.horizontal, 6)
    .padding(.bottom, 4)
  }
}

@available(iOS 16.2, *)
struct ReadingRoomActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: ReadingRoomAttributes.self) { context in
      ShelfScene(attributes: context.attributes, state: context.state)
        .activityBackgroundTint(Ink.back)
        .activitySystemActionForegroundColor(Ink.cream)
        .widgetURL(roomLink(context.attributes.clubId))
    } dynamicIsland: { context in
      let state = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.bottom) {
          IslandShelf(attributes: context.attributes, state: state)
        }
      } compactLeading: {
        CandleMark(lit: !state.paused, height: 12, scale: 0.5)
          .frame(width: 14, height: 22)
      } compactTrailing: {
        SpineClock(state: state, color: state.paused ? Room.grey : Room.time, size: 14, width: 56)
      } minimal: {
        CandleMark(lit: !state.paused, height: 12, scale: 0.5)
          .frame(width: 14, height: 22)
      }
      .widgetURL(roomLink(context.attributes.clubId))
      .keylineTint(Ink.bulb)
    }
  }
}
