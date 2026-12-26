import AVFoundation

/// 放老师录好的声音；没有录过的话，用设备自带的中文声音念。都不联网
final class Speech: NSObject, AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
    var spoken: (Int) -> Void = { _ in }
    private let mouth = AVSpeechSynthesizer()
    private var ids: [ObjectIdentifier: Int] = [:]
    private var player: AVAudioPlayer?
    private var playing = 0
    private var packs: [String: Data] = [:]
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
    /// 一包里有很多句，从 off 开始的 len 个字节是这一句
    func play(_ id: Int, _ pack: String, _ off: Int, _ len: Int) {
        hush()
        if packs[pack] == nil, let u = Bundle.main.url(forResource: pack, withExtension: "mp3", subdirectory: "voice") { packs[pack] = try? Data(contentsOf: u, options: .mappedIfSafe) }
        guard let all = packs[pack], off >= 0, len > 0, off + len <= all.count, let p = try? AVAudioPlayer(data: all.subdata(in: off..<(off + len)), fileTypeHint: AVFileType.mp3.rawValue) else { spoken(id); return }
        p.delegate = self; player = p; playing = id
        try? AVAudioSession.sharedInstance().setActive(true)
        if !p.play() { stop() }
    }
    private func stop() { guard let p = player else { return }; p.delegate = nil; p.stop(); player = nil; spoken(playing) }
    func audioPlayerDidFinishPlaying(_ p: AVAudioPlayer, successfully ok: Bool) { DispatchQueue.main.async { if p === self.player { self.stop() } } }
    func audioPlayerDecodeErrorDidOccur(_ p: AVAudioPlayer, error: Error?) { DispatchQueue.main.async { if p === self.player { self.stop() } } }

    func say(_ id: Int, _ text: String, rate: Double) {
        hush()
        let u = AVSpeechUtterance(string: text)
        u.voice = voice
        u.rate = AVSpeechUtteranceDefaultSpeechRate * Float(rate)
        u.pitchMultiplier = 1.05
        ids[ObjectIdentifier(u)] = id
        mouth.speak(u)
    }
    func hush() { stop(); if mouth.isSpeaking { mouth.stopSpeaking(at: .immediate) } }
    private func over(_ u: AVSpeechUtterance) { if let id = ids.removeValue(forKey: ObjectIdentifier(u)) { DispatchQueue.main.async { self.spoken(id) } } }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { over(u) }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { over(u) }
}
