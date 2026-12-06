import SwiftUI
import WidgetKit

@main
struct BookishWidgets: WidgetBundle {
  var body: some Widget {
    BookWidget()
    CandleWidget()
    PaintingWidget()
    NookWidget()
    ReadingRoomActivity()
  }
}

private func link(_ path: String) -> URL? { URL(string: "\(appScheme)://\(path)") }

private func bookLink(_ book: Snapshot.Book?) -> URL? {
  guard let book, !book.id.isEmpty,
        let id = book.id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)
  else { return link("") }
  return link("book/\(id)")
}

private func pages(_ book: Snapshot.Book) -> String { "s. \(book.page) / \(book.pages)" }
private func fraction(_ book: Snapshot.Book) -> Double { book.pages > 0 ? Double(book.page) / Double(book.pages) : 0 }

// Before the app has written anything, or after signing out.
private func signedOut(_ c: GraphicsContext, width: CGFloat, height: CGFloat) {
  Scene.back(c, width, height)
  Scene.lights(c, width)
  Scene.shelf(c, width, y: height - 25)
  c.text("Bookish'i aç", .hand, size: 22, Ink.cream, x: width / 2, baseline: height / 2 + 4, anchor: .center)
}

// MARK: - The book being read

struct BookWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BookishBook", provider: BookishProvider()) { entry in
      BookView(entry: entry)
        .containerBackground(Ink.back, for: .widget)
        .widgetURL(bookLink(entry.snapshot?.book))
    }
    .configurationDisplayName("Okuduğun kitap")
    .description("Elindeki kitap ve kaçıncı sayfada olduğun.")
    .supportedFamilies([.systemSmall])
    .contentMarginsDisabled()
  }
}

struct BookView: View {
  let entry: BookishEntry

  var body: some View {
    Board(width: 155, height: 155) {
      Canvas { c, _ in
        guard let snapshot = entry.snapshot else { return signedOut(c, width: 155, height: 155) }
        Scene.back(c, 155, 155)
        Scene.lights(c, 155)
        Scene.shelf(c, 155, y: 130)
        guard let book = snapshot.book else {
          c.text("rafından bir", .hand, size: 20, Ink.cream, x: 77.5, baseline: 72, anchor: .center)
          c.text("kitap seç", .hand, size: 20, Ink.cream, x: 77.5, baseline: 94, anchor: .center)
          return
        }
        Scene.book(c, x: 18, base: 130, width: 44, tilt: -3, book: book, cover: entry.cover)
        c.text(book.title, .title, size: 16, Ink.cream, x: 16, baseline: 44, maxWidth: 123)
        c.text(book.author, .body, size: 11, Ink.cream, x: 139, baseline: 62, anchor: .trailing, maxWidth: 70, opacity: 0.65)
        Scene.progress(c, x: 74, y: 96, width: 66, fraction: fraction(book))
        c.text(pages(book), .body, size: 11, Ink.cream, x: 74, baseline: 116, maxWidth: 70, opacity: 0.75)
      }
    }
  }
}

// MARK: - The reading candle

struct CandleWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BookishCandle", provider: BookishProvider()) { entry in
      CandleView(entry: entry)
        .containerBackground(Ink.back, for: .widget)
        .widgetURL(link("calendar"))
    }
    .configurationDisplayName("Okuma mumu")
    .description("Kaç gündür üst üste okuduğun. Okuduğun gün mum yanar.")
    .supportedFamilies([.systemSmall])
    .contentMarginsDisabled()
  }
}

struct CandleView: View {
  let entry: BookishEntry

