# Generates icon.png (256x256): two account badges with swap arrows. Run: python icon.py
from PIL import Image, ImageDraw

S = 1024  # draw large, then downscale for smooth edges
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=(13, 13, 16, 255))

MAG, WHITE = (224, 64, 251, 255), (236, 236, 241, 255)


def person(cx, cy, r, color):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)  # badge
    hr = r * 0.32
    d.ellipse([cx - hr, cy - r * 0.55 - hr, cx + hr, cy - r * 0.55 + hr], fill=(13, 13, 16, 255))  # head
    d.chord([cx - r * 0.6, cy - r * 0.05, cx + r * 0.6, cy + r * 1.15], 180, 360, fill=(13, 13, 16, 255))  # shoulders


person(360, 420, 210, MAG)
person(664, 604, 210, WHITE)

# swap arrows
w = 34
d.line([(250, 760), (440, 760)], fill=MAG, width=w)
d.polygon([(250, 700), (250, 820), (170, 760)], fill=MAG)
d.line([(584, 264), (774, 264)], fill=WHITE, width=w)
d.polygon([(774, 204), (774, 324), (854, 264)], fill=WHITE)

img.resize((256, 256), Image.LANCZOS).save("icon.png")
