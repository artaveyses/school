from pathlib import Path
from PIL import Image, ImageDraw

assets = Path(__file__).resolve().parents[1] / 'mobile' / 'assets'
assets.mkdir(parents=True, exist_ok=True)
size = 1024
image = Image.new('RGB', (size, size), '#5369F8')
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((72, 72, 952, 952), radius=220, fill='#5369F8')
# Open notebook with a softly folded center.
draw.rounded_rectangle((190, 258, 505, 748), radius=56, fill='#FFFFFF')
draw.rounded_rectangle((519, 258, 834, 748), radius=56, fill='#F0F2FF')
draw.rectangle((485, 292, 540, 718), fill='#D8DEFF')
for y in (385, 485, 585):
    draw.rounded_rectangle((258, y, 440, y + 22), radius=11, fill='#AAB5FF')
    draw.rounded_rectangle((584, y, 766, y + 22), radius=11, fill='#AAB5FF')
# Green completion mark.
draw.ellipse((628, 590, 890, 852), fill='#39B987', outline='#FFFFFF', width=18)
draw.line([(696, 718), (756, 778), (850, 672)], fill='white', width=29, joint='curve')
image.save(assets / 'icon.png', optimize=True)
image.resize((512, 512), Image.Resampling.LANCZOS).save(assets / 'splash.png', optimize=True)
