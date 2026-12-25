import AVFoundation

/// 用设备自带的中文声音朗读，不联网
final class Speech: NSObject, AVSpeechSynthesizerDelegate {
    var spoken: (Int) -> Void = { _ in }
    private let mouth = AVSpeechSynthesizer()
    private var ids: [ObjectIdentifier: Int] = [:]
    private lazy var voice: AVSpeechSynthesisVoice? = {
        let zh = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == "zh-CN" }
        return zh.max { $0.quality.rawValue < $1.quality.rawValue } ?? AVSpeechSynthesisVoice(language: "zh-CN")
    }()
    override init() {
        super.init()
        mouth.delegate = self
        // 静音开关拨着也要能听到讲解；别的应用在放音乐就一起放
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
    }
    func say(_ id: Int, _ text: String, rate: Double) {
        if mouth.isSpeaking { mouth.stopSpeaking(at: .immediate) }
        let u = AVSpeechUtterance(string: text)
        u.voice = voice
        u.rate = AVSpeechUtteranceDefaultSpeechRate * Float(rate)
        u.pitchMultiplier = 1.05
        ids[ObjectIdentifier(u)] = id
        mouth.speak(u)
    }
    func hush() { if mouth.isSpeaking { mouth.stopSpeaking(at: .immediate) } }
    private func over(_ u: AVSpeechUtterance) { if let id = ids.removeValue(forKey: ObjectIdentifier(u)) { DispatchQueue.main.async { self.spoken(id) } } }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { over(u) }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { over(u) }
}
