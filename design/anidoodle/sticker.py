"""Turn a transparent cast render into a die-cut sticker: white border, soft drop shadow, cropped, WebP."""
import sys
from PIL import Image, ImageFilter

def sticker(src, dst, border=22, size=640):
    im = Image.open(src).convert("RGBA")
    a = im.getchannel("A").point(lambda v: 255 if v > 8 else 0)
    grown = a
    for _ in range(border // 4):
        grown = grown.filter(ImageFilter.MaxFilter(9))
    grown = grown.filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 255 if v > 110 else 0)
    shadow = grown.filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.28))
    W, H = im.size
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.paste(Image.new("RGBA", (W, H), (40, 10, 70, 255)), (5, 9), shadow)
    out.paste(Image.new("RGBA", (W, H), (255, 255, 255, 255)), (0, 0), grown)
    out.alpha_composite(im)
    bbox = out.getchannel("A").point(lambda v: 255 if v > 4 else 0).getbbox()
    out = out.crop((bbox[0] - 4, bbox[1] - 4, bbox[2] + 4, bbox[3] + 4))
    out.thumbnail((size, size), Image.LANCZOS)
    out.save(dst, "WEBP", quality=88, method=6)
    print(dst, out.size)

for pair in sys.argv[1:]:
    s, d = pair.split("=")
    sticker(s, d)
