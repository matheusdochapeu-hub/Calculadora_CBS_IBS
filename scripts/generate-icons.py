"""Gera ícones PNG nítidos para o PWA (192x192, 512x512 e maskable 512x512) sem depender de bibliotecas externas se Pillow não existir."""
import os
import struct
import zlib
import math

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
os.makedirs(OUT_DIR, exist_ok=True)


def write_png(path, width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride:(y + 1) * stride])

    png = bytearray(b"\x89PNG\r\n\x1a\n")
    png.extend(chunk(b"IHDR", struct.pack("!IIBBBBB", width, height, 8, 6, 0, 0, 0)))
    png.extend(chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
    png.extend(chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)


def try_pillow():
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return False

    def make_icon(size, maskable=False):
        img = Image.new("RGBA", (size, size), (15, 76, 58, 255))
        draw = ImageDraw.Draw(img)

        # Fundo gradiente diagonal suave
        for y in range(size):
            t = y / max(1, size - 1)
            r = int(15 + (27 - 15) * t)
            g = int(76 + (122 - 76) * t)
            b = int(58 + (93 - 58) * t)
            draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

        pad = int(size * (0.14 if maskable else 0.08))
        rad = int(size * 0.16)
        if not maskable:
            # Moldura sutil interna
            draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=rad, outline=(255, 255, 255, 48), width=max(2, size // 120))

        # Área principal do visor
        inner = int(size * (0.20 if maskable else 0.17))
        w = size - 2 * inner
        screen_top = inner
        screen_h = int(w * 0.34)
        draw.rounded_rectangle(
            [inner, screen_top, inner + w, screen_top + screen_h],
            radius=max(10, size // 26),
            fill=(255, 255, 255, 36),
            outline=(255, 255, 255, 85),
            width=max(2, size // 160),
        )

        # Teclas estilizadas (3x2)
        gap = max(6, size // 36)
        key_top = screen_top + screen_h + gap
        key_w = (w - 2 * gap) // 3
        key_h = int(w * 0.24)
        colors = [
            (245, 249, 247, 240), (245, 249, 247, 240), (236, 185, 68, 255),
            (255, 255, 255, 42), (255, 255, 255, 42), (245, 249, 247, 240),
        ]
        # Linha 1 (3 teclas)
        for i in range(3):
            x0 = inner + i * (key_w + gap)
            draw.rounded_rectangle([x0, key_top, x0 + key_w, key_top + key_h], radius=max(8, size // 32), fill=colors[i])
        # Linha 2 (tecla dupla + tecla verde)
        y2 = key_top + key_h + gap
        draw.rounded_rectangle(
            [inner, y2, inner + 2 * key_w + gap, y2 + key_h],
            radius=max(8, size // 32),
            fill=(255, 255, 255, 45),
            outline=(255, 255, 255, 78),
            width=max(2, size // 180),
        )
        draw.rounded_rectangle(
            [inner + 2 * (key_w + gap), y2, inner + w, y2 + key_h],
            radius=max(8, size // 32),
            fill=(245, 249, 247, 245),
        )

        # Texto no visor e teclas usando fonte do Windows se disponível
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

        draw.text((size // 2, screen_top + int(screen_h * 0.34)), "CBS · IBS", fill=(246, 211, 101, 255), font=f_title, anchor="mm")
        draw.text((size // 2, screen_top + int(screen_h * 0.74)), "LC 214/2025", fill=(255, 255, 255, 235), font=f_sub, anchor="mm")

        labels = ["%", "R$", "="]
        for i, lbl in enumerate(labels):
            cx = inner + i * (key_w + gap) + key_w // 2
            cy = key_top + key_h // 2
            draw.text((cx, cy), lbl, fill=(15, 76, 58, 255), font=f_key, anchor="mm")

        draw.text((inner + (2 * key_w + gap) // 2, y2 + key_h // 2), "ISS · INSS · ME", fill=(235, 248, 242, 245), font=f_pill, anchor="mm")
        draw.text((inner + 2 * (key_w + gap) + key_w // 2, y2 + key_h // 2), "✓", fill=(27, 122, 93, 255), font=f_key, anchor="mm")
        return img

    make_icon(192, False).save(os.path.join(OUT_DIR, "icon-192.png"))
    make_icon(512, False).save(os.path.join(OUT_DIR, "icon-512.png"))
    make_icon(512, True).save(os.path.join(OUT_DIR, "icon-maskable-512.png"))
    print("Icons generated via Pillow!")
    return True


def fallback_raw_png():
    for name, size in [("icon-192.png", 192), ("icon-512.png", 512), ("icon-maskable-512.png", 512)]:
        buf = bytearray(size * size * 4)
        for y in range(size):
            t = y / max(1, size - 1)
            r = int(15 + 12 * t)
            g = int(76 + 46 * t)
            b = int(58 + 35 * t)
            for x in range(size):
                idx = (y * size + x) * 4
                # Visor dourado/claro no centro
                nx, ny = x / size, y / size
                if 0.2 <= nx <= 0.8 and 0.2 <= ny <= 0.42:
                    buf[idx:idx + 4] = bytes([246, 211, 101, 255])
                elif 0.2 <= nx <= 0.8 and 0.48 <= ny <= 0.78:
                    buf[idx:idx + 4] = bytes([240, 247, 244, 255])
                else:
                    buf[idx:idx + 4] = bytes([r, g, b, 255])
        write_png(os.path.join(OUT_DIR, name), size, size, buf)
    print("Icons generated via pure Python fallback!")


if __name__ == "__main__":
    if not try_pillow():
        fallback_raw_png()