  var body: some View {
    Board(width: 155, height: 155) {
      Canvas { c, _ in
        guard let snapshot = entry.snapshot else { return signedOut(c, width: 155, height: 155) }
        let day = snapshot.reading(on: entry.date)
        Scene.back(c, 155, 155)
        Scene.lights(c, 155)
        if day.litToday {
          Scene.candle(c, cx: 120, base: 130, scale: 1.15, lit: true)
          c.text("\(day.streak)", .number, size: 46, Ink.cream, x: 16, baseline: 78, maxWidth: 80)
          c.text(day.streak > 1 ? "gündür" : "bugün", .hand, size: 18, Ink.bulb, x: 17, baseline: 99)
          c.text(day.streak > 1 ? "yanıyor" : "yandı", .hand, size: 18, Ink.bulb, x: 17, baseline: 117)
        } else {
          Scene.candle(c, cx: 122, base: 130, scale: 1.15, lit: false)
          c.text("bugün bir", .hand, size: 22, Ink.cream, x: 16, baseline: 60)
          c.text("sayfa?", .hand, size: 22, Ink.cream, x: 16, baseline: 82)
          let (first, second) = day.streak > 0
            ? ("\(day.streak) günlük mumun", "bekliyor")
            : ("bir sayfa okuyunca", "yeniden yanar")
          c.text(first, .body, size: 11, Ink.cream, x: 16, baseline: 104, maxWidth: 88, opacity: 0.65)
          c.text(second, .body, size: 11, Ink.cream, x: 16, baseline: 118, maxWidth: 88, opacity: 0.65)
        }
        Scene.shelf(c, 155, y: 130)
      }
    }
  }
}

// MARK: - The month's painting

struct PaintingWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BookishPainting", provider: BookishProvider()) { entry in
      PaintingView(entry: entry)
        .containerBackground(Ink.wall, for: .widget)
        .widgetURL(link("painting"))
    }
    .configurationDisplayName("Ayın tablosu")
    .description("Okuduğun her gün tabloya bir parça daha eklenir.")
    .supportedFamilies([.systemSmall])
    .contentMarginsDisabled()
  }
}

struct PaintingView: View {
  let entry: BookishEntry

  var body: some View {
    Board(width: 155, height: 155) {
      Canvas { c, _ in
        guard let snapshot = entry.snapshot else { return signedOut(c, width: 155, height: 155) }
        let day = snapshot.reading(on: entry.date)
        Scene.wall(c, 155, 155)
        Scene.painting(c, canvas: day.canvas, centerX: 77.5, top: 10, maxWidth: 90, maxHeight: 113, nail: 4)
        let count = Text("\(day.canvas.painted) / \(day.canvas.days)")
          .font(.custom(Face.bold.rawValue, size: 11)).foregroundColor(Ink.text)
        let month = Text(" · \(day.monthName)")
          .font(.custom(Face.body.rawValue, size: 11)).foregroundColor(Ink.textSecondary)
        c.draw(count + month, at: CGPoint(x: 77.5, y: 146 + 11 * 0.26), anchor: .bottom)
      }
    }
  }
}

// MARK: - The reading nook: book and candles, and on the large one the
// painting above them.

