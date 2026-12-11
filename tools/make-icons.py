# www/img/logo-mark.svg'den assets/*.svg üretir; PNG'ye çevirmek için tools/render.mjs kullanılır.
mark=open('www/img/logo-mark.svg').read()
inner=mark.split('</defs>')[1].replace('</svg>','')
defs=mark.split('<defs>')[1].split('</defs>')[0]
grad='<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f8a4b"/><stop offset="1" stop-color="#075a30"/></linearGradient>'
def icon(bg=True, scale=0.78, color='#f6efd9'):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="1024" height="1024" style="color:{color}"><defs>{defs}{grad}</defs>'
    if bg: s+='<rect width="120" height="120" fill="url(#g)"/>'
    off=60-60*scale
    return s+f'<g transform="translate({off-1.5} {off-2}) scale({scale})">{inner}</g></svg>'
open('assets/icon.svg','w').write(icon())
open('assets/fg.svg','w').write(icon(bg=False,scale=0.55))
open('assets/bg.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="1024" height="1024"><defs>{grad}</defs><rect width="120" height="120" fill="url(#g)"/></svg>')
splash=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 270" width="2732" height="2732" style="color:#f6efd9"><defs>{defs}</defs><rect width="270" height="270" fill="#0b6b3a"/><g transform="translate(105 95) scale(0.5)">{inner}</g><text x="135" y="178" font-family="serif" font-size="13" fill="#f6efd9" text-anchor="middle">Dot İslam</text></svg>'
open('assets/splash.svg','w').write(splash)
open('assets/splash-dark.svg','w').write(splash.replace('#0b6b3a','#08311d'))
open('www/img/icon.svg','w').write(icon().replace(' width="1024" height="1024"',''))
