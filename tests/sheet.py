import sys, glob, os
from PIL import Image
d, dev, out = sys.argv[1], sys.argv[2], sys.argv[3]
files = sorted(glob.glob(os.path.join(d, dev + '-*.png')))
ims = [Image.open(f) for f in files]
w, h = ims[0].size
scale = min(1.0, 1500 / (w * min(len(ims), 5)))
tw, th = int(w * scale), int(h * scale)
cols = min(len(ims), 5); rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (tw * cols + 6 * cols, th * rows + 6 * rows), 'red')
for i, im in enumerate(ims):
    s.paste(im.resize((tw, th)), ((i % cols) * (tw + 6), (i // cols) * (th + 6)))
s.save(out)
