# Generates icon.png (256x256): two pixel-art accounts with swap arrows, warm terracotta on cream.
# Original drawing, no third-party logos or mascots. Run: python icon.py
from PIL import Image, ImageDraw

G = 32          # grid size in "pixels"
P = 32          # size of one pixel when drawing (1024 px canvas)
CREAM, TERRA, DARK = (245, 240, 232, 255), (217, 119, 87, 255), (40, 38, 36, 255)

img = Image.new("RGBA", (G * P, G * P), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([0, 0, G * P - 1, G * P - 1], radius=7 * P, fill=CREAM)


def px(x, y, w, h, c):
    d.rectangle([x * P, y * P, (x + w) * P - 1, (y + h) * P - 1], fill=c)


def person(x, y, c):  # 10x11 pixel figure, top-left at (x, y)
    px(x + 3, y, 4, 1, c); px(x + 2, y + 1, 6, 3, c); px(x + 3, y + 4, 4, 1, c)  # head
    px(x + 2, y + 6, 6, 1, c); px(x + 1, y + 7, 8, 1, c); px(x, y + 8, 10, 3, c)  # shoulders and body


person(5, 7, TERRA)
person(17, 14, DARK)

# swap arrows: right (top) and left (bottom)
px(16, 7, 9, 2, DARK); px(24, 6, 1, 4, DARK); px(25, 7, 1, 2, DARK)
px(7, 23, 9, 2, TERRA); px(7, 22, 1, 4, TERRA); px(6, 23, 1, 2, TERRA)

img.resize((256, 256), Image.NEAREST).save("icon.png")
