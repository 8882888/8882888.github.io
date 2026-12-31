import json, pathlib, subprocess
from PIL import Image, ImageDraw, ImageFont
root=pathlib.Path(__file__).resolve().parents[1]
plan=json.loads((root/'data/business-clip-production-plan.json').read_text())
out=root/'generated/business-clips'
out.mkdir(parents=True,exist_ok=True)
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
for clip in plan['clips']:
    key=clip['id']
    assert key.replace('-','').isalnum()
    im=Image.new('RGB',(720,1280),'#102b38')
    draw=ImageDraw.Draw(im)
    for y,line in [(100,'전국대리운전'),*[(300+i*125,t) for i,t in enumerate(clip['lines'])],(1100,'jeongukdaeri.kr')]:
        size=48
        while size>18:
            f=ImageFont.truetype(font,size)
            if draw.textlength(line,font=f)<650: break
            size-=2
        draw.text((360,y),line,font=f,anchor='mm',fill='white')
    png=out/(key+'.png')
    mp4=out/(key+'.mp4')
    im.save(png)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-i',str(png),'-t','12','-r','25','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-movflags','+faststart',str(mp4)],check=True)
    subprocess.run(['ffmpeg','-v','error','-i',str(mp4),'-t','1','-f','null','-'],check=True)
print('Generated and decoded',len(plan['clips']),'service guide videos')

