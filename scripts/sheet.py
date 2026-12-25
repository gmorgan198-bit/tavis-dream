import sys, glob
from PIL import Image
out, cols, *fs = sys.argv[1:]
cols = int(cols); ims = [Image.open(f) for f in fs]
W, H = ims[0].size
o = Image.new('RGB', (W * cols, H * -(-len(ims) // cols)))
for i, m in enumerate(ims): o.paste(m, ((i % cols) * W, (i // cols) * H))
if o.width > 1700: o = o.resize((1700, o.height * 1700 // o.width))
o.save(out)
