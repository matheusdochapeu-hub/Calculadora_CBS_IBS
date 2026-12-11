"""Gera ícones PNG do PWA na paleta Terracota / Outono (idêntica ao app Fisio da Scarlet)."""
import os
import struct
import zlib

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
os.makedirs(OUT_DIR, exist_ok=True)


def generate():
    from PIL import Image, ImageDraw, ImageFont

    def make_icon(size, maskable=False):
        img = Image.new("RGBA", (size, size), (181, 84, 46, 255))
        draw = ImageDraw.Draw(img)

        # Gradiente Terracota (#B5542E -> #8F3F20)
        for y in range(size):
            t = y / max(1, size - 1)
            r = int(181 + (143 - 181) * t)
            g = int(84 + (63 - 84) * t)
            b = int(46 + (32 - 46) * t)
            draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

        pad = int(size * (0.14 if maskable else 0.08))
        rad = int(size * 0.16)
        if not maskable:
            draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=rad, outline=(251, 243, 236, 56), width=max(2, size // 120))

        inner = int(size * (0.20 if maskable else 0.17))
        w = size - 2 * inner
        screen_top = inner
        screen_h = int(w * 0.34)
        draw.rounded_rectangle(
            [inner, screen_top, inner + w, screen_top + screen_h],
            radius=max(10, size // 26),
            fill=(251, 243, 236, 42),
            outline=(251, 243, 236, 95),
            width=max(2, size // 160),
        )

        gap = max(6, size // 36)
        key_top = screen_top + screen_h + gap
        key_w = (w - 2 * gap) // 3
        key_h = int(w * 0.24)
        colors = [
            (251, 243, 236, 248),  # Creme
            (251, 243, 236, 248),  # Creme
            (238, 200, 126, 255),  # Âmbar outonal
        ]
        for i in range(3):
            x0 = inner + i * (key_w + gap)
            draw.rounded_rectangle([x0, key_top, x0 + key_w, key_top + key_h], radius=max(8, size // 32), fill=colors[i])

        y2 = key_top + key_h + gap
        draw.rounded_rectangle(
            [inner, y2, inner + 2 * key_w + gap, y2 + key_h],
            radius=max(8, size // 32),
            fill=(251, 243, 236, 48),
            outline=(251, 243, 236, 86),
            width=max(2, size // 180),
        )
        draw.rounded_rectangle(
            [inner + 2 * (key_w + gap), y2, inner + w, y2 + key_h],
            radius=max(8, size // 32),
            fill=(230, 238, 220, 250),  # Verde folhagem claro
        )

        font_candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
        ]
        font_path = next((fp for fp in font_candidates if os.path.exists(fp)), None)
        if font_path:
            f_title = ImageFont.truetype(font_path, max(16, int(size * 0.082)))
            f_sub = ImageFont.truetype(font_path, max(11, int(size * 0.044)))
            f_key = ImageFont.truetype(font_path, max(15, int(size * 0.072)))
            f_pill = ImageFont.truetype(font_path, max(11, int(size * 0.046)))
        else:
            f_title = f_sub = f_key = f_pill = ImageFont.load_default()

        draw.text((size // 2, screen_top + int(screen_h * 0.34)), "CBS · IBS", fill=(248, 234, 209, 255), font=f_title, anchor="mm")
        draw.text((size // 2, screen_top + int(screen_h * 0.74)), "LC 214/2025", fill=(255, 255, 255, 240), font=f_sub, anchor="mm")

        for i, lbl in enumerate(["%", "R$", "="]):
            cx = inner + i * (key_w + gap) + key_w // 2
            cy = key_top + key_h // 2
            txt_col = (90, 55, 10, 255) if i == 2 else (143, 63, 32, 255)
            draw.text((cx, cy), lbl, fill=txt_col, font=f_key, anchor="mm")

        draw.text((inner + (2 * key_w + gap) // 2, y2 + key_h // 2), "ISS · INSS · ME", fill=(251, 243, 236, 245), font=f_pill, anchor="mm")
        draw.text((inner + 2 * (key_w + gap) + key_w // 2, y2 + key_h // 2), "✓", fill=(63, 87, 48, 255), font=f_key, anchor="mm")
        return img

    make_icon(192, False).save(os.path.join(OUT_DIR, "icon-192.png"))
    make_icon(512, False).save(os.path.join(OUT_DIR, "icon-512.png"))
    make_icon(512, True).save(os.path.join(OUT_DIR, "icon-maskable-512.png"))
    print("Terracotta PWA icons generated!")


if __name__ == "__main__":
    generate()
