import ActivityKit
import ExpoModulesCore

struct ReadingStateRecord: Record {
  // Milliseconds since 1970, as JavaScript keeps time.
  @Field var startedAt: Double = 0
  @Field var pausedAt: Double? = nil
  @Field var pausedSeconds: Int = 0
  @Field var company: Int = 0
}

// Starts, updates and ends the reading room's Live Activity. There is at
// most one: sitting down in another room replaces it.
public class ReadingActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReadingActivity")

    Function("isSupported") { () -> Bool in
      if #available(iOS 16.2, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      return false
    }

    AsyncFunction("start") { (clubId: String, clubName: String, bookTitle: String, state: ReadingStateRecord) in
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<ReadingRoomAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      let attributes = ReadingRoomAttributes(clubId: clubId, clubName: clubName, bookTitle: bookTitle)
      _ = try Activity.request(
        attributes: attributes,
        content: ActivityContent(state: Self.contentState(state), staleDate: nil),
        pushType: nil
      )
    }

    AsyncFunction("update") { (state: ReadingStateRecord) in
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<ReadingRoomAttributes>.activities {
        await activity.update(ActivityContent(state: Self.contentState(state), staleDate: nil))
      }
    }

    AsyncFunction("end") { () in
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<ReadingRoomAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }

    // Which club the running activity is for, if any: the app starts one
    // only when it is not already there.
    Function("current") { () -> String? in
      guard #available(iOS 16.2, *) else { return nil }
      return Activity<ReadingRoomAttributes>.activities.first?.attributes.clubId
    }
  }

  @available(iOS 16.1, *)
  private static func contentState(_ state: ReadingStateRecord) -> ReadingRoomAttributes.ContentState {
    ReadingRoomAttributes.ContentState(
      startedAt: Date(timeIntervalSince1970: state.startedAt / 1000),
      pausedAt: state.pausedAt.map { Date(timeIntervalSince1970: $0 / 1000) },
      pausedSeconds: state.pausedSeconds,
      company: state.company
    )
  }
}
