from pathlib import Path
from PIL import Image, ImageOps

PASTA_ORIGEM = Path("imagens_originais")
PASTA_SAIDA = Path("imagens_prontas_web")
PASTA_SAIDA.mkdir(exist_ok=True)

# Padrão 4:3 ideal para os cards da vitrine mobile/desktop
LARGURA_ALVO = 1200
ALTURA_ALVO = 900

extensoes = {".jpg", ".jpeg", ".png", ".webp"}

for arquivo in PASTA_ORIGEM.iterdir():
    if arquivo.suffix.lower() not in extensoes:
        continue

    with Image.open(arquivo) as img:
        # Corrige rotação automática de fotos tiradas no celular (EXIF)
        img = ImageOps.exif_transpose(img).convert("RGB")

        # Recorta centralizado mantendo a proporção 4:3 sem distorcer o produto
        img_ajustada = ImageOps.fit(
            img,
            (LARGURA_ALVO, ALTURA_ALVO),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )

        # Salva em WebP leve (ideal para 4G/5G) e também em JPG caso prefira
        destino_webp = PASTA_SAIDA / f"{arquivo.stem}.webp"
        img_ajustada.save(destino_webp, "WEBP", quality=84, method=6)
        tamanho_kb = destino_webp.stat().st_size / 1024
        print(f"OK: {destino_webp.name} ({tamanho_kb:.1f} KB)")