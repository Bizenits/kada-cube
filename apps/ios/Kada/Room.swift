import UIKit
import WebKit

/// 应用的外壳：把打包在里面的网页铺满屏幕，再接上朗读、震动和进度。全程不联网
final class Room: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!
    private let cover = UIView()
    private let speech = Speech()
    private let tap = UIImpactFeedbackGenerator(style: .light)
    /// 正在上课；画面那一半重开时，回到那一页
    private var held = false
    private var again = false
    private static let store = "saved"

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    /// 从屏幕边上开始拖魔方时，先不要拉出系统的东西
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        speech.spoken = { [weak self] id in self?.tell("spoken(\(id))") }

        let set = WKWebViewConfiguration()
        set.setURLSchemeHandler(Pages(), forURLScheme: "kada")
        set.mediaTypesRequiringUserActionForPlayback = []
        set.allowsInlineMediaPlayback = true
        set.dataDetectorTypes = []
        let hands = set.userContentController
        hands.add(Ear(self), name: "kada")
        let saved = UserDefaults.standard.string(forKey: Room.store) ?? ""
        hands.addUserScript(WKUserScript(source: "window.__kadaSaved=\(quoted(saved))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        Probe.join(hands)
        #endif

        web = WKWebView(frame: view.bounds, configuration: set)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .white
        web.allowsLinkPreview = false
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        view.addSubview(web)
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif

        // 网页画好以前，接着显示启动画面
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = UIColor(named: "Sky")
        let logo = UIImageView(image: UIImage(named: "Launch"))
        logo.center = CGPoint(x: cover.bounds.midX, y: cover.bounds.midY)
        logo.autoresizingMask = [.flexibleTopMargin, .flexibleBottomMargin, .flexibleLeftMargin, .flexibleRightMargin]
        cover.addSubview(logo)
        view.addSubview(cover)

        load()
    }
    private func load() { web.load(URLRequest(url: URL(string: "kada://app/index.html")!)) }
    private func quoted(_ s: String) -> String {
        let d = try? JSONSerialization.data(withJSONObject: [s])
        return (d.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]") + "[0]"
    }
    private func tell(_ what: String) { web?.evaluateJavaScript("window.kada&&kada.\(what)", completionHandler: nil) }

    func rest() { tell("rest()"); speech.hush() }
    func wake() { tell("wake()") }

    /// 网页叫外壳做的事
    fileprivate func heard(_ m: [Any]) {
        switch m.first as? String {
        case "ready":
            UIView.animate(withDuration: 0.25, delay: 0.05, options: []) { self.cover.alpha = 0 } completion: { _ in self.cover.removeFromSuperview() }
        case "save": if m.count > 1, let t = m[1] as? String { UserDefaults.standard.set(t, forKey: Room.store) }
        case "speak": if m.count > 3, let id = m[1] as? Int, let t = m[2] as? String { speech.say(id, t, rate: (m[3] as? Double) ?? 0.9) }
        case "play": if m.count > 4, let id = m[1] as? Int, let p = m[2] as? String, let off = m[3] as? Int, let len = m[4] as? Int { speech.play(id, p, off, len) }
        case "hold": held = m.count > 1 && (m[1] as? Bool) == true
        case "hush": speech.hush()
        case "buzz": tap.impactOccurred(intensity: 0.6)
        case "awake": UIApplication.shared.isIdleTimerDisabled = (m.count > 1 && (m[1] as? Bool) == true)
        #if DEBUG
        case "probe": Probe.heard(m, web)
        #endif
        default: break
        }
    }

    /// 只留在自己的网页里，别的地址一律不去
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == "kada" ? .allow : .cancel)
    }
    /// 画面那一半崩了，就重开。进度都存着
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        let hands = webView.configuration.userContentController, saved = UserDefaults.standard.string(forKey: Room.store) ?? ""
        hands.addUserScript(WKUserScript(source: "window.__kadaSaved=\(quoted(saved))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        again = held
        load()
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { if again { again = false; tell("again()") } }
}

private final class Ear: NSObject, WKScriptMessageHandler {
    private weak var room: Room?
    init(_ r: Room) { room = r }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { if let a = m.body as? [Any] { room?.heard(a) } }
}

/// 从应用里拿出网页
private final class Pages: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        guard url.path == "/index.html" || url.path == "/" || url.path.isEmpty, let file = Bundle.main.url(forResource: "index", withExtension: "html"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html; charset=utf-8", "Content-Length": "\(data.count)"])!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
