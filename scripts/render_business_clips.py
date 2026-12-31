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


# Generate a dedicated watch page per verified service-guide asset.
import html
from xml.etree.ElementTree import Element, SubElement, ElementTree, register_namespace
base='https://jeongukdaeri.kr'
ns='http://www.sitemaps.org/schemas/sitemap/0.9'
vn='http://www.google.com/schemas/sitemap-video/1.1'
register_namespace('',ns)
register_namespace('video',vn)
urls=Element('{'+ns+'}urlset')
# Link each watch page to an existing canonical service, not a duplicate landing page.
service_links={
    'truck-01':('/service/heavy-truck-taksong/','화물차 톤수별 탁송 안내','taksong'),
    'truck-02':('/service/heavy-truck-taksong/','무진동 화물차·특장차 탁송 안내','taksong'),
    'truck-03':('/service/heavy-truck-taksong/','대형 화물차 탁송 조건 확인','taksong'),
    'truck-04':('/service/heavy-truck-taksong/','특장차 탁송 조건 확인','taksong'),
    'export-01':('/business/export-port/','송도 수출단지·항만 차량탁송 안내','taksong'),
    'export-02':('/business/export-port/','인천항 수출차량 탁송 안내','taksong'),
    'export-03':('/business/auction/','경매장 차량 인수·탁송 안내','taksong'),
    'golf-01':('/service/golf/','골프장대리운전 예약 안내','daeri'),
    'golf-02':('/service/daily-driver/','왕복·대기 일일기사 안내','daeri'),
    'golf-03':('/service/corporate/','법인대리운전·법인카드 상담 안내','daeri')
}
assert set(service_links)=={c['id'] for c in plan['clips']}
for clip in plan['clips']:
    key=clip['id']
    page='/generated/business-clips/'+key+'.html'
    media='/generated/business-clips/'+key
    title=clip['title']
    desc=' · '.join(clip['lines'])+' · 서비스 안내 영상'
    schema={'@context':'https://schema.org','@type':'VideoObject','name':title,'description':desc,'thumbnailUrl':base+media+'.png','contentUrl':base+media+'.mp4','uploadDate':'2026-12-31','duration':'PT12S','inLanguage':'ko'}
    e=html.escape
    service_path,service_label,service_kind=service_links[key]
    service_cta='<p><a href="'+e(service_path,quote=True)+'">'+e(service_label)+'</a> · <a href="/fare/?service='+service_kind+'">출발지·도착지 예상요금 조회</a></p>'
    body='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+e(title)+' | 전국대리운전</title><meta name="description" content="'+e(desc,quote=True)+'"><link rel="canonical" href="'+base+page+'"><script type="application/ld+json">'+json.dumps(schema,ensure_ascii=False).replace('<','\\u003c')+'</script></head><body style="max-width:720px;margin:auto;padding:16px;font-family:sans-serif"><h1>'+e(title)+'</h1><video controls playsinline preload="metadata" style="width:100%;max-height:65vh" poster="'+media+'.png" src="'+media+'.mp4"></video><p>'+e(desc)+'</p><p>실제 운행 후기가 아닌 서비스 안내입니다. 예약 시 요금을 확인하세요.</p>'+service_cta+'<p><a href="tel:18114294">예약 상담 1811-4294</a></p><p><a href="/business-clips/">전체 전문 서비스 영상</a> · <a href="/">전국대리운전</a></p></body></html>'
    (out/(key+'.html')).write_text(body,encoding='utf-8')
    u=SubElement(urls,'{'+ns+'}url')
    SubElement(u,'{'+ns+'}loc').text=base+page
    v=SubElement(u,'{'+vn+'}video')
    for k,val in [('thumbnail_loc',base+media+'.png'),('title',title),('description',desc),('content_loc',base+media+'.mp4'),('duration','12')]:
        SubElement(v,'{'+vn+'}'+k).text=val
ElementTree(urls).write(out/'sitemap-video.xml',encoding='utf-8',xml_declaration=True)

# Build a crawlable gallery with links to each dedicated watch page.
gallery=root/'business-clips'
gallery.mkdir(exist_ok=True)
items=''.join('<li><a href="/generated/business-clips/'+c['id']+'.html">'+html.escape(c['title'])+'</a></li>' for c in plan['clips'])
(gallery/'index.html').write_text('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>화물차탁송·수출차량탁송·골프장대리운전 영상 | 전국대리운전</title><link rel="canonical" href="https://jeongukdaeri.kr/business-clips/"></head><body><h1>전문 서비스 안내 영상</h1><ul>'+items+'</ul><p><a href="tel:18114294">예약 상담 1811-4294</a> · <a href="/">전국대리운전</a></p></body></html>',encoding='utf-8')
