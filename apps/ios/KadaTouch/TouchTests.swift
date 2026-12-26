import XCTest

/// 用真的触摸走一课，再转屏幕、退出、回来。
/// 应用里的检查脚本把“下一下该做什么”写进一个文件，这里照着点、照着滑；不去翻网页里的元素，那在没有显卡的机器上太慢
final class TouchTests: XCTestCase {
    private let env = ProcessInfo.processInfo.environment, app = XCUIApplication(), desk = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private var file: String { env["KADA_SIGN"] ?? "/tmp/kada-sign" }
    private func sign() -> [String] { ((try? String(contentsOfFile: file, encoding: .utf8)) ?? "").split(separator: " ").map(String.init) }
    private func start(_ job: String) {
        try? FileManager.default.removeItem(atPath: file)
        app.launchEnvironment["KADA_PROBE"] = env["KADA_PROBE"] ?? ""; app.launchEnvironment["KADA_SIGN"] = file; app.launchEnvironment["KADA_JOB"] = job
        app.launch()
    }
    /// 等到它说的话符合要求
    private func until(_ why: String, _ ok: ([String]) -> Bool) {
        for _ in 0..<700 { if ok(sign()) { return }; usleep(400_000) }
        keep("bad"); XCTFail("\(why)：\(sign().joined(separator: " "))")
    }
    private func keep(_ name: String) { usleep(1_500_000); let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a) }

    func testOneLessonByTouch() throws {
        continueAfterFailure = false
        // 模拟器没有命令能转屏幕，只有这里能真的转
        XCUIDevice.shared.orientation = env["KADA_WIDE"] == nil ? .portrait : .landscapeLeft
        for id in (env["KADA_LESSONS"] ?? "1-4").split(separator: ",").map(String.init) {
            start("{\"watch\":\"\(id)\"}"); until("\(id) 没有打开") { !$0.isEmpty }
            var swipes = 0, last: [String] = [], same = 0
            let zero = desk.coordinate(withNormalizedOffset: .zero), at = { (x: Double, y: Double) in zero.withOffset(CGVector(dx: x, dy: y)) }
            while sign().first != "end" {
                let s = sign(); if s == last { same += 1; if same > 600 { keep("bad-\(id)"); XCTFail("\(id) 卡在 \(s)") } } else { same = 0; last = s }
                let n = s.dropFirst().compactMap { Double($0) }
                if s.first == "tap", n.count >= 2, same % 8 == 0 { at(n[0], n[1]).tap(); usleep(500_000) }
                else if s.first == "swipe", n.count >= 4, same % 8 == 0 {
                    if swipes % 5 == 0 { keep("touch-\(id)-\(swipes)") }
                    swipes += 1; at(n[0], n[1]).press(forDuration: 0.02, thenDragTo: at(n[2], n[3]), withVelocity: .default, thenHoldForDuration: 0.02); usleep(500_000)
                } else { usleep(250_000) }
            }
            print("KADA \(id) \(sign().joined(separator: " "))，滑了 \(swipes) 下"); keep("touch-\(id)-end")
            XCTAssertEqual(sign().dropFirst().first, "ok", "\(id)：\(sign().joined(separator: " "))")
        }
    }

    /// 上到一半：转屏幕、回主屏幕、整个关掉，再回来，都还在原来那一页
    func testComeBack() throws {
        continueAfterFailure = false
        // 在那一页，而且魔方看得见
        let page = { (s: [String]) in s.count > 7 && s[1] == "5-2" && s[2] == "1" && (Int(s[7].split(separator: ",")[0].dropFirst(4)) ?? 0) > 8 }
        XCUIDevice.shared.orientation = .portrait
        start("{\"stay\":\"5-2\"}"); until("没有翻到第 2 页") { page($0) && $0[5] == "tall" }; keep("life-tall")
        XCUIDevice.shared.orientation = .landscapeLeft; until("转成横的，不对") { page($0) && $0[5] == "wide" && Double($0[3])! > Double($0[4])! }; keep("life-wide"); sleep(5); keep("life-wide2")
        XCUIDevice.shared.orientation = .portrait; until("转回竖的，不对") { page($0) && $0[5] == "tall" }
        XCUIDevice.shared.press(.home); sleep(3); app.activate(); sleep(2); let was = sign(); until("回来以后，不在原来那一页，或者不动了") { page($0) && $0 != was }; print("KADA 回主屏幕再回来 \(sign())")
        app.terminate(); start("{\"stay\":\"back\"}"); until("关掉再开，接着上没有回到那一页") { page($0) }; keep("life-again"); print("KADA 关掉再开 \(sign())")
    }
}
