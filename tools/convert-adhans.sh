#!/usr/bin/env bash
# assets/ezanlar/src-* dosyalarını 36 sn'lik bildirim seslerine çevirir, list.json yazar.
set -e
D=assets/ezanlar
[ -s $D/list.json ] && { echo "liste var"; exit 0; }
[ -s $D/candidates.json ] || { echo "aday yok"; exit 0; }
node -e '
const fs=require("fs"),cp=require("child_process"),D="assets/ezanlar";
const c=JSON.parse(fs.readFileSync(D+"/candidates.json","utf8")),out=[];
const src=JSON.parse(fs.readFileSync("assets/ezan-source.json","utf8"));
out.push({id:"01",ad:"Aaqib Azeez",title:src.title,artist:src.artist,license:src.license,page:src.page});
for(const x of c){
  if(out.length>=10)break;
  const f=D+"/"+x.src; if(!fs.existsSync(f))continue;
  let dur=0; try{dur=parseFloat(cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${f}"`).toString())}catch{}
  if(!(dur>=30)){console.log("kısa/okunamadı",x.title,dur);continue}
  const id=String(out.length+1).padStart(2,"0");
  // sessiz başlangıcı atla, 36 sn al
  try{cp.execSync(`ffmpeg -v error -y -ss ${x.skip||0} -i "${f}" -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:36,afade=t=in:d=0.3,afade=t=out:st=32:d=4,loudnorm=I=-16:TP=-1.5" -ac 1 -ar 44100 -c:a libvorbis -q:a 3 "${D}/ezan_${id}.ogg"`)}catch(e){console.log("çevrilemedi",x.title);continue}
  out.push({id,ad:x.ad||("Ezan "+(+id)),title:x.title,artist:x.artist,license:x.lic,page:x.page,dur:Math.round(dur)});
  console.log("EKLENDI",id,x.title,x.lic,Math.round(dur)+"sn");
}
fs.writeFileSync(D+"/list.json",JSON.stringify(out,null,1));
console.log("toplam ezan:",out.length);
'
rm -f $D/src-*
