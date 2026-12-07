import Foundation

// The widgets' and the Live Activity's words, in the language the app
// speaks. The app leaves its language in the App Group (widgetSync.ts), so
// a reader who picked English in Bookish sees English here too, whatever
// the phone's language. Before the app has said, the phone decides, with
// the app's own rule (src/i18n/language.ts): the first of the reader's
// languages that is Turkish or English, else Turkish.
//
// Read each time something is drawn, not once: the reader may change the
// language while the widget extension is still running.

enum Language { case tr, en }

func currentLanguage() -> Language {
  if let saved = UserDefaults(suiteName: appGroup)?.string(forKey: "language") {
    return saved == "en" ? .en : .tr
  }
  for tag in Locale.preferredLanguages {
    let code = tag.lowercased().split(whereSeparator: { $0 == "-" || $0 == "_" }).first.map(String.init)
    if code == "tr" { return .tr }
    if code == "en" { return .en }
  }
  return .tr
}

struct Words {
  let months: [String]
  let weekdayInitials: [String]

  let openBookish: String
  let pageOf: (Int, Int) -> String
  // "pick a book from your shelf", in two lines for the small widget.
  let pickBook: (String, String)
  let pickBookOneLine: String

  // The small candle: the two lines beside the number, lit or waiting.
  let litLines: (Int) -> (String, String)
  let unlitLines: (String, String)
  let unlitNote: (Int) -> (String, String)
  // The medium nook's word under the number.
  let days: (Int) -> String
  // The large nook's one line.
  let streakLine: (Bool, Int) -> String

  let sampleTitle: String

  let bookName: String
  let bookDescription: String
  let candleName: String
  let candleDescription: String
  let paintingName: String
  let paintingDescription: String
  let nookName: String
  let nookDescription: String

  // The reading room's Live Activity.
  let company: (Int) -> String
  let breakMinutes: (Int) -> String
  let readingNow: String
  let onBreak: String
}

private let turkish = Words(
  months: [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
  ],
  weekdayInitials: ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"],
  openBookish: "Bookish'i aç",
  pageOf: { page, pages in "s. \(page) / \(pages)" },
  pickBook: ("rafından bir", "kitap seç"),
  pickBookOneLine: "rafından bir kitap seç",
  litLines: { streak in streak > 1 ? ("gündür", "yanıyor") : ("bugün", "yandı") },
  unlitLines: ("bugün bir", "sayfa?"),
  unlitNote: { streak in
    streak > 0 ? ("\(streak) günlük mumun", "bekliyor") : ("bir sayfa okuyunca", "yeniden yanar")
  },
  days: { _ in "gün" },
  streakLine: { lit, streak in
    lit ? (streak > 1 ? "\(streak) gündür yanıyor" : "bugün yandı") : "bugün bir sayfa?"
  },
  sampleTitle: "Yıldızlı Gece",
  bookName: "Okuduğun kitap",
  bookDescription: "Elindeki kitap ve kaçıncı sayfada olduğun.",
  candleName: "Okuma mumu",
  candleDescription: "Kaç gündür üst üste okuduğun. Okuduğun gün mum yanar.",
  paintingName: "Ayın tablosu",
  paintingDescription: "Okuduğun her gün tabloya bir parça daha eklenir.",
  nookName: "Okuma köşesi",
  nookDescription: "Okuduğun kitap ve bu haftanın mumları; büyüğünde ayın tablosu da.",
  company: { count in
    switch count {
    case 0: return "Odada tek başınasın"
    default: return "\(count) kişi seninle okuyor"
    }
  },
  breakMinutes: { minutes in "\(minutes) dk" },
  readingNow: "okuyorsun",
  onBreak: "molada"
)

private let english = Words(
  months: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  weekdayInitials: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  openBookish: "Open Bookish",
  pageOf: { page, pages in "p. \(page) / \(pages)" },
  pickBook: ("pick a book", "from your shelf"),
  pickBookOneLine: "pick a book from your shelf",
  litLines: { streak in streak > 1 ? ("days", "burning") : ("lit", "today") },
  unlitLines: ("a page", "today?"),
  unlitNote: { streak in
    streak > 0 ? ("your \(streak)-day candle", "is waiting") : ("read a page", "to light it again")
  },
  days: { streak in streak == 1 ? "day" : "days" },
  streakLine: { lit, streak in
    lit ? (streak > 1 ? "lit for \(streak) days" : "lit today") : "a page today?"
  },
  sampleTitle: "The Starry Night",
  bookName: "Current book",
  bookDescription: "The book in your hands and the page you're on.",
  candleName: "Reading candle",
  candleDescription: "How many days in a row you've read. The candle lights on the days you read.",
  paintingName: "Painting of the month",
  paintingDescription: "Every day you read adds another piece to the painting.",
  nookName: "Reading nook",
  nookDescription: "Your book and this week's candles; the large one adds the month's painting.",
  company: { count in
    switch count {
    case 0: return "You're alone in the room"
    case 1: return "1 person is reading with you"
    default: return "\(count) people are reading with you"
    }
  },
  breakMinutes: { minutes in "\(minutes) min" },
  readingNow: "reading",
  onBreak: "on a break"
)

func words() -> Words {
  currentLanguage() == .en ? english : turkish
}
