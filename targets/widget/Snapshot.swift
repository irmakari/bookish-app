import SwiftUI
import UIKit
import WidgetKit

// What the app leaves for the widgets in the App Group (see
// src/features/widget/widgetSync.ts). The widgets work out the day
// themselves, so the streak, this week and the month stay right even when
// the app has not been opened for a while.

// The widget is "<app id>.widget", so the app it belongs to, and with it
// the App Group, follow from its own id: Bookish and Bookish Dev each read
// their own snapshot.
let appBundleId: String = {
  let own = Bundle.main.bundleIdentifier ?? "com.irmakari.bookish.widget"
  return own.components(separatedBy: ".").dropLast().joined(separator: ".")
}()
let appGroup = "group.\(appBundleId)"
// The link scheme of the app it belongs to (app.config.js).
let appScheme = appBundleId.hasSuffix(".dev") ? "bookish-dev" : "bookish"

struct Snapshot: Codable {
  struct Book: Codable {
    let id: String
    let title: String
    let author: String
    let page: Int
    let pages: Int
    let cover: String?
    let spine: String
    let ink: String
  }

  struct Canvas: Codable {
    let month: String
    let title: String
    let artist: String
    let days: Int
    let painted: Int
    let columns: Int
    let rows: Int
    let palette: [String]
    let cells: String
  }

  let book: Book?
  let readDates: [String]
  let painting: Canvas
  let nextPainting: Canvas?

  static func load() -> Snapshot? {
    guard
      let json = UserDefaults(suiteName: appGroup)?.string(forKey: "snapshot"),
      let data = json.data(using: .utf8)
    else { return nil }
    return try? JSONDecoder().decode(Snapshot.self, from: data)
  }
}

// One day of this week, Monday first.
struct WeekDay {
  enum State { case lit, out, future }
  let initial: String
  let state: State
  let today: Bool
}

struct ReadingDay {
  let streak: Int
  let litToday: Bool
  let week: [WeekDay]
  // The month's canvas as it stands today.
  let canvas: Snapshot.Canvas
  let monthName: String
}

private let monthNames = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
]
private let initials = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"]

private func iso(_ date: Date, _ calendar: Calendar) -> String {
  let parts = calendar.dateComponents([.year, .month, .day], from: date)
  return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
}

extension Snapshot {
  func reading(on date: Date) -> ReadingDay {
    let calendar = Calendar.current
    let read = Set(readDates)
    let today = iso(date, calendar)

    // Days in a row with reading, ending today or, before today's reading,
    // yesterday. The same rule as the app's streakEndingOn
    // (src/data/readingLog.ts), which also decides what a reading day is:
    // readDates are exactly the app's reading days. Change one, change both.
    var day = read.contains(today) ? date : calendar.date(byAdding: .day, value: -1, to: date)!
    var streak = 0
    while read.contains(iso(day, calendar)) {
      streak += 1
      day = calendar.date(byAdding: .day, value: -1, to: day)!
    }

    let weekday = (calendar.component(.weekday, from: date) + 5) % 7
    let monday = calendar.date(byAdding: .day, value: -weekday, to: calendar.startOfDay(for: date))!
    let week = (0..<7).map { index -> WeekDay in
      let day = iso(calendar.date(byAdding: .day, value: index, to: monday)!, calendar)
      let state: WeekDay.State = index > weekday ? .future : read.contains(day) ? .lit : .out
      return WeekDay(initial: initials[index], state: state, today: index == weekday)
    }

    // On the first days of a month the app has not been opened in, the
    // new month's bare canvas.
    let month = String(today.prefix(7))
    let canvas = [painting, nextPainting].compactMap { $0 }.first { $0.month == month } ?? painting
    let monthIndex = (Int(canvas.month.suffix(2)) ?? 1) - 1

    return ReadingDay(
      streak: streak,
      litToday: read.contains(today),
      week: week,
      canvas: canvas,
      monthName: monthNames[max(0, min(11, monthIndex))]
    )
  }

  // What the gallery shows before the app has written anything.
  static let sample: Snapshot = {
    let calendar = Calendar.current
    let now = Date()
    let dates = (0..<12).map { iso(calendar.date(byAdding: .day, value: -$0, to: now)!, calendar) }
    return Snapshot(
      book: Book(
        id: "", title: "Tutunamayanlar", author: "Oğuz Atay", page: 312, pages: 724,
        cover: nil, spine: "#7A2E2A", ink: "#E9C46A"),
      readDates: dates.sorted(),
      painting: Canvas(
        month: String(iso(now, calendar).prefix(7)), title: "Yıldızlı Gece", artist: "Vincent van Gogh",
        days: 31, painted: 18, columns: 20, rows: 26,
        palette: ["#1F3F8F", "#3F6FBF", "#2F4F5F", "#1F2A44", "#16211F", "#9DC3E6", "#F4D35E", "#E8973D"],
        cells: sampleCells),
      nextPainting: nil)
  }()
}

// Starry Night, 18 days into the month, as the app would cut it.
private let sampleCells: String = [
    "00000000111000000000", "0000.00000011000...0", "000...000000000.....", "0000.0011100000.....",
    "000000000001100.....", "00.0000000000000...0", "00.0000.....00000000", "0..00..1111..0000000",
    "0..0..11..11..000.00", "0..0.11.....1.00...0", "...0..11....1..00.00", "...00..1111......000",
    "...000.....0011...00", "....000000011000...0", "....01110000000000..", "........111000111000",
    "..........3111....11", "....222...3...222222", "....2222233322222222", "....223333.332233322",
    "....33.33333333.3332", ".....3333.333.3.....", "....................", "....................",
    "......2222....222222", ".......2222222222222",
  ].joined()

// MARK: - Timeline

struct BookishEntry: TimelineEntry {
  let date: Date
  let snapshot: Snapshot?
  let cover: UIImage?
}

struct BookishProvider: TimelineProvider {
  func placeholder(in context: Context) -> BookishEntry {
    BookishEntry(date: Date(), snapshot: .sample, cover: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (BookishEntry) -> Void) {
    if context.isPreview {
      completion(placeholder(in: context))
      return
    }
    let snapshot = Snapshot.load()
    loadCover(snapshot?.book?.cover) { cover in
      completion(BookishEntry(date: Date(), snapshot: snapshot, cover: cover))
    }
  }

  // Today as it is, then again at midnight, when the candle and the week
  // move on a day.
  func getTimeline(in context: Context, completion: @escaping (Timeline<BookishEntry>) -> Void) {
    let snapshot = Snapshot.load()
    loadCover(snapshot?.book?.cover) { cover in
      let now = Date()
      let midnight = Calendar.current.date(byAdding: .day, value: 1, to: Calendar.current.startOfDay(for: now))!
      let entries = [now, midnight].map { BookishEntry(date: $0, snapshot: snapshot, cover: cover) }
      completion(Timeline(entries: entries, policy: .atEnd))
    }
  }
}

// The book's cover from the web, made small enough for a widget.
private func loadCover(_ address: String?, completion: @escaping (UIImage?) -> Void) {
  guard let address, let url = URL(string: address) else {
    completion(nil)
    return
  }
  var request = URLRequest(url: url)
  request.timeoutInterval = 8
  URLSession.shared.dataTask(with: request) { data, _, _ in
    let image = data.flatMap(UIImage.init(data:))
    completion(image?.preparingThumbnail(of: CGSize(width: 180, height: 270)) ?? image)
  }.resume()
}
