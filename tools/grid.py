import sys
from PIL import Image
out,cols,*n=sys.argv[1:]; cols=int(cols); im=[Image.open(f'shots/{x}.png').convert('RGB') for x in n]; w,h=im[0].size; k=640/w if w>h else 300/w; w,h=int(w*k),int(h*k); im=[i.resize((w,h),Image.LANCZOS) for i in im]
o=Image.new('RGB',(w*cols,h*(-(-len(im)//cols)))); [o.paste(i,((k%cols)*w,(k//cols)*h)) for k,i in enumerate(im)]; o.save(f'shots/{out}.png')
