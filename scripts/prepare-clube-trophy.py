"""Prepare a private trophy asset without committing it to the public repository."""
import base64, binascii, io, json, os
from pathlib import Path
from PIL import Image

def prepare():
    cfg=json.loads(Path('clube-annual.json').read_text(encoding='utf8'))
    source=Path(cfg['trophyPath'])
    secret=os.environ.get('CLUBE_TROPHY_BASE64','').strip()
    if secret:
        try: raw=base64.b64decode(secret,validate=True)
        except binascii.Error: raise SystemExit('Invalid CLUBE_TROPHY_BASE64') from None
        with Image.open(io.BytesIO(raw)) as im: image=im.convert('RGBA')
    elif source.is_file():
        with Image.open(source) as im: image=im.convert('RGBA')
    else:
        raise SystemExit('Configure CLUBE_TROPHY_BASE64 (private) or provide the transparent cropped trophy PNG at trophyPath.')
    if image.width<1 or image.height<1 or image.width>4000 or image.height>4000:
        raise SystemExit('Invalid trophy dimensions')
    if image.getchannel('A').getextrema()[0]==255:
        raise SystemExit('Use a transparent, tightly cropped trophy like v9.')
    bbox=image.getbbox()
    if not bbox: raise SystemExit('Empty trophy')
    image=image.crop(bbox)
    output=Path('exports/wrapped')/str(cfg['year'])/'apresentacoes'/'trofeu.png'
    output.parent.mkdir(parents=True,exist_ok=True);image.save(output)
    print('Private trophy prepared')
if __name__=='__main__':prepare()
