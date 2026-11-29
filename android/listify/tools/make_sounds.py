#!/usr/bin/env python3
"""Synthesize Listify notification tones into res/raw.

chime, bell, and soft are short 16-bit mono WAV files. default uses the
system notification sound, and silent uses no sound, so they are not files.
"""
import math
import os
import struct
import wave

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "app", "src", "main", "res", "raw"))
SR = 22050


def env(n, attack, decay):
    out = []
    for i in range(n):
        t = i / float(SR)
        a = 1.0 if attack <= 0 else min(1.0, t / attack)
        out.append(a * math.exp(-t / decay))
    return out


def tone(freq, n, amp):
    return [amp * math.sin(2.0 * math.pi * freq * i / SR) for i in range(n)]


def mul(a, b):
    return [x * y for x, y in zip(a, b)]


def mix(parts):
    n = max(len(p) for p in parts)
    out = [0.0] * n
    for p in parts:
        for i, s in enumerate(p):
            out[i] += s
    fade = int(SR * 0.02)
    if fade > 0 and n > fade:
        for i in range(fade):
            out[n - fade + i] *= 1.0 - (i / float(fade))
    return out


def write(name, samples):
    os.makedirs(ROOT, exist_ok=True)
    peak = max(abs(s) for s in samples) or 1.0
    gain = 0.7 / peak
    path = os.path.join(ROOT, name + ".wav")
    with wave.open(path, "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        frames = bytearray()
        for s in samples:
            v = int(s * gain * 32767.0)
            if v > 32767:
                v = 32767
            if v < -32767:
                v = -32767
            frames += struct.pack("<h", v)
        handle.writeframes(frames)
    print(path, len(samples))


def chime():
    n = int(SR * 0.62)
    e = env(n, 0.012, 0.18)
    first = mix([mul(tone(523.25, n, 0.65), e), mul(tone(783.99, n, 0.35), e)])
    n2 = int(SR * 0.48)
    delay = int(SR * 0.12)
    second = [0.0] * delay + mul(tone(659.25, n2, 0.42), env(n2, 0.01, 0.16))
    return mix([first, second])


def bell():
    n = int(SR * 1.05)
    parts = []
    for freq, amp, decay in ((880, 0.55, 0.32), (1320, 0.22, 0.18), (1760, 0.12, 0.12), (2217, 0.07, 0.08), (2637, 0.04, 0.06)):
        parts.append(mul(tone(freq, n, amp), env(n, 0.003, decay)))
    return mix(parts)


def soft():
    n = int(SR * 0.8)
    return mix([
        mul(tone(392.0, n, 0.8), env(n, 0.08, 0.34)),
        mul(tone(784.0, n, 0.12), env(n, 0.09, 0.22)),
    ])


if __name__ == "__main__":
    write("chime", chime())
    write("bell", bell())
    write("soft", soft())
