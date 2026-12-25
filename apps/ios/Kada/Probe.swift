#if DEBUG
import UIKit
import WebKit

/// 只在测试版里有：把检查用的脚本放进网页，再把结果写到文件里。正式的安装包里没有这一段
enum Probe {
    private static let env = ProcessInfo.processInfo.environment
    private static let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    static func join(_ hands: WKUserContentController) {
        guard let p = env["KADA_PROBE"], let js = try? String(contentsOfFile: p, encoding: .utf8) else { return }
        hands.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        hands.addUserScript(WKUserScript(source: "window.__walk&&__walk.start(\(env["KADA_JOB"] ?? "{}"))", injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }
    /// 横屏检查：模拟器没有命令能转屏幕，让应用自己转
    static func turn(_ room: UIViewController) {
        guard env["KADA_TURN"] != nil, #available(iOS 16.0, *) else { return }
        room.view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { NSLog("转不过去：\($0)") }
    }
    static func heard(_ m: [Any], _ web: WKWebView) {
        guard m.count > 2, let what = m[1] as? String, let text = m[2] as? String else { return }
        if what == "log" { let f = docs.appendingPathComponent("log.txt"), d = (text + "\n").data(using: .utf8)!; if let h = try? FileHandle(forWritingTo: f) { h.seekToEndOfFile(); h.write(d); try? h.close() } else { try? d.write(to: f) } }
        if what == "shot" {
            // 等外面拍好屏幕，再往下走
            try? Data().write(to: docs.appendingPathComponent("want-\(text)"))
            let done = docs.appendingPathComponent("got-\(text)"); var n = 0
            Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { t in n += 1; if FileManager.default.fileExists(atPath: done.path) || n > 400 { t.invalidate(); web.evaluateJavaScript("__walk.go()", completionHandler: nil) } }
        }
    }
}
#endif
