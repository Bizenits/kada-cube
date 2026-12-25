import XCTest

/// 用真的触摸走一课：按按钮、顺着箭头滑。箭头在哪里，由检查脚本写在屏幕角上
final class TouchTests: XCTestCase {
    func testOneLessonByTouch() throws {
        let env = ProcessInfo.processInfo.environment
        for id in (env["KADA_LESSONS"] ?? "1-4,3-3,6-3").split(separator: ",").map(String.init) {
            let app = XCUIApplication()
            app.launchEnvironment["KADA_PROBE"] = env["KADA_PROBE"] ?? ""
            app.launchEnvironment["KADA_JOB"] = "{\"watch\":\"\(id)\"}"
            app.launch()
            let sign = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH '@'")).firstMatch
            XCTAssertTrue(sign.waitForExistence(timeout: 60), "\(id) 没有打开")
            var swipes = 0, last = "", same = 0
            for _ in 0..<400 {
                let s = sign.label; let part = s.dropFirst().split(separator: " ").map(String.init)
                if part.first == "end" { break }
                if s == last { same += 1; XCTAssertLessThan(same, 40, "\(id) 卡在 \(s)"); usleep(150_000) } else { same = 0; last = s }
                let n = part.dropFirst().compactMap { Double($0) }, zero = app.coordinate(withNormalizedOffset: .zero)
                if part.first == "tap", n.count >= 2 { zero.withOffset(CGVector(dx: n[0], dy: n[1])).tap(); usleep(500_000) }
                if part.first == "swipe", n.count >= 4 {
                    swipes += 1
                    zero.withOffset(CGVector(dx: n[0], dy: n[1])).press(forDuration: 0.02, thenDragTo: zero.withOffset(CGVector(dx: n[2], dy: n[3])), withVelocity: .default, thenHoldForDuration: 0.02)
                    usleep(600_000)
                }
                if part.first == "wait" { usleep(200_000) }
            }
            XCTAssertTrue(sign.label.hasPrefix("@end ok"), "\(id)：\(sign.label)，滑了 \(swipes) 下")
            let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = "touch-\(id)"; a.lifetime = .keepAlways; add(a)
        }
    }
}
