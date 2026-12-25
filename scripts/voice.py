"""把 .cache/lines.json 里的每一句录成老师的声音，打成几个包：public/voice/*.mp3 和 src/ui/clips.json。

声音来自开源模型 Kokoro v1.1 中文版（Apache-2.0）。先准备好：
  pip install onnx onnxruntime soundfile numpy addict ordered-set pypinyin-dict pypinyin cn2an jieba "misaki==0.9.4"
  下载 kokoro-multi-lang-v1_1（sherpa-onnx 的 tts-models），解开，用 KOKORO 指过去
录音：python3 scripts/voice.py say 0 3 （第 0 份，共 3 份，可以同时跑）
打包：python3 scripts/voice.py pack
"""
import hashlib, json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WAVS = Path(os.environ.get('WAVS', ROOT / '.cache' / 'voice'))
VOICE = os.environ.get('VOICE', 'zf_039')
EN = {'A': 'ˈA', 'B': 'bˈi', 'C': 'sˈi', 'D': 'dˈi', 'E': 'ˈi', 'F': 'ˈɛf', 'G': 'ʤˈi', 'H': 'ˈAʧ', 'I': 'ˈI', 'J': 'ʤˈA', 'K': 'kˈA', 'L': 'ˈɛl', 'M': 'ˈɛm', 'N': 'ˈɛn', 'O': 'ˈO', 'P': 'pˈi', 'Q': 'kjˈu', 'R': 'ˈɑɹ', 'S': 'ˈɛs', 'T': 'tˈi', 'U': 'jˈu', 'V': 'vˈi', 'W': 'dˈʌbᵊlju', 'X': 'ˈɛks', 'Y': 'wˈI', 'Z': 'zˈi'}
# 多音字：换成读音一样、不会读错的字
SAME = [(r'空位', '控位'), (r'数一数', '属一属'), (r'(往[前后左右])倒', r'\1捣'), (r'长一点', '常一点'), (r'更长', '更常'), (r'只教', '只交'), (r'教别人', '交别人'),
        (r'转、还', '转、环'), (r'再还回', '再环回'), (r'朝着地', '朝着第'), (r'两只', '两支'), (r'慢慢数', '慢慢属'), (r'数着', '属着'), (r'先数', '先属'), (r'忙数', '忙属')]
SOUND = [('ㄆㄝ1', 'ㄆㄝ3'), ('ㄓ万4ㄉ中4', 'ㄓ万3ㄉ中4')]


def norm(t):
    t = re.sub(r'[“”"《》]', '', t).replace('×', '乘').replace('……', '，')
    t = re.sub(r'(\d+)\s*-\s*(\d+)', r'\1到\2', t)
    # 记号：R′ 念“R 撇”，U2 念“U 二”
    t = re.sub(r'([A-Za-z])([A-Za-z]?)(2?)(′?)(?=[\s，。：、；？！]|$|[^A-Za-z0-9′])', lambda m: m[1] + m[2] + ('二' if m[3] else '') + ('撇' if m[4] else '') + ('，' if m[3] or m[4] else ''), t)
    t = re.sub(r'(?<=[A-Za-z]) (?=[A-Za-z])', '，', t)
    t = re.sub(r'，\s*(?=[，。：、；？！])', '', t)
    t = re.sub(r'\s+', ' ', re.sub(r'，\s+', '，', t)).strip()
    for a, b in SAME: t = re.sub(a, b, t)
    return t if re.search(r'[。？！]$', t) else t.rstrip('，、：') + '。'


name = lambda t: hashlib.sha1(f'{VOICE}|4|{t}'.encode()).hexdigest()[:16]
lines = lambda: json.loads((ROOT / '.cache' / 'lines.json').read_text())
# 小孩子的课说慢一点
pace = lambda pack: 0.93 if pack in 'c1234' else 1.02


# 模型会把一句话的头一格和最后一个字拖到 0.8 秒，听起来像多念了一个字。给每个音的长度加个上限（一格 25 毫秒），三个字以内的再短一点
HEAD, TAIL, SHORT = 24, 18, 13
brief = lambda t: len(re.sub(r'[^\u4e00-\u9fffA-Za-z0-9]', '', t)) <= 3


