import ActivityKit
import SwiftUI
import WidgetKit

// The reading room on the lock screen and in the Dynamic Island while the
// reader sits in a club's room: the time read, ticking on its own, the book
// and how many others are reading. Tapping it opens the room.
//
// Quiet on purpose: the system's own dark glass, one soft brass for the lamp
// and the break, everything else in greys, so it sits on any wallpaper.

@available(iOS 16.2, *)
private enum Calm {
  static let card = Color(hex: "#1D1F23")
  static let well = Color(hex: "#2C2E33")
  static let text = Color(hex: "#F2F2F2")
  static let muted = Color(hex: "#9A9CA2")
  static let dim = Color(hex: "#8D8F95")
  static let lamp = Color(hex: "#D9C39A")
}

@available(iOS 16.2, *)
private func roomLink(_ clubId: String) -> URL? {
  URL(string: "\(appScheme)://club/\(clubId)/room")
}

@available(iOS 16.2, *)
private extension ReadingRoomAttributes {
  var heading: String { bookTitle.isEmpty ? clubName : bookTitle }
  // Under the book, the club; with no book the club is already the heading.
  var subheading: String? { bookTitle.isEmpty ? nil : clubName }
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

  var companyLine: String { words().company(company) }
}

// The time read, ticking on its own; on a break, the minutes read so far,
// greyed, since the clock is standing still.
@available(iOS 16.2, *)
private struct Clock: View {
  let state: ReadingRoomAttributes.ContentState
  var size: CGFloat = 17

  var body: some View {
    if state.paused {
      Text(words().breakMinutes(state.pausedMinutes))
        .font(.system(size: size, weight: .semibold).monospacedDigit())
        .foregroundStyle(Calm.dim)
        .lineLimit(1)
    } else {
      Text(timerInterval: state.clockStart...Date.distantFuture, countsDown: false)
        .font(.system(size: size, weight: .semibold).monospacedDigit())
        .foregroundStyle(Calm.text)
        .multilineTextAlignment(.trailing)
        .lineLimit(1)
    }
  }
}

// Reading or on a break, under the clock.
@available(iOS 16.2, *)
private struct StateLabel: View {
  let state: ReadingRoomAttributes.ContentState

  var body: some View {
    Text(state.paused ? words().onBreak : words().readingNow)
      .font(.system(size: 12))
      .foregroundStyle(state.paused ? Calm.lamp : Calm.muted)
      .lineLimit(1)
  }
}

@available(iOS 16.2, *)
private struct Lamp: View {
  let state: ReadingRoomAttributes.ContentState
  var size: CGFloat = 17

  var body: some View {
    Image(systemName: state.paused ? "pause.fill" : "lamp.desk.fill")
      .font(.system(size: size))
      .foregroundStyle(state.paused ? Calm.dim : Calm.lamp)
  }
}

@available(iOS 16.2, *)
struct ReadingRoomActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: ReadingRoomAttributes.self) { context in
      HStack(alignment: .center, spacing: 12) {
        Lamp(state: context.state, size: 17)
          .frame(width: 38, height: 38)
          .background(Circle().fill(Calm.well))
        VStack(alignment: .leading, spacing: 2) {
          Text(context.attributes.heading)
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(Calm.text)
            .lineLimit(1)
          if let subheading = context.attributes.subheading {
            Text(subheading)
              .font(.system(size: 13))
              .foregroundStyle(Calm.muted)
              .lineLimit(1)
          }
          Text(context.state.companyLine)
            .font(.system(size: 13))
            .foregroundStyle(Calm.muted)
            .lineLimit(1)
        }
        Spacer(minLength: 8)
        VStack(alignment: .trailing, spacing: 4) {
          Clock(state: context.state, size: 24)
          StateLabel(state: context.state)
        }
        .frame(maxWidth: 100, alignment: .trailing)
      }
      .padding(.horizontal, 16)
      .padding(.vertical, 14)
      .activityBackgroundTint(Calm.card)
      .activitySystemActionForegroundColor(Calm.text)
      .widgetURL(roomLink(context.attributes.clubId))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Lamp(state: context.state, size: 17)
            .frame(width: 36, height: 36)
            .background(Circle().fill(Calm.well))
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          VStack(alignment: .trailing, spacing: 2) {
            Clock(state: context.state, size: 20)
            StateLabel(state: context.state)
          }
          .frame(maxWidth: 90, alignment: .trailing)
          .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          VStack(alignment: .leading, spacing: 2) {
            Text(context.attributes.heading)
              .font(.system(size: 15, weight: .semibold))
              .foregroundStyle(Calm.text)
              .lineLimit(1)
            Text(context.state.companyLine)
              .font(.system(size: 12))
              .foregroundStyle(Calm.muted)
              .lineLimit(1)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
      } compactLeading: {
        Lamp(state: context.state, size: 14)
      } compactTrailing: {
        Clock(state: context.state, size: 14)
          .frame(maxWidth: 56)
      } minimal: {
        Lamp(state: context.state, size: 14)
      }
      .widgetURL(roomLink(context.attributes.clubId))
      .keylineTint(Calm.lamp)
    }
  }
}
