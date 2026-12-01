from PIL import Image, ImageDraw, ImageFilter
import math

S = 1024  # supersample base


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make_icon(scale_pct=1.0):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # background rounded square
    r = int(S * 0.22)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=(9, 13, 24, 255))

    # radial glow layers
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = S * 0.5, S * 0.46
    for i in range(60, 0, -1):
        t = i / 60
        rad = S * 0.52 * t
        alpha = int(70 * (1 - t) ** 1.6)
        gd.ellipse([cx - rad, cy - rad, cx + rad, cy + rad],
                   fill=(30, 90, 140, alpha))
        gd.ellipse([cx - rad * 0.62, cy - rad * 0.62, cx + rad * 0.62, cy + rad * 0.62],
                   fill=(20, 150, 130, alpha // 2))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.03))
    img.alpha_composite(glow)

    # faint grid
    grid = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gdd = ImageDraw.Draw(grid)
    step = S // 16
    for x in range(0, S, step):
        gdd.line([(x, 0), (x, S)], fill=(120, 200, 255, 10), width=2)
    for y in range(0, S, step):
        gdd.line([(0, y), (S, y)], fill=(120, 200, 255, 10), width=2)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=255)
    img.paste(grid, (0, 0), Image.composite(grid.split()[3], Image.new("L", (S, S), 0), mask))

    # hexagon emblem
    def hexagon(cx, cy, rad, rot=math.pi / 6):
        pts = []
        for k in range(6):
            a = rot + k * math.pi / 3
            pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
        return pts

    # outer glow ring
    ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.polygon(hexagon(cx, cy, S * 0.335), outline=(80, 230, 255, 120), width=int(S * 0.028))
    ring = ring.filter(ImageFilter.GaussianBlur(S * 0.018))
    img.alpha_composite(ring)

    # main hex ring gradient approximated by segments
    seg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(seg)
    pts = hexagon(cx, cy, S * 0.335)
    c1 = (79, 227, 255)
    c2 = (53, 224, 161)
    for i in range(len(pts)):
        a = pts[i]
        b = pts[(i + 1) % len(pts)]
        sd.line([a, b], fill=lerp(c1, c2, i / (len(pts) - 1)) + (255,), width=int(S * 0.024))
    img.alpha_composite(seg)

    # inner darker hex fill
    inner = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ind = ImageDraw.Draw(inner)
    ind.polygon(hexagon(cx, cy, S * 0.285), fill=(13, 19, 33, 235), outline=(255, 255, 255, 26),
                width=int(S * 0.004))
    img.alpha_composite(inner)

    # gold "S" monogram drawn as ribbon
    gold_light = (255, 226, 160)
    gold = (245, 193, 90)
    gold_dark = (196, 141, 44)
    w = int(S * 0.052)
    # S path
    p = [
        (cx + S * 0.105, cy - S * 0.135),
        (cx - S * 0.035, cy - S * 0.135),
        (cx - S * 0.105, cy - S * 0.055),
        (cx - S * 0.02, cy + S * 0.005),
        (cx + S * 0.09, cy + S * 0.075),
        (cx + S * 0.005, cy + S * 0.15),
        (cx - S * 0.125, cy + S * 0.15),
    ]
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    shd = ImageDraw.Draw(sh)
    shd.line(p, fill=(0, 0, 0, 160), width=w + int(S * 0.02), joint="curve")
    sh = sh.filter(ImageFilter.GaussianBlur(S * 0.012))
    img.alpha_composite(sh)

    s_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sl = ImageDraw.Draw(s_layer)
    sl.line(p, fill=gold_dark, width=w + int(S * 0.012), joint="curve")
    sl.line(p, fill=gold, width=w, joint="curve")
    sl.line([(x - S * 0.004, y - S * 0.006) for x, y in p], fill=gold_light,
            width=int(w * 0.42), joint="curve")
    img.alpha_composite(s_layer)

    # spark stars
    def star(x, y, size, col):
        d2 = ImageDraw.Draw(img)
        d2.polygon([(x, y - size), (x + size * .24, y - size * .24), (x + size, y),
                    (x + size * .24, y + size * .24), (x, y + size),
                    (x - size * .24, y + size * .24), (x - size, y),
                    (x - size * .24, y - size * .24)], fill=col)
    sg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sg)
    star(cx + S * 0.255, cy - S * 0.245, S * 0.032, (255, 235, 190, 255))
    star(cx - S * 0.245, cy + S * 0.27, S * 0.02, (120, 240, 255, 235))
    star(cx + S * 0.28, cy + S * 0.15, S * 0.013, (120, 240, 255, 180))

    # vignette
    vig = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    for i in range(40):
        t = i / 40
        pad = S * 0.5 * t
        vd.rounded_rectangle([-pad, -pad, S + pad, S + pad], radius=int(r + pad),
                             outline=(0, 0, 0, 8))
    # top sheen
    sheen = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    shd2 = ImageDraw.Draw(sheen)
    shd2.ellipse([-S * 0.2, -S * 0.55, S * 1.2, S * 0.35], fill=(255, 255, 255, 14))
    img.alpha_composite(sheen.filter(ImageFilter.GaussianBlur(S * 0.04)))

    # crop to rounded square
    out = img.crop((0, 0, S, S))
    return out


base = make_icon()
for size in (192, 512):
    base.resize((size, size), Image.LANCZOS).save(
        f"work/Tom-s-office/studyverse/icons/icon-{size}.png")

# maskable: content scaled to 78% centered on dark full-bleed bg
mask = Image.new("RGBA", (512, 512), (9, 13, 24, 255))
inner = base.resize((400, 400), Image.LANCZOS)
mask.alpha_composite(inner, (56, 56))
mask.save("work/Tom-s-office/studyverse/icons/icon-maskable-512.png")

base.resize((180, 180), Image.LANCZOS).save(
    "work/Tom-s-office/studyverse/icons/apple-touch-icon.png")
print("icons done")