struct NookWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BookishNook", provider: BookishProvider()) { entry in
      NookView(entry: entry)
        .containerBackground(Ink.back, for: .widget)
    }
    .configurationDisplayName("Okuma köşesi")
    .description("Okuduğun kitap ve bu haftanın mumları; büyüğünde ayın tablosu da.")
    .supportedFamilies([.systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

struct NookView: View {
  let entry: BookishEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    if family == .systemLarge {
      large
    } else {
      medium
    }
  }

  private var medium: some View {
    Board(width: 329, height: 155) {
      ZStack(alignment: .topLeading) {
        Canvas { c, _ in
          guard let snapshot = entry.snapshot else { return signedOut(c, width: 329, height: 155) }
          let day = snapshot.reading(on: entry.date)
          Scene.back(c, 329, 155)
          Scene.lights(c, 329)
          Scene.shelf(c, 329, y: 128, height: 14)
          if let book = snapshot.book {
            Scene.book(c, x: 18, base: 128, width: 50, tilt: -2, book: book, cover: entry.cover)
            c.text(book.title, .title, size: 16, Ink.cream, x: 82, baseline: 46, maxWidth: 150)
            c.text(book.author, .body, size: 11, Ink.cream, x: 82, baseline: 62, maxWidth: 80, opacity: 0.65)
            Scene.progress(c, x: 82, y: 98, width: 74, fraction: fraction(book))
            c.text(pages(book), .body, size: 11, Ink.cream, x: 82, baseline: 116, maxWidth: 80, opacity: 0.75)
          } else {
            c.text("rafından bir kitap seç", .hand, size: 18, Ink.cream, x: 18, baseline: 92, maxWidth: 140)
          }
          c.text("\(day.streak)", .number, size: 30, Ink.cream, x: 314, baseline: 50, anchor: .trailing)
          c.text("gün", .hand, size: 16, Ink.bulb, x: 314, baseline: 68, anchor: .trailing)
          for (index, weekDay) in day.week.enumerated() {
            let cx = 178 + CGFloat(index) * 21
            Scene.miniCandle(c, cx: cx, base: 128, state: weekDay.state)
            c.text(weekDay.initial, .hand, size: 12, weekDay.today ? Ink.bulb : Ink.cream, x: cx, baseline: 139.5,
                   anchor: .center, opacity: weekDay.today ? 1 : 0.6)
          }
        }
        // The book opens the book; the candles open the calendar.
        if let url = bookLink(entry.snapshot?.book) {
          Link(destination: url) { Color.clear }.frame(width: 166, height: 155)
        }
        if let url = link("calendar") {
          Link(destination: url) { Color.clear }.frame(width: 163, height: 155).offset(x: 166)
        }
      }
    }
  }

  private var large: some View {
    Board(width: 329, height: 345) {
      ZStack(alignment: .topLeading) {
        Canvas { c, _ in
          guard let snapshot = entry.snapshot else { return signedOut(c, width: 329, height: 345) }
          let day = snapshot.reading(on: entry.date)
          Scene.wall(c, 329, 345)
          let bottom = Scene.painting(c, canvas: day.canvas, centerX: 164.5, top: 24, maxWidth: 136, maxHeight: 169, nail: 10)
          c.text(day.canvas.title, .number, size: 15, Ink.text, x: 164.5, baseline: bottom + 20, anchor: .center, maxWidth: 290)
          c.text("\(day.canvas.artist) · \(day.monthName) · \(day.canvas.painted) / \(day.canvas.days)", .body, size: 11,
                 Ink.textSecondary, x: 164.5, baseline: bottom + 35, anchor: .center, maxWidth: 290)

          let top = bottom + 46
          Scene.back(c, 329, 345 - top, y: top)
          c.rect(0, top, 329, 7, Ink.board)
          c.rect(0, top + 7, 329, 1, .black, opacity: 0.3)
          Scene.lights(c, 329, y: top + 8)
          Scene.shelf(c, 329, y: 330, height: 12)
          Scene.candle(c, cx: 92, base: 330, scale: 0.85, lit: day.litToday)
          let streakLine = day.litToday
            ? (day.streak > 1 ? "\(day.streak) gündür yanıyor" : "bugün yandı")
            : "bugün bir sayfa?"
          if let book = snapshot.book {
            Scene.book(c, x: 22, base: 330, width: 40, tilt: -3, book: book, cover: entry.cover)
            c.text(book.title, .title, size: 15, Ink.cream, x: 124, baseline: top + 44, maxWidth: 190)
            Scene.progress(c, x: 124, y: top + 52, width: 150, fraction: fraction(book))
            c.text(pages(book), .body, size: 11, Ink.cream, x: 124, baseline: top + 68, opacity: 0.75)
            c.text(streakLine, .hand, size: 16, Ink.bulb, x: 124, baseline: top + 86, maxWidth: 190)
          } else {
            c.text(streakLine, .hand, size: 18, Ink.bulb, x: 124, baseline: top + 60, maxWidth: 190)
          }
        }
        // The painting opens the painting; the shelf opens the book.
        if let url = link("painting") {
          Link(destination: url) { Color.clear }.frame(width: 329, height: 230)
        }
        if let url = bookLink(entry.snapshot?.book) {
          Link(destination: url) { Color.clear }.frame(width: 329, height: 115).offset(y: 230)
        }
      }
    }
  }
}
