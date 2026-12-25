#!/usr/bin/env python3
"""Copy the dress-up art the HTML screen uses, plus cropped button thumbnails.
The source project is only read. Pixels are re-saved, so no file metadata comes along."""
import pathlib, re
from PIL import Image

source = pathlib.Path.home() / 'games/dress-to-impress'
out = pathlib.Path(__file__).resolve().parent.parent / 'overlay/dress-to-impress'

def save(image, rel):
    target = out / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    clean = Image.new('RGBA', image.size)
    clean.paste(image)
    clean.save(target, optimize=True)

manifest = (source / 'scripts/items_manifest.gd').read_text()
items = sorted(set(re.findall(r'"((?:hair|top|bottom|shoes|accessory)_\w+)"', manifest)))
for item in items:
    category = item.split('_')[0]
    image = Image.open(source / 'assets/clothing' / category / f'{item}.png').convert('RGBA')
    save(image, f'art/{category}/{item}.png')
    thumb = image.crop(image.getchannel('A').getbbox())
    thumb.thumbnail((128, 128), Image.LANCZOS)
    save(thumb, f'thumbs/{category}/{item}.png')
for body, name in (('girl', 'base_character_storybook'), ('boy', 'base_character_boy')):
    save(Image.open(source / 'assets/base' / f'{name}.png').convert('RGBA'), f'art/base/{body}.png')
print(len(items), 'items')
