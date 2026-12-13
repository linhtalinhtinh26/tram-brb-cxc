import os
from PIL import Image, ImageDraw, ImageFilter

BG_COLOR = (226, 244, 229)  # Màu nền xanh mint #e2f4e5
resample = getattr(Image, "Resampling", Image).LANCZOS

ITEMS = [
    {
        "raw": "assets/images/poyoiyoi.png",
        "icon_out": "assets/images/icon-poyoiyoi-512.png",
        "splash_dir": "assets/splash",
    },
    {
        "raw": "assets/images/cloveris.png",
        "icon_out": "assets/images/icon-cloveris-512.png",
        "splash_dir": "assets/splash-admin",
    },
]

IPHONE_SIZES = [
    (375, 667, 2), (414, 736, 3), (375, 812, 3), (414, 896, 2),
    (414, 896, 3), (390, 844, 3), (428, 926, 3), (393, 852, 3),
    (430, 932, 3), (402, 874, 3), (440, 956, 3),
]

def prepare_transparent_sticker(path):
    img = Image.open(path).convert("RGBA")
    w, h = img.size

    # Nếu ảnh vẫn còn nền trắng đặc ở 4 cạnh thì xóa nền trắng bên ngoài & tạo viền sticker
    corners = [img.getpixel((0, 0)), img.getpixel((w - 1, 0)), img.getpixel((0, h - 1)), img.getpixel((w - 1, h - 1))]
    has_white_bg = any(a > 200 and r > 220 and g > 220 and b > 220 for (r, g, b, a) in corners)

    if has_white_bg:
        for x in range(w):
            for y in (0, h - 1):
                r, g, b, a = img.getpixel((x, y))
                if a > 0 and r > 220 and g > 220 and b > 220:
                    ImageDraw.floodfill(img, (x, y), (255, 255, 255, 0), thresh=45)
        for y in range(h):
            for x in (0, w - 1):
                r, g, b, a = img.getpixel((x, y))
                if a > 0 and r > 220 and g > 220 and b > 220:
                    ImageDraw.floodfill(img, (x, y), (255, 255, 255, 0), thresh=45)

    # Cắt bỏ toàn bộ khoảng trống thừa sát mép nhân vật
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    if has_white_bg:
        pad = 24
        padded = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (255, 255, 255, 0))
        padded.paste(img, (pad, pad), img)
        alpha = padded.split()[3]
        outline = alpha.filter(ImageFilter.GaussianBlur(radius=6)).point(lambda p: 255 if p > 22 else 0)
        outline = outline.filter(ImageFilter.GaussianBlur(radius=1.2))
        bg = Image.new("RGBA", padded.size, (255, 255, 255, 0))
        bg.putalpha(outline)
        img = Image.alpha_composite(bg, padded)
        img.save(path, "PNG", optimize=True)

    return img

for item in ITEMS:
    sticker = prepare_transparent_sticker(item["raw"])

    # 1. Tạo icon 512x512 nền xanh mint + nhân vật phóng to (~75% khung, chuẩn Adaptive Icon Android & iOS)
    icon_canvas = Image.new("RGBA", (512, 512), BG_COLOR + (255,))
    target_icon = 385
    scale = min(target_icon / sticker.width, target_icon / sticker.height)
    resized_icon = sticker.resize((int(sticker.width * scale), int(sticker.height * scale)), resample)
    icon_canvas.paste(
        resized_icon,
        ((512 - resized_icon.width) // 2, (512 - resized_icon.height) // 2),
        resized_icon,
    )
    icon_canvas.convert("RGB").save(item["icon_out"], "PNG", optimize=True)

    # 2. Tạo bộ Splash Screen cho iPhone với logo phóng to hơn (36% chiều ngang màn hình)
    os.makedirs(item["splash_dir"], exist_ok=True)
    for w_pt, h_pt, scale_factor in IPHONE_SIZES:
        w_px, h_px = w_pt * scale_factor, h_pt * scale_factor
        splash = Image.new("RGBA", (w_px, h_px), BG_COLOR + (255,))
        logo_size = int(w_px * 0.36)
        s_scale = min(logo_size / sticker.width, logo_size / sticker.height)
        resized_logo = sticker.resize((int(sticker.width * s_scale), int(sticker.height * s_scale)), resample)
        splash.paste(
            resized_logo,
            ((w_px - resized_logo.width) // 2, (h_px - resized_logo.height) // 2),
            resized_logo,
        )
        splash.convert("RGB").save(
            os.path.join(item["splash_dir"], f"splash-{w_px}x{h_px}.png"),
            "PNG",
            optimize=True,
        )

print("✅ Đã tạo xong icon phóng to cho cả Android & iPhone!")