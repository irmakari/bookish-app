import ActivityKit
import Foundation

// What a reading-room Live Activity shows. The same struct, field for field,
// is in the app (modules/reading-activity/ios/ReadingRoomAttributes.swift):
// ActivityKit matches the two by name and by their encoded fields.
@available(iOS 16.1, *)
struct ReadingRoomAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    // When the reader sat down, and the breaks: the time read is counted
    // from these, so the activity keeps time with the app closed.
    var startedAt: Date
    var pausedAt: Date?
    var pausedSeconds: Int
    // Others reading in the room, as last heard.
    var company: Int
  }

  var clubId: String
  var clubName: String
  var bookTitle: String
  var bookAuthor: String
  // The book's own colours, as on the reader's shelf: the spine the time
  // is written on, and the ink of its lettering. Empty for no book.
  var spine: String
  var ink: String
}