def capped(path):
    import onnx
    m = onnx.load(str(path)); g = m.graph; dur = '/Clip_output_0'
    at = next(i for i, x in enumerate(g.node) if dur in x.output)
    for x in g.node:
        for i, a in enumerate(x.input):
            if a == dur: x.input[i] = 'dur_capped'
    g.input.append(onnx.helper.make_tensor_value_info('cap', onnx.TensorProto.FLOAT, [None]))
    g.node.insert(at + 1, onnx.helper.make_node('Min', [dur, 'cap'], ['dur_capped']))
    return m.SerializeToString()


def say(k, n):
    import numpy as np, onnxruntime as ort, soundfile as sf
    from misaki import zh
    home = Path(os.environ['KOKORO']); opt = ort.SessionOptions(); opt.intra_op_num_threads = int(os.environ.get('TH', '1'))
    net = ort.InferenceSession(capped(home / 'model.onnx'), opt); who = net.get_modelmeta().custom_metadata_map['speaker_names'].split(',')
    style = np.fromfile(home / 'voices.bin', dtype=np.float32).reshape(len(who), 510, 1, 256)[who.index(VOICE)]
    ids = {}
    for l in (home / 'tokens.txt').read_text().split('\n'):
        if l: a, _, b = l.rpartition(' '); ids[a or ' '] = int(b)
    g2p = zh.ZHG2P(version='1.1', en_callable=lambda w: ' '.join(EN[c.upper()] for c in w if c.upper() in EN)); WAVS.mkdir(parents=True, exist_ok=True)
    for o in lines()[k::n]:
        to = WAVS / f'{name(o["text"])}.wav'
        if to.exists(): continue
        p = g2p(norm(o['text']))[0]
        for a, b in SOUND: p = p.replace(a, b)
        t = [ids[c] for c in p]; cap = np.full(len(t) + 2, 99, np.float32); cap[0] = HEAD; cap[len(p.rstrip('.!?,;: '))] = SHORT if brief(o['text']) else TAIL
        a = net.run(None, {'cap': cap, 'tokens': np.array([[0, *t, 0]], dtype=np.int64), 'style': style[min(len(t), 509)], 'speed': np.array([pace(o['pack'])], dtype=np.float32)})[0]
        # 去掉头尾的空白，音量统一
        loud = np.flatnonzero(np.abs(a) > 0.012); a = a[max(0, loud[0] - 900):loud[-1] + 3000]
        body = a[np.abs(a) > 0.02]; a = a * min(0.115 / np.sqrt(np.mean(body ** 2)), 0.95 / np.abs(a).max())
        a[:200] *= np.linspace(0, 1, 200); a[-1200:] *= np.linspace(1, 0, 1200); tmp = to.with_suffix('.part'); sf.write(tmp, a, 24000, format='WAV'); tmp.rename(to)


def fnv(t):
    h = 0x811C9DC5
    for b in t.encode('utf-16-le'): h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h


def pack():
    import soundfile as sf
    from concurrent.futures import ThreadPoolExecutor
    out = ROOT / 'public' / 'voice'; out.mkdir(parents=True, exist_ok=True); all_ = lines()
    def mp3(o):
        w = WAVS / f'{name(o["text"])}.wav'; m = w.with_suffix('.mp3')
        if not m.exists(): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(w), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', str(m)], check=True)
        return m.read_bytes(), round(sf.info(str(w)).duration * 1000)
    with ThreadPoolExecutor(4) as ex: done = list(ex.map(mp3, all_))
    packs, index = {}, {}
    for o, (data, ms) in zip(all_, done):
        buf = packs.setdefault(o['pack'], bytearray()); key = f'{fnv(o["text"]):08x}'
        if key in index: raise SystemExit(f'撞名了：{o["text"]}')
        index[key] = [o['pack'], len(buf), len(data), ms]; buf += data
    for k, b in packs.items(): (out / f'{k}.mp3').write_bytes(b)
    # 一行一包：名字，从哪里开始，多长，几毫秒
    (ROOT / 'src' / 'ui' / 'clips.json').write_text(json.dumps(index, separators=(',', ':')) + '\n')
    print(len(index), '句', sum(ms for _, ms in done) // 60000, '分钟', {k: len(b) for k, b in packs.items()})


if __name__ == '__main__': say(int(sys.argv[2]), int(sys.argv[3])) if sys.argv[1] == 'say' else pack()
