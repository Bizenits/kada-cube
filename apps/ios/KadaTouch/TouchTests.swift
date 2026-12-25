import XCTest

/// 用真的触摸走一课：按按钮、顺着箭头滑。箭头在哪里，由检查脚本写在屏幕角上
final class TouchTests: XCTestCase {
    func testOneLessonByTouch() throws {
        let env = ProcessInfo.processInfo.environment
        for id in (env["KADA_LESSONS"] ?? "1-4,3-3,6-3").split(separator: ",").map(String.init) {
            let app = XCUIApplication()
            app.launchEnvironment["KADA_PROBE"] = env["KADA_PROBE"] ?? ""
            app.launchEnvironment["KADA_JOB"] = "{\"watch\":\"\(id)\"}"
            // 模拟器没有命令能转屏幕，只有这里能真的转
            XCUIDevice.shared.orientation = env["KADA_WIDE"] == nil ? .portrait : .landscapeLeft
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
                    if swipes % 5 == 0 { keep("touch-\(id)-\(swipes)") }
                    swipes += 1
                    zero.withOffset(CGVector(dx: n[0], dy: n[1])).press(forDuration: 0.02, thenDragTo: zero.withOffset(CGVector(dx: n[2], dy: n[3])), withVelocity: .default, thenHoldForDuration: 0.02)
                    usleep(600_000)
                }
                if part.first == "wait" { usleep(200_000) }
            }
            XCTAssertTrue(sign.label.hasPrefix("@end ok"), "\(id)：\(sign.label)，滑了 \(swipes) 下")
            keep("touch-\(id)-end")
        }
    }
    /// 上到一半：转屏幕、回主屏幕、整个关掉，再回来，都还在原来那一页
    func testComeBack() throws {
        let app = XCUIApplication(); XCUIDevice.shared.orientation = .portrait; app.launch()
        let page = app.webViews.staticTexts["2 / 10"], open = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS '三个妈妈回一楼'")).firstMatch
        XCTAssertTrue(open.waitForExistence(timeout: 90), "课程表没有打开"); keep("home")
        open.tap(); let next = app.webViews.buttons["下一页"]; XCTAssertTrue(next.waitForExistence(timeout: 30)); next.tap()
        XCTAssertTrue(page.waitForExistence(timeout: 30), "没有翻到第 2 页"); keep("life-tall")
        XCUIDevice.shared.orientation = .landscapeLeft; sleep(4); XCTAssertTrue(page.exists, "转过屏幕，不在原来那一页"); keep("life-wide")
        let f = app.webViews.firstMatch.frame; XCTAssertGreaterThan(f.width, f.height, "没有转成横的")
        XCUIDevice.shared.press(.home); sleep(2); app.activate(); XCTAssertTrue(page.waitForExistence(timeout: 30), "回来以后，不在原来那一页")
        app.terminate(); app.launch(); let go = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS '5-2'")).firstMatch
        XCTAssertTrue(go.waitForExistence(timeout: 90), "不记得上到哪一课"); keep("life-again"); go.tap()
        XCTAssertTrue(page.waitForExistence(timeout: 30), "接着上，没有回到那一页")
    }
    private func keep(_ name: String) { usleep(1_200_000); let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a) }
}
