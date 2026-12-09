import sys
from PIL import Image, ImageDraw
def icon(n, pad):
    S=n*4; im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    if pad: d.rectangle([0,0,S,S],fill=(111,207,79))
    else: d.rounded_rectangle([0,0,S-1,S-1],radius=S//5,fill=(111,207,79))
    c=S//2
    # soil mound
    d.ellipse([c-S*0.30,S*0.66,c+S*0.30,S*0.86],fill=(122,74,36))
    # stem
    d.rounded_rectangle([c-S*0.025,S*0.38,c+S*0.025,S*0.74],radius=S//40,fill=(47,128,44))
    # leaves
    d.ellipse([c-S*0.30,S*0.30,c-S*0.01,S*0.48],fill=(63,158,58))
    d.ellipse([c+S*0.01,S*0.22,c+S*0.30,S*0.42],fill=(80,184,70))
    # sun
    d.ellipse([S*0.70,S*0.12,S*0.84,S*0.26],fill=(245,194,46))
    return im.resize((n,n),Image.LANCZOS)
out=sys.argv[1]
icon(192,False).save(out+'/icon-192.png'); icon(512,False).save(out+'/icon-512.png')
icon(512,True).save(out+'/icon-maskable-512.png'); icon(180,True).save(out+'/apple-touch-icon.png')
