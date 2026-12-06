import ActivityKit
import SwiftUI
import WidgetKit

// The reading room on the lock screen and in the Dynamic Island while the
// reader sits in a club's room: the time read, ticking on its own, the book
// and how many others are reading. Tapping it opens the room.

@available(iOS 16.2, *)
private func roomLink(_ clubId: String) -> URL? {
  URL(string: "\(appScheme)://club/\(clubId)/room")
}

@available(iOS 16.2, *)
private extension ReadingRoomAttributes.ContentState {
  // The moment the clock would show 0:00 had there been no breaks.
  var clockStart: Date { startedAt.addingTimeInterval(TimeInterval(pausedSeconds)) }

  var pausedMinutes: Int {
    guard let pausedAt else { return 0 }
    return max(0, Int(pausedAt.timeIntervalSince(clockStart)) / 60)
  }

  var companyLine: String {
    switch company {
    case 0: return "Odada tek başınasın"
    case 1: return "1 kişi seninle okuyor"
    default: return "\(company) kişi seninle okuyor"
    }
  }
}

@available(iOS 16.2, *)
private struct Clock: View {
  let state: ReadingRoomAttributes.ContentState
  var size: CGFloat = 17

  var body: some View {
    if state.pausedAt != nil {
      Text("\(state.pausedMinutes) dk · mola")
        .font(.system(size: size, weight: .semibold))
        .foregroundStyle(Ink.bulb)
    } else {
      Text(timerInterval: state.clockStart...Date.distantFuture, countsDown: false)
        .font(.system(size: size, weight: .semibold).monospacedDigit())
        .foregroundStyle(Ink.cream)
        .multilineTextAlignment(.trailing)
    }
  }
}

@available(iOS 16.2, *)
struct ReadingRoomActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: ReadingRoomAttributes.self) { context in
      HStack(alignment: .center, spacing: 14) {
        Image(systemName: "lamp.desk.fill")
          .font(.system(size: 26))
          .foregroundStyle(Ink.bulb)
        VStack(alignment: .leading, spacing: 3) {
          Text(context.attributes.bookTitle.isEmpty ? context.attributes.clubName : context.attributes.bookTitle)
            .font(.system(size: 16, weight: .semibold, design: .serif))
            .foregroundStyle(Ink.cream)
            .lineLimit(1)
          Text("\(context.attributes.clubName) · \(context.state.companyLine)")
            .font(.system(size: 13))
            .foregroundStyle(Ink.cream.opacity(0.7))
            .lineLimit(1)
        }
        Spacer(minLength: 8)
        Clock(state: context.state, size: 22)
          .frame(maxWidth: 96, alignment: .trailing)
      }
      .padding(.horizontal, 18)
      .padding(.vertical, 14)
      .activityBackgroundTint(Ink.deep)
      .activitySystemActionForegroundColor(Ink.cream)
      .widgetURL(roomLink(context.attributes.clubId))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "lamp.desk.fill")
            .font(.system(size: 22))
            .foregroundStyle(Ink.bulb)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Clock(state: context.state, size: 20)
            .frame(maxWidth: 90, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(context.attributes.bookTitle.isEmpty ? context.attributes.clubName : context.attributes.bookTitle)
            .font(.system(size: 15, weight: .semibold, design: .serif))
            .foregroundStyle(Ink.cream)
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text("\(context.attributes.clubName) · \(context.state.companyLine)")
            .font(.system(size: 13))
            .foregroundStyle(Ink.cream.opacity(0.7))
            .lineLimit(1)
        }
      } compactLeading: {
        Image(systemName: "lamp.desk.fill")
          .foregroundStyle(Ink.bulb)
      } compactTrailing: {
        Clock(state: context.state, size: 14)
          .frame(maxWidth: 56)
      } minimal: {
        Image(systemName: "lamp.desk.fill")
          .foregroundStyle(Ink.bulb)
      }
      .widgetURL(roomLink(context.attributes.clubId))
      .keylineTint(Ink.bulb)
    }
  }
}
